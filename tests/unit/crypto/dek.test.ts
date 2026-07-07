import { describe, it, expect } from 'vitest'
import { generateDek, DEK_BYTE_LENGTH } from '../../../src/main/crypto/dek'

describe('generateDek', () => {
  it('returns a 256-bit (32-byte) key', () => {
    const dek = generateDek()

    expect(Buffer.isBuffer(dek)).toBe(true)
    expect(dek.length).toBe(32)
    expect(DEK_BYTE_LENGTH).toBe(32)
  })

  it('produces a different key on each call (entropy)', () => {
    const a = generateDek()
    const b = generateDek()

    expect(a.equals(b)).toBe(false)
  })
})
