import { describe, it, expect } from 'vitest'
import {
  INITIAL_UPLOAD_STATE,
  uploadReducer,
  uploadStatusMessage,
} from '../../../src/shared/matterDocs/uploadState'

describe('uploadReducer', () => {
  it('starts idle with no announcement', () => {
    expect(INITIAL_UPLOAD_STATE.status).toBe('idle')
    expect(uploadStatusMessage(INITIAL_UPLOAD_STATE)).toBe('')
  })

  it('moves to uploading and announces the file name', () => {
    const state = uploadReducer(INITIAL_UPLOAD_STATE, { type: 'start', fileName: 'brief.pdf' })
    expect(state.status).toBe('uploading')
    expect(state.fileName).toBe('brief.pdf')
    expect(uploadStatusMessage(state)).toContain('brief.pdf')
    expect(uploadStatusMessage(state)).toMatch(/업로드|처리/)
  })

  it('guards against re-entry while an upload is in flight', () => {
    const uploading = uploadReducer(INITIAL_UPLOAD_STATE, { type: 'start', fileName: 'a.pdf' })
    const again = uploadReducer(uploading, { type: 'start', fileName: 'b.pdf' })
    expect(again).toBe(uploading)
  })

  it('announces success with the file name', () => {
    const state = uploadReducer(
      { status: 'uploading', fileName: 'a.pdf' },
      { type: 'succeeded', fileName: 'a.pdf' },
    )
    expect(state.status).toBe('success')
    expect(uploadStatusMessage(state)).toContain('a.pdf')
    expect(uploadStatusMessage(state)).toMatch(/완료/)
  })

  it('announces failure with the error detail', () => {
    const state = uploadReducer(
      { status: 'uploading', fileName: 'a.pdf' },
      { type: 'failed', error: '지원하지 않는 형식' },
    )
    expect(state.status).toBe('error')
    expect(uploadStatusMessage(state)).toContain('지원하지 않는 형식')
    expect(uploadStatusMessage(state)).toMatch(/실패/)
  })

  it('announces a generic failure when no error detail is given', () => {
    const state = uploadReducer(INITIAL_UPLOAD_STATE, { type: 'failed' })
    expect(state.status).toBe('error')
    expect(uploadStatusMessage(state)).toMatch(/실패/)
  })

  it('allows a new upload after success (not stuck)', () => {
    const done = uploadReducer(
      { status: 'uploading', fileName: 'a.pdf' },
      { type: 'succeeded', fileName: 'a.pdf' },
    )
    const next = uploadReducer(done, { type: 'start', fileName: 'b.pdf' })
    expect(next.status).toBe('uploading')
    expect(next.fileName).toBe('b.pdf')
  })
})
