/**
 * Installs the main-process global exception handlers (TASK-005). Wired at top of the
 * whenReady flow BEFORE bootstrap() so that even a fail-closed encryption-core failure
 * gets recorded. The logger is injected; `process` defaults to the real one but is
 * overridable so the wiring is unit-testable with a fake emitter.
 */

import { errorToEvent } from '../../shared/errorLog/record'

export interface MainErrorSink {
  readonly log: (event: unknown, source: 'main') => void
}

/** Minimal slice of `process` this module uses — keeps it fakeable in tests. */
export type ProcessLike = Pick<NodeJS.Process, 'on'>

export function installMainErrorHandlers(sink: MainErrorSink, proc: ProcessLike = process): void {
  proc.on('uncaughtException', (err: unknown) => {
    sink.log(errorToEvent(err), 'main')
  })
  proc.on('unhandledRejection', (reason: unknown) => {
    sink.log(errorToEvent(reason), 'main')
  })
}
