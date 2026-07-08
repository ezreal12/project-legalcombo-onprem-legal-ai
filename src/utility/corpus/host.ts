// utilityProcess entry point for the install-step corpus download + index build. Receives
// the run config as a JSON argv, wires the REAL pipeline steps (native node-llama-cpp +
// LanceDB, multi-GB I/O), and runs the orchestrator here — off the main thread — forwarding
// each CorpusProgress event to the parent over process.parentPort. Kept thin: all sequencing
// / error-mapping logic is in the unit-tested orchestrator, all pipeline work in the
// unit-tested library functions composed by createCorpusInstallSteps.

import { performance } from 'node:perf_hooks'
import type { CorpusProgress } from '../../shared/corpus/progress'
import type { CorpusInstallConfig } from '../../shared/corpus/installConfig'
import { runCorpusInstall } from '../../main/corpus/corpusInstallOrchestrator'
import { createCorpusInstallSteps } from '../../main/corpus/corpusInstallSteps'
import { recordCorpusFreshness } from '../../main/corpus/corpusFreshnessStore'

const config = JSON.parse(process.argv[2] ?? '{}') as CorpusInstallConfig

const emit = (progress: CorpusProgress): void => {
  process.parentPort.postMessage(progress)
}

void runCorpusInstall({
  steps: createCorpusInstallSteps(config),
  emit,
  // Persist the freshness marker from inside the utility process; main reads the same
  // userData file for `corpus:getState`. Written only on the orchestrator's `complete`.
  recordFreshness: (lastUpdatedAt) => recordCorpusFreshness(config.userDataDir, lastUpdatedAt),
  clock: () => performance.now(),
  now: () => new Date(),
}).finally(() => {
  // The run has emitted its terminal complete/error event; exit so the forked process is
  // reaped rather than lingering after the one-shot install completes.
  process.exit(0)
})
