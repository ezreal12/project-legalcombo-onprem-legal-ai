// Operator entrypoint: build the hybrid (vector + BM25) corpus index from an
// already-ingested corpus, with atomic pointer swap. Thin argv shim over the
// tested library (buildCorpusIndex); runner is `tsx` (see the build:index npm
// script). Mirrors src/main/ingestion/cli/downloadCaselaw.ts.
//
//   npm run build:index -- --corpus=./corpus --index-out=./corpus-index \
//     --models-dir=./models [--limit=N]
//
// Caselaw documents are read from the corpus's documents.jsonl (produced by
// ingest:caselaw), streamed line-by-line. Statutes are (re)ingested live from
// TLC at build time; readStatuteDocuments() below streams each code's
// documents to the caller as soon as that code finishes (via runIngestion's
// onCodeDocuments callback and a BoundedQueue) rather than awaiting all 31
// codes and holding the full statute corpus in memory at once. The queue is
// capacity-bounded, so a producer (download+parse) that outpaces the
// consumer (chunking + CPU embedding) is blocked, not left to pile up
// unboundedly. Every document is chunked via chunkDocument and streamed into
// the embedder + LanceDB index.

import { createReadStream } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { createInterface } from 'node:readline'
import { detectCpuFeatures } from '../../../llm/hardwareProbe'
import { compactTimestamp, type PerCourtCounts } from '../../../ingestion/common/versioning'
import { fetchManifest } from '../../../ingestion/statutes/download'
import { runIngestion } from '../../../ingestion/statutes/pipeline'
import { chunkDocument } from '../../chunking/chunkDocument'
import { resolveBuildTarget } from '../../../../shared/llm/cpuFeatures'
import { resolveEmbeddingModelPath } from '../../../../shared/llm/modelCatalog'
import { NodeLlamaCppEmbeddingEngine } from '../../../../utility/llm/NodeLlamaCppEmbeddingEngine'
import { nodeLlamaCppBinding } from '../../../../utility/llm/nodeLlamaCppBinding'
import type { IngestedDocument, IngestedStatuteDocument } from '../../../../shared/ingestion/document'
import type { Chunk } from '../../../../shared/rag/chunk'
import { buildCorpusIndex } from '../corpusIndexBuilder'
import { readCurrentPointer } from '../atomicSwap'
import { nodeIndexFs } from '../nodeIndexFs'
import { nodeLanceBinding } from '../nodeLanceBinding'
import {
  DEFAULT_COUNT_CHECK_CONFIG,
  RECONCILIATION_DIR,
  ReconciliationAbortedError,
  createLiveRefetch,
  createReconcileGate,
  STATUTE_RECONCILE_SAMPLES,
  type LocalSection,
  type ReconcileGate,
  type ReconciliationReport,
} from '../../reconcile'
import { parseBuildIndexArgs } from './args'
import { BoundedQueue } from './boundedQueue'

/** Key a captured local section by its (code, sectionNumber) sample identity. */
function sampleKey(code: string, sectionNumber: string): string {
  return `${code}\t${sectionNumber}`
}

async function main(): Promise<void> {
  const opts = parseBuildIndexArgs(process.argv.slice(2))

  const caselawRunId = await readCaselawIngestRunId(opts.corpus)
  const ingestRunId = `idx-${compactTimestamp(new Date())}`
  console.log(`Building corpus index → ${opts.indexOut} (caselaw=${caselawRunId})`)

  const embedder = new NodeLlamaCppEmbeddingEngine(nodeLlamaCppBinding)
  await embedder.load({
    modelPath: resolveEmbeddingModelPath(opts.modelsDir),
    buildTarget: resolveBuildTarget(detectCpuFeatures()),
  })

  // Local side of the statute sample diff (TASK-011): capture the sampled
  // sections into a Map as documents stream through ingestion, so the gate can
  // diff them against the freshly re-fetched official copies without persisting
  // statutes to disk. Populated by readStatuteDocuments before the gate runs
  // (the gate is the builder's last step, after the chunk stream is drained).
  const sampledLocal = new Map<string, LocalSection>()
  const sampleKeys = new Set(STATUTE_RECONCILE_SAMPLES.map((s) => sampleKey(s.code, s.sectionNumber)))
  const captureStatute = (doc: IngestedStatuteDocument): void => {
    const key = sampleKey(doc.structure.code, doc.sectionNumber)
    if (sampleKeys.has(key)) sampledLocal.set(key, { catchline: doc.catchline, text: doc.fullText })
  }

  const reconcile = await buildReconcileGate(opts.indexOut, opts.corpus, caselawRunId, opts.limit, sampledLocal)

  try {
    const report = await buildCorpusIndex({
      indexRoot: opts.indexOut,
      ingestRunId,
      versionTag: caselawRunId,
      chunks: streamChunks(opts.corpus, caselawRunId, captureStatute, opts.limit),
      embedder,
      binding: nodeLanceBinding,
      fs: nodeIndexFs,
      clock: () => performance.now(),
      memoryReader: () => process.memoryUsage(),
      reconcile,
    })
    console.log(`Index built: ${report.rowCount} rows, peak RSS ${(report.peakRssBytes / 1024 ** 2).toFixed(0)} MiB`)
    console.log(`Report:`, JSON.stringify(report, null, 2))
  } catch (err) {
    // A reconciliation failure is not a crash: the previous corpus is left live
    // (buildCorpusIndex never flipped the pointer) and the operator is notified
    // via a structured line + a non-zero exit code, matching the pipeline's
    // existing [TASK-010]/console surface. Other errors still propagate.
    if (err instanceof ReconciliationAbortedError) {
      reportReconciliationFailure(err.report, opts.indexOut)
      process.exitCode = 1
    } else {
      throw err
    }
  } finally {
    await embedder.unload()
  }
}

// Builds the integrity-reconciliation gate for a full build. Returns undefined
// for a bounded --limit run: a limit truncates the statute stream, so the
// local-sample capture would be incomplete and produce spurious missing-local
// failures — reconciliation is a full-build quality gate, not a smoke-slice one.
async function buildReconcileGate(
  indexOut: string,
  corpus: string,
  caselawRunId: string,
  limit: number | undefined,
  sampledLocal: Map<string, LocalSection>,
): Promise<ReconcileGate | undefined> {
  if (limit !== undefined) return undefined

  const currentCaselawCounts = await readCaselawPerCourtCounts(corpus, caselawRunId)
  const previousCaselawCounts = await readPreviousCaselawCounts(indexOut)
  const manifestEntries = await fetchManifest((url) => fetch(url))

  return createReconcileGate({
    fs: nodeIndexFs,
    indexRoot: indexOut,
    currentCaselawCounts,
    previousCaselawCounts,
    countConfig: DEFAULT_COUNT_CHECK_CONFIG,
    samples: STATUTE_RECONCILE_SAMPLES,
    // sampledLocal is populated live by readStatuteDocuments as the build
    // streams; the gate reads it at flip time, by which point every statute
    // document has passed through.
    localLookup: (s) => sampledLocal.get(sampleKey(s.code, s.sectionNumber)) ?? null,
    refetch: createLiveRefetch((url) => fetch(url), manifestEntries),
  })
}

function reportReconciliationFailure(report: ReconciliationReport, indexOut: string): void {
  console.error('[TASK-011] RECONCILIATION FAILED — index NOT swapped; previous corpus retained (no service interruption).')
  for (const failure of [...report.caselaw.failures, ...report.statute.failures]) {
    console.error(`  - ${failure}`)
  }
  console.error(`  audit report: ${join(indexOut, RECONCILIATION_DIR, `${report.ingestRunId}.json`)}`)
}

/** Chunk every caselaw + statute document into a single flat chunk stream. */
async function* streamChunks(
  corpus: string,
  caselawRunId: string,
  captureStatute: (doc: IngestedStatuteDocument) => void,
  limit?: number,
): AsyncGenerator<Chunk> {
  let emitted = 0
  const withinLimit = () => limit === undefined || emitted < limit

  for await (const doc of readCaselawDocuments(corpus, caselawRunId)) {
    if (!withinLimit()) return
    for (const chunk of await chunkDocument(doc)) {
      if (!withinLimit()) return
      emitted++
      yield chunk
    }
  }

  for await (const doc of readStatuteDocuments(captureStatute)) {
    if (!withinLimit()) return
    for (const chunk of await chunkDocument(doc)) {
      if (!withinLimit()) return
      emitted++
      yield chunk
    }
  }
}

// Caps how many codes' worth of parsed-but-not-yet-chunked documents can be
// resident at once. runIngestion's onCodeDocuments callback (see
// pipeline.ts) awaits BoundedQueue#push, so once this many codes are queued,
// the download worker that produced the next one blocks until this
// generator drains — real backpressure, matched to DOWNLOAD_CONCURRENCY
// (the number of codes that can be mid-download/parse at once) so the queue
// isn't needlessly tighter than the producer's own concurrency.
const STATUTE_STREAM_QUEUE_CAPACITY = 4

/** Streams statute documents as each TLC code finishes downloading + parsing,
 *  via runIngestion's onCodeDocuments callback feeding a capacity-bounded
 *  queue, instead of awaiting the whole 31-code corpus and holding every
 *  statute document in memory at once (as `(await runIngestion(...)).documents`
 *  would). Peak memory is bounded by the queue's capacity plus whichever
 *  codes are still mid-download/parse (at most DOWNLOAD_CONCURRENCY), not the
 *  full 31-code corpus — a producer that outpaces this generator's consumer
 *  is blocked by the queue rather than piling up unboundedly. */
async function* readStatuteDocuments(
  captureStatute: (doc: IngestedStatuteDocument) => void,
): AsyncGenerator<IngestedDocument> {
  const queue = new BoundedQueue<IngestedStatuteDocument[]>(STATUTE_STREAM_QUEUE_CAPACITY)

  const ingestion = runIngestion((url) => fetch(url), {
    onCodeDocuments: (documents) => {
      if (documents.length === 0) return undefined
      return queue.push(documents)
    },
  })
    .then(() => queue.close())
    .catch((err) => queue.close(err))

  for await (const documents of queue) {
    // Snapshot the reconcile-sampled sections as they flow past, before they
    // are chunked/embedded, so the gate's local side reflects exactly what was
    // ingested into this build.
    for (const doc of documents) captureStatute(doc)
    yield* documents
  }
  await ingestion
}

/** Read the current build's caselaw per-court counts from its manifest. */
async function readCaselawPerCourtCounts(corpus: string, caselawRunId: string): Promise<PerCourtCounts> {
  const manifestPath = join(corpus, 'caselaw', caselawRunId, 'manifest.json')
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8')) as { perCourtCounts: PerCourtCounts }
  return manifest.perCourtCounts
}

// Read the previous good build's caselaw counts from its persisted
// reconciliation report (the count-check baseline is self-carried there, so
// this does not depend on retained caselaw manifests). Returns null on a
// first-ever build, or if the previous report is absent — the count check then
// self-skips rather than failing.
async function readPreviousCaselawCounts(indexOut: string): Promise<PerCourtCounts | null> {
  const previous = await readCurrentPointer(indexOut, nodeIndexFs)
  if (!previous) return null
  try {
    const reportRaw = await nodeIndexFs.readFile(join(indexOut, RECONCILIATION_DIR, `${previous.ingestRunId}.json`))
    return (JSON.parse(reportRaw) as ReconciliationReport).caselawCounts
  } catch {
    return null
  }
}

/** Resolve the live caselaw build id from the corpus's caselaw/current.json. */
async function readCaselawIngestRunId(corpus: string): Promise<string> {
  const pointer = JSON.parse(await readFile(join(corpus, 'caselaw', 'current.json'), 'utf8')) as {
    ingestRunId: string
  }
  return pointer.ingestRunId
}

async function* readCaselawDocuments(corpus: string, caselawRunId: string): AsyncGenerator<IngestedDocument> {
  const documentsPath = join(corpus, 'caselaw', caselawRunId, 'documents.jsonl')
  const rl = createInterface({ input: createReadStream(documentsPath, 'utf8'), crlfDelay: Infinity })
  for await (const line of rl) {
    if (line.trim().length === 0) continue
    yield JSON.parse(line) as IngestedDocument
  }
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
