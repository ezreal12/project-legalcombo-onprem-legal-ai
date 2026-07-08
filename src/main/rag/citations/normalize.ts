// Normalization primitives for citation matching. Each turns a surface form
// (either from an answer's prose or from chunk metadata) into a canonical key
// so that trivial formatting differences — spacing, casing, the "v." vs "vs"
// abbreviation, a subsection suffix — never cause a real citation to be
// treated as fabricated (nor a fabricated one to slip through).
//
// PURE STRING FUNCTIONS. No LLM, no I/O, no imports from shared/llm.

/**
 * Reporter citations (e.g. '607 S.W.3d 790') vary only in whitespace and case
 * across sources. Collapsing all whitespace and lowercasing makes
 * '100 S.W. 2d 20' and '100 S.W.2d 20' the same key while keeping the volume,
 * reporter series, and page distinct.
 */
export function normalizeReporter(citation: string): string {
  return citation.replace(/\s+/g, '').toLowerCase()
}

/**
 * Case names vary in the "v." abbreviation ('v', 'vs', 'vs.'), spacing, case,
 * and trailing prose punctuation. Canonicalize the connector to ' v. ' and
 * strip trailing separators.
 */
export function normalizeCaseName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/\s+vs?\.?\s+/g, ' v. ')
    .replace(/[.,;:\s]+$/g, '')
}

/**
 * A statute key combines the code name with the section number. The Texas
 * jurisdiction prefix ('Texas' / 'Tex.') is dropped and a subsection suffix
 * ('(a)') is trimmed so a citation to a subsection verifies against its
 * section — the granularity the corpus indexes.
 */
export function normalizeStatuteKey(codeName: string, section: string): string {
  const code = codeName
    .trim()
    .toLowerCase()
    .replace(/^tex(?:as|\.)?\s+/, '')
    .replace(/\s+/g, ' ')
  const sectionNumber = section.trim().replace(/\(.*$/, '')
  return `${code}#${sectionNumber}`
}
