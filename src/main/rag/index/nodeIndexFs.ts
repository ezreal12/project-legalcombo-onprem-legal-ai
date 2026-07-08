// Real filesystem wiring for the IndexFs seam. Thin adapter over
// node:fs/promises; the atomic-swap logic that uses it is unit-tested against a
// fake, and this adapter is exercised for real by the retriever test.

import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import type { IndexFs } from './atomicSwap'

export const nodeIndexFs: IndexFs = {
  readFile: (path) => readFile(path, 'utf8'),
  writeFile: (path, data) => writeFile(path, data, 'utf8'),
  rename: (from, to) => rename(from, to),
  mkdir: async (path) => {
    await mkdir(path, { recursive: true })
  },
  readdir: (path) => readdir(path),
  rm: async (path) => {
    await rm(path, { recursive: true, force: true })
  },
}
