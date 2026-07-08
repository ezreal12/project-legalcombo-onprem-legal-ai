import { test, expect, _electron as electron, type ElectronApplication } from '@playwright/test'
import { mkdtempSync, existsSync, readFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isSafeStorageAvailable } from './support/isSafeStorageAvailable'

const MAIN = join(__dirname, '../../out/main/index.js')

const WHITELIST_KEYS = [
  'timestamp',
  'level',
  'source',
  'message',
  'stack',
  'appVersion',
  'osVersion',
  'hardwareTier',
].sort()

// Fields that must NEVER appear in a log record (matter/query data).
const FORBIDDEN_KEYS = ['queryText', 'responseText', 'matterId', 'userId']

let app: ElectronApplication | undefined

test.afterEach(async () => {
  // The fail-closed path blocks the main process in a native error dialog, so a graceful
  // close() would hang — kill the underlying process directly, then close the handle.
  app?.process()?.kill('SIGKILL')
  await app?.close().catch(() => {})
  app = undefined
})

async function waitForFile(path: string, timeoutMs = 20_000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (existsSync(path) && readFileSync(path, 'utf8').length > 0) return
    await new Promise((r) => setTimeout(r, 200))
  }
  throw new Error(`Timed out waiting for ${path}`)
}

test.describe('local error log', () => {
  // Runs on hosts WITHOUT an OS credential store: bootstrap() fails closed, and the
  // pre-bootstrap main handler must have recorded that exception to the local log —
  // demonstrating AC1 (an exception is recorded) + AC2 (whitelisted, no matter data).
  test('an uncaught main-process exception is recorded to a whitelisted local log file', async () => {
    test.skip(
      isSafeStorageAvailable(),
      'this assertion exercises the fail-closed (no credential store) path',
    )

    const userData = mkdtempSync(join(tmpdir(), 'lc-errlog-e2e-'))
    app = await electron.launch({ args: [MAIN, `--user-data-dir=${userData}`] })

    const logFile = join(userData, 'logs', 'error.log')
    await waitForFile(logFile)

    const content = readFileSync(logFile, 'utf8')
    const line = content.trim().split('\n')[0]
    const record = JSON.parse(line)

    // AC1: a real exception was funneled through to disk.
    expect(record.source).toBe('main')
    expect(typeof record.message).toBe('string')
    expect(record.message.length).toBeGreaterThan(0)

    // AC2: the record carries ONLY whitelisted fields — no matter/query data.
    expect(Object.keys(record).sort()).toEqual(WHITELIST_KEYS)
    for (const forbidden of FORBIDDEN_KEYS) {
      expect(content).not.toContain(forbidden)
    }
  })

  // Runs only where a real credential store lets the app open a window. Exercises the
  // full "문제 신고하기" flow: keyboard-operable button, aria-live announcement, a zip is
  // produced, and — monitored via page.on('request') — ZERO network requests occur (AC3).
  test('clicking "문제 신고하기" produces a zip with zero network requests', async () => {
    test.skip(
      !isSafeStorageAvailable(),
      'OS credential store (safeStorage) unavailable on this host',
    )

    const userData = mkdtempSync(join(tmpdir(), 'lc-report-e2e-'))
    app = await electron.launch({ args: [MAIN, `--user-data-dir=${userData}`] })
    const page = await app.firstWindow()

    // Record every network request the renderer attempts during the whole flow.
    const requests: string[] = []
    page.on('request', (req) => requests.push(req.url()))

    // "문제 신고하기" is always-visible shell chrome (rendered alongside the install wizard,
    // not gated behind it — TASK-027), so it's reachable on a fresh launch with no interaction.
    const button = page.getByTestId('report-problem-button')
    await expect(button).toBeVisible()

    // Accessibility: reachable and operable by keyboard alone.
    await button.focus()
    await expect(button).toBeFocused()
    await page.keyboard.press('Enter')

    // aria-live status must announce a terminal (non-empty) outcome. Once it does, the
    // synchronous createReport IPC handler has already finished writing the zip.
    const status = page.getByTestId('report-problem-status')
    await expect(status).not.toHaveText('', { timeout: 15_000 })

    // AC3: a report zip was written locally...
    const reportsDir = join(userData, 'reports')
    const zips = existsSync(reportsDir)
      ? readdirSync(reportsDir).filter((f) => f.endsWith('.zip'))
      : []
    expect(zips.length).toBeGreaterThan(0)

    // ...and NOT a single network request was made during the process.
    const external = requests.filter((u) => !u.startsWith('devtools://'))
    expect(external).toEqual([])
  })
})
