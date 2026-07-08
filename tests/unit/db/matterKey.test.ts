import { describe, it, expect } from 'vitest'
import { deriveMatterKey, deriveMatterBlobKey } from '../../../src/main/db/matterKey'
import { DEK_BYTE_LENGTH } from '../../../src/main/crypto/dek'

const dek = Buffer.alloc(DEK_BYTE_LENGTH, 0xab)

describe('deriveMatterKey', () => {
  it('returns a 32-byte key suitable as a SQLCipher RAW key', () => {
    const key = deriveMatterKey(dek, 'matter-1')
    expect(key).toBeInstanceOf(Buffer)
    expect(key.length).toBe(DEK_BYTE_LENGTH)
  })

  it('is deterministic — same DEK + matterId yields the same subkey (no key material stored)', () => {
    expect(deriveMatterKey(dek, 'matter-1').equals(deriveMatterKey(dek, 'matter-1'))).toBe(true)
  })

  it('gives cryptographically separated keys for different matters', () => {
    expect(deriveMatterKey(dek, 'matter-1').equals(deriveMatterKey(dek, 'matter-2'))).toBe(false)
  })

  it('derives a different key when the DEK differs', () => {
    const otherDek = Buffer.alloc(DEK_BYTE_LENGTH, 0xcd)
    expect(deriveMatterKey(dek, 'matter-1').equals(deriveMatterKey(otherDek, 'matter-1'))).toBe(false)
  })

  it('never returns the DEK itself — the subkey is a distinct value', () => {
    expect(deriveMatterKey(dek, 'matter-1').equals(dek)).toBe(false)
  })

  it('rejects a DEK that is not 32 bytes (defensive guard against a corrupted key)', () => {
    expect(() => deriveMatterKey(Buffer.alloc(16, 0xab), 'matter-1')).toThrow(/32-byte/i)
  })

  it('rejects an empty matterId (would collapse the HKDF info label)', () => {
    expect(() => deriveMatterKey(dek, '')).toThrow(/matterId/i)
  })
})

describe('deriveMatterBlobKey', () => {
  it('returns a 32-byte key suitable as a libsodium secretstream key', () => {
    const key = deriveMatterBlobKey(dek, 'matter-1')
    expect(key).toBeInstanceOf(Buffer)
    expect(key.length).toBe(DEK_BYTE_LENGTH)
  })

  it('is deterministic — same DEK + matterId yields the same subkey (no key material stored)', () => {
    expect(
      deriveMatterBlobKey(dek, 'matter-1').equals(deriveMatterBlobKey(dek, 'matter-1')),
    ).toBe(true)
  })

  it('gives cryptographically separated keys for different matters', () => {
    expect(deriveMatterBlobKey(dek, 'matter-1').equals(deriveMatterBlobKey(dek, 'matter-2'))).toBe(
      false,
    )
  })

  it('is domain-separated from the SQLCipher matter key for the SAME matter (different HKDF info)', () => {
    // Both are derived from the DEK, but the blob-encryption key MUST NOT equal
    // the DB-encryption key — a single leaked key must not unlock both stores.
    expect(deriveMatterBlobKey(dek, 'matter-1').equals(deriveMatterKey(dek, 'matter-1'))).toBe(
      false,
    )
  })

  it('never returns the DEK itself — the subkey is a distinct value', () => {
    expect(deriveMatterBlobKey(dek, 'matter-1').equals(dek)).toBe(false)
  })

  it('rejects a DEK that is not 32 bytes (defensive guard against a corrupted key)', () => {
    expect(() => deriveMatterBlobKey(Buffer.alloc(16, 0xab), 'matter-1')).toThrow(/32-byte/i)
  })

  it('rejects an empty matterId (would collapse the HKDF info label)', () => {
    expect(() => deriveMatterBlobKey(dek, '')).toThrow(/matterId/i)
  })
})
