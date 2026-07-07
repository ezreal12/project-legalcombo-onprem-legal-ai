// Shared chunk contract produced by TASK-009 (structure-aware chunking +
// Contextual Retrieval) and consumed downstream by TASK-010 (embedding +
// vector/keyword index). PURE TYPES ONLY — no runtime code, safe under
// isolatedModules in both tsconfig projects.
//
// A chunk is either a `parent` (a whole statute section / a whole opinion or
// logical opinion section — the answer-context expansion unit) or a `child`
// (a small retrieval unit that never crosses a parent boundary). Exactly two
// levels; children reference their parent via `parentId`.

import type { CorpusType, StatuteStructure } from '../ingestion/document'

export type ChunkLevel = 'parent' | 'child'

// A half-open [start, end) character range into the SOURCE document's
// `fullText` (UTF-16 code units). The offset anchor that powers citation-click
// "show original": fullText.slice(start, end) === chunk.text, always. Offsets
// are recorded by walking fullText as it is cut — never by searching chunk
// text back into the document.
export interface CharSpan {
  start: number
  end: number
}

// Retrieval/citation metadata copied onto every chunk. Common fields are always
// present; the statute-only and caselaw-only fields are populated per corpus.
export interface ChunkMetadata {
  corpusType: CorpusType
  /** Jurisdiction tag copied from the document, e.g. 'us-tx'. */
  jurisdiction: string
  documentId: string
  /** Human-facing document title (case name / statute catchline). */
  documentTitle: string
  /** Corpus version tag, e.g. 'tlc-2025-07-01' / 'cl-2025-06-30'. */
  versionTag: string
  /** ISO date most relevant to the unit (statute effective date / date filed). */
  effectiveDate: string | null
  /** Formatted citation strings, e.g. ['607 S.W.3d 790']; empty for statutes. */
  citations: string[]
  /** Stable human label for the chunk's anchor, e.g. 'Tex. Penal Code Sec. 2.05(a)'. */
  anchorLabel: string
  /** Canonical source URL for the document, when the corpus provides one. */
  sourceUrl?: string

  // Statute-only.
  sectionNumber?: string
  structure?: StatuteStructure
  repealed?: boolean

  // Caselaw-only.
  court?: string
  opinionType?: string
  precedentialStatus?: string
}

export interface Chunk {
  /** Unique within a single build (DR-003 rebuilds+swaps tables quarterly). */
  id: string
  documentId: string
  /** null for a parent; the parent chunk id for a child. */
  parentId: string | null
  level: ChunkLevel
  corpusType: CorpusType
  /** Verbatim slice of the source fullText — === fullText.slice(span). */
  text: string
  span: CharSpan
  /** Short identifying blurb prepended for Contextual Retrieval. */
  contextSummary: string
  /** What TASK-010 embeds/indexes: contextSummary + '\n\n' + text. Prepending
   *  the summary here never shifts `span`, which anchors into the source. */
  contextualText: string
  metadata: ChunkMetadata
}
