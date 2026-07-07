import { describe, it, expect } from 'vitest'
import { splitSentences } from '../../../../src/main/rag/chunking/sentences'

describe('splitSentences', () => {
  it('splits ordinary sentences at terminal punctuation', () => {
    const text = 'The defendant appealed. The court affirmed. We agree.'
    const sentences = splitSentences(text)
    expect(sentences.map((s) => s.text)).toEqual([
      'The defendant appealed.',
      'The court affirmed.',
      'We agree.',
    ])
  })

  it('returns offsets that round-trip against the source string', () => {
    const text = 'First sentence here. Second one follows.'
    for (const s of splitSentences(text)) {
      expect(text.slice(s.start, s.end)).toBe(s.text)
    }
  })

  it('keeps a trailing fragment without terminal punctuation as its own sentence', () => {
    const text = 'A complete thought. An incomplete one'
    expect(splitSentences(text).map((s) => s.text)).toEqual([
      'A complete thought.',
      'An incomplete one',
    ])
  })

  it('does not break after the party-separator abbreviation "v."', () => {
    const text = 'The controlling case is Smith v. Jones. It was later overruled.'
    expect(splitSentences(text).map((s) => s.text)).toEqual([
      'The controlling case is Smith v. Jones.',
      'It was later overruled.',
    ])
  })

  it('does not break inside reporter/court citation abbreviations', () => {
    const text = 'See No. 4 at 12. Accord Tex. Crim. App. 1999. And U.S. law controls.'
    expect(splitSentences(text).map((s) => s.text)).toEqual([
      'See No. 4 at 12.',
      'Accord Tex. Crim. App. 1999.',
      'And U.S. law controls.',
    ])
  })

  it('does not break after latin-abbreviation guards e.g./i.e. or a single initial', () => {
    const text = 'Some torts, e.g. battery, are intentional. Robert E. Lee signed it.'
    expect(splitSentences(text).map((s) => s.text)).toEqual([
      'Some torts, e.g. battery, are intentional.',
      'Robert E. Lee signed it.',
    ])
  })

  it('does not break inside a S.W.2d style reporter token', () => {
    const text = 'Cited as 607 S.W.3d 790. The holding is narrow.'
    expect(splitSentences(text).map((s) => s.text)).toEqual([
      'Cited as 607 S.W.3d 790.',
      'The holding is narrow.',
    ])
  })

  it('returns an empty array for whitespace-only input', () => {
    expect(splitSentences('   ')).toEqual([])
  })
})
