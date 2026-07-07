import { describe, it, expect, vi } from 'vitest'
import {
  SafeStorageKekProvider,
  type SafeStorageLike,
} from '../../../src/main/crypto/safeStorageKekProvider'

/** Fake OS credential store: reversible so wrap→unwrap recovers the DEK. */
function syncFake(available = true): SafeStorageLike {
  return {
    isEncryptionAvailable: () => available,
    encryptString: (s: string) => Buffer.from(`enc:${s}`, 'utf8'),
    decryptString: (b: Buffer) => b.toString('utf8').replace(/^enc:/, ''),
  }
}

describe('SafeStorageKekProvider', () => {
  it('identifies itself as the OS credential store slot', () => {
    expect(new SafeStorageKekProvider(syncFake()).slotId).toBe('os-credential-store')
  })

  it('reports availability from the OS store', async () => {
    expect(await new SafeStorageKekProvider(syncFake(true)).isAvailable()).toBe(true)
    expect(await new SafeStorageKekProvider(syncFake(false)).isAvailable()).toBe(false)
  })

  it('wrap then unwrap recovers the exact DEK bytes', async () => {
    const provider = new SafeStorageKekProvider(syncFake())
    const dek = Buffer.from('0123456789abcdef0123456789abcdef')

    const wrapped = await provider.wrap(dek)
    const unwrapped = await provider.unwrap(wrapped)

    expect(wrapped.equals(dek)).toBe(false) // actually encrypted
    expect(unwrapped.equals(dek)).toBe(true)
  })

  it('calls the synchronous safeStorage API directly (no async variant on the pinned Electron)', async () => {
    const encryptString = vi.fn((s: string) => Buffer.from(`enc:${s}`, 'utf8'))
    const decryptString = vi.fn((b: Buffer) => b.toString('utf8').replace(/^enc:/, ''))
    const fake: SafeStorageLike = {
      isEncryptionAvailable: () => true,
      encryptString,
      decryptString,
    }
    const provider = new SafeStorageKekProvider(fake)
    const dek = Buffer.from('deadbeefdeadbeefdeadbeefdeadbeef')

    const unwrapped = await provider.unwrap(await provider.wrap(dek))

    expect(encryptString).toHaveBeenCalledTimes(1)
    expect(decryptString).toHaveBeenCalledTimes(1)
    expect(unwrapped.equals(dek)).toBe(true)
  })
})
