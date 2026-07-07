import { test, expect, _electron as electron, type ElectronApplication } from '@playwright/test'
import { join } from 'node:path'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'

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

test.afterEach(async () => {
  await Promise.all(launched.splice(0).map((a) => a.close()))
})

test('first run blocks the app content behind an accessible dialog', async () => {
  const app = await launch(freshUserDataDir())
  const window = await app.firstWindow()

  const dialog = window.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog).toHaveAttribute('aria-modal', 'true')
  // Content region is not mounted while the gate is required.
  await expect(window.getByTestId('main-content')).toHaveCount(0)
})

test('screen readers recognize the dialog and can read its title and body', async () => {
  const app = await launch(freshUserDataDir())
  const window = await app.firstWindow()

  const dialog = window.getByRole('dialog')
  await expect(dialog).toBeVisible()
  // getByRole('dialog') resolving proves it is exposed as a dialog to the a11y tree.
  await expect(dialog).toContainText('Not Legal Advice')
  await expect(dialog).toContainText('licensed attorney')
})

test('the only interactive control is the acknowledge button — no identity/self-attestation elements', async () => {
  const app = await launch(freshUserDataDir())
  const window = await app.firstWindow()

  await expect(window.getByRole('dialog')).toBeVisible()
  // No checkbox self-attestation, no text/credential input anywhere in the live dialog.
  await expect(window.getByRole('checkbox')).toHaveCount(0)
  await expect(window.getByRole('textbox')).toHaveCount(0)
  await expect(window.getByRole('button')).toHaveCount(1)
  await expect(window.getByRole('button', { name: 'I understand' })).toBeVisible()
})

test('keyboard only: initial focus on acknowledge, focus is trapped, Enter passes the gate', async () => {
  const app = await launch(freshUserDataDir())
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
  await expect(window.getByRole('dialog')).toHaveCount(0)
  await expect(window.getByTestId('main-content')).toBeVisible()
  await expect(window.getByTestId('disclaimer-banner')).toBeVisible()
})

test('Esc is a no-op and does not bypass the gate', async () => {
  const app = await launch(freshUserDataDir())
  const window = await app.firstWindow()

  await expect(window.getByRole('dialog')).toBeVisible()
  await window.keyboard.press('Escape')

  // Still blocked: dialog remains, content is still not mounted.
  await expect(window.getByRole('dialog')).toBeVisible()
  await expect(window.getByTestId('main-content')).toHaveCount(0)
})

test('after acknowledging, focus returns to the revealed content region', async () => {
  const app = await launch(freshUserDataDir())
  const window = await app.firstWindow()

  await window.getByRole('button', { name: 'I understand' }).click()
  await expect(window.getByTestId('main-content')).toBeVisible()

  // Focus moves out of the (now-closed) dialog and into the revealed content region.
  await expect(window.getByTestId('main-content')).toBeFocused()
})

test('acknowledgement persists across a restart with the same user data dir', async () => {
  const userDataDir = freshUserDataDir()

  const first = await launch(userDataDir)
  const firstWindow = await first.firstWindow()
  await firstWindow.getByRole('button', { name: 'I understand' }).click()
  await expect(firstWindow.getByTestId('main-content')).toBeVisible()
  await first.close()
  launched.splice(launched.indexOf(first), 1)

  // Relaunch with the same userData dir → no re-prompt, content immediately available.
  const second = await launch(userDataDir)
  const secondWindow = await second.firstWindow()
  await expect(secondWindow.getByTestId('main-content')).toBeVisible()
  await expect(secondWindow.getByTestId('disclaimer-banner')).toBeVisible()
  await expect(secondWindow.getByRole('dialog')).toHaveCount(0)
})

test('a fresh user data dir re-shows the disclaimer (control for the persistence test)', async () => {
  const app = await launch(freshUserDataDir())
  const window = await app.firstWindow()

  await expect(window.getByRole('dialog')).toBeVisible()
  await expect(window.getByTestId('main-content')).toHaveCount(0)
})
