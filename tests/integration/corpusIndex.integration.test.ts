import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { describe, expect, it } from 'vitest'
import { detectCpuFeatures } from '../../src/main/llm/hardwareProbe'
import { resolveBuildTarget } from '../../src/shared/llm/cpuFeatures'
import { OVERHEAD_RESERVE_BYTES } from '../../src/shared/llm/modelCatalog'
import type { Chunk } from '../../src/shared/rag/chunk'
import { NodeLlamaCppEmbeddingEngine } from '../../src/utility/llm/NodeLlamaCppEmbeddingEngine'
import { nodeLlamaCppBinding } from '../../src/utility/llm/nodeLlamaCppBinding'
import { buildCorpusIndex } from '../../src/main/rag/index/corpusIndexBuilder'
import { CorpusRetriever } from '../../src/main/rag/index/corpusRetriever'
import { nodeIndexFs } from '../../src/main/rag/index/nodeIndexFs'
import { nodeLanceBinding } from '../../src/main/rag/index/nodeLanceBinding'

// REAL embedding-model integration. Requires the Qwen3-Embedding GGUF on disk;
// provide its path via EMBEDDING_MODEL_PATH. Skipped (never faked) when the
// model is unavailable — as in CI and this offline dev environment. When run, it
// embeds real chunks through the REAL binding, builds a real LanceDB hybrid
// index, asserts the citation-token AC end-to-end, and records the BuildReport
// (time + peak RSS) for the README / DR-002 RAM reconciliation.
const EMBEDDING_MODEL_PATH = process.env.EMBEDDING_MODEL_PATH

function statuteChunk(id: string, label: string, body: string): Chunk {
  return {
    id,
    documentId: id,
    parentId: null,
    level: 'parent',
    corpusType: 'statute',
    text: body,
    span: { start: 0, end: body.length },
    contextSummary: label,
    contextualText: `${label}\n\n${body}`,
    metadata: {
      corpusType: 'statute',
      jurisdiction: 'us-tx',
      documentId: id,
      documentTitle: label,
      versionTag: 'tlc-2025-07-01',
      effectiveDate: '1974-01-01',
      citations: [],
      anchorLabel: label,
      sectionNumber: label.replace(/^.*Sec\. /, ''),
    },
  }
}

async function* stream(chunks: Chunk[]): AsyncGenerator<Chunk> {
  for (const c of chunks) yield c
}

describe.skipIf(!EMBEDDING_MODEL_PATH)('corpus index (real embedding model)', () => {
  it('indexes statute + caselaw chunks and returns Penal Code 2.01 top for the citation-token query', async () => {
    const indexRoot = await mkdtemp(join(tmpdir(), 'corpus-index-int-'))
    const embedder = new NodeLlamaCppEmbeddingEngine(nodeLlamaCppBinding)
    await embedder.load({
      modelPath: EMBEDDING_MODEL_PATH as string,
      buildTarget: resolveBuildTarget(detectCpuFeatures()),
    })

    try {
      const chunks = [
        statuteChunk(
          'pe-2.01',
          'Tex. Penal Code Sec. 2.01',
          'A person commits an offense only if he voluntarily engages in conduct, including an act, an omission, or possession.',
        ),
        statuteChunk(
          'pe-2.02',
          'Tex. Penal Code Sec. 2.02',
          'An exception to an offense is so labeled by the phrase: "It is an exception to the application of ...".',
        ),
        statuteChunk(
          'pe-6.01',
          'Tex. Penal Code Sec. 6.01',
          'A person commits an offense only if he voluntarily engages in conduct, including an act, omission, or possession.',
        ),
        statuteChunk(
          'cpc-1.05',
          'Tex. Code Crim. Proc. Art. 1.05',
          'In all criminal prosecutions the accused shall have a speedy public trial by an impartial jury.',
        ),
      ]

      const report = await buildCorpusIndex({
        indexRoot,
        ingestRunId: 'itest-run',
        versionTag: 'tlc-itest',
        chunks: stream(chunks),
        embedder,
        binding: nodeLanceBinding,
        fs: nodeIndexFs,
        clock: () => performance.now(),
        memoryReader: () => process.memoryUsage(),
      })

      // Record the previously-unmeasured decision variable (DR-002): build-time
      // + peak RSS. The index build is a setup-time batch, not concurrent with
      // the chat LLM, so it must fit alongside the OS overhead reserve.
      console.log(
        `[TASK-010][OQ] rows=${report.rowCount} dim=${report.dim} ` +
          `embedMs=${report.embedDurationMs.toFixed(0)} indexMs=${report.indexDurationMs.toFixed(0)} ` +
          `totalMs=${report.totalDurationMs.toFixed(0)} peakRssMiB=${(report.peakRssBytes / 1024 ** 2).toFixed(0)} ` +
          `overheadReserveMiB=${(OVERHEAD_RESERVE_BYTES / 1024 ** 2).toFixed(0)}`,
      )

      expect(report.dim).toBe(1024)

      const retriever = new CorpusRetriever({ indexRoot, embedder, binding: nodeLanceBinding, fs: nodeIndexFs })
      const hits = await retriever.search('형법 2.01조', { limit: 4 })
      expect(hits[0].id).toBe('pe-2.01')
    } finally {
      await embedder.unload()
      await rm(indexRoot, { recursive: true, force: true })
    }
  }, 600_000)
})
