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

// Orchestrates the full statute ingestion: fetch + validate the manifest, then
// for each of the 31 codes download the chapter zip, parse every chapter into
// sections, and convert each section to a common-format document.
export async function runIngestion(http: HttpFetch, options: IngestionOptions = {}): Promise<IngestionResult> {
  const retrievedAt = options.retrievedAt ?? new Date().toISOString()
  const entries = await fetchManifest(http)

  const documents: StatuteSection[] = []
  const coverage: CoverageReport[] = []

  for (const entry of entries) {
    const downloadUrl = buildZipUrl(entry)
    const chapters = await downloadCodeZip(entry, http)

    let sectionCount = 0
    for (const html of Object.values(chapters)) {
      for (const parsed of parseChapterHtml(html, { code: entry.code })) {
        documents.push(toStatuteDocument(parsed, { downloadUrl, retrievedAt }))
        sectionCount++
      }
    }

    coverage.push({ code: entry.code, sectionCount })
  }

  return { documents, coverage }
}
