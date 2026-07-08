import { describe, it, expect, vi } from 'vitest'
import { EventEmitter } from 'node:events'
import { installMainErrorHandlers } from '../../../src/main/errorLog/exceptionHandlers'

describe('installMainErrorHandlers', () => {
  it('funnels uncaughtException into the logger stamped as source "main"', () => {
    const emitter = new EventEmitter()
    const log = vi.fn()
    installMainErrorHandlers({ log }, emitter as unknown as NodeJS.Process)

    emitter.emit('uncaughtException', new Error('kaboom-main'))

    expect(log).toHaveBeenCalledTimes(1)
    const [event, source] = log.mock.calls[0]
    expect(source).toBe('main')
    expect(event).toMatchObject({ message: 'kaboom-main', level: 'error' })
  })

  it('funnels unhandledRejection (including non-Error reasons) into the logger', () => {
    const emitter = new EventEmitter()
    const log = vi.fn()
    installMainErrorHandlers({ log }, emitter as unknown as NodeJS.Process)

    emitter.emit('unhandledRejection', 'string-reason')

    expect(log).toHaveBeenCalledTimes(1)
    expect(log.mock.calls[0][0]).toMatchObject({ message: 'string-reason' })
    expect(log.mock.calls[0][1]).toBe('main')
  })
})
