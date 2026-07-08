// Cross-task ingestion output contract (TASK-007 + TASK-008 producers, TASK-009
// consumer). PURE TYPES ONLY — no runtime code, safe under isolatedModules in
// both tsconfig projects.
//
// IngestedDocument is a discriminated union on `corpusType`: both the caselaw
// (TASK-007) and statute (TASK-008) pipelines emit this single envelope so the
// downstream indexer consumes one contract with a corpus-specific extension,
// rather than two divergent shapes.

// 'caselaw' | 'statute' are the two INGESTED public corpora (the only two an
// IngestedDocument is ever discriminated to — both variants below use the string
// literal, so no ingested document is ever a 'matter'). 'matter' is added purely
// so the shared retrieval/metadata carrier (ChunkMetadata) can also describe a
// hit from a user's private matter store (TASK-022): those hits flow through the
// same corpus-agnostic Retriever contract but never originate from ingestion.
export type CorpusType = 'caselaw' | 'statute' | 'matter'

// Provenance fields common to every corpus. `annotationStatus` is the A4 §5 /
// DR-006 compliance guard — both bulk caselaw and TLC statute text are raw,
// unannotated primary law (never a Vernon's-style annotated edition).
export interface BaseProvenance {
  /** Origin system, e.g. 'courtlistener-bulk' or 'tlc-statutes'. */
  source: string
  /** License label, e.g. 'Public Domain Mark 1.0'. */
  license: string
  /** ISO-8601 UTC timestamp of when the source was fetched. */
  retrievedAt: string
  /** Compliance guard: ingested primary law is always unannotated. */
  annotationStatus: 'annotated' | 'unannotated'
  /** Refresh cadence driving the freshness UX, e.g. 'quarterly'. */
  updateCadence: string
}

// CourtListener bulk caselaw provenance.
export interface SourceProvenance extends BaseProvenance {
  /** Upstream quarterly snapshot date, 'YYYY-MM-DD'. */
  snapshotDate: string
  /** Source bulk files that contributed to this document. */
  sourceFiles: string[]
  /** Which Opinion column supplied fullText (audit which markup was used). */
  textSourceField?: string
  /** CourtListener extracted_by_ocr flag for the opinion. */
  extractedByOcr?: boolean
}

// Texas Legislative Council (TLC) statute provenance.
export interface StatuteProvenance extends BaseProvenance {
  /** Canonical human-facing statutes.capitol.texas.gov URL for the section. */
  sourceUrl: string
  /** The tcss.legis.texas.gov code zip the section was downloaded from. */
  downloadUrl: string
}

export interface Citation {
  reporter: string
  volume?: string
  page?: string
  /** CourtListener citation type code. */
  type?: string
  /** Formatted citation, e.g. '607 S.W.3d 790'. */
  text: string
}

// The running structural position of a statute section within its code
// (code / title / subtitle / chapter / subchapter).
export interface StatuteStructure {
  code: string
  codeName: string
  title?: string
  subtitle?: string
  chapter: string
  subchapter?: string
}

// Fields common to every ingested document regardless of corpus.
export interface BaseDocument {
  /** Finest citable unit id, e.g. 'cl-opinion-{id}' or 'statute-{code}-{sec}'. */
  id: string
  corpusType: CorpusType
  /** Jurisdiction tag, e.g. 'us-tx'. */
  jurisdiction: string
  /** ISO date most relevant to the unit, or null: caselaw date_filed,
   *  statute most-recent effective date. */
  date: string | null
  /** Human-facing title: caselaw case name, statute section catchline. */
  title: string
  /** Cleaned plain text of the citable unit. */
  fullText: string
  /** Reporter citations (caselaw); empty for statutes, which are primary law. */
  citations: Citation[]
  /** Human-facing corpus version, e.g. 'cl-{snapshotDate}' / 'tlc-{date}'. */
  versionTag: string
}

export interface IngestedCaselawDocument extends BaseDocument {
  corpusType: 'caselaw'
  /** Court code: 'tex' | 'texapp' | 'texcrimapp'. */
  court: string
  precedentialStatus?: string
  /** lead / concurrence / dissent / combined (from Opinion.type). */
  opinionType?: string
  provenance: SourceProvenance
}

export interface IngestedStatuteDocument extends BaseDocument {
  corpusType: 'statute'
  /** Section number as anchored in the source HTML, e.g. '2.01', 'AP.1'. */
  sectionNumber: string
  /** Official section catchline (also mirrored as `title`). */
  catchline: string
  structure: StatuteStructure
  /** Repealed sections are retained but flagged. */
  repealed: boolean
  /** Raw amendment-history run, kept verbatim for audit. */
  history: string
  provenance: StatuteProvenance
}

export type IngestedDocument = IngestedCaselawDocument | IngestedStatuteDocument
