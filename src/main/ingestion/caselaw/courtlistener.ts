// Orchestrator: wires table streams → 4-stage Texas filter → transform →
// NDJSON + manifest. Downloading is decoupled (callers/CLI supply resolved
// table paths) so this runs hermetically at fixture scale and unchanged at
// full scale. Output goes to {outDir}/caselaw/{ingestRunId}/ so a quarterly
// re-run never clobbers a prior good corpus.

import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, promises as fsp } from 'node:fs'
import { join } from 'node:path'
import { bulkFileName, type CaselawTable } from './bulkFiles'
import { filterTexasCaselaw } from './courtFilter'
import { openCsv } from './csvStream'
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

  const files = await hashTableFiles(params.tablePaths, params.snapshotDate)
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

async function hashTableFiles(
  tablePaths: Record<CaselawTable, string>,
  snapshotDate: string,
): Promise<FileManifestEntry[]> {
  const tables = Object.keys(tablePaths) as CaselawTable[]
  return Promise.all(
    tables.map(async (table) => {
      const { bytes, sha256 } = await hashFile(tablePaths[table])
      return { name: bulkFileName(table, snapshotDate), bytes, sha256 }
    }),
  )
}

function hashFile(path: string): Promise<{ bytes: number; sha256: string }> {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256')
    let bytes = 0
    const rs = createReadStream(path)
    rs.on('data', (chunk: Buffer) => {
      bytes += chunk.length
      hash.update(chunk)
    })
    rs.on('end', () => resolve({ bytes, sha256: hash.digest('hex') }))
    rs.on('error', reject)
  })
}

function once(emitter: NodeJS.EventEmitter, event: string): Promise<void> {
  return new Promise((resolve) => emitter.once(event, () => resolve()))
}
