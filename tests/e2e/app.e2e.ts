import { test, expect, _electron as electron, type ElectronApplication } from '@playwright/test'
import { join } from 'node:path'

let app: ElectronApplication

test.afterEach(async () => {
  await app?.close()
})

test('main window opens and renders the app title', async () => {
  app = await electron.launch({ args: [join(__dirname, '../../out/main/index.js')] })
  const window = await app.firstWindow()
  await expect(window.getByTestId('app-title')).toBeVisible()
})
