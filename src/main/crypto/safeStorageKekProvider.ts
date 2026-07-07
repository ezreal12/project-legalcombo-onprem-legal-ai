import type { KekProvider } from './kekProvider'

/**
 * The subset of Electron's `safeStorage` this provider depends on.
 *
 * Electron 33 exposes only the **synchronous** `encryptString`/`decryptString`.
 * The **async** `encryptStringAsync`/`decryptStringAsync` (which TASK-002 asks
 * for, to avoid blocking the main thread) were added in a later Electron. This
 * interface marks the async pair optional so we can prefer them once the app
 * upgrades Electron, while still functioning on the pinned version today.
 *
 * Injected rather than imported so the provider is unit-testable without an
 * Electron runtime (Electron only loads in the real main process).
 */
export interface SafeStorageLike {
  isEncryptionAvailable(): boolean
  encryptString(plainText: string): Buffer
  decryptString(encrypted: Buffer): string
  encryptStringAsync?(plainText: string): Promise<Buffer>
  decryptStringAsync?(encrypted: Buffer): Promise<string>
}

/**
 * KEK slot ① (DR-004): wraps/unwraps the DEK using the OS credential store via
 * Electron `safeStorage`. The DEK buffer is base64-encoded to a string (the
 * only shape `safeStorage` accepts), encrypted by the OS key, and the reverse
 * on unwrap. This is the only crypto file that touches Electron.
 */
export class SafeStorageKekProvider implements KekProvider {
  readonly slotId = 'os-credential-store' as const
  readonly algorithm = 'electron-safeStorage'

  constructor(private readonly safeStorage: SafeStorageLike) {}

  async isAvailable(): Promise<boolean> {
    return this.safeStorage.isEncryptionAvailable()
  }

  async wrap(dek: Buffer): Promise<Buffer> {
    const plain = dek.toString('base64')
    return this.safeStorage.encryptStringAsync
      ? this.safeStorage.encryptStringAsync(plain)
      : this.safeStorage.encryptString(plain)
  }

  async unwrap(wrapped: Buffer): Promise<Buffer> {
    const plain = this.safeStorage.decryptStringAsync
      ? await this.safeStorage.decryptStringAsync(wrapped)
      : this.safeStorage.decryptString(wrapped)
    return Buffer.from(plain, 'base64')
  }
}
