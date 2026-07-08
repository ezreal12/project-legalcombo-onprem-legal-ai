import type { MatterDocumentRecord } from '../../shared/matterDocs/matterDocument'
import type { UploadDocumentInput } from '../matterDocs/matterDocumentService'
import type { IpcHandleRegistrar } from './matterIpc'
import {
  MATTER_DOC_UPLOAD_CHANNEL,
  MATTER_DOC_LIST_CHANNEL,
} from '../../shared/matterDocumentIpcChannels'

export { MATTER_DOC_UPLOAD_CHANNEL, MATTER_DOC_LIST_CHANNEL }

/**
 * Hard byte-length ceiling enforced at the IPC boundary, before any parsing or
 * buffering work happens. Untrusted PDF/DOCX bytes are otherwise unbounded:
 * pdfjs-dist walks an arbitrary page count and mammoth unzips DOCX with no
 * decompressed-size ceiling, so a pathological/zip-bomb-style upload could
 * exhaust main-process memory (CWE-400 Uncontrolled Resource Consumption).
 * 100MB comfortably covers real legal filings while blocking pathological ones.
 */
export const MATTER_DOC_MAX_UPLOAD_BYTES = 100 * 1024 * 1024

/** The subset of {@link MatterDocumentService} the IPC layer depends on. */
export interface MatterDocumentServiceLike {
  uploadDocument(input: UploadDocumentInput): Promise<MatterDocumentRecord>
  listDocuments(matterId: string): MatterDocumentRecord[]
}

/** The renderer-supplied upload payload (validated before it is trusted). */
interface UploadArg {
  matterId: unknown
  filename: unknown
  bytes: unknown
}

/**
 * Register the matter-document IPC handlers. Thin adapters over
 * {@link MatterDocumentService} that validate the renderer-supplied arguments —
 * an IPC boundary must never trust its inputs, especially since `matterId`
 * flows into filesystem paths. Call once inside `app.whenReady()`.
 */
export function registerMatterDocumentIpc(
  ipc: IpcHandleRegistrar,
  service: MatterDocumentServiceLike,
): void {
  ipc.handle(MATTER_DOC_UPLOAD_CHANNEL, (_event, arg) => {
    const { matterId, filename, bytes } = (arg ?? {}) as UploadArg
    if (typeof matterId !== 'string') throw new Error('document upload requires a string matterId')
    if (typeof filename !== 'string') throw new Error('document upload requires a string filename')
    const buffer = toBuffer(bytes)
    if (!buffer) throw new Error('document upload requires binary bytes (ArrayBuffer/Uint8Array)')
    if (buffer.length > MATTER_DOC_MAX_UPLOAD_BYTES) {
      throw new Error(
        `document upload is too large: ${buffer.length} bytes exceeds the ${MATTER_DOC_MAX_UPLOAD_BYTES}-byte size cap`,
      )
    }
    return service.uploadDocument({ matterId, filename, bytes: buffer })
  })

  ipc.handle(MATTER_DOC_LIST_CHANNEL, (_event, matterId) => {
    if (typeof matterId !== 'string') throw new Error('document list requires a string matterId')
    return service.listDocuments(matterId)
  })
}

/** Coerce a structured-clone binary payload into a Node Buffer, or null if it isn't one. */
function toBuffer(bytes: unknown): Buffer | null {
  if (bytes instanceof ArrayBuffer) return Buffer.from(bytes)
  if (ArrayBuffer.isView(bytes)) {
    return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  }
  return null
}
