import { describe, it, expect, beforeEach, vi } from 'vitest'
import { GIB, MODEL_CATALOG, OVERHEAD_RESERVE_BYTES } from '../../src/shared/llm/modelCatalog'
import type { MemoryInfo } from '../../src/shared/llm/hardwareTier'
import type { CpuFeatures } from '../../src/shared/llm/cpuFeatures'
import { INSTALL_HARDWARE_DETECT_CHANNEL } from '../../src/shared/installHardwareIpcChannels'

// Capture the handler registered on ipcMain.handle so we can invoke it directly.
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
vi.mock('../../src/main/llm/hardwareProbe', () => probeMock)

import { registerInstallHardwareIpc } from '../../src/main/ipc/installHardwareIpc'

const withBudget = (budget: number, totalBytes = 64 * GIB): MemoryInfo => ({
  availableBytes: budget + OVERHEAD_RESERVE_BYTES,
  totalBytes,
})

const AVX2_CPU: CpuFeatures = { avx2: true, source: 'cpuinfo' }

describe('registerInstallHardwareIpc', () => {
  beforeEach(() => {
    electronMock.handlers.clear()
    electronMock.ipcMain.handle.mockClear()
    probeMock.readMemoryInfo.mockReset()
    probeMock.detectCpuFeatures.mockReset()
  })

  it('registers a handler on the install-hardware channel', () => {
    registerInstallHardwareIpc()
    expect(electronMock.ipcMain.handle).toHaveBeenCalledWith(
      INSTALL_HARDWARE_DETECT_CHANNEL,
      expect.any(Function),
    )
  })

  it('builds an upper-tier report from probed hardware (top-q5 on ample RAM)', () => {
    probeMock.readMemoryInfo.mockReturnValue(withBudget(MODEL_CATALOG['top-q5'].requiredBytes + GIB))
    probeMock.detectCpuFeatures.mockReturnValue(AVX2_CPU)
    registerInstallHardwareIpc()

    const report = electronMock.handlers.get(INSTALL_HARDWARE_DETECT_CHANNEL)!() as {
      tier: string
      activation: { bucket: string } | null
      buildTarget: string
    }
    expect(report.tier).toBe('top-q5')
    expect(report.activation?.bucket).toBe('upper')
    expect(report.buildTarget).toBe('avx2')
  })

  it('builds a fallback-bucket report when only the fallback tier fits', () => {
    const budget = (MODEL_CATALOG['fallback-q4'].requiredBytes + MODEL_CATALOG['top-q4'].requiredBytes) / 2
    probeMock.readMemoryInfo.mockReturnValue(withBudget(budget))
    probeMock.detectCpuFeatures.mockReturnValue(AVX2_CPU)
    registerInstallHardwareIpc()

    const report = electronMock.handlers.get(INSTALL_HARDWARE_DETECT_CHANNEL)!() as {
      tier: string
      activation: { bucket: string } | null
    }
    expect(report.tier).toBe('fallback-q4')
    expect(report.activation?.bucket).toBe('fallback')
  })
})
