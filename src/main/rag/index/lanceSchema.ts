// The flat, columnar projection of a Chunk that LanceDB stores, plus the
// explicit Arrow schema and the encode/decode pair.
//
// apache-arrow is a pure-JS dependency (no native binary), so it is safe to
// import here and in the unit suite — unlike @lancedb/lancedb itself, which is
// confined to nodeLanceBinding.ts. Building the schema explicitly (rather than
// letting LanceDB infer it from records) is what lets us pin the vector column
// to a FixedSizeList of the exact embedding dimension and keep nullable
// metadata columns well-typed on an empty table.

import { Field, FixedSizeList, Float32, Int32, Schema, Utf8 } from 'apache-arrow'
import type { CorpusType } from '../../../shared/ingestion/document'
import type { StatuteStructure } from '../../../shared/ingestion/document'
import type { Chunk, ChunkLevel, ChunkMetadata } from '../../../shared/rag/chunk'

/** Column embedded (vector search) — a FixedSizeList<Float32> of the model dim. */
export const VECTOR_COLUMN = 'vector'
/**
 * Column the BM25 full-text index is built on. contextualText = summary + body,
 * so exact citation/section tokens ("Tex. Penal Code Sec. 2.01") live in the
 * FTS side even when the surrounding corpus is English prose.
 */
export const FTS_COLUMN = 'contextualText'

/** The flat row stored in LanceDB. Nested/array metadata is JSON-encoded into
 *  single Utf8 columns so the schema stays flat and round-trips exactly. */
export interface IndexRecord {
  id: string
  parentId: string | null
  level: ChunkLevel
  corpusType: CorpusType
  text: string
  contextualText: string
  vector: number[]

  // Flattened ChunkMetadata (common).
  jurisdiction: string
  documentId: string
  documentTitle: string
  versionTag: string
  effectiveDate: string | null
  /** JSON-encoded string[] (round-trips multi-citation and empty arrays exactly). */
  citations: string
  anchorLabel: string
  sourceUrl: string | null

  // Flattened ChunkMetadata (statute-only; null for caselaw).
  sectionNumber: string | null
  /** JSON-encoded StatuteStructure, or null. */
  structure: string | null
  /** 'true' | 'false' | null. Stored as text (not Bool) to dodge a LanceDB/Arrow
   *  all-null Boolean-column serialization crash when a query returns only rows
   *  without a repealed flag (e.g. all-caselaw results). */
  repealed: string | null

  // Flattened ChunkMetadata (caselaw-only; null for statute).
  court: string | null
  opinionType: string | null
  precedentialStatus: string | null

  // Offset anchor into the source document (citation-click "show original").
  spanStart: number
  spanEnd: number
}

/** Explicit Arrow schema for the corpus table at a given embedding dimension. */
export function buildLanceSchema(dim: number): Schema {
  const nullableString = (name: string) => new Field(name, new Utf8(), true)
  const requiredString = (name: string) => new Field(name, new Utf8(), false)
  return new Schema([
    requiredString('id'),
    nullableString('parentId'),
    requiredString('level'),
    requiredString('corpusType'),
    requiredString('text'),
    requiredString(FTS_COLUMN),
    new Field(VECTOR_COLUMN, new FixedSizeList(dim, new Field('item', new Float32(), true)), false),
    requiredString('jurisdiction'),
    requiredString('documentId'),
    requiredString('documentTitle'),
    requiredString('versionTag'),
    nullableString('effectiveDate'),
    requiredString('citations'),
    requiredString('anchorLabel'),
    nullableString('sourceUrl'),
    nullableString('sectionNumber'),
    nullableString('structure'),
    nullableString('repealed'),
    nullableString('court'),
    nullableString('opinionType'),
    nullableString('precedentialStatus'),
    new Field('spanStart', new Int32(), false),
    new Field('spanEnd', new Int32(), false),
  ])
}

/** Encode a chunk + its embedding vector into the flat index row. */
export function toIndexRecord(chunk: Chunk, vector: number[]): IndexRecord {
  const m = chunk.metadata
  return {
    id: chunk.id,
    parentId: chunk.parentId,
    level: chunk.level,
    corpusType: chunk.corpusType,
    text: chunk.text,
    contextualText: chunk.contextualText,
    vector,
    jurisdiction: m.jurisdiction,
    documentId: m.documentId,
    documentTitle: m.documentTitle,
    versionTag: m.versionTag,
    effectiveDate: m.effectiveDate,
    citations: JSON.stringify(m.citations),
    anchorLabel: m.anchorLabel,
    sourceUrl: m.sourceUrl ?? null,
    sectionNumber: m.sectionNumber ?? null,
    structure: m.structure ? JSON.stringify(m.structure) : null,
    repealed: m.repealed === undefined ? null : String(m.repealed),
    court: m.court ?? null,
    opinionType: m.opinionType ?? null,
    precedentialStatus: m.precedentialStatus ?? null,
    spanStart: chunk.span.start,
    spanEnd: chunk.span.end,
  }
}

/** Reconstruct ChunkMetadata from a stored row. Optional fields are only set
 *  when present, so the result deep-equals the original metadata. */
export function metadataFromRecord(record: IndexRecord): ChunkMetadata {
  const metadata: ChunkMetadata = {
    corpusType: record.corpusType,
    jurisdiction: record.jurisdiction,
    documentId: record.documentId,
    documentTitle: record.documentTitle,
    versionTag: record.versionTag,
    effectiveDate: record.effectiveDate,
    citations: JSON.parse(record.citations) as string[],
    anchorLabel: record.anchorLabel,
  }
  if (record.sourceUrl != null) metadata.sourceUrl = record.sourceUrl
  if (record.sectionNumber != null) metadata.sectionNumber = record.sectionNumber
  if (record.structure != null) metadata.structure = JSON.parse(record.structure) as StatuteStructure
  if (record.repealed != null) metadata.repealed = record.repealed === 'true'
  if (record.court != null) metadata.court = record.court
  if (record.opinionType != null) metadata.opinionType = record.opinionType
  if (record.precedentialStatus != null) metadata.precedentialStatus = record.precedentialStatus
  return metadata
}
