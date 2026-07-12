import { describe, it, expect } from 'vitest'
import { toInclusiveDateToIso } from '../../../../src/shared/audit/auditSearch'

describe('toInclusiveDateToIso', () => {
  it('converts a date-only string into the end-of-day ISO instant so the date is inclusive', () => {
    expect(toInclusiveDateToIso('2026-07-01')).toBe('2026-07-01T23:59:59.999Z')
  })

  it('handles a different date correctly (not hardcoded)', () => {
    expect(toInclusiveDateToIso('2025-12-31')).toBe('2025-12-31T23:59:59.999Z')
  })
})
