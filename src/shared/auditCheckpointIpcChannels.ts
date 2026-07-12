/**
 * IPC channel name for the audit-checkpoint public key — the shared contract
 * between the main-process handler (src/main/ipc/auditCheckpointIpc.ts) and
 * the preload bridge (src/preload/index.ts). Mirrors the recovery-code IPC
 * channel-constants pattern.
 */

/** Read the current checkpoint-signing public key, for in-app display and export embedding. */
export const AUDIT_CHECKPOINT_PUBLIC_KEY_CHANNEL = 'auditCheckpoint:getPublicKey'

/** Result of {@link AUDIT_CHECKPOINT_PUBLIC_KEY_CHANNEL}. */
export interface AuditCheckpointPublicKeyResult {
  readonly pem: string
  readonly pubkeyId: string
}
