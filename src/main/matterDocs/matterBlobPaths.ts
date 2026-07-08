// Filesystem layout for a matter's encrypted original document blobs (TASK-021).
//
// Each matter's blobs live in a sibling directory next to its sqlite-vec DB file:
//   <userData>/matters/matter-<matterId>.docs/<documentId>.blob
// Both ids are validated against the same filename-safe set the matter DB paths
// use, so neither can escape the matters/ directory (path-traversal guard).

import { join } from 'node:path'
import { mattersDir, assertSafeMatterId } from '../db/matterPaths'

/** Same filename-safe id policy as matterId (see matterPaths.ts): no `/`, `\`, or `.`. */
const SAFE_DOCUMENT_ID = /^[A-Za-z0-9_-]+$/

/** Throw unless `documentId` is safe to interpolate into a filesystem path. */
export function assertSafeDocumentId(documentId: string): void {
  if (!SAFE_DOCUMENT_ID.test(documentId)) {
    throw new Error(
      `unsafe documentId ${JSON.stringify(documentId)}: only [A-Za-z0-9_-] are allowed`,
    )
  }
}

/** Directory holding a single matter's encrypted document blobs. */
export function matterDocsDir(userDataDir: string, matterId: string): string {
  assertSafeMatterId(matterId)
  return join(mattersDir(userDataDir), `matter-${matterId}.docs`)
}

/** Absolute path to one document's encrypted original blob. */
export function matterBlobPath(userDataDir: string, matterId: string, documentId: string): string {
  assertSafeDocumentId(documentId)
  return join(matterDocsDir(userDataDir, matterId), `${documentId}.blob`)
}
