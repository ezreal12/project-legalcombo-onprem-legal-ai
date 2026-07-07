import { describe, it, expect } from 'vitest'
import { resolveRendererTarget } from '../../src/shared/rendererTarget'

describe('resolveRendererTarget', () => {
  it('resolves to the dev server URL when one is provided', () => {
    const target = resolveRendererTarget({
      devServerUrl: 'http://localhost:5173',
      indexHtmlPath: '/app/out/renderer/index.html',
    })

    expect(target).toEqual({ kind: 'url', url: 'http://localhost:5173' })
  })

  it('resolves to the built index.html file when no dev server URL is provided', () => {
    const target = resolveRendererTarget({
      indexHtmlPath: '/app/out/renderer/index.html',
    })

    expect(target).toEqual({ kind: 'file', path: '/app/out/renderer/index.html' })
  })
})
