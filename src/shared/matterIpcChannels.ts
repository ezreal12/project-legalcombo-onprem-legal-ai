/**
 * IPC channel names for matter CRUD — the shared contract between the
 * main-process handler (src/main/ipc/matterIpc.ts) and the preload bridge
 * (src/preload/index.ts). Both sides import from here so a rename can never
 * silently drift out of sync.
 */
export const MATTER_CREATE_CHANNEL = 'matter:create'
export const MATTER_LIST_CHANNEL = 'matter:list'
export const MATTER_DELETE_CHANNEL = 'matter:delete'
