import { ipcMain } from 'electron'
import { readDisclaimerState, acknowledgeDisclaimer } from '../disclaimerStore'
import {
  DISCLAIMER_GET_CHANNEL,
  DISCLAIMER_ACKNOWLEDGE_CHANNEL,
} from '../../shared/disclaimerIpcChannels'

export { DISCLAIMER_GET_CHANNEL, DISCLAIMER_ACKNOWLEDGE_CHANNEL }

/** Register the disclaimer IPC handlers. Call once inside `app.whenReady()`. */
export function registerDisclaimerIpc(): void {
  ipcMain.handle(DISCLAIMER_GET_CHANNEL, () => readDisclaimerState())
  ipcMain.handle(DISCLAIMER_ACKNOWLEDGE_CHANNEL, () => acknowledgeDisclaimer())
}
