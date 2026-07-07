import {
  RECOVERY_STATUS_CHANNEL,
  RECOVERY_ISSUE_CHANNEL,
  RECOVERY_SUBMIT_CHANNEL,
  type RecoveryStatus,
  type RecoveryIssueResult,
  type RecoverySubmitResult,
} from '../../shared/recoveryIpcChannels'
import {
  isRecoveryIssued,
  issueRecoveryCode,
  recoverDekWithCode,
} from '../crypto/recoveryService'

export {
  RECOVERY_STATUS_CHANNEL,
  RECOVERY_ISSUE_CHANNEL,
  RECOVERY_SUBMIT_CHANNEL,
}

/**
 * The single method this module needs from Electron's `ipcMain`. Injected as an
 * interface (rather than importing `ipcMain` directly) so the handlers are
 * unit-testable under Node without an Electron runtime.
 */
export interface IpcHandleRegistrar {
  handle(
    channel: string,
    listener: (event: unknown, ...args: unknown[]) => unknown,
  ): void
}

export interface RecoveryIpcDeps {
  /** Directory holding the envelope (Electron `userData`). */
  readonly userDataDir: string
  /** Access to the live DEK to wrap under the recovery code at issuance time. */
  readonly getDek: () => Buffer
}

/**
 * Register the recovery-code IPC handlers. Thin adapters over the unit-tested
 * {@link import('../crypto/recoveryService')} — no crypto or code text is logged,
 * and the plaintext code crosses the bridge only as the one-time issue result.
 * Call once inside `app.whenReady()`.
 */
export function registerRecoveryIpc(ipc: IpcHandleRegistrar, deps: RecoveryIpcDeps): void {
  ipc.handle(RECOVERY_STATUS_CHANNEL, (): RecoveryStatus => ({
    issued: isRecoveryIssued(deps.userDataDir),
  }))

  ipc.handle(RECOVERY_ISSUE_CHANNEL, async (): Promise<RecoveryIssueResult> => ({
    code: await issueRecoveryCode(deps.userDataDir, deps.getDek()),
  }))

  ipc.handle(
    RECOVERY_SUBMIT_CHANNEL,
    async (_event, ...args): Promise<RecoverySubmitResult> => {
      const code = typeof args[0] === 'string' ? args[0] : ''
      try {
        const dek = await recoverDekWithCode(deps.userDataDir, code)
        dek.fill(0) // this path only proves recoverability; scrub the copy immediately
        return { ok: true }
      } catch (error) {
        // The service throws only user-safe messages (malformed / incorrect code).
        return { ok: false, error: (error as Error).message }
      }
    },
  )
}
