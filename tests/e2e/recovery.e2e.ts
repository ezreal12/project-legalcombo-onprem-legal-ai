import { test, expect, _electron as electron, type ElectronApplication } from '@playwright/test'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isSafeStorageAvailable } from './support/isSafeStorageAvailable'
import { seedCorpusComplete, seedDisclaimerAcknowledged } from './support/installWizardSupport'

const MAIN = join(__dirname, '../../out/main/index.js')

let userDataDir: string
let app: ElectronApplication | undefined

function launch(): Promise<ElectronApplication> {
  return electron.launch({ args: [MAIN, `--user-data-dir=${userDataDir}`] })
}

/**
 * Seed hardware/model/corpus (①-③) and disclaimer (④) as already satisfied, so
 * {@link computeInitialStep} resumes the wizard directly at recovery (⑤) on launch — the
 * real relaunch-resume path an interrupted install goes through, without needing the live
 * network corpus download or a bundled multi-GB GGUF in this CI-safe lane.
 */
function seedThroughDisclaimer(): void {
  seedCorpusComplete(userDataDir)
  seedDisclaimerAcknowledged(userDataDir)
}

function envelopeText(): string {
  return readFileSync(join(userDataDir, 'envelope.json'), 'utf8')
}

test.beforeEach(() => {
  userDataDir = mkdtempSync(join(tmpdir(), 'lc-e2e-recovery-'))
})

test.afterEach(async () => {
  await app?.close()
  app = undefined
  rmSync(userDataDir, { recursive: true, force: true })
})

// The recovery flow needs a live DEK, which requires the encryption core to come
// up — only possible where safeStorage is available. Guard BEFORE launch: with
// safeStorage unavailable, bootstrap() fails closed and no window ever opens, so
// firstWindow() would hang for the whole timeout. Authoritative verification runs
// on the Windows target (M1 packaging spike).
test('first run issues, displays, and never persists the recovery code; confirming advances to the offline-ready step', async () => {
  test.skip(!isSafeStorageAvailable(), 'OS credential store (safeStorage) unavailable on this host')
  seedThroughDisclaimer()

  app = await launch()
  const window = await app.firstWindow()

  // Wizard resumes directly at recovery (⑤): the one-time recovery code is displayed in an
  // accessible dialog, with initial focus on the sole control so it is reachable by keyboard alone.
  const saved = window.getByRole('button', { name: 'I have saved it' })
  await expect(saved).toBeVisible({ timeout: 10_000 })
  await expect(saved).toBeFocused()
  const codeValue = window.getByTestId('recovery-code-value')
  await expect(codeValue).toBeVisible()
  const code = (await codeValue.textContent())?.trim() ?? ''
  expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){5}$/)

  // The slot is persisted, but the plaintext code is NOT (acceptance #1).
  const persisted = envelopeText()
  expect(persisted).toContain('recovery-code')
  expect(persisted).not.toContain(code)
  expect(persisted).not.toContain(code.replace(/-/g, ''))

  // Advance to confirmation.
  await saved.click()
  const input = window.getByTestId('recovery-code-input')
  await expect(input).toBeVisible()
  await expect(input).toBeFocused()

  // Wrong code → clear, screen-reader-announced error (acceptance #3).
  await input.fill('ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ')
  await window.getByTestId('recovery-confirm').click()
  const error = window.getByTestId('recovery-error')
  await expect(error).toHaveText(/incorrect|recovery code/i)
  await expect(error).toHaveAttribute('aria-live', 'assertive')

  // Correct code → recovery (⑤) is done; the wizard advances to the final offline-ready
  // step (⑥), not straight to the main app (TASK-027 added that confirmation step after ⑤).
  await input.fill(code)
  await window.getByTestId('recovery-confirm').click()
  await expect(window.getByTestId('recovery-code-input')).toHaveCount(0)
  const offlineStep = window.getByTestId('offline-ready-step')
  await expect(offlineStep).toBeVisible()
  await expect(window.getByTestId('main-content')).toHaveCount(0)

  // Finishing the wizard from there reveals the main app.
  await window.getByTestId('offline-finish').click()
  await expect(window.getByTestId('main-content')).toBeVisible()
})

test('a recovery code is issued only once — a relaunch shows no setup overlay', async () => {
  test.skip(!isSafeStorageAvailable(), 'OS credential store (safeStorage) unavailable on this host')
  seedThroughDisclaimer()

  app = await launch()
  const first = await app.firstWindow()
  await expect(first.getByTestId('recovery-code-value')).toBeVisible({ timeout: 10_000 })
  const issuedWrapped = JSON.parse(envelopeText()) as {
    slots: Array<{ slotId: string; wrappedDekB64: string }>
  }
  await app.close()

  // Relaunch: hardware/model/corpus/disclaimer remain seeded/persisted, and recovery was
  // already issued (the code is persisted the moment it's generated, before confirmation) —
  // so onboarding is complete and the one-time code is never re-shown.
  app = await launch()
  const second = await app.firstWindow()
  await expect(second.getByTestId('main-content')).toBeVisible()
  await expect(second.getByTestId('recovery-code-value')).toHaveCount(0)

  const relaunchWrapped = (JSON.parse(envelopeText()) as typeof issuedWrapped).slots.find(
    (s) => s.slotId === 'recovery-code',
  )
  const original = issuedWrapped.slots.find((s) => s.slotId === 'recovery-code')
  expect(relaunchWrapped?.wrappedDekB64).toBe(original?.wrappedDekB64)
})
