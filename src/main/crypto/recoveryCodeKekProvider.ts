import {
  scrypt,
  randomBytes,
  createCipheriv,
  createDecipheriv,
  type BinaryLike,
  type ScryptOptions,
} from 'node:crypto'
import { promisify } from 'node:util'
import type { KekProvider } from './kekProvider'
import { normalizeRecoveryCode } from './recoveryCode'

// `scrypt` is overloaded (with/without an options object); pin promisify to the
// options-taking overload we actually call, so it doesn't infer the 3-arg one.
const scryptAsync = promisify(scrypt) as (
  password: BinaryLike,
  salt: BinaryLike,
  keylen: number,
  options: ScryptOptions,
) => Promise<Buffer>

/**
 * KEK slot ② (DR-004): wraps/unwraps the DEK with a key derived from the
 * one-time recovery code. Lets the DEK be recovered from the printed code alone
 * when the OS credential store (slot ①) is lost.
 *
 * Pure `node:crypto` — no native/npm crypto dependency:
 *   - KDF:  scrypt over the normalized code + a random per-blob salt → 256-bit KEK.
 *   - AEAD: AES-256-GCM. A wrong code fails the GCM auth tag on unwrap, which is
 *           surfaced as a clear "incorrect recovery code" error.
 *
 * Opaque wrapped-blob layout (the envelope treats these bytes as opaque):
 *   version(1) || salt(16) || iv(12) || authTag(16) || ciphertext(DEK length)
 */
const VERSION = 1
const SALT_BYTES = 16
const IV_BYTES = 12
const AUTH_TAG_BYTES = 16
const KEK_BYTES = 32

// scrypt cost parameters. N=2^15 needs ~32MB, which sits right at Node's default
// 32MB `maxmem` cap and would throw — so `maxmem` is raised explicitly to 64MB.
const SCRYPT_N = 1 << 15
const SCRYPT_R = 8
const SCRYPT_P = 1
const SCRYPT_MAXMEM = 64 * 1024 * 1024

const HEADER_BYTES = 1 + SALT_BYTES + IV_BYTES + AUTH_TAG_BYTES

export class RecoveryCodeKekProvider implements KekProvider {
  readonly slotId = 'recovery-code' as const
  readonly algorithm = 'scrypt-aes-256-gcm'

  private readonly normalizedCode: string

  /** @param recoveryCode raw user-entered code; normalized (and validated) here. */
  constructor(recoveryCode: string) {
    this.normalizedCode = normalizeRecoveryCode(recoveryCode)
  }

  async isAvailable(): Promise<boolean> {
    // The recovery code is a secret the user holds, not an environment feature —
    // its usability is proven by a successful unwrap, not by a capability probe.
    return true
  }

  async wrap(dek: Buffer): Promise<Buffer> {
    const salt = randomBytes(SALT_BYTES)
    const iv = randomBytes(IV_BYTES)
    const kek = await this.deriveKek(salt)
    const cipher = createCipheriv('aes-256-gcm', kek, iv)
    const ciphertext = Buffer.concat([cipher.update(dek), cipher.final()])
    const authTag = cipher.getAuthTag()
    return Buffer.concat([Buffer.from([VERSION]), salt, iv, authTag, ciphertext])
  }

  async unwrap(wrapped: Buffer): Promise<Buffer> {
    if (wrapped.length <= HEADER_BYTES || wrapped[0] !== VERSION) {
      throw new Error('Recovery-code wrapped blob is malformed or has an unsupported version')
    }
    let offset = 1
    const salt = wrapped.subarray(offset, (offset += SALT_BYTES))
    const iv = wrapped.subarray(offset, (offset += IV_BYTES))
    const authTag = wrapped.subarray(offset, (offset += AUTH_TAG_BYTES))
    const ciphertext = wrapped.subarray(offset)

    const kek = await this.deriveKek(salt)
    const decipher = createDecipheriv('aes-256-gcm', kek, iv)
    decipher.setAuthTag(authTag)
    try {
      return Buffer.concat([decipher.update(ciphertext), decipher.final()])
    } catch {
      // GCM auth-tag verification failed: the code is wrong (or the blob was
      // tampered with). Never leak the underlying crypto error to the user.
      throw new Error('Incorrect recovery code')
    }
  }

  /**
   * Off the main thread: `crypto.scrypt` (unlike `scryptSync`) runs on Node's
   * libuv threadpool, so the ~100ms-1s+ KDF cost never blocks the Electron main
   * process's event loop (windows, other IPC, app lifecycle events) while it runs.
   */
  private async deriveKek(salt: Buffer): Promise<Buffer> {
    const key = await scryptAsync(this.normalizedCode, salt, KEK_BYTES, {
      N: SCRYPT_N,
      r: SCRYPT_R,
      p: SCRYPT_P,
      maxmem: SCRYPT_MAXMEM,
    })
    return key as Buffer
  }
}
