import type { BrowserWindowConstructorOptions } from 'electron'

export interface WindowConfigInput {
  preloadPath: string
  width?: number
  height?: number
}

/** Security-hardened defaults for the main window (contextIsolation on, node off, sandboxed). */
export function createMainWindowOptions(input: WindowConfigInput): BrowserWindowConstructorOptions {
  return {
    width: input.width ?? 1280,
    height: input.height ?? 800,
    show: false, // shown on 'ready-to-show' to avoid white flash
    webPreferences: {
      preload: input.preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  }
}
