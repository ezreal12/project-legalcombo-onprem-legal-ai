import type { AuditRetrievedSource } from '../../shared/audit/auditLog'

/**
 * Every field that feeds the hash chain (`hashChain.ts`) for one audit entry,
 * in canonical order. This is `AuditLogEntryInput` plus the `timestamp` the
 * writer generates at insert time — the timestamp is a stored, immutable
 * column, so it must be covered by the hash too (otherwise it could be
 * tampered with independently of the chain).
 *
 * `entry_id` is deliberately NOT included: it is only known after INSERT
 * (autoincrement), and entry ordering/linkage is already fully captured by
 * `prev_hash`/`entry_hash`.
 */
export interface CanonicalAuditFields {
  userId: string
  matterId: string | null
  timestamp: string
  queryText: string
  retrievedSources: AuditRetrievedSource[]
  responseText: string
  coverageGap: boolean
}

/**
 * Serialize the hash-chain-relevant fields of an audit entry into a
 * deterministic canonical string, in a FIXED field order:
 *
 *   [userId, matterId, timestamp, queryText, retrievedSourcesJson, responseText, coverageGap]
 *
 * `JSON.stringify` on an array makes field boundaries unambiguous for free —
 * each string element is length-delimited/escaped by JSON's own grammar, so
 * no separate delimiter or length-prefix scheme is needed, and a `null`
 * `matterId` can never collide with the literal string `"null"`.
 */
export function canonicalizeAuditFields(fields: CanonicalAuditFields): string {
  return JSON.stringify([
    fields.userId,
    fields.matterId,
    fields.timestamp,
    fields.queryText,
    JSON.stringify(fields.retrievedSources),
    fields.responseText,
    fields.coverageGap,
  ])
}
