import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { IndexFs } from '../../../../src/main/rag/index/atomicSwap'
import { CURRENT_POINTER_FILE } from '../../../../src/main/rag/index/atomicSwap'
import { RECONCILIATION_DIR } from '../../../../src/main/rag/reconcile'
import {
  buildReconcileGate,
  readCaselawPerCourtCounts,
  readPreviousCaselawCounts,
  sampleKey,
} from '../../../../src/main/rag/index/cli/reconcileGate'
import type { CodeEntry } from '../../../../src/main/ingestion/statutes/manifest'

/** In-memory IndexFs: files is a path->contents map. Mirrors the fakeFs used
 *  by atomicSwap.test.ts / reconcile.test.ts. */
function fakeFs(): IndexFs & { files: Map<string, string> } {
  const files = new Map<string, string>()
  return {
    files,
    async readFile(path) {
      const data = files.get(path)
      if (data === undefined) {
        const err = new Error(`ENOENT: ${path}`) as NodeJS.ErrnoException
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
      if (data === undefined) throw new Error(`rename source missing: ${from}`)
      files.delete(from)
      files.set(to, data)
    },
    async mkdir() {},
    async readdir() {
      return []
    },
    async rm() {},
  }
}

const MANIFEST_ENTRIES: CodeEntry[] = [{ code: 'PE', codeName: 'Penal Code', htmlZipPath: '/Zips/PE.htm.zip' }]

describe('sampleKey', () => {
  it('joins code and section number so they cannot collide with a plain string', () => {
    expect(sampleKey('PE', '2.01')).toBe('PE\t2.01')
  })
})

describe('readCaselawPerCourtCounts', () => {
  it('reads and parses perCourtCounts from the caselaw manifest', async () => {
    const fs = fakeFs()
    fs.files.set(
      join('corpus', 'caselaw', 'run-1', 'manifest.json'),
      JSON.stringify({ perCourtCounts: { tex: { clusters: 5, opinions: 5 } } }),
    )

    const counts = await readCaselawPerCourtCounts('corpus', 'run-1', fs)

    expect(counts).toEqual({ tex: { clusters: 5, opinions: 5 } })
  })
})

describe('readPreviousCaselawCounts', () => {
  it('returns null when there is no previous live pointer (first-ever build)', async () => {
    const fs = fakeFs()

    const result = await readPreviousCaselawCounts('index-out', fs)

    expect(result).toBeNull()
  })

  it('returns null when the previous pointer exists but its reconciliation report is absent (ENOENT)', async () => {
    const fs = fakeFs()
    fs.files.set(
      join('index-out', CURRENT_POINTER_FILE),
      JSON.stringify({ ingestRunId: 'idx-1', versionTag: 'v1', path: '/x', builtAt: 't', report: {} }),
    )
    // Deliberately no reconciliation/idx-1.json written.

    const result = await readPreviousCaselawCounts('index-out', fs)

    expect(result).toBeNull()
  })

  it('propagates a non-ENOENT error instead of silently treating a corrupted report as absent', async () => {
    const fs = fakeFs()
    fs.files.set(
      join('index-out', CURRENT_POINTER_FILE),
      JSON.stringify({ ingestRunId: 'idx-1', versionTag: 'v1', path: '/x', builtAt: 't', report: {} }),
    )
    fs.files.set(join('index-out', RECONCILIATION_DIR, 'idx-1.json'), '{ not valid json')

    await expect(readPreviousCaselawCounts('index-out', fs)).rejects.toThrow()
  })

  it('returns the caselawCounts carried on the previous report when it parses cleanly', async () => {
    const fs = fakeFs()
    fs.files.set(
      join('index-out', CURRENT_POINTER_FILE),
      JSON.stringify({ ingestRunId: 'idx-1', versionTag: 'v1', path: '/x', builtAt: 't', report: {} }),
    )
    fs.files.set(
      join('index-out', RECONCILIATION_DIR, 'idx-1.json'),
      JSON.stringify({ caselawCounts: { tex: { clusters: 3, opinions: 3 } } }),
    )

    const result = await readPreviousCaselawCounts('index-out', fs)

    expect(result).toEqual({ tex: { clusters: 3, opinions: 3 } })
  })
})

describe('buildReconcileGate', () => {
  it('returns undefined for a bounded --limit run without reading any files', async () => {
    const fs = fakeFs()

    const gate = await buildReconcileGate({
      indexOut: 'index-out',
      corpus: 'corpus',
      caselawRunId: 'run-1',
      limit: 500,
      sampledLocal: new Map(),
      manifestEntries: MANIFEST_ENTRIES,
      http: async () => {
        throw new Error('must not be called when --limit bypasses reconciliation')
      },
      fs,
    })

    expect(gate).toBeUndefined()
    expect(fs.files.size).toBe(0)
  })

  it('assembles a reconcile gate for a full (unbounded) build', async () => {
    const fs = fakeFs()
    fs.files.set(
      join('corpus', 'caselaw', 'run-1', 'manifest.json'),
      JSON.stringify({ perCourtCounts: { tex: { clusters: 5, opinions: 5 } } }),
    )

    const gate = await buildReconcileGate({
      indexOut: 'index-out',
      corpus: 'corpus',
      caselawRunId: 'run-1',
      limit: undefined,
      sampledLocal: new Map(),
      manifestEntries: MANIFEST_ENTRIES,
      http: async () => {
        throw new Error('not exercised by this test — the gate is not invoked here')
      },
      fs,
    })

    expect(typeof gate).toBe('function')
  })
})
