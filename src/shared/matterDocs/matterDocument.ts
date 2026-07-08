/**
 * Renderer-facing metadata for one uploaded matter document (TASK-021).
 *
 * Electron-free so it can be shared by the main-process service, the preload
 * bridge, and the React renderer. Deliberately omits the on-disk `blob_path`:
 * the encrypted blob's location is a main-process implementation detail the
 * renderer never needs and must not be able to address.
 */
export interface MatterDocumentRecord {
  documentId: string
  matterId: string
  /** The original filename as uploaded (for display). */
  originalName: string
  mime: string
  /** SHA-256 of the uploaded bytes (hex) — identity / de-duplication. */
  sha256: string
  /** Number of searchable chunks produced from the document. */
  chunkCount: number
  createdAt: string
}
