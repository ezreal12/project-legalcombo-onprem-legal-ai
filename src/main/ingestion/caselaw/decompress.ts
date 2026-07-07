// Decompressor seam for the operator "pre-decompress" (--tables-dir) workflow.
// Default is the portable pure-JS unbzip2-stream (same lib the pipeline uses
// inline); an optional system `bzip2 -dc` fast-path is available when the
// binary is present — pure-JS bz2 is CPU-slow on the 5 GB dockets file, so the
// full-scale runbook prefers the system binary. The library never *requires* it.

import { spawn, spawnSync } from 'node:child_process'
import { createReadStream, createWriteStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import unbzip2 from 'unbzip2-stream'

export interface DecompressOptions {
  /** Use a system bzip2/lbzip2 binary when available (default: auto-detect). */
  useSystemBinary?: boolean
}

/** True if a system `bzip2` binary is on PATH. */
export function systemBzip2Available(): boolean {
  const probe = spawnSync('bzip2', ['--help'], { stdio: 'ignore' })
  return probe.error === undefined && probe.status !== null
}

/** Decompresses a `.csv.bz2` file to a plain file at `destPath`. */
export async function decompressBz2(
  srcPath: string,
  destPath: string,
  options: DecompressOptions = {},
): Promise<void> {
  const useSystem = options.useSystemBinary ?? systemBzip2Available()
  if (useSystem) {
    await decompressWithSystemBinary(srcPath, destPath)
  } else {
    await pipeline(createReadStream(srcPath), unbzip2(), createWriteStream(destPath))
  }
}

function decompressWithSystemBinary(srcPath: string, destPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const out = createWriteStream(destPath)
    const child = spawn('bzip2', ['-dc', srcPath])
    child.on('error', reject)
    out.on('error', reject)
    child.stdout.pipe(out)
    child.on('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`bzip2 exited with code ${code}`))
    })
  })
}
