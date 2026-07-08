// Operator entrypoint: build the hybrid (vector + BM25) corpus index from an
// already-ingested corpus, with atomic pointer swap. Thin argv shim over the
// tested library (buildCorpusIndex); runner is `tsx` (see the build:index npm
// script). Mirrors src/main/ingestion/cli/downloadCaselaw.ts.
//
//   npm run build:index -- --corpus=./corpus --index-out=./corpus-index \
//     --models-dir=./models [--limit=N]
//
// Caselaw documents are read from the corpus's documents.jsonl (produced by
// ingest:caselaw). Statutes are (re)ingested live from TLC at build time (the
// statute pipeline returns documents in memory). Every document is chunked via
// chunkDocument and streamed into the embedder + LanceDB index.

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
import type { IngestedDocument } from '../../../../shared/ingestion/document'
import type { Chunk } from '../../../../shared/rag/chunk'
import { buildCorpusIndex } from '../corpusIndexBuilder'
import { nodeIndexFs } from '../nodeIndexFs'
import { nodeLanceBinding } from '../nodeLanceBinding'
import { parseBuildIndexArgs } from './args'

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

  const statutes = await runIngestion((url) => fetch(url))
  for (const doc of statutes.documents) {
    if (!withinLimit()) return
    for (const chunk of await chunkDocument(doc)) {
      if (!withinLimit()) return
      emitted++
      yield chunk
    }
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
