import { ipcMain } from 'electron'
import { readDisclaimerState, acknowledgeDisclaimer } from '../disclaimerStore'

/** IPC channel names for the disclaimer gate (shared contract with the preload bridge). */
export const DISCLAIMER_GET_CHANNEL = 'disclaimer:get'
export const DISCLAIMER_ACKNOWLEDGE_CHANNEL = 'disclaimer:acknowledge'

/** Register the disclaimer IPC handlers. Call once inside `app.whenReady()`. */
export function registerDisclaimerIpc(): void {
  ipcMain.handle(DISCLAIMER_GET_CHANNEL, () => readDisclaimerState())
  ipcMain.handle(DISCLAIMER_ACKNOWLEDGE_CHANNEL, () => acknowledgeDisclaimer())
}
