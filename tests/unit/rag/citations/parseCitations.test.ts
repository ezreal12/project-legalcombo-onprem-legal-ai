import { describe, it, expect } from 'vitest'
import { parseCitations } from '../../../../src/main/rag/citations/parseCitations'
import { normalizeReporter, normalizeCaseName, normalizeStatuteKey } from '../../../../src/main/rag/citations/normalize'

const raws = (text: string) => parseCitations(text).map((c) => c.raw)

describe('parseCitations - reporter citations', () => {
  it('extracts a reporter citation and its exact span', () => {
    const text = 'The court held X. See 607 S.W.3d 790 for details.'
    const [c] = parseCitations(text).filter((c) => c.kind === 'reporter')
    expect(c.raw).toBe('607 S.W.3d 790')
    expect(text.slice(c.span.start, c.span.end)).toBe('607 S.W.3d 790')
    expect(c.key).toBe(normalizeReporter('607 S.W.3d 790'))
  })

  it('handles U.S. and older 2d series reporters', () => {
    expect(raws('cited in 410 U.S. 113 and 100 S.W.2d 20')).toEqual(['410 U.S. 113', '100 S.W.2d 20'])
  })
})

describe('parseCitations - case names', () => {
  it('extracts an X v. Y case name', () => {
    const [c] = parseCitations('As held in Brooks v. State, the standard applies.').filter(
      (c) => c.kind === 'caseName',
    )
    expect(c.raw).toBe('Brooks v. State')
    expect(c.key).toBe(normalizeCaseName('Brooks v. State'))
  })

  it('keeps multi-word party names intact (connectors included)', () => {
    const [c] = parseCitations('See Brown v. Board of Education for the rule.').filter(
      (c) => c.kind === 'caseName',
    )
    expect(c.raw).toBe('Brown v. Board of Education')
  })

  it('extracts Ex parte and In re forms', () => {
    expect(raws('The writ in Ex parte Perry was granted.')).toContain('Ex parte Perry')
    expect(raws('The petition In re Allen was denied.')).toContain('In re Allen')
  })
})

describe('parseCitations - statute sections', () => {
  it('extracts a Code Sec. N citation', () => {
    const [c] = parseCitations('Under Tex. Penal Code Sec. 2.05, the charge stands.').filter(
      (c) => c.kind === 'statute',
    )
    expect(c.key).toBe(normalizeStatuteKey('Penal Code', '2.05'))
  })

  it('extracts the "Section N of the Code" ordering', () => {
    const [c] = parseCitations('See Section 2.05 of the Texas Penal Code.').filter(
      (c) => c.kind === 'statute',
    )
    expect(c.key).toBe(normalizeStatuteKey('Penal Code', '2.05'))
  })

  it('extracts a section-symbol citation with a subsection', () => {
    const [c] = parseCitations('The instruction under Penal Code § 2.05(a) is required.').filter(
      (c) => c.kind === 'statute',
    )
    expect(c.key).toBe(normalizeStatuteKey('Penal Code', '2.05'))
  })
})

describe('parseCitations - precision guard', () => {
  it('does not invent citations from ordinary prose', () => {
    const prose =
      'The defendant walked to Main Street and argued very forcefully that the ruling was correct. ' +
      'The judge disagreed. This paragraph cites nothing at all.'
    expect(parseCitations(prose)).toEqual([])
  })
})
