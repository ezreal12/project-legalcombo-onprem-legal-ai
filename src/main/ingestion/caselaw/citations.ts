// Builds Citation records from CourtListener citations-table rows
// (schema: id,volume,reporter,page,type,cluster_id). Reporter citations are
// modeled plurally per cluster because Texas opinions routinely carry parallel
// citations (official + regional reporter).

import type { Citation } from '../../../shared/ingestion/document'

/** Converts a citations CSV row into a formatted Citation. */
export function toCitation(row: Record<string, string>): Citation {
  const reporter = (row.reporter ?? '').trim()
  const volume = nonEmpty(row.volume)
  const page = nonEmpty(row.page)
  const type = nonEmpty(row.type)

  const citation: Citation = {
    reporter,
    text: [volume, reporter, page].filter(Boolean).join(' '),
  }
  if (volume !== undefined) citation.volume = volume
  if (page !== undefined) citation.page = page
  if (type !== undefined) citation.type = type
  return citation
}

function nonEmpty(value: string | undefined): string | undefined {
  const trimmed = (value ?? '').trim()
  return trimmed.length > 0 ? trimmed : undefined
}
