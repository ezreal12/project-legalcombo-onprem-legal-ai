import { createHash } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { downloadFile } from '../../../src/main/ingestion/caselaw/download'

const payload = Buffer.from('y'.repeat(30000) + 'END')
const sha = createHash('sha256').update(payload).digest('hex')

let tmp: string
let servers: http.Server[]

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'dl-prog-'))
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

function serveRange(buf: Buffer): http.RequestListener {
  return (req, res) => {
    const range = req.headers.range
    const start = range ? Number(range.replace('bytes=', '').split('-')[0]) : 0
    const slice = buf.subarray(start)
    res.writeHead(range ? 206 : 200, { 'Content-Length': String(slice.length) })
    res.end(slice)
  }
}

describe('downloadFile onProgress', () => {
  it('fires onProgress with monotonically increasing receivedBytes toward the total', async () => {
    const url = await listen(serveRange(payload))
    const dest = join(tmp, 'out.bin')
    const events: { receivedBytes: number; totalBytes: number | null }[] = []

    const result = await downloadFile(url, dest, {
      onProgress: (p) => events.push(p),
    })

    expect(events.length).toBeGreaterThan(0)
    // received increases and never regresses
    for (let i = 1; i < events.length; i++) {
      expect(events[i].receivedBytes).toBeGreaterThanOrEqual(events[i - 1].receivedBytes)
    }
    // total is reported and the final event reaches it
    expect(events.at(-1)!.totalBytes).toBe(payload.length)
    expect(events.at(-1)!.receivedBytes).toBe(payload.length)
    expect(result.bytes).toBe(payload.length)
  })

  it('reports progress continuing from the on-disk offset on resume (not restarting at 0)', async () => {
    const url = await listen(serveRange(payload))
    const dest = join(tmp, 'out.bin')
    writeFileSync(dest, payload.subarray(0, 12000)) // pre-existing partial
    const events: { receivedBytes: number; totalBytes: number | null }[] = []

    await downloadFile(url, dest, { onProgress: (p) => events.push(p) })

    // First reported byte count already reflects the resumed offset, never 0.
    expect(events[0].receivedBytes).toBeGreaterThanOrEqual(12000)
    // Total accounts for the whole file including the already-on-disk prefix.
    expect(events.at(-1)!.totalBytes).toBe(payload.length)
    expect(events.at(-1)!.receivedBytes).toBe(payload.length)
  })

  it('still works (and verifies sha) when onProgress is omitted', async () => {
    const url = await listen(serveRange(payload))
    const dest = join(tmp, 'out.bin')
    const result = await downloadFile(url, dest, { expectedSha256: sha })
    expect(result.sha256).toBe(sha)
  })
})
