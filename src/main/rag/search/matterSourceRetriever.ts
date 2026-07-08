// Adapter (TASK-022): wrap a matter's dense retriever (TASK-021 MatterRetriever)
// into the corpus-agnostic `Retriever` contract, bound to a single matterId, so
// the combining retriever can fan a query out to a matter store and the public
// corpus through one uniform interface.
//
// A MatterSearchHit carries only (documentId, ordinal, content, L2 distance) —
// no jurisdiction, citations, or case/statute metadata, because a matter
// document is the user's OWN material. The mapping fills the shared
// ChunkMetadata with matter-appropriate values: corpusType 'matter', an
// anchorLabel that is the POSITION ANCHOR (the only citable handle a private
// doc has), and a namespaced id so a matter hit can never collide with a corpus
// hit or a hit from a different matter (reinforces TASK-023 isolation).

import type { HybridSearchOptions, RetrievalHit, Retriever } from '../../../shared/rag/retrieval'
import type { MatterSearchHit } from '../../matterDocs/matterRetriever'

/** The one method the adapter needs from {@link MatterRetriever}. */
export interface MatterHitSource {
  search(matterId: string, query: string, k?: number): Promise<MatterSearchHit[]>
}

/** Wrap `source` as a `Retriever` scoped to `matterId`. */
export function matterSourceRetriever(source: MatterHitSource, matterId: string): Retriever {
  return {
    async search(query: string, options: HybridSearchOptions = {}): Promise<RetrievalHit[]> {
      const hits = await source.search(matterId, query, options.limit)
      return hits.map((hit) => toRetrievalHit(hit, matterId))
    },
  }
}

/** The stable citation handle for a private matter chunk: its position anchor. */
export function matterAnchorLabel(documentId: string, ordinal: number): string {
  return `매터 문서 ${documentId} · 조각 #${ordinal}`
}

/** Map a matter L2-distance hit into a shared RetrievalHit. `score` is a
 *  monotonic decreasing function of distance so nearest sorts highest; its
 *  absolute magnitude is irrelevant because the combining retriever fuses by
 *  RANK, not raw score (TASK-022 plan trade-off C). */
function toRetrievalHit(hit: MatterSearchHit, matterId: string): RetrievalHit {
  return {
    id: `matter:${matterId}:${hit.documentId}:${hit.ordinal}`,
    score: 1 / (1 + hit.distance),
    text: hit.content,
    parentId: null,
    level: 'parent',
    metadata: {
      corpusType: 'matter',
      jurisdiction: '',
      documentId: hit.documentId,
      documentTitle: '',
      versionTag: '',
      effectiveDate: null,
      citations: [],
      anchorLabel: matterAnchorLabel(hit.documentId, hit.ordinal),
    },
  }
}
