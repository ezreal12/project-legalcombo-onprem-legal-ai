import { hkdfSync } from 'node:crypto'
import { DEK_BYTE_LENGTH } from '../crypto/dek'

/**
 * Empty salt: the DEK is already a full-entropy 256-bit key, so HKDF is used
 * purely for domain separation (extract-then-expand with a per-matter `info`
 * label), not to add entropy. A fixed salt keeps derivation deterministic so no
 * new key material ever has to be persisted.
 */
const MATTER_KEY_SALT = Buffer.alloc(0)

/**
 * Derive a per-matter SQLCipher subkey from the app DEK via HKDF-SHA256.
 *
 * Each matter's encrypted sqlite-vec file is keyed with its own subkey so a
 * single leaked file cannot be opened with another matter's key, yet **zero new
 * key material is stored** — the subkey is deterministically re-derived from the
 * DEK (already unwrapped by the DR-004 envelope) plus the matterId. The result
 * is a full 32-byte value usable directly as a SQLCipher RAW key by
 * {@link openEncryptedDatabase}.
 */
export function deriveMatterKey(dek: Buffer, matterId: string): Buffer {
  if (dek.length !== DEK_BYTE_LENGTH) {
    throw new Error(
      `matter key derivation requires a ${DEK_BYTE_LENGTH}-byte (256-bit) DEK, got ${dek.length}`,
    )
  }
  if (matterId.length === 0) {
    throw new Error('deriveMatterKey requires a non-empty matterId for domain separation')
  }

  const info = Buffer.from(`matter:${matterId}`, 'utf8')
  const derived = hkdfSync('sha256', dek, MATTER_KEY_SALT, info, DEK_BYTE_LENGTH)
  return Buffer.from(derived)
}
