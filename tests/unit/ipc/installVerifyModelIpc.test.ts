import { describe, it, expect, beforeEach, vi } from 'vitest'
import { GIB, MODEL_CATALOG, EMBEDDING_MODEL, OVERHEAD_RESERVE_BYTES } from '../../../src/shared/llm/modelCatalog'
import type { MemoryInfo } from '../../../src/shared/llm/hardwareTier'
import type { CpuFeatures } from '../../../src/shared/llm/cpuFeatures'
import type { ModelVerificationResult } from '../../../src/shared/llm/bundledModelVerification'
import { INSTALL_VERIFY_MODEL_CHANNEL } from '../../../src/shared/installHardwareIpcChannels'

const electronMock = vi.hoisted(() => {
  const handlers = new Map<string, () => unknown>()
  return {
    handlers,
    ipcMain: { handle: vi.fn((channel: string, fn: () => unknown) => handlers.set(channel, fn)) },
  }
})

const probeMock = vi.hoisted(() => ({
  readMemoryInfo: vi.fn<() => MemoryInfo>(),
  detectCpuFeatures: vi.fn<() => CpuFeatures>(),
}))

vi.mock('electron', () => ({ ipcMain: electronMock.ipcMain }))
vi.mock('../../../src/main/llm/hardwareProbe', () => probeMock)

import { registerInstallHardwareIpc } from '../../../src/main/ipc/installHardwareIpc'

const withBudget = (budget: number): MemoryInfo => ({
  availableBytes: budget + OVERHEAD_RESERVE_BYTES,
  totalBytes: 64 * GIB,
})

const AVX2_CPU: CpuFeatures = { avx2: true, source: 'cpuinfo' }
const MODELS_DIR = '/opt/models'

const invokeVerify = (): ModelVerificationResult =>
  electronMock.handlers.get(INSTALL_VERIFY_MODEL_CHANNEL)!() as ModelVerificationResult

describe('registerInstallHardwareIpc — bundled-model verification handler', () => {
  beforeEach(() => {
    electronMock.handlers.clear()
    electronMock.ipcMain.handle.mockClear()
    probeMock.readMemoryInfo.mockReset()
    probeMock.detectCpuFeatures.mockReset()
    probeMock.detectCpuFeatures.mockReturnValue(AVX2_CPU)
  })

  it('registers a handler on the verify-model channel', () => {
    registerInstallHardwareIpc({ resolveModelsDir: () => MODELS_DIR, statFileSize: () => 1 })
    expect(electronMock.ipcMain.handle).toHaveBeenCalledWith(
      INSTALL_VERIFY_MODEL_CHANNEL,
      expect.any(Function),
    )
  })

  it('reports ok when the selected and embedding GGUFs both exist with content', () => {
    probeMock.readMemoryInfo.mockReturnValue(withBudget(MODEL_CATALOG['top-q5'].requiredBytes + GIB))
    const sizeByName: Record<string, number> = {
      [MODEL_CATALOG['top-q5'].filename]: 5_000_000_000,
      [EMBEDDING_MODEL.filename]: 600_000_000,
    }
    registerInstallHardwareIpc({
      resolveModelsDir: () => MODELS_DIR,
      statFileSize: (path) => {
        const hit = Object.entries(sizeByName).find(([name]) => path.endsWith(name))
        return hit ? hit[1] : null
      },
    })

    const result = invokeVerify()
    expect(result.ok).toBe(true)
    expect(result.selected.filename).toBe(MODEL_CATALOG['top-q5'].filename)
    expect(result.selected.present).toBe(true)
    expect(result.embedding.filename).toBe(EMBEDDING_MODEL.filename)
    expect(result.embedding.present).toBe(true)
  })

  it('reports the selected model missing (present:false, ok:false) when its file is absent', () => {
    probeMock.readMemoryInfo.mockReturnValue(withBudget(MODEL_CATALOG['top-q5'].requiredBytes + GIB))
    registerInstallHardwareIpc({
      resolveModelsDir: () => MODELS_DIR,
      // Only the embedding file exists on disk; the answer model is missing.
      statFileSize: (path) => (path.endsWith(EMBEDDING_MODEL.filename) ? 600_000_000 : null),
    })

    const result = invokeVerify()
    expect(result.selected.present).toBe(false)
    expect(result.embedding.present).toBe(true)
    expect(result.ok).toBe(false)
  })

  it('resolves each model under the injected models directory', () => {
    probeMock.readMemoryInfo.mockReturnValue(withBudget(MODEL_CATALOG['top-q5'].requiredBytes + GIB))
    const seen: string[] = []
    registerInstallHardwareIpc({
      resolveModelsDir: () => MODELS_DIR,
      statFileSize: (path) => {
        seen.push(path)
        return 1
      },
    })

    invokeVerify()
    expect(seen.every((p) => p.startsWith(MODELS_DIR))).toBe(true)
    expect(seen.some((p) => p.endsWith(MODEL_CATALOG['top-q5'].filename))).toBe(true)
    expect(seen.some((p) => p.endsWith(EMBEDDING_MODEL.filename))).toBe(true)
  })
})
