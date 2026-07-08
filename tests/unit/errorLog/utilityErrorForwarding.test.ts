import { describe, it, expect, vi } from 'vitest'
import { EventEmitter } from 'node:events'
import {
  forwardUtilityError,
  installUtilityErrorForwarding,
} from '../../../src/utility/llm/errorForwarding'
import { routeChildMessage } from '../../../src/main/llm/childErrorRouting'
import { ERROR_LOG_MESSAGE_KEY } from '../../../src/shared/errorLog/record'

describe('forwardUtilityError', () => {
  it('posts a tagged, whitelisted error event to the parent', () => {
    const post = vi.fn()
    forwardUtilityError(post, new Error('utility boom'))

    expect(post).toHaveBeenCalledTimes(1)
    const msg = post.mock.calls[0][0]
    expect(msg[ERROR_LOG_MESSAGE_KEY]).toMatchObject({ message: 'utility boom', level: 'error' })
  })
})

describe('installUtilityErrorForwarding', () => {
  it('registers process handlers that forward uncaught errors and rejections', () => {
    const emitter = new EventEmitter()
    const post = vi.fn()
    installUtilityErrorForwarding(emitter as unknown as NodeJS.Process, post)

    emitter.emit('uncaughtException', new Error('u1'))
    emitter.emit('unhandledRejection', 'r1')

    expect(post).toHaveBeenCalledTimes(2)
    expect(post.mock.calls[0][0][ERROR_LOG_MESSAGE_KEY]).toMatchObject({ message: 'u1' })
    expect(post.mock.calls[1][0][ERROR_LOG_MESSAGE_KEY]).toMatchObject({ message: 'r1' })
  })
})

describe('routeChildMessage', () => {
  it('funnels a tagged child error message to onChildLog and reports it handled', () => {
    const onChildLog = vi.fn()
    const handled = routeChildMessage({ [ERROR_LOG_MESSAGE_KEY]: { message: 'from child' } }, onChildLog)

    expect(handled).toBe(true)
    expect(onChildLog).toHaveBeenCalledWith({ message: 'from child' })
  })

  it('ignores ordinary (non-error) child messages', () => {
    const onChildLog = vi.fn()
    expect(routeChildMessage({ some: 'data' }, onChildLog)).toBe(false)
    expect(routeChildMessage(null, onChildLog)).toBe(false)
    expect(onChildLog).not.toHaveBeenCalled()
  })
})
