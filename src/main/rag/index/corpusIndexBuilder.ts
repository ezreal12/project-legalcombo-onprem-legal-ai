// Orchestrates a full corpus index build: stream chunks → batch-embed →
// bulk-insert → build ANN + FTS indexes → atomic pointer flip. Every external
// dependency (embedder, LanceDB binding, fs, clocks, memory reader) is injected
// so the whole flow is unit-testable offline with fakes; the CLI wires the real
// NodeLlamaCppEmbeddingEngine + nodeLanceBinding.
//
// Rebuild-and-swap by design (DR-003): the new build is populated and fully
// indexed in a staging dir BEFORE the current.json pointer is flipped, so a
// reader never observes unindexed live rows and the previous build survives for
// rollback. There is no incremental-append path in v1 — if one is ever added,
// createVectorIndex/optimize MUST be re-run at that point (see README).

import { EMBEDDING_MODEL } from '../../../shared/llm/modelCatalog'
import { MAX_EMBED_TEXTS, MAX_EMBED_TEXT_LENGTH } from '../../../shared/llm/types'
import type { EmbeddingEngine } from '../../../shared/llm/types'
import type { Chunk } from '../../../shared/rag/chunk'
import {
  buildDir,
  pruneStaleBuilds,
  readCurrentPointer,
  writeCurrentPointer,
  type CurrentPointer,
  type IndexFs,
} from './atomicSwap'
import { PeakRssSampler, type BuildReport, type Clock, type MemoryReader } from './buildReport'
import { ReconciliationAbortedError, type ReconcileGate } from '../reconcile'
import { computeIvfPqParams } from './indexParams'
import type { LanceBinding, LanceTable } from './lanceBinding'
import { FTS_COLUMN, VECTOR_COLUMN, buildLanceSchema, toIndexRecord } from './lanceSchema'

/** LanceDB table name inside every build dir. */
export const CORPUS_TABLE = 'corpus'
/** Report file written alongside the build dir. */
export const BUILD_REPORT_FILE = 'build-report.json'

export interface BuildCorpusIndexOptions {
  /** Index root; builds/{ingestRunId}/ + current.json live under here. */
  indexRoot: string
  ingestRunId: string
  versionTag: string
  /** Stream of chunks (both levels) to embed and index. */
  chunks: AsyncIterable<Chunk>
  embedder: EmbeddingEngine
  binding: LanceBinding
  fs: IndexFs
  /** Monotonic ms clock for phase timings. */
  clock: Clock
  memoryReader: MemoryReader
  /** Wall clock for builtAt; defaults to real time. */
  wallClock?: () => Date
  /** Embedding dimension; defaults to the Qwen3 embedding model's. */
  dim?: number
  /**
   * Optional integrity-reconciliation gate (TASK-011). When supplied it runs
   * after the staging build is fully indexed but BEFORE the pointer flip: on a
   * 'pass' verdict the flip proceeds as normal, on 'fail' the rejected staging
   * build is pruned and a ReconciliationAbortedError is thrown, leaving the
   * previous live corpus untouched (zero service interruption). Absent = the
   * unchanged TASK-010 behavior.
   */
  reconcile?: ReconcileGate
}

export async function buildCorpusIndex(options: BuildCorpusIndexOptions): Promise<BuildReport> {
  const {
    indexRoot,
    ingestRunId,
    versionTag,
    chunks,
    embedder,
    binding,
    fs,
    clock,
    memoryReader,
    wallClock = () => new Date(),
    dim = EMBEDDING_MODEL.dimensions,
    reconcile,
  } = options

  const sampler = new PeakRssSampler(memoryReader)
  const totalStart = clock()
  let embedDurationMs = 0
  let rowCount = 0

  // Record the outgoing pointer BEFORE we flip, so we can keep it for rollback.
  const previous = await readCurrentPointer(indexRoot, fs)

  const stagingPath = buildDir(indexRoot, ingestRunId)
  const connection = await binding.connect(stagingPath)
  const table = await connection.createTable(CORPUS_TABLE, buildLanceSchema(dim))

  // Embed + insert in batches bounded by MAX_EMBED_TEXTS.
  let batch: Chunk[] = []
  for await (const chunk of chunks) {
    batch.push(chunk)
    if (batch.length >= MAX_EMBED_TEXTS) {
      embedDurationMs += await embedAndInsert(batch, embedder, table, clock)
      rowCount += batch.length
      sampler.sample()
      batch = []
    }
  }
  if (batch.length > 0) {
    embedDurationMs += await embedAndInsert(batch, embedder, table, clock)
    rowCount += batch.length
    sampler.sample()
  }

  // Compact the fragments accumulated by the batch-insert loop (one fragment
  // per add() call) into fewer, larger files BEFORE index construction, so
  // IVF-PQ training and FTS building scan a compacted dataset rather than
  // hundreds/thousands of small fragments at full-corpus scale.
  await table.compact()

  // Index construction — a NAMED phase that always precedes the pointer flip.
  const indexStart = clock()
  const ivfPqParams = computeIvfPqParams(rowCount, dim)
  if (ivfPqParams) await table.createVectorIndex(VECTOR_COLUMN, ivfPqParams)
  // Sample right after ANN training, BEFORE FTS starts: IVF-PQ k-means/PQ
  // codebook training is the memory-heaviest phase, so it must be captured on
  // its own rather than folded into a single sample taken after both index
  // builds complete (which could under-report if RSS is released in between).
  sampler.sample()
  await table.createFtsIndex(FTS_COLUMN)
  const indexDurationMs = clock() - indexStart
  sampler.sample()

  const builtAt = wallClock().toISOString()
  const report: BuildReport = {
    ingestRunId,
    versionTag,
    builtAt,
    rowCount,
    dim,
    ivfPqParams,
    embedDurationMs,
    indexDurationMs,
    totalDurationMs: clock() - totalStart,
    peakRssBytes: sampler.peak,
  }

  await fs.writeFile(`${stagingPath}/${BUILD_REPORT_FILE}`, `${JSON.stringify(report, null, 2)}\n`)
  // OQ-style structured record for the offline/integration operator.
  console.log(
    `[TASK-010] ingestRunId=${ingestRunId} rows=${rowCount} dim=${dim} ` +
      `ann=${ivfPqParams ? `p${ivfPqParams.numPartitions}/s${ivfPqParams.numSubVectors}` : 'brute-force'} ` +
      `embedMs=${embedDurationMs} indexMs=${indexDurationMs} totalMs=${report.totalDurationMs} ` +
      `peakRssBytes=${report.peakRssBytes}`,
  )

  // Integrity-reconciliation gate (TASK-011): the last checkpoint before the
  // pointer flip. On failure, prune the rejected staging build and abort
  // WITHOUT flipping, so the previous live pointer/build is left entirely
  // intact — the "keep previous corpus on failure" invariant, reusing the
  // existing no-partial-swap guarantee verbatim.
  if (reconcile) {
    const reconciliation = await reconcile({ ingestRunId, versionTag, previous })
    if (reconciliation.verdict === 'fail') {
      await pruneStaleBuilds(indexRoot, previous ? [previous.ingestRunId] : [], fs)
      throw new ReconciliationAbortedError(reconciliation)
    }
  }

  // Flip the live pointer — only now, after a fully-built + indexed table.
  const pointer: CurrentPointer = { ingestRunId, versionTag, path: stagingPath, builtAt, report }
  await writeCurrentPointer(indexRoot, pointer, fs)

  // Retain current + previous for rollback; prune older builds.
  const keep = previous ? [ingestRunId, previous.ingestRunId] : [ingestRunId]
  await pruneStaleBuilds(indexRoot, keep, fs)

  return report
}

/** Embed one batch's contextualText (truncated to the model's max input) and
 *  insert the resulting rows. Returns ms spent in the embedder. */
async function embedAndInsert(
  batch: Chunk[],
  embedder: EmbeddingEngine,
  table: LanceTable,
  clock: Clock,
): Promise<number> {
  const texts = batch.map((c) => c.contextualText.slice(0, MAX_EMBED_TEXT_LENGTH))
  const embedStart = clock()
  const { vectors } = await embedder.embed({ texts })
  const embedMs = clock() - embedStart
  const records = batch.map((chunk, i) => toIndexRecord(chunk, vectors[i]))
  await table.add(records)
  return embedMs
}
