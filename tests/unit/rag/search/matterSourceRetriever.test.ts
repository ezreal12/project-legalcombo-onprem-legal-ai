import { describe, it, expect, vi } from 'vitest'
import { matterSourceRetriever } from '../../../../src/main/rag/search/matterSourceRetriever'
import type { MatterSearchHit } from '../../../../src/main/matterDocs/matterRetriever'

function hit(overrides: Partial<MatterSearchHit> = {}): MatterSearchHit {
  return { documentId: 'doc-1', ordinal: 0, content: 'the plaintiff filed', distance: 0.25, ...overrides }
}

describe('matterSourceRetriever (MatterRetriever → Retriever adapter)', () => {
  it('binds the matterId and passes the query + limit through to the source', async () => {
    const source = { search: vi.fn().mockResolvedValue([]) }
    const retriever = matterSourceRetriever(source, 'matter-A')

    await retriever.search('a query', { limit: 3 })

    expect(source.search).toHaveBeenCalledWith('matter-A', 'a query', 3)
  })

  it('maps a MatterSearchHit into a matter-corpus RetrievalHit with a namespaced id and position anchor', async () => {
    const source = { search: vi.fn().mockResolvedValue([hit({ documentId: 'd7', ordinal: 4 })]) }
    const retriever = matterSourceRetriever(source, 'matter-A')

    const [result] = await retriever.search('q')

    expect(result.id).toBe('matter:matter-A:d7:4')
    expect(result.text).toBe('the plaintiff filed')
    expect(result.metadata.corpusType).toBe('matter')
    expect(result.metadata.documentId).toBe('d7')
    // A matter chunk is an expansion unit in its own right — never a child that
    // needs parent expansion.
    expect(result.level).toBe('parent')
    expect(result.parentId).toBeNull()
    // The position anchor is what the citation UI shows for a user-owned doc.
    expect(result.metadata.anchorLabel).toContain('d7')
    expect(result.metadata.anchorLabel).toContain('4')
  })

  it('scores nearer hits (smaller L2 distance) higher, preserving nearest-first order', async () => {
    const source = {
      search: vi.fn().mockResolvedValue([
        hit({ ordinal: 0, distance: 0.1 }),
        hit({ ordinal: 1, distance: 0.9 }),
      ]),
    }
    const retriever = matterSourceRetriever(source, 'm')

    const [near, far] = await retriever.search('q')

    expect(near.score).toBeGreaterThan(far.score)
  })
})
