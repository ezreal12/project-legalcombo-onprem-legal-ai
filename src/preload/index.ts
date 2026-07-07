import { contextBridge } from 'electron'

/** Minimal, safe bridge that keeps contextIsolation meaningful. Expanded in later tasks. */
contextBridge.exposeInMainWorld('appShell', { ready: true } as const)
