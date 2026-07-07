import { readFileSync, writeFileSync, renameSync } from 'node:fs'
import { app } from 'electron'
import {
  type DisclaimerState,
  configFilePath,
  parseConfig,
  serializeConfig,
  acknowledge,
} from '../shared/disclaimerConfig'

/**
 * Main-process persistence for the disclaimer gate: a small JSON config file in the app's
 * userData directory. Chosen over localStorage so the acknowledgement is an inspectable,
 * on-prem-friendly file owned by the App Shell (matches the task's "로컬 설정파일" wording).
 */

function storePath(): string {
  return configFilePath(app.getPath('userData'))
}

/** Read the persisted state. A missing or corrupt file is tolerated as first-run. */
export function readDisclaimerState(): DisclaimerState {
  let raw: string | null
  try {
    raw = readFileSync(storePath(), 'utf-8')
  } catch {
    raw = null // ENOENT (first run) or unreadable → treat as not acknowledged
  }
  return parseConfig(raw)
}

/** Persist the acknowledgement (atomic temp-write + rename) and return the new state. */
export function acknowledgeDisclaimer(): DisclaimerState {
  const next = acknowledge(readDisclaimerState(), new Date())
  const target = storePath()
  const tmp = `${target}.tmp`
  writeFileSync(tmp, serializeConfig(next), 'utf-8')
  renameSync(tmp, target)
  return next
}
