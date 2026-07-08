/**
 * IPC channel names for the recovery-code flow — the shared contract between the
 * main-process handler (src/main/ipc/recoveryIpc.ts) and the preload bridge
 * (src/preload/index.ts). Both sides import from here so a rename can never
 * silently drift out of sync.
 */

/** Query whether a recovery code has already been issued. */
export const RECOVERY_STATUS_CHANNEL = 'recovery:status'
/** Issue (mint + wrap the DEK with) a one-time recovery code and return it once. */
export const RECOVERY_ISSUE_CHANNEL = 'recovery:issue'
/** Submit a user-entered recovery code to unwrap the DEK (OS-store-lost path). */
export const RECOVERY_SUBMIT_CHANNEL = 'recovery:submit'
/**
 * Disaster recovery: submit a user-entered recovery code from the boot-time
 * recovery screen (shown when the OS credential store slot is missing/unavailable
 * and normal bootstrap failed). Unlike {@link RECOVERY_SUBMIT_CHANNEL}, success
 * here actually resumes the app into a running encryption core.
 */
export const RECOVERY_UNLOCK_CHANNEL = 'recovery:unlock'

/** Result of {@link RECOVERY_STATUS_CHANNEL}. */
export interface RecoveryStatus {
  readonly issued: boolean
}

/** Result of {@link RECOVERY_ISSUE_CHANNEL}: the code is for one-time display only. */
export interface RecoveryIssueResult {
  readonly code: string
}

/** Result of {@link RECOVERY_SUBMIT_CHANNEL}: `ok` on success, else a clear error. */
export interface RecoverySubmitResult {
  readonly ok: boolean
  readonly error?: string
}

/** Result of {@link RECOVERY_UNLOCK_CHANNEL}: `ok` on success, else a clear error. */
export interface RecoveryUnlockResult {
  readonly ok: boolean
  readonly error?: string
}
