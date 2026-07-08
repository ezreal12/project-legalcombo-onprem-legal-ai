import { describe, it, expect, vi } from 'vitest'
import { MatterConnectionCache } from '../../../src/main/db/matterConnectionCache'

/** Minimal fake connection so the LRU logic is tested in isolation. */
function fakeConn() {
  return { close: vi.fn(), closed: false }
}

/** Build a cache whose factory hands out a fresh fake connection per matterId. */
function makeCache(maxOpen: number) {
  const opened = new Map<string, ReturnType<typeof fakeConn>>()
  const open = vi.fn((matterId: string) => {
    const conn = fakeConn()
    opened.set(matterId + ':' + opened.size, conn)
    return conn
  })
  return { cache: new MatterConnectionCache({ maxOpen, open }), open }
}

describe('MatterConnectionCache', () => {
  it('opens a connection on first get and reuses it on the next get (avoids repeated key derivation)', () => {
    const { cache, open } = makeCache(3)

    const first = cache.get('m1')
    const second = cache.get('m1')

    expect(first).toBe(second)
    expect(open).toHaveBeenCalledTimes(1)
  })

  it('caps the number of open connections at maxOpen (AC#3: handles do not accumulate unbounded)', () => {
    const { cache } = makeCache(2)

    cache.get('m1')
    cache.get('m2')
    cache.get('m3')

    expect(cache.size).toBe(2)
  })

  it('evicts (closes) the least-recently-used connection when over capacity', () => {
    const { cache } = makeCache(2)

    const c1 = cache.get('m1')
    cache.get('m2')
    cache.get('m3') // over capacity → m1 (LRU) evicted

    expect(c1.close).toHaveBeenCalledTimes(1)
    expect(cache.has('m1')).toBe(false)
    expect(cache.has('m2')).toBe(true)
    expect(cache.has('m3')).toBe(true)
  })

  it('a recent get() marks an entry most-recently-used so it survives the next eviction', () => {
    const { cache } = makeCache(2)

    const c1 = cache.get('m1')
    cache.get('m2')
    cache.get('m1') // touch m1 → now m2 is LRU
    cache.get('m3') // evicts m2, not m1

    expect(c1.close).not.toHaveBeenCalled()
    expect(cache.has('m1')).toBe(true)
    expect(cache.has('m2')).toBe(false)
  })

  it('evict() closes and forgets a specific connection, and reopens on next get', () => {
    const { cache, open } = makeCache(3)

    const c1 = cache.get('m1')
    cache.evict('m1')

    expect(c1.close).toHaveBeenCalledTimes(1)
    expect(cache.has('m1')).toBe(false)

    cache.get('m1')
    expect(open).toHaveBeenCalledTimes(2)
  })

  it('evict() on an unknown id is a no-op', () => {
    const { cache } = makeCache(2)
    expect(() => cache.evict('never-opened')).not.toThrow()
  })

  it('dispose() closes every open connection and empties the cache', () => {
    const { cache } = makeCache(3)
    const c1 = cache.get('m1')
    const c2 = cache.get('m2')

    cache.dispose()

    expect(c1.close).toHaveBeenCalledTimes(1)
    expect(c2.close).toHaveBeenCalledTimes(1)
    expect(cache.size).toBe(0)
  })

  it('rejects a maxOpen below 1 (a zero-capacity cache is meaningless)', () => {
    expect(() => new MatterConnectionCache({ maxOpen: 0, open: () => fakeConn() })).toThrow(/maxOpen/i)
  })
})
