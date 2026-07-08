import { useEffect, useState, type JSX } from 'react'
import type { MatterRecord } from '../../../shared/matter/matter'
import { MatterDocumentUpload } from './MatterDocumentUpload'
import { MatterScopeSelector } from './MatterScopeSelector'
import { useMatterScope } from '../hooks/useMatterScope'
import styles from './MatterWorkspace.module.css'

/**
 * Minimal matter selection host for the document-upload feature (TASK-021).
 *
 * Full matter management (rich list, rename, delete confirmation) is TASK-022;
 * this is the smallest surface that makes uploading reachable: load the matters,
 * let the user pick one (or create the first), and mount {@link MatterDocumentUpload}
 * for the selected matter. A matter is required because every document is
 * encrypted and indexed into a specific matter's isolated store.
 */
export function MatterWorkspace(): JSX.Element {
  const [matters, setMatters] = useState<MatterRecord[]>([])
  const [selectedId, setSelectedId] = useState<string | undefined>()
  const [loaded, setLoaded] = useState(false)
  // Query scope is independent of the upload-target matter above: a user can be
  // uploading into one matter while asking a question scoped to another (or to
  // no matter at all — corpus only). TASK-016 will read this to build the
  // combined retriever; here it drives the visible/announced scope banner.
  const scope = useMatterScope()

  useEffect(() => {
    let cancelled = false
    void window.appShell.matter.list().then((records) => {
      if (cancelled) return
      setMatters(records)
      setSelectedId((current) => current ?? records[0]?.matterId)
      setLoaded(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  async function handleCreate(): Promise<void> {
    const record = await window.appShell.matter.create('새 매터')
    setMatters((prev) => [record, ...prev])
    setSelectedId(record.matterId)
  }

  const selected = matters.find((m) => m.matterId === selectedId)

  return (
    <section className={styles.container} aria-label="매터 작업 공간">
      {matters.length > 0 && (
        <MatterScopeSelector
          matters={matters}
          selectedMatterId={scope.selectedMatterId}
          onChange={scope.selectMatter}
        />
      )}
      <div className={styles.toolbar}>
        {matters.length > 0 && (
          <label className={styles.selectLabel}>
            매터
            <select
              className={styles.select}
              value={selectedId ?? ''}
              onChange={(event) => setSelectedId(event.target.value)}
              data-testid="matter-select"
            >
              {matters.map((matter) => (
                <option key={matter.matterId} value={matter.matterId}>
                  {matter.title}
                </option>
              ))}
            </select>
          </label>
        )}
        <button type="button" className={styles.createButton} onClick={() => void handleCreate()}>
          새 매터 만들기
        </button>
      </div>

      {selected ? (
        <>
          <h2 className={styles.matterTitle}>{selected.title}</h2>
          <MatterDocumentUpload matterId={selected.matterId} />
        </>
      ) : (
        loaded && (
          <p className={styles.empty}>
            먼저 매터를 만들면 해당 매터에 문서를 업로드할 수 있습니다.
          </p>
        )
      )}
    </section>
  )
}
