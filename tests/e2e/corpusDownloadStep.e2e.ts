import { test, expect, _electron as electron, type ElectronApplication } from '@playwright/test'
import { join } from 'node:path'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { seedBundledModels } from './support/installWizardSupport'

const MAIN_PATH = join(__dirname, '../../out/main/index.js')

const launched: ElectronApplication[] = []

function freshUserDataDir(): string {
  return mkdtempSync(join(tmpdir(), 'legalcombo-corpus-'))
}

async function launch(userDataDir: string): Promise<ElectronApplication> {
  const app = await electron.launch({ args: [MAIN_PATH, `--user-data-dir=${userDataDir}`] })
  launched.push(app)
  return app
}

test.afterEach(async () => {
  await Promise.all(launched.splice(0).map((a) => a.close()))
})

// AC: "설치 중 코퍼스 다운로드 진행률이 실시간으로 표시된다" + the a11y AC. Corpus download is step
// ③ of the DR-008 wizard (TASK-027), reached after hardware (①, auto) and model verification (②,
// seeded here since real bundled GGUFs aren't present in a CI temp profile). Actually driving the
// multi-GB download/index build requires network + the real embedding model, so the full pipeline
// lives in the RUN_LIVE_INGEST integration lane. This CI-safe e2e verifies the step is reached in
// its correct sequence position and renders in its initial (idle) state with an accessible start
// control; the streaming/percent/ETA/aria-live behaviour is covered deterministically by the unit
// tests (useCorpusDownload + CorpusDownloadStep).
test('once hardware and model steps are satisfied, the corpus step renders with an accessible start control', async () => {
  const userDataDir = freshUserDataDir()
  seedBundledModels(userDataDir)
  const app = await launch(userDataDir)
  const window = await app.firstWindow()

  // Hardware (①) auto-detects; advance to model (②).
  await expect(window.getByTestId('hardware-detection-step')).toBeVisible()
  const next = window.getByTestId('wizard-next')
  await expect(next).toBeEnabled({ timeout: 10_000 })
  await next.click()

  // Model (②) auto-verifies against the seeded placeholder GGUFs; advance to corpus (③).
  await expect(window.getByTestId('model-verification-step')).toBeVisible()
  await expect(next).toBeEnabled({ timeout: 10_000 })
  await next.click()

  const step = window.getByTestId('corpus-download-step')
  await expect(step).toBeVisible()
  await expect(window.getByTestId('wizard-transition')).toContainText('단계 3/6')
  // Fresh install with no prior corpus → idle, offering a labelled start control.
  const start = window.getByTestId('corpus-start')
  await expect(start).toBeVisible()
  await expect(start).toHaveText('다운로드 시작')
})

test('the corpus step is not reachable on a fresh launch — the wizard is still on the hardware step', async () => {
  const app = await launch(freshUserDataDir())
  const window = await app.firstWindow()

  await expect(window.getByTestId('hardware-detection-step')).toBeVisible()
  await expect(window.getByTestId('corpus-download-step')).toHaveCount(0)
})
