/**
 * Pure, Electron-free logic for the first-run disclaimer gate.
 *
 * Owns the decision of whether the disclaimer must still be acknowledged, and the
 * (de)serialization of the persisted state. Kept free of `fs`/Electron so it is unit
 * testable under Vitest-node; the main process supplies the real `userDataDir` and file IO.
 */

/** Persisted acknowledgement state. `acknowledgedAt` is an ISO-8601 timestamp once acknowledged. */
export interface DisclaimerState {
  readonly acknowledged: boolean
  readonly acknowledgedAt: string | null
}

/** Canonical config filename, stored inside the app's userData directory. */
export const CONFIG_FILENAME = 'disclaimer.json'

const FIRST_RUN_STATE: DisclaimerState = { acknowledged: false, acknowledgedAt: null }

/** Absolute path to the disclaimer config file for a given userData directory. */
export function configFilePath(userDataDir: string): string {
  return `${userDataDir}/${CONFIG_FILENAME}`
}

/**
 * Parse persisted config into a `DisclaimerState`. Missing (null), malformed, or
 * unexpectedly-shaped input is tolerated as a first-run (not-acknowledged) state so a
 * corrupt file can never silently bypass — or lock out — the gate.
 */
export function parseConfig(raw: string | null): DisclaimerState {
  if (raw === null) return FIRST_RUN_STATE

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return FIRST_RUN_STATE
  }

  if (typeof parsed !== 'object' || parsed === null) return FIRST_RUN_STATE

  const record = parsed as Record<string, unknown>
  if (record['acknowledged'] !== true) return FIRST_RUN_STATE

  const acknowledgedAt = typeof record['acknowledgedAt'] === 'string' ? record['acknowledgedAt'] : null
  return { acknowledged: true, acknowledgedAt }
}

/** Serialize state for persistence. */
export function serializeConfig(state: DisclaimerState): string {
  return JSON.stringify(state)
}

/** True when the disclaimer has never been acknowledged (the gate must be shown). */
export function isFirstRun(state: DisclaimerState): boolean {
  return !state.acknowledged
}

/** Return a new acknowledged state stamped with `now`; does not mutate the input. */
export function acknowledge(_state: DisclaimerState, now: Date): DisclaimerState {
  return { acknowledged: true, acknowledgedAt: now.toISOString() }
}

/** Gate decision: `'required'` blocks the app content, `'acknowledged'` allows it through. */
export function gateStatus(state: DisclaimerState): 'required' | 'acknowledged' {
  return state.acknowledged ? 'acknowledged' : 'required'
}
