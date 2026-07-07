/**
 * IPC channel name for the install-step hardware detection — the shared contract between
 * the main-process handler (src/main/ipc/installHardwareIpc.ts) and the preload bridge
 * (src/preload/index.ts). Both sides import from here so a rename can never silently drift.
 */
export const INSTALL_HARDWARE_DETECT_CHANNEL = 'install:detectHardware'
