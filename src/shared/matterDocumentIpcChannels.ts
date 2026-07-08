/**
 * IPC channel names for matter-document upload/list — the shared contract between
 * the main-process handler (src/main/ipc/matterDocumentIpc.ts) and the preload
 * bridge (src/preload/index.ts). Both sides import from here so a rename can never
 * silently drift out of sync.
 */
export const MATTER_DOC_UPLOAD_CHANNEL = 'matterDoc:upload'
export const MATTER_DOC_LIST_CHANNEL = 'matterDoc:list'
