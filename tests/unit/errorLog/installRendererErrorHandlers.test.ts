import { describe, it, expect, vi } from 'vitest'
import { installRendererErrorHandlers } from '../../../src/shared/errorLog/installRendererErrorHandlers'

/** A fake EventTarget that records listeners so the test can fire synthetic events. */
function fakeTarget() {
  const listeners = new Map<string, (e: unknown) => void>()
  return {
    addEventListener(type: string, cb: (e: any) => void): void {
      listeners.set(type, cb)
    },
    fire(type: string, event: unknown): void {
      listeners.get(type)?.(event)
    },
  }
}

describe('installRendererErrorHandlers', () => {
  it('forwards window "error" events as whitelisted report events', () => {
    const target = fakeTarget()
    const report = vi.fn()
    installRendererErrorHandlers(target, { report })

    target.fire('error', { message: 'render boom', error: { stack: 'at render' } })

    expect(report).toHaveBeenCalledWith({ level: 'error', message: 'render boom', stack: 'at render' })
  })

  it('forwards "unhandledrejection" events, handling a non-Error reason', () => {
    const target = fakeTarget()
    const report = vi.fn()
    installRendererErrorHandlers(target, { report })

    target.fire('unhandledrejection', { reason: new Error('promise boom') })
    expect(report.mock.calls[0][0]).toMatchObject({ message: 'promise boom', level: 'error' })

    target.fire('unhandledrejection', { reason: 'plain reason' })
    expect(report.mock.calls[1][0]).toMatchObject({ message: 'plain reason' })
  })

  it('never forwards a message/stack that carries obviously sensitive-looking payload keys', () => {
    // The renderer handler only ever reads message/stack — extra keys on the event are ignored.
    const target = fakeTarget()
    const report = vi.fn()
    installRendererErrorHandlers(target, { report })

    target.fire('error', { message: 'boom', error: { stack: 's' }, queryText: 'SECRET' })

    expect(Object.keys(report.mock.calls[0][0]).sort()).toEqual(['level', 'message', 'stack'])
  })
})
