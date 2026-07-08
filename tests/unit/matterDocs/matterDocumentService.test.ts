import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { MatterService } from '../../../src/main/db/matterService'
import { MatterDocumentService } from '../../../src/main/matterDocs/matterDocumentService'
import { deriveMatterBlobKey } from '../../../src/main/db/matterKey'
import { decryptBlob } from '../../../src/main/matterDocs/blobCipher'
import { matterBlobPath } from '../../../src/main/matterDocs/matterBlobPaths'
import { UnsupportedDocumentError } from '../../../src/main/matterDocs/parseDocument'
import { EMBEDDING_MODEL } from '../../../src/shared/llm/modelCatalog'

const FIX = join(__dirname, '../../fixtures/matterDocs')
const read = (name: string): Buffer => readFileSync(join(FIX, name))

const dek = Buffer.alloc(32, 0xab)

// Deterministic fake embedder: one distinct unit vector per text, dim = model dim.
function fakeEmbedder() {
  return {
    embed: vi.fn(async (texts: string[]) =>
      texts.map((_t, i) => {
        const v = new Array<number>(EMBEDDING_MODEL.dimensions).fill(0)
        v[i % EMBEDDING_MODEL.dimensions] = 1
        return v
      }),
    ),
  }
}

let userDataDir: string
let matters: MatterService
let embedder: ReturnType<typeof fakeEmbedder>
let service: MatterDocumentService

beforeEach(() => {
  userDataDir = mkdtempSync(join(tmpdir(), 'lc-matdoc-'))
  matters = new MatterService({ userDataDir, dek })
  embedder = fakeEmbedder()
  let seq = 0
  service = new MatterDocumentService({
    userDataDir,
    dek,
    matterService: matters,
    embedder,
    generateId: () => `doc-${++seq}`,
  })
})

afterEach(() => {
  matters.dispose()
  rmSync(userDataDir, { recursive: true, force: true })
})

describe('MatterDocumentService.uploadDocument', () => {
  it('stores the original blob encrypted — no plaintext needle, recoverable only with the derived key (AC#2)', async () => {
    const matter = matters.createMatter('Acme')
    const pdf = read('sample.pdf')
    const needle = Buffer.from('plaintiff filed a motion', 'utf8')
    expect(pdf.includes(needle)).toBe(true) // sanity: plaintext IS in the raw upload

    const record = await service.uploadDocument({
      matterId: matter.matterId,
      filename: 'sample.pdf',
      bytes: pdf,
    })

    const blobPath = matterBlobPath(userDataDir, matter.matterId, record.documentId)
    expect(existsSync(blobPath)).toBe(true)
    const blob = readFileSync(blobPath)

    // Ciphertext must not leak the plaintext, and must not equal the original.
    expect(blob.includes(needle)).toBe(false)
    expect(blob.equals(pdf)).toBe(false)

    // Only the per-matter blob key recovers the original bytes exactly.
    const key = deriveMatterBlobKey(dek, matter.matterId)
    const recovered = await decryptBlob(blob, key)
    expect(recovered.equals(pdf)).toBe(true)
  })

  it('indexes the document into the matter vec DB — chunks/vectors/text rows match chunkCount (AC#3)', async () => {
    const matter = matters.createMatter('Indexed')
    const record = await service.uploadDocument({
      matterId: matter.matterId,
      filename: 'sample.pdf',
      bytes: read('sample.pdf'),
    })

    expect(record.chunkCount).toBeGreaterThan(0)
    const db = matters.getConnection(matter.matterId)
    const count = (sql: string): number => (db.prepare(sql).get() as { n: number }).n
    expect(count('SELECT COUNT(*) n FROM chunks')).toBe(record.chunkCount)
    expect(count('SELECT COUNT(*) n FROM chunk_vectors')).toBe(record.chunkCount)
    expect(count('SELECT COUNT(*) n FROM chunk_text')).toBe(record.chunkCount)
    expect(count('SELECT COUNT(*) n FROM documents')).toBe(1)

    // The embedder was asked to embed exactly the chunk contents.
    expect(embedder.embed).toHaveBeenCalledTimes(1)
    const embeddedTexts = embedder.embed.mock.calls[0][0]
    expect(embeddedTexts).toHaveLength(record.chunkCount)
  })

  it('returns a renderer-safe record with identity metadata (no blob path)', async () => {
    const matter = matters.createMatter('Meta')
    const record = await service.uploadDocument({
      matterId: matter.matterId,
      filename: 'sample.docx',
      bytes: read('sample.docx'),
    })
    expect(record).toMatchObject({
      matterId: matter.matterId,
      originalName: 'sample.docx',
      mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    })
    expect(record.sha256).toMatch(/^[0-9a-f]{64}$/)
    expect(record).not.toHaveProperty('blobPath')
  })

  it('keeps documents isolated to their matter (AC#3 isolation)', async () => {
    const a = matters.createMatter('Matter A')
    const b = matters.createMatter('Matter B')
    await service.uploadDocument({ matterId: a.matterId, filename: 'sample.pdf', bytes: read('sample.pdf') })

    const dbB = matters.getConnection(b.matterId)
    expect((dbB.prepare('SELECT COUNT(*) n FROM documents').get() as { n: number }).n).toBe(0)
    expect((dbB.prepare('SELECT COUNT(*) n FROM chunks').get() as { n: number }).n).toBe(0)
    // And B has no blob directory content for A's document.
    expect(existsSync(matterBlobPath(userDataDir, b.matterId, 'doc-1'))).toBe(false)
  })

  it('rejects an unsupported file type and writes neither a blob nor DB rows', async () => {
    const matter = matters.createMatter('Reject')
    await expect(
      service.uploadDocument({ matterId: matter.matterId, filename: 'notes.txt', bytes: read('notes.txt') }),
    ).rejects.toBeInstanceOf(UnsupportedDocumentError)

    const db = matters.getConnection(matter.matterId)
    expect((db.prepare('SELECT COUNT(*) n FROM documents').get() as { n: number }).n).toBe(0)
    expect(existsSync(matterBlobPath(userDataDir, matter.matterId, 'doc-1'))).toBe(false)
  })
})

describe('MatterDocumentService.listDocuments', () => {
  it('lists uploaded documents for a matter', async () => {
    const matter = matters.createMatter('Listed')
    await service.uploadDocument({ matterId: matter.matterId, filename: 'sample.pdf', bytes: read('sample.pdf') })
    await service.uploadDocument({ matterId: matter.matterId, filename: 'sample.docx', bytes: read('sample.docx') })

    const docs = service.listDocuments(matter.matterId)
    expect(docs.map((d) => d.originalName).sort()).toEqual(['sample.docx', 'sample.pdf'])
  })

  it('returns an empty list for a matter with no documents', () => {
    const matter = matters.createMatter('Empty')
    expect(service.listDocuments(matter.matterId)).toEqual([])
  })
})
