import { describe, it, expect } from 'vitest'
import { buildErrorLogContext, readErrorLogContext } from '../../../src/main/errorLog/context'

describe('buildErrorLogContext', () => {
  it('derives the hardware tier from available memory', () => {
    const roomy = buildErrorLogContext({
      appVersion: '1.0.0',
      osVersion: 'Win 11',
      memory: { availableBytes: 64 * 1024 ** 3, totalBytes: 64 * 1024 ** 3 },
    })
    expect(roomy).toMatchObject({ appVersion: '1.0.0', osVersion: 'Win 11' })
    expect(roomy.hardwareTier).not.toBe('insufficient')

    const starved = buildErrorLogContext({
      appVersion: '1.0.0',
      osVersion: 'Win 11',
      memory: { availableBytes: 128 * 1024 ** 2, totalBytes: 1024 ** 3 },
    })
    expect(starved.hardwareTier).toBe('insufficient')
  })
})

describe('readErrorLogContext', () => {
  it('reads the app version from the injected app and returns a complete context', () => {
    const ctx = readErrorLogContext({ getVersion: () => '3.1.4' })
    expect(ctx.appVersion).toBe('3.1.4')
    expect(typeof ctx.osVersion).toBe('string')
    expect(ctx.osVersion.length).toBeGreaterThan(0)
    expect(typeof ctx.hardwareTier).toBe('string')
  })
})
