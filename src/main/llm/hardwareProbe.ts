// Impure host probes (thin by design). All decision logic lives in the pure
// shared modules (hardwareTier / cpuFeatures); these wrappers only read the
// system and delegate.

import { freemem, totalmem } from 'node:os'
import { readFileSync } from 'node:fs'
import type { MemoryInfo } from '../../shared/llm/hardwareTier'
import { parseCpuInfo, type CpuFeatures } from '../../shared/llm/cpuFeatures'

/**
 * Available vs total RAM in bytes. Uses os.freemem()/os.totalmem() (bytes) as the
 * portable source; selectModelTier deliberately keys off AVAILABLE, not total.
 */
export function readMemoryInfo(): MemoryInfo {
  return { availableBytes: freemem(), totalBytes: totalmem() }
}

/**
 * Best-effort CPU-feature detection. Parses /proc/cpuinfo on Linux; on other
 * platforms returns `source: 'unknown'` so resolveBuildTarget picks the safe
 * noavx2 binary rather than risking a SIGILL on an old CPU.
 */
export function detectCpuFeatures(): CpuFeatures {
  if (process.platform === 'linux') {
    try {
      return parseCpuInfo(readFileSync('/proc/cpuinfo', 'utf8'))
    } catch {
      return { avx2: false, source: 'unknown' }
    }
  }
  return { avx2: false, source: 'unknown' }
}
