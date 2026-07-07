// Public entry point for the TLC statute ingestion pipeline (TASK-008).
export { runIngestion } from './pipeline'
export type { CoverageReport, IngestionResult, IngestionOptions } from './pipeline'
export { fetchManifest, downloadCodeZip } from './download'
export type { HttpFetch, HttpResponse } from './download'
export { parseManifest, buildZipUrl, validateManifest } from './manifest'
export type { CodeEntry } from './manifest'
export { parseChapterHtml } from './parse'
export type { ParsedSection, ChapterContext } from './parse'
export { toStatuteDocument } from './toDocument'
export type { ProvenanceContext } from './toDocument'
export { buildStatuteProvenance, statuteVersionTag } from './provenance'
export { parseEffectiveDate } from './effectiveDate'
export { EXPECTED_TLC_CODES } from './codes'
export type { TlcCode } from './codes'
export type {
  IngestedStatuteDocument,
  StatuteStructure,
  StatuteProvenance,
} from '../../../shared/ingestion/document'
