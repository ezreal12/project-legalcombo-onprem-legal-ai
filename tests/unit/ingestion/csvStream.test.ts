import { createReadStream } from 'node:fs'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { describe, expect, it } from 'vitest'
import { parseCsvStream, readCsvBz2 } from '../../../src/main/ingestion/caselaw/csvStream'

const FIX = join(__dirname, '../../fixtures/courtlistener')

async function drain<T>(it: AsyncIterable<T>): Promise<T[]> {
  const out: T[] = []
  for await (const row of it) out.push(row)
  return out
}

describe('parseCsvStream', () => {
  it('parses quoted fields with embedded newlines, commas, and escaped quotes', async () => {
    const rows = await drain(parseCsvStream(createReadStream(join(FIX, 'opinions.csv'))))
    const o1 = rows.find((r) => r.id === 'o1')
    expect(o1?.plain_text).toBe('Line one, with a comma\nand a second line saying "quoted" here')
    expect(o1?.cluster_id).toBe('c1')
    expect(o1?.extracted_by_ocr).toBe('f')
  })

  it('keys rows by column name, independent of column order', async () => {
    // Header deliberately reordered vs. the canonical schema.
    const csv = 'court_id,id,case_name\ntex,d1,Smith v. State\n'
    const rows = await drain(parseCsvStream(Readable.from([csv])))
    expect(rows[0]).toEqual({ court_id: 'tex', id: 'd1', case_name: 'Smith v. State' })
  })

  it('yields rows incrementally as an async iterator', async () => {
    const csv = 'id,x\na,1\nb,2\n'
    const iterator = parseCsvStream(Readable.from([csv]))[Symbol.asyncIterator]()
    const first = await iterator.next()
    expect(first.done).toBe(false)
    expect(first.value).toEqual({ id: 'a', x: '1' })
  })
})

describe('readCsvBz2', () => {
  it('decompresses and parses a real .csv.bz2 file end-to-end', async () => {
    const rows = await drain(readCsvBz2(join(FIX, 'sample.csv.bz2')))
    expect(rows).toEqual([
      { id: 's1', reporter: 'S.W.3d', page: '100' },
      { id: 's2', reporter: 'Tex.', page: '42' },
    ])
  })

  it('surfaces a missing .bz2 file as a catchable rejection, not an unhandled error', async () => {
    // unbzip2-stream's own internal pipe re-labels the upstream ENOENT as a
    // generic 'Premature close' once the source is destroyed with an error;
    // the contract under test is that it *rejects* at all, rather than
    // crashing the process with an unhandled 'error' event.
    await expect(drain(readCsvBz2(join(FIX, 'does-not-exist.csv.bz2')))).rejects.toThrow()
  })
})

describe('parseCsvStream error propagation', () => {
  it('surfaces a missing source file as a catchable rejection, not an unhandled error', async () => {
    await expect(
      drain(parseCsvStream(createReadStream(join(FIX, 'does-not-exist.csv')))),
    ).rejects.toThrow(/ENOENT/)
  })
})
