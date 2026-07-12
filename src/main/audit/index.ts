// Public surface of the M4 audit-log module: the append-only, hash-chained
// store writer plus tamper-evidence verification (TASK-017), and Ed25519-signed
// checkpoints that additionally detect tail deletion (TASK-018). Runs entirely
// in the main process.

export { createSqliteAuditLogWriter, type CreateSqliteAuditLogWriterOptions } from './auditLogWriter'
export { verifyAuditChain, type VerifyAuditChainResult } from './verifyAuditChain'
export { canonicalizeAuditFields, type CanonicalAuditFields } from './canonicalize'
export { AUDIT_GENESIS_HASH, computeEntryHash } from './hashChain'
export { createCheckpoint, type CreateCheckpointOptions, type CheckpointRecord } from './checkpointWriter'
export { verifyLatestCheckpoint, type VerifyCheckpointResult } from './verifyCheckpoint'
export {
  startCheckpointScheduler,
  type CheckpointSchedulerOptions,
  type CheckpointScheduler,
} from './checkpointScheduler'
export {
  canonicalizeCheckpointFields,
  type CanonicalCheckpointFields,
} from './canonicalizeCheckpoint'
