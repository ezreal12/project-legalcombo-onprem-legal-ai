// Production composition of the two heavy pipeline steps the corpus install orchestrator
// drives, wiring together the already-tested M2 library functions (TASK-007..011) with
// progress instrumentation. This is the in-app counterpart of the two operator CLIs
// (downloadCaselaw.ts + buildIndex.ts): it downloads the caselaw bulk files with byte
// progress, ingests them, then streams every caselaw/statute chunk through the embedder
// into a staged LanceDB index, runs the TASK-011 reconcile gate, and atomically flips the
// pointer. Not unit-tested (loads native node-llama-cpp + LanceDB and does multi-GB I/O) —
// the orchestrator/IPC/hook/component around it are unit-tested with fakes; this seam is
// exercised only in the live-integration lane. Must run inside the corpus utilityProcess,
// never on the main thread (embedding is synchronous CPU work).

import { createReadStream } from 'node:fs'
import { mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { createInterface } from 'node:readline'
import { detectCpuFeatures } from '../llm/hardwareProbe'
import { compactTimestamp } from '../ingestion/common/versioning'
import { caselawBulkManifest, type CaselawTable } from '../ingestion/caselaw/bulkFiles'
import { downloadFile, type DownloadResult } from '../ingestion/caselaw/download'
import { ingestCaselaw } from '../ingestion/caselaw/courtlistener'
import { fetchManifest } from '../ingestion/statutes/download'
import { runIngestion } from '../ingestion/statutes/pipeline'
import type { CodeEntry } from '../ingestion/statutes/manifest'
import { chunkDocument } from '../rag/chunking/chunkDocument'
import { resolveBuildTarget } from '../../shared/llm/cpuFeatures'
import { resolveEmbeddingModelPath } from '../../shared/llm/modelCatalog'
import { NodeLlamaCppEmbeddingEngine } from '../../utility/llm/NodeLlamaCppEmbeddingEngine'
import { nodeLlamaCppBinding } from '../../utility/llm/nodeLlamaCppBinding'
import type { IngestedDocument, IngestedStatuteDocument } from '../../shared/ingestion/document'
import type { Chunk } from '../../shared/rag/chunk'
import { buildCorpusIndex } from '../rag/index/corpusIndexBuilder'
import { nodeIndexFs } from '../rag/index/nodeIndexFs'
import { nodeLanceBinding } from '../rag/index/nodeLanceBinding'
import { STATUTE_RECONCILE_SAMPLES, type LocalSection, type ReconcileGate } from '../rag/reconcile'
import { BoundedQueue } from '../rag/index/cli/boundedQueue'
import { buildReconcileGate, sampleKey } from '../rag/index/cli/reconcileGate'
import type { CorpusInstallConfig } from '../../shared/corpus/installConfig'
import type { CorpusInstallSteps, IndexReporter } from './corpusInstallOrchestrator'

/** Progress is aggregated across the 5 sequential bulk files into a normalized 0..SCALE unit. */
const DOWNLOAD_PROGRESS_SCALE = 100_000

/** Mirrors buildIndex.ts's private BoundedQueue capacity. */
const STATUTE_STREAM_QUEUE_CAPACITY = 4

/**
 * Build the real {@link CorpusInstallSteps} for a given run config. Kept as a factory so the
 * utilityProcess host can construct it with the resolved on-disk paths passed from main.
 */
export function createCorpusInstallSteps(config: CorpusInstallConfig): CorpusInstallSteps {
  return {
    downloadCaselaw: (onProgress) => downloadCaselawCorpus(config, onProgress),
    buildIndex: (reporter) => buildCorpusInstallIndex(config, reporter),
  }
}

/**
 * Download every caselaw bulk file (resumable, with byte progress) then ingest them into
 * the corpus's documents.jsonl. The 5 files are weighted equally and their per-file byte
 * fractions folded into a single monotonic 0..100% so the UI shows one smooth bar rather
 * than five restarts. downloadFile is resumable (Range from on-disk size), so a retry after
 * a network drop continues from where it left off — the resume acceptance criterion.
 */
async function downloadCaselawCorpus(
  config: CorpusInstallConfig,
  onProgress: (progress: { receivedBytes: number; totalBytes: number | null }) => void,
): Promise<void> {
  const downloadsDir = join(config.corpusDir, 'downloads')
  await mkdir(downloadsDir, { recursive: true })

  // caselawBulkManifest yields exactly the 5 CASELAW_TABLES, so the loop fills every key.
  const files = caselawBulkManifest(config.snapshotDate)
  const total = files.length
  const tablePaths = {} as Record<CaselawTable, string>
  const knownHashes: Partial<Record<CaselawTable, DownloadResult>> = {}

  for (let i = 0; i < files.length; i++) {
    const file = files[i]
    const dest = join(downloadsDir, file.name)
    // No `expectedSha256` is passed: CourtListener does not publish a trusted checksum
    // manifest for these quarterly bulk exports, so there is nothing known-good to verify
    // against yet. The resulting hash is still recorded (see hashTableFiles in
    // courtlistener.ts) for provenance, not as an integrity check.
    const result = await downloadFile(file.url, dest, {
      onProgress: ({ receivedBytes, totalBytes }) => {
        const fileFraction = totalBytes && totalBytes > 0 ? receivedBytes / totalBytes : 0
        const overall = (i + fileFraction) / total
        onProgress({
          receivedBytes: Math.round(overall * DOWNLOAD_PROGRESS_SCALE),
          totalBytes: DOWNLOAD_PROGRESS_SCALE,
        })
      },
    })
    tablePaths[file.table] = dest
    knownHashes[file.table] = result
  }
  onProgress({ receivedBytes: DOWNLOAD_PROGRESS_SCALE, totalBytes: DOWNLOAD_PROGRESS_SCALE })

  await ingestCaselaw({
    snapshotDate: config.snapshotDate,
    outDir: config.corpusDir,
    courtCodes: config.courtCodes,
    tablePaths,
    knownHashes,
    limit: config.limit,
  })
}

/**
 * Ingest statutes, chunk + embed every caselaw/statute document into a staged hybrid index,
 * run the reconcile gate, and atomically flip the corpus pointer — the app-embedded twin of
 * buildIndex.ts. Reports code-level progress via the reporter, and surfaces the reconcile
 * phase by wrapping the gate so the transition is observable. A ReconciliationAbortedError
 * propagates out (the orchestrator maps it to a retriable error; the previous corpus stays
 * live), matching the CLI's zero-service-interruption contract.
 */
async function buildCorpusInstallIndex(config: CorpusInstallConfig, reporter: IndexReporter): Promise<void> {
  const caselawRunId = await readCaselawIngestRunId(config.corpusDir)
  const ingestRunId = `idx-${compactTimestamp(new Date())}`

  const embedder = new NodeLlamaCppEmbeddingEngine(nodeLlamaCppBinding)
  await embedder.load({
    modelPath: resolveEmbeddingModelPath(config.modelsDir),
    buildTarget: resolveBuildTarget(detectCpuFeatures()),
  })

  const sampledLocal = new Map<string, LocalSection>()
  const sampleKeys = new Set(STATUTE_RECONCILE_SAMPLES.map((s) => sampleKey(s.code, s.sectionNumber)))
  const captureStatute = (doc: IngestedStatuteDocument): void => {
    const key = sampleKey(doc.structure.code, doc.sectionNumber)
    if (sampleKeys.has(key)) sampledLocal.set(key, { catchline: doc.catchline, text: doc.fullText })
  }

  try {
    const manifestEntries = await fetchManifest((url) => fetch(url))
    const counters = { codesDone: 0, codesTotal: manifestEntries.length, chunksEmbedded: 0 }

    const reconcile = await buildReconcileGate({
      indexOut: config.indexDir,
      corpus: config.corpusDir,
      caselawRunId,
      limit: config.limit,
      sampledLocal,
      manifestEntries,
      http: (url) => fetch(url),
      fs: nodeIndexFs,
    })

    await buildCorpusIndex({
      indexRoot: config.indexDir,
      ingestRunId,
      versionTag: caselawRunId,
      chunks: streamChunks(config, caselawRunId, captureStatute, manifestEntries, reporter, counters),
      embedder,
      binding: nodeLanceBinding,
      fs: nodeIndexFs,
      clock: () => performance.now(),
      memoryReader: () => process.memoryUsage(),
      reconcile: announceReconcile(reconcile, reporter),
    })
  } finally {
    await embedder.unload()
  }
}

interface ChunkCounters {
  codesDone: number
  codesTotal: number
  chunksEmbedded: number
}

/** Wrap the reconcile gate so its (single) invocation emits the reconcile phase first. */
function announceReconcile(gate: ReconcileGate | undefined, reporter: IndexReporter): ReconcileGate | undefined {
  if (!gate) return undefined
  let announced = false
  return (ctx) => {
    if (!announced) {
      announced = true
      reporter.reconcile()
    }
    return gate(ctx)
  }
}

/** Chunk every caselaw + statute document into one flat stream, reporting code progress. */
async function* streamChunks(
  config: CorpusInstallConfig,
  caselawRunId: string,
  captureStatute: (doc: IngestedStatuteDocument) => void,
  manifestEntries: CodeEntry[],
  reporter: IndexReporter,
  counters: ChunkCounters,
): AsyncGenerator<Chunk> {
  const { limit } = config
  let emitted = 0
  const withinLimit = (): boolean => limit === undefined || emitted < limit
  const emitChunk = (chunk: Chunk): Chunk => {
    emitted++
    counters.chunksEmbedded++
    return chunk
  }

  for await (const doc of readCaselawDocuments(config.corpusDir, caselawRunId)) {
    if (!withinLimit()) return
    for (const chunk of await chunkDocument(doc)) {
      if (!withinLimit()) return
      yield emitChunk(chunk)
    }
  }

  for await (const doc of readStatuteDocuments(captureStatute, manifestEntries, reporter, counters)) {
    if (!withinLimit()) return
    for (const chunk of await chunkDocument(doc)) {
      if (!withinLimit()) return
      yield emitChunk(chunk)
    }
  }
}

/** Streams statute documents per-code (bounded queue backpressure), reporting each finished code. */
async function* readStatuteDocuments(
  captureStatute: (doc: IngestedStatuteDocument) => void,
  manifestEntries: CodeEntry[],
  reporter: IndexReporter,
  counters: ChunkCounters,
): AsyncGenerator<IngestedDocument> {
  const queue = new BoundedQueue<IngestedStatuteDocument[]>(STATUTE_STREAM_QUEUE_CAPACITY)

  const ingestion = runIngestion((url) => fetch(url), {
    entries: manifestEntries,
    onCodeDocuments: (documents) => {
      if (documents.length === 0) return undefined
      return queue.push(documents)
    },
  })
    .then(() => queue.close())
    .catch((err) => queue.close(err))

  for await (const documents of queue) {
    for (const doc of documents) captureStatute(doc)
    counters.codesDone++
    reporter.index({
      codesDone: counters.codesDone,
      codesTotal: counters.codesTotal,
      chunksEmbedded: counters.chunksEmbedded,
    })
    yield* documents
  }
  await ingestion
}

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
