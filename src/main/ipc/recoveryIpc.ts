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
 * How long RECOVERY_SUBMIT_CHANNEL stays callable after a code is issued.
 * RECOVERY_SUBMIT_CHANNEL is registered unconditionally on every boot
 * (including ordinary restarts long after first-run setup), so without a
 * short-lived gate it would be a permanent, un-rate-limited oracle for
 * testing guessed recovery codes for the whole app run. Ten minutes is ample
 * time for a user to read the displayed code and type it back in once.
 */
const CONFIRMATION_WINDOW_MS = 10 * 60 * 1000

/**
 * Register the recovery-code IPC handlers. Thin adapters over the unit-tested
 * {@link import('../crypto/recoveryService')} — no crypto or code text is logged,
 * and the plaintext code crosses the bridge only as the one-time issue result.
 * Call once inside `app.whenReady()`.
 */
export function registerRecoveryIpc(ipc: IpcHandleRegistrar, deps: RecoveryIpcDeps): void {
  // Tracks whether we're inside the short-lived post-issuance confirmation
  // window (see CONFIRMATION_WINDOW_MS). RECOVERY_SUBMIT_CHANNEL only does
  // real unwrap work while this is open.
  let confirmationWindowOpen = false
  let confirmationWindowTimer: ReturnType<typeof setTimeout> | undefined

  function closeConfirmationWindow(): void {
    confirmationWindowOpen = false
    if (confirmationWindowTimer) {
      clearTimeout(confirmationWindowTimer)
      confirmationWindowTimer = undefined
    }
  }

  function openConfirmationWindow(): void {
    confirmationWindowOpen = true
    if (confirmationWindowTimer) clearTimeout(confirmationWindowTimer)
    confirmationWindowTimer = setTimeout(closeConfirmationWindow, CONFIRMATION_WINDOW_MS)
    confirmationWindowTimer.unref?.()
  }

  ipc.handle(RECOVERY_STATUS_CHANNEL, (): RecoveryStatus => ({
    issued: isRecoveryIssued(deps.userDataDir),
  }))

  ipc.handle(RECOVERY_ISSUE_CHANNEL, async (): Promise<RecoveryIssueResult> => {
    const code = await issueRecoveryCode(deps.userDataDir, deps.getDek())
    openConfirmationWindow()
    return { code }
  })

  ipc.handle(
    RECOVERY_SUBMIT_CHANNEL,
    async (_event, ...args): Promise<RecoverySubmitResult> => {
      if (!confirmationWindowOpen) {
        return {
          ok: false,
          error:
            'The recovery code confirmation window has closed. Issue a new code to try again.',
        }
      }
      const code = typeof args[0] === 'string' ? args[0] : ''
      try {
        const dek = await recoverDekWithCode(deps.userDataDir, code)
        dek.fill(0) // this path only proves recoverability; scrub the copy immediately
        closeConfirmationWindow() // confirmed: the short-lived window is done
        return { ok: true }
      } catch (error) {
        // The service throws only user-safe messages (malformed / incorrect code).
        return { ok: false, error: (error as Error).message }
      }
    },
  )
}
