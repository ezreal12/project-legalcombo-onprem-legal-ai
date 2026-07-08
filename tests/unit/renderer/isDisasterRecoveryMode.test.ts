import { describe, it, expect } from 'vitest'
import { isDisasterRecoveryMode } from '../../../src/renderer/src/recovery/isDisasterRecoveryMode'

describe('isDisasterRecoveryMode', () => {
  it('is true when the location search flags recovery=1 (main process routed here after bootstrap failure)', () => {
    expect(isDisasterRecoveryMode('?recovery=1')).toBe(true)
  })

  it('is false on a normal launch with no query string', () => {
    expect(isDisasterRecoveryMode('')).toBe(false)
  })

  it('is false for unrelated query params', () => {
    expect(isDisasterRecoveryMode('?foo=bar')).toBe(false)
  })

  it('is false when recovery is present but not "1"', () => {
    expect(isDisasterRecoveryMode('?recovery=0')).toBe(false)
  })
})
