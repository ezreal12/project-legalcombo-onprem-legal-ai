import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { KeyManager } from '../../../src/main/crypto/keyManager'
import { EnvelopeMetadataStore } from '../../../src/main/crypto/metadataStore'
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
