import type { CorpusProgress } from '../../../shared/corpusIpcChannels'
import {
  CORPUS_PHASE_DOWNLOAD_LABEL,
  CORPUS_PHASE_INDEX_LABEL,
  CORPUS_PHASE_RECONCILE_LABEL,
  CORPUS_COMPLETE_LABEL,
} from './text'

/**
 * Pure presentational helpers for the corpus download step. Split out from the component so
 * the ETA/announcement formatting (the only logic worth testing) is unit-testable in
 * isolation, leaving the component itself a thin, visually-verified render.
 */

/** Human ETA copy from a seconds estimate. Null (unknown) and 0 (done) get their own phrasings. */
export function formatEta(etaSeconds: number | null): string {
  if (etaSeconds === null) return '예상 시간 계산 중…'
  if (etaSeconds <= 0) return '곧 완료됩니다'
  if (etaSeconds < 60) return `약 ${etaSeconds}초 남음`
  return `약 ${Math.ceil(etaSeconds / 60)}분 남음`
}

/**
 * Coarse aria-live announcement for a progress event. Percent is floored to the nearest
 * 10% so the announced text only changes at 10% boundaries — the live region re-announces
 * on text change, and announcing every byte would flood a screen reader. Reconcile carries
 * no percent (it is a short terminal check), and non-progress states announce nothing.
 */
export function progressAnnouncement(progress: CorpusProgress | null): string {
  if (progress === null) return ''
  switch (progress.phase) {
    case 'caselaw-download':
      return `${CORPUS_PHASE_DOWNLOAD_LABEL}, ${floorToTen(progress.percent)}% 완료`
    case 'statutes-index':
      return `${CORPUS_PHASE_INDEX_LABEL}, ${floorToTen(progress.percent)}% 완료`
    case 'reconcile':
      return CORPUS_PHASE_RECONCILE_LABEL
    case 'complete':
      return CORPUS_COMPLETE_LABEL
    case 'error':
      return ''
  }
}

/** Locale date-time for the last-updated marker; a null timestamp renders as an em dash. */
export function formatLastUpdated(iso: string | null): string {
  if (iso === null) return '—'
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString()
}

function floorToTen(percent: number): number {
  return Math.floor(percent / 10) * 10
}
