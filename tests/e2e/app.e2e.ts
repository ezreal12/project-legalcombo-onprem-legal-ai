import { test, expect, _electron as electron, type ElectronApplication } from '@playwright/test'
import { join } from 'node:path'
import { isSafeStorageAvailable } from './support/isSafeStorageAvailable'

let app: ElectronApplication

test.afterEach(async () => {
  await app?.close()
})

test('main window opens and renders the app title', async () => {
  // bootstrap() fails closed (TASK-002): with no working OS credential store,
  // the app never opens a window at all, so this smoke test can only run
  // where a real credential store is available (see the M1 Windows spike).
  test.skip(!isSafeStorageAvailable(), 'OS credential store (safeStorage) unavailable on this host')

  app = await electron.launch({ args: [join(__dirname, '../../out/main/index.js')] })
  const window = await app.firstWindow()
  await expect(window.getByTestId('app-title')).toBeVisible()
})
