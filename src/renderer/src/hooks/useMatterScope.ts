import { useState } from 'react'

/**
 * Holds the query-scope matter selection (TASK-022): which matter, if any, a
 * question is currently being asked in. `undefined` means corpus-only
 * (판례·법령) — the default. Kept as its own hook so the future answer/query
 * flow (TASK-016) can read the active scope without re-implementing the state.
 */
export interface MatterScope {
  /** The matter a query is scoped to, or undefined for a corpus-only query. */
  selectedMatterId: string | undefined
  /** Set the scoped matter, or pass undefined to return to corpus-only. */
  selectMatter: (matterId: string | undefined) => void
}

export function useMatterScope(initialMatterId?: string): MatterScope {
  const [selectedMatterId, setSelectedMatterId] = useState<string | undefined>(initialMatterId)
  return { selectedMatterId, selectMatter: setSelectedMatterId }
}
