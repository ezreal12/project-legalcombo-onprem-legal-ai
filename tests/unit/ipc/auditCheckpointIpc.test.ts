import { describe, it, expect } from 'vitest'
import { registerAuditCheckpointIpc, type IpcHandleRegistrar } from '../../../src/main/ipc/auditCheckpointIpc'
import { AUDIT_CHECKPOINT_PUBLIC_KEY_CHANNEL } from '../../../src/shared/auditCheckpointIpcChannels'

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

describe('registerAuditCheckpointIpc', () => {
  it('returns the injected signer PEM and pubkeyId', async () => {
    const ipc = fakeIpc()
    registerAuditCheckpointIpc(ipc, {
      getSigner: () => ({
        pubkeyId: 'abc123',
        publicKeyPem: '-----BEGIN PUBLIC KEY-----\nfake\n-----END PUBLIC KEY-----',
        sign: () => 'unused',
      }),
    })

    const result = await ipc.invoke(AUDIT_CHECKPOINT_PUBLIC_KEY_CHANNEL)

    expect(result).toEqual({
      pem: '-----BEGIN PUBLIC KEY-----\nfake\n-----END PUBLIC KEY-----',
      pubkeyId: 'abc123',
    })
  })
})
