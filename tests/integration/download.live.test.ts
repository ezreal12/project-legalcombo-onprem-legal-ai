import { describe, it, expect } from 'vitest'
import { fetchManifest, downloadCodeZip, type HttpFetch } from '../../src/main/ingestion/statutes/download'
import { parseChapterHtml } from '../../src/main/ingestion/statutes/parse'

const live = Boolean(process.env.RUN_LIVE_INGEST)
const liveHttp: HttpFetch = (url) => fetch(url)

// Opt-in: exercises the real tcss.legis.texas.gov / statutes.capitol.texas.gov
// endpoints. Guarded so CI and the default unit suite never touch the network.
describe.skipIf(!live)('live TLC download (RUN_LIVE_INGEST=1)', () => {
  it('fetches the manifest, downloads the Penal Code, and parses 2.01 over the wire', async () => {
    const entries = await fetchManifest(liveHttp)
    expect(entries).toHaveLength(31)

    const pe = entries.find((e) => e.code === 'PE')
    expect(pe).toBeDefined()

    const chapters = await downloadCodeZip(pe!, liveHttp)
    const sections = parseChapterHtml(chapters['pe.2.htm'], { code: 'PE' })
    const s201 = sections.find((s) => s.sectionNumber === '2.01')

    expect(s201?.catchline).toBe('PROOF BEYOND A REASONABLE DOUBT')
  })
})
