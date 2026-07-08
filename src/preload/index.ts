import { contextBridge, ipcRenderer } from 'electron'
import {
  DISCLAIMER_GET_CHANNEL,
  DISCLAIMER_ACKNOWLEDGE_CHANNEL,
} from '../shared/disclaimerIpcChannels'
import { INSTALL_HARDWARE_DETECT_CHANNEL } from '../shared/installHardwareIpcChannels'
import { ERROR_LOG_RENDERER_CHANNEL, REPORT_CREATE_CHANNEL } from '../shared/errorLog/channels'
import {
  RECOVERY_STATUS_CHANNEL,
  RECOVERY_ISSUE_CHANNEL,
  RECOVERY_SUBMIT_CHANNEL,
  RECOVERY_UNLOCK_CHANNEL,
} from '../shared/recoveryIpcChannels'
import {
  MATTER_CREATE_CHANNEL,
  MATTER_LIST_CHANNEL,
  MATTER_DELETE_CHANNEL,
} from '../shared/matterIpcChannels'
import {
  CORPUS_GET_STATE_CHANNEL,
  CORPUS_START_CHANNEL,
  CORPUS_RETRY_CHANNEL,
  CORPUS_PROGRESS_CHANNEL,
  type CorpusProgress,
} from '../shared/corpusIpcChannels'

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
  recovery: {
    status: () => ipcRenderer.invoke(RECOVERY_STATUS_CHANNEL),
    issue: () => ipcRenderer.invoke(RECOVERY_ISSUE_CHANNEL),
    submit: (code: string) => ipcRenderer.invoke(RECOVERY_SUBMIT_CHANNEL, code),
    // Boot-time disaster recovery (DR-004 slot ②): unlike `submit`, success here
    // actually resumes the app into a running encryption core.
    unlock: (code: string) => ipcRenderer.invoke(RECOVERY_UNLOCK_CHANNEL, code),
  },
  matter: {
    create: (title: string) => ipcRenderer.invoke(MATTER_CREATE_CHANNEL, title),
    list: () => ipcRenderer.invoke(MATTER_LIST_CHANNEL),
    delete: (matterId: string) => ipcRenderer.invoke(MATTER_DELETE_CHANNEL, matterId),
  },
  corpus: {
    getState: () => ipcRenderer.invoke(CORPUS_GET_STATE_CHANNEL),
    start: () => ipcRenderer.invoke(CORPUS_START_CHANNEL),
    retry: () => ipcRenderer.invoke(CORPUS_RETRY_CHANNEL),
    // The app's only push channel: subscribe to the main→renderer progress stream and
    // return an unsubscribe so the renderer hook can detach on unmount (no leaked listeners).
    onProgress: (listener: (progress: CorpusProgress) => void) => {
      const handler = (_event: unknown, progress: CorpusProgress): void => listener(progress)
      ipcRenderer.on(CORPUS_PROGRESS_CHANNEL, handler)
      return () => ipcRenderer.removeListener(CORPUS_PROGRESS_CHANNEL, handler)
    },
  },
})
