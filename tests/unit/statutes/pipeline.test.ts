import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { zipSync, strToU8 } from 'fflate'
import { runIngestion } from '../../../src/main/ingestion/statutes/pipeline'
import type { HttpFetch, HttpResponse } from '../../../src/main/ingestion/statutes/download'
import { parseManifest } from '../../../src/main/ingestion/statutes/manifest'

const here = dirname(fileURLToPath(import.meta.url))
const rawManifest = JSON.parse(readFileSync(join(here, '../../fixtures/statutes/StatuteCodeDownloads.json'), 'utf8'))
const pe2Html = readFileSync(join(here, '../../fixtures/statutes/pe.2.htm'), 'utf8')

const zippedChapter = zipSync({ 'ch.2.htm': strToU8(pe2Html) })

// Fake HTTP: serves the real 31-code manifest, and returns the same one-chapter
// zip for every code's zip URL — deterministic and fully offline.
const http: HttpFetch = async (url): Promise<HttpResponse> => {
  if (url.endsWith('.json')) {
    return { ok: true, status: 200, json: async () => rawManifest, arrayBuffer: async () => new ArrayBuffer(0) }
  }
  return {
    ok: true,
    status: 200,
    json: async () => ({}),
    arrayBuffer: async () => zippedChapter.buffer.slice(zippedChapter.byteOffset, zippedChapter.byteOffset + zippedChapter.byteLength),
  }
}

describe('runIngestion', () => {
  it('covers all 31 codes with at least one parsed section each', async () => {
    const { coverage } = await runIngestion(http, { retrievedAt: '2026-07-07T00:00:00.000Z' })

    expect(coverage).toHaveLength(31)
    expect(coverage.every((c) => c.sectionCount >= 1)).toBe(true)
    expect(coverage.find((c) => c.code === 'I1')).toBeDefined()
  })

  it('emits common-format documents stamped with the injected retrieval time', async () => {
    const { documents } = await runIngestion(http, { retrievedAt: '2026-07-07T00:00:00.000Z' })

    const pe201 = documents.find((d) => d.id === 'statute-PE-2.01')
    expect(pe201).toBeDefined()
    expect(pe201?.catchline).toBe('PROOF BEYOND A REASONABLE DOUBT')
    expect(pe201?.corpusType).toBe('statute')
    expect(pe201?.provenance.retrievedAt).toBe('2026-07-07T00:00:00.000Z')
    expect(pe201?.provenance.downloadUrl).toBe('https://tcss.legis.texas.gov/resources/Zips/PE.htm.zip')
  })

  it('overlaps zip downloads instead of awaiting each code strictly one at a time', async () => {
    let inFlight = 0
    let maxInFlight = 0
    const trackedHttp: HttpFetch = async (url) => {
      if (url.endsWith('.json')) return http(url)
      inFlight++
      maxInFlight = Math.max(maxInFlight, inFlight)
      // Yield so other in-flight downloads get a chance to start before this
      // one resolves, mimicking real overlapping network I/O.
      await new Promise((resolve) => setTimeout(resolve, 1))
      inFlight--
      return http(url)
    }

    await runIngestion(trackedHttp, { retrievedAt: '2026-07-07T00:00:00.000Z' })

    expect(maxInFlight).toBeGreaterThan(1)
  })

  it('still produces one coverage entry per code, in manifest order, under concurrent downloads', async () => {
    const { coverage } = await runIngestion(http, { retrievedAt: '2026-07-07T00:00:00.000Z' })

    const expectedOrder = (rawManifest as { StatuteCode: Array<{ code: string }> }).StatuteCode.map(
      (row) => row.code,
    )
    expect(coverage.map((c) => c.code)).toEqual(expectedOrder)
  })

  it('invokes onCodeDocuments per code as it completes, so a caller can stream instead of waiting for the full corpus', async () => {
    const seenCodes: string[] = []
    let totalStreamed = 0
    const { documents, coverage } = await runIngestion(http, {
      retrievedAt: '2026-07-07T00:00:00.000Z',
      onCodeDocuments: (codeDocuments, codeCoverage) => {
        seenCodes.push(codeCoverage.code)
        totalStreamed += codeDocuments.length
        // Every document handed to the callback belongs to the code the
        // callback was invoked for — no cross-code leakage.
        expect(codeDocuments.every((d) => d.structure.code === codeCoverage.code)).toBe(true)
      },
    })

    expect(seenCodes.sort()).toEqual(coverage.map((c) => c.code).sort())
    // Once a caller opts into streaming, every document has already been
    // handed to it via the callback — runIngestion does not also retain a
    // second copy of the whole corpus in `documents` for the life of the
    // run. `totalStreamed` (what the callback saw) still accounts for every
    // parsed section, per `coverage`.
    expect(documents).toEqual([])
    expect(totalStreamed).toBe(coverage.reduce((sum, c) => sum + c.sectionCount, 0))
  })

  it('awaits a Promise returned from onCodeDocuments before starting the next code on that worker, capping in-flight callbacks at DOWNLOAD_CONCURRENCY', async () => {
    // Each callback "completes" only after a short delay, standing in for a
    // consumer (e.g. a bounded queue) that hasn't drained it yet. If
    // runIngestion truly awaits the callback before moving its worker on to
    // the next code, at most DOWNLOAD_CONCURRENCY (4) callbacks can be
    // unresolved at once. If it doesn't await (fire-and-forget), workers race
    // ahead and far more than 4 codes finish parsing — and so call the
    // callback — before any of the delayed callbacks resolve.
    let pending = 0
    let maxPending = 0

    await runIngestion(http, {
      retrievedAt: '2026-07-07T00:00:00.000Z',
      onCodeDocuments: () => {
        pending++
        maxPending = Math.max(maxPending, pending)
        return new Promise<void>((resolve) => {
          setTimeout(() => {
            pending--
            resolve()
          }, 5)
        })
      },
    })

    expect(maxPending).toBeLessThanOrEqual(4)
  })

  it('isolates a single failing code instead of aborting the whole run', async () => {
    const badCode = (rawManifest as { StatuteCode: Array<{ code: string; Html: string }> })
      .StatuteCode[0]
    // Anchor with a path-traversal payload that survives the bookmark
    // discriminator (it is followed by a real "Sec." head) and so trips the
    // section-number guard at finalize — i.e. a genuine per-code parse failure.
    const malformedHtml = `<html><body><pre>
      <p class="center" style="font-weight:bold;">EXAMPLE CODE</p>
      <p class="center" style="font-weight:bold;">CHAPTER 1. EXAMPLE</p>
      <p class="left"><a name="1.01/../etc"></a></p>
      <p class="left"><a>Sec. 1.01.  DEFINITIONS.</a>  Body text.</p>
    </pre></body></html>`
    const badZip = zipSync({ 'bad.1.htm': strToU8(malformedHtml) })
    const partialHttp: HttpFetch = async (url) => {
      if (url.endsWith('.json')) return http(url)
      if (url.endsWith(badCode.Html)) {
        return {
          ok: true,
          status: 200,
          json: async () => ({}),
          arrayBuffer: async () =>
            badZip.buffer.slice(badZip.byteOffset, badZip.byteOffset + badZip.byteLength),
        }
      }
      return http(url)
    }

    const { coverage, documents } = await runIngestion(partialHttp, {
      retrievedAt: '2026-07-07T00:00:00.000Z',
    })

    expect(coverage).toHaveLength(31)
    const bad = coverage.find((c) => c.code === badCode.code)
    expect(bad?.sectionCount).toBe(0)
    expect(bad?.error).toMatch(/section anchor/i)
    // The other 30 codes parse normally, unaffected by the one failure.
    const others = coverage.filter((c) => c.code !== badCode.code)
    expect(others.every((c) => c.sectionCount >= 1)).toBe(true)
    // No partial/corrupt documents from the failed code leak into the output.
    expect(documents.some((d) => d.structure.code === badCode.code)).toBe(false)
  })

  it('skips its own manifest fetch when the caller already fetched entries elsewhere', async () => {
    const entries = parseManifest(rawManifest).filter((e) => e.code === 'PE')
    let manifestFetches = 0
    const trackedHttp: HttpFetch = async (url) => {
      if (url.endsWith('.json')) manifestFetches++
      return http(url)
    }

    const { coverage } = await runIngestion(trackedHttp, {
      retrievedAt: '2026-07-07T00:00:00.000Z',
      entries,
    })

    expect(manifestFetches).toBe(0)
    expect(coverage).toHaveLength(1)
    expect(coverage[0].code).toBe('PE')
  })
})
