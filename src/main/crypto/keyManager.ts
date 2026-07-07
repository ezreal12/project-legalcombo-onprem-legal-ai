import { generateDek, DEK_BYTE_LENGTH } from './dek'
import { createEnvelope, findSlot, getWrappedDek } from './envelope'
import type { EnvelopeMetadataStore } from './metadataStore'
import type { KekProvider } from './kekProvider'

/**
 * Orchestrates the DR-004 envelope lifecycle for slot ① (OS credential store):
 *
 * - **First run:** generate a random DEK, wrap it with the KEK, persist the
 *   envelope. (Acceptance #1)
 * - **Restart:** load the envelope, unwrap the DEK — no user input, no new DEK.
 *   (Acceptance #2)
 *
 * The KEK is injected as a {@link KekProvider} so this logic is testable without
 * an Electron runtime.
 */
export class KeyManager {
  constructor(
    private readonly store: EnvelopeMetadataStore,
    private readonly kek: KekProvider,
  ) {}

  /** Return the raw DEK, generating+persisting it on first run or unwrapping it thereafter. */
  async ensureDek(): Promise<Buffer> {
    if (!(await this.kek.isAvailable())) {
      throw new Error(`KEK slot '${this.kek.slotId}' is unavailable`)
    }
    return this.store.exists() ? this.loadDek() : this.initializeDek()
  }

  private async initializeDek(): Promise<Buffer> {
    const dek = generateDek()
    const wrappedDek = await this.kek.wrap(dek)
    this.store.save(
      createEnvelope({
        slotId: this.kek.slotId,
        algorithm: this.kek.algorithm,
        wrappedDek,
        dekLengthBytes: DEK_BYTE_LENGTH,
      }),
    )
    return dek
  }

  private async loadDek(): Promise<Buffer> {
    const envelope = this.store.load()
    const slot = findSlot(envelope, this.kek.slotId)
    if (!slot) {
      throw new Error(`Envelope has no KEK slot '${this.kek.slotId}'`)
    }
    const dek = await this.kek.unwrap(getWrappedDek(slot))
    // The KEK's AEAD only authenticates the ciphertext it was given — it has no
    // notion of the expected DEK length, so a corrupted/tampered envelope could
    // unwrap "successfully" into the wrong number of bytes. Catch that here,
    // before the value is ever used to open a SQLCipher connection.
    if (dek.length !== envelope.dekLengthBytes || dek.length !== DEK_BYTE_LENGTH) {
      throw new Error(
        `Unwrapped DEK length (${dek.length}) does not match the expected length ` +
          `(${envelope.dekLengthBytes}) — the envelope may be corrupted or tampered with`,
      )
    }
    return dek
  }
}
