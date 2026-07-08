import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { EmbedRequest, EmbedResult, EmbeddingEngine } from '../../../../src/shared/llm/types'
import type { Chunk } from '../../../../src/shared/rag/chunk'
import { buildCorpusIndex } from '../../../../src/main/rag/index/corpusIndexBuilder'
import { CURRENT_POINTER_FILE, type IndexFs } from '../../../../src/main/rag/index/atomicSwap'
import type { HybridQuery, LanceBinding, LanceConnection, LanceRow, LanceTable } from '../../../../src/main/rag/index/lanceBinding'
import { ReconciliationAbortedError, type ReconcileGate, type ReconcileGateContext } from '../../../../src/main/rag/reconcile'
import type { ReconciliationReport } from '../../../../src/main/rag/reconcile'

const DIM = 4

function chunk(id: string): Chunk {
  return {
    id,
    documentId: 'doc-1',
    parentId: null,
    level: 'child',
    corpusType: 'statute',
    text: `text ${id}`,
    span: { start: 0, end: 5 },
    contextSummary: `sum ${id}`,
    contextualText: `context for ${id}`,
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
}

function harness(): Harness {
  const events: string[] = []
  const table: LanceTable = {
    async add() {},
    async countRows() {
      return 0
    },
    async compact() {},
    async createVectorIndex() {},
    async createFtsIndex() {},
    async hybridSearch(_q: HybridQuery): Promise<LanceRow[]> {
      return []
    },
    async getByIds(_ids: string[]): Promise<LanceRow[]> {
      return []
    },
  }
  const connection: LanceConnection = {
    async createTable() {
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
    async readdir(path) {
      const prefix = `${path}/`
      const names = new Set<string>()
      for (const key of files.keys()) {
        if (key.startsWith(prefix)) names.add(key.slice(prefix.length).split('/')[0])
      }
      return [...names]
    },
    async rm(path) {
      const prefix = `${path}/`
      for (const key of [...files.keys()]) {
        if (key === path || key.startsWith(prefix)) files.delete(key)
      }
    },
  }
  const embedder: EmbeddingEngine = {
    async load() {},
    async embed(request: EmbedRequest): Promise<EmbedResult> {
      return { vectors: request.texts.map(() => Array(DIM).fill(0.1)), dimensions: DIM }
    },
    async unload() {},
  }
  return { binding: { async connect() {
    return connection
  } } as LanceBinding, fs, embedder, events }
}

function runBuild(h: Harness, ingestRunId: string, reconcile?: ReconcileGate) {
  let t = 0
  let rss = 0
  return buildCorpusIndex({
    indexRoot: '/idx',
    ingestRunId,
    versionTag: 'v1',
    dim: DIM,
    chunks: stream([chunk('a')]),
    embedder: h.embedder,
    binding: h.binding,
    fs: h.fs,
    clock: () => ++t,
    memoryReader: () => ({ rss: (rss += 1000) }),
    wallClock: () => new Date('2026-07-08T00:00:00.000Z'),
    reconcile,
  })
}

function report(ingestRunId: string, verdict: 'pass' | 'fail'): ReconciliationReport {
  return {
    ingestRunId,
    versionTag: 'v1',
    checkedAt: '2026-07-08T00:00:00.000Z',
    verdict,
    caselaw: { verdict, deltas: [], failures: verdict === 'fail' ? ['count boom'] : [], skipped: false },
    statute: { verdict: 'pass', diffs: [], failures: [] },
    caselawCounts: {},
  }
}

describe('buildCorpusIndex reconciliation gate', () => {
  it('flips the pointer and returns the report when the gate passes, invoking it with the previous pointer', async () => {
    const h = harness()
    const seen: ReconcileGateContext[] = []
    const gate: ReconcileGate = async (ctx) => {
      seen.push(ctx)
      return report(ctx.ingestRunId, 'pass')
    }

    const built = await runBuild(h, 'run-0', gate)

    expect(built.ingestRunId).toBe('run-0')
    expect(h.events).toContain('pointer-write')
    expect(seen).toHaveLength(1)
    expect(seen[0].previous).toBeNull()
  })

  it('receives the previous live pointer on a subsequent build', async () => {
    const h = harness()
    await runBuild(h, 'run-0') // establish a live pointer first
    const seen: ReconcileGateContext[] = []
    const gate: ReconcileGate = async (ctx) => {
      seen.push(ctx)
      return report(ctx.ingestRunId, 'pass')
    }

    await runBuild(h, 'run-1', gate)

    expect(seen[0].previous?.ingestRunId).toBe('run-0')
  })

  it('aborts the swap on a failing gate: no pointer flip, previous corpus intact, rejected build pruned', async () => {
    const h = harness()
    await runBuild(h, 'run-0') // previous good build
    const eventsBefore = h.events.length
    const gate: ReconcileGate = async (ctx) => report(ctx.ingestRunId, 'fail')

    await expect(runBuild(h, 'run-1', gate)).rejects.toBeInstanceOf(ReconciliationAbortedError)

    // No new pointer-write event after the previous good build.
    expect(h.events.slice(eventsBefore)).not.toContain('pointer-write')
    // Previous corpus stays live.
    const pointer = JSON.parse(await h.fs.readFile(join('/idx', CURRENT_POINTER_FILE)))
    expect(pointer.ingestRunId).toBe('run-0')
    // Rejected staging build pruned; previous retained.
    const remaining = await h.fs.readdir(join('/idx', 'builds'))
    expect(remaining).toContain('run-0')
    expect(remaining).not.toContain('run-1')
  })

  it('carries the failing report on the thrown ReconciliationAbortedError', async () => {
    const h = harness()
    const gate: ReconcileGate = async (ctx) => report(ctx.ingestRunId, 'fail')

    await runBuild(h, 'run-0').catch(() => {}) // no-op, first has no gate
    await expect(runBuild(h, 'run-1', gate)).rejects.toMatchObject({
      report: { verdict: 'fail', ingestRunId: 'run-1' },
    })
  })
})
