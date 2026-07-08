import { contextBridge, ipcRenderer } from 'electron'
import {
  DISCLAIMER_GET_CHANNEL,
  DISCLAIMER_ACKNOWLEDGE_CHANNEL,
} from '../shared/disclaimerIpcChannels'
import { INSTALL_HARDWARE_DETECT_CHANNEL } from '../shared/installHardwareIpcChannels'
import { ERROR_LOG_RENDERER_CHANNEL, REPORT_CREATE_CHANNEL } from '../shared/errorLog/channels'

/** Minimal, safe bridge that keeps contextIsolation meaningful. Expanded in later tasks. */
contextBridge.exposeInMainWorld('appShell', {
  ready: true,
  disclaimer: {
    get: () => ipcRenderer.invoke(DISCLAIMER_GET_CHANNEL),
    acknowledge: () => ipcRenderer.invoke(DISCLAIMER_ACKNOWLEDGE_CHANNEL),
  },
  install: {
    detectHardware: () => ipcRenderer.invoke(INSTALL_HARDWARE_DETECT_CHANNEL),
  },
  errorLog: {
    // Fire-and-forget: forward a renderer-side error for whitelisted logging in main.
    reportError: (event: { level: 'error'; message: string; stack: string | null }) =>
      ipcRenderer.send(ERROR_LOG_RENDERER_CHANNEL, event),
    // Build the local support zip and reveal it; resolves with the outcome for aria-live.
    createReport: () => ipcRenderer.invoke(REPORT_CREATE_CHANNEL),
  },
})
