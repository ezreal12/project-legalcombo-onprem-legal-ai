// Production Transport factory: forks the LLM utility process, wires a
// MessageChannelMain, transfers port2 to the child, and returns a Transport over
// port1. Matches the @electron/llm reference pattern cited in DR-002.
// Not unit-tested (spawns a real process) — LlmService injects a fake instead.

import { join } from 'node:path'
import { MessageChannelMain, utilityProcess } from 'electron'
import { MessagePortMainTransport } from '../../shared/llm/messagePortTransport'
import type { Transport } from '../../shared/llm/transport'
import { routeChildMessage } from './childErrorRouting'

/**
 * @param onChildLog TASK-005: sink for errors the utility process forwards over its
 *   plain message channel (distinct from the LLM MessagePort data channel). Injected so
 *   the sidecar's uncaught errors reach the single main-process error log.
 */
export function createLlmTransport(onChildLog?: (event: unknown) => void): Transport {
  // out/main/llmHost.js is emitted by the second electron.vite main-build input.
  const child = utilityProcess.fork(join(__dirname, 'llmHost.js'), [], { serviceName: 'llm-engine' })
  const { port1, port2 } = new MessageChannelMain()
  child.postMessage(null, [port2])
  const transport = new MessagePortMainTransport(port1)
  // Forwarded error-log messages arrive here (NOT over the MessagePort); route them
  // to the error log and drop them so they never reach the LLM protocol handler.
  child.on('message', (msg) => routeChildMessage(msg, onChildLog))
  // If the utility process dies/crashes, the port otherwise never signals
  // closure on its own — proactively close so LlmService's onClose handler
  // rejects any in-flight/future requests instead of hanging forever.
  child.once('exit', () => transport.close())
  return transport
}
