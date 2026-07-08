/**
 * Main-side routing for messages arriving from the LLM utility process over the plain
 * child message channel (TASK-005). Tagged error-log messages are funneled to the
 * injected `onChildLog` callback (→ the single ErrorLogger); everything else is left
 * for the LLM transport to handle. Kept pure/electron-free so it is unit-testable.
 */

import { isErrorLogMessage, ERROR_LOG_MESSAGE_KEY } from '../../shared/errorLog/record'

/**
 * If `msg` is a forwarded utility error, hand its payload to `onChildLog` and return
 * true (handled). Otherwise return false so the caller can route it elsewhere.
 */
export function routeChildMessage(
  msg: unknown,
  onChildLog?: (event: unknown) => void,
): boolean {
  if (isErrorLogMessage(msg)) {
    onChildLog?.(msg[ERROR_LOG_MESSAGE_KEY])
    return true
  }
  return false
}
