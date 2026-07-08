import { describe, it, expect, vi } from 'vitest'
import { registerMatterIpc, type IpcHandleRegistrar } from '../../../src/main/ipc/matterIpc'
import {
  MATTER_CREATE_CHANNEL,
  MATTER_LIST_CHANNEL,
  MATTER_DELETE_CHANNEL,
} from '../../../src/shared/matterIpcChannels'
import { MATTER_DELETE_AUDIT_NOTICE, type MatterRecord } from '../../../src/shared/matter/matter'

type Handler = (event: unknown, ...args: unknown[]) => unknown

function fakeIpc(): IpcHandleRegistrar & { invoke: (ch: string, ...a: unknown[]) => unknown } {
  const handlers = new Map<string, Handler>()
  return {
    handle: (channel, listener) => handlers.set(channel, listener as Handler),
    invoke: (channel, ...args) => {
      const h = handlers.get(channel)
      if (!h) throw new Error(`no handler for ${channel}`)
      return h({}, ...args)
    },
  }
}

const record: MatterRecord = { matterId: 'm-1', title: 'Acme', createdAt: '2026-07-08T00:00:00Z' }

function fakeService() {
  return {
    createMatter: vi.fn((_title: string) => record),
    listMatters: vi.fn(() => [record]),
    deleteMatter: vi.fn((matterId: string) => ({ matterId, auditNotice: MATTER_DELETE_AUDIT_NOTICE })),
  }
}

describe('registerMatterIpc', () => {
  it('create forwards the title to the service and returns the new record', () => {
    const ipc = fakeIpc()
    const service = fakeService()
    registerMatterIpc(ipc, service)

    expect(ipc.invoke(MATTER_CREATE_CHANNEL, 'Acme')).toEqual(record)
    expect(service.createMatter).toHaveBeenCalledWith('Acme')
  })

  it('list returns the matters from the service', () => {
    const ipc = fakeIpc()
    const service = fakeService()
    registerMatterIpc(ipc, service)

    expect(ipc.invoke(MATTER_LIST_CHANNEL)).toEqual([record])
    expect(service.listMatters).toHaveBeenCalledOnce()
  })

  it('delete forwards the id and returns the audit-retention result', () => {
    const ipc = fakeIpc()
    const service = fakeService()
    registerMatterIpc(ipc, service)

    expect(ipc.invoke(MATTER_DELETE_CHANNEL, 'm-1')).toEqual({
      matterId: 'm-1',
      auditNotice: MATTER_DELETE_AUDIT_NOTICE,
    })
    expect(service.deleteMatter).toHaveBeenCalledWith('m-1')
  })

  it('rejects a create with a non-string title (defensive against a hostile renderer)', () => {
    const ipc = fakeIpc()
    const service = fakeService()
    registerMatterIpc(ipc, service)

    expect(() => ipc.invoke(MATTER_CREATE_CHANNEL, 42)).toThrow(/title/i)
    expect(service.createMatter).not.toHaveBeenCalled()
  })

  it('rejects a delete with a non-string id', () => {
    const ipc = fakeIpc()
    const service = fakeService()
    registerMatterIpc(ipc, service)

    expect(() => ipc.invoke(MATTER_DELETE_CHANNEL, { evil: true })).toThrow(/matterId/i)
    expect(service.deleteMatter).not.toHaveBeenCalled()
  })
})
