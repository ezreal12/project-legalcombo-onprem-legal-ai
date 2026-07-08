import { describe, it, expect, vi } from 'vitest'
import { createReportAndReveal } from '../../../src/main/ipc/errorLogIpc'

describe('createReportAndReveal', () => {
  it('creates the bundle, reveals it in the OS file manager, and reports success', async () => {
    const revealFile = vi.fn()
    const result = await createReportAndReveal({
      logRendererError: vi.fn(),
      createReport: () => Promise.resolve({ zipPath: '/reports/legalcombo-report-x.zip', fileCount: 2 }),
      revealFile,
    })

    expect(result).toEqual({ ok: true })
    expect(revealFile).toHaveBeenCalledWith('/reports/legalcombo-report-x.zip')
  })

  it('reports failure (and does not reveal anything) when bundling rejects', async () => {
    const revealFile = vi.fn()
    const result = await createReportAndReveal({
      logRendererError: vi.fn(),
      createReport: () => Promise.reject(new Error('disk full')),
      revealFile,
    })

    expect(result.ok).toBe(false)
    expect(result.error).toContain('disk full')
    expect(revealFile).not.toHaveBeenCalled()
  })

  it('reports failure when bundling throws synchronously (defensive — deps contract is async)', async () => {
    const revealFile = vi.fn()
    const result = await createReportAndReveal({
      logRendererError: vi.fn(),
      createReport: () => {
        throw new Error('disk full')
      },
      revealFile,
    })

    expect(result.ok).toBe(false)
    expect(result.error).toContain('disk full')
    expect(revealFile).not.toHaveBeenCalled()
  })
})
