// Concrete Transport over Electron's MessagePortMain. Process-agnostic: both the
// main side (port1 of a MessageChannelMain) and the utility side (the transferred
// port) are MessagePortMain, so a single wrapper serves both. Uses `import type`
// only, so this stays free of any runtime electron import (project convention).

import type { MessageEvent, MessagePortMain } from 'electron'
import type { Transport } from './transport'

export class MessagePortMainTransport implements Transport {
  private closeHandlers: Array<() => void> = []
  private closed = false

  constructor(private readonly port: MessagePortMain) {
    // Fires when the OTHER end of the port disconnects (e.g. the utility process
    // died); our own close() below also fans this out for the explicit-close path.
    this.port.on('close', () => this.notifyClosed())
  }

  post(message: unknown): void {
    this.port.postMessage(message)
  }

  onMessage(handler: (message: unknown) => void): void {
    this.port.on('message', (event: MessageEvent) => handler(event.data))
    // MessagePortMain queues messages until start() is called — no message is lost.
    this.port.start()
  }

  onClose(handler: () => void): void {
    this.closeHandlers.push(handler)
  }

  close(): void {
    this.port.close()
    this.notifyClosed()
  }

  private notifyClosed(): void {
    if (this.closed) return
    this.closed = true
    for (const handler of this.closeHandlers) handler()
  }
}
