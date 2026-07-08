// Dispatch an uploaded matter document to the right local parser by file
// extension, and hash the exact uploaded bytes for de-duplication / integrity.
//
// Everything here runs in the main process against an in-memory byte buffer the
// renderer sent over IPC — the file is read locally and NOTHING leaves the
// machine (no network primitives; enforced by the static guard in
// tests/unit/matterDocs/noNetwork.test.ts).

import { createHash } from 'node:crypto'
import { extname } from 'node:path'
import { parsePdf } from './parsePdf'
import { parseDocx } from './parseDocx'

/** A supported document type and the metadata the store records for it. */
export interface ParsedDocument {
  /** Extracted plain text, in document layout order. */
  fullText: string
  /** Lowercase hex SHA-256 of the exact uploaded bytes. */
  sha256: string
  /** The canonical MIME type for the detected extension. */
  mime: string
}

export interface ParseDocumentInput {
  bytes: Buffer
  filename: string
}

const PDF_MIME = 'application/pdf'
const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

/** Thrown when an upload has an extension we do not parse (only PDF/DOCX). */
export class UnsupportedDocumentError extends Error {
  constructor(readonly extension: string) {
    super(
      `unsupported document type ${JSON.stringify(extension) || '(none)'}: only .pdf and .docx are supported`,
    )
    this.name = 'UnsupportedDocumentError'
  }
}

export async function parseDocument(input: ParseDocumentInput): Promise<ParsedDocument> {
  const ext = extname(input.filename).toLowerCase()
  const sha256 = createHash('sha256').update(input.bytes).digest('hex')

  switch (ext) {
    case '.pdf':
      return { fullText: await parsePdf(input.bytes), sha256, mime: PDF_MIME }
    case '.docx':
      return { fullText: await parseDocx(input.bytes), sha256, mime: DOCX_MIME }
    default:
      throw new UnsupportedDocumentError(ext)
  }
}
