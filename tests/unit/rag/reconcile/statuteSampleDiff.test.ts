import { describe, expect, it } from 'vitest'
import {
  diffStatuteSamples,
  type LocalSampleLookup,
  type RefetchSample,
  type RemoteSection,
  type StatuteSample,
} from '../../../../src/main/rag/reconcile/statuteSampleDiff'

const PE_201: StatuteSample = { code: 'PE', sectionNumber: '2.01' }

const REMOTE: RemoteSection = {
  catchline: 'PROOF BEYOND A REASONABLE DOUBT',
  text: 'All persons are presumed to be innocent.',
}

const refetchOk: RefetchSample = async () => REMOTE

describe('diffStatuteSamples', () => {
  it('reports a match when the local snapshot equals the freshly re-fetched section', async () => {
    const local: LocalSampleLookup = () => ({ ...REMOTE })

    const result = await diffStatuteSamples([PE_201], local, refetchOk)

    expect(result.verdict).toBe('pass')
    expect(result.diffs).toHaveLength(1)
    expect(result.diffs[0].status).toBe('match')
    expect(result.failures).toEqual([])
  })

  it('fails with missing-local when the local snapshot has dropped the section (corrupted mirror)', async () => {
    const local: LocalSampleLookup = () => null

    const result = await diffStatuteSamples([PE_201], local, refetchOk)

    expect(result.verdict).toBe('fail')
    expect(result.diffs[0].status).toBe('missing-local')
    expect(result.failures.join(' ')).toContain('2.01')
  })

  it('fails with text-mismatch when the local text diverges from the official source', async () => {
    const local: LocalSampleLookup = () => ({ catchline: REMOTE.catchline, text: 'Something entirely different.' })

    const result = await diffStatuteSamples([PE_201], local, refetchOk)

    expect(result.verdict).toBe('fail')
    expect(result.diffs[0].status).toBe('text-mismatch')
  })

  it('treats a whitespace-only difference as a match (normalized before compare)', async () => {
    const local: LocalSampleLookup = () => ({
      catchline: '  PROOF   BEYOND A REASONABLE DOUBT ',
      text: 'All persons\n  are   presumed to be innocent.',
    })

    const result = await diffStatuteSamples([PE_201], local, refetchOk)

    expect(result.verdict).toBe('pass')
    expect(result.diffs[0].status).toBe('match')
  })

  it('fails with refetch-error when the official source cannot be re-fetched', async () => {
    const local: LocalSampleLookup = () => ({ ...REMOTE })
    const refetchBoom: RefetchSample = async () => {
      throw new Error('network down')
    }

    const result = await diffStatuteSamples([PE_201], local, refetchBoom)

    expect(result.verdict).toBe('fail')
    expect(result.diffs[0].status).toBe('refetch-error')
    expect(result.diffs[0].detail).toContain('network down')
  })

  it('aggregates a per-sample verdict across multiple samples', async () => {
    const samples: StatuteSample[] = [PE_201, { code: 'CP', sectionNumber: '1.07' }]
    const local: LocalSampleLookup = (s) => (s.code === 'PE' ? { ...REMOTE } : null)

    const result = await diffStatuteSamples(samples, local, refetchOk)

    expect(result.verdict).toBe('fail')
    expect(result.diffs.map((d) => d.status)).toEqual(['match', 'missing-local'])
    expect(result.failures).toHaveLength(1)
  })
})
