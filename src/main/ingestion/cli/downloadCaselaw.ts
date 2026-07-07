// Operator entrypoint for full-scale (or bounded smoke) Texas caselaw ingestion.
// Thin argv shim over the tested library — all logic lives in the modules under
// src/main/ingestion/caselaw. Runner: `tsx` (see package.json ingest:caselaw
// script) or `node --experimental-strip-types` with .ts import extensions.
//
//   npm run ingest:caselaw -- --snapshot=2026-06-30 --out=./corpus \
//     [--courts=tex,texapp,texcrimapp] [--tables-dir=./downloads] \
//     [--limit=N] [--sample=10]
//
// With --tables-dir, pre-downloaded/pre-decompressed {table}-{snapshot}.csv[.bz2]
// files are used as-is (lets ops decompress the 5 GB dockets file with fast
// system lbzip2 outside this tool). Otherwise every bulk file is downloaded.

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CASELAW_TABLES, bulkFileName, bulkFileUrl, type CaselawTable } from '../caselaw/bulkFiles'
import { ingestCaselaw } from '../caselaw/courtlistener'
import { downloadFile } from '../caselaw/download'
import { sampleDocuments } from '../caselaw/sample'
import type { IngestedDocument } from '../../../shared/ingestion/document'
import { parseCliArgs, type CliOptions } from './args'

async function main(): Promise<void> {
  const opts = parseCliArgs(process.argv.slice(2))
  const tablePaths = await resolveTablePaths(opts)

  console.log(`Ingesting Texas caselaw for snapshot ${opts.snapshot} → ${opts.out}`)
  const result = await ingestCaselaw({
    snapshotDate: opts.snapshot,
    outDir: opts.out,
    courtCodes: opts.courts,
    tablePaths,
    toolVersion: readToolVersion(),
    limit: opts.limit,
  })

  console.log(`Wrote ${result.documentCount} documents → ${result.documentsPath}`)
  console.log(`Per-court counts:`, JSON.stringify(result.manifest.perCourtCounts))
  console.log(`Manifest: ${result.manifestPath}`)

  if (opts.sample !== undefined) {
    printSample(result.documentsPath, opts.sample)
  }
}

/** Resolves each table to a local path — from --tables-dir or by download. */
async function resolveTablePaths(opts: CliOptions): Promise<Record<CaselawTable, string>> {
  const paths = {} as Record<CaselawTable, string>
  for (const table of CASELAW_TABLES) {
    if (opts.tablesDir) {
      paths[table] = resolveLocalTable(opts.tablesDir, table, opts.snapshot)
    } else {
      const dest = join(opts.out, 'downloads', bulkFileName(table, opts.snapshot))
      console.log(`Downloading ${table}…`)
      await downloadFile(bulkFileUrl(table, opts.snapshot), dest)
      paths[table] = dest
    }
  }
  return paths
}

/** Prefers a pre-decompressed .csv, falling back to the .csv.bz2. */
function resolveLocalTable(dir: string, table: CaselawTable, snapshot: string): string {
  const bz2 = join(dir, bulkFileName(table, snapshot))
  const csv = bz2.replace(/\.bz2$/, '')
  if (existsSync(csv)) return csv
  if (existsSync(bz2)) return bz2
  throw new Error(`Missing table file for '${table}' in ${dir} (expected ${csv} or ${bz2})`)
}

function printSample(documentsPath: string, n: number): void {
  const docs = readFileSync(documentsPath, 'utf8')
    .split('\n')
    .filter((l) => l.trim().length > 0)
    .map((l) => JSON.parse(l) as IngestedDocument)

  console.log(`\n--- Random sample of ${Math.min(n, docs.length)} documents ---`)
  for (const p of sampleDocuments(docs, n)) {
    console.log(`\n[${p.court}] ${p.title} (${p.date ?? 'no date'}) — ${p.id}`)
    console.log(p.textPreview)
  }
}

function readToolVersion(): string {
  try {
    const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8'))
    return typeof pkg.version === 'string' ? pkg.version : '0.0.0'
  } catch {
    return '0.0.0'
  }
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
