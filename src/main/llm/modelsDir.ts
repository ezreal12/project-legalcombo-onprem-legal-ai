import { join } from 'node:path'

export interface ModelsDirContext {
  /** `app.isPackaged` — true in a packaged electron-builder build. */
  isPackaged: boolean
  /** `process.resourcesPath` — where extraResources (the bundled GGUFs) land. */
  resourcesPath: string
  /** `app.getPath('userData')` — dev/unpackaged model location. */
  userDataDir: string
}

/**
 * Resolve the directory the bundled GGUF models live in.
 *
 * In a packaged build the multi-GB models are shipped via electron-builder
 * `extraResources: [{ to: 'models' }]`, which copies them UNCOMPRESSED into
 * `process.resourcesPath/models` — NOT into userData. In dev there is no
 * packaged resources dir, so models resolve under userData (matching the
 * previous hard-coded behaviour).
 *
 * Pure (all inputs passed explicitly) so it is unit-testable without Electron,
 * mirroring the dev-vs-packaged path bridge in `src/main/db/vec.ts`.
 */
export function resolveModelsDir({ isPackaged, resourcesPath, userDataDir }: ModelsDirContext): string {
  return join(isPackaged ? resourcesPath : userDataDir, 'models')
}
