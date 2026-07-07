import { test, expect, _electron as electron, type ElectronApplication } from '@playwright/test'
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const MAIN = join(__dirname, '../../out/main/index.js')

let userDataDir: string
let app: ElectronApplication | undefined

function launch(): Promise<ElectronApplication> {
  return electron.launch({ args: [MAIN, `--user-data-dir=${userDataDir}`] })
}

async function envelopePath(): Promise<string> {
  return join(userDataDir, 'envelope.json')
}

test.beforeEach(() => {
  userDataDir = mkdtempSync(join(tmpdir(), 'lc-e2e-enc-'))
})

test.afterEach(async () => {
  await app?.close()
  app = undefined
  rmSync(userDataDir, { recursive: true, force: true })
})

// The real OS-credential-store path only exists where safeStorage is available.
// On headless CI / WSL it is not — this test skips with a clear message, and the
// authoritative verification happens on the Windows target in the M1 spike.
test('first run creates the key envelope; relaunch auto-unwraps without a new slot', async () => {
  app = await launch()
  await app.firstWindow()

  const available = await app.evaluate(async ({ safeStorage }) =>
    safeStorage.isEncryptionAvailable(),
  )
  test.skip(!available, 'OS credential store (safeStorage) unavailable on this host')

  const envPath = await envelopePath()
  await expect
    .poll(() => existsSync(envPath), { timeout: 10_000 })
    .toBe(true)

  const firstEnvelope = JSON.parse(readFileSync(envPath, 'utf8')) as {
    slots: Array<{ slotId: string; wrappedDekB64: string }>
  }
  expect(firstEnvelope.slots).toHaveLength(1)
  expect(firstEnvelope.slots[0]?.slotId).toBe('os-credential-store')

  await app.close()

  // Relaunch with the SAME userData: must auto-unwrap (acceptance #2). The
  // envelope must be unchanged — no second slot, DEK not re-wrapped.
  app = await launch()
  await app.firstWindow()

  const secondEnvelope = JSON.parse(readFileSync(envPath, 'utf8')) as typeof firstEnvelope
  expect(secondEnvelope.slots).toHaveLength(1)
  expect(secondEnvelope.slots[0]?.wrappedDekB64).toBe(firstEnvelope.slots[0]?.wrappedDekB64)
})
