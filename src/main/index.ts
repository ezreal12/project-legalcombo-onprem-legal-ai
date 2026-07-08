import { app, BrowserWindow, dialog, shell } from 'electron'
import { join } from 'node:path'
import { createMainWindowOptions } from '../shared/windowConfig'
import { resolveRendererTarget } from '../shared/rendererTarget'
import { registerDisclaimerIpc } from './ipc/disclaimerIpc'
import { registerInstallHardwareIpc } from './ipc/installHardwareIpc'
import { registerErrorLogIpc } from './ipc/errorLogIpc'
import { bootstrap, type EncryptionCore } from './bootstrap'
import { ErrorLogger } from './errorLog/errorLogger'
import { readErrorLogContext } from './errorLog/context'
import { installMainErrorHandlers } from './errorLog/exceptionHandlers'
import { createReportBundle } from './errorLog/reportBundle'
import { errorToEvent } from '../shared/errorLog/record'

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
  // TASK-005: bring the local, whitelisted error log online FIRST and install the main
  // global exception handlers BEFORE bootstrap(), so that even a fail-closed encryption
  // core failure is recorded. The error log is a deliberately plaintext, non-sensitive
  // store, separate from the encrypted audit DB, so it is safe to write pre-bootstrap.
  const userData = app.getPath('userData')
  const reportsDir = join(userData, 'reports')
  const context = readErrorLogContext(app)
  const logger = new ErrorLogger({ logDir: join(userData, 'logs'), context })
  installMainErrorHandlers(logger)

  // Bring the DR-004 encryption core online before showing UI. FAILS CLOSED:
  // bootstrap() propagates any init failure (corrupted envelope, unavailable
  // KEK, rejected SQLCipher key, migration error) rather than swallowing it —
  // the app must never open an unencrypted-equivalent window silently.
  try {
    encryptionCore = await bootstrap()
  } catch (error) {
    logger.log(errorToEvent(error), 'main')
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
  registerErrorLogIpc({
    // Renderer-forwarded errors are re-whitelisted here (source forced to 'renderer').
    logRendererError: (event) => logger.log(event, 'renderer'),
    createReport: () =>
      createReportBundle({
        reportsDir,
        logFiles: logger.existingLogFiles(),
        metadata: {
          appVersion: context.appVersion,
          osVersion: context.osVersion,
          hardwareTier: context.hardwareTier,
        },
      }),
    revealFile: (path) => shell.showItemInFolder(path),
  })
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
