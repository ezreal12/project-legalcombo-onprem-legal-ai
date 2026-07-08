import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, existsSync, readFileSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  ErrorLogger,
  LOG_FILE_NAME,
  MAX_ROTATED_FILES,
} from '../../../src/main/errorLog/errorLogger'

let logDir: string

const context = { appVersion: '9.9.9', osVersion: 'TestOS 1.0', hardwareTier: 'fallback-q4' }

function newLogger(overrides: Record<string, unknown> = {}): ErrorLogger {
  return new ErrorLogger({ logDir, context, ...overrides })
}

function logPath(name = LOG_FILE_NAME): string {
  return join(logDir, name)
}

beforeEach(() => {
  logDir = mkdtempSync(join(tmpdir(), 'lc-errlog-'))
})

afterEach(() => {
  rmSync(logDir, { recursive: true, force: true })
})

describe('ErrorLogger', () => {
  it('creates the log directory lazily and appends an NDJSON record', () => {
    const logger = newLogger({ now: () => new Date('2026-07-08T12:00:00.000Z') })

    logger.log({ message: 'boom', stack: 'at x' }, 'main')

    const content = readFileSync(logPath(), 'utf8')
    const record = JSON.parse(content.trim())
    expect(record).toMatchObject({
      message: 'boom',
      source: 'main',
      appVersion: '9.9.9',
      timestamp: '2026-07-08T12:00:00.000Z',
    })
  })

  it('WHITELIST PROOF: a query string passed to the logger never reaches disk', () => {
    const logger = newLogger()
    const SECRET = 'PLAINTIFF_QUERY_DO_NOT_LOG_4242'

    // Simulate a careless caller attaching matter data to the event object.
    logger.log(
      { message: 'search failed', queryText: SECRET, matterId: 'MATTER-ABC', responseText: SECRET },
      'renderer',
    )

    const bytes = readFileSync(logPath()) // read the raw on-disk bytes
    expect(bytes.includes(Buffer.from(SECRET))).toBe(false)
    expect(bytes.toString('utf8')).not.toContain('MATTER-ABC')
  })

  it('appends multiple records as separate lines', () => {
    const logger = newLogger()
    logger.log({ message: 'one' }, 'main')
    logger.log({ message: 'two' }, 'utility')

    const lines = readFileSync(logPath(), 'utf8').trim().split('\n')
    expect(lines).toHaveLength(2)
    expect(JSON.parse(lines[0]).message).toBe('one')
    expect(JSON.parse(lines[1]).source).toBe('utility')
  })

  it('rotates error.log -> error.log.1 once it reaches the size cap', () => {
    // Tiny cap so a couple of records force a rotation.
    const logger = newLogger({ maxFileBytes: 200 })

    // First record creates error.log.
    logger.log({ message: 'first-record-marker' }, 'main')
    expect(statSync(logPath()).size).toBeGreaterThan(0)

    // Push the file over the cap, then a further write triggers rotation.
    logger.log({ message: 'x'.repeat(400) }, 'main')
    logger.log({ message: 'after-rotation-marker' }, 'main')

    expect(existsSync(logPath('error.log.1'))).toBe(true)
    // The rotated file holds the earlier content; the live file holds the newest.
    expect(readFileSync(logPath(), 'utf8')).toContain('after-rotation-marker')
    expect(readFileSync(logPath('error.log.1'), 'utf8')).toContain('first-record-marker')
  })

  it('keeps at most MAX_ROTATED_FILES rotated files and drops the oldest', () => {
    const logger = newLogger({ maxFileBytes: 50 })

    // Each oversized write forces another rotation.
    for (let i = 0; i < MAX_ROTATED_FILES + 4; i += 1) {
      logger.log({ message: `rot-${i}-${'y'.repeat(80)}` }, 'main')
    }

    expect(existsSync(logPath(`error.log.${MAX_ROTATED_FILES}`))).toBe(true)
    expect(existsSync(logPath(`error.log.${MAX_ROTATED_FILES + 1}`))).toBe(false)
  })

  it('exposes the set of existing log file paths for bundling', () => {
    const logger = newLogger({ maxFileBytes: 50 })
    logger.log({ message: 'a'.repeat(80) }, 'main')
    logger.log({ message: 'b'.repeat(80) }, 'main')

    const files = logger.existingLogFiles()
    expect(files.length).toBeGreaterThanOrEqual(2)
    for (const f of files) expect(existsSync(f)).toBe(true)
  })

  it('PERF/DOS GUARD: rate-limits a burst so a runaway error loop cannot flood synchronous disk IO', () => {
    // Fixed clock: simulate 200 log() calls arriving within the same instant (a crash
    // loop / buggy renderer throwing in a tight loop), well beyond any reasonable burst.
    const logger = newLogger({ now: () => new Date('2026-07-08T12:00:00.000Z'), maxLogsPerWindow: 20 })

    for (let i = 0; i < 200; i += 1) {
      logger.log({ message: `burst-${i}` }, 'main')
    }

    const lines = readFileSync(logPath(), 'utf8').trim().split('\n')
    expect(lines.length).toBe(20)
  })

  it('resumes logging once the rate-limit window has passed', () => {
    let now = new Date('2026-07-08T12:00:00.000Z')
    const logger = newLogger({ now: () => now, maxLogsPerWindow: 5, rateLimitWindowMs: 1000 })

    for (let i = 0; i < 10; i += 1) logger.log({ message: `first-window-${i}` }, 'main')
    expect(readFileSync(logPath(), 'utf8').trim().split('\n')).toHaveLength(5)

    // Advance well past the window so the limiter resets.
    now = new Date('2026-07-08T12:00:02.000Z')
    logger.log({ message: 'after-window' }, 'main')

    const lines = readFileSync(logPath(), 'utf8').trim().split('\n')
    expect(lines).toHaveLength(6)
    expect(JSON.parse(lines[5]).message).toBe('after-window')
  })
})
