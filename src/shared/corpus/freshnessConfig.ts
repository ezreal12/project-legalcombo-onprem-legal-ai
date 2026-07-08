/**
 * Pure, Electron-free logic for the corpus-freshness marker.
 *
 * On a successful install-step corpus build the last-updated timestamp is persisted to
 * a small JSON file in userData. It is the base value for the future PRD-RSCH-REQ-005
 * "corpus older than 100 days" staleness warning. Kept free of `fs`/Electron (mirrors
 * `disclaimerConfig.ts`) so the parse/serialize split is unit testable; the main-process
 * store supplies the real userData directory and file IO.
 */

/** Persisted freshness state. `lastUpdatedAt` is an ISO-8601 timestamp once a build has completed. */
export interface CorpusFreshnessState {
  readonly lastUpdatedAt: string | null
}

/** Canonical filename, stored inside the app's userData directory. */
export const CORPUS_FRESHNESS_FILENAME = 'corpus-freshness.json'

const NEVER_UPDATED: CorpusFreshnessState = { lastUpdatedAt: null }

/** Absolute path to the freshness marker for a given userData directory. */
export function corpusFreshnessFilePath(userDataDir: string): string {
  return `${userDataDir}/${CORPUS_FRESHNESS_FILENAME}`
}

/**
 * Parse persisted content into a {@link CorpusFreshnessState}. Missing (null),
 * malformed, or unexpectedly-shaped input is tolerated as never-updated so a corrupt
 * marker degrades to "unknown freshness" rather than crashing the staleness check.
 */
export function parseFreshness(raw: string | null): CorpusFreshnessState {
  if (raw === null) return NEVER_UPDATED

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return NEVER_UPDATED
  }

  if (typeof parsed !== 'object' || parsed === null) return NEVER_UPDATED

  const record = parsed as Record<string, unknown>
  const lastUpdatedAt = typeof record['lastUpdatedAt'] === 'string' ? record['lastUpdatedAt'] : null
  return { lastUpdatedAt }
}

/** Serialize state for persistence. */
export function serializeFreshness(state: CorpusFreshnessState): string {
  return JSON.stringify(state)
}

/**
 * The corpus is warned as stale once it is OLDER than this many days
 * (PRD-RSCH-REQ-005). The boundary is exclusive: exactly-100-days is still fresh.
 */
export const CORPUS_STALENESS_THRESHOLD_DAYS = 100

const MS_PER_DAY = 24 * 60 * 60 * 1000

/** Result of a corpus-staleness evaluation for the M3 answer-screen freshness warning. */
export interface CorpusStaleness {
  /** True when the corpus is older than {@link CORPUS_STALENESS_THRESHOLD_DAYS}. */
  readonly stale: boolean
  /** Whole days since the last build, or null when unknown (never built / bad timestamp). */
  readonly ageDays: number | null
  /** The evaluated timestamp, passed through for display. */
  readonly lastUpdatedAt: string | null
}

/**
 * Decide whether the installed corpus is stale relative to `now`. Pure (no clock
 * of its own) so both the threshold boundary and the display age are unit-testable;
 * the renderer injects `new Date()`. Never-built (null) or an unparseable timestamp
 * degrades to "unknown freshness" (not stale) rather than throwing — a warning must
 * never crash the answer screen.
 */
export function evaluateCorpusStaleness(lastUpdatedAt: string | null, now: Date): CorpusStaleness {
  if (lastUpdatedAt === null) {
    return { stale: false, ageDays: null, lastUpdatedAt: null }
  }
  const built = new Date(lastUpdatedAt).getTime()
  if (Number.isNaN(built)) {
    return { stale: false, ageDays: null, lastUpdatedAt }
  }
  const ageDays = Math.floor((now.getTime() - built) / MS_PER_DAY)
  return { stale: ageDays > CORPUS_STALENESS_THRESHOLD_DAYS, ageDays, lastUpdatedAt }
}

/** Build a freshness state stamped with the given ISO timestamp; does not mutate anything. */
export function withLastUpdatedAt(iso: string): CorpusFreshnessState {
  return { lastUpdatedAt: iso }
}
