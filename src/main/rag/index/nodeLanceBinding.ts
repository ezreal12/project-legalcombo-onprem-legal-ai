// THE ONLY file that imports the real @lancedb/lancedb library. Like
// nodeLlamaCppBinding.ts, it uses a lazy dynamic import() so the native napi
// binary only ever enters the process here — never in the fast unit import
// graph (the builder is unit-tested against a fake binding; the retriever test
// opens a tiny real dataset through this file offline).
//
// @lancedb/lancedb ships prebuilt platform binaries (no electron-rebuild), but
// the .node file cannot load from inside the asar, so electron-builder unpacks
// it (see electron-builder.yml asarUnpack).

import type { Schema } from 'apache-arrow'
import type { Connection as NativeConnection, Table as NativeTable } from '@lancedb/lancedb'
import type { HybridQuery, LanceBinding, LanceConnection, LanceRow, LanceTable } from './lanceBinding'
import type { IndexRecord } from './lanceSchema'

type LanceModule = typeof import('@lancedb/lancedb')

let modulePromise: Promise<LanceModule> | undefined

function loadModule(): Promise<LanceModule> {
  if (!modulePromise) modulePromise = import('@lancedb/lancedb')
  return modulePromise
}

/** Qwen3 embeddings are compared by cosine distance throughout. */
const DISTANCE_TYPE = 'cosine'

function wrapTable(mod: LanceModule, table: NativeTable): LanceTable {
  return {
    async add(records: IndexRecord[]): Promise<void> {
      // IndexRecord is a fixed-shape interface; LanceDB's add() wants the open
      // Record<string, unknown>[] row shape. The columns match the schema.
      await table.add(records as unknown as Record<string, unknown>[])
    },
    countRows(): Promise<number> {
      return table.countRows()
    },
    async compact(): Promise<void> {
      // optimize() runs compaction (merging small fragments into larger ones)
      // plus stale-version cleanup; there is no narrower "compact-only" call
      // in the native API.
      await table.optimize()
    },
    async createVectorIndex(column, params): Promise<void> {
      await table.createIndex(column, {
        config: mod.Index.ivfPq({
          numPartitions: params.numPartitions,
          numSubVectors: params.numSubVectors,
          distanceType: DISTANCE_TYPE,
        }),
      })
    },
    async createFtsIndex(column): Promise<void> {
      await table.createIndex(column, { config: mod.Index.fts() })
    },
    async hybridSearch(query: HybridQuery): Promise<LanceRow[]> {
      const reranker = await mod.rerankers.RRFReranker.create()
      const rows = await table
        .query()
        .nearestTo(query.vector)
        .distanceType(DISTANCE_TYPE)
        .fullTextSearch(query.text)
        .rerank(reranker)
        .limit(query.limit)
        .toArray()
      return rows as LanceRow[]
    },
    async getByIds(ids: string[]): Promise<LanceRow[]> {
      if (ids.length === 0) return []
      // Datafusion SQL predicate; single quotes in an id are escaped by doubling
      // so an id can never break out of its string literal.
      const list = ids.map((id) => `'${id.replace(/'/g, "''")}'`).join(', ')
      const rows = await table.query().where(`id IN (${list})`).toArray()
      return rows as LanceRow[]
    },
  }
}

function wrapConnection(mod: LanceModule, db: NativeConnection): LanceConnection {
  return {
    async createTable(name: string, schema: Schema): Promise<LanceTable> {
      const table = await db.createEmptyTable(name, schema)
      return wrapTable(mod, table)
    },
    async openTable(name: string): Promise<LanceTable> {
      const table = await db.openTable(name)
      return wrapTable(mod, table)
    },
    tableNames(): Promise<string[]> {
      return db.tableNames()
    },
  }
}

export const nodeLanceBinding: LanceBinding = {
  async connect(uri: string): Promise<LanceConnection> {
    const mod = await loadModule()
    const db = await mod.connect(uri)
    return wrapConnection(mod, db)
  },
}
