import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { zipSync, strToU8 } from 'fflate'
import { fetchManifest, downloadCodeZip } from '../../../src/main/ingestion/statutes/download'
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
})
