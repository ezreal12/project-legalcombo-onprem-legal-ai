import type { JSX } from 'react'
import type { SearchScope } from '../../../shared/rag/research'
import {
  SCOPE_BANNER_LABEL,
  SCOPE_JURISDICTION_LABEL,
  SCOPE_COURTS_LABEL,
  SCOPE_ASOF_LABEL,
  SCOPE_ASOF_UNKNOWN,
} from '../research/text'
import styles from './SearchScopeBanner.module.css'

export interface SearchScopeBannerProps {
  readonly scope: SearchScope
}

/**
 * The search-scope banner (TASK-013 metadata): jurisdiction / court level / corpus
 * as-of date — so the user can see the boundary of the answer before reading it.
 */
export function SearchScopeBanner({ scope }: SearchScopeBannerProps): JSX.Element {
  return (
    <aside
      className={styles.banner}
      role="note"
      aria-label={SCOPE_BANNER_LABEL}
      data-testid="search-scope-banner"
    >
      <ScopeField label={SCOPE_JURISDICTION_LABEL} value={formatList(scope.jurisdictions)} />
      <ScopeField label={SCOPE_COURTS_LABEL} value={formatList(scope.courts)} />
      <ScopeField
        label={SCOPE_ASOF_LABEL}
        value={scope.asOfDate ?? SCOPE_ASOF_UNKNOWN}
        testid="scope-as-of-date"
      />
    </aside>
  )
}

function ScopeField({
  label,
  value,
  testid,
}: {
  label: string
  value: string
  testid?: string
}): JSX.Element {
  return (
    <span className={styles.field} {...(testid ? { 'data-testid': testid } : {})}>
      <span className={styles.fieldLabel}>{label}</span>
      <span className={styles.fieldValue}>{value}</span>
    </span>
  )
}

function formatList(values: string[]): string {
  return values.length > 0 ? values.join(', ') : '—'
}
