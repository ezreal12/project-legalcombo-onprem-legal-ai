import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { detectEnumeration } from '../../../../src/main/rag/chunking/enumeration'
import { parseChapterHtml } from '../../../../src/main/ingestion/statutes/parse'

const here = dirname(fileURLToPath(import.meta.url))
const pe2Html = readFileSync(join(here, '../../../fixtures/statutes/pe.2.htm'), 'utf8')
const sections = parseChapterHtml(pe2Html, { code: 'PE' })
const byNumber = (n: string) => {
  const s = sections.find((x) => x.sectionNumber === n)
  if (!s) throw new Error(`section ${n} not parsed`)
  return s
}

describe('detectEnumeration', () => {
  it('returns null when there is no marker sequence', () => {
    expect(detectEnumeration('All persons are presumed to be innocent. The end.')).toBeNull()
  })

  it('returns null for a lone marker (needs at least two)', () => {
    expect(detectEnumeration('(a) the only labeled clause with nothing after it')).toBeNull()
  })

  it('splits a simple (a)/(b) body into gapless labeled segments', () => {
    const text = '(a) first subsection here. (b) second subsection here.'
    const result = detectEnumeration(text)
    expect(result?.kind).toBe('alpha-lower')
    expect(result?.segments.map((s) => s.label)).toEqual(['(a)', '(b)'])
    expect(result?.segments[0].start).toBe(0)
    // gapless + full coverage
    expect(result?.segments[0].end).toBe(result?.segments[1].start)
    expect(result?.segments[1].end).toBe(text.length)
  })

  it('detects numeric and upper-alpha sequences', () => {
    expect(detectEnumeration('(1) one thing. (2) another thing.')?.kind).toBe('num')
    expect(detectEnumeration('(A) one thing. (B) another thing.')?.kind).toBe('alpha-upper')
  })

  it('emits a leading intro segment for text before the first marker', () => {
    const text = 'General rule follows. (a) first. (b) second.'
    const result = detectEnumeration(text)
    expect(result?.segments[0].label).toBeUndefined()
    expect(result?.segments[0].start).toBe(0)
    expect(result?.segments[1].label).toBe('(a)')
    expect(result?.segments[0].end).toBe(result?.segments[1].start)
  })

  it('ignores a stray in-prose "(b)," and splits Penal Code 2.05 at the real (a)/(b)', () => {
    // 2.05(a) contains "...provided by Subsection (b), when..." at offset ~37;
    // that stray reference must NOT be treated as the top-level (b) marker.
    const text = byNumber('2.05').text
    const result = detectEnumeration(text)
    expect(result?.kind).toBe('alpha-lower')
    expect(result?.segments.map((s) => s.label)).toEqual(['(a)', '(b)'])
    // The real (b) is far into the section, not the stray at offset 37.
    expect(result!.segments[1].start).toBeGreaterThan(1000)
    // Gapless, full coverage of the section.
    expect(result!.segments[0].start).toBe(0)
    expect(result!.segments[0].end).toBe(result!.segments[1].start)
    expect(result!.segments[1].end).toBe(text.length)
  })

  it('detects the nested (1)/(2) sequence inside 2.05(a)', () => {
    const top = detectEnumeration(byNumber('2.05').text)!
    const subA = byNumber('2.05').text.slice(top.segments[0].start, top.segments[0].end)
    const nested = detectEnumeration(subA)
    expect(nested?.kind).toBe('num')
    expect(nested!.segments.length).toBeGreaterThanOrEqual(2)
  })
})
