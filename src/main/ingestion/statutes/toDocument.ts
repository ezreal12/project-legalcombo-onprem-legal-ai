import type { IngestedStatuteDocument } from '../../../shared/ingestion/document'
import { buildStatuteProvenance, statuteVersionTag } from './provenance'
import type { ParsedSection } from './parse'

const JURISDICTION = 'us-tx'

export interface ProvenanceContext {
  // Absolute tcss zip URL the chapter was downloaded from (see buildZipUrl).
  downloadUrl: string
  // ISO-8601 retrieval timestamp; injected so documents are deterministic in tests.
  retrievedAt: string
  source?: string
  license?: string
}

// The public statutes.capitol.texas.gov chapter file is named by the chapter,
// which is the section number's integer/prefix part (e.g. '2.01' -> chapter '2').
function chapterOf(sectionNumber: string): string {
  return sectionNumber.split('.')[0]
}

function canonicalSourceUrl(code: string, sectionNumber: string): string {
  const chapter = chapterOf(sectionNumber)
  return `https://statutes.capitol.texas.gov/Docs/${code}/htm/${code}.${chapter}.htm#${sectionNumber}`
}

// Converts a parsed section into the shared IngestedDocument contract as the
// statute-corpus variant, attaching source/retrieval provenance so citations
// stay traceable to an authoritative source.
export function toStatuteDocument(
  parsed: ParsedSection,
  ctx: ProvenanceContext,
): IngestedStatuteDocument {
  const code = parsed.structure.code
  return {
    id: `statute-${code}-${parsed.sectionNumber}`,
    corpusType: 'statute',
    jurisdiction: JURISDICTION,
    date: parsed.effectiveDate,
    title: parsed.catchline,
    fullText: parsed.text,
    citations: [],
    versionTag: statuteVersionTag(ctx.retrievedAt),
    sectionNumber: parsed.sectionNumber,
    catchline: parsed.catchline,
    structure: parsed.structure,
    repealed: parsed.repealed,
    history: parsed.history,
    provenance: buildStatuteProvenance({
      sourceUrl: canonicalSourceUrl(code, parsed.sectionNumber),
      downloadUrl: ctx.downloadUrl,
      retrievedAt: ctx.retrievedAt,
      source: ctx.source,
      license: ctx.license,
    }),
  }
}
