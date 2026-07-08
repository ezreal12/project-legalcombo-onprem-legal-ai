/**
 * Assembles the trusted, non-sensitive context stamped onto every error-log record:
 * app version, OS version, and the selected hardware tier. Reuses the TASK-012 tier
 * logic + memory probe so the log agrees with what the LLM layer decided.
 *
 * `electron` is imported type-only, and the OS probe is injected, so the pure builder
 * stays unit-testable under Vitest-node without loading the Electron binary.
 */

import type { App } from 'electron'
import { release, type as osType } from 'node:os'
import { selectModelTier, type MemoryInfo } from '../../shared/llm/hardwareTier'
import { readMemoryInfo } from '../llm/hardwareProbe'
import type { ErrorLoggerContext } from './errorLogger'

export interface BuildContextInput {
  readonly appVersion: string
  readonly osVersion: string
  readonly memory: MemoryInfo
}

/** Pure: fold raw system facts into the log context (tier decided by available RAM). */
export function buildErrorLogContext(input: BuildContextInput): ErrorLoggerContext {
  return {
    appVersion: input.appVersion,
    osVersion: input.osVersion,
    hardwareTier: selectModelTier(input.memory),
  }
}

/** Impure: read the live app/OS/memory facts. `app` is injected for testability. */
export function readErrorLogContext(app: Pick<App, 'getVersion'>): ErrorLoggerContext {
  return buildErrorLogContext({
    appVersion: app.getVersion(),
    osVersion: `${osType()} ${release()}`,
    memory: readMemoryInfo(),
  })
}
