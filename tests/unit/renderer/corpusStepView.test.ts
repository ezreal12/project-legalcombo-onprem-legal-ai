import { describe, it, expect } from 'vitest'
import {
  formatEta,
  formatLastUpdated,
  progressAnnouncement,
} from '../../../src/renderer/src/install/corpusStepView'

describe('formatEta', () => {
  it('returns a placeholder while the ETA is unknown', () => {
    expect(formatEta(null)).toBe('예상 시간 계산 중…')
  })

  it('formats sub-minute estimates in seconds', () => {
    expect(formatEta(45)).toBe('약 45초 남음')
  })

  it('formats minute-scale estimates in minutes (rounded up)', () => {
    expect(formatEta(90)).toBe('약 2분 남음')
    expect(formatEta(600)).toBe('약 10분 남음')
  })

  it('shows "곧 완료" when essentially done', () => {
    expect(formatEta(0)).toBe('곧 완료됩니다')
  })
})

describe('progressAnnouncement', () => {
  it('announces the download phase at coarse 10% granularity (avoids screen-reader spam)', () => {
    const at50 = progressAnnouncement({
      phase: 'caselaw-download',
      receivedBytes: 5,
      totalBytes: 10,
      percent: 50,
      etaSeconds: 3,
    })
    const at55 = progressAnnouncement({
      phase: 'caselaw-download',
      receivedBytes: 55,
      totalBytes: 100,
      percent: 55,
      etaSeconds: 3,
    })
    // 50% and 55% collapse to the same coarse announcement — no re-announce.
    expect(at50).toBe(at55)
    expect(at50).toContain('50%')
    // 60% crosses a 10% boundary and produces a distinct announcement.
    expect(
      progressAnnouncement({
        phase: 'caselaw-download',
        receivedBytes: 60,
        totalBytes: 100,
        percent: 60,
        etaSeconds: 3,
      }),
    ).toContain('60%')
  })

  it('announces the index and reconcile phases without a percent for reconcile', () => {
    expect(
      progressAnnouncement({ phase: 'statutes-index', codesDone: 1, codesTotal: 4, chunksEmbedded: 3, percent: 25 }),
    ).toContain('색인')
    expect(progressAnnouncement({ phase: 'reconcile' })).toContain('무결성')
  })

  it('announces completion', () => {
    expect(progressAnnouncement({ phase: 'complete', lastUpdatedAt: '2026-07-08T00:00:00.000Z' })).toContain(
      '완료',
    )
  })

  it('is empty when there is no progress yet', () => {
    expect(progressAnnouncement(null)).toBe('')
  })
})

describe('formatLastUpdated', () => {
  it('renders a null timestamp as an em dash', () => {
    expect(formatLastUpdated(null)).toBe('—')
  })

  it('renders a valid ISO timestamp as a locale date-time (non-empty, not the raw ISO)', () => {
    const out = formatLastUpdated('2026-07-08T00:00:00.000Z')
    expect(out).not.toBe('')
    expect(out).not.toBe('2026-07-08T00:00:00.000Z')
  })
})
