import { test, expect, _electron as electron, type ElectronApplication } from '@playwright/test'
import { join } from 'node:path'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'

const MAIN_PATH = join(__dirname, '../../out/main/index.js')

const launched: ElectronApplication[] = []

function freshUserDataDir(): string {
  return mkdtempSync(join(tmpdir(), 'legalcombo-hardware-'))
}

async function launch(userDataDir: string): Promise<ElectronApplication> {
  const app = await electron.launch({ args: [MAIN_PATH, `--user-data-dir=${userDataDir}`] })
  launched.push(app)
  return app
}

test.afterEach(async () => {
  await Promise.all(launched.splice(0).map((a) => a.close()))
})

// AC (a): "설치 마법사 실행 시 하드웨어 사양이 자동 감지되어 화면에 표시된다".
// Real-machine RAM/tier is nondeterministic here, so the e2e asserts the step auto-detects
// and *populates* the summary fields; deterministic tier correctness (upper/fallback) is
// covered by tests/unit/llm/installHardware.test.ts.
test('after passing the gate, the install step auto-detects and displays hardware specs', async () => {
  const app = await launch(freshUserDataDir())
  const window = await app.firstWindow()

  // Pass the first-run disclaimer gate to reveal the install content.
  await window.getByRole('button', { name: 'I understand' }).click()
  await expect(window.getByTestId('main-content')).toBeVisible()

  const step = window.getByTestId('hardware-detection-step')
  await expect(step).toBeVisible()

  // Detection resolves (the "detecting…" placeholder is replaced by the summary fields).
  const availableRam = window.getByTestId('hw-available-ram')
  await expect(availableRam).toBeVisible()
  // A populated RAM field always shows a GB figure.
  await expect(availableRam).toContainText('GB')
  await expect(window.getByTestId('hw-total-ram')).toContainText('GB')

  // AVX2 support and the selected model tier are both surfaced with non-empty labels.
  await expect(window.getByTestId('hw-avx2')).not.toBeEmpty()
  await expect(window.getByTestId('hw-tier')).not.toBeEmpty()
})

test('the install step is not reachable before the disclaimer gate is passed', async () => {
  const app = await launch(freshUserDataDir())
  const window = await app.firstWindow()

  await expect(window.getByRole('dialog')).toBeVisible()
  // Gate-required state still renders only the dialog — no install step leaks through.
  await expect(window.getByTestId('hardware-detection-step')).toHaveCount(0)
})
