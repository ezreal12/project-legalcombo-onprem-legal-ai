import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { unzipSync } from 'fflate'
import { buildAuditExportBundle } from '../../../src/main/audit/buildAuditExportBundle'
import type { AuditLogEntry } from '../../../src/shared/audit/auditSearch'

const fontBytes = readFileSync(
  join(__dirname, '../../../resources/fonts/noto-sans-kr-regular.woff'),
)

function entry(overrides: Partial<AuditLogEntry> = {}): AuditLogEntry {
  return {
    entryId: 1,
    userId: 'local-user',
    matterId: null,
    timestamp: '2026-07-01T00:00:00.000Z',
    queryText: 'is a voluntary act required?',
    retrievedSources: [],
    responseText: 'yes',
    coverageGap: false,
    prevHash: 'PREV',
    entryHash: 'HASH',
    ...overrides,
  }
}

const checkpoint = {
  seq: 1,
  headHash: 'HEADHASH',
  signature: 'SIGNATURE',
  pubkeyId: 'PUBKEYID',
  createdUtc: '2026-07-12T10:00:00.000Z',
  publicKeyPem: '-----BEGIN PUBLIC KEY-----\nabc\n-----END PUBLIC KEY-----\n',
}

describe('buildAuditExportBundle', () => {
  it(
    'zips a CSV export with the entries json, checkpoint json, public key pem, and guide text',
    async () => {
      const zipped = await buildAuditExportBundle({
        entries: [entry()],
        format: 'csv',
        checkpoint,
        guideText: '검증 안내 내용',
        fontBytes,
      })

      const files = unzipSync(zipped)
      const names = Object.keys(files).sort()
      expect(names).toEqual(
        ['audit-log-entries.json', 'audit-log.csv', 'checkpoint.json', 'public-key.pem', '검증안내.txt'].sort(),
      )

      const entries = JSON.parse(Buffer.from(files['audit-log-entries.json']!).toString('utf8'))
      expect(entries).toEqual([entry()])

      const checkpointJson = JSON.parse(Buffer.from(files['checkpoint.json']!).toString('utf8'))
      expect(checkpointJson).toEqual({
        seq: 1,
        headHash: 'HEADHASH',
        signature: 'SIGNATURE',
        pubkeyId: 'PUBKEYID',
        createdUtc: '2026-07-12T10:00:00.000Z',
      })

      expect(Buffer.from(files['public-key.pem']!).toString('utf8')).toBe(checkpoint.publicKeyPem)
      expect(Buffer.from(files['검증안내.txt']!).toString('utf8')).toBe('검증 안내 내용')
      expect(Buffer.from(files['audit-log.csv']!).toString('utf8')).toContain('is a voluntary act required?')
    },
    20000,
  )

  it(
    'zips a PDF export with a pdf ledger instead of a csv',
    async () => {
      const zipped = await buildAuditExportBundle({
        entries: [entry()],
        format: 'pdf',
        checkpoint,
        guideText: 'guide',
        fontBytes,
      })

      const files = unzipSync(zipped)
      expect(files['audit-log.pdf']).toBeDefined()
      expect(files['audit-log.csv']).toBeUndefined()
      expect(Buffer.from(files['audit-log.pdf']!.slice(0, 5)).toString('utf8')).toBe('%PDF-')
    },
    20000,
  )

  it(
    'omits checkpoint.json and public-key.pem when there is no checkpoint (empty audit log)',
    async () => {
      const zipped = await buildAuditExportBundle({
        entries: [],
        format: 'csv',
        checkpoint: null,
        guideText: 'guide',
        fontBytes,
      })

      const files = unzipSync(zipped)
      expect(files['checkpoint.json']).toBeUndefined()
      expect(files['public-key.pem']).toBeUndefined()
      expect(files['audit-log-entries.json']).toBeDefined()
    },
    20000,
  )
})
