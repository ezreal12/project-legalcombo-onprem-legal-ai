import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import net from 'node:net'
import http from 'node:http'
import https from 'node:https'
import tls from 'node:tls'
import dns from 'node:dns'
import { MatterService } from '../../../src/main/db/matterService'
import { MatterDocumentService } from '../../../src/main/matterDocs/matterDocumentService'
import { EMBEDDING_MODEL } from '../../../src/shared/llm/modelCatalog'

/**
 * Behavioral zero-network monitor (AC#1 / PRD-MTR-REQ-001): a full upload
 * (parse → encrypt → chunk → embed → index) must make ZERO outbound network
 * calls. We spy on every network-capable primitive and run a real upload of a
 * real fixture; if any socket/connection/DNS lookup is attempted, the test fails.
 * This complements the static source guard in noNetwork.test.ts.
 */

const FIX = join(__dirname, '../../fixtures/matterDocs')
const dek = Buffer.alloc(32, 0xab)

function fakeEmbedder() {
  return {
    embed: async (texts: string[]) =>
      texts.map(() => new Array<number>(EMBEDDING_MODEL.dimensions).fill(0).map((_v, i) => (i === 0 ? 1 : 0))),
  }
}

let userDataDir: string
let matters: MatterService
let service: MatterDocumentService
let spies: Array<{ mock: { calls: unknown[] } }>

beforeEach(() => {
  userDataDir = mkdtempSync(join(tmpdir(), 'lc-nonet-'))
  matters = new MatterService({ userDataDir, dek })
  service = new MatterDocumentService({ userDataDir, dek, matterService: matters, embedder: fakeEmbedder() })

  spies = [
    vi.spyOn(net, 'connect'),
    vi.spyOn(net, 'createConnection'),
    vi.spyOn(net.Socket.prototype, 'connect'),
    vi.spyOn(http, 'request'),
    vi.spyOn(https, 'request'),
    vi.spyOn(tls, 'connect'),
    vi.spyOn(dns, 'lookup'),
    vi.spyOn(dns.promises, 'lookup'),
    // pdfjs-dist is documented to fetch missing cMap/standard-font resources over
    // the network unless explicitly disabled/offline-configured — a global fetch
    // call would not be caught by any of the socket/DNS spies above.
    vi.spyOn(globalThis, 'fetch'),
  ] as unknown as Array<{ mock: { calls: unknown[] } }>
})

afterEach(() => {
  vi.restoreAllMocks()
  matters.dispose()
  rmSync(userDataDir, { recursive: true, force: true })
})

describe('matter document upload makes no network calls (behavioral monitor)', () => {
  it('uploads a PDF entirely locally — no socket, connection, or DNS lookup', async () => {
    const matter = matters.createMatter('Local Only')
    await service.uploadDocument({
      matterId: matter.matterId,
      filename: 'sample.pdf',
      bytes: readFileSync(join(FIX, 'sample.pdf')),
    })

    for (const spy of spies) {
      expect(spy.mock.calls).toHaveLength(0)
    }
  })

  it('uploads a DOCX entirely locally — no socket, connection, or DNS lookup', async () => {
    const matter = matters.createMatter('Local Only 2')
    await service.uploadDocument({
      matterId: matter.matterId,
      filename: 'sample.docx',
      bytes: readFileSync(join(FIX, 'sample.docx')),
    })

    for (const spy of spies) {
      expect(spy.mock.calls).toHaveLength(0)
    }
  })
})
