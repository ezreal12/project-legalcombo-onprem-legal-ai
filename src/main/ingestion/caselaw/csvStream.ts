// Streaming CSV reader over a (optionally bzip2-compressed) byte stream.
// Uses csv-parse for RFC-4180-correct handling of quoted fields with embedded
// newlines/commas/escaped quotes — mandatory since plain_text/html columns
// contain all of these. Rows are keyed by header name (position-independent),
// so upstream column reordering does not break the pipeline.

import { createReadStream } from 'node:fs'
import type { Readable } from 'node:stream'
import { parse } from 'csv-parse'
import unbzip2 from 'unbzip2-stream'

export type CsvRow = Record<string, string>

/** Parses a CSV byte stream into header-keyed row objects, yielded lazily. */
export async function* parseCsvStream(input: Readable): AsyncGenerator<CsvRow> {
  const parser = input.pipe(
    parse({
      columns: true,
      bom: true,
      relaxColumnCount: true,
      skipEmptyLines: true,
    }),
  )
  for await (const record of parser) {
    yield record as CsvRow
  }
}

/** Decompresses a `.csv.bz2` file and parses it row-by-row (bounded memory). */
export function readCsvBz2(path: string): AsyncGenerator<CsvRow> {
  const decompressed = createReadStream(path).pipe(unbzip2())
  return parseCsvStream(decompressed)
}

/** Opens a table by path, decompressing when it is a `.bz2` file. */
export function openCsv(path: string): AsyncGenerator<CsvRow> {
  return path.endsWith('.bz2') ? readCsvBz2(path) : parseCsvStream(createReadStream(path))
}
