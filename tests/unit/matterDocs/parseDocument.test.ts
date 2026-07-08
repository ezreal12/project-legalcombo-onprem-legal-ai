import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { parseDocument, UnsupportedDocumentError } from '../../../src/main/matterDocs/parseDocument'

const FIX = join(__dirname, '../../fixtures/matterDocs')
const read = (name: string): Buffer => readFileSync(join(FIX, name))

describe('parseDocument', () => {
  it('extracts text from a PDF in reading order', async () => {
    const result = await parseDocument({ bytes: read('sample.pdf'), filename: 'sample.pdf' })
    expect(result.fullText).toContain('plaintiff filed a motion')
    expect(result.fullText).toContain('defendant opposed')
    expect(result.fullText).toContain('hearing')
    // Layout order preserved: the sentences appear in the order they were laid out.
    const iPlaintiff = result.fullText.indexOf('plaintiff')
    const iDefendant = result.fullText.indexOf('defendant')
    const iHearing = result.fullText.indexOf('hearing')
    expect(iPlaintiff).toBeLessThan(iDefendant)
    expect(iDefendant).toBeLessThan(iHearing)
    expect(result.mime).toBe('application/pdf')
  })

  it('extracts text from a DOCX in paragraph order', async () => {
    const result = await parseDocument({ bytes: read('sample.docx'), filename: 'sample.docx' })
    expect(result.fullText).toContain('written agreement')
    expect(result.fullText).toContain('Austin, Texas')
    expect(result.fullText).toContain('dispute later arose')
    const iAgreement = result.fullText.indexOf('written agreement')
    const iDispute = result.fullText.indexOf('dispute later arose')
    expect(iAgreement).toBeLessThan(iDispute)
    expect(result.mime).toBe(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    )
  })

  it('handles a case-insensitive extension', async () => {
    const result = await parseDocument({ bytes: read('sample.pdf'), filename: 'SAMPLE.PDF' })
    expect(result.fullText).toContain('plaintiff')
  })

  it('computes the SHA-256 of the exact uploaded bytes', async () => {
    const bytes = read('sample.docx')
    const expected = createHash('sha256').update(bytes).digest('hex')
    const result = await parseDocument({ bytes, filename: 'sample.docx' })
    expect(result.sha256).toBe(expected)
  })

  it('rejects an unsupported file type', async () => {
    await expect(
      parseDocument({ bytes: read('notes.txt'), filename: 'notes.txt' }),
    ).rejects.toBeInstanceOf(UnsupportedDocumentError)
  })

  it('rejects a document with no extension', async () => {
    await expect(
      parseDocument({ bytes: read('notes.txt'), filename: 'notes' }),
    ).rejects.toBeInstanceOf(UnsupportedDocumentError)
  })

  it('surfaces a parse error for a corrupt PDF rather than returning garbage', async () => {
    await expect(
      parseDocument({ bytes: read('corrupt.pdf'), filename: 'corrupt.pdf' }),
    ).rejects.toThrow()
  })
})
