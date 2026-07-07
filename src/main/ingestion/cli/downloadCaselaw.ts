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

import { createReadStream, existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { CASELAW_TABLES, bulkFileName, bulkFileUrl, type CaselawTable } from '../caselaw/bulkFiles'
import { ingestCaselaw } from '../caselaw/courtlistener'
import { downloadFile, type DownloadResult } from '../caselaw/download'
import { sampleDocuments } from '../caselaw/sample'
import type { IngestedDocument } from '../../../shared/ingestion/document'
import { parseCliArgs, type CliOptions } from './args'

async function main(): Promise<void> {
  const opts = parseCliArgs(process.argv.slice(2))
  const { paths: tablePaths, knownHashes } = await resolveTablePaths(opts)

  console.log(`Ingesting Texas caselaw for snapshot ${opts.snapshot} → ${opts.out}`)
  const result = await ingestCaselaw({
    snapshotDate: opts.snapshot,
    outDir: opts.out,
    courtCodes: opts.courts,
    tablePaths,
    toolVersion: readToolVersion(),
    limit: opts.limit,
    knownHashes,
  })

  console.log(`Wrote ${result.documentCount} documents → ${result.documentsPath}`)
  console.log(`Per-court counts:`, JSON.stringify(result.manifest.perCourtCounts))
  console.log(`Manifest: ${result.manifestPath}`)

  if (opts.sample !== undefined) {
    await printSample(result.documentsPath, opts.sample)
  }
}

/** Resolves each table to a local path — from --tables-dir or by download.
 *  Downloaded tables' sha256 is already known from the download itself, so
 *  it's returned alongside the paths to avoid a redundant re-hash pass over
 *  multi-GB files in ingestCaselaw. */
async function resolveTablePaths(opts: CliOptions): Promise<{
  paths: Record<CaselawTable, string>
  knownHashes: Partial<Record<CaselawTable, DownloadResult>>
}> {
  const paths = {} as Record<CaselawTable, string>
  const knownHashes: Partial<Record<CaselawTable, DownloadResult>> = {}
  for (const table of CASELAW_TABLES) {
    if (opts.tablesDir) {
      paths[table] = resolveLocalTable(opts.tablesDir, table, opts.snapshot)
    } else {
      const dest = join(opts.out, 'downloads', bulkFileName(table, opts.snapshot))
      console.log(`Downloading ${table}…`)
      knownHashes[table] = await downloadFile(bulkFileUrl(table, opts.snapshot), dest)
      paths[table] = dest
    }
  }
  return { paths, knownHashes }
}

/** Prefers a pre-decompressed .csv, falling back to the .csv.bz2. */
function resolveLocalTable(dir: string, table: CaselawTable, snapshot: string): string {
  const bz2 = join(dir, bulkFileName(table, snapshot))
  const csv = bz2.replace(/\.bz2$/, '')
  if (existsSync(csv)) return csv
  if (existsSync(bz2)) return bz2
  throw new Error(`Missing table file for '${table}' in ${dir} (expected ${csv} or ${bz2})`)
}

/** Streams documents.jsonl line-by-line (never buffering the full corpus)
 *  and reservoir-samples `n` previews from it. */
async function printSample(documentsPath: string, n: number): Promise<void> {
  const previews = await sampleDocuments(readDocumentsStream(documentsPath), n)

  console.log(`\n--- Random sample of ${previews.length} documents ---`)
  for (const p of previews) {
    console.log(`\n[${p.court}] ${p.title} (${p.date ?? 'no date'}) — ${p.id}`)
    console.log(p.textPreview)
  }
}

async function* readDocumentsStream(documentsPath: string): AsyncGenerator<IngestedDocument> {
  const rl = createInterface({
    input: createReadStream(documentsPath, 'utf8'),
    crlfDelay: Infinity,
  })
  for await (const line of rl) {
    if (line.trim().length === 0) continue
    yield JSON.parse(line) as IngestedDocument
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
