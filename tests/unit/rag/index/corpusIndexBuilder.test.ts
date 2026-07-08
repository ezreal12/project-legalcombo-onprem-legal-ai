import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MAX_EMBED_TEXTS, MAX_EMBED_TEXT_LENGTH } from '../../../../src/shared/llm/types'
import type { EmbedRequest, EmbedResult, EmbeddingEngine } from '../../../../src/shared/llm/types'
import type { Chunk } from '../../../../src/shared/rag/chunk'
import { buildCorpusIndex } from '../../../../src/main/rag/index/corpusIndexBuilder'
import { CURRENT_POINTER_FILE, buildDir, type IndexFs } from '../../../../src/main/rag/index/atomicSwap'
import type { HybridQuery, LanceBinding, LanceConnection, LanceRow, LanceTable } from '../../../../src/main/rag/index/lanceBinding'
import type { IvfPqParams } from '../../../../src/main/rag/index/indexParams'
import type { IndexRecord } from '../../../../src/main/rag/index/lanceSchema'
import type { Schema } from 'apache-arrow'

const DIM = 4

function chunk(id: string, contextualText = `context for ${id}`): Chunk {
  return {
    id,
    documentId: 'doc-1',
    parentId: null,
    level: 'child',
    corpusType: 'statute',
    text: `text ${id}`,
    span: { start: 0, end: 5 },
    contextSummary: `sum ${id}`,
    contextualText,
    metadata: {
      corpusType: 'statute',
      jurisdiction: 'us-tx',
      documentId: 'doc-1',
      documentTitle: 'Doc',
      versionTag: 'tlc-2025-07-01',
      effectiveDate: null,
      citations: [],
      anchorLabel: `anchor ${id}`,
    },
  }
}

async function* stream(chunks: Chunk[]): AsyncGenerator<Chunk> {
  for (const c of chunks) yield c
}

interface Harness {
  binding: LanceBinding
  fs: IndexFs
  embedder: EmbeddingEngine
  events: string[]
  added: IndexRecord[]
  embedBatchSizes: number[]
  embeddedTexts: string[]
  vectorIndexCalls: Array<{ column: string; params: IvfPqParams }>
  ftsIndexCalls: string[]
  createdSchema?: Schema
}

function harness(): Harness {
  const events: string[] = []
  const added: IndexRecord[] = []
  const embedBatchSizes: number[] = []
  const embeddedTexts: string[] = []
  const vectorIndexCalls: Array<{ column: string; params: IvfPqParams }> = []
  const ftsIndexCalls: string[] = []
  const h = {} as Harness

  const table: LanceTable = {
    async add(records) {
      events.push('add')
      added.push(...records)
    },
    async countRows() {
      return added.length
    },
    async createVectorIndex(column, params) {
      events.push('createVectorIndex')
      vectorIndexCalls.push({ column, params })
    },
    async createFtsIndex(column) {
      events.push('createFtsIndex')
      ftsIndexCalls.push(column)
    },
    async hybridSearch(_query: HybridQuery): Promise<LanceRow[]> {
      return []
    },
  }

  const connection: LanceConnection = {
    async createTable(_name, schema) {
      h.createdSchema = schema
      return table
    },
    async openTable() {
      return table
    },
    async tableNames() {
      return []
    },
  }

  const files = new Map<string, string>()
  const fs: IndexFs = {
    async readFile(path) {
      const data = files.get(path)
      if (data === undefined) {
        const err = new Error('ENOENT') as NodeJS.ErrnoException
        err.code = 'ENOENT'
        throw err
      }
      return data
    },
    async writeFile(path, data) {
      files.set(path, data)
    },
    async rename(from, to) {
      const data = files.get(from)
      if (data !== undefined) {
        files.delete(from)
        files.set(to, data)
      }
      if (to.endsWith(CURRENT_POINTER_FILE)) events.push('pointer-write')
    },
    async mkdir() {},
    async readdir() {
      return []
    },
    async rm() {},
  }

  const embedder: EmbeddingEngine = {
    async load() {},
    async embed(request: EmbedRequest): Promise<EmbedResult> {
      embedBatchSizes.push(request.texts.length)
      embeddedTexts.push(...request.texts)
      return { vectors: request.texts.map(() => Array(DIM).fill(0.1)), dimensions: DIM }
    },
    async unload() {},
  }

  Object.assign(h, {
    binding: { async connect() {
      return connection
    } } as LanceBinding,
    fs,
    embedder,
    events,
    added,
    embedBatchSizes,
    embeddedTexts,
    vectorIndexCalls,
    ftsIndexCalls,
  })
  return h
}

function runBuild(h: Harness, chunks: Chunk[]) {
  let t = 0
  let rss = 0
  return buildCorpusIndex({
    indexRoot: '/idx',
    ingestRunId: 'run-1',
    versionTag: 'v1',
    dim: DIM,
    chunks: stream(chunks),
    embedder: h.embedder,
    binding: h.binding,
    fs: h.fs,
    clock: () => ++t,
    memoryReader: () => ({ rss: (rss += 1000) }),
    wallClock: () => new Date('2026-07-08T00:00:00.000Z'),
  })
}

describe('buildCorpusIndex', () => {
  it('embeds in batches no larger than MAX_EMBED_TEXTS and embeds every chunk exactly once', async () => {
    const h = harness()
    const chunks = Array.from({ length: MAX_EMBED_TEXTS * 2 + 3 }, (_, i) => chunk(`c${i}`))
    await runBuild(h, chunks)

    expect(h.embedBatchSizes.every((n) => n <= MAX_EMBED_TEXTS)).toBe(true)
    expect(h.embeddedTexts).toHaveLength(chunks.length)
  })

  it('inserts every chunk as a row', async () => {
    const h = harness()
    const chunks = [chunk('a'), chunk('b'), chunk('c')]
    const report = await runBuild(h, chunks)

    expect(report.rowCount).toBe(3)
    expect(h.added.map((r) => r.id).sort()).toEqual(['a', 'b', 'c'])
  })

  it('builds the table with a schema whose vector column matches the embedding dimension', async () => {
    const h = harness()
    await runBuild(h, [chunk('a')])
    const vectorField = h.createdSchema?.fields.find((f) => f.name === 'vector')
    expect((vectorField?.type as { listSize: number }).listSize).toBe(DIM)
  })

  it('builds IVF-PQ with computed params AND the FTS index when the corpus is large enough', async () => {
    const h = harness()
    const chunks = Array.from({ length: 256 }, (_, i) => chunk(`c${i}`))
    const report = await runBuild(h, chunks)

    expect(h.vectorIndexCalls).toHaveLength(1)
    expect(h.vectorIndexCalls[0].column).toBe('vector')
    expect(report.ivfPqParams).not.toBeNull()
    expect(h.vectorIndexCalls[0].params).toEqual(report.ivfPqParams)
    expect(h.ftsIndexCalls).toEqual(['contextualText'])
  })

  it('skips the ANN index below MIN_ANN_ROWS but still builds FTS (exact brute-force vector search)', async () => {
    const h = harness()
    const report = await runBuild(h, [chunk('a'), chunk('b')])

    expect(h.vectorIndexCalls).toHaveLength(0)
    expect(report.ivfPqParams).toBeNull()
    expect(h.ftsIndexCalls).toEqual(['contextualText'])
  })

  it('flips the live pointer only after the table is fully populated and indexed', async () => {
    const h = harness()
    await runBuild(h, [chunk('a'), chunk('b')])

    const pointerAt = h.events.indexOf('pointer-write')
    expect(pointerAt).toBeGreaterThan(-1)
    expect(pointerAt).toBeGreaterThan(h.events.lastIndexOf('add'))
    expect(pointerAt).toBeGreaterThan(h.events.indexOf('createFtsIndex'))
  })

  it('truncates over-long embedding input but stores the full contextualText', async () => {
    const h = harness()
    const long = 'x'.repeat(MAX_EMBED_TEXT_LENGTH + 500)
    await runBuild(h, [chunk('a', long)])

    expect(h.embeddedTexts[0]).toHaveLength(MAX_EMBED_TEXT_LENGTH)
    expect(h.added[0].contextualText).toBe(long)
  })

  it('returns a BuildReport with positive timings, the sampled peak RSS, and identity fields', async () => {
    const h = harness()
    const report = await runBuild(h, [chunk('a'), chunk('b'), chunk('c')])

    expect(report.ingestRunId).toBe('run-1')
    expect(report.versionTag).toBe('v1')
    expect(report.dim).toBe(DIM)
    expect(report.builtAt).toBe('2026-07-08T00:00:00.000Z')
    expect(report.totalDurationMs).toBeGreaterThan(0)
    expect(report.embedDurationMs).toBeGreaterThanOrEqual(0)
    expect(report.indexDurationMs).toBeGreaterThanOrEqual(0)
    expect(report.peakRssBytes).toBeGreaterThan(0)
  })

  it('writes the pointer to the index root pointing at the run build dir', async () => {
    const h = harness()
    await runBuild(h, [chunk('a')])
    const pointerRaw = await h.fs.readFile(join('/idx', CURRENT_POINTER_FILE))
    const pointer = JSON.parse(pointerRaw)
    expect(pointer.ingestRunId).toBe('run-1')
    expect(pointer.path).toBe(buildDir('/idx', 'run-1'))
  })
})
