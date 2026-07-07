// Cross-task ingestion output contract (TASK-007 producer, TASK-009 consumer).
// PURE TYPES ONLY — no runtime code, safe under isolatedModules in both tsconfig projects.

export type CorpusType = 'caselaw' | 'statute'

export interface SourceProvenance {
  /** Origin system, e.g. 'courtlistener-bulk'. */
  source: string
  /** License label, e.g. 'Public Domain Mark 1.0'. */
  license: string
  /** ISO-8601 UTC timestamp of when the source file was fetched. */
  retrievedAt: string
  /** Upstream quarterly snapshot date, 'YYYY-MM-DD'. */
  snapshotDate: string
  /** Source bulk files that contributed to this document. */
  sourceFiles: string[]
  /** Which Opinion column supplied fullText (audit which markup was used). */
  textSourceField?: string
  /** CourtListener extracted_by_ocr flag for the opinion. */
  extractedByOcr?: boolean
  /** Bulk caselaw text is always 'unannotated' (A4 §5 compliance guard). */
  annotationStatus: 'annotated' | 'unannotated'
  /** Refresh cadence driving the freshness UX, e.g. 'quarterly'. */
  updateCadence: string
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

export interface IngestedDocument {
  /** Finest citable unit id, 'cl-opinion-{opinionId}'. */
  id: string
  corpusType: CorpusType
  /** Court code: 'tex' | 'texapp' | 'texcrimapp'. */
  court: string
  /** Jurisdiction tag, e.g. 'us-tx'. */
  jurisdiction: string
  /** ISO date from cluster.date_filed, or null if absent. */
  date: string | null
  /** Cluster case_name (falls back to case_name_full). */
  title: string
  /** Cleaned plain text. */
  fullText: string
  /** All reporter citations for the cluster (parallel citations preserved). */
  citations: Citation[]
  precedentialStatus?: string
  /** lead / concurrence / dissent / combined (from Opinion.type). */
  opinionType?: string
  provenance: SourceProvenance
  /** Human-facing corpus version, 'cl-{snapshotDate}'. */
  versionTag: string
}
