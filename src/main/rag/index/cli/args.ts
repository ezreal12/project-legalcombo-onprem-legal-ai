// Pure argv parsing for the index-build CLI. Kept separate from I/O so it is
// unit-testable; the CLI entrypoint (buildIndex.ts) is a thin shim over it.
// Mirrors src/main/ingestion/cli/args.ts.

export interface BuildIndexCliOptions {
  /** Corpus root produced by ingestion (contains caselaw/ + statute source). */
  corpus: string
  /** Index root to build under (builds/{ingestRunId}/ + current.json). */
  indexOut: string
  /** Directory holding the embedding GGUF (resolveEmbeddingModelPath). */
  modelsDir: string
  /** Optional bounded smoke slice: stop after N chunks. */
  limit?: number
}

export function parseBuildIndexArgs(argv: string[]): BuildIndexCliOptions {
  const flags = new Map<string, string>()
  for (const arg of argv) {
    const match = /^--([^=]+)=(.*)$/.exec(arg)
    if (match) flags.set(match[1], match[2])
  }

  const corpus = required(flags, 'corpus')
  const indexOut = required(flags, 'index-out')
  const modelsDir = required(flags, 'models-dir')

  const options: BuildIndexCliOptions = { corpus, indexOut, modelsDir }
  const limit = flags.get('limit')
  if (limit !== undefined) options.limit = parseLimit(limit)
  return options
}

// A malformed --limit (typo, non-numeric, zero, negative) must fail loudly
// here, before any build starts. Silently coercing to NaN would make
// `emitted < limit` false on the very first chunk, so the generator yields
// zero chunks, the build proceeds with rowCount 0, and — with nothing else
// guarding it — the pointer can atomically flip onto a live index with no
// rows, silently replacing a working corpus index (CWE-20 fail-open).
function parseLimit(raw: string): number {
  const n = Number(raw)
  if (!Number.isFinite(n) || n <= 0) {
    throw new Error(`Invalid --limit=${raw}: must be a positive finite number`)
  }
  return n
}

function required(flags: Map<string, string>, name: string): string {
  const value = flags.get(name)
  if (!value) throw new Error(`Missing required --${name}=<value>`)
  return value
}
