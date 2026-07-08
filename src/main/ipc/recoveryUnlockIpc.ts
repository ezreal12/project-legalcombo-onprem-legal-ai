import { RECOVERY_UNLOCK_CHANNEL, type RecoveryUnlockResult } from '../../shared/recoveryIpcChannels'
import { RecoveryStoreError } from '../bootstrap'

export { RECOVERY_UNLOCK_CHANNEL }

/**
 * The single method this module needs from Electron's `ipcMain`. Injected as an
 * interface (rather than importing `ipcMain` directly) so the handler is
 * unit-testable under Node without an Electron runtime.
 */
export interface IpcHandleRegistrar {
  handle(
    channel: string,
    listener: (event: unknown, ...args: unknown[]) => unknown,
  ): void
}

export interface RecoveryUnlockDeps {
  /**
   * Attempt disaster recovery with a user-entered code. On success this MUST
   * bring up a running encryption core (unwrap the DEK, open the encrypted
   * store, resume app startup) as a side effect — it is not just a proof that
   * unwrap works. Rejects with a clear, user-safe error for a wrong/malformed
   * code or any other recovery failure.
   */
  readonly recover: (code: string) => Promise<void>
}

/**
 * Register the boot-time disaster-recovery IPC handler. Thin adapter: no crypto
 * or code text is logged here, and the plaintext code never leaves this
 * process. Call once when routing into the recovery-code entry screen after
 * normal bootstrap fails with a recoverable KEK-slot error.
 */
export function registerRecoveryUnlockIpc(ipc: IpcHandleRegistrar, deps: RecoveryUnlockDeps): void {
  ipc.handle(
    RECOVERY_UNLOCK_CHANNEL,
    async (_event, ...args): Promise<RecoveryUnlockResult> => {
      const code = typeof args[0] === 'string' ? args[0] : ''
      try {
        await deps.recover(code)
        return { ok: true }
      } catch (error) {
        if (error instanceof RecoveryStoreError) {
          // The code itself was correct; resuming the app afterwards failed
          // (e.g. a SQLCipher open/migration error). That failure can
          // include internal details such as filesystem paths, so log it
          // internally and return a generic message to the renderer instead
          // of forwarding it verbatim.
          console.error('[recoveryUnlockIpc] recovery code was correct, but resuming failed:', error.cause ?? error)
          return {
            ok: false,
            error: 'Recovery failed while resuming the app. Please contact support.',
          }
        }
        // The recovery-code verification path throws only user-safe messages
        // (malformed / incorrect code).
        return { ok: false, error: (error as Error).message }
      }
    },
  )
}
