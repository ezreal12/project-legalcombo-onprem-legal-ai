import type { MatterRecord, MatterDeleteResult } from '../../shared/matter/matter'
import {
  MATTER_CREATE_CHANNEL,
  MATTER_LIST_CHANNEL,
  MATTER_DELETE_CHANNEL,
} from '../../shared/matterIpcChannels'

export { MATTER_CREATE_CHANNEL, MATTER_LIST_CHANNEL, MATTER_DELETE_CHANNEL }

/**
 * The single method this module needs from Electron's `ipcMain`. Injected as an
 * interface (rather than importing `ipcMain` directly) so the handlers are
 * unit-testable under Node without an Electron runtime.
 */
export interface IpcHandleRegistrar {
  handle(channel: string, listener: (event: unknown, ...args: unknown[]) => unknown): void
}

/** The subset of {@link MatterService} the IPC layer depends on. */
export interface MatterServiceLike {
  createMatter(title: string): MatterRecord
  listMatters(): MatterRecord[]
  deleteMatter(matterId: string): MatterDeleteResult
}

/**
 * Register the matter CRUD IPC handlers. Thin adapters over {@link MatterService}
 * that validate the renderer-supplied arguments — an IPC boundary must never
 * trust its inputs, especially since `matterId` flows into filesystem paths.
 * Call once inside `app.whenReady()`.
 */
export function registerMatterIpc(ipc: IpcHandleRegistrar, service: MatterServiceLike): void {
  ipc.handle(MATTER_CREATE_CHANNEL, (_event, title) => {
    if (typeof title !== 'string') throw new Error('matter create requires a string title')
    return service.createMatter(title)
  })

  ipc.handle(MATTER_LIST_CHANNEL, () => service.listMatters())

  ipc.handle(MATTER_DELETE_CHANNEL, (_event, matterId) => {
    if (typeof matterId !== 'string') throw new Error('matter delete requires a string matterId')
    return service.deleteMatter(matterId)
  })
}
