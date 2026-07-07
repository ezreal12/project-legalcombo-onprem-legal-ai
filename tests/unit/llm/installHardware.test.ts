import { describe, expect, it } from 'vitest'
import { GIB, MODEL_CATALOG, OVERHEAD_RESERVE_BYTES } from '../../../src/shared/llm/modelCatalog'
import type { MemoryInfo } from '../../../src/shared/llm/hardwareTier'
import type { CpuFeatures } from '../../../src/shared/llm/cpuFeatures'
import {
  buildInstallHardwareReport,
  toHardwareSummaryView,
  type HardwareDetection,
} from '../../../src/shared/llm/installHardware'

// Mirrors hardwareTier.test.ts: available bytes that yields exactly `budget` after the reserve.
const withBudget = (budget: number, totalBytes = 64 * GIB): MemoryInfo => ({
  availableBytes: budget + OVERHEAD_RESERVE_BYTES,
  totalBytes,
})

const detection = (mem: MemoryInfo, cpu: CpuFeatures): HardwareDetection => ({ memory: mem, cpu })

const AVX2_CPU: CpuFeatures = { avx2: true, source: 'cpuinfo' }
const NOAVX2_CPU: CpuFeatures = { avx2: false, source: 'cpuinfo' }

describe('buildInstallHardwareReport (AC: correct tier from detected hardware)', () => {
  it('selects the upper (top-q5) bucket when RAM comfortably fits the top tier', () => {
    const report = buildInstallHardwareReport(
      detection(withBudget(MODEL_CATALOG['top-q5'].requiredBytes + GIB), AVX2_CPU),
    )
    expect(report.tier).toBe('top-q5')
    expect(report.activation).not.toBeNull()
    expect(report.activation?.bucket).toBe('upper')
    expect(report.activation?.filename).toBe(MODEL_CATALOG['top-q5'].filename)
    expect(report.activation?.paramClass).toBe('7-8B')
  })

  it('selects the upper bucket at the top-q4 boundary (still a 7-8B model)', () => {
    const budget = (MODEL_CATALOG['top-q4'].requiredBytes + MODEL_CATALOG['top-q5'].requiredBytes) / 2
    const report = buildInstallHardwareReport(detection(withBudget(budget), AVX2_CPU))
    expect(report.tier).toBe('top-q4')
    expect(report.activation?.bucket).toBe('upper')
    expect(report.activation?.filename).toBe(MODEL_CATALOG['top-q4'].filename)
  })

  it('selects the fallback bucket (3-4B) when only the fallback tier fits', () => {
    const budget = (MODEL_CATALOG['fallback-q4'].requiredBytes + MODEL_CATALOG['top-q4'].requiredBytes) / 2
    const report = buildInstallHardwareReport(detection(withBudget(budget), AVX2_CPU))
    expect(report.tier).toBe('fallback-q4')
    expect(report.activation?.bucket).toBe('fallback')
    expect(report.activation?.filename).toBe(MODEL_CATALOG['fallback-q4'].filename)
    expect(report.activation?.paramClass).toBe('3-4B')
  })

  it('reports insufficient with a null activation when RAM is below the fallback footprint', () => {
    const report = buildInstallHardwareReport(
      detection(withBudget(MODEL_CATALOG['fallback-q4'].requiredBytes - GIB), AVX2_CPU),
    )
    expect(report.tier).toBe('insufficient')
    expect(report.activation).toBeNull()
    expect(report.assessment.warn).toBe(true)
    expect(report.assessment.canRunFallback).toBe(false)
  })

  it('echoes the injected memory bytes so the UI can display exactly what was probed', () => {
    const mem = withBudget(MODEL_CATALOG['top-q5'].requiredBytes + GIB, 32 * GIB)
    const report = buildInstallHardwareReport(detection(mem, AVX2_CPU))
    expect(report.availableBytes).toBe(mem.availableBytes)
    expect(report.totalBytes).toBe(mem.totalBytes)
  })

  it('resolves the avx2 build target from a confirmed-AVX2 cpuinfo probe', () => {
    const report = buildInstallHardwareReport(
      detection(withBudget(MODEL_CATALOG['top-q5'].requiredBytes + GIB), AVX2_CPU),
    )
    expect(report.avx2).toBe(true)
    expect(report.buildTarget).toBe('avx2')
  })

  it('falls back to the noavx2 target (and avx2=false) for a non-AVX2 CPU', () => {
    const report = buildInstallHardwareReport(
      detection(withBudget(MODEL_CATALOG['top-q5'].requiredBytes + GIB), NOAVX2_CPU),
    )
    expect(report.avx2).toBe(false)
    expect(report.buildTarget).toBe('noavx2')
  })

  it('never trusts avx2=true from an unknown source: buildTarget stays noavx2 (SIGILL safety)', () => {
    const report = buildInstallHardwareReport(
      detection(withBudget(MODEL_CATALOG['top-q5'].requiredBytes + GIB), { avx2: true, source: 'unknown' }),
    )
    // avx2 reflects the raw probe flag, but the resolved target must stay safe.
    expect(report.buildTarget).toBe('noavx2')
  })
})

describe('toHardwareSummaryView (Korean presenter for the install step)', () => {
  it('formats RAM in GB and reports the tier for a runnable machine, with no warning', () => {
    const report = buildInstallHardwareReport(
      detection(withBudget(MODEL_CATALOG['top-q5'].requiredBytes + GIB), AVX2_CPU),
    )
    const view = toHardwareSummaryView(report)
    expect(view.availableRamLabel).toMatch(/GB/)
    expect(view.totalRamLabel).toMatch(/GB/)
    expect(view.avx2Label.length).toBeGreaterThan(0)
    expect(view.tierLabel.length).toBeGreaterThan(0)
    expect(view.warning).toBeUndefined()
  })

  it('surfaces the insufficient-RAM warning message when no tier fits', () => {
    const report = buildInstallHardwareReport(
      detection(withBudget(MODEL_CATALOG['fallback-q4'].requiredBytes - GIB), NOAVX2_CPU),
    )
    const view = toHardwareSummaryView(report)
    expect(view.warning).toBeDefined()
    expect(view.warning && view.warning.length).toBeGreaterThan(0)
  })

  it('labels AVX2 support distinctly for supported vs unsupported CPUs', () => {
    const supported = toHardwareSummaryView(
      buildInstallHardwareReport(detection(withBudget(MODEL_CATALOG['top-q5'].requiredBytes + GIB), AVX2_CPU)),
    )
    const unsupported = toHardwareSummaryView(
      buildInstallHardwareReport(detection(withBudget(MODEL_CATALOG['top-q5'].requiredBytes + GIB), NOAVX2_CPU)),
    )
    expect(supported.avx2Label).not.toBe(unsupported.avx2Label)
  })
})
