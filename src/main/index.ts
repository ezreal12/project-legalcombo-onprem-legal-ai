import { app, BrowserWindow, dialog } from 'electron'
import { join } from 'node:path'
import { createMainWindowOptions } from '../shared/windowConfig'
import { resolveRendererTarget } from '../shared/rendererTarget'
import { registerDisclaimerIpc } from './ipc/disclaimerIpc'
import { registerInstallHardwareIpc } from './ipc/installHardwareIpc'
import { bootstrap, type EncryptionCore } from './bootstrap'

/** Held only so the DEK can be scrubbed from memory on shutdown. */
let encryptionCore: EncryptionCore | undefined

function createWindow(): void {
  const win = new BrowserWindow(
    createMainWindowOptions({ preloadPath: join(__dirname, '../preload/index.js') }),
  )

  win.on('ready-to-show', () => win.show())

  const target = resolveRendererTarget({
    devServerUrl: process.env['ELECTRON_RENDERER_URL'],
    indexHtmlPath: join(__dirname, '../renderer/index.html'),
  })

  if (target.kind === 'url') void win.loadURL(target.url)
  else void win.loadFile(target.path)
}

app.whenReady().then(async () => {
  // Bring the DR-004 encryption core online before showing UI. FAILS CLOSED:
  // bootstrap() propagates any init failure (corrupted envelope, unavailable
  // KEK, rejected SQLCipher key, migration error) rather than swallowing it —
  // the app must never open an unencrypted-equivalent window silently.
  try {
    encryptionCore = await bootstrap()
  } catch (error) {
    console.error(
      '[main] encryption core initialization failed - refusing to start unencrypted:',
      error,
    )
    dialog.showErrorBox(
      'LegalCombo cannot start',
      'The encrypted local data store could not be initialized, so LegalCombo cannot start ' +
        'safely. Please contact support if this problem persists.',
    )
    app.quit()
    return
  }

  registerDisclaimerIpc()
  registerInstallHardwareIpc()
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  // Scrub the raw DEK from memory now that the encrypted store is done with it.
  encryptionCore?.dek.fill(0)
  encryptionCore = undefined
  if (process.platform !== 'darwin') app.quit()
})
