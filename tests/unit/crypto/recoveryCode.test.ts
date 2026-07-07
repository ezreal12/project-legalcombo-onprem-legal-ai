import { describe, it, expect } from 'vitest'
import {
  generateRecoveryCode,
  normalizeRecoveryCode,
  RECOVERY_CODE_LENGTH,
} from '../../../src/main/crypto/recoveryCode'

/** Crockford base32 alphabet (excludes I, L, O, U). */
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

describe('generateRecoveryCode', () => {
  it('formats as 6 hyphen-separated groups of 4 Crockford base32 chars', () => {
    const code = generateRecoveryCode()

    expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){5}$/)
    // display form: 24 payload chars + 5 hyphens
    expect(code).toHaveLength(29)
  })

  it('uses only Crockford alphabet characters (never I, L, O, or U)', () => {
    for (let i = 0; i < 50; i++) {
      for (const ch of generateRecoveryCode().replace(/-/g, '')) {
        expect(CROCKFORD).toContain(ch)
      }
    }
  })

  it('normalizes to a 24-character payload (120 bits of entropy)', () => {
    expect(normalizeRecoveryCode(generateRecoveryCode())).toHaveLength(RECOVERY_CODE_LENGTH)
    expect(RECOVERY_CODE_LENGTH).toBe(24)
  })

  it('produces a different code on every call', () => {
    const codes = new Set(Array.from({ length: 100 }, () => generateRecoveryCode()))
    expect(codes.size).toBe(100)
  })
})

describe('normalizeRecoveryCode', () => {
  it('round-trips a freshly generated code to its hyphen-free uppercase payload', () => {
    const code = generateRecoveryCode()
    expect(normalizeRecoveryCode(code)).toBe(code.replace(/-/g, ''))
  })

  it('uppercases, and strips hyphens and surrounding whitespace', () => {
    const code = generateRecoveryCode()
    const messy = `  ${code.toLowerCase()}  `
    expect(normalizeRecoveryCode(messy)).toBe(code.replace(/-/g, ''))
  })

  it('maps common transcription confusables I/L→1 and O→0', () => {
    // 24 chars using the confusable letters the user might have written down.
    const written = 'ILOilo' + '1'.repeat(18)
    expect(normalizeRecoveryCode(written)).toBe('110110' + '1'.repeat(18))
  })

  it('rejects characters outside the alphabet with a clear error', () => {
    const bad = 'U'.repeat(24) // U is excluded from Crockford base32
    expect(() => normalizeRecoveryCode(bad)).toThrow(/invalid|character/i)
  })

  it('rejects a payload of the wrong length with a clear error', () => {
    expect(() => normalizeRecoveryCode('ABCD')).toThrow(/length|24/i)
  })
})
