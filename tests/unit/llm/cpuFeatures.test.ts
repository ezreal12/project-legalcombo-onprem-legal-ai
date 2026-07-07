import { describe, expect, it } from 'vitest'
import { parseCpuInfo, resolveBuildTarget } from '../../../src/shared/llm/cpuFeatures'

describe('resolveBuildTarget', () => {
  it('selects the avx2 build when AVX2 is present', () => {
    expect(resolveBuildTarget({ avx2: true, source: 'cpuinfo' })).toBe('avx2')
  })

  it('selects the noavx2 build when AVX2 is absent', () => {
    expect(resolveBuildTarget({ avx2: false, source: 'cpuinfo' })).toBe('noavx2')
  })

  it('defaults to the safe noavx2 build when CPU features are unknown', () => {
    // Research §40: an AVX2-assumed build SIGILLs on the old-CPU target persona.
    expect(resolveBuildTarget({ avx2: false, source: 'unknown' })).toBe('noavx2')
  })
})

describe('parseCpuInfo', () => {
  it('detects AVX2 and AVX512 from a /proc/cpuinfo flags line', () => {
    const text = [
      'processor\t: 0',
      'model name\t: Test CPU',
      'flags\t\t: fpu vme de sse2 avx avx2 avx512f',
      '',
    ].join('\n')
    expect(parseCpuInfo(text)).toEqual({ avx2: true, avx512: true, source: 'cpuinfo' })
  })

  it('reports avx2 false when the flag is absent', () => {
    const text = 'flags\t\t: fpu vme de sse2 avx\n'
    expect(parseCpuInfo(text)).toMatchObject({ avx2: false, avx512: false, source: 'cpuinfo' })
  })

  it('returns unknown source when no flags line is present', () => {
    expect(parseCpuInfo('processor\t: 0\n')).toEqual({ avx2: false, source: 'unknown' })
  })
})
