import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { KeyManager } from '../../../src/main/crypto/keyManager'
import { EnvelopeMetadataStore } from '../../../src/main/crypto/metadataStore'
import { RecoveryCodeKekProvider } from '../../../src/main/crypto/recoveryCodeKekProvider'
import { generateRecoveryCode } from '../../../src/main/crypto/recoveryCode'
import type { KekProvider } from '../../../src/main/crypto/kekProvider'

/** Reversible in-memory KEK stand-in: XOR-wrap so wrap/unwrap are exercised. */
function makeFakeKek(): KekProvider & {
  isAvailable: ReturnType<typeof vi.fn>
  wrap: ReturnType<typeof vi.fn>
  unwrap: ReturnType<typeof vi.fn>
} {
  const mask = 0x5a
  return {
    slotId: 'os-credential-store' as const,
    algorithm: 'fake-xor',
    isAvailable: vi.fn().mockResolvedValue(true),
    wrap: vi.fn(async (dek: Buffer) => Buffer.from(dek.map((b) => b ^ mask))),
    unwrap: vi.fn(async (wrapped: Buffer) => Buffer.from(wrapped.map((b) => b ^ mask))),
  }
}

let baseDir: string
let store: EnvelopeMetadataStore
let kek: ReturnType<typeof makeFakeKek>

beforeEach(() => {
  baseDir = mkdtempSync(join(tmpdir(), 'lc-km-'))
  store = new EnvelopeMetadataStore(baseDir)
  kek = makeFakeKek()
})

afterEach(() => {
  rmSync(baseDir, { recursive: true, force: true })
})

describe('KeyManager.ensureDek', () => {
  it('first run: generates a 32-byte DEK, wraps it, and persists the envelope', async () => {
    const km = new KeyManager(store, kek)

    const dek = await km.ensureDek()

    expect(dek.length).toBe(32)
    expect(kek.wrap).toHaveBeenCalledTimes(1)
    expect(kek.unwrap).not.toHaveBeenCalled()
    expect(store.exists()).toBe(true)
    // the persisted wrapped bytes are NOT the raw DEK (encryption happened)
    const persisted = store.load()
    expect(persisted.slots[0]?.slotId).toBe('os-credential-store')
    expect(Buffer.from(persisted.slots[0]!.wrappedDekB64, 'base64').equals(dek)).toBe(false)
  })

  it('restart: unwraps the stored DEK without re-wrapping and returns identical bytes', async () => {
    const first = await new KeyManager(store, makeFakeKek()).ensureDek()

    // simulate a fresh process: new KeyManager + new KEK provider, same store dir
    const km2 = new KeyManager(store, kek)
    const second = await km2.ensureDek()

    expect(second.equals(first)).toBe(true)
    expect(kek.unwrap).toHaveBeenCalledTimes(1)
    expect(kek.wrap).not.toHaveBeenCalled()
  })

  it('fails fast when the KEK slot is unavailable on first run', async () => {
    kek.isAvailable.mockResolvedValue(false)
    const km = new KeyManager(store, kek)

    await expect(km.ensureDek()).rejects.toThrow(/unavailable/i)
    expect(store.exists()).toBe(false)
  })

  it('rejects a restart when the unwrapped DEK length does not match the envelope (corruption/tamper guard)', async () => {
    await new KeyManager(store, kek).ensureDek()

    const truncatingKek: ReturnType<typeof makeFakeKek> = {
      ...makeFakeKek(),
      isAvailable: vi.fn().mockResolvedValue(true),
      unwrap: vi.fn(async () => Buffer.alloc(16)), // wrong length: envelope expects 32
    }
    const km2 = new KeyManager(store, truncatingKek)

    await expect(km2.ensureDek()).rejects.toThrow(/length/i)
  })
})

/** Remove a slot from the persisted envelope.json, simulating on-disk slot loss. */
function deleteSlotOnDisk(baseDir: string, slotId: string): void {
  const path = join(baseDir, 'envelope.json')
  const env = JSON.parse(readFileSync(path, 'utf8')) as { slots: Array<{ slotId: string }> }
  env.slots = env.slots.filter((s) => s.slotId !== slotId)
  writeFileSync(path, JSON.stringify(env, null, 2))
}

describe('KeyManager recovery slot (slot ②)', () => {
  it('issueRecoverySlot wraps the live DEK and persists a recovery-code slot beside the OS slot', async () => {
    const km = new KeyManager(store, kek)
    const dek = await km.ensureDek()

    const code = generateRecoveryCode()
    await km.issueRecoverySlot(dek, new RecoveryCodeKekProvider(code))

    const env = store.load()
    expect(env.slots).toHaveLength(2)
    expect(env.slots.map((s) => s.slotId).sort()).toEqual(['os-credential-store', 'recovery-code'])
    expect(env.slots.find((s) => s.slotId === 'recovery-code')?.algorithm).toBe(
      'scrypt-aes-256-gcm',
    )
  })

  it('recoverDek unwraps the identical DEK from the recovery code', async () => {
    const km = new KeyManager(store, kek)
    const dek = await km.ensureDek()
    const code = generateRecoveryCode()
    await km.issueRecoverySlot(dek, new RecoveryCodeKekProvider(code))

    const recovered = await km.recoverDek(new RecoveryCodeKekProvider(code))

    expect(recovered.equals(dek)).toBe(true)
  })

  // Acceptance #2: OS credential store slot deleted, DEK recoverable via code alone.
  it('recovers the DEK using ONLY the recovery code after the OS-credential slot is erased on disk', async () => {
    const km = new KeyManager(store, kek)
    const dek = await km.ensureDek()
    const code = generateRecoveryCode()
    await km.issueRecoverySlot(dek, new RecoveryCodeKekProvider(code))

    // Simulate loss of the OS credential store: wipe slot ① from the envelope.
    deleteSlotOnDisk(baseDir, 'os-credential-store')
    expect(store.load().slots.map((s) => s.slotId)).toEqual(['recovery-code'])

    const recovered = await km.recoverDek(new RecoveryCodeKekProvider(code))

    expect(recovered.equals(dek)).toBe(true)
  })

  it('rejects recovery with a wrong code via a clear error', async () => {
    const km = new KeyManager(store, kek)
    const dek = await km.ensureDek()
    await km.issueRecoverySlot(dek, new RecoveryCodeKekProvider(generateRecoveryCode()))

    await expect(
      km.recoverDek(new RecoveryCodeKekProvider(generateRecoveryCode())),
    ).rejects.toThrow(/recovery code|incorrect/i)
  })

  it('recoverDek throws when no recovery slot has been issued', async () => {
    const km = new KeyManager(store, kek)
    await km.ensureDek()

    await expect(
      km.recoverDek(new RecoveryCodeKekProvider(generateRecoveryCode())),
    ).rejects.toThrow(/recovery-code/i)
  })

  it('issueRecoverySlot throws when the envelope has not been initialized', async () => {
    const km = new KeyManager(store, kek)

    await expect(
      km.issueRecoverySlot(Buffer.alloc(32), new RecoveryCodeKekProvider(generateRecoveryCode())),
    ).rejects.toThrow(/not initialized|envelope/i)
  })
})
