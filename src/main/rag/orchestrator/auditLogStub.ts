// Placeholder audit-log seam for the research orchestrator. M4 has no audit log
// yet, so coverage-gap decisions are dropped here. TASK-017 (M4) replaces this
// no-op with the real listener that writes the decision to the encrypted
// `audit_log.coverage_gap` column — a one-line swap at the main-process wiring
// site, with no change to the orchestrator itself.

import type { CoverageGapListener } from '../../../shared/rag/coverageGap'

/** No-op coverage-gap listener. Replace with the real M4 audit writer in TASK-017. */
export const noopResearchAuditListener: CoverageGapListener = () => {}
