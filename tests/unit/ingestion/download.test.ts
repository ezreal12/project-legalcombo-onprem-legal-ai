import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { downloadFile } from '../../../src/main/ingestion/caselaw/download'

const payload = Buffer.from('x'.repeat(20000) + 'END')
const sha = createHash('sha256').update(payload).digest('hex')

let tmp: string
let servers: http.Server[]

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'dl-'))
  servers = []
})

afterEach(() => {
  for (const s of servers) s.close()
  rmSync(tmp, { recursive: true, force: true })
})

function listen(handler: http.RequestListener): Promise<string> {
  const server = http.createServer(handler)
  servers.push(server)
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address()
      if (addr && typeof addr === 'object') resolve(`http://127.0.0.1:${addr.port}/file`)
    })
  })
}

/** Range-aware full/partial responder. */
function serveRange(buf: Buffer): http.RequestListener {
  return (req, res) => {
    const range = req.headers.range
    const start = range ? Number(range.replace('bytes=', '').split('-')[0]) : 0
    const slice = buf.subarray(start)
    res.writeHead(range ? 206 : 200, { 'Content-Length': String(slice.length) })
    res.end(slice)
  }
}

describe('downloadFile', () => {
  it('streams a file to disk and returns its size and sha256', async () => {
    const url = await listen(serveRange(payload))
    const dest = join(tmp, 'out.bin')
    const result = await downloadFile(url, dest)
    expect(readFileSync(dest).equals(payload)).toBe(true)
    expect(result.bytes).toBe(payload.length)
    expect(result.sha256).toBe(sha)
  })

  it('resumes from an existing partial file via a Range request', async () => {
    const rangeHeaders: (string | undefined)[] = []
    const url = await listen((req, res) => {
      rangeHeaders.push(req.headers.range)
      serveRange(payload)(req, res)
    })
    const dest = join(tmp, 'out.bin')
    writeFileSync(dest, payload.subarray(0, 5000)) // pre-existing partial

    const result = await downloadFile(url, dest)
    expect(rangeHeaders[0]).toBe('bytes=5000-')
    expect(readFileSync(dest).equals(payload)).toBe(true)
    expect(result.sha256).toBe(sha)
  })

  it('retries a mid-stream failure and resumes to completion', async () => {
    let attempt = 0
    const url = await listen((req, res) => {
      attempt += 1
      if (attempt === 1) {
        // Send a truncated body then abruptly destroy the socket.
        res.writeHead(200, { 'Content-Length': String(payload.length) })
        res.write(payload.subarray(0, 8000))
        res.socket?.destroy()
        return
      }
      serveRange(payload)(req, res)
    })
    const dest = join(tmp, 'out.bin')

    const result = await downloadFile(url, dest, { retries: 3 })
    expect(attempt).toBeGreaterThanOrEqual(2)
    expect(readFileSync(dest).equals(payload)).toBe(true)
    expect(result.sha256).toBe(sha)
  })

  it('rejects when the downloaded sha256 does not match the expected value', async () => {
    const url = await listen(serveRange(payload))
    const dest = join(tmp, 'out.bin')
    await expect(
      downloadFile(url, dest, { expectedSha256: 'deadbeef' }),
    ).rejects.toThrow(/sha256/i)
  })

  it('rejects with the underlying error once retries are exhausted', async () => {
    let attempts = 0
    const url = await listen((_req, res) => {
      attempts += 1
      // Always send a truncated body then destroy the socket — every attempt fails.
      res.writeHead(200, { 'Content-Length': String(payload.length) })
      res.write(payload.subarray(0, 100))
      res.socket?.destroy()
    })
    const dest = join(tmp, 'out.bin')

    await expect(downloadFile(url, dest, { retries: 2 })).rejects.toThrow()
    // Initial attempt + 2 retries = 3 total requests.
    expect(attempts).toBe(3)
  })

  it('rejects with an HTTP error for a 4xx/5xx response', async () => {
    const url = await listen((_req, res) => {
      res.writeHead(404, { 'Content-Length': '0' })
      res.end()
    })
    const dest = join(tmp, 'out.bin')

    await expect(downloadFile(url, dest, { retries: 0 })).rejects.toThrow(/HTTP 404/)
  })

  it('rejects a redirect response instead of writing its (wrong) body to disk', async () => {
    const url = await listen((_req, res) => {
      // Node's http/https .get() does not auto-follow redirects; a 3xx response body
      // (typically a small HTML/XML redirect page, not the bulk file) must never be
      // silently accepted as a successful download.
      res.writeHead(302, { Location: 'https://example.invalid/moved', 'Content-Length': '5' })
      res.end('moved')
    })
    const dest = join(tmp, 'out.bin')

    await expect(downloadFile(url, dest, { retries: 0 })).rejects.toThrow(/HTTP 302/)
  })

  // The Content-Length-mismatch-without-error branch (download.ts's
  // `received < contentLength` check on a clean `ws.finish`) is covered
  // separately in download.contentLengthMismatch.test.ts: verified directly
  // that Node's own HTTP client parser treats a real server truncating a
  // declared-Content-Length body as 'aborted'/'error' before a clean finish
  // is reachable, so that branch can only be exercised with a mocked
  // transport, not a real http.Server here.
})
