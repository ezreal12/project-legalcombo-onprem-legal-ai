import type { IngestedStatuteDocument } from '../../../shared/ingestion/document'
import { fetchManifest, downloadCodeZip, type HttpFetch } from './download'
import { buildZipUrl } from './manifest'
import { parseChapterHtml } from './parse'
import { toStatuteDocument } from './toDocument'

// Per-code parse coverage, used both as the pipeline result summary and as the
// "육안 확인" evidence table in the live coverage test. `error` is set only when a
// code failed to download or parse; such a code contributes zero documents but
// does not abort the other codes' ingestion.
export interface CoverageReport {
  code: string
  sectionCount: number
  error?: string
}

export interface IngestionResult {
  documents: IngestedStatuteDocument[]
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
//
// Constraint: this is a background/setup-time bulk job (a full 31-code run
// unzips + parses everything synchronously on the Electron main thread,
// yielding only between codes — see the setImmediate below). It is intended
// to run before or apart from interactive UI, not concurrently with live user
// querying. Moving unzip/parse to a utilityProcess (per TASK-012's LLM-engine
// pattern) is a tracked follow-up if ingestion ever needs to run alongside an
// interactive UI.
export async function runIngestion(http: HttpFetch, options: IngestionOptions = {}): Promise<IngestionResult> {
  const retrievedAt = options.retrievedAt ?? new Date().toISOString()
  const entries = await fetchManifest(http)

  const perCode: { documents: IngestedStatuteDocument[]; coverage: CoverageReport }[] = new Array(
    entries.length,
  )

  await forEachWithConcurrency(entries, DOWNLOAD_CONCURRENCY, async (entry, index) => {
    // Each code is downloaded and parsed in isolation: a failure in one code
    // (a bad zip, or an HTML shape the parser rejects) is recorded against that
    // code and contributes no documents, but must not abort the other 30.
    try {
      const downloadUrl = buildZipUrl(entry)
      const chapters = await downloadCodeZip(entry, http)

      const codeDocuments: IngestedStatuteDocument[] = []
      for (const html of Object.values(chapters)) {
        for (const parsed of parseChapterHtml(html, { code: entry.code })) {
          codeDocuments.push(toStatuteDocument(parsed, { downloadUrl, retrievedAt }))
        }
      }

      perCode[index] = {
        documents: codeDocuments,
        coverage: { code: entry.code, sectionCount: codeDocuments.length },
      }
      // Cooperative yield: unzip + parse above is synchronous CPU work on the
      // Electron main thread. Ingestion is a background/setup-time bulk job
      // (see README "What this does" / class doc on runIngestion below), not
      // meant to run concurrently with interactive UI, so a full worker_thread/
      // utilityProcess split isn't warranted yet — this yield just keeps a long
      // back-to-back run of many codes from monopolizing the event loop.
      await new Promise((resolve) => setImmediate(resolve))
    } catch (err) {
      perCode[index] = {
        documents: [],
        coverage: {
          code: entry.code,
          sectionCount: 0,
          error: err instanceof Error ? err.message : String(err),
        },
      }
    }
  })

  const documents: IngestedStatuteDocument[] = []
  const coverage: CoverageReport[] = []
  for (const result of perCode) {
    documents.push(...result.documents)
    coverage.push(result.coverage)
  }

  return { documents, coverage }
}
