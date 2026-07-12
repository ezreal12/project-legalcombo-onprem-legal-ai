import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildAuditPdf } from '../../../src/main/audit/buildAuditPdf'
import { parsePdf } from '../../../src/main/matterDocs/parsePdf'
import type { AuditLogEntry } from '../../../src/shared/audit/auditSearch'

const fontBytes = readFileSync(
  join(__dirname, '../../../resources/fonts/noto-sans-kr-regular.woff'),
)

// Each test embeds the real ~870KB Noto Sans KR font and runs it through
// fontkit + pdfjs — genuinely slower than a pure-function unit test (several
// seconds of real font parsing/subsetting), not flaky. Bump past vitest's 5s
// default rather than mocking the font away, since the whole point of these
// tests is proving Korean text actually round-trips through the real font.
const PDF_TEST_TIMEOUT_MS = 20000

function entry(overrides: Partial<AuditLogEntry> = {}): AuditLogEntry {
  return {
    entryId: 1,
    userId: 'local-user',
    matterId: null,
    timestamp: '2026-07-01T00:00:00.000Z',
    queryText: 'is a voluntary act required?',
    retrievedSources: [],
    responseText: 'yes, a voluntary act is required',
    coverageGap: false,
    prevHash: 'PREVHASH0000',
    entryHash: 'ENTRYHASH1111',
    ...overrides,
  }
}

const checkpoint = {
  seq: 3,
  headHash: 'HEADHASH2222',
  signature: 'SIGNATUREBASE64',
  pubkeyId: 'PUBKEYID3333',
  createdUtc: '2026-07-12T10:00:00.000Z',
}

function pdf(
  overrides: Partial<Parameters<typeof buildAuditPdf>[0]> = {},
): ReturnType<typeof buildAuditPdf> {
  return buildAuditPdf({ entries: [entry()], checkpoint, guideText: 'guide', fontBytes, ...overrides })
}

describe('buildAuditPdf', () => {
  it(
    'produces a valid PDF (starts with the %PDF magic bytes)',
    async () => {
      const bytes = await pdf({ guideText: '검증 안내' })

      expect(Buffer.from(bytes.slice(0, 5)).toString('utf8')).toBe('%PDF-')
    },
    PDF_TEST_TIMEOUT_MS,
  )

  it(
    'page count scales up as the number of entries grows',
    async () => {
      const few = await pdf()
      const many = await pdf({
        entries: Array.from({ length: 80 }, (_, i) =>
          entry({
            entryId: i + 1,
            queryText: `question number ${i} with some extra padding text to force wrapping`,
            responseText: `answer number ${i} with some extra padding text to force wrapping`,
          }),
        ),
      })

      const fewPageCount = await pageCount(few)
      const manyPageCount = await pageCount(many)
      expect(manyPageCount).toBeGreaterThan(fewPageCount)
    },
    PDF_TEST_TIMEOUT_MS,
  )

  it(
    'embeds entry ids, hashes, pubkey id, and the verification guide text, extractable via pdfjs',
    async () => {
      const bytes = await pdf({
        entries: [entry({ entryId: 42, entryHash: 'UNIQUEENTRYHASHXYZ' })],
        guideText: 'UNIQUEGUIDEMARKER 검증 절차',
      })

      const text = await parsePdf(Buffer.from(bytes))

      expect(text).toContain('42')
      expect(text).toContain('UNIQUEENTRYHASHXYZ')
      expect(text).toContain(checkpoint.pubkeyId)
      expect(text).toContain('UNIQUEGUIDEMARKER')
    },
    PDF_TEST_TIMEOUT_MS,
  )

  it(
    'renders Korean query/answer text correctly (extractable, round-trips via pdfjs)',
    async () => {
      const bytes = await pdf({
        entries: [entry({ queryText: '텍사스 법률에 대해 질문', responseText: '답변 내용입니다' })],
      })

      const text = await parsePdf(Buffer.from(bytes))

      expect(text).toContain('텍사스 법률에 대해 질문')
      expect(text).toContain('답변 내용입니다')
    },
    PDF_TEST_TIMEOUT_MS,
  )

  it(
    'never includes legal-evidence wording',
    async () => {
      const bytes = await pdf()
      const text = await parsePdf(Buffer.from(bytes))

      expect(text).not.toMatch(/법적\s*증거|증빙자료|증거능력/)
    },
    PDF_TEST_TIMEOUT_MS,
  )

  it(
    'yields to the event loop periodically while looping over a large entry list, instead of blocking the main process in one synchronous pass',
    async () => {
      const setImmediateSpy = vi.spyOn(global, 'setImmediate')

      await pdf({ entries: [entry()] })
      const fewEntryYields = setImmediateSpy.mock.calls.length

      setImmediateSpy.mockClear()
      const manyEntries = Array.from({ length: 400 }, (_, i) =>
        entry({ entryId: i + 1, queryText: `question ${i}`, responseText: `answer ${i}` }),
      )
      await pdf({ entries: manyEntries })
      const manyEntryYields = setImmediateSpy.mock.calls.length

      setImmediateSpy.mockRestore()

      // Font embedding (fixed cost, independent of entry count) may itself
      // call setImmediate some baseline number of times; what proves the
      // entry loops yield periodically is that the count *grows* with the
      // number of entries rather than staying flat.
      expect(manyEntryYields).toBeGreaterThan(fewEntryYields)
    },
    PDF_TEST_TIMEOUT_MS,
  )
})

async function pageCount(bytes: Uint8Array): Promise<number> {
  const { PDFDocument } = await import('pdf-lib')
  const doc = await PDFDocument.load(bytes)
  return doc.getPageCount()
}
