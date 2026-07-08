import { test, expect, _electron as electron, type ElectronApplication } from '@playwright/test'
import { join } from 'node:path'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { seedBundledModels } from './support/installWizardSupport'

const MAIN_PATH = join(__dirname, '../../out/main/index.js')

const launched: ElectronApplication[] = []

function freshUserDataDir(): string {
  return mkdtempSync(join(tmpdir(), 'legalcombo-wizard-'))
}

async function launch(userDataDir: string): Promise<ElectronApplication> {
  const app = await electron.launch({ args: [MAIN_PATH, `--user-data-dir=${userDataDir}`] })
  launched.push(app)
  return app
}

test.afterEach(async () => {
  await Promise.all(launched.splice(0).map((a) => a.close()))
})

// AC: "6단계가 정확한 순서로 진행되며 임의 건너뛰기가 불가능하다" + "각 단계 실패 시 이전 단계로
// 안전하게 되돌아갈 수 있는 처리". The pure ordering/no-skip decisions are exhaustively covered at
// the unit level (tests/unit/renderer/wizardSteps.test.ts, useInstallWizard.test.tsx,
// InstallWizard.test.tsx) — this e2e exercises the same sequence against the REAL preload/IPC
// bridge, which those unit tests mock. It stops at the corpus step (③): the real download+index
// build needs network and lives in the RUN_LIVE_INGEST integration lane, mirroring
// corpusDownloadStep.e2e.ts.
test('walking forward from a fresh launch visits hardware → model → corpus in order, with Back available from each', async () => {
  const userDataDir = freshUserDataDir()
  seedBundledModels(userDataDir)
  const app = await launch(userDataDir)
  const window = await app.firstWindow()
  const next = window.getByTestId('wizard-next')

  // ① Hardware: first step, no Back control (nothing earlier to return to).
  await expect(window.getByTestId('hardware-detection-step')).toBeVisible()
  await expect(window.getByTestId('wizard-transition')).toContainText('단계 1/6')
  await expect(window.getByTestId('wizard-back')).toHaveCount(0)

  await expect(next).toBeEnabled({ timeout: 10_000 })
  await next.click()

  // ② Model: reachable, and Back returns cleanly to hardware.
  await expect(window.getByTestId('model-verification-step')).toBeVisible()
  await expect(window.getByTestId('wizard-transition')).toContainText('단계 2/6')
  await window.getByTestId('wizard-back').click()
  await expect(window.getByTestId('hardware-detection-step')).toBeVisible()
  await expect(window.getByTestId('wizard-transition')).toContainText('단계 1/6')

  // Forward again past model into corpus (③); Back from there returns to model.
  await expect(next).toBeEnabled({ timeout: 10_000 })
  await next.click()
  await expect(window.getByTestId('model-verification-step')).toBeVisible()
  await expect(next).toBeEnabled({ timeout: 10_000 })
  await next.click()

  const corpusStep = window.getByTestId('corpus-download-step')
  await expect(corpusStep).toBeVisible()
  await expect(window.getByTestId('wizard-transition')).toContainText('단계 3/6')
  await window.getByTestId('wizard-back').click()
  await expect(window.getByTestId('model-verification-step')).toBeVisible()
  await expect(window.getByTestId('wizard-transition')).toContainText('단계 2/6')
})

// AC: "'이번 릴리스는 텍사스 판례/법령만 포함'을 정보성 고지로 표시(접근 차단 아님)". Verifies the
// notice is present as non-blocking chrome (no dialog) across a real step transition, not just on
// the first paint — i.e. it is the wizard shell's, not a single step's.
test('the Texas-only scope notice is a persistent informational note, never a blocking dialog', async () => {
  const app = await launch(freshUserDataDir())
  const window = await app.firstWindow()

  const notice = window.getByTestId('wizard-scope-notice')
  await expect(notice).toBeVisible()
  await expect(notice).toHaveAttribute('role', 'note')
  await expect(notice).toContainText('텍사스')
  await expect(window.getByRole('dialog')).toHaveCount(0)

  const next = window.getByTestId('wizard-next')
  await expect(next).toBeEnabled({ timeout: 10_000 })
  await next.click()

  // Still present, unchanged, after moving to the model step — it never required interaction.
  await expect(window.getByTestId('model-verification-step')).toBeVisible()
  await expect(notice).toBeVisible()
  await expect(window.getByRole('dialog')).toHaveCount(0)
})
