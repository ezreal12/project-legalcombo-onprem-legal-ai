/**
 * Every field that feeds the Ed25519 signature (`checkpointWriter.ts`) for one
 * audit checkpoint, in canonical order. Mirrors `canonicalize.ts`'s
 * fixed-order-JSON-array technique for the hash chain.
 */
export interface CanonicalCheckpointFields {
  seq: number
  headHash: string
  pubkeyId: string
  createdUtc: string
}

/**
 * Serialize the signature-relevant fields of a checkpoint into a
 * deterministic canonical string, in a FIXED field order:
 *
 *   [seq, headHash, pubkeyId, createdUtc]
 *
 * `JSON.stringify` on an array makes field boundaries unambiguous for free,
 * same rationale as `canonicalizeAuditFields`.
 */
export function canonicalizeCheckpointFields(fields: CanonicalCheckpointFields): string {
  return JSON.stringify([fields.seq, fields.headHash, fields.pubkeyId, fields.createdUtc])
}
