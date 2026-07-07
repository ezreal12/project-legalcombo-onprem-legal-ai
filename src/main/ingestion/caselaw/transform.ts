// Assembles an IngestedDocument from an opinion row plus denormalized cluster
// metadata and citations. One document per Opinion (lead/concurrence/dissent
// are distinct citable texts); cluster metadata is copied onto each.

import type { Citation, IngestedCaselawDocument } from '../../../shared/ingestion/document'
import { buildProvenance } from '../common/provenance'
import { versionTag } from '../common/versioning'
import type { ClusterMeta } from './courtFilter'
import { selectOpinionText } from './opinionText'

export interface TransformParams {
  opinionRow: Record<string, string>
  cluster: ClusterMeta
  citations: Citation[]
  snapshotDate: string
  sourceFiles: string[]
  retrievedAt: Date
}

export function transformOpinion(params: TransformParams): IngestedCaselawDocument {
  const { opinionRow, cluster, citations, snapshotDate, sourceFiles, retrievedAt } = params
  const { text, sourceField } = selectOpinionText(opinionRow)
  const extractedByOcr = parseCsvBoolean(opinionRow.extracted_by_ocr)

  return {
    id: `cl-opinion-${opinionRow.id}`,
    corpusType: 'caselaw',
    court: cluster.court,
    jurisdiction: 'us-tx',
    date: toIsoDate(cluster.dateFiled),
    title: cluster.caseName.trim() || cluster.caseNameFull.trim(),
    fullText: text,
    citations,
    precedentialStatus: cluster.precedentialStatus || undefined,
    opinionType: opinionRow.type || undefined,
    provenance: buildProvenance({
      snapshotDate,
      retrievedAt,
      sourceFiles,
      textSourceField: sourceField,
      extractedByOcr,
    }),
    versionTag: versionTag(snapshotDate),
  }
}

/** CourtListener date_filed is 'YYYY-MM-DD'; empty/invalid → null. */
function toIsoDate(dateFiled: string): string | null {
  const value = (dateFiled ?? '').trim()
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null
}

/** CourtListener CSV booleans are 't'/'f' (Postgres) or 'true'/'false'. */
function parseCsvBoolean(value: string | undefined): boolean | undefined {
  if (value === undefined || value.trim() === '') return undefined
  const v = value.trim().toLowerCase()
  return v === 't' || v === 'true'
}
