// A small async producer/consumer channel with a bounded capacity. push()
// resolves immediately while there is room, and only once the buffer is at
// capacity does it wait for the consumer to drain an item first. This gives
// genuine backpressure between a producer that can outpace its consumer
// (e.g. statute download+parse vs. CPU embedding) instead of letting
// completed-but-undrained items pile up in an unbounded array.
//
// Used by cli/buildIndex.ts to stream statute documents from
// runIngestion's onCodeDocuments callback without holding the full 31-code
// corpus (or an unbounded slice of it) in memory at once.
export class BoundedQueue<T> {
  private readonly items: T[] = []
  private closed = false
  private closeError: unknown
  private consumerWaiters: Array<() => void> = []
  private producerWaiters: Array<() => void> = []

  constructor(private readonly capacity: number) {
    if (capacity < 1) throw new Error('BoundedQueue capacity must be >= 1')
  }

  // Waits for room (if the queue is at capacity) and then enqueues `item`.
  // Multiple concurrent producers may await push() at once; each is released
  // in turn as the consumer drains items.
  async push(item: T): Promise<void> {
    if (this.closed) throw new Error('cannot push to a closed BoundedQueue')
    while (this.items.length >= this.capacity) {
      await new Promise<void>((resolve) => this.producerWaiters.push(resolve))
    }
    this.items.push(item)
    this.wake(this.consumerWaiters)
  }

  // Signals no more items will be pushed. If `err` is provided, the consumer
  // sees every already-queued item first and then the error is thrown from
  // the async iterator (a producer failure surfaces only after the items it
  // already produced have been delivered).
  close(err?: unknown): void {
    this.closed = true
    this.closeError = err
    this.wake(this.consumerWaiters)
  }

  private wake(waiters: Array<() => void>): void {
    const pending = waiters.splice(0, waiters.length)
    for (const resolve of pending) resolve()
  }

  async *[Symbol.asyncIterator](): AsyncGenerator<T> {
    while (true) {
      while (this.items.length === 0 && !this.closed) {
        await new Promise<void>((resolve) => this.consumerWaiters.push(resolve))
      }
      while (this.items.length > 0) {
        const item = this.items.shift() as T
        this.wake(this.producerWaiters)
        yield item
      }
      if (this.closed) {
        if (this.closeError) throw this.closeError
        return
      }
    }
  }
}
