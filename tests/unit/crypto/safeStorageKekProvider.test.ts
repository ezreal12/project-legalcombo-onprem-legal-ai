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

  it('prefers the async safeStorage API when the Electron build provides it', async () => {
    const encryptStringAsync = vi.fn(async (s: string) => Buffer.from(`aenc:${s}`, 'utf8'))
    const decryptStringAsync = vi.fn(async (b: Buffer) => b.toString('utf8').replace(/^aenc:/, ''))
    const encryptString = vi.fn(() => Buffer.from('SHOULD-NOT-BE-CALLED'))
    const asyncFake: SafeStorageLike = {
      isEncryptionAvailable: () => true,
      encryptString,
      decryptString: () => '',
      encryptStringAsync,
      decryptStringAsync,
    }
    const provider = new SafeStorageKekProvider(asyncFake)
    const dek = Buffer.from('deadbeefdeadbeefdeadbeefdeadbeef')

    const unwrapped = await provider.unwrap(await provider.wrap(dek))

    expect(encryptStringAsync).toHaveBeenCalledTimes(1)
    expect(decryptStringAsync).toHaveBeenCalledTimes(1)
    expect(encryptString).not.toHaveBeenCalled()
    expect(unwrapped.equals(dek)).toBe(true)
  })
})
