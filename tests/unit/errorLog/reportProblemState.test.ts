import { describe, it, expect } from 'vitest'
import {
  INITIAL_REPORT_PROBLEM_STATE,
  reportProblemReducer,
} from '../../../src/shared/errorLog/reportProblemState'

// Pure state-machine tests for the "문제 신고하기" (Report a problem) button
// (TASK-005 acceptance criterion (d): keyboard-operable + clear aria-live announcement).
// Extracted out of ReportProblem.tsx so the idle->working->success/error transitions and
// the re-entry guard are unit-testable without a DOM / component-testing library.
describe('reportProblemReducer', () => {
  it('starts idle with no error', () => {
    expect(INITIAL_REPORT_PROBLEM_STATE).toEqual({ status: 'idle', error: undefined })
  })

  it('click from idle moves to working and clears any prior error', () => {
    const next = reportProblemReducer(
      { status: 'error', error: 'boom' },
      { type: 'click' },
    )
    expect(next).toEqual({ status: 'working', error: undefined })
  })

  it('a second click while already working is a no-op (re-entry guard)', () => {
    const working = { status: 'working' as const, error: undefined }
    const next = reportProblemReducer(working, { type: 'click' })
    expect(next).toBe(working) // same reference: state literally unchanged
  })

  it('succeeded moves to success and clears any error', () => {
    const next = reportProblemReducer(
      { status: 'working', error: undefined },
      { type: 'succeeded' },
    )
    expect(next).toEqual({ status: 'success', error: undefined })
  })

  it('failed moves to error and records the failure detail', () => {
    const next = reportProblemReducer(
      { status: 'working', error: undefined },
      { type: 'failed', error: 'disk full' },
    )
    expect(next).toEqual({ status: 'error', error: 'disk full' })
  })

  it('clicking again after an error re-enters working and drops the stale error', () => {
    const next = reportProblemReducer(
      { status: 'error', error: 'disk full' },
      { type: 'click' },
    )
    expect(next).toEqual({ status: 'working', error: undefined })
  })
})
