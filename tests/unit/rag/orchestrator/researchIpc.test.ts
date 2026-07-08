import { describe, it, expect, vi } from 'vitest'
import {
  RESEARCH_ASK_CHANNEL,
  RESEARCH_ABORT_CHANNEL,
  type ResearchAskAck,
} from '../../../../src/shared/researchIpcChannels'
import { registerResearchIpc, type ResearchIpcDeps } from '../../../../src/main/ipc/researchIpc'
import type { ResearchProgress, ResearchResult } from '../../../../src/shared/rag/research'

function makeIpc(): {
  handlers: Map<string, (...args: unknown[]) => unknown>
  ipc: { handle: (channel: string, fn: (...args: unknown[]) => unknown) => void }
} {
  const handlers = new Map<string, (...args: unknown[]) => unknown>()
  return { handlers, ipc: { handle: (channel, fn) => handlers.set(channel, fn) } }
}

/** A controllable `ask`: resolves/rejects on demand so we can test the single-flight guard. */
function deferredAsk(): {
  ask: ReturnType<typeof vi.fn>
  resolveLast: (result: ResearchResult) => void
  rejectLast: (err: unknown) => void
  lastOnProgress: () => (e: ResearchProgress) => void
} {
  let resolve!: (r: ResearchResult) => void
  let reject!: (e: unknown) => void
  let onProgress!: (e: ResearchProgress) => void
  const ask = vi.fn((_q: string, _id: string, op: (e: ResearchProgress) => void) => {
    onProgress = op
    return new Promise<ResearchResult>((res, rej) => {
      resolve = res
      reject = rej
    })
  })
  return {
    ask,
    resolveLast: (r) => resolve(r),
    rejectLast: (e) => reject(e),
    lastOnProgress: () => onProgress,
  }
}

const ANSWER: ResearchResult = {
  kind: 'answer',
  text: 'ok',
  citations: [],
  scope: { jurisdictions: ['us-tx'], courts: [], asOfDate: null },
}

function setup(over: Partial<ResearchIpcDeps> = {}) {
  const { handlers, ipc } = makeIpc()
  const broadcast = vi.fn((_progress: ResearchProgress): void => {})
  const abort = vi.fn()
  const deferred = deferredAsk()
  const deps: ResearchIpcDeps = { ask: deferred.ask, abort, broadcast, ...over }
  registerResearchIpc(ipc, deps)
  const invokeAsk = (q: string, id: string): ResearchAskAck =>
    handlers.get(RESEARCH_ASK_CHANNEL)!({}, q, id) as ResearchAskAck
  const invokeAbort = (id: string) => handlers.get(RESEARCH_ABORT_CHANNEL)!({}, id)
  return { handlers, broadcast, abort, deferred, invokeAsk, invokeAbort }
}

describe('registerResearchIpc', () => {
  it('registers the ask and abort handlers', () => {
    const { handlers } = setup()
    expect(handlers.has(RESEARCH_ASK_CHANNEL)).toBe(true)
    expect(handlers.has(RESEARCH_ABORT_CHANNEL)).toBe(true)
  })

  it('accepts an ask and forwards query, requestId and the broadcast sink to the orchestrator', () => {
    const { invokeAsk, deferred, broadcast } = setup()
    const ack = invokeAsk('question?', 'r1')
    expect(ack).toEqual({ accepted: true })
    expect(deferred.ask).toHaveBeenCalledWith('question?', 'r1', broadcast)
  })

  it('rejects a second ask while one is already in flight (single-flight generation)', () => {
    const { invokeAsk, deferred } = setup()
    invokeAsk('q1', 'r1')
    const ack = invokeAsk('q2', 'r2')
    expect(ack).toEqual({ accepted: false })
    expect(deferred.ask).toHaveBeenCalledTimes(1)
  })

  it('accepts a new ask once the previous run has finished', async () => {
    const { invokeAsk, deferred } = setup()
    invokeAsk('q1', 'r1')
    deferred.resolveLast(ANSWER)
    await Promise.resolve()
    await Promise.resolve()
    expect(invokeAsk('q2', 'r2')).toEqual({ accepted: true })
  })

  it('broadcasts an error progress event when the orchestrator throws', async () => {
    const { invokeAsk, deferred, broadcast } = setup()
    invokeAsk('q1', 'r1')
    deferred.rejectLast(new Error('engine disconnected'))
    await Promise.resolve()
    await Promise.resolve()
    expect(broadcast).toHaveBeenCalledWith(
      expect.objectContaining({ requestId: 'r1', phase: 'error', message: expect.stringContaining('engine disconnected') }),
    )
  })

  it('abort forwards to the orchestrator and frees the slot for a new ask', () => {
    const { invokeAsk, invokeAbort, abort } = setup()
    invokeAsk('q1', 'r1')
    expect(invokeAbort('r1')).toEqual({ aborted: true })
    expect(abort).toHaveBeenCalledWith('r1')
    // slot freed → a fresh question is accepted even though the old promise never settled
    expect(invokeAsk('q2', 'r2')).toEqual({ accepted: true })
  })
})
