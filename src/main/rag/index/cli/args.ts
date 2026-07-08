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
  if (limit !== undefined) options.limit = Number(limit)
  return options
}

function required(flags: Map<string, string>, name: string): string {
  const value = flags.get(name)
  if (!value) throw new Error(`Missing required --${name}=<value>`)
  return value
}
