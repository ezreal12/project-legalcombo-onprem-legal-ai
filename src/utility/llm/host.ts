// utilityProcess entry point. Receives the transferred MessagePort from main,
// wires the REAL node-llama-cpp binding into the engines, and starts the router.
// This is the only place the real binding is instantiated. Kept thin — all
// dispatch logic is in LlmHost (unit-tested with fakes).

import { performance } from 'node:perf_hooks'
import { nodeLlamaCppBinding } from './nodeLlamaCppBinding'
import { NodeLlamaCppEngine } from './NodeLlamaCppEngine'
import { NodeLlamaCppEmbeddingEngine } from './NodeLlamaCppEmbeddingEngine'
import { LlmHost } from './LlmHost'
import { MessagePortMainTransport } from '../../shared/llm/messagePortTransport'

process.parentPort.once('message', (event) => {
  const [port] = event.ports
  if (!port) return

  const transport = new MessagePortMainTransport(port)
  const engine = new NodeLlamaCppEngine(nodeLlamaCppBinding, { clock: () => performance.now() })
  const embeddingEngine = new NodeLlamaCppEmbeddingEngine(nodeLlamaCppBinding)

  new LlmHost(transport, engine, embeddingEngine).start()
})
