import { describe, expect, it } from 'vitest'
import { GIB, MODEL_CATALOG, OVERHEAD_RESERVE_BYTES } from '../../../src/shared/llm/modelCatalog'
import { assessInstallCapability, selectModelTier } from '../../../src/shared/llm/hardwareTier'

// Helper: available bytes that yields exactly `budget` after the reserve is subtracted.
const withBudget = (budget: number, totalBytes = 64 * GIB) => ({
  availableBytes: budget + OVERHEAD_RESERVE_BYTES,
  totalBytes,
})

describe('selectModelTier', () => {
  it('picks top-q5 when the budget comfortably exceeds the top-q5 footprint', () => {
    expect(selectModelTier(withBudget(MODEL_CATALOG['top-q5'].requiredBytes + GIB)).valueOf()).toBe('top-q5')
  })

  it('picks top-q4 when the budget sits between the top-q4 and top-q5 footprints', () => {
    const budget = (MODEL_CATALOG['top-q4'].requiredBytes + MODEL_CATALOG['top-q5'].requiredBytes) / 2
    expect(selectModelTier(withBudget(budget))).toBe('top-q4')
  })

  it('picks fallback-q4 when the budget sits between the fallback and top-q4 footprints', () => {
    const budget = (MODEL_CATALOG['fallback-q4'].requiredBytes + MODEL_CATALOG['top-q4'].requiredBytes) / 2
    expect(selectModelTier(withBudget(budget))).toBe('fallback-q4')
  })

  it('returns insufficient when the budget is below the fallback footprint', () => {
    expect(selectModelTier(withBudget(MODEL_CATALOG['fallback-q4'].requiredBytes - GIB))).toBe('insufficient')
  })

  it('uses available RAM, not total: huge total but tiny available downgrades to insufficient', () => {
    const mem = { totalBytes: 128 * GIB, availableBytes: OVERHEAD_RESERVE_BYTES + GIB }
    expect(selectModelTier(mem)).toBe('insufficient')
  })

  it('treats an exact-boundary budget as fitting that tier (>= boundary)', () => {
    expect(selectModelTier(withBudget(MODEL_CATALOG['fallback-q4'].requiredBytes))).toBe('fallback-q4')
    expect(selectModelTier(withBudget(MODEL_CATALOG['top-q5'].requiredBytes))).toBe('top-q5')
  })

  it('honors a custom overhead reserve policy', () => {
    const mem = { totalBytes: 64 * GIB, availableBytes: MODEL_CATALOG['top-q5'].requiredBytes }
    // Zero reserve => full available is budget => fits top-q5.
    expect(selectModelTier(mem, { overheadReserveBytes: 0 })).toBe('top-q5')
    // Large reserve eats the budget => insufficient.
    expect(selectModelTier(mem, { overheadReserveBytes: 60 * GIB })).toBe('insufficient')
  })
})

describe('assessInstallCapability (DR-002: install proceeds, warn only)', () => {
  it('never blocks install even when RAM is insufficient, and warns with a non-empty message', () => {
    const result = assessInstallCapability(withBudget(MODEL_CATALOG['fallback-q4'].requiredBytes - GIB))
    expect(result.allowInstall).toBe(true)
    expect(result.canRunFallback).toBe(false)
    expect(result.canRunTopTier).toBe(false)
    expect(result.warn).toBe(true)
    expect(result.userMessage && result.userMessage.length).toBeGreaterThan(0)
  })

  it('does not warn and reports top-tier capability when RAM is ample', () => {
    const result = assessInstallCapability(withBudget(MODEL_CATALOG['top-q5'].requiredBytes + GIB))
    expect(result.allowInstall).toBe(true)
    expect(result.canRunFallback).toBe(true)
    expect(result.canRunTopTier).toBe(true)
    expect(result.warn).toBe(false)
    expect(result.userMessage).toBeUndefined()
  })

  it('allows install and does not warn when only the fallback tier fits', () => {
    const budget = (MODEL_CATALOG['fallback-q4'].requiredBytes + MODEL_CATALOG['top-q4'].requiredBytes) / 2
    const result = assessInstallCapability(withBudget(budget))
    expect(result.allowInstall).toBe(true)
    expect(result.canRunFallback).toBe(true)
    expect(result.canRunTopTier).toBe(false)
    expect(result.warn).toBe(false)
  })
})
