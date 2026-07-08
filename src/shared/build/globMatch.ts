// Minimal, deterministic glob matcher for the electron-builder packaging globs.
//
// Why not depend on minimatch/micromatch? Those are transitive deps of
// electron-builder, not direct ones, and their exact semantics/version could
// drift. The packaging tests need a *stable, self-contained* oracle to prove
// that our asarUnpack globs actually match the real on-disk native binaries
// (TASK-025 AC). We therefore implement just the subset of glob syntax the
// electron-builder config uses: `**` (globstar, spans path segments), `*`
// (single segment, never crosses `/`), and `?` (one non-`/` char). Paths use
// `/` separators — callers normalise Windows `\` before matching.

const REGEX_SPECIAL = new Set(['.', '+', '^', '$', '{', '}', '(', ')', '|', '[', ']', '\\'])

/** Convert one glob to an anchored RegExp using `/`-segment-aware wildcards. */
function globToRegExp(glob: string): RegExp {
  const chars = [...glob]
  let re = ''
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i]
    if (c === '*') {
      if (chars[i + 1] === '*') {
        i++ // consume the second `*`
        if (chars[i + 1] === '/') {
          i++ // consume the trailing `/`
          re += '(?:.*/)?' // globstar prefix: zero or more full path segments
        } else {
          re += '.*' // trailing/among-segment globstar: match across separators
        }
      } else {
        re += '[^/]*' // single-segment wildcard
      }
    } else if (c === '?') {
      re += '[^/]'
    } else if (REGEX_SPECIAL.has(c)) {
      re += '\\' + c
    } else {
      re += c
    }
  }
  return new RegExp('^' + re + '$')
}

/** True iff `path` (with `/` separators) matches the glob. */
export function matchesGlob(path: string, glob: string): boolean {
  return globToRegExp(glob).test(path)
}

/** True iff `path` matches at least one of the globs. */
export function matchesAnyGlob(path: string, globs: readonly string[]): boolean {
  return globs.some((g) => matchesGlob(path, g))
}
