// Resumable HTTP(S) downloader for the multi-GB bulk files. Uses node:http/https
// (more controllable than fetch for large resumable transfers): resumes an
// interrupted transfer via a Range request from the current on-disk size,
// retries transient mid-stream failures, and verifies a sha256 over the result.

import { createWriteStream, promises as fsp } from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import { hashFile, type HashResult } from '../common/hash'

export type DownloadResult = HashResult

/** Byte-progress snapshot reported during a transfer. */
export interface DownloadProgress {
  /** Total bytes on disk so far, INCLUDING any prefix already present before a resume. */
  receivedBytes: number
  /** Total expected size, or null while the server has not declared a Content-Length. */
  totalBytes: number | null
}

export interface DownloadOptions {
  /** Max retries after a mid-stream failure (default 3). */
  retries?: number
  /** If set, the final file's sha256 must equal this or the download rejects. */
  expectedSha256?: string
  /**
   * Optional byte-progress sink, called as data arrives. `receivedBytes` is cumulative
   * across resumes (it starts at the on-disk offset, never 0 on a resumed transfer), so
   * the install UI's progress bar continues from where an interrupted download left off.
   */
  onProgress?: (progress: DownloadProgress) => void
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
      await downloadOnce(url, destPath, start, options.onProgress)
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

function downloadOnce(
  url: string,
  destPath: string,
  start: number,
  onProgress?: (progress: DownloadProgress) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https:') ? https : http
    const headers = start > 0 ? { Range: `bytes=${start}-` } : {}

    const req = lib.get(url, { headers }, (res) => {
      const status = res.statusCode ?? 0
      // Only 200 (full body) and 206 (Range honored) are ever treated as a successful
      // transfer. Node's http/https `.get()` does not auto-follow redirects, so a bare
      // `status >= 400` check would fall through on any other response — most notably a
      // 3xx redirect, whose (typically small, HTML/XML) body would otherwise be streamed
      // straight to disk and accepted as if it were the multi-GB bulk file.
      if (status !== 200 && status !== 206) {
        res.resume()
        reject(new Error(`HTTP ${status} for ${url}`))
        return
      }

      // 206 → server honored Range, append; otherwise (re)write from scratch.
      const append = status === 206
      const contentLength = Number(res.headers['content-length'] ?? NaN)
      // When appending, the on-disk prefix (`start`) counts toward both the running
      // total and the expected total, so progress continues from the resume point.
      const base = append ? start : 0
      const totalBytes = Number.isNaN(contentLength) ? null : base + contentLength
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
        onProgress?.({ receivedBytes: base + received, totalBytes })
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
