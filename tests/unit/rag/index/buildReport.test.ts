import { describe, expect, it } from 'vitest'
import { PeakRssSampler } from '../../../../src/main/rag/index/buildReport'

describe('PeakRssSampler', () => {
  it('starts at zero before any sample is taken', () => {
    const sampler = new PeakRssSampler(() => ({ rss: 500 }))
    expect(sampler.peak).toBe(0)
  })

  it('captures the maximum RSS across samples, regardless of order', () => {
    const readings = [100, 300, 200, 250]
    let i = 0
    const sampler = new PeakRssSampler(() => ({ rss: readings[i++] }))

    sampler.sample()
    sampler.sample()
    sampler.sample()
    sampler.sample()

    expect(sampler.peak).toBe(300)
  })

  it('reflects a single sample immediately', () => {
    const sampler = new PeakRssSampler(() => ({ rss: 4242 }))
    sampler.sample()
    expect(sampler.peak).toBe(4242)
  })
})
