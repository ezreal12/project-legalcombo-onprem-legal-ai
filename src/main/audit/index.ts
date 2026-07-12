// Public surface of the M4 audit-log module (TASK-017): the append-only,
// hash-chained store writer plus tamper-evidence verification. Runs entirely
// in the main process.

export { createSqliteAuditLogWriter, type CreateSqliteAuditLogWriterOptions } from './auditLogWriter'
export { verifyAuditChain, type VerifyAuditChainResult } from './verifyAuditChain'
export { canonicalizeAuditFields, type CanonicalAuditFields } from './canonicalize'
export { AUDIT_GENESIS_HASH, computeEntryHash } from './hashChain'
