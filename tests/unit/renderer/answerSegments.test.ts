import { describe, it, expect } from 'vitest'
import { splitAnswerIntoSegments } from '../../../src/renderer/src/research/answerSegments'
import type { ResearchCitation } from '../../../src/shared/rag/research'

function citation(label: string, start: number): ResearchCitation {
  return {
    label,
    span: { start, end: start + label.length },
    anchorLabel: label,
    documentTitle: 'Doc',
    sourceText: 'source',
  }
}

describe('splitAnswerIntoSegments', () => {
  it('returns a single plain segment when there are no citations', () => {
    const segments = splitAnswerIntoSegments('plain answer', [])
    expect(segments).toEqual([{ text: 'plain answer', citation: null }])
  })

  it('splits prose around a citation, tagging the citation segment', () => {
    const text = 'Required under Tex. Penal Code Sec. 6.01 here.'
    const c = citation('Tex. Penal Code Sec. 6.01', text.indexOf('Tex.'))
    const segments = splitAnswerIntoSegments(text, [c])

    expect(segments).toEqual([
      { text: 'Required under ', citation: null },
      { text: 'Tex. Penal Code Sec. 6.01', citation: c },
      { text: ' here.', citation: null },
    ])
  })

  it('preserves order across multiple citations', () => {
    const text = 'A v. B and C v. D.'
    const c1 = citation('A v. B', text.indexOf('A v. B'))
    const c2 = citation('C v. D', text.indexOf('C v. D'))
    const segments = splitAnswerIntoSegments(text, [c2, c1]) // unsorted input

    const citationTexts = segments.filter((s) => s.citation).map((s) => s.text)
    expect(citationTexts).toEqual(['A v. B', 'C v. D'])
  })

  it('drops a citation that overlaps an already-emitted one rather than corrupting the slice', () => {
    const text = 'Ex parte Perry rule.'
    const outer = citation('Ex parte Perry', 0)
    const overlapping = citation('Perry', text.indexOf('Perry'))
    const segments = splitAnswerIntoSegments(text, [outer, overlapping])

    const citationTexts = segments.filter((s) => s.citation).map((s) => s.text)
    expect(citationTexts).toEqual(['Ex parte Perry'])
    // reassembling the segments reproduces the original text exactly
    expect(segments.map((s) => s.text).join('')).toBe(text)
  })
})
