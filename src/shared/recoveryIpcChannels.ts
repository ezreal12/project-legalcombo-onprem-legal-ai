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
