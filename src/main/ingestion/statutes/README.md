# Statute Ingestion (Texas Legislative Council → common document format)

Downloads and parses all 31 Texas statute codes from the official TLC source
(`statutes.capitol.texas.gov` manifest + `tcss.legis.texas.gov` chapter zips)
into the shared `IngestedDocument` contract as the `corpusType: 'statute'`
variant (TASK-008). Same shared contract as caselaw ingestion — see
`../README.md`.

## What this does

1. **Manifest** — fetch `StatuteCodeDownloads.json`, reconcile it against the
   authoritative 31-code set (`codes.ts`); any drift halts the run.
2. **Download** — fetch each code's chapter-HTML zip with bounded concurrency
   (a small worker pool overlaps network latency), guarded by decompression-bomb
   size caps before inflation.
3. **Parse** — recover the `<p>` stream from each chapter's `<pre>`, track the
   running Title/Subtitle/Chapter/Subchapter structure, and extract each section
   (number, catchline, body, amendment history, effective date). TLC uses
   `<a name>` anchors for **both** sections and structural bookmarks (subchapter
   letters, article markers); a bookmark is one immediately followed by a
   structural header and is dropped, not emitted as a section.
4. **Convert** — wrap each section as an `IngestedStatuteDocument` with
   unannotated TLC provenance (the "무주석 원문만 사용" / A4 §5 guard) and a
   per-section canonical source URL.

Each code is downloaded and parsed in isolation: a failure in one code is
recorded (`coverage[i].error`, zero documents) but never aborts the other 30.

## Scope note — main-thread execution

`runIngestion` unzips and parses each code's chapter HTML synchronously on the
Electron main thread (yielding cooperatively to the event loop between codes).
This is acceptable because statute ingestion is a background/setup-time bulk
job intended to run before or apart from interactive UI, not concurrently with
live user querying. If ingestion ever needs to run alongside an interactive
UI, moving unzip/parse to a `utilityProcess` (per TASK-012's LLM-engine
pattern) is a tracked follow-up.

## Module map

| File | Responsibility |
|---|---|
| `../../../shared/ingestion/document.ts` | Shared `IngestedDocument` contract (statute variant lives here) |
| `codes.ts` | The authoritative 31 TLC code abbreviations |
| `manifest.ts` | Manifest parse + zip-URL builder + 31-code reconciliation |
| `download.ts` | Manifest fetch + per-code zip download/unzip with size caps |
| `parse.ts` | Chapter HTML → sections (structure tracking, bookmark discrimination) |
| `effectiveDate.ts` | Most-recent effective date from the amendment-history run |
| `toDocument.ts` | `ParsedSection` → `IngestedStatuteDocument` |
| `provenance.ts` | TLC provenance builder + version tag (mirrors `common/provenance`) |
| `pipeline.ts` | Orchestrator: `runIngestion` → `{ documents, coverage }` |

## Scope note — persistence

`runIngestion` returns documents in memory. On-disk versioned persistence
(NDJSON + manifest + `current.json`, atomic swap for TASK-011 keep-previous-on-
failure) is intentionally **not** part of TASK-008, whose scope ends at
converting to the common document format; that is the consuming task's concern.
The shared `IngestedDocument` contract and the `provenance.ts` builder follow the
caselaw conventions so a later persistence layer can treat both corpora uniformly.

## What was verified

- **Unit tests** (`tests/unit/statutes/*.test.ts`) cover manifest reconciliation,
  zip download + decompression-bomb caps, chapter parsing (incl. bookmark vs
  section discrimination and the real odd section-number formats), effective-date
  resolution, the `IngestedStatuteDocument` shape, and per-code isolation.
- **Pinned regression:** Penal Code 2.01 ("PROOF BEYOND A REASONABLE DOUBT").
- **Opt-in live coverage** (`RUN_LIVE_INGEST=1 npm run test:integration`) downloads
  and parses all 31 codes over the wire and asserts ≥1 section each, printing the
  `code → sectionCount` table as the AC1 "육안 확인" evidence.
