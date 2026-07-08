import { describe, it, expect } from 'vitest'
import { chunkMatterText } from '../../../src/main/matterDocs/chunkMatterText'

describe('chunkMatterText', () => {
  it('returns no chunks for empty text', () => {
    expect(chunkMatterText('')).toEqual([])
  })

  it('returns no chunks for whitespace-only text', () => {
    expect(chunkMatterText('   \n\t  ')).toEqual([])
  })

  it('produces a single chunk for a short document', () => {
    const text = 'The plaintiff filed suit. The defendant answered.'
    const chunks = chunkMatterText(text)
    expect(chunks).toHaveLength(1)
    expect(chunks[0].ordinal).toBe(0)
    expect(chunks[0].content).toBe(text)
    expect(chunks[0].span).toEqual({ start: 0, end: text.length })
  })

  it('anchors each chunk to its char span — content === fullText.slice(span)', () => {
    const text = 'Alpha sentence one. '.repeat(200) // well over targetChars
    const chunks = chunkMatterText(text)
    expect(chunks.length).toBeGreaterThan(1)
    for (const c of chunks) {
      expect(c.content).toBe(text.slice(c.span.start, c.span.end))
    }
  })

  it('tiles the document gaplessly with monotonic ordinals (span round-trips)', () => {
    const text = 'Sentence number one here. '.repeat(200)
    const chunks = chunkMatterText(text)

    expect(chunks[0].span.start).toBe(0)
    expect(chunks[chunks.length - 1].span.end).toBe(text.length)
    for (let i = 1; i < chunks.length; i++) {
      expect(chunks[i].ordinal).toBe(i)
      expect(chunks[i].span.start).toBe(chunks[i - 1].span.end)
    }
    // Concatenating every chunk's content reconstructs the full document.
    expect(chunks.map((c) => c.content).join('')).toBe(text)
  })
})
