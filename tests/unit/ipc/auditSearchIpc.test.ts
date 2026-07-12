import { describe, it, expect, vi } from 'vitest'
import { registerAuditSearchIpc } from '../../../src/main/ipc/auditSearchIpc'
import { AUDIT_SEARCH_CHANNEL } from '../../../src/shared/auditSearchIpcChannels'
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

function fakeIpc(): { handle: ReturnType<typeof vi.fn>; handlers: Map<string, Function> } {
  const handlers = new Map<string, Function>()
  const handle = vi.fn((channel: string, listener: Function) => handlers.set(channel, listener))
  return { handle, handlers }
}

describe('registerAuditSearchIpc', () => {
  it('registers a handler on the audit search channel that returns the search results', async () => {
    const ipc = fakeIpc()
    const search = vi.fn().mockReturnValue({ entries: [entry()], truncated: false })
    registerAuditSearchIpc(ipc, { search })

    const handler = ipc.handlers.get(AUDIT_SEARCH_CHANNEL)!
    const result = await handler({}, { matterId: 'm1' })

    expect(search).toHaveBeenCalledWith({ matterId: 'm1' })
    expect(result).toEqual({ entries: [entry()], truncated: false })
  })

  it('propagates truncated: true from the search result rather than dropping it', async () => {
    const ipc = fakeIpc()
    const search = vi.fn().mockReturnValue({ entries: [entry()], truncated: true })
    registerAuditSearchIpc(ipc, { search })

    const handler = ipc.handlers.get(AUDIT_SEARCH_CHANNEL)!
    const result = await handler({}, {})

    expect(result).toEqual({ entries: [entry()], truncated: true })
  })

  it('rejects a malformed filter payload rather than trusting the renderer', async () => {
    const ipc = fakeIpc()
    const search = vi.fn()
    registerAuditSearchIpc(ipc, { search })

    const handler = ipc.handlers.get(AUDIT_SEARCH_CHANNEL)!
    await expect(handler({}, 'not-an-object')).rejects.toThrow(/filter/i)
    expect(search).not.toHaveBeenCalled()
  })

  it('rejects a filter with a non-string, non-null matterId', async () => {
    const ipc = fakeIpc()
    const search = vi.fn()
    registerAuditSearchIpc(ipc, { search })

    const handler = ipc.handlers.get(AUDIT_SEARCH_CHANNEL)!
    await expect(handler({}, { matterId: ['not', 'a', 'string'] })).rejects.toThrow(/matterId/i)
    expect(search).not.toHaveBeenCalled()
  })

  it('rejects a filter with a malformed dateFrom', async () => {
    const ipc = fakeIpc()
    const search = vi.fn()
    registerAuditSearchIpc(ipc, { search })

    const handler = ipc.handlers.get(AUDIT_SEARCH_CHANNEL)!
    await expect(handler({}, { dateFrom: 'not-a-date' })).rejects.toThrow(/dateFrom/i)
    expect(search).not.toHaveBeenCalled()
  })

  it('rejects a filter with a non-boolean coverageGapOnly', async () => {
    const ipc = fakeIpc()
    const search = vi.fn()
    registerAuditSearchIpc(ipc, { search })

    const handler = ipc.handlers.get(AUDIT_SEARCH_CHANNEL)!
    await expect(handler({}, { coverageGapOnly: 'yes' })).rejects.toThrow(/coverageGapOnly/i)
    expect(search).not.toHaveBeenCalled()
  })
})
