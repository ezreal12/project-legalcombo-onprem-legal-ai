import { describe, expect, it } from 'vitest'
import type { IngestedDocument } from '../../../src/shared/ingestion/document'
import {
  filterTexasCaselaw,
  type CaselawRowSources,
} from '../../../src/main/ingestion/caselaw/courtFilter'

type Row = Record<string, string>

async function* gen(rows: Row[]): AsyncGenerator<Row> {
  for (const row of rows) yield row
}

function sources(tables: {
  courts?: Row[]
  dockets: Row[]
  clusters: Row[]
  citations: Row[]
  opinions: Row[]
}): CaselawRowSources {
  return {
    courts: gen(tables.courts ?? []),
    dockets: gen(tables.dockets),
    clusters: gen(tables.clusters),
    citations: gen(tables.citations),
    opinions: gen(tables.opinions),
  }
}

const config = {
  courtCodes: ['tex', 'texapp', 'texcrimapp'],
  snapshotDate: '2026-06-30',
  sourceFiles: ['opinions-2026-06-30.csv.bz2'],
  retrievedAt: new Date('2026-07-07T03:15:00Z'),
}

async function collect(sourcesArg: CaselawRowSources): Promise<{
  docs: IngestedDocument[]
  counts: ReturnType<typeof filterTexasCaselaw>['counts']
}> {
  const { documents, counts } = filterTexasCaselaw(sourcesArg, config)
  const docs: IngestedDocument[] = []
  for await (const doc of documents) docs.push(doc)
  return { docs, counts }
}

describe('filterTexasCaselaw', () => {
  it('keeps only opinions whose cluster docket belongs to a Texas court', async () => {
    const s = sources({
      dockets: [
        { id: 'd1', court_id: 'tex' },
        { id: 'd2', court_id: 'cal' }, // non-TX
        { id: 'd3', court_id: 'texapp' },
      ],
      clusters: [
        { id: 'c1', docket_id: 'd1', date_filed: '2020-01-01', case_name: 'A v. B', case_name_full: '', precedential_status: 'Published' },
        { id: 'c2', docket_id: 'd2', date_filed: '2020-02-02', case_name: 'C v. D', case_name_full: '', precedential_status: 'Published' },
        { id: 'c3', docket_id: 'd3', date_filed: '2020-03-03', case_name: 'E v. F', case_name_full: '', precedential_status: 'Published' },
      ],
      citations: [],
      opinions: [
        { id: 'o1', cluster_id: 'c1', type: '020lead', plain_text: 'tex opinion' },
        { id: 'o2', cluster_id: 'c2', type: '020lead', plain_text: 'california opinion' },
        { id: 'o3', cluster_id: 'c3', type: '020lead', plain_text: 'texapp opinion' },
      ],
    })

    const { docs } = await collect(s)
    expect(docs.map((d) => d.id).sort()).toEqual(['cl-opinion-o1', 'cl-opinion-o3'])
    expect(docs.every((d) => d.jurisdiction === 'us-tx')).toBe(true)
  })

  it('emits one document per opinion for a multi-opinion cluster', async () => {
    const s = sources({
      dockets: [{ id: 'd1', court_id: 'tex' }],
      clusters: [
        { id: 'c1', docket_id: 'd1', date_filed: '2020-01-01', case_name: 'A v. B', case_name_full: '', precedential_status: 'Published' },
      ],
      citations: [],
      opinions: [
        { id: 'lead', cluster_id: 'c1', type: '020lead', plain_text: 'lead' },
        { id: 'diss', cluster_id: 'c1', type: '040dissent', plain_text: 'dissent' },
      ],
    })

    const { docs, counts } = await collect(s)
    expect(docs.map((d) => d.id).sort()).toEqual(['cl-opinion-diss', 'cl-opinion-lead'])
    expect(counts.tex).toEqual({ clusters: 1, opinions: 2 })
  })

  it('joins citations to opinions by cluster_id', async () => {
    const s = sources({
      dockets: [{ id: 'd1', court_id: 'tex' }],
      clusters: [
        { id: 'c1', docket_id: 'd1', date_filed: '2020-01-01', case_name: 'A v. B', case_name_full: '', precedential_status: 'Published' },
      ],
      citations: [
        { id: 'cite1', volume: '607', reporter: 'S.W.3d', page: '790', type: '2', cluster_id: 'c1' },
        { id: 'cite2', volume: '100', reporter: 'Tex.', page: '5', type: '1', cluster_id: 'c1' },
        { id: 'cite3', volume: '1', reporter: 'Cal.', page: '1', type: '1', cluster_id: 'cOther' },
      ],
      opinions: [{ id: 'o1', cluster_id: 'c1', type: '020lead', plain_text: 'body' }],
    })

    const { docs } = await collect(s)
    expect(docs[0].citations.map((c) => c.text)).toEqual(['607 S.W.3d 790', '100 Tex. 5'])
  })

  it('computes per-court counts across all three Texas courts', async () => {
    const s = sources({
      dockets: [
        { id: 'd1', court_id: 'tex' },
        { id: 'd2', court_id: 'texapp' },
        { id: 'd3', court_id: 'texcrimapp' },
      ],
      clusters: [
        { id: 'c1', docket_id: 'd1', date_filed: '2020-01-01', case_name: 'A', case_name_full: '', precedential_status: 'Published' },
        { id: 'c2', docket_id: 'd2', date_filed: '2020-01-02', case_name: 'B', case_name_full: '', precedential_status: 'Published' },
        { id: 'c3', docket_id: 'd3', date_filed: '2020-01-03', case_name: 'C', case_name_full: '', precedential_status: 'Published' },
      ],
      citations: [],
      opinions: [
        { id: 'o1', cluster_id: 'c1', type: '020lead', plain_text: 'a' },
        { id: 'o2', cluster_id: 'c2', type: '020lead', plain_text: 'b' },
        { id: 'o3', cluster_id: 'c3', type: '020lead', plain_text: 'c' },
      ],
    })

    const { counts } = await collect(s)
    expect(counts.tex).toEqual({ clusters: 1, opinions: 1 })
    expect(counts.texapp).toEqual({ clusters: 1, opinions: 1 })
    expect(counts.texcrimapp).toEqual({ clusters: 1, opinions: 1 })
  })
})
