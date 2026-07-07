// Shared span-packing primitives used by both chunkers.
//
// `sentenceWindows` packs whole sentences into gapless, target-sized windows
// over a [start, end) range (a single oversized sentence is kept whole — never
// cut mid-sentence). `pack` merges adjacent units up to targetChars. Both keep
// coverage gapless: unit[i].end === unit[i+1].start, so children exactly tile
// their parent range and every offset anchor round-trips.

import type { ChunkingOptions } from './options'
import { splitSentences } from './sentences'
import type { ChunkUnit } from './assemble'

export function sentenceWindows(
  fullText: string,
  start: number,
  end: number,
  path: string | undefined,
  options: ChunkingOptions,
): ChunkUnit[] {
  const sentences = splitSentences(fullText.slice(start, end))
  if (sentences.length === 0) return [{ start, end, path }]

  const units: ChunkUnit[] = []
  let windowStart = start
  let windowLen = 0
  for (const sentence of sentences) {
    const sentenceStart = start + sentence.start
    const sentenceLen = sentence.end - sentence.start
    if (windowLen > 0 && windowLen + sentenceLen > options.targetChars) {
      units.push({ start: windowStart, end: sentenceStart, path })
      windowStart = sentenceStart
      windowLen = 0
    }
    windowLen += sentenceLen
  }
  units.push({ start: windowStart, end, path })
  return units
}

export function pack(units: ChunkUnit[], options: ChunkingOptions): ChunkUnit[] {
  const packed: ChunkUnit[] = []
  for (const unit of units) {
    const last = packed[packed.length - 1]
    if (last && unit.end - last.start <= options.targetChars) {
      last.end = unit.end
    } else {
      packed.push({ ...unit })
    }
  }
  return packed
}
