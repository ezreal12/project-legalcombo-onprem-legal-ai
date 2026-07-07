import { describe, it, expect } from 'vitest'
import {
  toLogRecord,
  serializeRecord,
  errorToEvent,
  isErrorLogMessage,
  ERROR_LOG_MESSAGE_KEY,
  MESSAGE_MAX_BYTES,
  STACK_MAX_BYTES,
  type TrustedContext,
} from '../../../src/shared/errorLog/record'

const trusted: TrustedContext = {
  source: 'main',
  appVersion: '1.2.3',
  osVersion: 'Windows 11 (10.0.22631)',
  hardwareTier: 'top-q5',
  timestamp: '2026-07-08T00:00:00.000Z',
}

describe('toLogRecord (constructive whitelist)', () => {
  it('reads only whitelisted event fields and stamps trusted context', () => {
    const record = toLogRecord({ level: 'warn', message: 'boom', stack: 'at foo' }, trusted)

    expect(record).toEqual({
      timestamp: '2026-07-08T00:00:00.000Z',
      level: 'warn',
      source: 'main',
      message: 'boom',
      stack: 'at foo',
      appVersion: '1.2.3',
      osVersion: 'Windows 11 (10.0.22631)',
      hardwareTier: 'top-q5',
    })
  })

  it('NEVER copies sensitive fields even when present on the input', () => {
    const record = toLogRecord(
      {
        message: 'query failed',
        stack: 'at db',
        queryText: 'SELECT * WHERE secret = SENSITIVE_QUERY_XYZ',
        responseText: 'RESPONSE_SECRET_ABC',
        matterId: 'MATTER-999',
        userId: 'USER-777',
      },
      trusted,
    )

    const serialized = serializeRecord(record)
    expect(serialized).not.toContain('SENSITIVE_QUERY_XYZ')
    expect(serialized).not.toContain('RESPONSE_SECRET_ABC')
    expect(serialized).not.toContain('MATTER-999')
    expect(serialized).not.toContain('USER-777')
    // The record object itself must have no such keys.
    expect(Object.keys(record).sort()).toEqual(
      ['appVersion', 'hardwareTier', 'level', 'message', 'osVersion', 'source', 'stack', 'timestamp'].sort(),
    )
  })

  it('never derives source/appVersion/osVersion/hardwareTier from the tainted event', () => {
    const record = toLogRecord(
      { message: 'x', source: 'renderer', appVersion: 'FAKE', osVersion: 'FAKE', hardwareTier: 'FAKE' },
      trusted,
    )
    expect(record.source).toBe('main')
    expect(record.appVersion).toBe('1.2.3')
    expect(record.osVersion).toBe('Windows 11 (10.0.22631)')
    expect(record.hardwareTier).toBe('top-q5')
  })

  it('defaults level to error and stack to null for a missing/garbage event', () => {
    expect(toLogRecord(undefined, trusted).level).toBe('error')
    expect(toLogRecord(undefined, trusted).stack).toBeNull()
    expect(toLogRecord({ message: 42 }, trusted).message).toBe('')
    expect(toLogRecord({ level: 'nonsense', message: 'm' }, trusted).level).toBe('error')
  })

  it('truncates oversized message/stack to the byte caps without splitting a multibyte char', () => {
    const bigMessage = '가'.repeat(MESSAGE_MAX_BYTES) // 3 bytes each
    const bigStack = 'x'.repeat(STACK_MAX_BYTES + 5000)
    const record = toLogRecord({ message: bigMessage, stack: bigStack }, trusted)

    expect(Buffer.byteLength(record.message, 'utf8')).toBeLessThanOrEqual(MESSAGE_MAX_BYTES)
    expect(Buffer.byteLength(record.stack ?? '', 'utf8')).toBeLessThanOrEqual(STACK_MAX_BYTES)
    // No replacement character from a split multibyte sequence.
    expect(record.message).not.toContain('�')
  })
})

describe('serializeRecord', () => {
  it('produces a single-line NDJSON string with a trailing newline', () => {
    const line = serializeRecord(toLogRecord({ message: 'a\nb' }, trusted))
    expect(line.endsWith('\n')).toBe(true)
    expect(line.trimEnd().split('\n')).toHaveLength(1)
    expect(JSON.parse(line)).toMatchObject({ message: 'a\nb', level: 'error' })
  })
})

describe('errorToEvent', () => {
  it('extracts message and stack from an Error', () => {
    const err = new Error('kaboom')
    const event = errorToEvent(err)
    expect(event.message).toBe('kaboom')
    expect(typeof event.stack).toBe('string')
    expect(event.level).toBe('error')
  })

  it('stringifies a non-Error rejection reason', () => {
    expect(errorToEvent('plain string reason').message).toBe('plain string reason')
    expect(errorToEvent({ weird: true }).message).toContain('weird')
  })
})

describe('isErrorLogMessage', () => {
  it('recognizes a tagged cross-process error message', () => {
    expect(isErrorLogMessage({ [ERROR_LOG_MESSAGE_KEY]: { message: 'x' } })).toBe(true)
  })
  it('rejects anything else', () => {
    expect(isErrorLogMessage(null)).toBe(false)
    expect(isErrorLogMessage({ other: 1 })).toBe(false)
    expect(isErrorLogMessage('string')).toBe(false)
  })
})
