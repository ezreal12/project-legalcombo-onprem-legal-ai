/**
 * Renderer-side global error capture (TASK-005). Listens for uncaught `error` and
 * `unhandledrejection` events and forwards a minimal {level,message,stack} shape to the
 * injected reporter (which sends it over IPC to the main process, where it is
 * re-whitelisted before touching disk). Reads ONLY message/stack — never any other key
 * that might ride along on the event — so matter data can't leak from the renderer.
 */

/** The whitelisted event the renderer forwards. Matches the main-side LogEvent shape. */
export interface RendererErrorEvent {
  readonly level: 'error'
  readonly message: string
  readonly stack: string | null
}

export interface RendererErrorReporter {
  readonly report: (event: RendererErrorEvent) => void
}

/** Minimal EventTarget slice used here (usually `window`), kept fakeable for tests. */
export interface RendererErrorTarget {
  addEventListener(type: 'error', listener: (event: { message?: string; error?: unknown }) => void): void
  addEventListener(type: 'unhandledrejection', listener: (event: { reason?: unknown }) => void): void
}

function stackOf(value: unknown): string | null {
  return value && typeof value === 'object' && typeof (value as { stack?: unknown }).stack === 'string'
    ? (value as { stack: string }).stack
    : null
}

function messageOf(reason: unknown, fallback: string): string {
  if (reason instanceof Error) return reason.message
  if (typeof reason === 'string') return reason
  if (reason && typeof reason === 'object' && typeof (reason as { message?: unknown }).message === 'string') {
    return (reason as { message: string }).message
  }
  return fallback
}

export function installRendererErrorHandlers(
  target: RendererErrorTarget,
  reporter: RendererErrorReporter,
): void {
  target.addEventListener('error', (event: { message?: string; error?: unknown }) => {
    reporter.report({
      level: 'error',
      message: typeof event.message === 'string' ? event.message : '',
      stack: stackOf(event.error),
    })
  })

  target.addEventListener('unhandledrejection', (event: { reason?: unknown }) => {
    reporter.report({
      level: 'error',
      message: messageOf(event.reason, 'Unhandled promise rejection'),
      stack: stackOf(event.reason),
    })
  })
}
