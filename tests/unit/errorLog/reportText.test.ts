import { describe, it, expect } from 'vitest'
import { reportStatusMessage, REPORT_BUTTON_LABEL } from '../../../src/shared/errorLog/reportText'

describe('reportStatusMessage', () => {
  it('is silent while idle (nothing to announce)', () => {
    expect(reportStatusMessage('idle')).toBe('')
  })

  it('announces progress, success, and failure distinctly', () => {
    expect(reportStatusMessage('working')).not.toBe('')
    expect(reportStatusMessage('success')).not.toBe(reportStatusMessage('working'))
    expect(reportStatusMessage('error')).not.toBe(reportStatusMessage('success'))
  })

  it('includes the failure detail when provided', () => {
    expect(reportStatusMessage('error', 'disk full')).toContain('disk full')
  })
})

describe('REPORT_BUTTON_LABEL', () => {
  it('is the Korean "report a problem" label', () => {
    expect(REPORT_BUTTON_LABEL).toBe('문제 신고하기')
  })
})
