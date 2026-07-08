import { test, expect, _electron as electron, type ElectronApplication } from '@playwright/test'
import { join } from 'node:path'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { seedCorpusComplete } from './support/installWizardSupport'

const MAIN_PATH = join(__dirname, '../../out/main/index.js')

const launched: ElectronApplication[] = []

function freshUserDataDir(): string {
  return mkdtempSync(join(tmpdir(), 'legalcombo-disclaimer-'))
}

async function launch(userDataDir: string): Promise<ElectronApplication> {
  const app = await electron.launch({ args: [MAIN_PATH, `--user-data-dir=${userDataDir}`] })
  launched.push(app)
  return app
}

/**
 * Reach the disclaimer step (④) directly without walking hardware/model/corpus (①-③):
 * seeding `corpusComplete` makes {@link computeInitialStep} resume the wizard at 'disclaimer'
 * on launch, per the same relaunch-resume logic a real interrupted install goes through.
 */
async function launchAtDisclaimerStep(userDataDir: string): Promise<ElectronApplication> {
  seedCorpusComplete(userDataDir)
  return launch(userDataDir)
}

test.afterEach(async () => {
  await Promise.all(launched.splice(0).map((a) => a.close()))
})

// TASK-027 moved the legal disclaimer from a launch-blocking gate to wizard step ④ (after
// hardware/model/corpus), reached here via seeding rather than walking the earlier steps.
test('the disclaimer step is an accessible dialog, reached in its ④ sequence position', async () => {
  const app = await launchAtDisclaimerStep(freshUserDataDir())
  const window = await app.firstWindow()

  const dialog = window.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog).toHaveAttribute('aria-modal', 'true')
  await expect(window.getByTestId('wizard-transition')).toContainText('단계 4/6')
  // Not yet onboarded: the main app content is not mounted while the wizard is in progress.
  await expect(window.getByTestId('main-content')).toHaveCount(0)
})

test('screen readers recognize the dialog and can read its title and body', async () => {
  const app = await launchAtDisclaimerStep(freshUserDataDir())
  const window = await app.firstWindow()

  const dialog = window.getByRole('dialog')
  await expect(dialog).toBeVisible()
  // getByRole('dialog') resolving proves it is exposed as a dialog to the a11y tree.
  await expect(dialog).toContainText('Not Legal Advice')
  await expect(dialog).toContainText('licensed attorney')
})

test('the only interactive control is the acknowledge button — no identity/self-attestation elements', async () => {
  const app = await launchAtDisclaimerStep(freshUserDataDir())
  const window = await app.firstWindow()

  await expect(window.getByRole('dialog')).toBeVisible()
  // No checkbox self-attestation, no text/credential input anywhere in the live dialog.
  await expect(window.getByRole('checkbox')).toHaveCount(0)
  await expect(window.getByRole('textbox')).toHaveCount(0)
  await expect(window.getByRole('button')).toHaveCount(1)
  await expect(window.getByRole('button', { name: 'I understand' })).toBeVisible()
})

test('keyboard only: initial focus on acknowledge, focus is trapped, Enter advances to the next step', async () => {
  const app = await launchAtDisclaimerStep(freshUserDataDir())
  const window = await app.firstWindow()

  const acknowledge = window.getByRole('button', { name: 'I understand' })
  await expect(acknowledge).toBeVisible()
  // Initial focus lands on the sole control so a single Enter acknowledges.
  await expect(acknowledge).toBeFocused()

  // Focus trap: Tab / Shift+Tab keep focus inside the dialog (here, on the only focusable).
  await window.keyboard.press('Tab')
  await expect(acknowledge).toBeFocused()
  await window.keyboard.press('Shift+Tab')
  await expect(acknowledge).toBeFocused()

  await window.keyboard.press('Enter')
  await expect(window.getByRole('dialog', { name: 'Not Legal Advice' })).toHaveCount(0)

  // Disclaimer is a forward-only wizard step: acknowledging advances straight to recovery (⑤),
  // never to the main app directly, and focus lands on that dialog's own sole control.
  const saved = window.getByRole('button', { name: 'I have saved it' })
  await expect(saved).toBeVisible({ timeout: 10_000 })
  await expect(saved).toBeFocused()
  await expect(window.getByTestId('main-content')).toHaveCount(0)
})

test('Esc is a no-op and does not skip the step', async () => {
  const app = await launchAtDisclaimerStep(freshUserDataDir())
  const window = await app.firstWindow()

  await expect(window.getByRole('dialog')).toBeVisible()
  await window.keyboard.press('Escape')

  // Still on this step: dialog remains, content is still not mounted.
  await expect(window.getByRole('dialog')).toBeVisible()
  await expect(window.getByTestId('main-content')).toHaveCount(0)
})

test('acknowledgement persists across a restart — the wizard resumes past the disclaimer step', async () => {
  const userDataDir = freshUserDataDir()

  const first = await launchAtDisclaimerStep(userDataDir)
  const firstWindow = await first.firstWindow()
  await firstWindow.getByRole('button', { name: 'I understand' }).click()
  await expect(firstWindow.getByRole('button', { name: 'I have saved it' })).toBeVisible({
    timeout: 10_000,
  })
  await first.close()
  launched.splice(launched.indexOf(first), 1)

  // Relaunch with the same userData dir (corpus-complete seed + real disclaimer-ack write from
  // above both persist) → resumes at recovery (⑤), never re-showing the disclaimer dialog.
  const second = await launch(userDataDir)
  const secondWindow = await second.firstWindow()
  await expect(secondWindow.getByTestId('wizard-transition')).toContainText('단계 5/6')
  await expect(secondWindow.getByRole('dialog', { name: 'Not Legal Advice' })).toHaveCount(0)
})

test('a fresh user data dir at the disclaimer step re-shows the dialog (control for the persistence test)', async () => {
  const app = await launchAtDisclaimerStep(freshUserDataDir())
  const window = await app.firstWindow()

  await expect(window.getByRole('dialog')).toBeVisible()
  await expect(window.getByTestId('main-content')).toHaveCount(0)
})
