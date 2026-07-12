import { describe, it, expect } from 'vitest'
import {
  AUDIT_POSITIONING_NOTICE,
  buildAuditVerificationGuideText,
  buildAuditTruncationNotice,
} from '../../../../src/shared/audit/auditVerificationGuide'

describe('AUDIT_POSITIONING_NOTICE', () => {
  it('states the "복기·참고용" positioning, not a legal-evidence claim', () => {
    expect(AUDIT_POSITIONING_NOTICE).toContain('복기')
    expect(AUDIT_POSITIONING_NOTICE).not.toMatch(/법적\s*증거|증빙자료|증거능력/)
  })
})

describe('buildAuditVerificationGuideText', () => {
  it('documents the canonical field order and how to recompute the hash chain', () => {
    const text = buildAuditVerificationGuideText({
      pubkeyId: 'abc123',
      checkpointSeq: 42,
    })

    expect(text).toContain('userId')
    expect(text).toContain('timestamp')
    expect(text).toContain('retrievedSources')
    expect(text).toContain('coverageGap')
    expect(text).toContain('abc123')
    expect(text).toContain('42')
  })

  it('includes the positioning notice and excludes legal-evidence wording', () => {
    const text = buildAuditVerificationGuideText({ pubkeyId: 'k', checkpointSeq: 1 })

    expect(text).toContain('복기')
    expect(text).not.toMatch(/법적\s*증거|증빙자료|증거능력/)
  })
})

describe('buildAuditTruncationNotice', () => {
  it('states the row cap so a capped export is never silently mistaken for complete', () => {
    const notice = buildAuditTruncationNotice(5000)

    expect(notice).toContain('5000')
    expect(notice).not.toMatch(/법적\s*증거|증빙자료|증거능력/)
  })

  it('reflects a different cap value (not hardcoded)', () => {
    expect(buildAuditTruncationNotice(42)).toContain('42')
  })
})
