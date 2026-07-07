/**
 * KEK (Key Encryption Key) slot identifiers for the DR-004 envelope.
 *
 * - `os-credential-store` — slot ①, the OS credential store accessed via
 *   Electron `safeStorage`. Default, always present.
 * - `recovery-code` — slot ②, a printed one-time recovery code issued at
 *   install (implemented in a later task). Reserved here so the envelope can
 *   grow a second slot for the SAME DEK without re-encrypting it.
 */
export type KekSlotId = 'os-credential-store' | 'recovery-code'

/**
 * Abstraction over a single KEK slot's wrap/unwrap operation.
 *
 * Production slot ① (`SafeStorageKekProvider`) is the only implementation that
 * touches Electron; tests inject a fake so the envelope orchestration is
 * verifiable without an Electron runtime.
 */
export interface KekProvider {
  readonly slotId: KekSlotId
  /** Human-readable wrap algorithm this slot uses (recorded in the envelope). */
  readonly algorithm: string
  /** Whether this slot can currently wrap/unwrap (e.g. OS store available). */
  isAvailable(): Promise<boolean>
  /** Wrap (encrypt) the raw DEK, returning opaque wrapped bytes. */
  wrap(dek: Buffer): Promise<Buffer>
  /** Reverse of {@link wrap}: recover the raw DEK from wrapped bytes. */
  unwrap(wrapped: Buffer): Promise<Buffer>
}
