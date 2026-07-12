import { createHash } from 'node:crypto'

/**
 * `prev_hash` for the first entry in the chain: a fixed 64-char hex-zero
 * sentinel, not a real digest. Looked up as "no prior row exists" rather than
 * computed.
 */
export const AUDIT_GENESIS_HASH = '0'.repeat(64)

/**
 * `entry_hash = SHA-256(canonical(fields) || prev_hash)` — the hash chain
 * link. Any earlier entry's tampering changes its `entry_hash`, which then
 * fails to match the next entry's `prev_hash`, making tampering detectable
 * (see `verifyAuditChain.ts`).
 */
export function computeEntryHash(canonical: string, prevHash: string): string {
  return createHash('sha256').update(canonical).update(prevHash).digest('hex')
}
