import { describe, it, expect } from 'vitest'
import { toInclusiveDateToIso, assertAuditSearchFilter } from '../../../../src/shared/audit/auditSearch'

describe('toInclusiveDateToIso', () => {
  it('converts a date-only string into the end-of-day ISO instant so the date is inclusive', () => {
    expect(toInclusiveDateToIso('2026-07-01')).toBe('2026-07-01T23:59:59.999Z')
  })

  it('handles a different date correctly (not hardcoded)', () => {
    expect(toInclusiveDateToIso('2025-12-31')).toBe('2025-12-31T23:59:59.999Z')
  })
})

describe('assertAuditSearchFilter', () => {
  it('accepts an empty filter (no fields)', () => {
    expect(assertAuditSearchFilter({})).toEqual({
      matterId: undefined,
      dateFrom: undefined,
      dateTo: undefined,
      coverageGapOnly: undefined,
    })
  })

  it('accepts a fully-populated, well-typed filter', () => {
    const filter = {
      matterId: 'm1',
      dateFrom: '2026-01-01T00:00:00.000Z',
      dateTo: '2026-02-01T23:59:59.999Z',
      coverageGapOnly: true,
    }
    expect(assertAuditSearchFilter(filter)).toEqual(filter)
  })

  it('accepts matterId: null (the "unscoped entries only" filter)', () => {
    expect(assertAuditSearchFilter({ matterId: null }).matterId).toBeNull()
  })

  it('rejects a non-object payload', () => {
    expect(() => assertAuditSearchFilter('not-an-object')).toThrow(/filter object/i)
    expect(() => assertAuditSearchFilter(null)).toThrow(/filter object/i)
  })

  it('rejects a non-string, non-null matterId', () => {
    expect(() => assertAuditSearchFilter({ matterId: ['m1'] })).toThrow(/matterId/i)
    expect(() => assertAuditSearchFilter({ matterId: 42 })).toThrow(/matterId/i)
    expect(() => assertAuditSearchFilter({ matterId: {} })).toThrow(/matterId/i)
  })

  it('rejects a malformed dateFrom', () => {
    expect(() => assertAuditSearchFilter({ dateFrom: 'not-a-date' })).toThrow(/dateFrom/i)
    expect(() => assertAuditSearchFilter({ dateFrom: 12345 })).toThrow(/dateFrom/i)
  })

  it('rejects a malformed dateTo', () => {
    expect(() => assertAuditSearchFilter({ dateTo: '2026-13-99' })).toThrow(/dateTo/i)
  })

  it('rejects a non-boolean coverageGapOnly', () => {
    expect(() => assertAuditSearchFilter({ coverageGapOnly: 'yes' })).toThrow(/coverageGapOnly/i)
  })
})
