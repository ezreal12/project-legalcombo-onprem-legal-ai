// Deterministic statute chunker.
//
// One IngestedStatuteDocument == one code section, so a section is never split
// across a document boundary (the acceptance guarantee: "no mid-article cut").
// Within a section we build:
//   - one PARENT chunk = the whole section (answer-context expansion unit), and
//   - CHILD chunks split at real subsection boundaries: top-level (a)(b)(c),
//     recursing into (1)(2) then (A)(B) only when a subsection exceeds maxChars,
//     with a sentence-window fallback that never cuts mid-sentence.
// Small recursion sub-units are packed toward targetChars, but never across a
// top-level subsection boundary, so each top-level subsection begins a child.
// Every unit is gapless, so children fully cover the section with exact offsets.

import type { Chunk, ChunkMetadata } from '../../../shared/rag/chunk'
import type { IngestedStatuteDocument } from '../../../shared/ingestion/document'
import type { ContextSummarizer } from '../../../shared/rag/contextSummarizer'
import type { ChunkingOptions } from './options'
import { detectEnumeration } from './enumeration'
import { assembleChunk, type ChunkUnit } from './assemble'
import { pack, sentenceWindows } from './windows'

const JURISDICTION_LABELS: Record<string, string> = { 'us-tx': 'Texas' }

function anchorLabel(doc: IngestedStatuteDocument, path: string): string {
  const jurisdiction = JURISDICTION_LABELS[doc.jurisdiction] ?? doc.jurisdiction
  return `${jurisdiction} ${doc.structure.codeName} Sec. ${doc.sectionNumber}${path}`.trim()
}

function baseMetadata(doc: IngestedStatuteDocument): ChunkMetadata {
  return {
    corpusType: 'statute',
    jurisdiction: doc.jurisdiction,
    documentId: doc.id,
    documentTitle: doc.title,
    versionTag: doc.versionTag,
    effectiveDate: doc.date,
    citations: doc.citations.map((c) => c.text),
    anchorLabel: anchorLabel(doc, ''),
    sourceUrl: doc.provenance.sourceUrl,
    sectionNumber: doc.sectionNumber,
    structure: doc.structure,
    repealed: doc.repealed,
  }
}

// Recursively splits [start, end) into units no larger than maxChars where the
// enumeration structure allows. `depth` bounds enumeration nesting to the three
// real levels (a → 1 → A); below that, sentence windows take over.
function splitRange(
  fullText: string,
  start: number,
  end: number,
  path: string,
  options: ChunkingOptions,
  depth: number,
): ChunkUnit[] {
  if (end - start <= options.maxChars) return [{ start, end, path: path || undefined }]

  if (depth < 3) {
    const enumeration = detectEnumeration(fullText.slice(start, end))
    if (enumeration) {
      const units: ChunkUnit[] = []
      for (const segment of enumeration.segments) {
        const segStart = start + segment.start
        const segEnd = start + segment.end
        const segPath = segment.label ? path + segment.label : path
        units.push(...splitRange(fullText, segStart, segEnd, segPath, options, depth + 1))
      }
      return units
    }
  }

  return sentenceWindows(fullText, start, end, path || undefined, options)
}

// Packing (see ./windows) is called per top-level subsection, so it never
// merges across a top-level (a)/(b) boundary.
function buildUnits(fullText: string, options: ChunkingOptions): ChunkUnit[] {
  const enumeration = detectEnumeration(fullText)
  if (!enumeration) {
    return pack(splitRange(fullText, 0, fullText.length, '', options, 3), options)
  }

  const units: ChunkUnit[] = []
  for (const segment of enumeration.segments) {
    const segPath = segment.label ?? ''
    const segUnits = splitRange(fullText, segment.start, segment.end, segPath, options, 1)
    units.push(...pack(segUnits, options))
  }
  return units
}

export async function chunkStatute(
  doc: IngestedStatuteDocument,
  summarizer: ContextSummarizer,
  options: ChunkingOptions,
): Promise<Chunk[]> {
  const fullText = doc.fullText
  const base = baseMetadata(doc)
  const parentId = `${doc.id}::p0`

  const parent = await assembleChunk({
    id: parentId,
    documentId: doc.id,
    parentId: null,
    level: 'parent',
    corpusType: 'statute',
    fullText,
    span: { start: 0, end: fullText.length },
    metadata: base,
    summarizer,
  })

  const units = buildUnits(fullText, options)
  const children = await Promise.all(
    units.map((unit, index) =>
      assembleChunk({
        id: `${doc.id}::c${index}`,
        documentId: doc.id,
        parentId,
        level: 'child',
        corpusType: 'statute',
        fullText,
        span: { start: unit.start, end: unit.end },
        metadata: { ...base, anchorLabel: anchorLabel(doc, unit.path ?? '') },
        localPath: unit.path,
        summarizer,
      }),
    ),
  )

  return [parent, ...children]
}
