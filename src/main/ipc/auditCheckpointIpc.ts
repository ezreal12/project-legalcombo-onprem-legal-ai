import {
  AUDIT_CHECKPOINT_PUBLIC_KEY_CHANNEL,
  type AuditCheckpointPublicKeyResult,
} from '../../shared/auditCheckpointIpcChannels'
import type { CheckpointSigner } from '../crypto/checkpointKeyStore'

/**
 * The single method this module needs from Electron's `ipcMain`. Injected as an
 * interface (rather than importing `ipcMain` directly) so the handler is
 * unit-testable under Node without an Electron runtime — mirrors `recoveryIpc.ts`.
 */
export interface IpcHandleRegistrar {
  handle(channel: string, listener: (event: unknown, ...args: unknown[]) => unknown): void
}

export interface AuditCheckpointIpcDeps {
  /** Access to the live checkpoint signer, so the public key can be read on demand. */
  readonly getSigner: () => CheckpointSigner
}

/**
 * Register the audit-checkpoint public-key IPC handler. Exposes the current
 * checkpoint-signing public key (never the private key) so the app can
 * display it and embed it in export files (TASK-019 embeds it; this task only
 * needs the queryable surface, not new UI). Call once inside `startApp()`.
 */
export function registerAuditCheckpointIpc(ipc: IpcHandleRegistrar, deps: AuditCheckpointIpcDeps): void {
  ipc.handle(AUDIT_CHECKPOINT_PUBLIC_KEY_CHANNEL, (): AuditCheckpointPublicKeyResult => {
    const signer = deps.getSigner()
    return { pem: signer.publicKeyPem, pubkeyId: signer.pubkeyId }
  })
}
