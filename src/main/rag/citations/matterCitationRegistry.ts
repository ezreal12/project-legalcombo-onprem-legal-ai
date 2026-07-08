// Build a {@link MatterCitationRegistry} from a matter's encrypted store
// (TASK-022). It resolves ONLY the position anchors an answer's citations
// actually claim — keyed by (documentId, ordinal) — via a targeted, batched
// SQL query, never a whole-matter table scan. This still preserves trade-off
// D (verify against the matter's whole POSSIBLE anchor space, not just what a
// given search happened to retrieve): the query looks each anchor up by its
// own claimed identity, independent of retrieval history, so a real anchor
// that a search never surfaced still resolves and a fabricated one still
// does not — it just no longer pays the cost of loading every OTHER chunk in
// the matter to get that guarantee (a matter can hold thousands of chunks
// across a case's lifetime; a single answer typically cites a handful).
//
// Resolved chunk content is cached process-wide, keyed by matter+anchor, so a
// repeat citation of the same anchor (a follow-up question, or the same
// anchor cited twice in one answer) never re-hits the DB. Chunk content is
// immutable once indexed (uploads only append new chunk_ids; there is no
// in-place chunk edit), so a cached value never goes stale while its matter
// exists — bounded by an LRU cap so long sessions cannot grow it unboundedly.
//
// Cross-matter leakage is structurally impossible: each matter is a separate
// SQLCipher file, and this reads only the one connection for `matterId`.

import type { MatterConnectionSource } from '../../matterDocs/matterDocumentService'
import type { MatterCitationRegistry } from '../../../shared/rag/matterCitation'
import { assertSafeMatterId } from '../../db/matterPaths'

/** One position anchor to resolve — the (documentId, ordinal) half of a
 *  {@link import('../../../shared/rag/matterCitation').MatterCitation}. */
export interface MatterCitationAnchor {
  documentId: string
  ordinal: number
}

/** Cap on the process-wide resolved-content cache, across all matters. */
const CACHE_MAX_ENTRIES = 5000

/** Insertion-ordered `Map` used as an LRU: a hit re-inserts to mark
 *  most-recently-used; inserting past capacity evicts the oldest entry. */
const chunkContentCache = new Map<string, string>()

/** Build a registry that resolves exactly `anchors` (deduplicated) for `matterId`. */
export function buildMatterCitationRegistry(
  matterService: MatterConnectionSource,
  matterId: string,
  anchors: ReadonlyArray<MatterCitationAnchor>,
): MatterCitationRegistry {
  assertSafeMatterId(matterId)

  const resolved = new Map<string, string>()
  const missing: MatterCitationAnchor[] = []

  for (const anchor of dedupeAnchors(anchors)) {
    const cached = cacheGet(matterId, anchor)
    if (cached !== undefined) {
      resolved.set(anchorKey(anchor.documentId, anchor.ordinal), cached)
    } else {
      missing.push(anchor)
    }
  }

  if (missing.length > 0) {
    const db = matterService.getConnection(matterId)
    const clauses = missing.map(() => '(document_id = ? AND ordinal = ?)').join(' OR ')
    const params = missing.flatMap((a) => [a.documentId, a.ordinal])
    const rows = db
      .prepare(`SELECT document_id AS documentId, ordinal, content FROM chunks WHERE ${clauses}`)
      .all(...params) as Array<{ documentId: string; ordinal: number; content: string }>

    for (const row of rows) {
      resolved.set(anchorKey(row.documentId, row.ordinal), row.content)
      cacheSet(matterId, row, row.content)
    }
  }

  return {
    lookup(documentId: string, ordinal: number): string | undefined {
      return resolved.get(anchorKey(documentId, ordinal))
    },
  }
}

function dedupeAnchors(anchors: ReadonlyArray<MatterCitationAnchor>): MatterCitationAnchor[] {
  const seen = new Map<string, MatterCitationAnchor>()
  for (const anchor of anchors) {
    seen.set(anchorKey(anchor.documentId, anchor.ordinal), anchor)
  }
  return [...seen.values()]
}

function anchorKey(documentId: string, ordinal: number): string {
  return `${documentId}#${ordinal}`
}

function cacheKey(matterId: string, anchor: MatterCitationAnchor): string {
  return `${matterId}:${anchorKey(anchor.documentId, anchor.ordinal)}`
}

function cacheGet(matterId: string, anchor: MatterCitationAnchor): string | undefined {
  const key = cacheKey(matterId, anchor)
  const value = chunkContentCache.get(key)
  if (value === undefined) return undefined
  // Re-insert to mark most-recently-used.
  chunkContentCache.delete(key)
  chunkContentCache.set(key, value)
  return value
}

function cacheSet(matterId: string, anchor: MatterCitationAnchor, content: string): void {
  const key = cacheKey(matterId, anchor)
  if (!chunkContentCache.has(key) && chunkContentCache.size >= CACHE_MAX_ENTRIES) {
    const lru = chunkContentCache.keys().next().value
    if (lru !== undefined) chunkContentCache.delete(lru)
  }
  chunkContentCache.set(key, content)
}

/**
 * Remove every cached chunk (across all documents/anchors) belonging to
 * `matterId` from the process-wide {@link chunkContentCache}.
 *
 * Must be called whenever a matter is deleted (see `MatterService.deleteMatter`)
 * — otherwise a deleted matter's plaintext chunk content keeps living in
 * process memory, contradicting PRD-MTR-REQ-003/004's "complete removal"
 * guarantee, since the cache is only ever pruned by unrelated LRU pressure.
 */
export function evictMatterFromCitationCache(matterId: string): void {
  const prefix = `${matterId}:`
  for (const key of chunkContentCache.keys()) {
    if (key.startsWith(prefix)) chunkContentCache.delete(key)
  }
}
