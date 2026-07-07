import { EXPECTED_TLC_CODES } from './codes'

// A single downloadable code as declared by the TLC manifest
// (statutes.capitol.texas.gov/assets/StatuteCodeDownloads.json). Only the
// fields the ingestion pipeline needs are retained; PDF/Word/FullCode are dropped
// because the HTML chapter zips are the parsing source.
export interface CodeEntry {
  code: string
  codeName: string
  htmlZipPath: string
}

const TCSS_RESOURCES_BASE = 'https://tcss.legis.texas.gov/resources'

interface RawManifestRow {
  code: string
  CodeName: string
  Html: string
}

interface RawManifest {
  StatuteCode: RawManifestRow[]
}

function isRawManifest(value: unknown): value is RawManifest {
  return (
    typeof value === 'object' &&
    value !== null &&
    Array.isArray((value as { StatuteCode?: unknown }).StatuteCode)
  )
}

export function parseManifest(raw: unknown): CodeEntry[] {
  if (!isRawManifest(raw)) {
    throw new Error('Invalid TLC manifest: expected a { StatuteCode: [...] } object')
  }

  return raw.StatuteCode.map((row) => ({
    code: row.code,
    codeName: row.CodeName,
    htmlZipPath: row.Html,
  }))
}

export function buildZipUrl(entry: CodeEntry): string {
  return `${TCSS_RESOURCES_BASE}${entry.htmlZipPath}`
}

// Reconciles the fetched manifest against the authoritative 31-code set. Any
// drift — a missing code, or an unexpected (e.g. annotated / non-TLC) code —
// throws so the pipeline halts for human review instead of silently ingesting a
// wrong source.
export function validateManifest(entries: CodeEntry[]): void {
  const expected = new Set<string>(EXPECTED_TLC_CODES)
  const actual = new Set(entries.map((e) => e.code))

  const missing = [...expected].filter((c) => !actual.has(c))
  const unexpected = [...actual].filter((c) => !expected.has(c))

  if (missing.length > 0 || unexpected.length > 0) {
    throw new Error(
      `TLC manifest drift: missing [${missing.join(', ')}], unexpected [${unexpected.join(', ')}]`,
    )
  }
}
