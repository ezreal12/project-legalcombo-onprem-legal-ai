import type { JSX } from 'react'
import type { MatterRecord } from '../../../shared/matter/matter'
import styles from './MatterScopeSelector.module.css'

/** Sentinel value of the native <option> that means "no matter selected". A
 *  native <select> cannot carry `undefined`, so the empty string stands in and
 *  is translated back to `undefined` at the seam (never leaks to callers). */
const CORPUS_ONLY = ''

export interface MatterScopeSelectorProps {
  /** The matters the user can scope a query to. */
  matters: MatterRecord[]
  /** The currently scoped matter, or undefined for a corpus-only query. */
  selectedMatterId: string | undefined
  /** Emits the chosen matterId, or undefined when the user picks corpus-only. */
  onChange: (matterId: string | undefined) => void
}

/**
 * Query-scope picker (TASK-022): lets the user choose whether a question is
 * answered from the public 판례·법령 corpus only, or ALSO from a selected
 * matter's private documents. The current scope is stated in a polite live
 * region as TEXT (not colour alone) so a screen-reader user always knows which
 * matter context they are querying in (AC: "스크린리더 사용자가 현재 선택된
 * 매터가 무엇인지 텍스트로 확인할 수 있다"). The native <select> is inherently
 * keyboard-operable and carries an explicit aria-label.
 */
export function MatterScopeSelector({
  matters,
  selectedMatterId,
  onChange,
}: MatterScopeSelectorProps): JSX.Element {
  const selected = matters.find((m) => m.matterId === selectedMatterId)

  return (
    <section className={styles.banner} aria-label="질의 범위">
      <span className={styles.icon} aria-hidden="true">
        ⚖
      </span>
      <label className={styles.label}>
        질의 범위 (매터 선택)
        <select
          className={styles.select}
          aria-label="질의 범위 매터 선택"
          value={selectedMatterId ?? CORPUS_ONLY}
          onChange={(event) => {
            const value = event.target.value
            onChange(value === CORPUS_ONLY ? undefined : value)
          }}
          data-testid="matter-scope-select"
        >
          <option value={CORPUS_ONLY}>매터 미선택 (판례·법령만)</option>
          {matters.map((matter) => (
            <option key={matter.matterId} value={matter.matterId}>
              {matter.title}
            </option>
          ))}
        </select>
      </label>
      <p className={styles.status} role="status" aria-live="polite">
        {selected ? (
          <>
            현재 질의 범위: 판례·법령 + 매터{' '}
            <strong className={styles.matterName}>「{selected.title}」</strong> 문서
          </>
        ) : (
          <>현재 질의 범위: 판례·법령만 (매터 미선택)</>
        )}
      </p>
    </section>
  )
}
