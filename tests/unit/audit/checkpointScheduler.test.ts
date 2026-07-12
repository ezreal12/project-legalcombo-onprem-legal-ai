import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { startCheckpointScheduler } from '../../../src/main/audit/checkpointScheduler'

describe('startCheckpointScheduler', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('fires createCheckpoint on the given interval', () => {
    const createCheckpointFn = vi.fn()
    startCheckpointScheduler({
      getDb: () => ({}) as never,
      signer: {} as never,
      intervalMs: 1000,
      createCheckpointFn,
    })

    expect(createCheckpointFn).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(createCheckpointFn).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(2000)
    expect(createCheckpointFn).toHaveBeenCalledTimes(3)
  })

  it('createNow() triggers an immediate checkpoint without waiting for the interval', () => {
    const createCheckpointFn = vi.fn()
    const scheduler = startCheckpointScheduler({
      getDb: () => ({}) as never,
      signer: {} as never,
      intervalMs: 60_000,
      createCheckpointFn,
    })

    scheduler.createNow()

    expect(createCheckpointFn).toHaveBeenCalledTimes(1)
  })

  it('stop() clears the interval timer so no further checkpoints fire', () => {
    const createCheckpointFn = vi.fn()
    const scheduler = startCheckpointScheduler({
      getDb: () => ({}) as never,
      signer: {} as never,
      intervalMs: 1000,
      createCheckpointFn,
    })

    scheduler.stop()
    vi.advanceTimersByTime(5000)

    expect(createCheckpointFn).not.toHaveBeenCalled()
  })

  it('routes errors from createCheckpoint to onError instead of throwing / crashing the interval', () => {
    const createCheckpointFn = vi.fn().mockImplementation(() => {
      throw new Error('boom')
    })
    const onError = vi.fn()
    startCheckpointScheduler({
      getDb: () => ({}) as never,
      signer: {} as never,
      intervalMs: 1000,
      createCheckpointFn,
      onError,
    })

    expect(() => vi.advanceTimersByTime(1000)).not.toThrow()
    expect(onError).toHaveBeenCalledTimes(1)
    expect(onError.mock.calls[0]![0]).toBeInstanceOf(Error)

    // interval keeps running after an error
    vi.advanceTimersByTime(1000)
    expect(createCheckpointFn).toHaveBeenCalledTimes(2)
    expect(onError).toHaveBeenCalledTimes(2)
  })

  it('createNow() also routes errors to onError rather than throwing', () => {
    const createCheckpointFn = vi.fn().mockImplementation(() => {
      throw new Error('boom')
    })
    const onError = vi.fn()
    const scheduler = startCheckpointScheduler({
      getDb: () => ({}) as never,
      signer: {} as never,
      intervalMs: 1000,
      createCheckpointFn,
      onError,
    })

    expect(() => scheduler.createNow()).not.toThrow()
    expect(onError).toHaveBeenCalledTimes(1)
  })
})
