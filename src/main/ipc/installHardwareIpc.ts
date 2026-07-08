import { ipcMain } from 'electron'
import { statSync } from 'node:fs'
import { readMemoryInfo, detectCpuFeatures } from '../llm/hardwareProbe'
import {
  buildInstallHardwareReport,
  type InstallHardwareReport,
} from '../../shared/llm/installHardware'
import {
  resolveModelPath,
  resolveEmbeddingModelPath,
  EMBEDDING_MODEL,
} from '../../shared/llm/modelCatalog'
import {
  verifyBundledModels,
  type ModelFilePresence,
  type ModelVerificationResult,
} from '../../shared/llm/bundledModelVerification'
import {
  INSTALL_HARDWARE_DETECT_CHANNEL,
  INSTALL_VERIFY_MODEL_CHANNEL,
} from '../../shared/installHardwareIpcChannels'

export { INSTALL_HARDWARE_DETECT_CHANNEL, INSTALL_VERIFY_MODEL_CHANNEL }

/**
 * Injectable seams for the install-hardware IPC feature. Both are optional so existing
 * callers/tests that only exercise the detect channel keep working; they are supplied by
 * `src/main/index.ts` (real filesystem + packaged models dir) and by the verify-model unit
 * test (in-memory fakes), mirroring the RecoveryIpcDeps injection pattern.
 */
export interface InstallHardwareIpcDeps {
  /** Where the bundled GGUFs live — `resolveModelsDir({ isPackaged, resourcesPath, userData })`. */
  readonly resolveModelsDir?: () => string
  /** Size in bytes of a file, or null when it does not exist. */
  readonly statFileSize?: (path: string) => number | null
}

function defaultStatFileSize(path: string): number | null {
  try {
    return statSync(path).size
  } catch {
    return null
  }
}

function presence(filename: string, sizeBytes: number | null): ModelFilePresence {
  return { filename, present: sizeBytes !== null, sizeBytes: sizeBytes ?? 0 }
}

/**
 * Register the install-step IPC handlers. Call once inside `app.whenReady()`.
 *
 * - `install:detectHardware` reuses TASK-012's impure probes + the pure report builder.
 * - `install:verifyModel` (TASK-027) re-derives which model the detected hardware selects,
 *   then confirms that GGUF plus the embedding GGUF are present and non-empty on disk. Both
 *   handlers are pre-bootstrap safe (no encryption-core dependency).
 */
export function registerInstallHardwareIpc(deps: InstallHardwareIpcDeps = {}): void {
  const statFileSize = deps.statFileSize ?? defaultStatFileSize

  ipcMain.handle(INSTALL_HARDWARE_DETECT_CHANNEL, (): InstallHardwareReport =>
    buildInstallHardwareReport({ memory: readMemoryInfo(), cpu: detectCpuFeatures() }),
  )

  ipcMain.handle(INSTALL_VERIFY_MODEL_CHANNEL, (): ModelVerificationResult => {
    const report = buildInstallHardwareReport({ memory: readMemoryInfo(), cpu: detectCpuFeatures() })
    const modelsDir = (deps.resolveModelsDir ?? (() => ''))()

    // On an insufficient tier there is no runnable model to look for; report it as absent so
    // verification fails with a plain-language "answer model not installed" message.
    const selectedPath = report.activation
      ? resolveModelPath(report.activation.tier, modelsDir)
      : null
    const selectedFilename = report.activation?.filename ?? ''
    const embeddingPath = resolveEmbeddingModelPath(modelsDir)

    return verifyBundledModels({
      selected: presence(selectedFilename, selectedPath ? statFileSize(selectedPath) : null),
      embedding: presence(EMBEDDING_MODEL.filename, statFileSize(embeddingPath)),
    })
  })
}
