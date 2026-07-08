import { describe, expect, it } from 'vitest'
import { parseBuildIndexArgs } from '../../../../src/main/rag/index/cli/args'

describe('parseBuildIndexArgs', () => {
  it('parses the required corpus, index-out, and models-dir flags', () => {
    const opts = parseBuildIndexArgs([
      '--corpus=./corpus',
      '--index-out=./corpus-index',
      '--models-dir=./models',
    ])
    expect(opts.corpus).toBe('./corpus')
    expect(opts.indexOut).toBe('./corpus-index')
    expect(opts.modelsDir).toBe('./models')
    expect(opts.limit).toBeUndefined()
  })

  it('parses an optional numeric --limit', () => {
    const opts = parseBuildIndexArgs([
      '--corpus=./corpus',
      '--index-out=./corpus-index',
      '--models-dir=./models',
      '--limit=500',
    ])
    expect(opts.limit).toBe(500)
  })

  it('throws on a non-numeric --limit instead of silently producing NaN', () => {
    expect(() =>
      parseBuildIndexArgs([
        '--corpus=./corpus',
        '--index-out=./corpus-index',
        '--models-dir=./models',
        '--limit=notanumber',
      ]),
    ).toThrow(/--limit/)
  })

  it('throws on a zero --limit', () => {
    expect(() =>
      parseBuildIndexArgs([
        '--corpus=./corpus',
        '--index-out=./corpus-index',
        '--models-dir=./models',
        '--limit=0',
      ]),
    ).toThrow(/--limit/)
  })

  it('throws on a negative --limit', () => {
    expect(() =>
      parseBuildIndexArgs([
        '--corpus=./corpus',
        '--index-out=./corpus-index',
        '--models-dir=./models',
        '--limit=-5',
      ]),
    ).toThrow(/--limit/)
  })

  it('throws when --corpus is missing', () => {
    expect(() => parseBuildIndexArgs(['--index-out=./x', '--models-dir=./m'])).toThrow(/--corpus/)
  })

  it('throws when --index-out is missing', () => {
    expect(() => parseBuildIndexArgs(['--corpus=./c', '--models-dir=./m'])).toThrow(/--index-out/)
  })

  it('throws when --models-dir is missing', () => {
    expect(() => parseBuildIndexArgs(['--corpus=./c', '--index-out=./x'])).toThrow(/--models-dir/)
  })
})
