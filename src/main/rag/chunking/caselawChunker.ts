// Heuristic caselaw chunker.
//
// Upstream (TASK-007 opinionText.ts) collapses ALL whitespace, so an opinion's
// paragraph/heading markup does NOT survive — logical structure cannot be read
// from markup the way statute enumeration can. We therefore DETECT logical
// sections from surviving textual cues (Roman-numeral section headings such as
// "I. BACKGROUND ... II. ANALYSIS", validated as a consecutive I, II, III...
// sequence each followed by an ALL-CAPS heading word). When no such structure
// is found — the honest common case — the whole opinion is ONE parent.
//
// Each parent (logical section, or the whole opinion) then gets sentence-window
// children that never cross a parent boundary and never cut a sentence in half.
// This asymmetry with the deterministic statute path is intentional and is a
// documented trade-off: recovering true opinion structure would require changing
// TASK-007's whitespace handling (and its offsets), which is out of scope.

import type { Chunk, ChunkMetadata } from '../../../shared/rag/chunk'
import type { IngestedCaselawDocument } from '../../../shared/ingestion/document'
import type { ContextSummarizer } from '../../../shared/rag/contextSummarizer'
import type { ChunkingOptions } from './options'
import { assembleChunk } from './assemble'
import { sentenceWindows } from './windows'

// Roman numerals I..XX — enough for any real opinion's top-level sections.
const ROMAN_NUMERALS = [
  'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X',
  'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX',
]

interface ParentSegment {
  start: number
  end: number
  /** Section label like 'part II'; undefined for the preamble / whole opinion. */
  label?: string
}

function isWhitespace(ch: string): boolean {
  return /\s/.test(ch)
}

// Finds "<roman>. " bounded by whitespace and followed by an ALL-CAPS heading
// word (>= 2 uppercase letters), which distinguishes a section heading from the
// pronoun "I." or a mid-sentence numeral.
function findRomanHeading(text: string, roman: string, from: number): number {
  const needle = `${roman}. `
  let p = text.indexOf(needle, from)
  while (p >= 0) {
    const before = p === 0 || isWhitespace(text[p - 1])
    const after = text.slice(p + needle.length, p + needle.length + 30)
    if (before && /^[A-Z]{2,}/.test(after)) return p
    p = text.indexOf(needle, p + 1)
  }
  return -1
}

// Detects consecutive Roman-numeral section headings and returns the parent
// segments that gaplessly tile [0, len). Fewer than two headings → one parent.
function logicalSections(fullText: string): ParentSegment[] {
  const heads: Array<{ start: number; roman: string }> = []
  let searchFrom = 0
  for (const roman of ROMAN_NUMERALS) {
    const pos = findRomanHeading(fullText, roman, searchFrom)
    if (pos < 0) break
    heads.push({ start: pos, roman })
    searchFrom = pos + roman.length
  }

  if (heads.length < 2) return [{ start: 0, end: fullText.length }]

  const segments: ParentSegment[] = []
  if (heads[0].start > 0) segments.push({ start: 0, end: heads[0].start })
  for (let i = 0; i < heads.length; i++) {
    const end = i + 1 < heads.length ? heads[i + 1].start : fullText.length
    segments.push({ start: heads[i].start, end, label: `part ${heads[i].roman}` })
  }
  return segments
}

function baseMetadata(doc: IngestedCaselawDocument): ChunkMetadata {
  const citations = doc.citations.map((c) => c.text)
  const anchor = citations.length > 0 ? `${doc.title}, ${citations[0]}` : doc.title
  return {
    corpusType: 'caselaw',
    jurisdiction: doc.jurisdiction,
    documentId: doc.id,
    documentTitle: doc.title,
    versionTag: doc.versionTag,
    effectiveDate: doc.date,
    citations,
    anchorLabel: anchor,
    court: doc.court,
    opinionType: doc.opinionType,
    precedentialStatus: doc.precedentialStatus,
  }
}

export async function chunkCaselaw(
  doc: IngestedCaselawDocument,
  summarizer: ContextSummarizer,
  options: ChunkingOptions,
): Promise<Chunk[]> {
  const fullText = doc.fullText
  const base = baseMetadata(doc)
  const segments = logicalSections(fullText)

  const parentChunks: Chunk[] = []
  const childChunks: Chunk[] = []
  let childIndex = 0

  for (let pi = 0; pi < segments.length; pi++) {
    const segment = segments[pi]
    const parentId = `${doc.id}::p${pi}`

    parentChunks.push(
      await assembleChunk({
        id: parentId,
        documentId: doc.id,
        parentId: null,
        level: 'parent',
        corpusType: 'caselaw',
        fullText,
        span: { start: segment.start, end: segment.end },
        metadata: base,
        localPath: segment.label,
        summarizer,
      }),
    )

    const units = sentenceWindows(fullText, segment.start, segment.end, segment.label, options)
    for (const unit of units) {
      childChunks.push(
        await assembleChunk({
          id: `${doc.id}::c${childIndex++}`,
          documentId: doc.id,
          parentId,
          level: 'child',
          corpusType: 'caselaw',
          fullText,
          span: { start: unit.start, end: unit.end },
          metadata: base,
          localPath: unit.path,
          summarizer,
        }),
      )
    }
  }

  return [...parentChunks, ...childChunks]
}
