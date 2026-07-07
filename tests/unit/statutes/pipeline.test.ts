import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { zipSync, strToU8 } from 'fflate'
import { runIngestion } from '../../../src/main/ingestion/statutes/pipeline'
import type { HttpFetch, HttpResponse } from '../../../src/main/ingestion/statutes/download'

const here = dirname(fileURLToPath(import.meta.url))
const rawManifest = JSON.parse(readFileSync(join(here, '../../fixtures/statutes/StatuteCodeDownloads.json'), 'utf8'))
const pe2Html = readFileSync(join(here, '../../fixtures/statutes/pe.2.htm'), 'utf8')

const zippedChapter = zipSync({ 'ch.2.htm': strToU8(pe2Html) })

// Fake HTTP: serves the real 31-code manifest, and returns the same one-chapter
// zip for every code's zip URL — deterministic and fully offline.
const http: HttpFetch = async (url): Promise<HttpResponse> => {
  if (url.endsWith('.json')) {
    return { ok: true, status: 200, json: async () => rawManifest, arrayBuffer: async () => new ArrayBuffer(0) }
  }
  return {
    ok: true,
    status: 200,
    json: async () => ({}),
    arrayBuffer: async () => zippedChapter.buffer.slice(zippedChapter.byteOffset, zippedChapter.byteOffset + zippedChapter.byteLength),
  }
}

describe('runIngestion', () => {
  it('covers all 31 codes with at least one parsed section each', async () => {
    const { coverage } = await runIngestion(http, { retrievedAt: '2026-07-07T00:00:00.000Z' })

    expect(coverage).toHaveLength(31)
    expect(coverage.every((c) => c.sectionCount >= 1)).toBe(true)
    expect(coverage.find((c) => c.code === 'I1')).toBeDefined()
  })

  it('emits common-format documents stamped with the injected retrieval time', async () => {
    const { documents } = await runIngestion(http, { retrievedAt: '2026-07-07T00:00:00.000Z' })

    const pe201 = documents.find((d) => d.id === 'TX-PE-2.01')
    expect(pe201).toBeDefined()
    expect(pe201?.catchline).toBe('PROOF BEYOND A REASONABLE DOUBT')
    expect(pe201?.provenance.retrievedAt).toBe('2026-07-07T00:00:00.000Z')
    expect(pe201?.provenance.downloadUrl).toBe('https://tcss.legis.texas.gov/resources/Zips/PE.htm.zip')
  })

  it('overlaps zip downloads instead of awaiting each code strictly one at a time', async () => {
    let inFlight = 0
    let maxInFlight = 0
    const trackedHttp: HttpFetch = async (url) => {
      if (url.endsWith('.json')) return http(url)
      inFlight++
      maxInFlight = Math.max(maxInFlight, inFlight)
      // Yield so other in-flight downloads get a chance to start before this
      // one resolves, mimicking real overlapping network I/O.
      await new Promise((resolve) => setTimeout(resolve, 1))
      inFlight--
      return http(url)
    }

    await runIngestion(trackedHttp, { retrievedAt: '2026-07-07T00:00:00.000Z' })

    expect(maxInFlight).toBeGreaterThan(1)
  })

  it('still produces one coverage entry per code, in manifest order, under concurrent downloads', async () => {
    const { coverage } = await runIngestion(http, { retrievedAt: '2026-07-07T00:00:00.000Z' })

    const expectedOrder = (rawManifest as { StatuteCode: Array<{ code: string }> }).StatuteCode.map(
      (row) => row.code,
    )
    expect(coverage.map((c) => c.code)).toEqual(expectedOrder)
  })
})
