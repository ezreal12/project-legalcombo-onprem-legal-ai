// Build a {@link MatterCitationRegistry} from a matter's encrypted store
// (TASK-022). It reads EVERY indexed chunk of the matter — keyed by its position
// anchor (documentId, ordinal) — not just the chunks a given query retrieved, so
// verifyMatterCitations catches an anchor that is real but was never surfaced in
// the answer's context (plan trade-off D). Cross-matter leakage is structurally
// impossible: each matter is a separate SQLCipher file, and this reads only the
// one connection for `matterId`.

import type { MatterConnectionSource } from '../../matterDocs/matterDocumentService'
import type { MatterCitationRegistry } from '../../../shared/rag/matterCitation'
import { assertSafeMatterId } from '../../db/matterPaths'

/** Load all of `matterId`'s chunks into an in-memory position-anchor registry. */
export function buildMatterCitationRegistry(
  matterService: MatterConnectionSource,
  matterId: string,
): MatterCitationRegistry {
  assertSafeMatterId(matterId)
  const db = matterService.getConnection(matterId)
  const rows = db
    .prepare('SELECT document_id AS documentId, ordinal, content FROM chunks')
    .all() as Array<{ documentId: string; ordinal: number; content: string }>

  const byAnchor = new Map<string, string>()
  for (const row of rows) {
    byAnchor.set(anchorKey(row.documentId, row.ordinal), row.content)
  }

  return {
    lookup(documentId: string, ordinal: number): string | undefined {
      return byAnchor.get(anchorKey(documentId, ordinal))
    },
  }
}

function anchorKey(documentId: string, ordinal: number): string {
  return `${documentId}#${ordinal}`
}
