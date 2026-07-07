// The 4-stage streaming Texas join — the heart of the ingestion pipeline.
// Opinions carry no court column; court is reachable only via
// Opinion.cluster_id → OpinionCluster.docket_id → Docket.court_id. Only the
// smaller tables are held as ID→metadata Maps; the giant Opinions stream flows
// through row-by-row and is released after each yielded document, so the
// pipeline runs in bounded memory at full scale.

import type { Citation, IngestedDocument } from '../../../shared/ingestion/document'
import type { PerCourtCounts } from '../common/versioning'
import { toCitation } from './citations'
import { transformOpinion } from './transform'

type CsvRow = Record<string, string>

/** Cluster metadata denormalized onto each opinion document. */
export interface ClusterMeta {
  court: string
  dateFiled: string
  caseName: string
  caseNameFull: string
  precedentialStatus: string
}

/** Row streams for the five bulk tables (each iterated exactly once). */
export interface CaselawRowSources {
  courts: AsyncIterable<CsvRow>
  dockets: AsyncIterable<CsvRow>
  clusters: AsyncIterable<CsvRow>
  citations: AsyncIterable<CsvRow>
  opinions: AsyncIterable<CsvRow>
}

export interface FilterConfig {
  courtCodes: string[]
  snapshotDate: string
  sourceFiles: string[]
  retrievedAt: Date
}

export interface FilterHandle {
  /** Async generator of Texas opinion documents (lazy; drives all passes). */
  documents: AsyncGenerator<IngestedDocument>
  /** Per-court counts; cluster counts complete after Pass 2, opinion counts
   *  accrue as `documents` is consumed and are final once it is exhausted. */
  counts: PerCourtCounts
}

export function filterTexasCaselaw(
  sources: CaselawRowSources,
  config: FilterConfig,
): FilterHandle {
  const courtSet = new Set(config.courtCodes)
  // Intern court codes to the ~3 canonical string instances from
  // config.courtCodes instead of retaining a fresh csv-parse-allocated
  // string per docket row — txDocketToCourt can hold millions of entries
  // at full scale, all with a value drawn from this tiny fixed set.
  const courtIntern = new Map(config.courtCodes.map((c) => [c, c]))
  const counts: PerCourtCounts = {}
  for (const court of config.courtCodes) {
    counts[court] = { clusters: 0, opinions: 0 }
  }

  async function* run(): AsyncGenerator<IngestedDocument> {
    // Pass 0 — Courts (tiny): consumed for validation/enrichment only. Court
    // codes are configured constants, so the pipeline runs even if this file
    // is absent; we drain it when present to capture nothing beyond presence.
    for await (const _row of sources.courts) {
      void _row
    }

    // Pass 1 — Dockets (~5 GB): retain only TX docket → court, two columns.
    const txDocketToCourt = new Map<string, string>()
    for await (const row of sources.dockets) {
      if (courtSet.has(row.court_id)) {
        txDocketToCourt.set(row.id, courtIntern.get(row.court_id)!)
      }
    }

    // Pass 2 — Opinion Clusters: keep clusters whose docket is TX; count them.
    const txClusters = new Map<string, ClusterMeta>()
    for await (const row of sources.clusters) {
      const court = txDocketToCourt.get(row.docket_id)
      if (court === undefined) continue
      txClusters.set(row.id, {
        court,
        dateFiled: row.date_filed ?? '',
        caseName: row.case_name ?? '',
        caseNameFull: row.case_name_full ?? '',
        precedentialStatus: row.precedential_status ?? '',
      })
      counts[court].clusters += 1
    }

    // Pass 3 — Citations: append reporter citations for TX clusters.
    const clusterCitations = new Map<string, Citation[]>()
    for await (const row of sources.citations) {
      if (!txClusters.has(row.cluster_id)) continue
      const list = clusterCitations.get(row.cluster_id)
      const citation = toCitation(row)
      if (list) list.push(citation)
      else clusterCitations.set(row.cluster_id, [citation])
    }

    // Pass 4 — Opinions (the huge one): transform, count, yield, release.
    for await (const row of sources.opinions) {
      const cluster = txClusters.get(row.cluster_id)
      if (cluster === undefined) continue
      const doc = transformOpinion({
        opinionRow: row,
        cluster,
        citations: clusterCitations.get(row.cluster_id) ?? [],
        snapshotDate: config.snapshotDate,
        sourceFiles: config.sourceFiles,
        retrievedAt: config.retrievedAt,
      })
      counts[cluster.court].opinions += 1
      yield doc
    }
  }

  return { documents: run(), counts }
}
