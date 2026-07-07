// Common intermediate document format shared across the ingestion corpus.
//
// This is the envelope contract that downstream tasks (e.g. TASK-009 indexing)
// consume. It is types-only with zero runtime dependencies, so it lives in the
// `src/shared` tier and is safe to include from both the node and web tsconfig
// projects. The statute pipeline (TASK-008) populates StatuteSection; the
// case-law pipeline (TASK-007) will add its CaseOpinion shape alongside it,
// re-using the same SourceProvenance envelope.

// Where a document came from and when it was retrieved. Every ingested document
// carries this so citations can be traced back to an authoritative source.
export interface SourceProvenance {
  sourceName: string
  sourceUrl: string
  downloadUrl: string
  retrievedAt: string
  license: string
}

// The running structural position of a statute section within its code.
export interface StatuteStructure {
  code: string
  codeName: string
  title?: string
  subtitle?: string
  chapter: string
  subchapter?: string
}

// A single statute section in the common document format.
export interface StatuteSection {
  docType: 'statute'
  id: string
  jurisdiction: 'TX'
  sectionNumber: string
  catchline: string
  text: string
  structure: StatuteStructure
  effectiveDate: string | null
  history: string
  repealed: boolean
  provenance: SourceProvenance
}
