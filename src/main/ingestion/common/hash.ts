// Shared sha256/bytes streaming hash, used wherever a bulk table or
// downloaded file needs an integrity digest without buffering it whole.

import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'

export interface HashResult {
  bytes: number
  sha256: string
}

/** Streams `path` through sha256, returning its size and hex digest. */
export function hashFile(path: string): Promise<HashResult> {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256')
    let bytes = 0
    const rs = createReadStream(path)
    rs.on('data', (chunk: Buffer) => {
      bytes += chunk.length
      hash.update(chunk)
    })
    rs.on('end', () => resolve({ bytes, sha256: hash.digest('hex') }))
    rs.on('error', reject)
  })
}
