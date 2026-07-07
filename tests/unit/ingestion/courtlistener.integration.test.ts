import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { IngestedCaselawDocument } from '../../../src/shared/ingestion/document'
import { ingestCaselaw } from '../../../src/main/ingestion/caselaw/courtlistener'

const FIX = join(__dirname, '../../fixtures/courtlistener')

function fixtureTablePaths() {
  return {
    courts: join(FIX, 'courts.csv'),
    dockets: join(FIX, 'dockets.csv'),
    'opinion-clusters': join(FIX, 'opinion-clusters.csv'),
    citations: join(FIX, 'citations.csv'),
    opinions: join(FIX, 'opinions.csv'),
  }
}

let tmp: string
beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'ingest-'))
})
afterEach(() => {
  rmSync(tmp, { recursive: true, force: true })
})

// This end-to-end test drives the caselaw pipeline only, so every emitted line
// is a caselaw document; typing them concretely lets the assertions read
// caselaw-specific fields without narrowing the shared union per access.
function readNdjson(path: string): IngestedCaselawDocument[] {
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter((l) => l.trim().length > 0)
    .map((l) => JSON.parse(l) as IngestedCaselawDocument)
}

describe('ingestCaselaw (end-to-end over fixtures)', () => {
  it('produces NDJSON + manifest with only Texas opinions and correct counts', async () => {
    const result = await ingestCaselaw({
      snapshotDate: '2026-06-30',
      outDir: tmp,
      courtCodes: ['tex', 'texapp', 'texcrimapp'],
      tablePaths: fixtureTablePaths(),
      retrievedAt: new Date('2026-07-07T03:15:00Z'),
      toolVersion: '0.1.0',
    })

    const docs = readNdjson(result.documentsPath)

    // Only the 5 Texas opinions survive (o1,o2,o3,o4,o7); o5/o6 are non-TX.
    expect(docs.map((d) => d.id).sort()).toEqual([
      'cl-opinion-o1',
      'cl-opinion-o2',
      'cl-opinion-o3',
      'cl-opinion-o4',
      'cl-opinion-o7',
    ])
    expect(result.documentCount).toBe(5)

    // Every line is a structurally valid IngestedDocument.
    for (const d of docs) {
      expect(d.corpusType).toBe('caselaw')
      expect(d.jurisdiction).toBe('us-tx')
      expect(['tex', 'texapp', 'texcrimapp']).toContain(d.court)
      expect(d.provenance.source).toBe('courtlistener-bulk')
      expect(d.provenance.license).toBe('Public Domain Mark 1.0')
      expect(d.provenance.annotationStatus).toBe('unannotated')
      expect(d.provenance.retrievedAt).toBe('2026-07-07T03:15:00.000Z')
      expect(d.versionTag).toBe('cl-2026-06-30')
    }

    // Field-selection + cleaning verified end-to-end.
    const o1 = docs.find((d) => d.id === 'cl-opinion-o1')!
    expect(o1.fullText).toBe('Line one, with a comma and a second line saying "quoted" here')
    expect(o1.citations.map((c) => c.text)).toEqual(['607 S.W.3d 790', '100 Tex. 5'])
    const o3 = docs.find((d) => d.id === 'cl-opinion-o3')!
    expect(o3.fullText).toBe('HTML only body with & entity')
    expect(o3.provenance.textSourceField).toBe('html')
    expect(o3.provenance.extractedByOcr).toBe(true)
    const o7 = docs.find((d) => d.id === 'cl-opinion-o7')!
    expect(o7.fullText).toBe('')
    expect(o7.date).toBeNull()

    // Manifest records both count granularities and per-file integrity.
    expect(result.manifest.perCourtCounts).toEqual({
      tex: { clusters: 2, opinions: 3 },
      texapp: { clusters: 1, opinions: 1 },
      texcrimapp: { clusters: 1, opinions: 1 },
    })
    expect(result.manifest.versionTag).toBe('cl-2026-06-30')
    expect(result.manifest.files.length).toBeGreaterThan(0)
    for (const f of result.manifest.files) {
      expect(f.sha256).toMatch(/^[0-9a-f]{64}$/)
      expect(f.bytes).toBeGreaterThan(0)
    }
  })

  it('writes a manifest.json and a current.json pointer on disk', async () => {
    const result = await ingestCaselaw({
      snapshotDate: '2026-06-30',
      outDir: tmp,
      courtCodes: ['tex', 'texapp', 'texcrimapp'],
      tablePaths: fixtureTablePaths(),
      retrievedAt: new Date('2026-07-07T03:15:00Z'),
      toolVersion: '0.1.0',
    })

    const manifest = JSON.parse(readFileSync(result.manifestPath, 'utf8'))
    expect(manifest.ingestRunId).toBe(result.ingestRunId)

    const current = JSON.parse(readFileSync(join(tmp, 'caselaw', 'current.json'), 'utf8'))
    expect(current.ingestRunId).toBe(result.ingestRunId)
  })

  it('reuses a pre-computed hash instead of re-hashing a table file that was already downloaded', async () => {
    // A sentinel that could never be the real sha256/bytes of courts.csv —
    // if this shows up in the manifest, hashTableFiles used the known value
    // instead of paying for another full read of the file.
    const knownHash = { bytes: 999999, sha256: 'a'.repeat(64) }

    const result = await ingestCaselaw({
      snapshotDate: '2026-06-30',
      outDir: tmp,
      courtCodes: ['tex', 'texapp', 'texcrimapp'],
      tablePaths: fixtureTablePaths(),
      retrievedAt: new Date('2026-07-07T03:15:00Z'),
      toolVersion: '0.1.0',
      knownHashes: { courts: knownHash },
    })

    const courtsEntry = result.manifest.files.find((f) => f.name.startsWith('courts-'))!
    expect(courtsEntry.sha256).toBe(knownHash.sha256)
    expect(courtsEntry.bytes).toBe(knownHash.bytes)

    // Tables with no known hash are still hashed for real.
    const docketsEntry = result.manifest.files.find((f) => f.name.startsWith('dockets-'))!
    expect(docketsEntry.sha256).not.toBe(knownHash.sha256)
    expect(docketsEntry.sha256).toMatch(/^[0-9a-f]{64}$/)
  })

  it('honors a limit for a bounded smoke slice', async () => {
    const result = await ingestCaselaw({
      snapshotDate: '2026-06-30',
      outDir: tmp,
      courtCodes: ['tex', 'texapp', 'texcrimapp'],
      tablePaths: fixtureTablePaths(),
      retrievedAt: new Date('2026-07-07T03:15:00Z'),
      toolVersion: '0.1.0',
      limit: 2,
    })
    expect(result.documentCount).toBe(2)
    expect(readNdjson(result.documentsPath)).toHaveLength(2)
  })
})
