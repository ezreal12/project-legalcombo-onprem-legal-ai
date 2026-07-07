// Minimal Electron main script used only to probe safeStorage availability
// (see isSafeStorageAvailable.ts). Deliberately never opens a window, so it
// works even when the OS credential store is unavailable.
const { app, safeStorage } = require('electron')

app.whenReady().then(() => {
  process.stdout.write(String(safeStorage.isEncryptionAvailable()))
  app.exit(0)
})
