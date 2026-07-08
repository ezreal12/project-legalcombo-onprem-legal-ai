import { contextBridge, ipcRenderer } from 'electron'
import {
  DISCLAIMER_GET_CHANNEL,
  DISCLAIMER_ACKNOWLEDGE_CHANNEL,
} from '../shared/disclaimerIpcChannels'
import {
  RECOVERY_STATUS_CHANNEL,
  RECOVERY_ISSUE_CHANNEL,
  RECOVERY_SUBMIT_CHANNEL,
  RECOVERY_UNLOCK_CHANNEL,
} from '../shared/recoveryIpcChannels'

/** Minimal, safe bridge that keeps contextIsolation meaningful. Expanded in later tasks. */
contextBridge.exposeInMainWorld('appShell', {
  ready: true,
  disclaimer: {
    get: () => ipcRenderer.invoke(DISCLAIMER_GET_CHANNEL),
    acknowledge: () => ipcRenderer.invoke(DISCLAIMER_ACKNOWLEDGE_CHANNEL),
  },
  recovery: {
    status: () => ipcRenderer.invoke(RECOVERY_STATUS_CHANNEL),
    issue: () => ipcRenderer.invoke(RECOVERY_ISSUE_CHANNEL),
    submit: (code: string) => ipcRenderer.invoke(RECOVERY_SUBMIT_CHANNEL, code),
    // Boot-time disaster recovery (DR-004 slot ②): unlike `submit`, success here
    // actually resumes the app into a running encryption core.
    unlock: (code: string) => ipcRenderer.invoke(RECOVERY_UNLOCK_CHANNEL, code),
  },
})
