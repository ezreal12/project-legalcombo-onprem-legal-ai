// Pure install-step hardware report (TASK-024). Imports ONLY from src/shared/llm/*
// (no DOM, no Electron, no node:*) so it typechecks under BOTH tsconfig projects and
// stays importable from the renderer without breaching the renderer-isolation invariant.
//
// This is the interface TASK-025 (model packaging) consumes: it maps the 3-tier
// selectModelTier result onto a coarse two-file packaging `bucket`, while `filename`
// gives the exact within-bucket GGUF. The report is built in the main process from the
// impure probes and crosses IPC to the renderer as plain data.

import { selectModelTier, assessInstallCapability, type MemoryInfo, type InstallAssessment } from './hardwareTier'
import { resolveBuildTarget, type CpuFeatures } from './cpuFeatures'
import { MODEL_CATALOG, GIB, type RunnableTier } from './modelCatalog'
import type { ModelTier, BuildTarget } from './types'

/** Raw probe result gathered in the main process (RAM + CPU features). */
export interface HardwareDetection {
  readonly memory: MemoryInfo
  readonly cpu: CpuFeatures
}

/**
 * Coarse packaging bucket. TASK-025 bundles exactly two runnable GGUF families — a
 * 7-8B "upper" model and a 3-4B "fallback" model — so the three runnable tiers collapse
 * to two buckets here. `bucket` is the stable switch TASK-025 keys off; `filename` gives
 * the exact quant within the bucket.
 */
export type ModelBucket = 'upper' | 'fallback'

/** Which packaged model file to activate, plus the metadata the UI shows. */
export interface ModelActivation {
  readonly tier: RunnableTier
  readonly filename: string
  readonly bucket: ModelBucket
  readonly paramClass: '7-8B' | '3-4B'
}

/** Everything the install step needs, as plain IPC-serializable data. */
export interface InstallHardwareReport {
  readonly availableBytes: number
  readonly totalBytes: number
  readonly avx2: boolean
  readonly buildTarget: BuildTarget
  readonly tier: ModelTier
  readonly assessment: InstallAssessment
  /** null iff `tier === 'insufficient'` (no packaged model can run). */
  readonly activation: ModelActivation | null
}

function bucketFor(paramClass: '7-8B' | '3-4B'): ModelBucket {
  return paramClass === '3-4B' ? 'fallback' : 'upper'
}

function activationFor(tier: ModelTier): ModelActivation | null {
  if (tier === 'insufficient') return null
  const spec = MODEL_CATALOG[tier]
  return {
    tier: spec.tier,
    filename: spec.filename,
    bucket: bucketFor(spec.paramClass),
    paramClass: spec.paramClass,
  }
}

/**
 * Build the install-step report from a detection. Pure: identical input → identical
 * output, so both the upper and fallback tier paths are deterministically unit-testable
 * with an injected MemoryInfo (a real machine's RAM cannot be forced in e2e).
 */
export function buildInstallHardwareReport(detection: HardwareDetection): InstallHardwareReport {
  const { memory, cpu } = detection
  const tier = selectModelTier(memory)
  return {
    availableBytes: memory.availableBytes,
    totalBytes: memory.totalBytes,
    avx2: cpu.avx2,
    buildTarget: resolveBuildTarget(cpu),
    tier,
    assessment: assessInstallCapability(memory),
    activation: activationFor(tier),
  }
}

/** Presentational view-model with Korean labels for the install step. */
export interface HardwareSummaryView {
  readonly availableRamLabel: string
  readonly totalRamLabel: string
  readonly avx2Label: string
  readonly tierLabel: string
  /** Present only when no model tier can run (insufficient RAM). */
  readonly warning?: string
}

function formatGb(bytes: number): string {
  return `${(bytes / GIB).toFixed(1)} GB`
}

const TIER_LABELS: Record<ModelTier, string> = {
  'top-q5': '상위 모델 (7-8B Q5)',
  'top-q4': '상위 모델 (7-8B Q4)',
  'fallback-q4': '폴백 모델 (3-4B Q4)',
  insufficient: '실행 불가 (메모리 부족)',
}

export function toHardwareSummaryView(report: InstallHardwareReport): HardwareSummaryView {
  return {
    availableRamLabel: formatGb(report.availableBytes),
    totalRamLabel: formatGb(report.totalBytes),
    avx2Label: report.avx2 ? 'AVX2 지원' : 'AVX2 미지원 (호환 빌드)',
    tierLabel: TIER_LABELS[report.tier],
    warning: report.assessment.warn ? report.assessment.userMessage : undefined,
  }
}
