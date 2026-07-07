// Deterministic (seeded) random sampling of produced documents, backing the
// operator's manual "eyeball N opinions" acceptance check (--sample=N).

import type { IngestedDocument } from '../../../shared/ingestion/document'

export interface DocumentPreview {
  id: string
  court: string
  title: string
  date: string | null
  textPreview: string
}

const PREVIEW_CHARS = 200

/**
 * Returns up to `n` document previews chosen by a seeded PRNG, via streaming
 * reservoir sampling (Algorithm R). `docs` is consumed exactly once and only
 * up to `n` documents are ever held in memory at a time — safe to feed a
 * multi-GB NDJSON corpus streamed line-by-line rather than an in-memory
 * array. Deterministic for a given seed so a re-run reproduces the same
 * sample for review.
 */
export async function sampleDocuments(
  docs: AsyncIterable<IngestedDocument> | Iterable<IngestedDocument>,
  n: number,
  seed = 1,
): Promise<DocumentPreview[]> {
  const rand = mulberry32(seed)
  const reservoir: IngestedDocument[] = []
  let i = 0
  for await (const doc of docs) {
    if (i < n) {
      reservoir.push(doc)
    } else {
      const j = Math.floor(rand() * (i + 1))
      if (j < n) reservoir[j] = doc
    }
    i += 1
  }
  return reservoir.map(toPreview)
}

function toPreview(doc: IngestedDocument): DocumentPreview {
  return {
    id: doc.id,
    court: doc.corpusType === 'caselaw' ? doc.court : '',
    title: doc.title,
    date: doc.date,
    textPreview: doc.fullText.slice(0, PREVIEW_CHARS),
  }
}

/** Small deterministic PRNG (mulberry32). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
