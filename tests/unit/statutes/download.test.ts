import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { zipSync, strToU8 } from 'fflate'
import { fetchManifest, downloadCodeZip } from '../../../src/main/ingestion/statutes/download'
import {
  MAX_RESPONSE_BYTES,
  MAX_ENTRY_DECOMPRESSED_BYTES,
  MAX_TOTAL_DECOMPRESSED_BYTES,
} from '../../../src/main/ingestion/statutes/download'
import type { HttpFetch, HttpResponse } from '../../../src/main/ingestion/statutes/download'

const here = dirname(fileURLToPath(import.meta.url))
const rawManifest = readFileSync(join(here, '../../fixtures/statutes/StatuteCodeDownloads.json'), 'utf8')
const pe2Html = readFileSync(join(here, '../../fixtures/statutes/pe.2.htm'), 'utf8')

function jsonResponse(body: unknown): HttpResponse {
  return {
    ok: true,
    status: 200,
    json: async () => body,
    arrayBuffer: async () => new ArrayBuffer(0),
  }
}

function zipResponse(files: Record<string, string>): HttpResponse {
  const zipped = zipSync(
    Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)])),
  )
  return {
    ok: true,
    status: 200,
    json: async () => ({}),
    arrayBuffer: async () => zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength),
  }
}

describe('fetchManifest', () => {
  it('fetches, parses and validates the manifest into 31 entries', async () => {
    const http: HttpFetch = async () => jsonResponse(JSON.parse(rawManifest))

    const entries = await fetchManifest(http)

    expect(entries).toHaveLength(31)
    expect(entries.find((e) => e.code === 'PE')?.htmlZipPath).toBe('/Zips/PE.htm.zip')
  })

  it('throws on a non-OK HTTP status', async () => {
    const http: HttpFetch = async () => ({ ok: false, status: 503, json: async () => ({}), arrayBuffer: async () => new ArrayBuffer(0) })

    await expect(fetchManifest(http)).rejects.toThrow(/503/)
  })
})

describe('downloadCodeZip', () => {
  it('downloads the code zip and returns a name -> HTML chapter map', async () => {
    const requested: string[] = []
    const http: HttpFetch = async (url) => {
      requested.push(url)
      return zipResponse({ 'pe.2.htm': pe2Html })
    }

    const chapters = await downloadCodeZip({ code: 'PE', codeName: 'Penal Code', htmlZipPath: '/Zips/PE.htm.zip' }, http)

    expect(requested).toEqual(['https://tcss.legis.texas.gov/resources/Zips/PE.htm.zip'])
    expect(Object.keys(chapters)).toEqual(['pe.2.htm'])
    expect(chapters['pe.2.htm']).toContain('PROOF BEYOND A REASONABLE DOUBT')
  })

  it('rejects a response body larger than the response size cap', async () => {
    const oversized = new ArrayBuffer(MAX_RESPONSE_BYTES + 1)
    const http: HttpFetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({}),
      arrayBuffer: async () => oversized,
    })

    await expect(
      downloadCodeZip({ code: 'PE', codeName: 'Penal Code', htmlZipPath: '/Zips/PE.htm.zip' }, http),
    ).rejects.toThrow(/response cap/)
  })

  it('rejects a zip entry whose declared decompressed size exceeds the decompression-bomb cap', async () => {
    // A large, highly-compressible (all-zero) buffer mimics a classic zip
    // bomb: tiny compressed payload, huge declared decompressed size.
    const bomb = new Uint8Array(MAX_ENTRY_DECOMPRESSED_BYTES + 1)
    const zipped = zipSync({ 'bomb.htm': bomb })
    const http: HttpFetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({}),
      arrayBuffer: async () => zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength),
    })

    await expect(
      downloadCodeZip({ code: 'PE', codeName: 'Penal Code', htmlZipPath: '/Zips/PE.htm.zip' }, http),
    ).rejects.toThrow(/decompressed/)
  })

  it('rejects a zip whose entries are each under the per-entry cap but together exceed the total cap', async () => {
    // Four ~16 MB entries: each below the 20 MB per-entry cap, but summing past
    // the 60 MB aggregate cap — the many-small-files decompression-bomb variant.
    const entryBytes = Math.ceil((MAX_TOTAL_DECOMPRESSED_BYTES + 4 * 1024 * 1024) / 4)
    expect(entryBytes).toBeLessThan(MAX_ENTRY_DECOMPRESSED_BYTES)
    const chunk = new Uint8Array(entryBytes)
    const zipped = zipSync({ 'a.htm': chunk, 'b.htm': chunk, 'c.htm': chunk, 'd.htm': chunk })
    const http: HttpFetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({}),
      arrayBuffer: async () => zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength),
    })

    await expect(
      downloadCodeZip({ code: 'PE', codeName: 'Penal Code', htmlZipPath: '/Zips/PE.htm.zip' }, http),
    ).rejects.toThrow(/total decompressed cap/)
  })

  it('aborts a streamed response as soon as the running byte count exceeds the cap, without draining the full body', async () => {
    // An unbounded stream: every pull() enqueues another chunk and the stream
    // never closes on its own. If downloadCodeZip buffered the whole body
    // before checking its size, this stream would never finish; the only way
    // the rejection below can be observed is if the read loop aborts early.
    const chunkSize = Math.floor(MAX_RESPONSE_BYTES / 2) + 1
    let pullCount = 0
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pullCount++
        controller.enqueue(new Uint8Array(chunkSize))
      },
    })
    const http: HttpFetch = async () => ({
      ok: true,
      status: 200,
      body: stream,
      json: async () => ({}),
      arrayBuffer: async () => {
        throw new Error('arrayBuffer() must not be used when a streaming body is available')
      },
    })

    await expect(
      downloadCodeZip({ code: 'PE', codeName: 'Penal Code', htmlZipPath: '/Zips/PE.htm.zip' }, http),
    ).rejects.toThrow(/response cap/)
    // Only a couple of chunks were pulled before the cap aborted the read —
    // nowhere near what an unbounded stream would eventually produce.
    expect(pullCount).toBeLessThan(5)
  })

  it('throws a code-tagged error on a non-OK zip HTTP status', async () => {
    const http: HttpFetch = async () => ({
      ok: false,
      status: 500,
      json: async () => ({}),
      arrayBuffer: async () => new ArrayBuffer(0),
    })

    await expect(
      downloadCodeZip({ code: 'PE', codeName: 'Penal Code', htmlZipPath: '/Zips/PE.htm.zip' }, http),
    ).rejects.toThrow(/TLC zip fetch failed for PE: HTTP 500/)
  })

  it('rejects an oversized response by its declared Content-Length before reading the body', async () => {
    let bodyRead = false
    const http: HttpFetch = async () => ({
      ok: true,
      status: 200,
      headers: { get: (name) => (name.toLowerCase() === 'content-length' ? String(MAX_RESPONSE_BYTES + 1) : null) },
      json: async () => ({}),
      arrayBuffer: async () => {
        bodyRead = true
        return new ArrayBuffer(0)
      },
    })

    await expect(
      downloadCodeZip({ code: 'PE', codeName: 'Penal Code', htmlZipPath: '/Zips/PE.htm.zip' }, http),
    ).rejects.toThrow(/response cap/)
    // The cap is enforced before the multi-MB body is ever materialized.
    expect(bodyRead).toBe(false)
  })
})
