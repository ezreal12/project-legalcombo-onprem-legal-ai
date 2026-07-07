import { describe, expect, it, vi } from 'vitest'
import { MessagePortMainTransport } from '../../../src/shared/llm/messagePortTransport'
import type { MessageEvent, MessagePortMain } from 'electron'

// Minimal fake of Electron's MessagePortMain: captures registered event handlers
// by channel so the test can fire them directly, without spawning a real port.
class FakeMessagePortMain {
  postMessage = vi.fn()
  start = vi.fn()
  close = vi.fn()
  private handlers = new Map<string, Array<(...args: unknown[]) => void>>()

  on = vi.fn((channel: string, handler: (...args: unknown[]) => void) => {
    const list = this.handlers.get(channel) ?? []
    list.push(handler)
    this.handlers.set(channel, list)
    return this
  })

  // Test helper: invoke every handler registered for a channel.
  emit(channel: string, ...args: unknown[]): void {
    for (const handler of this.handlers.get(channel) ?? []) handler(...args)
  }
}

const makePort = () => new FakeMessagePortMain() as unknown as MessagePortMain & FakeMessagePortMain

describe('MessagePortMainTransport', () => {
  it('wires a close listener on construction and fans it out to registered onClose handlers', () => {
    const port = makePort()
    const transport = new MessagePortMainTransport(port)

    const handler = vi.fn()
    transport.onClose(handler)

    expect(handler).not.toHaveBeenCalled()
    port.emit('close')

    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('fans a single close event out to every registered onClose handler', () => {
    const port = makePort()
    const transport = new MessagePortMainTransport(port)

    const first = vi.fn()
    const second = vi.fn()
    transport.onClose(first)
    transport.onClose(second)

    port.emit('close')

    expect(first).toHaveBeenCalledTimes(1)
    expect(second).toHaveBeenCalledTimes(1)
  })

  it('notifies onClose handlers when close() is called explicitly, and closes the underlying port', () => {
    const port = makePort()
    const transport = new MessagePortMainTransport(port)

    const handler = vi.fn()
    transport.onClose(handler)

    transport.close()

    expect(port.close).toHaveBeenCalledTimes(1)
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('only notifies onClose handlers once when both the native close event and explicit close() fire (idempotency)', () => {
    const port = makePort()
    const transport = new MessagePortMainTransport(port)

    const handler = vi.fn()
    transport.onClose(handler)

    transport.close()
    port.emit('close')

    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('only notifies onClose handlers once when the native close event fires before an explicit close() call', () => {
    const port = makePort()
    const transport = new MessagePortMainTransport(port)

    const handler = vi.fn()
    transport.onClose(handler)

    port.emit('close')
    transport.close()

    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('posts messages through the underlying port', () => {
    const port = makePort()
    const transport = new MessagePortMainTransport(port)

    transport.post({ type: 'ping' })

    expect(port.postMessage).toHaveBeenCalledWith({ type: 'ping' })
  })

  it('round-trips incoming messages to onMessage handlers and starts the port so queued messages flow', () => {
    const port = makePort()
    const transport = new MessagePortMainTransport(port)

    const received: unknown[] = []
    transport.onMessage((message) => received.push(message))

    expect(port.start).toHaveBeenCalledTimes(1)

    port.emit('message', { data: { type: 'result', id: 'x' }, ports: [] } satisfies MessageEvent)

    expect(received).toEqual([{ type: 'result', id: 'x' }])
  })
})
