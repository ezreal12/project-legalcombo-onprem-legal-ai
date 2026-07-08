import { describe, expect, it } from 'vitest'
import { BoundedQueue } from '../../../../src/main/rag/index/cli/boundedQueue'

// Waits one microtask/macrotask tick so pending promise callbacks (e.g. a
// push() that should still be unresolved) have a chance to settle before we
// assert on them.
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('BoundedQueue', () => {
  it('yields pushed items in order to the consumer', async () => {
    const queue = new BoundedQueue<number>(2)
    const pushed = (async () => {
      await queue.push(1)
      await queue.push(2)
      queue.close()
    })()

    const seen: number[] = []
    for await (const item of queue) seen.push(item)
    await pushed

    expect(seen).toEqual([1, 2])
  })

  it('makes push() wait once the queue is at capacity, instead of growing unbounded', async () => {
    const queue = new BoundedQueue<number>(1)
    let secondPushResolved = false

    // Capacity 1: the queue is empty (0 items), so this push has room and
    // resolves immediately, leaving 1 item resident.
    await queue.push(1)
    const secondPush = queue.push(2).then(() => {
      secondPushResolved = true
    })

    await tick()
    // The queue is at capacity (1 item resident, capacity 1), so the producer
    // must be blocked until the consumer drains an item -- it must NOT have
    // silently piled a second item into an unbounded backing array.
    expect(secondPushResolved).toBe(false)

    // Draining one item should unblock the producer.
    const iterator = queue[Symbol.asyncIterator]()
    const first = await iterator.next()
    expect(first.value).toBe(1)

    await tick()
    expect(secondPushResolved).toBe(true)

    queue.close()
    const rest: number[] = []
    for await (const item of queue) rest.push(item)
    expect(rest).toEqual([2])
    await secondPush
  })

  it('propagates a close(error) to the consumer as a thrown error, after any already-queued items', async () => {
    const queue = new BoundedQueue<number>(4)
    await queue.push(1)
    queue.close(new Error('producer failed'))

    const seen: number[] = []
    await expect(async () => {
      for await (const item of queue) seen.push(item)
    }).rejects.toThrow('producer failed')
    expect(seen).toEqual([1])
  })

  it('ends iteration cleanly when closed with no error and no pending items', async () => {
    const queue = new BoundedQueue<number>(4)
    queue.close()

    const seen: number[] = []
    for await (const item of queue) seen.push(item)
    expect(seen).toEqual([])
  })
})
