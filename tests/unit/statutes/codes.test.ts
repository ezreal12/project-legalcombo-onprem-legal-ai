import { describe, it, expect } from 'vitest'
import { EXPECTED_TLC_CODES } from '../../../src/main/ingestion/statutes/codes'

describe('EXPECTED_TLC_CODES', () => {
  it('lists exactly 31 authoritative TLC codes', () => {
    expect(EXPECTED_TLC_CODES).toHaveLength(31)
  })

  it('contains no duplicate codes', () => {
    expect(new Set(EXPECTED_TLC_CODES).size).toBe(EXPECTED_TLC_CODES.length)
  })

  it('includes the Penal Code (PE) regression target', () => {
    expect(EXPECTED_TLC_CODES).toContain('PE')
  })

  it('includes the un-annotated Insurance Code Not Codified (I1)', () => {
    expect(EXPECTED_TLC_CODES).toContain('I1')
  })
})
