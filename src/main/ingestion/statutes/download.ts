import { unzipSync, strFromU8, type UnzipFileInfo } from 'fflate'
import { parseManifest, validateManifest, buildZipUrl, type CodeEntry } from './manifest'

// Minimal structural subset of the WHATWG fetch Response that the downloader
// needs. The global `fetch` bundled with Electron/Node satisfies this, and tests
// inject a fake, keeping the unit suite fully offline.
export interface HttpResponse {
  ok: boolean
  status: number
  // WHATWG Headers satisfies this; used to reject oversized responses by their
  // declared Content-Length before the body is materialized. Optional so tests
  // and other callers need not supply it.
  headers?: { get(name: string): string | null }
  json(): Promise<unknown>
  arrayBuffer(): Promise<ArrayBuffer>
}

export type HttpFetch = (url: string) => Promise<HttpResponse>

const MANIFEST_URL = 'https://statutes.capitol.texas.gov/assets/StatuteCodeDownloads.json'

// TLC statute chapter zips are small, plain-HTML bundles (a generous upper
// bound is a few tens of MB compressed). This runs in the Electron main
// process, not a sandboxed renderer, so an OOM here can take down the whole
// desktop app; cap both the raw response and the inflated .htm payload well
// above any legitimate size so a corrupted or malicious zip (a
// decompression bomb: a tiny compressed payload that expands enormously)
// cannot exhaust memory.
export const MAX_RESPONSE_BYTES = 20 * 1024 * 1024
export const MAX_ENTRY_DECOMPRESSED_BYTES = 20 * 1024 * 1024
export const MAX_TOTAL_DECOMPRESSED_BYTES = 60 * 1024 * 1024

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

  // First line of defense: reject an oversized response by its declared
  // Content-Length BEFORE materializing the body, so a server advertising a
  // huge payload never forces a multi-MB allocation in the main process.
  const declaredLength = Number(res.headers?.get('content-length') ?? '')
  if (Number.isFinite(declaredLength) && declaredLength > MAX_RESPONSE_BYTES) {
    throw new Error(
      `TLC zip for ${entry.code} declares ${declaredLength} bytes, exceeding the ${MAX_RESPONSE_BYTES}-byte response cap`,
    )
  }

  // Backstop for responses that omit or understate Content-Length: bound the
  // materialized body too. (A server that streams an unbounded body while lying
  // about its length is only fully defeated by streaming with an abort — a
  // heavier change deferred while the TLC source is a trusted gov endpoint.)
  const buffer = await res.arrayBuffer()
  if (buffer.byteLength > MAX_RESPONSE_BYTES) {
    throw new Error(
      `TLC zip for ${entry.code} exceeds the ${MAX_RESPONSE_BYTES}-byte response cap (got ${buffer.byteLength} bytes)`,
    )
  }
  const bytes = new Uint8Array(buffer)

  // fflate's filter runs before an entry is decompressed, so oversized
  // entries are rejected without ever being inflated.
  let decompressedTotal = 0
  const files = unzipSync(bytes, {
    filter(file: UnzipFileInfo) {
      if (!file.name.toLowerCase().endsWith('.htm')) return false
      if (file.originalSize > MAX_ENTRY_DECOMPRESSED_BYTES) {
        throw new Error(
          `TLC zip for ${entry.code} has an entry (${file.name}) exceeding the ` +
            `${MAX_ENTRY_DECOMPRESSED_BYTES}-byte decompressed size cap`,
        )
      }
      decompressedTotal += file.originalSize
      if (decompressedTotal > MAX_TOTAL_DECOMPRESSED_BYTES) {
        throw new Error(
          `TLC zip for ${entry.code} exceeds the ${MAX_TOTAL_DECOMPRESSED_BYTES}-byte total decompressed cap`,
        )
      }
      return true
    },
  })

  const chapters: Record<string, string> = {}
  for (const [name, data] of Object.entries(files)) {
    chapters[name] = strFromU8(data)
  }
  return chapters
}
