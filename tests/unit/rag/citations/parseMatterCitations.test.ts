import { describe, it, expect } from 'vitest'
import { parseMatterCitations } from '../../../../src/main/rag/citations/parseMatterCitations'

describe('parseMatterCitations (TASK-022 — the parse half of the matter citation pipeline)', () => {
  it('extracts a single inline matter citation tag into a MatterCitation', () => {
    const text = 'The deadline is 30 days [[MATTER:doc-1#4: "delivery deadline is 30 days from signing"]].'

    const citations = parseMatterCitations(text)

    expect(citations).toEqual([
      { documentId: 'doc-1', ordinal: 4, quote: 'delivery deadline is 30 days from signing' },
    ])
  })

  it('extracts multiple tags in the order they appear, across different documents', () => {
    const text = [
      'First point [[MATTER:doc-1#0: "the parties entered into a written agreement"]].',
      'Second point [[MATTER:doc-2#2: "a dispute later arose over its terms"]].',
    ].join(' ')

    const citations = parseMatterCitations(text)

    expect(citations).toEqual([
      { documentId: 'doc-1', ordinal: 0, quote: 'the parties entered into a written agreement' },
      { documentId: 'doc-2', ordinal: 2, quote: 'a dispute later arose over its terms' },
    ])
  })

  it('returns an empty array for prose with no matter citation tags', () => {
    expect(parseMatterCitations('This answer cites nothing at all.')).toEqual([])
  })

  it('accepts a documentId containing hyphens and underscores', () => {
    const text = '[[MATTER:doc_abc-123#7: "some quoted text"]]'

    expect(parseMatterCitations(text)).toEqual([{ documentId: 'doc_abc-123', ordinal: 7, quote: 'some quoted text' }])
  })

  it('ignores a malformed tag missing the ordinal', () => {
    expect(parseMatterCitations('[[MATTER:doc-1: "no ordinal here"]]')).toEqual([])
  })
})
