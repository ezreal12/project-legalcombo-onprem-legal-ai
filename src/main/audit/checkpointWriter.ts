import type { Database as DatabaseType } from 'better-sqlite3'
import type { CheckpointSigner } from '../crypto/checkpointKeyStore'
import { canonicalizeCheckpointFields } from './canonicalizeCheckpoint'

export interface CreateCheckpointOptions {
  /** Lazy thunk returning the audit database connection (mirrors `auditLogWriter`'s `getDb`). */
  getDb: () => DatabaseType
  /** Produces the Ed25519 signature over the canonicalized checkpoint fields. */
  signer: CheckpointSigner
  /** Clock seam for deterministic tests. Defaults to `() => new Date()`. */
  now?: () => Date
}

export interface CheckpointRecord {
  seq: number
  headHash: string
  signature: string
  pubkeyId: string
  createdUtc: string
}

/**
 * Sign the current `audit_log` chain head and persist it as a new
 * `audit_checkpoints` row (TASK-018 / DR-005). No-ops (returns `null`):
 *   - if the audit log is empty (no head to checkpoint), or
 *   - if the latest existing checkpoint's `seq` already equals the current
 *     head (idempotent — nothing new to attest to since the last checkpoint).
 */
export function createCheckpoint(options: CreateCheckpointOptions): CheckpointRecord | null {
  const db = options.getDb()
  const now = options.now ?? (() => new Date())

  const head = db
    .prepare('SELECT entry_id, entry_hash FROM audit_log ORDER BY entry_id DESC LIMIT 1')
    .get() as { entry_id: number; entry_hash: string } | undefined
  if (!head) return null

  const lastCheckpointSeq = db
    .prepare('SELECT seq FROM audit_checkpoints ORDER BY checkpoint_id DESC LIMIT 1')
    .pluck()
    .get() as number | undefined
  if (lastCheckpointSeq === head.entry_id) return null

  const createdUtc = now().toISOString()
  const canonical = canonicalizeCheckpointFields({
    seq: head.entry_id,
    headHash: head.entry_hash,
    pubkeyId: options.signer.pubkeyId,
    createdUtc,
  })
  const record: CheckpointRecord = {
    seq: head.entry_id,
    headHash: head.entry_hash,
    signature: options.signer.sign(canonical),
    pubkeyId: options.signer.pubkeyId,
    createdUtc,
  }

  db.prepare(
    `INSERT INTO audit_checkpoints (seq, head_hash, signature, pubkey_id, created_utc)
     VALUES (@seq, @headHash, @signature, @pubkeyId, @createdUtc)`,
  ).run(record)

  return record
}
