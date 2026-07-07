// Deterministic statute enumeration detector. TLC statute bodies label
// subsections inline with parenthesized markers at three nested levels:
//   level 1: (a) (b) (c) ...   [alpha-lower]
//   level 2: (1) (2) (3) ...   [num]
//   level 3: (A) (B) (C) ...   [alpha-upper]
// This finds the top-level marker sequence in a body of text and returns the
// gapless segments between markers, so the chunker can split at real subsection
// boundaries and recurse into a level when a subsection is oversized.
//
// The sequence is validated STRICTLY: markers must appear in canonical order
// (a, b, c, ...), each preceded and followed by whitespace (or string edge).
// That guards against stray in-prose references such as Penal Code 2.05(a)'s
// "...as provided by Subsection (b), when..." — the "(b)," has no trailing space
// and is glued to a comma, so it is never mistaken for the top-level (b) marker.

export type EnumKind = 'alpha-lower' | 'num' | 'alpha-upper'

export interface EnumSegment {
  /** The marker that opens the segment, e.g. '(a)'; undefined for a leading
   *  intro segment (text before the first marker). */
  label?: string
  start: number
  end: number
}

export interface Enumeration {
  kind: EnumKind
  segments: EnumSegment[]
}

const KIND_ORDER: EnumKind[] = ['alpha-lower', 'num', 'alpha-upper']
const MAX_MARKERS = 100

function symbolAt(kind: EnumKind, idx: number): string {
  if (kind === 'num') return String(idx + 1)
  const base = kind === 'alpha-lower' ? 97 : 65
  return String.fromCharCode(base + idx)
}

function isWhitespace(ch: string): boolean {
  return /\s/.test(ch)
}

// First index >= from where `marker` appears bounded by whitespace/string edge.
function findBoundedMarker(text: string, marker: string, from: number): number {
  let p = text.indexOf(marker, from)
  while (p >= 0) {
    const before = p === 0 || isWhitespace(text[p - 1])
    const afterIdx = p + marker.length
    const after = afterIdx >= text.length || isWhitespace(text[afterIdx])
    if (before && after) return p
    p = text.indexOf(marker, p + 1)
  }
  return -1
}

interface Marker {
  label: string
  start: number
}

function scan(text: string, kind: EnumKind): Marker[] {
  const markers: Marker[] = []
  let searchFrom = 0
  for (let idx = 0; idx < MAX_MARKERS; idx++) {
    const label = `(${symbolAt(kind, idx)})`
    const pos = findBoundedMarker(text, label, searchFrom)
    if (pos < 0) break
    markers.push({ label, start: pos })
    searchFrom = pos + label.length
  }
  return markers
}

function buildSegments(text: string, markers: Marker[]): EnumSegment[] {
  const segments: EnumSegment[] = []
  if (markers[0].start > 0) {
    segments.push({ start: 0, end: markers[0].start })
  }
  for (let i = 0; i < markers.length; i++) {
    const end = i + 1 < markers.length ? markers[i + 1].start : text.length
    segments.push({ label: markers[i].label, start: markers[i].start, end })
  }
  return segments
}

// Detects the top-level enumeration in `text`, or null when there is no valid
// sequence of at least two markers (a lone "(a)" is treated as unstructured).
export function detectEnumeration(text: string): Enumeration | null {
  for (const kind of KIND_ORDER) {
    const markers = scan(text, kind)
    if (markers.length >= 2) {
      return { kind, segments: buildSegments(text, markers) }
    }
  }
  return null
}
