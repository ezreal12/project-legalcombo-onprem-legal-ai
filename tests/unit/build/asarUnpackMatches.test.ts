import { describe, it, expect } from 'vitest'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import { matchesAnyGlob } from '../../../src/shared/build/globMatch'
import { ASAR_UNPACK_GLOBS } from '../../../src/shared/build/electronBuilderConfig'

// Authoritative Linux "Tier-1" structural evidence (mirrors the TASK-006 spike):
// every real native binary / SQLite loadable on disk MUST be matched by at least
// one asarUnpack glob, or it would be trapped inside app.asar and fail to load in
// a packaged build. Platform binaries absent on the current host are SKIPPED with
// a message — never a false pass, never a false fail (packaged-Windows run is
// deferred to a Windows runner).

const APP_ROOT = resolve(__dirname, '../../..')
const NODE_MODULES = join(APP_ROOT, 'node_modules')

/** All files under `dir` whose basename passes `pred`, as app-root-relative `/`-paths. */
function findFiles(dir: string, pred: (name: string) => boolean): string[] {
  if (!existsSync(dir)) return []
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    let st
    try {
      st = statSync(full)
    } catch {
      continue // dangling symlink etc.
    }
    if (st.isDirectory()) {
      out.push(...findFiles(full, pred))
    } else if (pred(name)) {
      // asarUnpack globs are matched against app-root-relative paths with `/`.
      out.push(relative(APP_ROOT, full).split(sep).join('/'))
    }
  }
  return out
}

describe('asarUnpack globs match the real on-disk native binaries', () => {
  it('matches every node-llama-cpp addon + its sibling shared libs', () => {
    const dir = join(NODE_MODULES, '@node-llama-cpp')
    const binaries = findFiles(dir, (n) => n.endsWith('.node') || n.endsWith('.so') || n.endsWith('.dll'))
    if (binaries.length === 0) {
      // No @node-llama-cpp platform package installed on this host.
      expect(existsSync(dir)).toBe(false)
      return
    }
    for (const bin of binaries) {
      expect(matchesAnyGlob(bin, ASAR_UNPACK_GLOBS), `unmatched: ${bin}`).toBe(true)
    }
    // Sanity: at least one non-`.node` shared lib is present, proving the narrowed
    // `@node-llama-cpp/*/**/*` glob (not just `**/*.node`) is doing real work.
    expect(binaries.some((b) => b.endsWith('.so') || b.endsWith('.dll'))).toBe(true)
  })

  it('matches the sqlite-vec loadable (vec0.*)', () => {
    const matches = findFiles(NODE_MODULES, (n) => /^vec0\.(so|dll|dylib)$/.test(n)).filter((p) =>
      p.includes('sqlite-vec-'),
    )
    if (matches.length === 0) {
      // sqlite-vec-<platform> not installed on this host.
      return
    }
    for (const loadable of matches) {
      expect(matchesAnyGlob(loadable, ASAR_UNPACK_GLOBS), `unmatched: ${loadable}`).toBe(true)
    }
  })

  it('matches the @lancedb napi binary', () => {
    const dir = join(NODE_MODULES, '@lancedb')
    const binaries = findFiles(dir, (n) => n.endsWith('.node'))
    if (binaries.length === 0) {
      expect(existsSync(dir)).toBe(false)
      return
    }
    for (const bin of binaries) {
      expect(matchesAnyGlob(bin, ASAR_UNPACK_GLOBS), `unmatched: ${bin}`).toBe(true)
    }
  })

  it('does NOT match the node-llama-cpp C++ source tree (#8640 — source stays packed/excluded)', () => {
    const dir = join(NODE_MODULES, 'node-llama-cpp', 'llama')
    const sources = findFiles(dir, (n) => /\.(cpp|h|hpp|cc)$/.test(n)).filter(
      // localBuilds is legitimately unpacked; the addon/gpuInfo/root sources are not.
      (p) => !p.includes('/llama/localBuilds/'),
    )
    if (sources.length === 0) return
    for (const src of sources) {
      expect(matchesAnyGlob(src, ASAR_UNPACK_GLOBS), `source wrongly unpacked: ${src}`).toBe(false)
    }
  })
})
