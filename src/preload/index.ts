import { contextBridge, ipcRenderer } from 'electron'
import {
  DISCLAIMER_GET_CHANNEL,
  DISCLAIMER_ACKNOWLEDGE_CHANNEL,
} from '../shared/disclaimerIpcChannels'
import { INSTALL_HARDWARE_DETECT_CHANNEL } from '../shared/installHardwareIpcChannels'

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
})
