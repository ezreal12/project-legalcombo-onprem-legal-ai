import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync, existsSync, readFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, basename } from 'node:path'
import { unzipSync, strFromU8 } from 'fflate'
import http from 'node:http'
import https from 'node:https'
import net from 'node:net'
import { createReportBundle } from '../../../src/main/errorLog/reportBundle'

let workDir: string
let logDir: string
let reportsDir: string

const metadata = { appVersion: '2.0.0', osVersion: 'TestOS', hardwareTier: 'top-q4' }

beforeEach(() => {
  workDir = mkdtempSync(join(tmpdir(), 'lc-report-'))
  logDir = join(workDir, 'logs')
  reportsDir = join(workDir, 'reports')
})

afterEach(() => {
  rmSync(workDir, { recursive: true, force: true })
})

function seedLog(name: string, body: string): string {
  mkdirSync(logDir, { recursive: true })
  const p = join(logDir, name)
  writeFileSync(p, body, 'utf8')
  return p
}

describe('createReportBundle', () => {
  it('writes a timestamped zip containing the log files and a metadata.json', async () => {
    const f1 = seedLog('error.log', '{"message":"live"}\n')
    const f2 = seedLog('error.log.1', '{"message":"rotated"}\n')

    const { zipPath } = await createReportBundle({
      reportsDir,
      logFiles: [f1, f2],
      metadata,
      now: () => new Date('2026-07-08T09:08:07.000Z'),
    })

    expect(existsSync(zipPath)).toBe(true)
    expect(basename(zipPath)).toMatch(/^legalcombo-report-.*\.zip$/)
    // No ':' or '.' in the timestamp portion (safe Windows filename).
    expect(basename(zipPath)).not.toMatch(/[:]/)

    const entries = unzipSync(readFileSync(zipPath))
    expect(strFromU8(entries['error.log'])).toContain('live')
    expect(strFromU8(entries['error.log.1'])).toContain('rotated')
    const meta = JSON.parse(strFromU8(entries['metadata.json']))
    expect(meta).toMatchObject({ appVersion: '2.0.0', hardwareTier: 'top-q4' })
  })

  it('still produces a zip (with metadata) when there are no log files yet', async () => {
    const { zipPath } = await createReportBundle({ reportsDir, logFiles: [], metadata })
    const entries = unzipSync(readFileSync(zipPath))
    expect(Object.keys(entries)).toContain('metadata.json')
  })

  it('skips unreadable log paths instead of throwing', async () => {
    const good = seedLog('error.log', 'ok\n')
    const missing = join(logDir, 'error.log.9') // never created
    const { zipPath } = await createReportBundle({ reportsDir, logFiles: [good, missing], metadata })
    const entries = unzipSync(readFileSync(zipPath))
    expect(Object.keys(entries)).toContain('error.log')
    expect(Object.keys(entries)).not.toContain('error.log.9')
  })

  it('NO-NETWORK PROOF: makes zero network calls while bundling', async () => {
    const httpSpy = vi.spyOn(http, 'request')
    const httpsSpy = vi.spyOn(https, 'request')
    const netConnectSpy = vi.spyOn(net, 'connect')
    const netCreateSpy = vi.spyOn(net, 'createConnection')
    const fetchSpy = vi.fn()
    const originalFetch = globalThis.fetch
    globalThis.fetch = fetchSpy as unknown as typeof fetch

    try {
      const f1 = seedLog('error.log', '{"message":"x"}\n')
      await createReportBundle({ reportsDir, logFiles: [f1], metadata })

      expect(httpSpy).not.toHaveBeenCalled()
      expect(httpsSpy).not.toHaveBeenCalled()
      expect(netConnectSpy).not.toHaveBeenCalled()
      expect(netCreateSpy).not.toHaveBeenCalled()
      expect(fetchSpy).not.toHaveBeenCalled()
    } finally {
      globalThis.fetch = originalFetch
      httpSpy.mockRestore()
      httpsSpy.mockRestore()
      netConnectSpy.mockRestore()
      netCreateSpy.mockRestore()
    }
  })

  it('does not block the event loop synchronously — a timer fires while the bundle is being built', async () => {
    // Regression guard for the perf finding: createReportBundle must yield to the
    // event loop (real async I/O) rather than doing all work synchronously before
    // the returned promise's microtask queue is ever given a chance to run.
    const f1 = seedLog('error.log', '{"message":"x"}\n'.repeat(1000))
    let timerFired = false
    const timer = setTimeout(() => {
      timerFired = true
    }, 0)

    await createReportBundle({ reportsDir, logFiles: [f1], metadata })

    expect(timerFired).toBe(true)
    clearTimeout(timer)
  })
})
