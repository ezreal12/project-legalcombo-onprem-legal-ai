// The 31 authoritative two-letter code abbreviations published by the Texas
// Legislative Council (TLC) in StatuteCodeDownloads.json. This is the single
// source of truth for the coverage / annotation guard: the fetched manifest's
// code set must equal this list exactly, or ingestion stops for human review.
//
// NOTE on I1 ("Insurance Code - Not Codified"): this is legitimate, un-annotated
// TLC content, NOT a Vernon's annotated edition. It is intentionally in-set. The
// guard's job is to reject annotated / non-TLC sources by construction (they are
// never served from the manifest), while treating I1 as an ordinary code.
export const EXPECTED_TLC_CODES = [
  'CN', 'AG', 'AL', 'WL', 'BC', 'BO', 'CP', 'CR', 'ED', 'EL',
  'ES', 'FA', 'FI', 'GV', 'HS', 'HR', 'IN', 'I1', 'LA', 'LG',
  'NR', 'OC', 'PW', 'PE', 'PR', 'SD', 'TX', 'TN', 'UT', 'WA',
  'CV',
] as const

export type TlcCode = (typeof EXPECTED_TLC_CODES)[number]
