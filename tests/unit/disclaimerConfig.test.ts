import { describe, it, expect } from 'vitest'
import {
  CONFIG_FILENAME,
  configFilePath,
  parseConfig,
  serializeConfig,
  isFirstRun,
  acknowledge,
  gateStatus,
} from '../../src/shared/disclaimerConfig'

describe('configFilePath', () => {
  it('joins the user data dir with the canonical config filename', () => {
    expect(configFilePath('/x/userData')).toBe(`/x/userData/${CONFIG_FILENAME}`)
  })
})

describe('parseConfig (tolerant of missing/corrupt input → first run)', () => {
  it('treats null (no file yet) as a first-run, not-acknowledged state', () => {
    const state = parseConfig(null)
    expect(isFirstRun(state)).toBe(true)
    expect(gateStatus(state)).toBe('required')
  })

  it('treats non-JSON garbage as first-run without throwing', () => {
    const state = parseConfig('not json at all')
    expect(isFirstRun(state)).toBe(true)
    expect(gateStatus(state)).toBe('required')
  })

  it('treats an empty object as first-run without throwing', () => {
    const state = parseConfig('{}')
    expect(isFirstRun(state)).toBe(true)
    expect(gateStatus(state)).toBe('required')
  })

  it('treats a JSON value with a non-boolean acknowledged field as first-run', () => {
    const state = parseConfig('{"acknowledged":"yes"}')
    expect(isFirstRun(state)).toBe(true)
    expect(gateStatus(state)).toBe('required')
  })

  it('parses a previously-acknowledged config as acknowledged', () => {
    const state = parseConfig('{"acknowledged":true,"acknowledgedAt":"2026-07-07T00:00:00.000Z"}')
    expect(isFirstRun(state)).toBe(false)
    expect(gateStatus(state)).toBe('acknowledged')
  })
})

describe('acknowledge', () => {
  it('marks the state acknowledged and records the timestamp', () => {
    const now = new Date('2026-07-07T12:34:56.000Z')
    const next = acknowledge(parseConfig(null), now)

    expect(next.acknowledged).toBe(true)
    expect(next.acknowledgedAt).toBe('2026-07-07T12:34:56.000Z')
    expect(gateStatus(next)).toBe('acknowledged')
    expect(isFirstRun(next)).toBe(false)
  })

  it('does not mutate the input state (returns a new object)', () => {
    const original = parseConfig(null)
    acknowledge(original, new Date('2026-07-07T12:34:56.000Z'))
    expect(original.acknowledged).toBe(false)
  })
})

describe('serializeConfig / parseConfig round-trip', () => {
  it('preserves the acknowledged state through serialize → parse', () => {
    const acknowledged = acknowledge(parseConfig(null), new Date('2026-07-07T12:34:56.000Z'))
    const roundTripped = parseConfig(serializeConfig(acknowledged))

    expect(roundTripped).toEqual(acknowledged)
    expect(gateStatus(roundTripped)).toBe('acknowledged')
  })
})

describe('gateStatus', () => {
  it('blocks (required) when not acknowledged and allows (acknowledged) once acknowledged', () => {
    expect(gateStatus({ acknowledged: false, acknowledgedAt: null })).toBe('required')
    expect(gateStatus({ acknowledged: true, acknowledgedAt: '2026-07-07T00:00:00.000Z' })).toBe(
      'acknowledged',
    )
  })
})
