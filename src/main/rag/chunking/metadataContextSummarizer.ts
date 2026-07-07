// Deterministic, offline Contextual Retrieval summarizer — WIRED BY DEFAULT.
//
// It builds a short identifying blurb purely from metadata already in hand (no
// LLM, no network, no model), so it is zero-cost, reproducible, and fully
// unit-testable in this offline environment. The blurb names the source
// document and the chunk's position so a retrieved chunk is self-identifying
// (e.g. "Texas PENAL CODE ... Sec. 2.05(a)" or "Brooks v. State, 323 S.W.3d
// 893 (Tex. Crim. App. 2010)").
//
// Swapping in an LLM-generated summary is a DROP-IN replacement: implement the
// same ContextSummarizer interface (see llmContextSummarizer.ts for a
// prompt-builder + thin adapter) and pass it to chunkDocument — no other code
// changes. This class is the default precisely because no GGUF model exists in
// this environment; it trades maximal retrieval-failure reduction for being
// deterministic and running everywhere.

import type {
  ContextSummarizer,
  ContextSummarizerInput,
} from '../../../shared/rag/contextSummarizer'

const JURISDICTION_LABELS: Record<string, string> = {
  'us-tx': 'Texas',
}

// Texas court codes (CourtListener) → short reporter-style names.
const COURT_LABELS: Record<string, string> = {
  tex: 'Tex.',
  texapp: 'Tex. App.',
  texcrimapp: 'Tex. Crim. App.',
}

function jurisdictionLabel(jurisdiction: string): string {
  return JURISDICTION_LABELS[jurisdiction] ?? jurisdiction
}

function yearOf(isoDate: string | null): string | null {
  if (!isoDate) return null
  const match = isoDate.match(/^(\d{4})/)
  return match ? match[1] : null
}

export class MetadataContextSummarizer implements ContextSummarizer {
  async summarize(input: ContextSummarizerInput): Promise<string> {
    const { metadata } = input
    return metadata.corpusType === 'statute'
      ? this.statuteSummary(input)
      : this.caselawSummary(input)
  }

  private statuteSummary(input: ContextSummarizerInput): string {
    const { metadata, localPath } = input
    const codeName = metadata.structure?.codeName ?? ''
    const chapter = metadata.structure?.chapter ?? ''
    const jurisdiction = jurisdictionLabel(metadata.jurisdiction)

    const parts: string[] = []
    parts.push([jurisdiction, codeName].filter(Boolean).join(' '))
    if (chapter) parts.push(chapter)
    const section = `Sec. ${metadata.sectionNumber ?? ''}`.trim()
    parts.push(localPath ? `${section} ${localPath}` : section)

    let summary = parts.filter(Boolean).join(', ')
    if (metadata.documentTitle) summary += ` (${metadata.documentTitle})`
    if (metadata.repealed) summary += ' [repealed]'
    if (metadata.effectiveDate) summary += `; effective ${metadata.effectiveDate}`
    return `${summary}.`
  }

  private caselawSummary(input: ContextSummarizerInput): string {
    const { metadata, localPath } = input
    const court = COURT_LABELS[metadata.court ?? ''] ?? metadata.court ?? ''
    const year = yearOf(metadata.effectiveDate)

    let summary = metadata.documentTitle
    if (metadata.citations.length > 0) summary += `, ${metadata.citations.join(', ')}`

    const parenthetical = [court, year].filter(Boolean).join(' ')
    if (parenthetical) summary += ` (${parenthetical})`
    if (metadata.opinionType) summary += `, ${metadata.opinionType} opinion`
    if (localPath) summary += `, ${localPath}`
    return `${summary}.`
  }
}
