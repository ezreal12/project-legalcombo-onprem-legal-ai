/**
 * Error-log IPC registrar (TASK-005). Two channels:
 *  - ERROR_LOG_RENDERER_CHANNEL (on): renderer-forwarded errors → re-whitelisted logger.
 *  - REPORT_CREATE_CHANNEL (handle): build the local support zip and reveal it in the OS
 *    file manager. The response is a small {ok}/{ok,error} so the renderer can announce
 *    success/failure via aria-live.
 *
 * All side effects (logging, bundling, revealing) are injected, keeping the report
 * outcome logic pure and unit-testable and this module free of any network primitive.
 */

import { ipcMain } from 'electron'
import { ERROR_LOG_RENDERER_CHANNEL, REPORT_CREATE_CHANNEL } from '../../shared/errorLog/channels'

export interface ReportResult {
  readonly ok: boolean
  readonly error?: string
}

export interface ErrorLogIpcDeps {
  /** Whitelist + append a renderer-forwarded error event. */
  readonly logRendererError: (event: unknown) => void
  /**
   * Build the report bundle; resolves with the written zip path. Async (TASK-005 perf
   * fix) so the multi-megabyte read/compress/write does not block the main-process
   * event loop; may reject on IO failure.
   */
  readonly createReport: () => Promise<{ zipPath: string }>
  /** Reveal the produced file in the OS file manager (e.g. shell.showItemInFolder). */
  readonly revealFile: (path: string) => void
}

/** Pure outcome logic: build → reveal → {ok}, or trap the failure into {ok:false,error}. */
export async function createReportAndReveal(deps: ErrorLogIpcDeps): Promise<ReportResult> {
  try {
    const { zipPath } = await deps.createReport()
    deps.revealFile(zipPath)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

/** Register the error-log IPC handlers. Call once inside `app.whenReady()`. */
export function registerErrorLogIpc(deps: ErrorLogIpcDeps): void {
  ipcMain.on(ERROR_LOG_RENDERER_CHANNEL, (_event, payload: unknown) => {
    deps.logRendererError(payload)
  })
  ipcMain.handle(REPORT_CREATE_CHANNEL, (): Promise<ReportResult> => createReportAndReveal(deps))
}
