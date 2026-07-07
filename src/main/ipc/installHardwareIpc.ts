import { ipcMain } from 'electron'
import { readMemoryInfo, detectCpuFeatures } from '../llm/hardwareProbe'
import {
  buildInstallHardwareReport,
  type InstallHardwareReport,
} from '../../shared/llm/installHardware'
import { INSTALL_HARDWARE_DETECT_CHANNEL } from '../../shared/installHardwareIpcChannels'

export { INSTALL_HARDWARE_DETECT_CHANNEL }

/**
 * Register the install-step hardware-detection IPC handler. Call once inside
 * `app.whenReady()`. Reuses TASK-012's impure probes (readMemoryInfo / detectCpuFeatures)
 * and the pure report builder; the renderer only ever sees the plain-data report.
 */
export function registerInstallHardwareIpc(): void {
  ipcMain.handle(INSTALL_HARDWARE_DETECT_CHANNEL, (): InstallHardwareReport =>
    buildInstallHardwareReport({ memory: readMemoryInfo(), cpu: detectCpuFeatures() }),
  )
}
