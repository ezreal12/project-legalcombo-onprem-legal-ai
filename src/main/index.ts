import { app, BrowserWindow } from 'electron'
import { join } from 'node:path'
import { createMainWindowOptions } from '../shared/windowConfig'
import { resolveRendererTarget } from '../shared/rendererTarget'
import { registerDisclaimerIpc } from './ipc/disclaimerIpc'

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

app.whenReady().then(() => {
  registerDisclaimerIpc()
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
