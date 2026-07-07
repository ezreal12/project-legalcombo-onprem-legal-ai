import { describe, it, expect } from 'vitest'
import { createMainWindowOptions } from '../../src/shared/windowConfig'

describe('createMainWindowOptions', () => {
  it('enables contextIsolation and sandbox, disables nodeIntegration (security hardening)', () => {
    const opts = createMainWindowOptions({ preloadPath: '/tmp/preload.js' })

    expect(opts.webPreferences?.contextIsolation).toBe(true)
    expect(opts.webPreferences?.nodeIntegration).toBe(false)
    expect(opts.webPreferences?.sandbox).toBe(true)
  })

  it('passes the preload path through to webPreferences', () => {
    const opts = createMainWindowOptions({ preloadPath: '/app/out/preload/index.js' })

    expect(opts.webPreferences?.preload).toBe('/app/out/preload/index.js')
  })

  it('applies default width/height when not provided and does not show on create', () => {
    const opts = createMainWindowOptions({ preloadPath: '/tmp/preload.js' })

    expect(opts.width).toBe(1280)
    expect(opts.height).toBe(800)
    expect(opts.show).toBe(false)
  })

  it('honours explicit width/height overrides', () => {
    const opts = createMainWindowOptions({ preloadPath: '/tmp/preload.js', width: 1024, height: 640 })

    expect(opts.width).toBe(1024)
    expect(opts.height).toBe(640)
  })
})
