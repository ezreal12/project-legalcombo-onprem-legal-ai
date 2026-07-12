import { describe, it, expect, vi } from 'vitest'
import { registerAuditExportIpc } from '../../../src/main/ipc/auditExportIpc'
import { AUDIT_EXPORT_CHANNEL } from '../../../src/shared/auditExportIpcChannels'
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

function makeDeps(overrides: Record<string, unknown> = {}) {
  return {
    search: vi.fn().mockReturnValue({ entries: [entry()], truncated: false }),
    ensureCheckpoint: vi.fn().mockReturnValue({
      seq: 1,
      headHash: 'H',
      signature: 'S',
      pubkeyId: 'P',
      createdUtc: '2026-07-12T10:00:00.000Z',
    }),
    getPublicKeyPem: vi.fn().mockReturnValue('PEM'),
    buildBundle: vi.fn().mockResolvedValue(new Uint8Array([1, 2, 3])),
    writeFile: vi.fn().mockResolvedValue(undefined),
    revealFile: vi.fn(),
    exportsDir: '/exports',
    ...overrides,
  }
}

describe('registerAuditExportIpc', () => {
  it('searches, ensures a checkpoint, builds the bundle, writes it, and reveals it', async () => {
    const ipc = fakeIpc()
    const deps = makeDeps()
    registerAuditExportIpc(ipc, deps as never)

    const handler = ipc.handlers.get(AUDIT_EXPORT_CHANNEL)!
    const result = await handler({}, { filter: { matterId: 'm1' }, format: 'csv' })

    expect(deps.search).toHaveBeenCalledWith({ matterId: 'm1' })
    expect(deps.ensureCheckpoint).toHaveBeenCalled()
    expect(deps.buildBundle).toHaveBeenCalledWith(
      expect.objectContaining({
        entries: [entry()],
        format: 'csv',
        checkpoint: expect.objectContaining({ seq: 1, publicKeyPem: 'PEM' }),
      }),
    )
    expect(deps.writeFile).toHaveBeenCalled()
    expect(deps.revealFile).toHaveBeenCalled()
    expect(result).toEqual({ ok: true, entryCount: 1, truncated: false })
  })

  it('omits the checkpoint from the bundle request when the log is empty (ensureCheckpoint returns null)', async () => {
    const ipc = fakeIpc()
    const deps = makeDeps({
      search: vi.fn().mockReturnValue({ entries: [], truncated: false }),
      ensureCheckpoint: vi.fn().mockReturnValue(null),
    })
    registerAuditExportIpc(ipc, deps as never)

    const handler = ipc.handlers.get(AUDIT_EXPORT_CHANNEL)!
    const result = await handler({}, { filter: {}, format: 'csv' })

    expect(deps.buildBundle).toHaveBeenCalledWith(expect.objectContaining({ checkpoint: null }))
    expect(result).toEqual({ ok: true, entryCount: 0, truncated: false })
  })

  it('propagates truncated:true in the result and appends a truncation notice to the bundle guide text', async () => {
    const ipc = fakeIpc()
    const deps = makeDeps({ search: vi.fn().mockReturnValue({ entries: [entry()], truncated: true }) })
    registerAuditExportIpc(ipc, deps as never)

    const handler = ipc.handlers.get(AUDIT_EXPORT_CHANNEL)!
    const result = await handler({}, { filter: {}, format: 'csv' })

    expect(result).toEqual({ ok: true, entryCount: 1, truncated: true })
    expect(deps.buildBundle).toHaveBeenCalledWith(
      expect.objectContaining({ guideText: expect.stringContaining('최근') }),
    )
  })

  it('does not append a truncation notice when the result was not truncated', async () => {
    const ipc = fakeIpc()
    const deps = makeDeps()
    registerAuditExportIpc(ipc, deps as never)

    const handler = ipc.handlers.get(AUDIT_EXPORT_CHANNEL)!
    await handler({}, { filter: {}, format: 'csv' })

    const call = deps.buildBundle.mock.calls[0]![0] as { guideText: string }
    expect(call.guideText).not.toContain('최근')
  })

  it('returns {ok:false, error} instead of throwing when bundling fails', async () => {
    const ipc = fakeIpc()
    const deps = makeDeps({ buildBundle: vi.fn().mockRejectedValue(new Error('disk full')) })
    registerAuditExportIpc(ipc, deps as never)

    const handler = ipc.handlers.get(AUDIT_EXPORT_CHANNEL)!
    const result = await handler({}, { filter: {}, format: 'pdf' })

    expect(result).toEqual({ ok: false, error: 'disk full' })
    expect(deps.revealFile).not.toHaveBeenCalled()
  })

  it('rejects a malformed request payload rather than trusting the renderer', async () => {
    const ipc = fakeIpc()
    const deps = makeDeps()
    registerAuditExportIpc(ipc, deps as never)

    const handler = ipc.handlers.get(AUDIT_EXPORT_CHANNEL)!
    const result = await handler({}, { filter: {}, format: 'not-a-format' })

    expect(result.ok).toBe(false)
    expect(deps.search).not.toHaveBeenCalled()
  })

  it('rejects a request whose filter has a malformed field rather than trusting the renderer', async () => {
    const ipc = fakeIpc()
    const deps = makeDeps()
    registerAuditExportIpc(ipc, deps as never)

    const handler = ipc.handlers.get(AUDIT_EXPORT_CHANNEL)!
    const result = await handler({}, { filter: { matterId: 42 }, format: 'csv' })

    expect(result).toEqual({ ok: false, error: expect.stringMatching(/matterId/i) })
    expect(deps.search).not.toHaveBeenCalled()
  })
})
