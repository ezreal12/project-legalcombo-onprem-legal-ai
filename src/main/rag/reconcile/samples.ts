// The fixed set of statute sections re-verified against the official TLC source
// on every reconciliation run (TASK-011). Kept small — a spot check, not a full
// re-crawl — and drawn from foundational, historically-stable sections so the
// diff flags a parsing regression rather than routine legislative churn.
//
// All samples currently sit in the Penal Code chapter 2 so a single code zip is
// downloaded + parsed once (liveRefetch memoizes per code). Add sections from
// other codes as needed; each new code costs one extra zip download.

import type { StatuteSample } from './statuteSampleDiff'

export const STATUTE_RECONCILE_SAMPLES: StatuteSample[] = [
  { code: 'PE', sectionNumber: '2.01' },
  { code: 'PE', sectionNumber: '2.02' },
  { code: 'PE', sectionNumber: '2.03' },
]
