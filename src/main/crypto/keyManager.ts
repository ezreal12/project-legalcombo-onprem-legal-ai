import { generateDek, DEK_BYTE_LENGTH } from './dek'
import { createEnvelope, replaceSlot, findSlot, getWrappedDek, type Envelope } from './envelope'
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
  /**
   * @param store the on-disk envelope store.
   * @param kek slot ① (OS credential store) provider. Optional: omit it to build
   *   a recovery-only manager (cold boot with slot ① lost) that can still
   *   {@link recoverDek} / {@link issueRecoverySlot}. {@link ensureDek} requires it.
   */
  constructor(
    private readonly store: EnvelopeMetadataStore,
    private readonly kek?: KekProvider,
  ) {}

  /** Return the raw DEK, generating+persisting it on first run or unwrapping it thereafter. */
  async ensureDek(): Promise<Buffer> {
    if (!this.kek) {
      throw new Error("KEK slot 'os-credential-store' is required to ensure the DEK")
    }
    if (!(await this.kek.isAvailable())) {
      throw new Error(`KEK slot '${this.kek.slotId}' is unavailable`)
    }
    return this.store.exists() ? this.loadDek(this.kek) : this.initializeDek(this.kek)
  }

  private async initializeDek(kek: KekProvider): Promise<Buffer> {
    const dek = generateDek()
    const wrappedDek = await kek.wrap(dek)
    this.store.save(
      createEnvelope({
        slotId: kek.slotId,
        algorithm: kek.algorithm,
        wrappedDek,
        dekLengthBytes: DEK_BYTE_LENGTH,
      }),
    )
    return dek
  }

  private async loadDek(kek: KekProvider): Promise<Buffer> {
    const envelope = this.store.load()
    const slot = findSlot(envelope, kek.slotId)
    if (!slot) {
      throw new Error(`Envelope has no KEK slot '${kek.slotId}'`)
    }
    const dek = await kek.unwrap(getWrappedDek(slot))
    this.assertDekLength(dek, envelope)
    return dek
  }

  /**
   * Issue (or rotate) KEK slot ②: wrap the live DEK with the recovery-code KEK
   * and persist it beside the OS slot. The SAME DEK is wrapped — never
   * re-encrypted — so both slots stay interchangeable. Idempotent via
   * {@link replaceSlot}: a retried or rotated issuance overwrites the slot in
   * place rather than throwing. Requires an already-initialized envelope.
   */
  async issueRecoverySlot(dek: Buffer, recoveryKek: KekProvider): Promise<void> {
    const envelope = this.store.load()
    const wrappedDek = await recoveryKek.wrap(dek)
    this.store.save(
      replaceSlot(envelope, {
        slotId: recoveryKek.slotId,
        algorithm: recoveryKek.algorithm,
        wrappedDek,
      }),
    )
  }

  /**
   * Recover the DEK from a non-default slot (the recovery-code slot ②) — the
   * path taken when the OS credential store (slot ①) is lost. Unwraps with the
   * injected recovery KEK and applies the same DEK-length corruption guard as a
   * normal load. (Acceptance #2)
   */
  async recoverDek(recoveryKek: KekProvider): Promise<Buffer> {
    const envelope = this.store.load()
    const slot = findSlot(envelope, recoveryKek.slotId)
    if (!slot) {
      throw new Error(`Envelope has no KEK slot '${recoveryKek.slotId}'`)
    }
    const dek = await recoveryKek.unwrap(getWrappedDek(slot))
    this.assertDekLength(dek, envelope)
    return dek
  }

  /**
   * A KEK's AEAD only authenticates the ciphertext it was given — it has no
   * notion of the expected DEK length, so a corrupted/tampered envelope could
   * unwrap "successfully" into the wrong number of bytes. Catch that here,
   * before the value is ever used to open a SQLCipher connection.
   */
  private assertDekLength(dek: Buffer, envelope: Envelope): void {
    if (dek.length !== envelope.dekLengthBytes || dek.length !== DEK_BYTE_LENGTH) {
      throw new Error(
        `Unwrapped DEK length (${dek.length}) does not match the expected length ` +
          `(${envelope.dekLengthBytes}) — the envelope may be corrupted or tampered with`,
      )
    }
  }
}
