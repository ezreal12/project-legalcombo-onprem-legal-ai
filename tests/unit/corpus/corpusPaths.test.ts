import { describe, it, expect } from 'vitest'
import { join } from 'node:path'
import { resolveCorpusPaths } from '../../../src/main/corpus/corpusPaths'

describe('resolveCorpusPaths', () => {
  it('places both corpus and index under the userData directory (writable at install time)', () => {
    const paths = resolveCorpusPaths({ userDataDir: '/data' })
    expect(paths).toEqual({
      corpusDir: join('/data', 'corpus'),
      indexDir: join('/data', 'corpus-index'),
    })
  })

  it('is independent of the packaging state — the corpus is always downloaded to userData', () => {
    // Even in a packaged build the corpus is fetched at runtime, so it can never
    // live in the read-only resources dir; it must resolve under userData.
    const dev = resolveCorpusPaths({ userDataDir: '/home/u/.config/app' })
    expect(dev.corpusDir).toBe(join('/home/u/.config/app', 'corpus'))
    expect(dev.indexDir).toBe(join('/home/u/.config/app', 'corpus-index'))
  })
})
