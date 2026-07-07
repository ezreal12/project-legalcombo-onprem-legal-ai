import { randomBytes } from 'node:crypto'

/** Length of a Data Encryption Key in bytes (256-bit — SQLCipher RAW key). */
export const DEK_BYTE_LENGTH = 32

/**
 * Generate a fresh random 256-bit Data Encryption Key.
 *
 * The DEK is the single symmetric key that actually encrypts the SQLCipher
 * store (per DR-004 envelope encryption). It is never persisted in the clear —
 * it is wrapped by one or more KEK slots before being written to disk.
 */
export function generateDek(): Buffer {
  return randomBytes(DEK_BYTE_LENGTH)
}
