// Extracts the effective date from a statute's amendment-history text.
//
// TLC history lines carry one or more "eff. <date>" clauses, e.g.
//   "Acts 1973 ... eff. Jan. 1, 1974.  Amended by Acts 1993 ... eff. Sept. 1, 1994."
// A section's effective date is the MOST RECENT such date across the whole run.
// Two month formats appear: abbreviated ("Jan.", "Sept.") and full ("September").

const MONTHS: Record<string, string> = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', sept: '09', oct: '10', nov: '11', dec: '12',
  january: '01', february: '02', march: '03', april: '04', june: '06',
  july: '07', august: '08', september: '09', october: '10', november: '11', december: '12',
}

// Matches "eff. September 1, 2005" / "eff. Sept. 1, 1994" / "eff. Jan. 1, 1974".
const EFF_DATE = /eff\.\s+([A-Za-z]+)\.?\s+(\d{1,2}),\s+(\d{4})/g

function monthNumber(rawMonth: string): string | null {
  return MONTHS[rawMonth.toLowerCase()] ?? null
}

// Returns the most recent effective date as 'YYYY-MM-DD', or null if none present.
export function parseEffectiveDate(historyText: string): string | null {
  let best: string | null = null

  for (const match of historyText.matchAll(EFF_DATE)) {
    const month = monthNumber(match[1])
    if (!month) continue
    const day = match[2].padStart(2, '0')
    const year = match[3]
    const iso = `${year}-${month}-${day}`
    if (best === null || iso > best) best = iso
  }

  return best
}
