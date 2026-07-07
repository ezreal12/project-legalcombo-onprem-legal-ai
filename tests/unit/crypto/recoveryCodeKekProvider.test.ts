import { describe, it, expect } from 'vitest'
import { RecoveryCodeKekProvider } from '../../../src/main/crypto/recoveryCodeKekProvider'

const DEK = Buffer.from('0123456789abcdef0123456789abcdef') // 32 bytes
const CODE = 'ABCD-EFGH-JKMN-PQRS-TVWX-YZ01'

describe('RecoveryCodeKekProvider', () => {
  it('identifies itself as the recovery-code slot with a scrypt/AES-GCM algorithm', () => {
    const provider = new RecoveryCodeKekProvider(CODE)
    expect(provider.slotId).toBe('recovery-code')
    expect(provider.algorithm).toBe('scrypt-aes-256-gcm')
  })

  it('is always available (it is a user-held secret, not an environment capability)', async () => {
    expect(await new RecoveryCodeKekProvider(CODE).isAvailable()).toBe(true)
  })

  it('wrap then unwrap with the same code recovers the exact DEK bytes', async () => {
    const provider = new RecoveryCodeKekProvider(CODE)

    const wrapped = await provider.wrap(DEK)
    const unwrapped = await provider.unwrap(wrapped)

    expect(wrapped.equals(DEK)).toBe(false) // actually encrypted
    expect(unwrapped.equals(DEK)).toBe(true)
  })

  it('never stores the plaintext DEK in the wrapped blob', async () => {
    const wrapped = await new RecoveryCodeKekProvider(CODE).wrap(DEK)
    expect(wrapped.includes(DEK)).toBe(false)
  })

  it('produces a distinct blob on every wrap (random salt + iv)', async () => {
    const provider = new RecoveryCodeKekProvider(CODE)
    const a = await provider.wrap(DEK)
    const b = await provider.wrap(DEK)
    expect(a.equals(b)).toBe(false)
    // both still decrypt back to the DEK
    expect((await provider.unwrap(a)).equals(DEK)).toBe(true)
    expect((await provider.unwrap(b)).equals(DEK)).toBe(true)
  })

  it('unwraps a blob regardless of how the same code is transcribed (case/hyphens)', async () => {
    const wrapped = await new RecoveryCodeKekProvider(CODE).wrap(DEK)

    const messyProvider = new RecoveryCodeKekProvider(`  ${CODE.toLowerCase()}  `)
    expect((await messyProvider.unwrap(wrapped)).equals(DEK)).toBe(true)
  })

  it('fails with a clear error when the wrong code is used to unwrap (GCM auth failure)', async () => {
    const wrapped = await new RecoveryCodeKekProvider(CODE).wrap(DEK)

    const wrong = new RecoveryCodeKekProvider('ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ')
    await expect(wrong.unwrap(wrapped)).rejects.toThrow(/recovery code|incorrect/i)
  })

  it('rejects a malformed recovery code at construction time', () => {
    expect(() => new RecoveryCodeKekProvider('too-short')).toThrow(/length|character|24/i)
  })

  it('rejects a tampered/truncated blob with a clear error rather than a raw crypto throw', async () => {
    const wrapped = await new RecoveryCodeKekProvider(CODE).wrap(DEK)
    const truncated = wrapped.subarray(0, 10)
    await expect(new RecoveryCodeKekProvider(CODE).unwrap(truncated)).rejects.toThrow(
      /recovery|blob|invalid/i,
    )
  })
})
