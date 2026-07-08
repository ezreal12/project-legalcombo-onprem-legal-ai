/**
 * IPC channel name for the install-step hardware detection — the shared contract between
 * the main-process handler (src/main/ipc/installHardwareIpc.ts) and the preload bridge
 * (src/preload/index.ts). Both sides import from here so a rename can never silently drift.
 */
export const INSTALL_HARDWARE_DETECT_CHANNEL = 'install:detectHardware'

/**
 * IPC channel for the install-wizard bundled-model verification step (TASK-027). The main
 * handler re-derives which model the detected hardware selects, stats that GGUF plus the
 * embedding GGUF in the resolved models dir, and returns a plain-data
 * `ModelVerificationResult`. Same shared-contract discipline as the detect channel above.
 */
export const INSTALL_VERIFY_MODEL_CHANNEL = 'install:verifyModel'
