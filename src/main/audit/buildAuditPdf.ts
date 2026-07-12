import fontkit from '@pdf-lib/fontkit'
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import type { AuditLogEntry } from '../../shared/audit/auditSearch'

export interface AuditPdfCheckpoint {
  readonly seq: number
  readonly headHash: string
  readonly signature: string
  readonly pubkeyId: string
  readonly createdUtc: string
}

export interface BuildAuditPdfOptions {
  readonly entries: readonly AuditLogEntry[]
  /** `null` only for the (rare) empty-log case where no checkpoint exists yet. */
  readonly checkpoint: AuditPdfCheckpoint | null
  readonly guideText: string
  /**
   * Raw bytes of a Korean-capable font (Noto Sans KR, OFL-licensed — see
   * `resources/fonts/`). Injected rather than read from disk here so this
   * module stays pure/unit-testable; the caller resolves the on-disk path
   * (dev vs. packaged `extraResources`, see `resolveAuditFontPath`).
   * pdf-lib's built-in 14 standard fonts are WinAnsi-only and cannot encode
   * Hangul — this app's query/answer text is routinely Korean, so a real
   * embedded font is required, not optional polish.
   */
  readonly fontBytes: Uint8Array
}

const PAGE_WIDTH = 595 // A4 points
const PAGE_HEIGHT = 842
const MARGIN = 40
const FONT_SIZE = 9
const LINE_HEIGHT = 13
const MAX_LINE_WIDTH = PAGE_WIDTH - 2 * MARGIN

// The row cap (MAX_AUDIT_SEARCH_RESULTS) bounds the *worst case* to a still-
// sizeable 5000 entries, and this module renders two full passes over them
// (ledger + hash-chain appendix) with per-word font-width measurement — that
// can add up to a noticeable synchronous stretch. Yielding every N entries
// (same `await new Promise(resolve => setImmediate(resolve))` pattern as
// `ingestion/statutes/pipeline.ts`) keeps the Electron main process able to
// service other IPC/UI work between chunks during a large export, without a
// full worker-thread rework (out of scope for this task).
const YIELD_EVERY_N_ENTRIES = 100

async function yieldToEventLoop(): Promise<void> {
  await new Promise((resolve) => setImmediate(resolve))
}

/** Word-wrap text to fit `maxWidth`, measuring with the real embedded font (proportional, not monospace). */
function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    if (paragraph.length === 0) {
      lines.push('')
      continue
    }
    let line = ''
    for (const word of paragraph.split(' ')) {
      const candidate = line.length === 0 ? word : `${line} ${word}`
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth || line.length === 0) {
        line = candidate
      } else {
        lines.push(line)
        line = word
      }
    }
    lines.push(line)
  }
  return lines
}

/** Mutable pagination cursor shared across sections so a section can start mid-page. */
class Paginator {
  page: PDFPage
  y: number

  constructor(
    private readonly doc: PDFDocument,
    private readonly font: PDFFont,
  ) {
    this.page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT])
    this.y = PAGE_HEIGHT - MARGIN
  }

  private newPage(): void {
    this.page = this.doc.addPage([PAGE_WIDTH, PAGE_HEIGHT])
    this.y = PAGE_HEIGHT - MARGIN
  }

  line(text: string, size = FONT_SIZE): void {
    if (this.y < MARGIN + LINE_HEIGHT) this.newPage()
    this.page.drawText(text, { x: MARGIN, y: this.y, size, font: this.font, color: rgb(0, 0, 0) })
    this.y -= LINE_HEIGHT
  }

  lines(text: string): void {
    for (const line of wrapText(text, this.font, FONT_SIZE, MAX_LINE_WIDTH)) this.line(line)
  }

  blank(): void {
    this.y -= LINE_HEIGHT
  }
}

/**
 * Renders the human-facing PDF ledger for the audit-export bundle (TASK-019
 * / DR-005): entry table, hash-chain appendix, checkpoint/signature block,
 * and the plain-language re-verification guide — all in one file, so a
 * recipient reading only the PDF still sees every piece needed to describe
 * how re-verification works (the actual re-verification is done against the
 * bundle's exact JSON/PEM files, not PDF-text-extracted values).
 *
 * Deliberately plain layout (single embedded font, manual pagination) — the
 * CSV + JSON files in the same bundle carry the verification weight; this
 * PDF exists so a human can read the ledger without any tooling.
 */
export async function buildAuditPdf(options: BuildAuditPdfOptions): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  // `subset: true` is load-bearing, not an optimization: pdf-lib's default
  // (full, non-subset) embed builds glyph/CIDToGIDMap tables for EVERY glyph
  // in the font — for a CJK font with 10k+ Hangul-syllable glyphs, that makes
  // `doc.save()` hang for minutes. Subsetting only maps the glyphs actually
  // drawn, which is fast and produces a far smaller PDF.
  const font = await doc.embedFont(options.fontBytes, { subset: true })
  const p = new Paginator(doc, font)

  p.line('LegalCombo 감사로그 내보내기', 14)
  p.blank()
  p.lines(
    '이 감사로그는 답변 과정을 복기·참고하기 위한 기록입니다. 법정 제출이나 그 밖의 공식적인 용도로 사용할 목적으로 만들어지지 않았습니다.',
  )
  p.blank()

  // --- Section 1: human-readable ledger ---
  p.line(`=== 감사로그 (${options.entries.length}건) ===`, 11)
  p.blank()
  for (const [i, entry] of options.entries.entries()) {
    p.line(
      `#${entry.entryId}  ${entry.timestamp}  matter=${entry.matterId ?? '-'}  gap=${entry.coverageGap}`,
    )
    p.lines(`Q: ${entry.queryText}`)
    p.lines(`A: ${entry.responseText}`)
    p.blank()
    if ((i + 1) % YIELD_EVERY_N_ENTRIES === 0) await yieldToEventLoop()
  }

  // --- Section 2: hash-chain appendix ---
  p.line('=== 해시체인 부록 ===', 11)
  p.blank()
  for (const [i, entry] of options.entries.entries()) {
    p.line(`#${entry.entryId}`)
    p.lines(`  prevHash:  ${entry.prevHash}`)
    p.lines(`  entryHash: ${entry.entryHash}`)
    if ((i + 1) % YIELD_EVERY_N_ENTRIES === 0) await yieldToEventLoop()
  }
  p.blank()

  // --- Section 3: checkpoint + public key ---
  p.line('=== 체크포인트 서명 ===', 11)
  p.blank()
  if (options.checkpoint) {
    p.line(`seq: ${options.checkpoint.seq}`)
    p.lines(`headHash: ${options.checkpoint.headHash}`)
    p.lines(`signature: ${options.checkpoint.signature}`)
    p.line(`pubkeyId: ${options.checkpoint.pubkeyId}`)
    p.line(`createdUtc: ${options.checkpoint.createdUtc}`)
  } else {
    p.line('(감사로그가 비어 있어 체크포인트가 없습니다.)')
  }
  p.blank()

  // --- Section 4: verification guide ---
  p.line('=== 검증 안내 ===', 11)
  p.blank()
  p.lines(options.guideText)

  return doc.save()
}
