// DOCX text extraction via mammoth. Purely local: mammoth unzips and reads the
// in-memory byte buffer and never touches the network. Raw-text extraction keeps
// paragraph order, which preserves the document's layout order for chunking.

import mammoth from 'mammoth'

export async function parseDocx(bytes: Buffer): Promise<string> {
  const result = await mammoth.extractRawText({ buffer: bytes })
  return result.value.trim()
}
