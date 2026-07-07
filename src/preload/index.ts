import { contextBridge, ipcRenderer } from 'electron'

/** Minimal, safe bridge that keeps contextIsolation meaningful. Expanded in later tasks. */
contextBridge.exposeInMainWorld('appShell', {
  ready: true,
  disclaimer: {
    get: () => ipcRenderer.invoke('disclaimer:get'),
    acknowledge: () => ipcRenderer.invoke('disclaimer:acknowledge'),
  },
})
