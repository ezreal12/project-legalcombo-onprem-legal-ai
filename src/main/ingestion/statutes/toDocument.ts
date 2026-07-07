import type { StatuteSection } from '../../../shared/corpus/documentFormat'
import type { ParsedSection } from './parse'

const SOURCE_NAME = 'Texas Legislative Council (TLC)'
const DEFAULT_LICENSE =
  'Public statute text from statutes.capitol.texas.gov; TLC redistribution confirmation pending pre-launch (DR-006)'

export interface ProvenanceContext {
  // Absolute tcss zip URL the chapter was downloaded from (see buildZipUrl).
  downloadUrl: string
  // ISO-8601 retrieval timestamp; injected so documents are deterministic in tests.
  retrievedAt: string
  sourceName?: string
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

// Wraps a parsed section in the common document format, attaching the source and
// retrieval-time provenance metadata required for traceable citations.
export function toStatuteDocument(parsed: ParsedSection, ctx: ProvenanceContext): StatuteSection {
  const code = parsed.structure.code
  return {
    docType: 'statute',
    id: `TX-${code}-${parsed.sectionNumber}`,
    jurisdiction: 'TX',
    sectionNumber: parsed.sectionNumber,
    catchline: parsed.catchline,
    text: parsed.text,
    structure: parsed.structure,
    effectiveDate: parsed.effectiveDate,
    history: parsed.history,
    repealed: parsed.repealed,
    provenance: {
      sourceName: ctx.sourceName ?? SOURCE_NAME,
      sourceUrl: canonicalSourceUrl(code, parsed.sectionNumber),
      downloadUrl: ctx.downloadUrl,
      retrievedAt: ctx.retrievedAt,
      license: ctx.license ?? DEFAULT_LICENSE,
    },
  }
}
