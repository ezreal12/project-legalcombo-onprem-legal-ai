import { randomBytes } from 'node:crypto'

/**
 * One-time recovery code (DR-004, KEK slot ②).
 *
 * A high-entropy secret shown to the user exactly once at install time, used to
 * derive the second KEK that independently wraps the same DEK. If the OS
 * credential store (slot ①) is ever lost, this code alone can unwrap the DEK.
 *
 * Format: 120 bits of entropy encoded as 24 Crockford base32 characters,
 * displayed as 6 hyphen-separated groups of 4 so it is easy to transcribe by
 * hand. Crockford base32 excludes the visually ambiguous letters I, L, O, U.
 *
 * Pure `node:crypto` only — no native/npm crypto dependency (DR-004 constraint).
 */

/** Crockford base32 alphabet — 32 symbols, ambiguous I/L/O/U removed. */
const CROCKFORD_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

/** Bytes of entropy per code: 15 bytes = 120 bits = exactly 24 base32 chars. */
const ENTROPY_BYTES = 15

/** Number of Crockford characters in a normalized recovery code. */
export const RECOVERY_CODE_LENGTH = 24

const GROUP_SIZE = 4

/**
 * Generate a fresh recovery code in its human-facing display form
 * (`XXXX-XXXX-XXXX-XXXX-XXXX-XXXX`). The returned string is the ONLY place the
 * secret exists; it is never persisted in the clear.
 */
export function generateRecoveryCode(): string {
  const bytes = randomBytes(ENTROPY_BYTES)
  const payload = encodeCrockford(bytes)
  const groups: string[] = []
  for (let i = 0; i < payload.length; i += GROUP_SIZE) {
    groups.push(payload.slice(i, i + GROUP_SIZE))
  }
  return groups.join('-')
}

/**
 * Normalize user-entered code into the canonical 24-char Crockford payload that
 * KEK derivation consumes. Tolerant of how a human transcribes it: case,
 * hyphens and whitespace are ignored, and the classic confusables are folded
 * (I/L→1, O→0) per the Crockford spec. Throws a clear error on any remaining
 * out-of-alphabet character or a wrong-length payload so obviously malformed
 * input fails fast, before any (deliberately slow) key derivation is attempted.
 */
export function normalizeRecoveryCode(input: string): string {
  const cleaned = input
    .toUpperCase()
    .replace(/[\s-]/g, '')
    .replace(/[IL]/g, '1')
    .replace(/O/g, '0')

  for (const ch of cleaned) {
    if (!CROCKFORD_ALPHABET.includes(ch)) {
      throw new Error(`Recovery code contains an invalid character: '${ch}'`)
    }
  }
  if (cleaned.length !== RECOVERY_CODE_LENGTH) {
    throw new Error(
      `Recovery code must be ${RECOVERY_CODE_LENGTH} characters, got ${cleaned.length}`,
    )
  }
  return cleaned
}

/** Encode a byte buffer as Crockford base32 (5 bits per output character). */
function encodeCrockford(bytes: Buffer): string {
  let bits = 0
  let value = 0
  let out = ''
  for (const byte of bytes) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      bits -= 5
      out += CROCKFORD_ALPHABET[(value >>> bits) & 0x1f]
    }
  }
  if (bits > 0) {
    out += CROCKFORD_ALPHABET[(value << (5 - bits)) & 0x1f]
  }
  return out
}
