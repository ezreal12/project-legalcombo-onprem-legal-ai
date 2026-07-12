import { useState, type FormEvent, type JSX } from 'react'
import { useAuditLog } from '../hooks/useAuditLog'
import { toInclusiveDateToIso, type AuditSearchFilter } from '../../../shared/audit/auditSearch'
import { auditSearchStatusMessage, auditExportStatusMessage } from '../../../shared/audit/auditSearchState'
import { AUDIT_POSITIONING_NOTICE } from '../../../shared/audit/auditVerificationGuide'
import type { AuditExportFormat } from '../../../shared/auditExportIpcChannels'
import styles from './AuditLogSearch.module.css'

/** Builds the search filter from the form's raw field values, trimming empties to "no filter". */
function buildFilter(fields: {
  matterId: string
  dateFrom: string
  dateTo: string
  coverageGapOnly: boolean
}): AuditSearchFilter {
  const trimmedMatterId = fields.matterId.trim()
  return {
    ...(trimmedMatterId.length > 0 && { matterId: trimmedMatterId }),
    ...(fields.dateFrom.length > 0 && { dateFrom: `${fields.dateFrom}T00:00:00.000Z` }),
    ...(fields.dateTo.length > 0 && { dateTo: toInclusiveDateToIso(fields.dateTo) }),
    ...(fields.coverageGapOnly && { coverageGapOnly: true }),
  }
}

/**
 * Audit-log search + verifiable export UI (TASK-019 / DR-005 /
 * PRD-AUD-REQ-003,004, PRD-GAP-REQ-002).
 *
 * Accessibility (AC): every filter input has an explicit `<label htmlFor>`;
 * the search results count / empty-result state and the export outcome are
 * each announced via their own `role="status" aria-live="polite"` region; the
 * export button stays a native, always-focusable `<button>` — when there are
 * zero results it is marked `aria-disabled` (not `disabled`/hidden) with a
 * hint, so it stays discoverable and the click is simply a no-op.
 *
 * Positioning (DR-005 / PRD §3.5): this feature is "복기·참고용" only — the
 * static notice below is the single source of truth
 * (`auditVerificationGuide.ts`), never re-worded per component.
 */
export function AuditLogSearch(): JSX.Element {
  const { searchState, exportState, search, exportLog } = useAuditLog()
  const [matterId, setMatterId] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [coverageGapOnly, setCoverageGapOnly] = useState(false)
  const [format, setFormat] = useState<AuditExportFormat>('pdf')

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    search(buildFilter({ matterId, dateFrom, dateTo, coverageGapOnly }))
  }

  const hasResults = searchState.status === 'success' && searchState.entries.length > 0

  function handleExportClick(): void {
    if (!hasResults) return
    exportLog(buildFilter({ matterId, dateFrom, dateTo, coverageGapOnly }), format)
  }

  return (
    <section className={styles.container} aria-label="감사로그 검색 및 내보내기">
      <p className={styles.notice} data-testid="audit-positioning-notice">
        {AUDIT_POSITIONING_NOTICE}
      </p>

      <form onSubmit={handleSubmit} className={styles.form}>
        <div className={styles.field}>
          <label htmlFor="audit-matter-id">매터 ID</label>
          <input
            id="audit-matter-id"
            type="text"
            value={matterId}
            onChange={(e) => setMatterId(e.target.value)}
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="audit-date-from">시작일</label>
          <input
            id="audit-date-from"
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="audit-date-to">종료일</label>
          <input id="audit-date-to" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>
        <div className={styles.checkboxField}>
          <input
            id="audit-coverage-gap"
            type="checkbox"
            checked={coverageGapOnly}
            onChange={(e) => setCoverageGapOnly(e.target.checked)}
          />
          <label htmlFor="audit-coverage-gap">커버리지갭만 보기</label>
        </div>
        <button type="submit" className={styles.searchButton} data-testid="audit-search-button">
          검색
        </button>
      </form>

      <span
        role="status"
        aria-live="polite"
        className={`${styles.status} ${searchState.status === 'error' ? styles.statusError : ''}`.trim()}
        data-testid="audit-search-status"
      >
        {auditSearchStatusMessage(searchState)}
      </span>

      {hasResults && (
        <table className={styles.resultsTable} data-testid="audit-results-table">
          <thead>
            <tr>
              <th scope="col">시각</th>
              <th scope="col">매터</th>
              <th scope="col">질문</th>
              <th scope="col">답변</th>
              <th scope="col">커버리지갭</th>
            </tr>
          </thead>
          <tbody>
            {searchState.entries.map((entry) => (
              <tr key={entry.entryId}>
                <td>{entry.timestamp}</td>
                <td>{entry.matterId ?? '-'}</td>
                <td>{entry.queryText}</td>
                <td>{entry.responseText}</td>
                <td>{entry.coverageGap ? 'Y' : 'N'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <fieldset className={styles.formatField}>
        <legend>내보내기 형식</legend>
        <label htmlFor="audit-format-pdf">
          <input
            id="audit-format-pdf"
            type="radio"
            name="audit-export-format"
            value="pdf"
            checked={format === 'pdf'}
            onChange={() => setFormat('pdf')}
          />
          PDF
        </label>
        <label htmlFor="audit-format-csv">
          <input
            id="audit-format-csv"
            type="radio"
            name="audit-export-format"
            value="csv"
            checked={format === 'csv'}
            onChange={() => setFormat('csv')}
          />
          CSV
        </label>
      </fieldset>

      <button
        type="button"
        className={styles.exportButton}
        onClick={handleExportClick}
        aria-disabled={!hasResults}
        aria-busy={exportState.status === 'exporting'}
        data-testid="audit-export-button"
      >
        내보내기
      </button>
      {!hasResults && <span className={styles.hint}>내보낼 검색 결과가 없습니다.</span>}

      <span
        role="status"
        aria-live="polite"
        className={`${styles.status} ${exportState.status === 'error' ? styles.statusError : ''}`.trim()}
        data-testid="audit-export-status"
      >
        {auditExportStatusMessage(exportState)}
      </span>
    </section>
  )
}
