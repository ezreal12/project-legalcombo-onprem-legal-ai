import { describe, it, expect } from 'vitest'
import { AUDIT_GENESIS_HASH, computeEntryHash } from '../../../src/main/audit/hashChain'

describe('AUDIT_GENESIS_HASH', () => {
  it('is a 64-char hex constant (SHA-256 all-zero sentinel)', () => {
    expect(AUDIT_GENESIS_HASH).toMatch(/^[0-9a-f]{64}$/)
  })
})

describe('computeEntryHash', () => {
  it('is deterministic for the same canonical string and prevHash', () => {
    const a = computeEntryHash('canonical-payload', AUDIT_GENESIS_HASH)
    const b = computeEntryHash('canonical-payload', AUDIT_GENESIS_HASH)
    expect(a).toBe(b)
  })

  it('is a 64-char lowercase hex SHA-256 digest', () => {
    expect(computeEntryHash('x', AUDIT_GENESIS_HASH)).toMatch(/^[0-9a-f]{64}$/)
  })

  it('differs when the canonical payload changes', () => {
    const a = computeEntryHash('payload-a', AUDIT_GENESIS_HASH)
    const b = computeEntryHash('payload-b', AUDIT_GENESIS_HASH)
    expect(a).not.toBe(b)
  })

  it('differs when prevHash changes (chains entries together)', () => {
    const a = computeEntryHash('canonical-payload', AUDIT_GENESIS_HASH)
    const b = computeEntryHash('canonical-payload', 'a'.repeat(64))
    expect(a).not.toBe(b)
  })
})
