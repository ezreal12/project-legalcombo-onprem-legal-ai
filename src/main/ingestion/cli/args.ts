// Pure argv parsing for the caselaw ingestion CLI. Kept separate from I/O so
// it is unit-testable; the CLI entrypoint is a thin shim over it.

import { resolveSnapshotDate } from '../caselaw/bulkFiles'

export interface CliOptions {
  snapshot: string
  out: string
  courts: string[]
  tablesDir?: string
  limit?: number
  sample?: number
}

const DEFAULT_COURTS = ['tex', 'texapp', 'texcrimapp']

export function parseCliArgs(argv: string[], now: Date = new Date()): CliOptions {
  const flags = new Map<string, string>()
  for (const arg of argv) {
    const match = /^--([^=]+)=(.*)$/.exec(arg)
    if (match) flags.set(match[1], match[2])
  }

  const out = flags.get('out')
  if (!out) throw new Error('Missing required --out=<corpus dir>')

  const snapshot = flags.get('snapshot') ?? resolveSnapshotDate(now)
  const courtsRaw = flags.get('courts')
  const courts = courtsRaw ? courtsRaw.split(',').map((c) => c.trim()).filter(Boolean) : DEFAULT_COURTS

  const options: CliOptions = { snapshot, out, courts }
  const tablesDir = flags.get('tables-dir')
  if (tablesDir) options.tablesDir = tablesDir
  const limit = flags.get('limit')
  if (limit !== undefined) options.limit = Number(limit)
  const sample = flags.get('sample')
  if (sample !== undefined) options.sample = Number(sample)

  return options
}
