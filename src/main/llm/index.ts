// Main-side wiring: constructs an LlmService with the real transport factory and
// host probes. Instantiated in the main process only — nothing here is exposed to
// the renderer (that is TASK-016's UI/IPC surface). Kept as thin wiring.

import { join } from 'node:path'
import { app } from 'electron'
import { LlmService } from './LlmService'
import { createLlmTransport } from './llmTransportFactory'
import { detectCpuFeatures, readMemoryInfo } from './hardwareProbe'

export { LlmService } from './LlmService'

/**
 * @param onChildLog TASK-005: sink for errors the LLM utility process forwards over its
 *   plain message channel (e.g. `(event) => errorLogger.log(event, 'utility')`). Optional
 *   so existing callers/tests keep working; without it, utility-process crashes are
 *   routed but silently dropped instead of reaching the local error log.
 */
export function createLlmService(onChildLog?: (event: unknown) => void): LlmService {
  return new LlmService({
    createTransport: createLlmTransport,
    readMemoryInfo,
    detectCpuFeatures,
    // Models live under the app's user-data dir; resolution only, no download here.
    modelsDir: join(app.getPath('userData'), 'models'),
    onChildLog,
  })
}
