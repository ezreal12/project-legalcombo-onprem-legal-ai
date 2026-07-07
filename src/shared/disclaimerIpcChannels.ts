/**
 * IPC channel names for the disclaimer gate — the shared contract between the main-process
 * handler (src/main/ipc/disclaimerIpc.ts) and the preload bridge (src/preload/index.ts).
 * Both sides import from here so a rename can never silently drift out of sync.
 */
export const DISCLAIMER_GET_CHANNEL = 'disclaimer:get'
export const DISCLAIMER_ACKNOWLEDGE_CHANNEL = 'disclaimer:acknowledge'
