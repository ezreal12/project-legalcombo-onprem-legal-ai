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
import { compactTimestamp } from '../../../ingestion/common/versioning'
import { runIngestion } from '../../../ingestion/statutes/pipeline'
import { chunkDocument } from '../../chunking/chunkDocument'
import { resolveBuildTarget } from '../../../../shared/llm/cpuFeatures'
import { resolveEmbeddingModelPath } from '../../../../shared/llm/modelCatalog'
import { NodeLlamaCppEmbeddingEngine } from '../../../../utility/llm/NodeLlamaCppEmbeddingEngine'
import { nodeLlamaCppBinding } from '../../../../utility/llm/nodeLlamaCppBinding'
import type { IngestedDocument, IngestedStatuteDocument } from '../../../../shared/ingestion/document'
import type { Chunk } from '../../../../shared/rag/chunk'
import { buildCorpusIndex } from '../corpusIndexBuilder'
import { nodeIndexFs } from '../nodeIndexFs'
import { nodeLanceBinding } from '../nodeLanceBinding'
import { parseBuildIndexArgs } from './args'
import { BoundedQueue } from './boundedQueue'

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

  try {
    const report = await buildCorpusIndex({
      indexRoot: opts.indexOut,
      ingestRunId,
      versionTag: caselawRunId,
      chunks: streamChunks(opts.corpus, caselawRunId, opts.limit),
      embedder,
      binding: nodeLanceBinding,
      fs: nodeIndexFs,
      clock: () => performance.now(),
      memoryReader: () => process.memoryUsage(),
    })
    console.log(`Index built: ${report.rowCount} rows, peak RSS ${(report.peakRssBytes / 1024 ** 2).toFixed(0)} MiB`)
    console.log(`Report:`, JSON.stringify(report, null, 2))
  } finally {
    await embedder.unload()
  }
}

/** Chunk every caselaw + statute document into a single flat chunk stream. */
async function* streamChunks(corpus: string, caselawRunId: string, limit?: number): AsyncGenerator<Chunk> {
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

  for await (const doc of readStatuteDocuments()) {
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
async function* readStatuteDocuments(): AsyncGenerator<IngestedDocument> {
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
    yield* documents
  }
  await ingestion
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
