import { performance } from 'node:perf_hooks'
import { describe, expect, it } from 'vitest'
import { nodeLlamaCppBinding } from '../../src/utility/llm/nodeLlamaCppBinding'
import { NodeLlamaCppEngine } from '../../src/utility/llm/NodeLlamaCppEngine'
import { detectCpuFeatures, readMemoryInfo } from '../../src/main/llm/hardwareProbe'
import { resolveBuildTarget } from '../../src/shared/llm/cpuFeatures'
import { selectModelTier } from '../../src/shared/llm/hardwareTier'
import type { RunnableTier } from '../../src/shared/llm/modelCatalog'

// REAL-MODEL integration. Requires a GGUF on disk; provide its path via
// LLM_MODEL_PATH. Skipped (never faked) when the model is unavailable — as in CI
// and this offline dev environment. When run, it loads through the REAL binding,
// generates, asserts a non-empty response, and records first-token latency for
// OQ-002 (top-tier 25s / fallback-tier 45s targets).
const MODEL_PATH = process.env.LLM_MODEL_PATH

describe.skipIf(!MODEL_PATH)('NodeLlamaCppEngine (real model)', () => {
  it('loads a real GGUF and generates a non-empty streamed response', async () => {
    const detected = selectModelTier(readMemoryInfo())
    const tier: RunnableTier = detected === 'insufficient' ? 'fallback-q4' : detected
    const buildTarget = resolveBuildTarget(detectCpuFeatures())
    const engine = new NodeLlamaCppEngine(nodeLlamaCppBinding, { clock: () => performance.now() })

    const loadResult = await engine.load({ modelPath: MODEL_PATH as string, tier, buildTarget })
    expect(loadResult.loadDurationMs).toBeGreaterThan(0)

    const tokens: string[] = []
    const result = await engine.promptStreaming(
      { requestId: 'itest', prompt: 'In one sentence, what is a statute?' },
      (chunk) => tokens.push(chunk.token),
    )

    expect(result.text.length).toBeGreaterThan(0)
    expect(tokens.length).toBeGreaterThan(0)
    expect(result.metrics.firstTokenLatencyMs).toBeGreaterThan(0)

    // OQ-002 data point — recorded, not asserted against the tentative targets.
    console.log(
      `[OQ-002] tier=${loadResult.tier} firstTokenLatencyMs=${result.metrics.firstTokenLatencyMs} ` +
        `totalDurationMs=${result.metrics.totalDurationMs} tokenCount=${result.metrics.tokenCount}`,
    )

    await engine.unload()
  }, 120_000)
})
