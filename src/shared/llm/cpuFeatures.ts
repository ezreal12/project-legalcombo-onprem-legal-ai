// Pure CPU-feature -> build-target resolution.
// Safe default is 'noavx2' (research §40): an AVX2-assumed binary crashes with
// SIGILL on the old-CPU target persona, so anything but a confirmed AVX2 CPU
// gets the portable build.

import type { BuildTarget } from './types'

export interface CpuFeatures {
  avx2: boolean
  avx512?: boolean
  source: 'cpuinfo' | 'nodeLlamaCpp' | 'unknown'
}

export function resolveBuildTarget(features: CpuFeatures): BuildTarget {
  return features.avx2 && features.source !== 'unknown' ? 'avx2' : 'noavx2'
}

/**
 * Pure parser for Linux `/proc/cpuinfo` contents. Kept here (not in the impure
 * probe) so the flag-detection logic is unit-tested without touching the FS.
 * Returns `source: 'unknown'` when no flags line is present so the caller falls
 * back to the safe noavx2 default.
 */
export function parseCpuInfo(text: string): CpuFeatures {
  const flagsLine = text.split('\n').find((line) => /^flags\s*:/.test(line))
  if (!flagsLine) {
    return { avx2: false, source: 'unknown' }
  }
  const flags = flagsLine.slice(flagsLine.indexOf(':') + 1).trim().split(/\s+/)
  return {
    avx2: flags.includes('avx2'),
    avx512: flags.some((flag) => flag.startsWith('avx512')),
    source: 'cpuinfo',
  }
}
