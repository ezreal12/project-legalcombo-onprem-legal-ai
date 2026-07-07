import { describe, expect, it } from 'vitest'
import { transformOpinion } from '../../../src/main/ingestion/caselaw/transform'
import type { ClusterMeta } from '../../../src/main/ingestion/caselaw/courtFilter'

const cluster: ClusterMeta = {
  court: 'tex',
  dateFiled: '2020-05-15',
  caseName: 'Smith v. State',
  caseNameFull: 'John Smith v. The State of Texas',
  precedentialStatus: 'Published',
}

const baseParams = {
  cluster,
  citations: [{ reporter: 'S.W.3d', volume: '607', page: '790', text: '607 S.W.3d 790' }],
  snapshotDate: '2026-06-30',
  sourceFiles: ['opinions-2026-06-30.csv.bz2', 'opinion-clusters-2026-06-30.csv.bz2'],
  retrievedAt: new Date('2026-07-07T03:15:00Z'),
}

describe('transformOpinion', () => {
  it('builds a fully-populated IngestedDocument', () => {
    const doc = transformOpinion({
      ...baseParams,
      opinionRow: {
        id: '12345',
        cluster_id: '42',
        type: '020lead',
        plain_text: 'The opinion of the court.',
        extracted_by_ocr: 'f',
      },
    })

    expect(doc.id).toBe('cl-opinion-12345')
    expect(doc.corpusType).toBe('caselaw')
    expect(doc.court).toBe('tex')
    expect(doc.jurisdiction).toBe('us-tx')
    expect(doc.date).toBe('2020-05-15')
    expect(doc.title).toBe('Smith v. State')
    expect(doc.fullText).toBe('The opinion of the court.')
    expect(doc.citations).toEqual([
      { reporter: 'S.W.3d', volume: '607', page: '790', text: '607 S.W.3d 790' },
    ])
    expect(doc.precedentialStatus).toBe('Published')
    expect(doc.opinionType).toBe('020lead')
    expect(doc.versionTag).toBe('cl-2026-06-30')
  })

  it('populates provenance with source, license, and audit metadata', () => {
    const doc = transformOpinion({
      ...baseParams,
      opinionRow: { id: '1', cluster_id: '42', type: '020lead', html: '<p>Body</p>', extracted_by_ocr: 't' },
    })

    expect(doc.provenance.source).toBe('courtlistener-bulk')
    expect(doc.provenance.license).toBe('Public Domain Mark 1.0')
    expect(doc.provenance.retrievedAt).toBe('2026-07-07T03:15:00.000Z')
    expect(doc.provenance.snapshotDate).toBe('2026-06-30')
    expect(doc.provenance.sourceFiles).toEqual(baseParams.sourceFiles)
    expect(doc.provenance.textSourceField).toBe('html')
    expect(doc.provenance.extractedByOcr).toBe(true)
    expect(doc.provenance.annotationStatus).toBe('unannotated')
    expect(doc.provenance.updateCadence).toBe('quarterly')
  })

  it('records extractedByOcr as false (not undefined) for a CSV row with extracted_by_ocr=f', () => {
    const doc = transformOpinion({
      ...baseParams,
      opinionRow: { id: '4', cluster_id: '42', type: '020lead', plain_text: 'x', extracted_by_ocr: 'f' },
    })
    expect(doc.provenance.extractedByOcr).toBe(false)
  })

  it('falls back to case_name_full when case_name is empty', () => {
    const doc = transformOpinion({
      ...baseParams,
      cluster: { ...cluster, caseName: '' },
      opinionRow: { id: '2', cluster_id: '42', type: '020lead', plain_text: 'x' },
    })
    expect(doc.title).toBe('John Smith v. The State of Texas')
  })

  it('sets date to null when date_filed is empty', () => {
    const doc = transformOpinion({
      ...baseParams,
      cluster: { ...cluster, dateFiled: '' },
      opinionRow: { id: '3', cluster_id: '42', type: '020lead', plain_text: 'x' },
    })
    expect(doc.date).toBeNull()
  })
})
