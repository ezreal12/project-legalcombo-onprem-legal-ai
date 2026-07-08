import { describe, it, expect } from 'vitest'
import {
  normalizeReporter,
  normalizeCaseName,
  normalizeStatuteKey,
} from '../../../../src/main/rag/citations/normalize'

describe('normalizeReporter', () => {
  it('makes spacing and case irrelevant so equivalent citations collide', () => {
    expect(normalizeReporter('607 S.W.3d 790')).toBe(normalizeReporter('607 s.w.3d 790'))
    expect(normalizeReporter('100 S.W. 2d 20')).toBe(normalizeReporter('100 S.W.2d 20'))
    expect(normalizeReporter('  410   U.S.  113 ')).toBe(normalizeReporter('410 U.S. 113'))
  })

  it('keeps genuinely different citations distinct', () => {
    expect(normalizeReporter('607 S.W.3d 790')).not.toBe(normalizeReporter('607 S.W.3d 791'))
    expect(normalizeReporter('607 S.W.3d 790')).not.toBe(normalizeReporter('607 S.W.2d 790'))
  })
})

describe('normalizeCaseName', () => {
  it('unifies the v. abbreviation and surrounding whitespace/case', () => {
    expect(normalizeCaseName('Brooks v. State')).toBe(normalizeCaseName('brooks vs state'))
    expect(normalizeCaseName('Brooks   v  State')).toBe(normalizeCaseName('Brooks v. State'))
  })

  it('drops trailing punctuation left over from prose', () => {
    expect(normalizeCaseName('Brooks v. State,')).toBe(normalizeCaseName('Brooks v. State'))
    expect(normalizeCaseName('Brooks v. State.')).toBe(normalizeCaseName('Brooks v. State'))
  })

  it('keeps distinct parties distinct', () => {
    expect(normalizeCaseName('Brooks v. State')).not.toBe(normalizeCaseName('Jackson v. State'))
  })

  it('preserves Ex parte / In re forms', () => {
    expect(normalizeCaseName('Ex parte Perry')).toBe(normalizeCaseName('ex parte perry'))
    expect(normalizeCaseName('Ex parte Perry')).not.toBe(normalizeCaseName('In re Perry'))
  })
})

describe('normalizeStatuteKey', () => {
  it('strips the Texas jurisdiction prefix and lowercases the code', () => {
    expect(normalizeStatuteKey('Texas Penal Code', '2.05')).toBe(
      normalizeStatuteKey('Penal Code', '2.05'),
    )
    expect(normalizeStatuteKey('Tex. Penal Code', '2.05')).toBe(
      normalizeStatuteKey('penal code', '2.05'),
    )
  })

  it('matches a subsection citation to its section', () => {
    expect(normalizeStatuteKey('Penal Code', '2.05(a)')).toBe(
      normalizeStatuteKey('Penal Code', '2.05'),
    )
  })

  it('keeps different sections and codes distinct', () => {
    expect(normalizeStatuteKey('Penal Code', '2.05')).not.toBe(
      normalizeStatuteKey('Penal Code', '2.06'),
    )
    expect(normalizeStatuteKey('Penal Code', '2.05')).not.toBe(
      normalizeStatuteKey('Family Code', '2.05'),
    )
  })
})
