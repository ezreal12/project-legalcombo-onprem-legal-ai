import { EnvelopeMetadataStore } from './metadataStore'
import { KeyManager } from './keyManager'
import { RecoveryCodeKekProvider } from './recoveryCodeKekProvider'
import { generateRecoveryCode } from './recoveryCode'
import { findSlot } from './envelope'

/**
 * Electron-free orchestration of the recovery-code (KEK slot ②) flows, so the
 * IPC layer stays a thin adapter and the whole flow is unit-testable under Node:
 *
 *   - {@link isRecoveryIssued}   — has a recovery code already been issued?
 *   - {@link issueRecoveryCode}  — mint a one-time code, wrap the DEK with it,
 *                                  and return the code for one-time display.
 *   - {@link recoverDekWithCode} — unwrap the DEK from a user-entered code, the
 *                                  path used when the OS credential store is lost.
 *
 * The plaintext code exists only as the return value of {@link issueRecoveryCode};
 * it is never written to disk (only its scrypt/AES-GCM-wrapped blob is persisted).
 */

const RECOVERY_SLOT_ID = 'recovery-code'

/** Whether a recovery-code slot already exists in the persisted envelope. */
export function isRecoveryIssued(userDataDir: string): boolean {
  const store = new EnvelopeMetadataStore(userDataDir)
  return store.exists() && findSlot(store.load(), RECOVERY_SLOT_ID) !== undefined
}

/**
 * Generate a fresh recovery code, register it as KEK slot ② wrapping the given
 * live DEK, and return the code exactly once for display. Idempotent: re-issuing
 * rotates the slot in place.
 */
export async function issueRecoveryCode(userDataDir: string, dek: Buffer): Promise<string> {
  const code = generateRecoveryCode()
  const km = new KeyManager(new EnvelopeMetadataStore(userDataDir))
  await km.issueRecoverySlot(dek, new RecoveryCodeKekProvider(code))
  return code
}

/**
 * Recover the DEK from a user-entered recovery code. Throws a clear error for a
 * malformed code (wrong length/characters) or a wrong code (GCM auth failure).
 */
export async function recoverDekWithCode(userDataDir: string, enteredCode: string): Promise<Buffer> {
  const km = new KeyManager(new EnvelopeMetadataStore(userDataDir))
  return km.recoverDek(new RecoveryCodeKekProvider(enteredCode))
}
