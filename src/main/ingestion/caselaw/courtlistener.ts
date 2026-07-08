// Orchestrator: wires table streams → 4-stage Texas filter → transform →
// NDJSON + manifest. Downloading is decoupled (callers/CLI supply resolved
// table paths) so this runs hermetically at fixture scale and unchanged at
// full scale. Output goes to {outDir}/caselaw/{ingestRunId}/ so a quarterly
// re-run never clobbers a prior good corpus.

import { createWriteStream, promises as fsp } from 'node:fs'
import { once } from 'node:events'
import { join } from 'node:path'
import { bulkFileName, type CaselawTable } from './bulkFiles'
import { filterTexasCaselaw } from './courtFilter'
import { openCsv } from './csvStream'
import { hashFile } from '../common/hash'
import {
  buildManifest,
  ingestRunId as buildIngestRunId,
  type FileManifestEntry,
  type IngestManifest,
} from '../common/versioning'

/** Substantive tables whose canonical names appear in each doc's provenance. */
const PROVENANCE_TABLES: CaselawTable[] = [
  'dockets',
  'opinion-clusters',
  'citations',
  'opinions',
]

export interface IngestParams {
  snapshotDate: string
  /** Corpus root; output lands under {outDir}/caselaw/{ingestRunId}/. */
  outDir: string
  courtCodes: string[]
  /** Resolved local paths (plain .csv or .csv.bz2) for each bulk table. */
  tablePaths: Record<CaselawTable, string>
  /** Injected clock (defaults to now) — drives retrievedAt + ingestRunId. */
  retrievedAt?: Date
  toolVersion?: string
  /** Optional cap on emitted documents for a bounded smoke slice. */
  limit?: number
  /**
   * Pre-computed {bytes, sha256} for tables whose hash is already known (e.g.
   * from a just-completed downloadFile() call). Avoids a redundant full-file
   * re-hash pass over multi-GB tables; tables absent here are hashed fresh
   * (the --tables-dir path, where no prior download occurred).
   */
  knownHashes?: Partial<Record<CaselawTable, { bytes: number; sha256: string }>>
}

export interface IngestResult {
  ingestRunId: string
  outputDir: string
  documentsPath: string
  manifestPath: string
  manifest: IngestManifest
  documentCount: number
}

export async function ingestCaselaw(params: IngestParams): Promise<IngestResult> {
  const retrievedAt = params.retrievedAt ?? new Date()
  const toolVersion = params.toolVersion ?? '0.0.0'
  const runId = buildIngestRunId(params.snapshotDate, retrievedAt)

  const outputDir = join(params.outDir, 'caselaw', runId)
  await fsp.mkdir(outputDir, { recursive: true })
  const documentsPath = join(outputDir, 'documents.jsonl')
  const manifestPath = join(outputDir, 'manifest.json')

  const sourceFiles = PROVENANCE_TABLES.map((t) => bulkFileName(t, params.snapshotDate))

  const { documents, counts } = filterTexasCaselaw(
    {
      courts: openCsv(params.tablePaths.courts),
      dockets: openCsv(params.tablePaths.dockets),
      clusters: openCsv(params.tablePaths['opinion-clusters']),
      citations: openCsv(params.tablePaths.citations),
      opinions: openCsv(params.tablePaths.opinions),
    },
    {
      courtCodes: params.courtCodes,
      snapshotDate: params.snapshotDate,
      sourceFiles,
      retrievedAt,
    },
  )

  const documentCount = await writeNdjson(documents, documentsPath, params.limit)

  const files = await hashTableFiles(params.tablePaths, params.snapshotDate, params.knownHashes)
  const manifest = buildManifest({
    snapshotDate: params.snapshotDate,
    retrievedAt,
    files,
    perCourtCounts: counts,
    courtCodes: params.courtCodes,
    toolVersion,
  })
  await fsp.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)

  // Flip the "current" pointer only after a successful write (TASK-011 rollback).
  await fsp.writeFile(
    join(params.outDir, 'caselaw', 'current.json'),
    `${JSON.stringify({ ingestRunId: runId }, null, 2)}\n`,
  )

  return { ingestRunId: runId, outputDir, documentsPath, manifestPath, manifest, documentCount }
}

async function writeNdjson(
  documents: AsyncIterable<unknown>,
  path: string,
  limit?: number,
): Promise<number> {
  const ws = createWriteStream(path)
  let count = 0
  try {
    for await (const doc of documents) {
      if (limit !== undefined && count >= limit) break
      if (!ws.write(`${JSON.stringify(doc)}\n`)) {
        await once(ws, 'drain')
      }
      count += 1
    }
  } finally {
    await new Promise<void>((resolve, reject) => {
      ws.end((err?: Error | null) => (err ? reject(err) : resolve()))
    })
  }
  return count
}

/**
 * Records each bulk file's sha256 in the ingest manifest for provenance/reproducibility
 * (so a later run can prove which exact bytes were ingested). This is NOT a security
 * integrity check: CourtListener does not publish a signed/trusted checksum manifest for
 * these quarterly bulk exports, so there is no known-good hash to verify the download
 * against — `downloadFile`'s `expectedSha256` option exists for exactly that purpose but
 * is intentionally unused here until such a trusted source exists. The only integrity
 * guarantee for these transfers today is TLS transport security plus the accepted-status
 * (200/206) and Content-Length checks in download.ts.
 */
async function hashTableFiles(
  tablePaths: Record<CaselawTable, string>,
  snapshotDate: string,
  knownHashes: Partial<Record<CaselawTable, { bytes: number; sha256: string }>> = {},
): Promise<FileManifestEntry[]> {
  const tables = Object.keys(tablePaths) as CaselawTable[]
  return Promise.all(
    tables.map(async (table) => {
      const { bytes, sha256 } = knownHashes[table] ?? (await hashFile(tablePaths[table]))
      return { name: bulkFileName(table, snapshotDate), bytes, sha256 }
    }),
  )
}
