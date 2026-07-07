import { describe, it, expect } from 'vitest'
import { parseEffectiveDate } from '../../../src/main/ingestion/statutes/effectiveDate'

describe('parseEffectiveDate', () => {
  it('parses an abbreviated month with a period (Jan.)', () => {
    expect(parseEffectiveDate('Acts 1973, eff. Jan. 1, 1974.')).toBe('1974-01-01')
  })

  it('parses the irregular four-letter Sept. abbreviation', () => {
    expect(parseEffectiveDate('Amended by Acts 1993, eff. Sept. 1, 1994.')).toBe('1994-09-01')
  })

  it('parses a full month name (September)', () => {
    expect(parseEffectiveDate('Acts 2005, eff. September 1, 2005.')).toBe('2005-09-01')
  })

  it('returns the most recent date when several eff. clauses appear', () => {
    const history =
      'Acts 1973, eff. Jan. 1, 1974.  Amended by Acts 1975, eff. Sept. 1, 1975;  Acts 1993, eff. Sept. 1, 1994.'
    expect(parseEffectiveDate(history)).toBe('1994-09-01')
  })

  it('zero-pads single-digit days and months', () => {
    expect(parseEffectiveDate('eff. March 5, 2011.')).toBe('2011-03-05')
  })

  it('returns null when no effective date is present', () => {
    expect(parseEffectiveDate('Renumbered from Penal Code Sec. 2.99.')).toBeNull()
  })
})
