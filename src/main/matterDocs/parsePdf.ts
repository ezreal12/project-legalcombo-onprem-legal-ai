// Layout-aware PDF text extraction via pdfjs-dist (the legacy build runs in Node
// without a DOM/worker). Purely local: pdfjs reads the in-memory byte buffer and
// never touches the network. Text items are concatenated in pdfjs' reading order
// so the extracted text preserves the document's layout order.

import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'

export async function parsePdf(bytes: Buffer): Promise<string> {
  // Copy into a standalone Uint8Array — pdfjs takes ownership of and detaches the
  // buffer it is given, which would corrupt the caller's Buffer (we still hash it).
  const data = Uint8Array.from(bytes)
  const loadingTask = getDocument({ data, useSystemFonts: true, isEvalSupported: false })
  const doc = await loadingTask.promise
  try {
    const pages: string[] = []
    for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
      const page = await doc.getPage(pageNum)
      const content = await page.getTextContent()
      const text = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
      pages.push(text)
      page.cleanup()
    }
    return pages.join('\n').replace(/[ \t]+/g, ' ').trim()
  } finally {
    await loadingTask.destroy()
  }
}
