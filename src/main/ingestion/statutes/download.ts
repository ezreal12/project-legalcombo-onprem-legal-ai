import { unzipSync, strFromU8 } from 'fflate'
import { parseManifest, validateManifest, buildZipUrl, type CodeEntry } from './manifest'

// Minimal structural subset of the WHATWG fetch Response that the downloader
// needs. The global `fetch` bundled with Electron/Node satisfies this, and tests
// inject a fake, keeping the unit suite fully offline.
export interface HttpResponse {
  ok: boolean
  status: number
  json(): Promise<unknown>
  arrayBuffer(): Promise<ArrayBuffer>
}

export type HttpFetch = (url: string) => Promise<HttpResponse>

const MANIFEST_URL = 'https://statutes.capitol.texas.gov/assets/StatuteCodeDownloads.json'

// Fetches the TLC manifest and reconciles it against the 31 expected codes,
// throwing on any coverage drift before ingestion proceeds.
export async function fetchManifest(http: HttpFetch): Promise<CodeEntry[]> {
  const res = await http(MANIFEST_URL)
  if (!res.ok) throw new Error(`TLC manifest fetch failed: HTTP ${res.status}`)
  const entries = parseManifest(await res.json())
  validateManifest(entries)
  return entries
}

// Downloads and unzips one code's chapter HTML bundle, returning a
// filename -> HTML string map (only .htm chapter files are kept).
export async function downloadCodeZip(entry: CodeEntry, http: HttpFetch): Promise<Record<string, string>> {
  const url = buildZipUrl(entry)
  const res = await http(url)
  if (!res.ok) throw new Error(`TLC zip fetch failed for ${entry.code}: HTTP ${res.status}`)

  const bytes = new Uint8Array(await res.arrayBuffer())
  const files = unzipSync(bytes)

  const chapters: Record<string, string> = {}
  for (const [name, data] of Object.entries(files)) {
    if (name.toLowerCase().endsWith('.htm')) chapters[name] = strFromU8(data)
  }
  return chapters
}
