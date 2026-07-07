import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import electronPath from 'electron'

const PROBE_SCRIPT = join(__dirname, 'safeStorageProbe.main.js')

/**
 * Whether Electron's `safeStorage` (OS credential store) is available in this
 * environment. Headless CI / WSL commonly have no OS keyring. Since
 * `bootstrap()` now fails closed (TASK-002), the real app never opens a
 * window when the encryption core can't initialize — so e2e tests that
 * depend on a real, working OS credential store must gate on this BEFORE
 * launching the full app, rather than waiting on `firstWindow()`, which
 * would otherwise hang for the full test timeout.
 */
export function isSafeStorageAvailable(): boolean {
  // The `electron` package's TypeScript types describe the in-process Electron
  // API, but requiring it from plain Node (as here) yields the path to the
  // Electron binary instead — see https://www.npmjs.com/package/electron.
  const result = spawnSync(electronPath as unknown as string, [PROBE_SCRIPT], {
    encoding: 'utf8',
    timeout: 15_000,
  })
  return result.stdout.trim() === 'true'
}
