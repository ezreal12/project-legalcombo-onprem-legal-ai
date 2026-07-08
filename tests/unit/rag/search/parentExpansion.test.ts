import { describe, expect, it, vi } from 'vitest'
import type { ChunkLevel } from '../../../../src/shared/rag/chunk'
import type { RetrievalHit } from '../../../../src/shared/rag/retrieval'
import type { HitLookup } from '../../../../src/shared/rag/search'
import { expandParents } from '../../../../src/main/rag/search/parentExpansion'

function hit(id: string, level: ChunkLevel, parentId: string | null): RetrievalHit {
  return {
    id,
    score: 1,
    text: `text ${id}`,
    metadata: {
      corpusType: 'statute',
      jurisdiction: 'us-tx',
      documentId: 'doc',
      documentTitle: 'Doc',
      versionTag: 'v1',
      effectiveDate: null,
      citations: [],
      anchorLabel: id,
    },
    parentId,
    level,
  }
}

/** A lookup backed by an in-memory map — no DB. */
function fakeLookup(parents: RetrievalHit[]): HitLookup {
  const byId = new Map(parents.map((p) => [p.id, p]))
  return {
    fetchByIds: vi.fn(async (ids: string[]) => ids.map((id) => byId.get(id)).filter((h): h is RetrievalHit => h != null)),
  }
}

describe('expandParents', () => {
  it('attaches the resolved parent section to a matched child hit', async () => {
    const parent = hit('p0', 'parent', null)
    const lookup = fakeLookup([parent])

    const expanded = await expandParents([hit('c0', 'child', 'p0')], lookup)

    expect(expanded[0].hit.id).toBe('c0')
    expect(expanded[0].parent).toEqual(parent)
  })

  it('leaves a parent-level hit with no parent to expand', async () => {
    const lookup = fakeLookup([])

    const expanded = await expandParents([hit('p0', 'parent', null)], lookup)

    expect(expanded[0].parent).toBeNull()
    expect(lookup.fetchByIds).not.toHaveBeenCalled()
  })

  it('yields a null parent when the child references a parent that cannot be resolved', async () => {
    const lookup = fakeLookup([]) // parent not present

    const expanded = await expandParents([hit('c0', 'child', 'missing')], lookup)

    expect(expanded[0].parent).toBeNull()
  })

  it('fetches distinct parent ids in a single batched, deduplicated lookup', async () => {
    const parentA = hit('pa', 'parent', null)
    const parentB = hit('pb', 'parent', null)
    const lookup = fakeLookup([parentA, parentB])

    const expanded = await expandParents(
      [hit('c0', 'child', 'pa'), hit('c1', 'child', 'pa'), hit('c2', 'child', 'pb')],
      lookup,
    )

    expect(lookup.fetchByIds).toHaveBeenCalledTimes(1)
    expect((lookup.fetchByIds as ReturnType<typeof vi.fn>).mock.calls[0][0].sort()).toEqual(['pa', 'pb'])
    expect(expanded.map((e) => e.parent?.id)).toEqual(['pa', 'pa', 'pb'])
  })

  it('preserves input hit order', async () => {
    const lookup = fakeLookup([hit('p0', 'parent', null)])
    const expanded = await expandParents(
      [hit('c1', 'child', 'p0'), hit('z', 'parent', null), hit('c0', 'child', 'p0')],
      lookup,
    )
    expect(expanded.map((e) => e.hit.id)).toEqual(['c1', 'z', 'c0'])
  })
})
