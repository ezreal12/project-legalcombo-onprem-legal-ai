// Builds StatuteProvenance for Texas Legislative Council (TLC) statute text.
// Mirrors caselaw's common/provenance.ts pattern: raw, unannotated primary law
// (the "무주석 원문만 사용" / A4 §5 guard — never a Vernon's annotated edition),
// carrying the per-section canonical URL and the code zip it came from.

import type { StatuteProvenance } from '../../../shared/ingestion/document'

export const TLC_SOURCE = 'tlc-statutes'
// DR-006: TLC redistribution terms are being confirmed pre-launch; the license
// label records that the text is the public statutes.capitol.texas.gov source.
export const TLC_LICENSE =
  'Public statute text from statutes.capitol.texas.gov; TLC redistribution confirmation pending pre-launch (DR-006)'
// Statutes change only as the legislature amends them, not on a fixed schedule.
export const UPDATE_CADENCE = 'as-amended'

export interface StatuteProvenanceParams {
  // Canonical human-facing statutes.capitol.texas.gov URL for the section.
  sourceUrl: string
  // The tcss.legis.texas.gov code zip the section was downloaded from.
  downloadUrl: string
  // ISO-8601 retrieval timestamp; injected so documents are deterministic in tests.
  retrievedAt: string
  source?: string
  license?: string
}

export function buildStatuteProvenance(params: StatuteProvenanceParams): StatuteProvenance {
  return {
    source: params.source ?? TLC_SOURCE,
    license: params.license ?? TLC_LICENSE,
    retrievedAt: params.retrievedAt,
    annotationStatus: 'unannotated',
    updateCadence: UPDATE_CADENCE,
    sourceUrl: params.sourceUrl,
    downloadUrl: params.downloadUrl,
  }
}

// Human-facing corpus version, mirroring caselaw's 'cl-{snapshotDate}'. TLC has
// no upstream snapshot, so the retrieval date is the version boundary.
export function statuteVersionTag(retrievedAt: string): string {
  return `tlc-${retrievedAt.slice(0, 10)}`
}
