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
  // `.pipe()` does not forward 'error' events from source to destination, so
  // an upstream fs/decompression failure (missing file, corrupt bz2, EACCES,
  // ...) would otherwise crash the process instead of rejecting here. Destroy
  // the parser with the source's error so `for await` surfaces it as a
  // catchable rejection.
  input.on('error', (err) => parser.destroy(err))
  for await (const record of parser) {
    yield record as CsvRow
  }
}

/** Decompresses a `.csv.bz2` file and parses it row-by-row (bounded memory). */
export function readCsvBz2(path: string): AsyncGenerator<CsvRow> {
  const fileStream = createReadStream(path)
  const decompressed = fileStream.pipe(unbzip2())
  // Same '.pipe() drops errors' issue as above: forward fs errors on the raw
  // file stream into the decompressed stream so parseCsvStream's own
  // forwarding (attached to `decompressed` as its `input`) carries them
  // through to the parser and the async iterator.
  fileStream.on('error', (err) => decompressed.destroy(err))
  return parseCsvStream(decompressed)
}

/** Opens a table by path, decompressing when it is a `.bz2` file. */
export function openCsv(path: string): AsyncGenerator<CsvRow> {
  return path.endsWith('.bz2') ? readCsvBz2(path) : parseCsvStream(createReadStream(path))
}
