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
 * Returns up to `n` document previews chosen by a seeded PRNG. Deterministic
 * for a given seed so a re-run reproduces the same sample for review.
 */
export function sampleDocuments(
  docs: IngestedDocument[],
  n: number,
  seed = 1,
): DocumentPreview[] {
  const chosen = pickIndices(docs.length, n, seed)
  return chosen.map((i) => toPreview(docs[i]))
}

function toPreview(doc: IngestedDocument): DocumentPreview {
  return {
    id: doc.id,
    court: doc.court,
    title: doc.title,
    date: doc.date,
    textPreview: doc.fullText.slice(0, PREVIEW_CHARS),
  }
}

/** Seeded partial Fisher-Yates: first `k` picks of a shuffled index list. */
function pickIndices(size: number, k: number, seed: number): number[] {
  const count = Math.min(k, size)
  const indices = Array.from({ length: size }, (_, i) => i)
  const rand = mulberry32(seed)
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(rand() * (size - i))
    ;[indices[i], indices[j]] = [indices[j], indices[i]]
  }
  return indices.slice(0, count)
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
