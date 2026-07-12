import type { Database as DatabaseType } from 'better-sqlite3'
import { canonicalizeAuditFields } from './canonicalize'
import { AUDIT_GENESIS_HASH, computeEntryHash } from './hashChain'

export interface VerifyAuditChainResult {
  valid: boolean
  /** `entry_id` of the first row whose stored/recomputed hash mismatches, or `null` if valid. */
  firstInvalidEntryId: number | null
}

interface AuditRow {
  entry_id: number
  user_id: string
  matter_id: string | null
  timestamp: string
  query_text: string
  retrieved_sources: string
  response_text: string
  coverage_gap: string | null
  prev_hash: string
  entry_hash: string
}

/**
 * Walk the `audit_log` chain in order and recompute each entry's
 * `entry_hash` from its stored fields + `prev_hash`, comparing it against the
 * stored value. The `BEFORE UPDATE/DELETE` triggers make tampering via this
 * app's own connection impossible — this is the SECOND line of defense for
 * when that trigger layer itself is bypassed (e.g. direct file access), per
 * the architecture doc's "tamper-evident, not tamper-proof" framing.
 *
 * A mismatch on entry N is reported at N (not chased forward): every entry
 * after a tampered row will also mismatch its expected `prev_hash`, but the
 * FIRST mismatch is the one that pinpoints where tampering occurred.
 */
export function verifyAuditChain(db: DatabaseType): VerifyAuditChainResult {
  const rows = db.prepare('SELECT * FROM audit_log ORDER BY entry_id').all() as AuditRow[]

  let expectedPrevHash = AUDIT_GENESIS_HASH
  for (const row of rows) {
    const canonical = canonicalizeAuditFields({
      userId: row.user_id,
      matterId: row.matter_id,
      timestamp: row.timestamp,
      queryText: row.query_text,
      retrievedSources: JSON.parse(row.retrieved_sources),
      responseText: row.response_text,
      coverageGap: row.coverage_gap === 'true',
    })
    const recomputedHash = computeEntryHash(canonical, row.prev_hash)

    if (row.prev_hash !== expectedPrevHash || row.entry_hash !== recomputedHash) {
      return { valid: false, firstInvalidEntryId: row.entry_id }
    }
    expectedPrevHash = row.entry_hash
  }

  return { valid: true, firstInvalidEntryId: null }
}
