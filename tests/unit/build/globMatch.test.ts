import { describe, it, expect } from 'vitest'
import { matchesAnyGlob, matchesGlob } from '../../../src/shared/build/globMatch'

describe('matchesGlob', () => {
  it('matches a `**/` prefix against zero or more leading path segments', () => {
    // `**/` collapses to nothing → a bare filename still matches.
    expect(matchesGlob('x.node', '**/*.node')).toBe(true)
    // …and against many segments.
    expect(matchesGlob('node_modules/foo/bar.node', '**/*.node')).toBe(true)
  })

  it('treats `*` as a single-segment wildcard that does not cross `/`', () => {
    expect(matchesGlob('node_modules/sqlite-vec-linux-x64/vec0.so', '**/node_modules/sqlite-vec-*/**')).toBe(true)
    // `*` must not swallow a path separator: sqlite-vec-*/ cannot match two dirs.
    expect(matchesGlob('node_modules/sqlite-vec/nested/vec0.so', 'node_modules/sqlite-vec-*/vec0.so')).toBe(false)
  })

  it('matches the narrowed node-llama-cpp addon glob against the real bins layout', () => {
    expect(
      matchesGlob(
        'node_modules/@node-llama-cpp/linux-x64/bins/linux-x64/llama-addon.node',
        'node_modules/@node-llama-cpp/*/**/*',
      ),
    ).toBe(true)
  })

  it('matches the @lancedb napi binary glob', () => {
    expect(
      matchesGlob(
        'node_modules/@lancedb/lancedb-linux-x64-gnu/lancedb.linux-x64-gnu.node',
        '**/node_modules/@lancedb/**',
      ),
    ).toBe(true)
  })

  it('does NOT match the node-llama-cpp C++ source tree with the narrowed globs (#8640 guard)', () => {
    const sourceFile = 'node_modules/node-llama-cpp/llama/addon/AddonContext.cpp'
    const narrowed = [
      '**/*.node',
      'node_modules/node-llama-cpp/bins/**/*',
      'node_modules/node-llama-cpp/llama/localBuilds/**/*',
      'node_modules/@node-llama-cpp/*/**/*',
    ]
    expect(matchesAnyGlob(sourceFile, narrowed)).toBe(false)
    // The over-broad glob that #8640 warns about WOULD drag the source in.
    expect(matchesGlob(sourceFile, '**/node_modules/node-llama-cpp/**')).toBe(true)
  })

  it('escapes regex-special characters so a literal dot is not a wildcard', () => {
    expect(matchesGlob('vec0Xso', 'vec0.so')).toBe(false)
    expect(matchesGlob('vec0.so', 'vec0.so')).toBe(true)
  })
})

describe('matchesAnyGlob', () => {
  it('returns true when at least one glob matches, false when none do', () => {
    const globs = ['**/*.node', '**/node_modules/@lancedb/**']
    expect(matchesAnyGlob('a/b/c.node', globs)).toBe(true)
    expect(matchesAnyGlob('a/b/readme.md', globs)).toBe(false)
  })

  it('returns false for an empty glob list', () => {
    expect(matchesAnyGlob('a/b/c.node', [])).toBe(false)
  })
})
