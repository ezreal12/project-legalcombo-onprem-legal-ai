// Mirrors CourtListener's OpinionDocument.prepare_text (cl/search/documents.py):
// pick the first non-empty of html_columbia → html_lawbox → xml_harvard →
// html_anon_2020 → html → plain_text, then strip tags, decode HTML entities,
// and strip null bytes. html_with_citations is deliberately NOT used for text.

import { decode } from 'html-entities'

/** Opinion text source fields in CourtListener's exact selection priority. */
export const TEXT_SOURCE_FIELDS = [
  'html_columbia',
  'html_lawbox',
  'xml_harvard',
  'html_anon_2020',
  'html',
  'plain_text',
] as const

export interface SelectedText {
  text: string
  /** Which column supplied the text; undefined when all fields were empty. */
  sourceField?: string
}

/**
 * Selects and cleans the best available opinion text from a CSV row.
 * Returns an empty, unflagged result when no source field has content.
 */
export function selectOpinionText(row: Record<string, string>): SelectedText {
  for (const field of TEXT_SOURCE_FIELDS) {
    const raw = row[field]
    if (raw && raw.trim().length > 0) {
      return { text: cleanText(raw), sourceField: field }
    }
  }
  return { text: '' }
}

function cleanText(raw: string): string {
  const withoutNulls = raw.replace(/\0/g, '')
  const withoutTags = stripTags(withoutNulls)
  const decoded = decode(withoutTags)
  // Collapse runs of whitespace introduced by removed markup, then trim.
  return decoded.replace(/\s+/g, ' ').trim()
}

function stripTags(html: string): string {
  return html.replace(/<[^>]*>/g, '')
}
