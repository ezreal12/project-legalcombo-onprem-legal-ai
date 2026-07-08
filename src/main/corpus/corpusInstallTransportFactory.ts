// Production launcher for the corpus install run: forks the corpus utilityProcess, relays
// each CorpusProgress message it forwards over its parentPort into the IPC layer's `emit`,
// and resolves once the run reaches its terminal complete/error event (or the child exits).
// Matches the llmTransportFactory pattern (DR-002) — not unit-tested (spawns a real
// process); registerCorpusIpc injects a fake `run` instead.

import { join } from 'node:path'
import { utilityProcess } from 'electron'
import type { CorpusProgress } from '../../shared/corpus/progress'
import type { CorpusInstallConfig } from '../../shared/corpus/installConfig'

/**
 * Build the `run` function {@link registerCorpusIpc} calls to start an install. Each call
 * forks a fresh one-shot corpus host with the given config; `emit` receives every progress
 * event, and the returned promise settles when the run finishes so the IPC guard can clear
 * `running`.
 */
export function createCorpusRun(
  config: CorpusInstallConfig,
): (emit: (progress: CorpusProgress) => void) => Promise<void> {
  return (emit) =>
    new Promise<void>((resolve) => {
      // out/main/corpusHost.js is emitted by the corpusHost electron.vite main-build input.
      const child = utilityProcess.fork(join(__dirname, 'corpusHost.js'), [JSON.stringify(config)], {
        serviceName: 'corpus-install',
      })

      let settled = false
      const finish = (): void => {
        if (settled) return
        settled = true
        resolve()
      }

      child.on('message', (message) => {
        const progress = message as CorpusProgress
        emit(progress)
        if (progress.phase === 'complete' || progress.phase === 'error') {
          // Terminal event delivered; the host exits itself, but resolve now so the IPC
          // state machine flips out of `running` without waiting on the exit signal.
          finish()
        }
      })

      // If the process dies without a terminal event, still resolve so a start is never
      // wedged in `running` forever (the next retry can relaunch).
      child.once('exit', finish)
    })
}
