/**
 * utilityProcess-side error forwarding (TASK-005). The LLM sidecar has no filesystem
 * logger of its own; instead it tags uncaught errors and forwards them to the parent
 * over the ordinary parentPort message channel (SEPARATE from the transferred LLM
 * MessagePort data channel). The parent re-whitelists and writes them via the single
 * main-process ErrorLogger. Uses only the pure record helpers — no IO here.
 */

import { errorToEvent, ERROR_LOG_MESSAGE_KEY } from '../../shared/errorLog/record'

export type PostMessage = (message: unknown) => void

/** Wrap an arbitrary thrown value as a tagged, whitelisted message and post it. */
export function forwardUtilityError(post: PostMessage, err: unknown): void {
  post({ [ERROR_LOG_MESSAGE_KEY]: errorToEvent(err) })
}

/** Register uncaughtException / unhandledRejection forwarders on the utility process. */
export function installUtilityErrorForwarding(
  proc: Pick<NodeJS.Process, 'on'>,
  post: PostMessage,
): void {
  proc.on('uncaughtException', (err: unknown) => forwardUtilityError(post, err))
  proc.on('unhandledRejection', (reason: unknown) => forwardUtilityError(post, reason))
}
