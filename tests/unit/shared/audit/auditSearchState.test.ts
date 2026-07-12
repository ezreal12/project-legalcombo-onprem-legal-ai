import { describe, it, expect } from 'vitest'
import {
  INITIAL_AUDIT_SEARCH_STATE,
  auditSearchReducer,
  auditSearchStatusMessage,
  INITIAL_AUDIT_EXPORT_STATE,
  auditExportReducer,
  auditExportStatusMessage,
} from '../../../../src/shared/audit/auditSearchState'
import { MAX_AUDIT_SEARCH_RESULTS, type AuditLogEntry } from '../../../../src/shared/audit/auditSearch'

function entry(entryId: number): AuditLogEntry {
  return {
    entryId,
    userId: 'local-user',
    matterId: null,
    timestamp: '2026-07-01T00:00:00.000Z',
    queryText: 'q',
    retrievedSources: [],
    responseText: 'r',
    coverageGap: false,
    prevHash: 'p',
    entryHash: 'h',
  }
}

describe('auditSearchReducer', () => {
  it('starts idle with no entries', () => {
    expect(INITIAL_AUDIT_SEARCH_STATE).toEqual({ status: 'idle', entries: [] })
  })

  it('moves to searching on search, then to success with entries on searchSucceeded', () => {
    const searching = auditSearchReducer(INITIAL_AUDIT_SEARCH_STATE, { type: 'search' })
    expect(searching.status).toBe('searching')

    const done = auditSearchReducer(searching, { type: 'searchSucceeded', entries: [entry(1)] })
    expect(done).toEqual({ status: 'success', entries: [entry(1)], truncated: false })
  })

  it('moves to error with a message on searchFailed', () => {
    const searching = auditSearchReducer(INITIAL_AUDIT_SEARCH_STATE, { type: 'search' })
    const failed = auditSearchReducer(searching, { type: 'searchFailed', error: 'boom' })
    expect(failed).toEqual({ status: 'error', entries: [], error: 'boom' })
  })

  it('re-entry guard: a second search while already searching is a no-op', () => {
    const searching = auditSearchReducer(INITIAL_AUDIT_SEARCH_STATE, { type: 'search' })
    const again = auditSearchReducer(searching, { type: 'search' })
    expect(again).toBe(searching)
  })

  it('carries truncated:true through to success state when the search result was capped', () => {
    const searching = auditSearchReducer(INITIAL_AUDIT_SEARCH_STATE, { type: 'search' })
    const done = auditSearchReducer(searching, {
      type: 'searchSucceeded',
      entries: [entry(1)],
      truncated: true,
    })
    expect(done).toEqual({ status: 'success', entries: [entry(1)], truncated: true })
  })

  it('defaults truncated to false when the action omits it', () => {
    const searching = auditSearchReducer(INITIAL_AUDIT_SEARCH_STATE, { type: 'search' })
    const done = auditSearchReducer(searching, { type: 'searchSucceeded', entries: [entry(1)] })
    expect(done.truncated).toBe(false)
  })
})

describe('auditSearchStatusMessage', () => {
  it('is empty while idle', () => {
    expect(auditSearchStatusMessage(INITIAL_AUDIT_SEARCH_STATE)).toBe('')
  })

  it('announces the empty-result state distinctly from a positive count (AC: 빈결과 안내)', () => {
    const empty = auditSearchReducer(INITIAL_AUDIT_SEARCH_STATE, { type: 'search' })
    const emptyDone = auditSearchReducer(empty, { type: 'searchSucceeded', entries: [] })
    expect(auditSearchStatusMessage(emptyDone)).toMatch(/없/)
  })

  it('announces the result count when results are found', () => {
    const searching = auditSearchReducer(INITIAL_AUDIT_SEARCH_STATE, { type: 'search' })
    const done = auditSearchReducer(searching, {
      type: 'searchSucceeded',
      entries: [entry(1), entry(2)],
    })
    expect(auditSearchStatusMessage(done)).toContain('2')
  })

  it('announces the error', () => {
    const searching = auditSearchReducer(INITIAL_AUDIT_SEARCH_STATE, { type: 'search' })
    const failed = auditSearchReducer(searching, { type: 'searchFailed', error: 'db down' })
    expect(auditSearchStatusMessage(failed)).toContain('db down')
  })

  it('notes the row cap when the result was truncated, so it is never silently dropped', () => {
    const searching = auditSearchReducer(INITIAL_AUDIT_SEARCH_STATE, { type: 'search' })
    const done = auditSearchReducer(searching, {
      type: 'searchSucceeded',
      entries: [entry(1)],
      truncated: true,
    })
    const message = auditSearchStatusMessage(done)
    expect(message).toContain('1')
    expect(message).toContain(String(MAX_AUDIT_SEARCH_RESULTS))
  })

  it('does not mention the cap when the result was not truncated', () => {
    const searching = auditSearchReducer(INITIAL_AUDIT_SEARCH_STATE, { type: 'search' })
    const done = auditSearchReducer(searching, {
      type: 'searchSucceeded',
      entries: [entry(1)],
      truncated: false,
    })
    expect(auditSearchStatusMessage(done)).not.toContain(String(MAX_AUDIT_SEARCH_RESULTS))
  })
})

describe('auditExportReducer', () => {
  it('starts idle', () => {
    expect(INITIAL_AUDIT_EXPORT_STATE).toEqual({ status: 'idle' })
  })

  it('moves to exporting then success', () => {
    const exporting = auditExportReducer(INITIAL_AUDIT_EXPORT_STATE, { type: 'export' })
    expect(exporting.status).toBe('exporting')
    const done = auditExportReducer(exporting, { type: 'exportSucceeded' })
    expect(done).toEqual({ status: 'success', truncated: false })
  })

  it('moves to error with a message on exportFailed', () => {
    const exporting = auditExportReducer(INITIAL_AUDIT_EXPORT_STATE, { type: 'export' })
    const failed = auditExportReducer(exporting, { type: 'exportFailed', error: 'disk full' })
    expect(failed).toEqual({ status: 'error', error: 'disk full' })
  })

  it('re-entry guard: a second export while already exporting is a no-op', () => {
    const exporting = auditExportReducer(INITIAL_AUDIT_EXPORT_STATE, { type: 'export' })
    const again = auditExportReducer(exporting, { type: 'export' })
    expect(again).toBe(exporting)
  })
})

describe('auditExportStatusMessage', () => {
  it('is empty while idle', () => {
    expect(auditExportStatusMessage(INITIAL_AUDIT_EXPORT_STATE)).toBe('')
  })

  it('announces success', () => {
    const exporting = auditExportReducer(INITIAL_AUDIT_EXPORT_STATE, { type: 'export' })
    const done = auditExportReducer(exporting, { type: 'exportSucceeded' })
    expect(auditExportStatusMessage(done)).toMatch(/완료|저장/)
  })

  it('announces the error', () => {
    const exporting = auditExportReducer(INITIAL_AUDIT_EXPORT_STATE, { type: 'export' })
    const failed = auditExportReducer(exporting, { type: 'exportFailed', error: 'disk full' })
    expect(auditExportStatusMessage(failed)).toContain('disk full')
  })

  it('notes the row cap when the export was truncated, so it is never silently dropped', () => {
    const exporting = auditExportReducer(INITIAL_AUDIT_EXPORT_STATE, { type: 'export' })
    const done = auditExportReducer(exporting, { type: 'exportSucceeded', truncated: true })
    expect(auditExportStatusMessage(done)).toContain(String(MAX_AUDIT_SEARCH_RESULTS))
  })

  it('does not mention the cap when the export was not truncated', () => {
    const exporting = auditExportReducer(INITIAL_AUDIT_EXPORT_STATE, { type: 'export' })
    const done = auditExportReducer(exporting, { type: 'exportSucceeded', truncated: false })
    expect(auditExportStatusMessage(done)).not.toContain(String(MAX_AUDIT_SEARCH_RESULTS))
  })
})
