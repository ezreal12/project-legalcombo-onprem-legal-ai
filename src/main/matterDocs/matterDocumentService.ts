// Upload → parse → encrypt → chunk → embed → index for matter documents (TASK-021).
//
// Everything is LOCAL (AC#1): the renderer hands over the file bytes, and this
// service parses them in-process, encrypts the original with a DEK-derived
// per-matter blob key (deriveMatterBlobKey — no new key material; AC#2), writes
// the ciphertext to disk, and indexes the extracted text into ONLY that matter's
// encrypted sqlite-vec file (AC#3 isolation). No network primitives are used
// (enforced by tests/unit/matterDocs/noNetwork.test.ts).

import { rmSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import type { Database as DatabaseType } from 'better-sqlite3'
import type { MatterDocumentRecord } from '../../shared/matterDocs/matterDocument'
import { EMBEDDING_MODEL } from '../../shared/llm/modelCatalog'
import { deriveMatterBlobKey } from '../db/matterKey'
import { assertSafeMatterId } from '../db/matterPaths'
import { encryptBlob } from './blobCipher'
import { parseDocument } from './parseDocument'
import { chunkMatterText } from './chunkMatterText'
import { matterDocsDir, matterBlobPath, assertSafeDocumentId } from './matterBlobPaths'

/** The one method the service needs from {@link MatterService}. */
export interface MatterConnectionSource {
  getConnection(matterId: string): DatabaseType
}

/** Injected embedding backend — a thin seam over LlmService.embed so tests use a fake. */
export interface DocumentEmbedder {
  /** Embed each text into a fixed-dimension dense vector (order-preserving). */
  embed(texts: string[]): Promise<number[][]>
}

export interface MatterDocumentServiceOptions {
  userDataDir: string
  /** App DEK — the per-matter blob key is derived from it; never persisted. */
  dek: Buffer
  matterService: MatterConnectionSource
  embedder: DocumentEmbedder
  /** Document id generator (default: crypto UUID). Injectable for deterministic tests. */
  generateId?: () => string
}

export interface UploadDocumentInput {
  matterId: string
  filename: string
  bytes: Buffer
}

export class MatterDocumentService {
  private readonly userDataDir: string
  private readonly dek: Buffer
  private readonly matterService: MatterConnectionSource
  private readonly embedder: DocumentEmbedder
  private readonly generateId: () => string

  constructor(options: MatterDocumentServiceOptions) {
    this.userDataDir = options.userDataDir
    this.dek = options.dek
    this.matterService = options.matterService
    this.embedder = options.embedder
    this.generateId = options.generateId ?? randomUUID
  }

  /**
   * Ingest one uploaded PDF/DOCX into a matter: encrypt the original, chunk +
   * embed the extracted text, and index it into the matter's vec DB. Parsing
   * happens BEFORE any write, so an unsupported/corrupt file throws without
   * leaving a blob or DB rows behind.
   */
  async uploadDocument(input: UploadDocumentInput): Promise<MatterDocumentRecord> {
    assertSafeMatterId(input.matterId)

    // Parse first: a rejected file fails here, before any side effect.
    const parsed = await parseDocument({ bytes: input.bytes, filename: input.filename })
    const chunks = chunkMatterText(parsed.fullText)
    const vectors = chunks.length > 0 ? await this.embedder.embed(chunks.map((c) => c.content)) : []
    assertVectorShape(vectors, chunks.length)

    const documentId = this.generateId()
    assertSafeDocumentId(documentId)

    // Encrypt + persist the original blob. Scrub the transient blob key after use.
    const blobPath = matterBlobPath(this.userDataDir, input.matterId, documentId)
    const blobKey = deriveMatterBlobKey(this.dek, input.matterId)
    let ciphertext: Buffer
    try {
      ciphertext = await encryptBlob(input.bytes, blobKey)
    } finally {
      blobKey.fill(0)
    }
    // Async fs I/O: writeFileSync/mkdirSync would block the whole Electron main
    // process (and therefore all IPC/UI) for the duration of the write.
    await mkdir(matterDocsDir(this.userDataDir, input.matterId), { recursive: true })
    await writeFile(blobPath, ciphertext)

    const createdAt = new Date().toISOString()
    const db = this.matterService.getConnection(input.matterId)

    try {
      this.indexDocument(db, {
        documentId,
        matterId: input.matterId,
        parsed,
        chunks,
        vectors,
        blobPath,
        originalName: input.filename,
        createdAt,
      })
    } catch (err) {
      // The DB write failed after the blob landed on disk: remove the orphan so a
      // retry is not blocked by a dangling encrypted file.
      rmSync(blobPath, { force: true })
      throw err
    }

    return {
      documentId,
      matterId: input.matterId,
      originalName: input.filename,
      mime: parsed.mime,
      sha256: parsed.sha256,
      chunkCount: chunks.length,
      createdAt,
    }
  }

  /** List a matter's uploaded documents (renderer-safe metadata, newest first). */
  listDocuments(matterId: string): MatterDocumentRecord[] {
    assertSafeMatterId(matterId)
    const db = this.matterService.getConnection(matterId)
    const rows = db
      .prepare(
        `SELECT document_id, matter_id, original_name, mime, sha256, chunk_count, created_at
         FROM documents ORDER BY created_at DESC, rowid DESC`,
      )
      .all() as Array<Record<string, unknown>>
    return rows.map((r) => ({
      documentId: r.document_id as string,
      matterId: r.matter_id as string,
      originalName: r.original_name as string,
      mime: r.mime as string,
      sha256: r.sha256 as string,
      chunkCount: r.chunk_count as number,
      createdAt: r.created_at as string,
    }))
  }

  /** Insert the document row plus every chunk into chunks/chunk_vectors/chunk_text atomically. */
  private indexDocument(
    db: DatabaseType,
    args: {
      documentId: string
      matterId: string
      parsed: { mime: string; sha256: string }
      chunks: ReadonlyArray<{ ordinal: number; content: string }>
      vectors: number[][]
      blobPath: string
      originalName: string
      createdAt: string
    },
  ): void {
    const insertDoc = db.prepare(
      `INSERT INTO documents
        (document_id, matter_id, original_name, mime, sha256, blob_path, created_at, chunk_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    const insertChunk = db.prepare(
      `INSERT INTO chunks (chunk_id, document_id, ordinal, content, created_at) VALUES (?, ?, ?, ?, ?)`,
    )
    const insertVector = db.prepare('INSERT INTO chunk_vectors(rowid, embedding) VALUES (?, ?)')
    const insertText = db.prepare('INSERT INTO chunk_text(rowid, body) VALUES (?, ?)')

    db.transaction(() => {
      insertDoc.run(
        args.documentId,
        args.matterId,
        args.originalName,
        args.parsed.mime,
        args.parsed.sha256,
        args.blobPath,
        args.createdAt,
        args.chunks.length,
      )

      // chunk_id is the shared rowid joining the metadata, vector, and FTS rows.
      // Allocate ids after the current max so multiple documents never collide.
      const maxRow = db.prepare('SELECT COALESCE(MAX(chunk_id), 0) AS m FROM chunks').get() as {
        m: number
      }
      let nextId = maxRow.m
      args.chunks.forEach((chunk, i) => {
        nextId += 1
        const rowid = BigInt(nextId)
        insertChunk.run(nextId, args.documentId, chunk.ordinal, chunk.content, args.createdAt)
        // vec0 requires a BigInt rowid and a JSON-array vector literal (TASK-006).
        insertVector.run(rowid, JSON.stringify(args.vectors[i]))
        insertText.run(rowid, chunk.content)
      })
    })()
  }
}

/** Guard the embedder returned the expected count and dimensionality before indexing. */
function assertVectorShape(vectors: number[][], expectedCount: number): void {
  if (vectors.length !== expectedCount) {
    throw new Error(
      `embedder returned ${vectors.length} vectors for ${expectedCount} chunks`,
    )
  }
  for (const v of vectors) {
    if (v.length !== EMBEDDING_MODEL.dimensions) {
      throw new Error(
        `embedding dimension mismatch: expected ${EMBEDDING_MODEL.dimensions}, got ${v.length}`,
      )
    }
  }
}
