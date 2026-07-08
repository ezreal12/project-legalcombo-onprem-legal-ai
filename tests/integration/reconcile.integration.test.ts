import { describe, expect, it } from 'vitest'
import { fetchManifest, type HttpFetch } from '../../src/main/ingestion/statutes/download'
import {
  createLiveRefetch,
  diffStatuteSamples,
  type LocalSampleLookup,
  type LocalSection,
  type StatuteSample,
} from '../../src/main/rag/reconcile'

const live = Boolean(process.env.RUN_LIVE_INGEST)
const liveHttp: HttpFetch = (url) => fetch(url)

const key = (s: StatuteSample): string => `${s.code}\t${s.sectionNumber}`

// Opt-in: exercises the full reconcile remote path end-to-end over the real
// tcss.legis.texas.gov endpoints — download + unzip + parse + diff. Guarded so
// CI and the default unit suite never touch the network.
describe.skipIf(!live)('live reconciliation (RUN_LIVE_INGEST=1)', () => {
  it('passes on a faithful local snapshot and detects a dropped section', async () => {
    const entries = await fetchManifest(liveHttp)
    const refetch = createLiveRefetch(liveHttp, entries)
    const samples: StatuteSample[] = [{ code: 'PE', sectionNumber: '2.01' }]

    // Build a local snapshot from the same official parse, then reconcile it.
    const local = new Map<string, LocalSection>()
    for (const s of samples) local.set(key(s), await refetch(s))
    expect(local.get(key(samples[0]))?.catchline).toBe('PROOF BEYOND A REASONABLE DOUBT')

    const lookup: LocalSampleLookup = (s) => local.get(key(s)) ?? null
    const healthy = await diffStatuteSamples(samples, lookup, refetch)
    expect(healthy.verdict).toBe('pass')
    expect(healthy.diffs[0].status).toBe('match')

    // Deliberately corrupt the mirror: drop the sampled section entirely.
    local.clear()
    const corrupted = await diffStatuteSamples(samples, lookup, refetch)
    expect(corrupted.verdict).toBe('fail')
    expect(corrupted.diffs[0].status).toBe('missing-local')
  }, 600000)
})
