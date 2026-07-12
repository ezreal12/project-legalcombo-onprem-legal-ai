import { describe, it, expect } from 'vitest'
import { buildAuditCsv } from '../../../src/main/audit/buildAuditCsv'
import type { AuditLogEntry } from '../../../src/shared/audit/auditSearch'

function entry(overrides: Partial<AuditLogEntry> = {}): AuditLogEntry {
  return {
    entryId: 1,
    userId: 'local-user',
    matterId: null,
    timestamp: '2026-07-01T00:00:00.000Z',
    queryText: 'is a voluntary act required?',
    retrievedSources: [],
    responseText: 'yes',
    coverageGap: false,
    prevHash: 'PREV',
    entryHash: 'HASH',
    ...overrides,
  }
}

describe('buildAuditCsv', () => {
  it('renders a header row followed by one row per entry', () => {
    const csv = buildAuditCsv([entry()])
    const lines = csv.trim().split('\n')

    expect(lines[0]).toBe(
      'entryId,userId,matterId,timestamp,queryText,responseText,coverageGap,prevHash,entryHash',
    )
    expect(lines[1]).toBe(
      '1,local-user,,2026-07-01T00:00:00.000Z,is a voluntary act required?,yes,false,PREV,HASH',
    )
  })

  it('renders an empty matterId as an empty CSV field, not the string "null"', () => {
    const csv = buildAuditCsv([entry({ matterId: null })])

    expect(csv).not.toContain('null')
  })

  it('quote-wraps and escapes fields containing a comma', () => {
    const csv = buildAuditCsv([entry({ queryText: 'question, with a comma' })])

    expect(csv).toContain('"question, with a comma"')
  })

  it('quote-wraps and doubles embedded quotes', () => {
    const csv = buildAuditCsv([entry({ responseText: 'the answer is "yes"' })])

    expect(csv).toContain('"the answer is ""yes"""')
  })

  it('quote-wraps fields containing a newline', () => {
    const csv = buildAuditCsv([entry({ responseText: 'line one\nline two' })])

    expect(csv).toContain('"line one\nline two"')
  })

  it('renders multiple entries as multiple rows', () => {
    const csv = buildAuditCsv([entry({ entryId: 1 }), entry({ entryId: 2 })])
    const lines = csv.trim().split('\n')

    expect(lines).toHaveLength(3)
  })

  it('renders a header-only CSV for an empty entry list', () => {
    const csv = buildAuditCsv([])
    const lines = csv.trim().split('\n')

    expect(lines).toHaveLength(1)
  })

  it('never includes legal-evidence wording', () => {
    const csv = buildAuditCsv([entry()])

    expect(csv).not.toMatch(/법적\s*증거|증빙자료|증거능력/)
  })

  describe('CSV formula injection (CWE-1236)', () => {
    it.each([
      ['=', '=cmd|/c calc!A1'],
      ['+', '+1+1'],
      ['-', '-1+1'],
      ['@', '@SUM(1+1)'],
      ['tab', '\tmalicious'],
      ['CR', '\rmalicious'],
    ])(
      'neutralizes a queryText starting with %s by prefixing a leading apostrophe',
      (_label, payload) => {
        const csv = buildAuditCsv([entry({ queryText: payload })])

        // The raw, un-neutralized payload must never appear verbatim...
        expect(csv).not.toContain(`,${payload},`)
        // ...but the same payload prefixed with a leading apostrophe must.
        expect(csv).toContain(`'${payload}`)
      },
    )

    it('neutralizes a responseText starting with a formula trigger character', () => {
      const csv = buildAuditCsv([entry({ responseText: '=HYPERLINK("http://evil.example")' })])

      expect(csv).not.toMatch(/,=HYPERLINK/)
      expect(csv).toContain("'=HYPERLINK")
    })

    it('does not alter a field that does not start with a trigger character', () => {
      const csv = buildAuditCsv([entry({ queryText: 'is a voluntary act required?' })])

      expect(csv).toContain('is a voluntary act required?')
      expect(csv).not.toContain("'is a voluntary act required?")
    })

    it('neutralizes a trigger character preceded by leading whitespace, while preserving that whitespace', () => {
      const csv = buildAuditCsv([entry({ queryText: ' =1+1(A1)' })])

      // The un-neutralized (apostrophe-less) payload must never appear...
      expect(csv).not.toContain(', =1+1(A1),')
      // ...the neutralized form must, with the original leading space intact.
      expect(csv).toContain("' =1+1(A1)")
    })
  })
})
