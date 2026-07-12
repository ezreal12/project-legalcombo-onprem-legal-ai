// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useAuditLog } from '../../../src/renderer/src/hooks/useAuditLog'
import type { AuditLogEntry } from '../../../src/shared/audit/auditSearch'

function entry(): AuditLogEntry {
  return {
    entryId: 1,
    userId: 'local-user',
    matterId: null,
    timestamp: '2026-07-01T00:00:00.000Z',
    queryText: 'q',
    retrievedSources: [],
    responseText: 'r',
    coverageGap: false,
    prevHash: 'p',
    entryHash: 'h',
  }
}

let search: ReturnType<typeof vi.fn>
let exportFn: ReturnType<typeof vi.fn>

beforeEach(() => {
  search = vi.fn().mockResolvedValue({ entries: [entry()] })
  exportFn = vi.fn().mockResolvedValue({ ok: true, entryCount: 1 })
  ;(window as unknown as { appShell: unknown }).appShell = {
    auditLog: { search, export: exportFn },
  }
})

afterEach(() => {
  delete (window as unknown as { appShell?: unknown }).appShell
})

describe('useAuditLog', () => {
  it('search() calls the bridge with the filter and lands in the success state with entries', async () => {
    const { result } = renderHook(() => useAuditLog())

    act(() => result.current.search({ matterId: 'm1' }))
    expect(result.current.searchState.status).toBe('searching')
    expect(search).toHaveBeenCalledWith({ matterId: 'm1' })

    await waitFor(() => expect(result.current.searchState.status).toBe('success'))
    expect(result.current.searchState.entries).toEqual([entry()])
  })

  it('search() carries truncated:true from the bridge result into search state', async () => {
    search.mockResolvedValueOnce({ entries: [entry()], truncated: true })
    const { result } = renderHook(() => useAuditLog())

    act(() => result.current.search({}))

    await waitFor(() => expect(result.current.searchState.status).toBe('success'))
    expect(result.current.searchState.truncated).toBe(true)
  })

  it('search() lands in the error state when the bridge rejects', async () => {
    search.mockRejectedValueOnce(new Error('db down'))
    const { result } = renderHook(() => useAuditLog())

    act(() => result.current.search({}))

    await waitFor(() => expect(result.current.searchState.status).toBe('error'))
    expect(result.current.searchState.error).toBe('db down')
  })

  it('exportLog() calls the bridge with the filter and format, landing in success on {ok:true}', async () => {
    const { result } = renderHook(() => useAuditLog())

    act(() => result.current.exportLog({ matterId: 'm1' }, 'csv'))
    expect(result.current.exportState.status).toBe('exporting')
    expect(exportFn).toHaveBeenCalledWith({ matterId: 'm1' }, 'csv')

    await waitFor(() => expect(result.current.exportState.status).toBe('success'))
  })

  it('exportLog() lands in the error state when the bridge resolves {ok:false}', async () => {
    exportFn.mockResolvedValueOnce({ ok: false, error: 'disk full' })
    const { result } = renderHook(() => useAuditLog())

    act(() => result.current.exportLog({}, 'pdf'))

    await waitFor(() => expect(result.current.exportState.status).toBe('error'))
    expect(result.current.exportState.error).toBe('disk full')
  })
})
