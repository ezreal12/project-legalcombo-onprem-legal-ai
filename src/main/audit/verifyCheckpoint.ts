import { createPublicKey, verify } from 'node:crypto'
import type { Database as DatabaseType } from 'better-sqlite3'
import { canonicalizeCheckpointFields } from './canonicalizeCheckpoint'

export interface VerifyCheckpointResult {
  valid: boolean
  reason: 'no-checkpoint' | 'signature-invalid' | 'tail-deleted' | null
}

interface CheckpointRow {
  seq: number
  head_hash: string
  signature: string
  pubkey_id: string
  created_utc: string
}

/**
 * Verify the LATEST `audit_checkpoints` row against both its own Ed25519
 * signature and the LIVE `audit_log` table. This is the second layer of
 * tamper evidence on top of `verifyAuditChain`: the chain walk alone has no
 * notion of "how many rows should exist", so an attacker who drops the
 * append-only triggers and deletes the newest row(s) leaves the remaining
 * chain internally consistent. A checkpoint fixes `(seq, head_hash)` at a
 * point in time; if the live row at `entry_id = seq` is now missing, or its
 * stored `entry_hash` no longer equals the attested `head_hash`, that
 * tail-deletion (or equivalent tampering) is detected here.
 */
export function verifyLatestCheckpoint(db: DatabaseType, publicKeyPem: string): VerifyCheckpointResult {
  const checkpoint = db
    .prepare('SELECT seq, head_hash, signature, pubkey_id, created_utc FROM audit_checkpoints ORDER BY checkpoint_id DESC LIMIT 1')
    .get() as CheckpointRow | undefined
  if (!checkpoint) return { valid: false, reason: 'no-checkpoint' }

  const canonical = canonicalizeCheckpointFields({
    seq: checkpoint.seq,
    headHash: checkpoint.head_hash,
    pubkeyId: checkpoint.pubkey_id,
    createdUtc: checkpoint.created_utc,
  })
  const publicKey = createPublicKey(publicKeyPem)
  const signatureOk = verify(null, Buffer.from(canonical), publicKey, Buffer.from(checkpoint.signature, 'base64'))
  if (!signatureOk) return { valid: false, reason: 'signature-invalid' }

  const liveRow = db
    .prepare('SELECT entry_hash FROM audit_log WHERE entry_id = ?')
    .pluck()
    .get(checkpoint.seq) as string | undefined
  if (liveRow === undefined || liveRow !== checkpoint.head_hash) {
    return { valid: false, reason: 'tail-deleted' }
  }

  return { valid: true, reason: null }
}
