import { join } from 'node:path'

export interface AuditFontContext {
  /** `app.isPackaged` — true in a packaged electron-builder build. */
  isPackaged: boolean
  /** `process.resourcesPath` — where extraResources (the bundled font) land. */
  resourcesPath: string
  /** `app.getAppPath()` — the repo root in dev. */
  appRootDir: string
}

const FONT_FILENAME = 'noto-sans-kr-regular.woff'

/**
 * Resolve the on-disk path of the Korean-capable font used to render the
 * audit-export PDF ledger (TASK-019). Unlike the multi-GB GGUF models
 * (`resolveModelsDir`), this ~870KB font is committed to the repo at
 * `resources/fonts/` rather than downloaded — so in a packaged build it
 * ships via electron-builder `extraResources: [{ from: 'resources/fonts', to:
 * 'fonts' }]`, landing directly under `resourcesPath/fonts`; in dev it is
 * read straight from the repo tree.
 *
 * Pure (all inputs passed explicitly) so it is unit-testable without
 * Electron, mirroring `resolveModelsDir`.
 */
export function resolveAuditFontPath(ctx: AuditFontContext): string {
  const dir = ctx.isPackaged ? join(ctx.resourcesPath, 'fonts') : join(ctx.appRootDir, 'resources', 'fonts')
  return join(dir, FONT_FILENAME)
}
