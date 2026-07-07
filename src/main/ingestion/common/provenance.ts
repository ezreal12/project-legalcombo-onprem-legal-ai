// Builds SourceProvenance for CourtListener bulk caselaw. Bulk text is always
// unannotated public-domain content (A4 §5 compliance guard) refreshed quarterly.

import type { SourceProvenance } from '../../../shared/ingestion/document'

export const COURTLISTENER_SOURCE = 'courtlistener-bulk'
export const COURTLISTENER_LICENSE = 'Public Domain Mark 1.0'
export const UPDATE_CADENCE = 'quarterly'

export interface ProvenanceParams {
  snapshotDate: string
  retrievedAt: Date
  sourceFiles: string[]
  textSourceField?: string
  extractedByOcr?: boolean
}

export function buildProvenance(params: ProvenanceParams): SourceProvenance {
  const provenance: SourceProvenance = {
    source: COURTLISTENER_SOURCE,
    license: COURTLISTENER_LICENSE,
    retrievedAt: params.retrievedAt.toISOString(),
    snapshotDate: params.snapshotDate,
    sourceFiles: params.sourceFiles,
    annotationStatus: 'unannotated',
    updateCadence: UPDATE_CADENCE,
  }
  if (params.textSourceField !== undefined) {
    provenance.textSourceField = params.textSourceField
  }
  if (params.extractedByOcr !== undefined) {
    provenance.extractedByOcr = params.extractedByOcr
  }
  return provenance
}
