import { useReducer, type ChangeEvent, type DragEvent, type JSX } from 'react'
import type { MatterDocumentRecord } from '../../../shared/matterDocs/matterDocument'
import {
  INITIAL_UPLOAD_STATE,
  uploadReducer,
  uploadStatusMessage,
} from '../../../shared/matterDocs/uploadState'
import styles from './MatterDocumentUpload.module.css'

/** Only the two formats the local parsers support (TASK-021). */
const ACCEPT = '.pdf,.docx'
const FILE_INPUT_ID = 'matter-doc-file'

export interface MatterDocumentUploadProps {
  matterId: string
  onUploaded?: (record: MatterDocumentRecord) => void
}

/**
 * Upload a PDF/DOCX into a matter (TASK-021). The file never leaves the machine:
 * the renderer only reads its bytes and hands them to the main process, which
 * parses, encrypts, and indexes locally.
 *
 * Accessibility (AC#4): a drag-and-drop zone AND a keyboard-operable file picker.
 * The native <input type="file"> is visually hidden but kept in the tab order and
 * associated with a visible <label> "button", so it can be reached and activated
 * with the keyboard alone. Upload progress / success / failure are announced via
 * an `aria-live="polite"` status region. The idle → uploading → success/error
 * transitions (and the re-entry guard) live in the pure {@link uploadReducer}.
 */
export function MatterDocumentUpload({
  matterId,
  onUploaded,
}: MatterDocumentUploadProps): JSX.Element {
  const [state, dispatch] = useReducer(uploadReducer, INITIAL_UPLOAD_STATE)
  const busy = state.status === 'uploading'

  async function uploadFile(file: File): Promise<void> {
    if (busy) return // reducer guards too; avoid even reading the file twice
    dispatch({ type: 'start', fileName: file.name })
    try {
      const bytes = await file.arrayBuffer()
      const record = await window.appShell.matterDoc.upload({
        matterId,
        filename: file.name,
        bytes,
      })
      dispatch({ type: 'succeeded', fileName: file.name })
      onUploaded?.(record)
    } catch (err) {
      dispatch({ type: 'failed', error: err instanceof Error ? err.message : String(err) })
    }
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0]
    if (file) void uploadFile(file)
    // Reset so selecting the same filename again still fires a change event.
    event.target.value = ''
  }

  function handleDrop(event: DragEvent<HTMLDivElement>): void {
    event.preventDefault()
    const file = event.dataTransfer.files?.[0]
    if (file) void uploadFile(file)
  }

  return (
    <section className={styles.container} aria-label="매터 문서 업로드">
      <div
        className={styles.dropzone}
        data-testid="matter-doc-dropzone"
        onDragOver={(event) => event.preventDefault()}
        onDrop={handleDrop}
      >
        <p className={styles.hint}>
          PDF 또는 DOCX 문서를 여기에 끌어다 놓거나 아래 버튼으로 선택하세요. 모든 처리는 이
          컴퓨터 안에서만 이루어집니다.
        </p>
        <label className={styles.pickerLabel} htmlFor={FILE_INPUT_ID}>
          파일 선택
        </label>
        <input
          id={FILE_INPUT_ID}
          className={styles.pickerInput}
          type="file"
          accept={ACCEPT}
          onChange={handleInputChange}
          aria-busy={busy}
          data-testid="matter-doc-upload-input"
        />
      </div>
      <span
        role="status"
        aria-live="polite"
        className={`${styles.status} ${state.status === 'error' ? styles.statusError : ''}`.trim()}
        data-testid="matter-doc-upload-status"
      >
        {uploadStatusMessage(state)}
      </span>
    </section>
  )
}
