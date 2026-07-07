// Pure hardware-tier selection and install-capability logic (DR-002).
// The heart of tier/RAM gating: uses AVAILABLE RAM (not total) per research §41,
// and never blocks installation — install proceeds with a warning only.

import type { ModelTier } from './types'
import { MODEL_CATALOG, OVERHEAD_RESERVE_BYTES, type RunnableTier } from './modelCatalog'

export interface MemoryInfo {
  availableBytes: number
  totalBytes: number
}

export interface TierPolicy {
  overheadReserveBytes?: number
}

// Highest capability first.
const TIER_ORDER: RunnableTier[] = ['top-q5', 'top-q4', 'fallback-q4']

export function selectModelTier(mem: MemoryInfo, policy?: TierPolicy): ModelTier {
  const reserve = policy?.overheadReserveBytes ?? OVERHEAD_RESERVE_BYTES
  const budget = mem.availableBytes - reserve
  for (const tier of TIER_ORDER) {
    if (MODEL_CATALOG[tier].requiredBytes <= budget) {
      return tier
    }
  }
  return 'insufficient'
}

export interface InstallAssessment {
  allowInstall: true
  canRunTopTier: boolean
  canRunFallback: boolean
  warn: boolean
  userMessage?: string
}

export function assessInstallCapability(mem: MemoryInfo): InstallAssessment {
  const tier = selectModelTier(mem)
  const canRunFallback = tier !== 'insufficient'
  const canRunTopTier = tier === 'top-q5' || tier === 'top-q4'
  const warn = !canRunFallback
  return {
    allowInstall: true,
    canRunTopTier,
    canRunFallback,
    warn,
    userMessage: warn
      ? '사용 가능한 메모리가 부족하여 AI 모델을 실행할 수 없습니다. 설치는 계속되지만, 리서치 기능을 사용하려면 메모리를 확보한 뒤 다시 시도하세요.'
      : undefined,
  }
}
