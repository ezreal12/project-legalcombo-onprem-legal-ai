// Production wiring for the statute sample diff's remote side (TASK-011). Given
// the real HttpFetch and the fetched TLC manifest, returns a RefetchSample that
// downloads + parses a code's chapter zip once (memoized per code) and looks up
// the requested section. Unit tests fake `refetch` directly and never load this
// module, keeping them offline; only the CLI and the opt-in integration test
// touch the network here.

import { downloadCodeZip, type HttpFetch } from '../../ingestion/statutes/download'
import type { CodeEntry } from '../../ingestion/statutes/manifest'
import { parseChapterHtml } from '../../ingestion/statutes/parse'
import type { RefetchSample, RemoteSection } from './statuteSampleDiff'

export function createLiveRefetch(http: HttpFetch, entries: CodeEntry[]): RefetchSample {
  const entryByCode = new Map(entries.map((e) => [e.code, e]))
  // Memoize the parsed section map per code so multiple samples for the same
  // code reuse a single download + parse rather than re-fetching the zip.
  const sectionsByCode = new Map<string, Promise<Map<string, RemoteSection>>>()

  async function loadCode(code: string): Promise<Map<string, RemoteSection>> {
    const entry = entryByCode.get(code)
    if (!entry) throw new Error(`No TLC manifest entry for code '${code}'`)
    const chapters = await downloadCodeZip(entry, http)
    const sections = new Map<string, RemoteSection>()
    for (const html of Object.values(chapters)) {
      for (const section of parseChapterHtml(html, { code })) {
        sections.set(section.sectionNumber, { catchline: section.catchline, text: section.text })
      }
    }
    return sections
  }

  return async (sample) => {
    let pending = sectionsByCode.get(sample.code)
    if (!pending) {
      pending = loadCode(sample.code)
      sectionsByCode.set(sample.code, pending)
    }
    const sections = await pending
    const section = sections.get(sample.sectionNumber)
    if (!section) {
      throw new Error(`section ${sample.code} ${sample.sectionNumber} not found at the official source`)
    }
    return section
  }
}
