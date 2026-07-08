// Statute sample diff (TASK-011, AI #2). Re-requests a small set of sample
// sections from the official TLC source and diffs them against the local
// snapshot's version. A parsing regression that silently drops or mangles a
// section — the "일부 조문이 빠진" corruption in the acceptance criteria — surfaces
// here as a missing-local or text-mismatch failure.
//
// Both sides are injected seams: `localLookup` reads the local snapshot,
// `refetch` hits the network. Unit tests fake both, so the check is fully
// offline; the live network path is opt-in only (see liveRefetch.ts).

import type { SampleDiffResult, SampleSectionDiff } from './report'

export interface StatuteSample {
  code: string
  sectionNumber: string
}

// The comparable core of a statute section — catchline + body text. Both the
// local snapshot and the re-fetched official copy project down to this shape.
export interface SectionContent {
  catchline: string
  text: string
}

export type LocalSection = SectionContent
export type RemoteSection = SectionContent

// Returns the local snapshot's copy of a sampled section, or null when the
// snapshot has no such section (a corrupted/truncated mirror).
export type LocalSampleLookup = (sample: StatuteSample) => LocalSection | null

// Re-fetches a section from the official source. May reject (network/parse
// failure), which is itself a reconciliation failure for that sample.
export type RefetchSample = (sample: StatuteSample) => Promise<RemoteSection>

// Whitespace-normalize before comparing so cosmetic formatting differences
// between the stored snapshot and the freshly-fetched HTML are not flagged as
// content divergence. Matches parse.ts's own normalization.
function normalize(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

function sameContent(a: SectionContent, b: SectionContent): boolean {
  return normalize(a.catchline) === normalize(b.catchline) && normalize(a.text) === normalize(b.text)
}

export async function diffStatuteSamples(
  samples: StatuteSample[],
  localLookup: LocalSampleLookup,
  refetch: RefetchSample,
): Promise<SampleDiffResult> {
  const diffs: SampleSectionDiff[] = []
  const failures: string[] = []

  for (const sample of samples) {
    const label = `${sample.code} ${sample.sectionNumber}`

    let remote: RemoteSection
    try {
      remote = await refetch(sample)
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err)
      diffs.push({ ...sample, status: 'refetch-error', detail })
      failures.push(`statute ${label}: could not re-fetch from the official source (${detail})`)
      continue
    }

    const local = localLookup(sample)
    if (local === null) {
      diffs.push({ ...sample, status: 'missing-local', detail: 'section absent from the local snapshot' })
      failures.push(`statute ${label}: present at the official source but missing from the local snapshot`)
      continue
    }

    if (!sameContent(local, remote)) {
      diffs.push({ ...sample, status: 'text-mismatch', detail: 'local text differs from the official source' })
      failures.push(`statute ${label}: local text diverges from the official source`)
      continue
    }

    diffs.push({ ...sample, status: 'match' })
  }

  return { verdict: failures.length === 0 ? 'pass' : 'fail', diffs, failures }
}
