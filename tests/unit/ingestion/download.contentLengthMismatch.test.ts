// Isolated from download.test.ts because it mocks 'node:http' at the module
// level — Node's own HTTP parser refuses to let a real server complete a
// response short of its declared Content-Length (it surfaces as 'aborted'/
// 'error' before ever reaching a clean stream 'finish'), so the only way to
// exercise download.ts's own defensive content-length check (download.ts's
// `received < contentLength` branch on `ws.finish`) is to fake a transport
// that ends cleanly without going through Node's real parser guarantees.

import { EventEmitter } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('node:http', () => ({ default: { get: vi.fn() } }))

import http from 'node:http'
import { downloadFile } from '../../../src/main/ingestion/caselaw/download'

let tmp: string
beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'dl-clen-'))
})
afterEach(() => {
  rmSync(tmp, { recursive: true, force: true })
  vi.mocked(http.get).mockReset()
})

describe('downloadFile content-length mismatch (mocked transport)', () => {
  it('rejects when the response ends cleanly short of its declared Content-Length', async () => {
    vi.mocked(http.get).mockImplementation(((
      _url: string,
      _opts: unknown,
      cb: (res: PassThrough & { statusCode: number; headers: Record<string, string> }) => void,
    ) => {
      const res = Object.assign(new PassThrough(), {
        statusCode: 200,
        headers: { 'content-length': '1000' },
      })
      queueMicrotask(() => {
        cb(res)
        // Ends cleanly (no 'error'/'aborted') with far fewer than 1000 bytes.
        res.end(Buffer.from('short body'))
      })
      return new EventEmitter()
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    }) as any)

    const dest = join(tmp, 'out.bin')
    await expect(
      downloadFile('http://example.invalid/file', dest, { retries: 0 }),
    ).rejects.toThrow(/incomplete download/)
  })
})
