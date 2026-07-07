import type { KekSlotId } from './kekProvider'

/** Current on-disk envelope schema version. Bump only on breaking changes. */
export const ENVELOPE_VERSION = 1 as const

/** One KEK slot's record: which key wrapped the DEK, and the wrapped bytes. */
export interface EnvelopeSlot {
  slotId: KekSlotId
  /** Human-readable wrap algorithm (e.g. 'electron-safeStorage'). */
  algorithm: string
  /** The DEK wrapped by this slot's KEK, base64-encoded. */
  wrappedDekB64: string
  /** ISO-8601 timestamp when this slot was created. */
  createdAt: string
}

/**
 * The envelope persisted alongside the encrypted store. Holds one random DEK,
 * wrapped independently by each KEK slot (DR-004). Adding a slot never
 * re-encrypts the DEK — every slot wraps the same key.
 */
export interface Envelope {
  version: typeof ENVELOPE_VERSION
  /** 'raw' = DEK used directly as the SQLCipher RAW key (no PBKDF2 re-derivation). */
  kdf: 'raw'
  dekLengthBytes: number
  slots: EnvelopeSlot[]
}

export interface SlotInput {
  slotId: KekSlotId
  algorithm: string
  wrappedDek: Buffer
  /** Defaults to now; injectable for deterministic tests. */
  createdAt?: string
}

function toSlot(input: SlotInput): EnvelopeSlot {
  return {
    slotId: input.slotId,
    algorithm: input.algorithm,
    wrappedDekB64: input.wrappedDek.toString('base64'),
    createdAt: input.createdAt ?? new Date().toISOString(),
  }
}

/** Create a fresh envelope wrapping a DEK with its first KEK slot. */
export function createEnvelope(
  input: SlotInput & { dekLengthBytes: number },
): Envelope {
  return {
    version: ENVELOPE_VERSION,
    kdf: 'raw',
    dekLengthBytes: input.dekLengthBytes,
    slots: [toSlot(input)],
  }
}

/**
 * Return a new envelope with an additional KEK slot appended. Immutable — the
 * input envelope is not mutated. Throws if the slot id is already present.
 */
export function addSlot(env: Envelope, input: SlotInput): Envelope {
  if (findSlot(env, input.slotId)) {
    throw new Error(`KEK slot '${input.slotId}' already exists in envelope`)
  }
  return { ...env, slots: [...env.slots, toSlot(input)] }
}

/**
 * Return a new envelope with `input`'s slot upserted: overwritten in place if a
 * slot with that id already exists, otherwise appended. Immutable — the input is
 * not mutated. Used to (re-)issue the recovery-code slot idempotently, so a
 * retried or rotated issuance never throws on an already-present slot.
 */
export function replaceSlot(env: Envelope, input: SlotInput): Envelope {
  if (!findSlot(env, input.slotId)) {
    return addSlot(env, input)
  }
  return {
    ...env,
    slots: env.slots.map((s) => (s.slotId === input.slotId ? toSlot(input) : s)),
  }
}

/** Find a slot by id, or undefined if the envelope has no such slot. */
export function findSlot(env: Envelope, slotId: KekSlotId): EnvelopeSlot | undefined {
  return env.slots.find((s) => s.slotId === slotId)
}

/** Decode a slot's wrapped DEK back into raw bytes. */
export function getWrappedDek(slot: EnvelopeSlot): Buffer {
  return Buffer.from(slot.wrappedDekB64, 'base64')
}

/** Serialize an envelope to a JSON string for on-disk storage. */
export function serializeEnvelope(env: Envelope): string {
  return JSON.stringify(env, null, 2)
}

/** Parse and validate an envelope from JSON. Throws on malformed or unknown version. */
export function parseEnvelope(text: string): Envelope {
  const raw = JSON.parse(text) as unknown
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('Invalid envelope: not an object')
  }
  const env = raw as Partial<Envelope>
  if (env.version !== ENVELOPE_VERSION) {
    throw new Error(`Unsupported envelope version: ${String(env.version)}`)
  }
  if (!Array.isArray(env.slots)) {
    throw new Error('Invalid envelope: missing slots')
  }
  return env as Envelope
}
