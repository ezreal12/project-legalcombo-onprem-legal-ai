// Resumable HTTP(S) downloader for the multi-GB bulk files. Uses node:http/https
// (more controllable than fetch for large resumable transfers): resumes an
// interrupted transfer via a Range request from the current on-disk size,
// retries transient mid-stream failures, and verifies a sha256 over the result.

import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, promises as fsp } from 'node:fs'
import http from 'node:http'
import https from 'node:https'

export interface DownloadResult {
  bytes: number
  sha256: string
}

export interface DownloadOptions {
  /** Max retries after a mid-stream failure (default 3). */
  retries?: number
  /** If set, the final file's sha256 must equal this or the download rejects. */
  expectedSha256?: string
}

export async function downloadFile(
  url: string,
  destPath: string,
  options: DownloadOptions = {},
): Promise<DownloadResult> {
  const maxRetries = options.retries ?? 3

  let attempt = 0
  for (;;) {
    const start = await currentSize(destPath)
    try {
      await downloadOnce(url, destPath, start)
      break
    } catch (err) {
      attempt += 1
      if (attempt > maxRetries) throw err
    }
  }

  const { bytes, sha256 } = await hashFile(destPath)
  if (options.expectedSha256 && sha256 !== options.expectedSha256) {
    throw new Error(
      `sha256 mismatch for ${destPath}: expected ${options.expectedSha256}, got ${sha256}`,
    )
  }
  return { bytes, sha256 }
}

function downloadOnce(url: string, destPath: string, start: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https:') ? https : http
    const headers = start > 0 ? { Range: `bytes=${start}-` } : {}

    const req = lib.get(url, { headers }, (res) => {
      const status = res.statusCode ?? 0
      if (status >= 400) {
        res.resume()
        reject(new Error(`HTTP ${status} for ${url}`))
        return
      }

      // 206 → server honored Range, append; otherwise (re)write from scratch.
      const append = status === 206
      const contentLength = Number(res.headers['content-length'] ?? NaN)
      const ws = createWriteStream(destPath, { flags: append ? 'a' : 'w' })

      let received = 0
      let settled = false

      const fail = (err: Error): void => {
        if (settled) return
        settled = true
        res.unpipe(ws)
        ws.end(() => reject(err)) // flush what we have so resume sees it
      }

      res.on('data', (chunk: Buffer) => {
        received += chunk.length
      })
      res.on('error', fail)
      res.on('aborted', () => fail(new Error('response aborted mid-stream')))
      ws.on('error', fail)

      ws.on('finish', () => {
        if (settled) return
        if (!Number.isNaN(contentLength) && received < contentLength) {
          fail(new Error('incomplete download (received fewer bytes than expected)'))
          return
        }
        settled = true
        resolve()
      })

      res.pipe(ws)
    })

    req.on('error', reject)
  })
}

async function currentSize(path: string): Promise<number> {
  try {
    return (await fsp.stat(path)).size
  } catch {
    return 0
  }
}

function hashFile(path: string): Promise<DownloadResult> {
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
