import { describe, it, expect } from 'vitest'
import {
  createEnvelope,
  addSlot,
  findSlot,
  getWrappedDek,
  serializeEnvelope,
  parseEnvelope,
  ENVELOPE_VERSION,
} from '../../../src/main/crypto/envelope'

const wrapped = Buffer.from('wrapped-dek-bytes')

function osSlotEnvelope() {
  return createEnvelope({
    slotId: 'os-credential-store',
    algorithm: 'electron-safeStorage',
    wrappedDek: wrapped,
    dekLengthBytes: 32,
  })
}

describe('createEnvelope', () => {
  it('produces a versioned envelope that identifies the wrapping slot', () => {
    const env = osSlotEnvelope()

    expect(env.version).toBe(ENVELOPE_VERSION)
    expect(env.kdf).toBe('raw')
    expect(env.dekLengthBytes).toBe(32)
    expect(env.slots).toHaveLength(1)
    expect(env.slots[0]?.slotId).toBe('os-credential-store')
    expect(env.slots[0]?.algorithm).toBe('electron-safeStorage')
    expect(env.slots[0]?.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/)
  })

  it('stores the wrapped DEK as base64 and round-trips the exact bytes', () => {
    const env = osSlotEnvelope()
    const slot = findSlot(env, 'os-credential-store')

    expect(slot).toBeDefined()
    expect(getWrappedDek(slot!).equals(wrapped)).toBe(true)
  })
})

describe('serialize/parse', () => {
  it('round-trips through JSON', () => {
    const env = osSlotEnvelope()

    const parsed = parseEnvelope(serializeEnvelope(env))

    expect(parsed).toEqual(env)
  })

  it('rejects an unknown envelope version', () => {
    const bad = JSON.stringify({ version: 999, kdf: 'raw', dekLengthBytes: 32, slots: [] })

    expect(() => parseEnvelope(bad)).toThrow(/version/i)
  })

  it('rejects malformed JSON', () => {
    expect(() => parseEnvelope('{not json')).toThrow()
  })
})

describe('addSlot', () => {
  it('adds a second KEK slot for the SAME DEK without touching the first', () => {
    const env = osSlotEnvelope()

    const withRecovery = addSlot(env, {
      slotId: 'recovery-code',
      algorithm: 'argon2id',
      wrappedDek: Buffer.from('recovery-wrapped'),
    })

    expect(withRecovery.slots).toHaveLength(2)
    // original slot untouched (same wrapped bytes — DEK not re-encrypted)
    expect(getWrappedDek(findSlot(withRecovery, 'os-credential-store')!).equals(wrapped)).toBe(true)
    expect(findSlot(withRecovery, 'recovery-code')).toBeDefined()
    // immutability: original envelope unchanged
    expect(env.slots).toHaveLength(1)
  })

  it('rejects adding a duplicate slot id', () => {
    const env = osSlotEnvelope()

    expect(() =>
      addSlot(env, {
        slotId: 'os-credential-store',
        algorithm: 'electron-safeStorage',
        wrappedDek: wrapped,
      }),
    ).toThrow(/already exists/i)
  })
})
