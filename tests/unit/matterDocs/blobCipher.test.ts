import { describe, it, expect, vi } from 'vitest'
import { randomBytes } from 'node:crypto'
import {
  encryptBlob,
  decryptBlob,
  BLOB_CHUNK_SIZE,
  YIELD_EVERY_N_FRAMES,
} from '../../../src/main/matterDocs/blobCipher'

const key = Buffer.alloc(32, 0x11)

describe('blobCipher (libsodium crypto_secretstream)', () => {
  it('round-trips a plaintext blob back to the original bytes', async () => {
    const plaintext = Buffer.from('Confidential matter document — privileged.\n', 'utf8')
    const ciphertext = await encryptBlob(plaintext, key)
    const decrypted = await decryptBlob(ciphertext, key)
    expect(decrypted.equals(plaintext)).toBe(true)
  })

  it('produces ciphertext that does not contain the plaintext needle', async () => {
    const plaintext = Buffer.from('SECRET-BLOB-NEEDLE-12345', 'utf8')
    const ciphertext = await encryptBlob(plaintext, key)
    expect(ciphertext.includes(plaintext)).toBe(false)
    // And it must differ from the plaintext entirely.
    expect(ciphertext.equals(plaintext)).toBe(false)
  })

  it('fails to decrypt with the wrong key (authenticated encryption)', async () => {
    const plaintext = Buffer.from('privileged', 'utf8')
    const ciphertext = await encryptBlob(plaintext, key)
    const wrongKey = Buffer.alloc(32, 0x22)
    await expect(decryptBlob(ciphertext, wrongKey)).rejects.toThrow()
  })

  it('round-trips a multi-chunk blob larger than the stream chunk size', async () => {
    // Force several secretstream frames so the multi-chunk push/pull path is exercised.
    const plaintext = randomBytes(BLOB_CHUNK_SIZE * 3 + 7)
    const ciphertext = await encryptBlob(plaintext, key)
    // Overhead + at least one length-prefixed frame per chunk means it grew.
    expect(ciphertext.length).toBeGreaterThan(plaintext.length)
    const decrypted = await decryptBlob(ciphertext, key)
    expect(decrypted.equals(plaintext)).toBe(true)
  })

  it('detects tampering — a flipped ciphertext byte fails authentication', async () => {
    const plaintext = Buffer.from('tamper-me', 'utf8')
    const ciphertext = await encryptBlob(plaintext, key)
    // Flip a byte in the framed body (past the 24-byte header).
    const tampered = Buffer.from(ciphertext)
    tampered[tampered.length - 1] ^= 0xff
    await expect(decryptBlob(tampered, key)).rejects.toThrow()
  })

  it('round-trips an empty blob', async () => {
    const ciphertext = await encryptBlob(Buffer.alloc(0), key)
    const decrypted = await decryptBlob(ciphertext, key)
    expect(decrypted.length).toBe(0)
  })

  it('rejects a truncated stream that is missing its FINAL frame', async () => {
    const plaintext = randomBytes(BLOB_CHUNK_SIZE * 2)
    const ciphertext = await encryptBlob(plaintext, key)
    // Drop the trailing frame so the FINAL tag never arrives.
    const truncated = ciphertext.subarray(0, ciphertext.length - BLOB_CHUNK_SIZE)
    await expect(decryptBlob(truncated, key)).rejects.toThrow()
  })

  it('yields the event loop periodically while encrypting a large blob (keeps main process responsive)', async () => {
    const setImmediateSpy = vi.spyOn(global, 'setImmediate')
    // Enough frames to cross the yield threshold at least twice.
    const plaintext = randomBytes(BLOB_CHUNK_SIZE * YIELD_EVERY_N_FRAMES * 2 + 1)
    await encryptBlob(plaintext, key)
    expect(setImmediateSpy.mock.calls.length).toBeGreaterThanOrEqual(2)
    setImmediateSpy.mockRestore()
  })

  it('yields the event loop periodically while decrypting a large blob (keeps main process responsive)', async () => {
    const plaintext = randomBytes(BLOB_CHUNK_SIZE * YIELD_EVERY_N_FRAMES * 2 + 1)
    const ciphertext = await encryptBlob(plaintext, key)

    const setImmediateSpy = vi.spyOn(global, 'setImmediate')
    await decryptBlob(ciphertext, key)
    expect(setImmediateSpy.mock.calls.length).toBeGreaterThanOrEqual(2)
    setImmediateSpy.mockRestore()
  })

  it('does not yield for a small single-frame blob (no unnecessary overhead)', async () => {
    const setImmediateSpy = vi.spyOn(global, 'setImmediate')
    await encryptBlob(Buffer.from('small', 'utf8'), key)
    expect(setImmediateSpy).not.toHaveBeenCalled()
    setImmediateSpy.mockRestore()
  })
})
