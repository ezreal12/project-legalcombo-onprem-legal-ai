import { describe, expect, it } from 'vitest'
import { toCitation } from '../../../src/main/ingestion/caselaw/citations'

describe('toCitation', () => {
  it('formats a full reporter citation as "volume reporter page"', () => {
    const cite = toCitation({
      id: '1',
      volume: '607',
      reporter: 'S.W.3d',
      page: '790',
      type: '2',
      cluster_id: '42',
    })
    expect(cite).toEqual({
      reporter: 'S.W.3d',
      volume: '607',
      page: '790',
      type: '2',
      text: '607 S.W.3d 790',
    })
  })

  it('omits empty volume/page from the formatted text and fields', () => {
    const cite = toCitation({
      id: '2',
      volume: '',
      reporter: 'Tex.',
      page: '',
      type: '',
      cluster_id: '42',
    })
    expect(cite.reporter).toBe('Tex.')
    expect(cite.volume).toBeUndefined()
    expect(cite.page).toBeUndefined()
    expect(cite.type).toBeUndefined()
    expect(cite.text).toBe('Tex.')
  })
})
