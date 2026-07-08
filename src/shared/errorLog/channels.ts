/**
 * IPC channel names for the error-log + report flow — the shared contract between the
 * main-process registrar (src/main/ipc/errorLogIpc.ts) and the preload bridge
 * (src/preload/index.ts). Both sides import from here so a rename can never drift.
 */

/** Renderer -> main, one-way (send): forward a renderer-side error for whitelisted logging. */
export const ERROR_LOG_RENDERER_CHANNEL = 'errorLog:renderer'

/** Renderer -> main, request/response (invoke): build the local report zip and reveal it. */
export const REPORT_CREATE_CHANNEL = 'report:create'
