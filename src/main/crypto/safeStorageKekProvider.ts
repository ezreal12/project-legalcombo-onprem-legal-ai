import type { KekProvider } from './kekProvider'

/**
 * The subset of Electron's `safeStorage` this provider depends on.
 *
 * Injected rather than imported so the provider is unit-testable without an
 * Electron runtime (Electron only loads in the real main process).
 */
export interface SafeStorageLike {
  isEncryptionAvailable(): boolean
  encryptString(plainText: string): Buffer
  decryptString(encrypted: Buffer): string
}

/**
 * KEK slot ① (DR-004): wraps/unwraps the DEK using the OS credential store via
 * Electron `safeStorage`. The DEK buffer is base64-encoded to a string (the
 * only shape `safeStorage` accepts), encrypted by the OS key, and the reverse
 * on unwrap. This is the only crypto file that touches Electron.
 *
 * Uses the synchronous `encryptString`/`decryptString` directly: the pinned
 * Electron 33.3.1 does not expose an async `encryptStringAsync`/
 * `decryptStringAsync` variant of this API.
 */
export class SafeStorageKekProvider implements KekProvider {
  readonly slotId = 'os-credential-store' as const
  readonly algorithm = 'electron-safeStorage'

  constructor(private readonly safeStorage: SafeStorageLike) {}

  async isAvailable(): Promise<boolean> {
    return this.safeStorage.isEncryptionAvailable()
  }

  async wrap(dek: Buffer): Promise<Buffer> {
    return this.safeStorage.encryptString(dek.toString('base64'))
  }

  async unwrap(wrapped: Buffer): Promise<Buffer> {
    return Buffer.from(this.safeStorage.decryptString(wrapped), 'base64')
  }
}
