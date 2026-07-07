import { describe, it, expect } from 'vitest'
import { runIngestion } from '../../src/main/ingestion/statutes/pipeline'
import type { HttpFetch } from '../../src/main/ingestion/statutes/download'

const live = Boolean(process.env.RUN_LIVE_INGEST)
const liveHttp: HttpFetch = (url) => fetch(url)

// Opt-in full-31 coverage check: downloads and parses every code, asserts each
// yields >=1 section, and prints the code -> sectionCount table as the "육안 확인"
// (visual confirmation) evidence for the acceptance criterion.
describe.skipIf(!live)('live 31-code coverage (RUN_LIVE_INGEST=1)', () => {
  it('parses at least one section for every one of the 31 codes', async () => {
    const { coverage } = await runIngestion(liveHttp)

    for (const c of coverage) console.log(`${c.code}\t${c.sectionCount}`)

    expect(coverage).toHaveLength(31)
    expect(coverage.every((c) => c.sectionCount >= 1)).toBe(true)
  })
})
