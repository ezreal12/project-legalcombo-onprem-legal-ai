import { describe, expect, it } from 'vitest'
import type { Chunk } from '../../../../src/shared/rag/chunk'
import {
  FTS_COLUMN,
  VECTOR_COLUMN,
  buildLanceSchema,
  metadataFromRecord,
  toIndexRecord,
} from '../../../../src/main/rag/index/lanceSchema'

function statuteChunk(): Chunk {
  return {
    id: 'stat-1#c0',
    documentId: 'stat-1',
    parentId: 'stat-1#p0',
    level: 'child',
    corpusType: 'statute',
    text: 'A person commits an offense only if he voluntarily engages in conduct.',
    span: { start: 12, end: 81 },
    contextSummary: 'Tex. Penal Code Sec. 2.01 — Requirement of Voluntary Act',
    contextualText:
      'Tex. Penal Code Sec. 2.01 — Requirement of Voluntary Act\n\nA person commits an offense only if he voluntarily engages in conduct.',
    metadata: {
      corpusType: 'statute',
      jurisdiction: 'us-tx',
      documentId: 'stat-1',
      documentTitle: 'Requirement of Voluntary Act',
      versionTag: 'tlc-2025-07-01',
      effectiveDate: '1974-01-01',
      citations: [],
      anchorLabel: 'Tex. Penal Code Sec. 2.01',
      sourceUrl: 'https://statutes.capitol.texas.gov/PE/2.01',
      sectionNumber: '2.01',
      structure: { code: 'PE', codeName: 'Penal Code', chapter: '2', title: '1' },
      repealed: false,
    },
  }
}

function caselawChunk(): Chunk {
  return {
    id: 'case-9#c3',
    documentId: 'case-9',
    parentId: null,
    level: 'parent',
    corpusType: 'caselaw',
    text: 'The judgment of the court of appeals is affirmed.',
    span: { start: 0, end: 49 },
    contextSummary: 'Ex parte Smith, 607 S.W.3d 790 (Tex. Crim. App.)',
    contextualText:
      'Ex parte Smith, 607 S.W.3d 790 (Tex. Crim. App.)\n\nThe judgment of the court of appeals is affirmed.',
    metadata: {
      corpusType: 'caselaw',
      jurisdiction: 'us-tx',
      documentId: 'case-9',
      documentTitle: 'Ex parte Smith',
      versionTag: 'cl-2025-06-30',
      effectiveDate: null,
      citations: ['607 S.W.3d 790', '2020 WL 12345'],
      anchorLabel: 'Ex parte Smith',
      court: 'texcrimapp',
      opinionType: 'lead',
      precedentialStatus: 'Published',
    },
  }
}

describe('toIndexRecord / metadataFromRecord', () => {
  it('carries the vector verbatim and exposes id/parentId/level/corpusType/text/contextualText', () => {
    const chunk = statuteChunk()
    const vector = [0.1, 0.2, 0.3, 0.4]
    const record = toIndexRecord(chunk, vector)

    expect(record.id).toBe(chunk.id)
    expect(record.parentId).toBe(chunk.parentId)
    expect(record.level).toBe(chunk.level)
    expect(record.corpusType).toBe(chunk.corpusType)
    expect(record.text).toBe(chunk.text)
    expect(record.contextualText).toBe(chunk.contextualText)
    expect(record[VECTOR_COLUMN]).toEqual(vector)
  })

  it('records the source span as flat start/end columns (offset anchor for citation-click)', () => {
    const record = toIndexRecord(statuteChunk(), [0, 0, 0, 0])
    expect(record.spanStart).toBe(12)
    expect(record.spanEnd).toBe(81)
  })

  it('null parentId for a parent chunk survives as null', () => {
    const record = toIndexRecord(caselawChunk(), [0, 0, 0, 0])
    expect(record.parentId).toBeNull()
  })

  it('round-trips full statute metadata (incl. structure + repealed) through the flat record', () => {
    const chunk = statuteChunk()
    const record = toIndexRecord(chunk, [0, 0, 0, 0])
    expect(metadataFromRecord(record)).toEqual(chunk.metadata)
  })

  it('round-trips full caselaw metadata (incl. joined multi-citation) through the flat record', () => {
    const chunk = caselawChunk()
    const record = toIndexRecord(chunk, [0, 0, 0, 0])
    expect(metadataFromRecord(record)).toEqual(chunk.metadata)
  })

  it('FTS is indexed on contextualText (summary + body → maximizes BM25 citation-token recall)', () => {
    expect(FTS_COLUMN).toBe('contextualText')
  })
})

describe('buildLanceSchema', () => {
  it('declares a fixed-size vector column of the embedding dimension', () => {
    const schema = buildLanceSchema(1024)
    const vectorField = schema.fields.find((f) => f.name === VECTOR_COLUMN)
    expect(vectorField).toBeDefined()
    // FixedSizeList carries its list size on the type.
    expect((vectorField?.type as { listSize: number }).listSize).toBe(1024)
  })

  it('includes the id, text, and FTS columns', () => {
    const names = buildLanceSchema(1024).fields.map((f) => f.name)
    expect(names).toContain('id')
    expect(names).toContain('text')
    expect(names).toContain(FTS_COLUMN)
    expect(names).toContain('spanStart')
    expect(names).toContain('spanEnd')
  })
})
