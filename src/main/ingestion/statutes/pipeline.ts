import type { StatuteSection } from '../../../shared/corpus/documentFormat'
import { fetchManifest, downloadCodeZip, type HttpFetch } from './download'
import { buildZipUrl } from './manifest'
import { parseChapterHtml } from './parse'
import { toStatuteDocument } from './toDocument'

// Per-code parse coverage, used both as the pipeline result summary and as the
// "육안 확인" evidence table in the live coverage test.
export interface CoverageReport {
  code: string
  sectionCount: number
}

export interface IngestionResult {
  documents: StatuteSection[]
  coverage: CoverageReport[]
}

export interface IngestionOptions {
  // ISO-8601 retrieval timestamp stamped onto every document's provenance.
  // Injected so results are deterministic; defaults to the current wall clock.
  retrievedAt?: string
}

// Number of codes downloaded concurrently. Download is I/O-bound (network
// fetch of TLC zip files), so a small worker pool overlaps latency across
// codes instead of summing it, while staying polite toward the TLC server
// and keeping at most a handful of zip buffers resident at once.
const DOWNLOAD_CONCURRENCY = 4

// Runs `fn` over `items` with at most `limit` calls in flight at a time,
// invoking `fn` with each item's original index so callers can write results
// back in a stable, input order regardless of completion order.
async function forEachWithConcurrency<T>(
  items: readonly T[],
  limit: number,
  fn: (item: T, index: number) => Promise<void>,
): Promise<void> {
  let nextIndex = 0
  async function worker(): Promise<void> {
    for (;;) {
      const index = nextIndex++
      if (index >= items.length) return
      await fn(items[index], index)
    }
  }
  const workerCount = Math.min(limit, items.length)
  await Promise.all(Array.from({ length: workerCount }, worker))
}

// Orchestrates the full statute ingestion: fetch + validate the manifest,
// then download each of the 31 codes' chapter zips with bounded concurrency,
// parsing every chapter into sections and converting each section to a
// common-format document as soon as its download completes.
export async function runIngestion(http: HttpFetch, options: IngestionOptions = {}): Promise<IngestionResult> {
  const retrievedAt = options.retrievedAt ?? new Date().toISOString()
  const entries = await fetchManifest(http)

  const documents: StatuteSection[] = []
  const coverage: CoverageReport[] = new Array(entries.length)

  await forEachWithConcurrency(entries, DOWNLOAD_CONCURRENCY, async (entry, index) => {
    const downloadUrl = buildZipUrl(entry)
    const chapters = await downloadCodeZip(entry, http)

    let sectionCount = 0
    for (const html of Object.values(chapters)) {
      for (const parsed of parseChapterHtml(html, { code: entry.code })) {
        documents.push(toStatuteDocument(parsed, { downloadUrl, retrievedAt }))
        sectionCount++
      }
    }

    coverage[index] = { code: entry.code, sectionCount }
  })

  return { documents, coverage }
}
