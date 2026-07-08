import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  registerMatterDocumentIpc,
  MATTER_DOC_MAX_UPLOAD_BYTES,
  type MatterDocumentServiceLike,
} from '../../../src/main/ipc/matterDocumentIpc'
import {
  MATTER_DOC_UPLOAD_CHANNEL,
  MATTER_DOC_LIST_CHANNEL,
} from '../../../src/shared/matterDocumentIpcChannels'
import type { MatterDocumentRecord } from '../../../src/shared/matterDocs/matterDocument'

const RECORD: MatterDocumentRecord = {
  documentId: 'doc-1',
  matterId: 'm1',
  originalName: 'brief.pdf',
  mime: 'application/pdf',
  sha256: 'a'.repeat(64),
  chunkCount: 2,
  createdAt: '2026-07-08T00:00:00.000Z',
}

function fakeRegistrar() {
  const handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
  return {
    handle: (channel: string, listener: (event: unknown, ...args: unknown[]) => unknown) =>
      handlers.set(channel, listener),
    // ipcRenderer.invoke always returns a promise, and ipcMain rejects it when a
    // handler throws synchronously — model that so validation throws surface as rejections.
    invoke: (channel: string, ...args: unknown[]) =>
      Promise.resolve().then(() => handlers.get(channel)!({}, ...args)),
    handlers,
  }
}

let service: MatterDocumentServiceLike & {
  uploadDocument: ReturnType<typeof vi.fn>
  listDocuments: ReturnType<typeof vi.fn>
}
let ipc: ReturnType<typeof fakeRegistrar>

beforeEach(() => {
  service = {
    uploadDocument: vi.fn(async () => RECORD),
    listDocuments: vi.fn(() => [RECORD]),
  }
  ipc = fakeRegistrar()
  registerMatterDocumentIpc(ipc, service)
})

describe('registerMatterDocumentIpc', () => {
  it('registers the upload and list channels', () => {
    expect(ipc.handlers.has(MATTER_DOC_UPLOAD_CHANNEL)).toBe(true)
    expect(ipc.handlers.has(MATTER_DOC_LIST_CHANNEL)).toBe(true)
  })

  it('forwards a valid upload (ArrayBuffer bytes) to the service as a Buffer', async () => {
    const bytes = new Uint8Array([1, 2, 3, 4]).buffer
    const result = await ipc.invoke(MATTER_DOC_UPLOAD_CHANNEL, {
      matterId: 'm1',
      filename: 'brief.pdf',
      bytes,
    })
    expect(result).toEqual(RECORD)
    const arg = service.uploadDocument.mock.calls[0][0]
    expect(arg.matterId).toBe('m1')
    expect(arg.filename).toBe('brief.pdf')
    expect(Buffer.isBuffer(arg.bytes)).toBe(true)
    expect([...arg.bytes]).toEqual([1, 2, 3, 4])
  })

  it('accepts Uint8Array bytes too', async () => {
    await ipc.invoke(MATTER_DOC_UPLOAD_CHANNEL, {
      matterId: 'm1',
      filename: 'brief.pdf',
      bytes: new Uint8Array([9, 8]),
    })
    const arg = service.uploadDocument.mock.calls[0][0]
    expect([...arg.bytes]).toEqual([9, 8])
  })

  it('rejects an upload with a non-string matterId', async () => {
    await expect(
      ipc.invoke(MATTER_DOC_UPLOAD_CHANNEL, { matterId: 42, filename: 'x.pdf', bytes: new Uint8Array() }),
    ).rejects.toThrow(/matterId/i)
    expect(service.uploadDocument).not.toHaveBeenCalled()
  })

  it('rejects an upload with a non-string filename', async () => {
    await expect(
      ipc.invoke(MATTER_DOC_UPLOAD_CHANNEL, { matterId: 'm1', filename: null, bytes: new Uint8Array() }),
    ).rejects.toThrow(/filename/i)
  })

  it('rejects an upload whose bytes are not binary', async () => {
    await expect(
      ipc.invoke(MATTER_DOC_UPLOAD_CHANNEL, { matterId: 'm1', filename: 'x.pdf', bytes: 'not binary' }),
    ).rejects.toThrow(/bytes/i)
  })

  it('rejects an upload larger than the size cap before touching the service (CWE-400 guard)', async () => {
    const oversized = new Uint8Array(MATTER_DOC_MAX_UPLOAD_BYTES + 1)
    await expect(
      ipc.invoke(MATTER_DOC_UPLOAD_CHANNEL, { matterId: 'm1', filename: 'huge.pdf', bytes: oversized }),
    ).rejects.toThrow(/too large|size/i)
    expect(service.uploadDocument).not.toHaveBeenCalled()
  })

  it('accepts an upload exactly at the size cap', async () => {
    const atCap = new Uint8Array(MATTER_DOC_MAX_UPLOAD_BYTES)
    await expect(
      ipc.invoke(MATTER_DOC_UPLOAD_CHANNEL, { matterId: 'm1', filename: 'max.pdf', bytes: atCap }),
    ).resolves.toEqual(RECORD)
  })

  it('forwards a valid list request', async () => {
    const result = await ipc.invoke(MATTER_DOC_LIST_CHANNEL, 'm1')
    expect(result).toEqual([RECORD])
    expect(service.listDocuments).toHaveBeenCalledWith('m1')
  })

  it('rejects a list request with a non-string matterId', async () => {
    await expect(ipc.invoke(MATTER_DOC_LIST_CHANNEL, 99)).rejects.toThrow(/matterId/i)
  })
})
