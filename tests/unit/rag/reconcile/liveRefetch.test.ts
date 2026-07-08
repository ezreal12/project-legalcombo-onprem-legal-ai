import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { zipSync, strToU8 } from 'fflate'
import { createLiveRefetch } from '../../../../src/main/rag/reconcile/liveRefetch'
import type { HttpFetch, HttpResponse } from '../../../../src/main/ingestion/statutes/download'
import type { CodeEntry } from '../../../../src/main/ingestion/statutes/manifest'

// Fully offline: fakes HttpFetch and serves the same real TLC fixture used by
// download.test.ts / parse.test.ts, so the zip-download + HTML-parse path
// createLiveRefetch wires together is exercised end-to-end without touching
// the network.
const here = dirname(fileURLToPath(import.meta.url))
const pe2Html = readFileSync(join(here, '../../../fixtures/statutes/pe.2.htm'), 'utf8')

function zipResponse(files: Record<string, string>): HttpResponse {
  const zipped = zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)])))
  return {
    ok: true,
    status: 200,
    json: async () => ({}),
    arrayBuffer: async () => zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength),
  }
}

const ENTRIES: CodeEntry[] = [{ code: 'PE', codeName: 'Penal Code', htmlZipPath: '/Zips/PE.htm.zip' }]

describe('createLiveRefetch', () => {
  it('resolves a sampled section to its remote catchline + text', async () => {
    const http: HttpFetch = async () => zipResponse({ 'pe.2.htm': pe2Html })
    const refetch = createLiveRefetch(http, ENTRIES)

    const section = await refetch({ code: 'PE', sectionNumber: '2.01' })

    expect(section.catchline).toBe('PROOF BEYOND A REASONABLE DOUBT')
    expect(section.text.startsWith('All persons are presumed to be innocent')).toBe(true)
  })

  it('memoizes per code: two samples for the same code trigger only one zip download', async () => {
    let calls = 0
    const http: HttpFetch = async () => {
      calls++
      return zipResponse({ 'pe.2.htm': pe2Html })
    }
    const refetch = createLiveRefetch(http, ENTRIES)

    await Promise.all([refetch({ code: 'PE', sectionNumber: '2.01' }), refetch({ code: 'PE', sectionNumber: '2.02' })])

    expect(calls).toBe(1)
  })

  it('throws when the requested code has no TLC manifest entry', async () => {
    const http: HttpFetch = async () => zipResponse({ 'pe.2.htm': pe2Html })
    const refetch = createLiveRefetch(http, ENTRIES)

    await expect(refetch({ code: 'ZZ', sectionNumber: '1.01' })).rejects.toThrow(
      /No TLC manifest entry for code 'ZZ'/,
    )
  })

  it('throws when the requested section is not present in the parsed chapters', async () => {
    const http: HttpFetch = async () => zipResponse({ 'pe.2.htm': pe2Html })
    const refetch = createLiveRefetch(http, ENTRIES)

    await expect(refetch({ code: 'PE', sectionNumber: '99.99' })).rejects.toThrow(
      /section PE 99\.99 not found at the official source/,
    )
  })
})
