# Caselaw Ingestion (CourtListener bulk → common document format)

Downloads, filters, and parses CourtListener bulk data into the Texas caselaw
corpus (TASK-007). Producer of the `IngestedDocument` contract consumed by
TASK-009. Runs at onboarding (DR-008), quarterly, and headless by an operator.

## What this does

CourtListener publishes quarterly `*.csv.bz2` bulk snapshots. Opinions carry **no
court column**, so Texas selection is a 4-stage streaming join:

```
Opinion.cluster_id → OpinionCluster.docket_id → Docket.court_id ∈ {tex, texapp, texcrimapp}
Citation.cluster_id → OpinionCluster
```

Pipeline (all streaming, bounded memory — the multi-GB Opinions file flows
through row-by-row and is released after each written line):

1. **Courts** (tiny) — validation/enrichment only; court codes are configured constants.
2. **Dockets** (~5 GB) — retain TX `docketId → court`.
3. **Opinion Clusters** — keep clusters whose docket is TX; record cluster-level counts.
4. **Citations** — attach reporter citations per cluster.
5. **Opinions** (multi-GB) — best-text extraction, transform, write one NDJSON line; record opinion-level counts.

Output: `{outDir}/caselaw/{ingestRunId}/documents.jsonl` + `manifest.json`, plus a
`{outDir}/caselaw/current.json` pointer (flipped after a successful write; TASK-011
only advances it after integrity passes).

Opinion text mirrors CourtListener's `OpinionDocument.prepare_text`: first non-empty
of `html_columbia → html_lawbox → xml_harvard → html_anon_2020 → html → plain_text`,
then strip tags + decode HTML entities + strip null bytes. The chosen field is
recorded in `provenance.textSourceField` for audit.

## Module map

| File | Responsibility |
|---|---|
| `../../shared/ingestion/document.ts` | `IngestedDocument` (TASK-009 contract) — a `corpusType`-discriminated union; caselaw here + statute in `statutes/` both emit it |
| `caselaw/bulkFiles.ts` | S3 URL + filename builder, quarterly snapshot-date resolver |
| `caselaw/download.ts` | Resumable HTTP(S) downloader (Range resume + retry + sha256) |
| `caselaw/decompress.ts` | bz2 decompressor seam (pure-JS default; optional system `bzip2` fast-path) |
| `caselaw/csvStream.ts` | Streaming, header-keyed CSV reader (handles `.csv` and `.csv.bz2`) |
| `caselaw/courtFilter.ts` | The 4-stage streaming Texas join (the heart) |
| `caselaw/opinionText.ts` | Best-text selection + cleaning (mirrors CL) |
| `caselaw/citations.ts` | Reporter-citation formatting |
| `caselaw/transform.ts` | (opinion + cluster meta + citations) → `IngestedDocument` |
| `caselaw/courtlistener.ts` | Orchestrator → NDJSON + manifest |
| `caselaw/sample.ts` | Seeded random sample previews (eyeball check) |
| `common/provenance.ts`, `common/versioning.ts` | Provenance builder, version tags, manifest shape |
| `cli/downloadCaselaw.ts`, `cli/args.ts` | Operator CLI (thin shim + pure argv parser) |

## What was verified, and at what scale

The full production pull (dockets ~5 GB compressed / multi-GB opinions) is **not**
run in CI or during implementation. Instead, the **complete pipeline logic** is
verified against schema-faithful local fixtures under `tests/fixtures/courtlistener/`:

- **Unit tests** (`tests/unit/ingestion/*.test.ts`) cover every module: filename/URL
  building, quarterly snapshot resolution, best-text selection + cleaning, citation
  formatting, transform + provenance, versioning + manifest shape, seeded sampling,
  and CLI arg parsing.
- **bz2 → CSV** is proven end-to-end against a real tiny `sample.csv.bz2`.
- **Downloader** is proven against a hermetic localhost `http.Server`: streaming to
  disk, **Range resume** from a partial file, **retry** of a simulated mid-stream
  failure, and **sha256** verification (no external network).
- **Integration test** (`courtlistener.integration.test.ts`) runs the orchestrator
  over the fixture CSVs (download stubbed via injected paths), producing real NDJSON
  + manifest to a temp dir, and asserts: only TX opinions survive, one document per
  opinion (lead + dissent → 2 docs), citations joined by `cluster_id`, both count
  granularities in the manifest, and full provenance on every line.

The reference production counts are **not** hardcoded as if a full download occurred;
the manifest reports actuals and the operator compares (below).

## Operator runbook — full-scale run

```bash
npm run ingest:caselaw -- \
  --snapshot=2026-06-30 \
  --out=./corpus \
  --courts=tex,texapp,texcrimapp \
  [--tables-dir=./downloads] \
  [--limit=N] \
  [--sample=10]
```

Runner: the `ingest:caselaw` script uses `tsx`. A zero-dep alternative is
`node --experimental-strip-types` (requires `.ts` import extensions). The CLI is a
thin argv shim — all logic is in the library — so runner choice is low-risk.

Flags:
- `--snapshot` — upstream quarterly date (`YYYY-MM-DD`); defaults to the last completed quarter end.
- `--tables-dir` — use pre-downloaded / pre-decompressed `{table}-{snapshot}.csv[.bz2]`
  files instead of downloading. **Recommended for the 5 GB dockets file:** pure-JS
  bz2 is CPU-slow, so decompress with fast system `lbzip2 -dc` outside the tool, e.g.
  `lbzip2 -dc dockets-2026-06-30.csv.bz2 > dockets-2026-06-30.csv`.
- `--limit=N` — bounded smoke slice (stop after N documents).
- `--sample=10` — print 10 random document previews for the manual eyeball check.

### Count acceptance check

Compare `manifest.perCourtCounts` (opinion-level and cluster-level) against the
DR-006 reference numbers within a tolerance band (DR-006 measured 99–116% coverage;
recommend an explicit band, e.g. **90–130%** — flagged, not hardcoded):

| Court | Reference (opinions) |
|---|---|
| `tex` (Supreme Court of Texas) | 32,562+ |
| `texcrimapp` (Court of Criminal Appeals) | 73,259+ |
| `texapp` (Courts of Appeals) | 494,400+ |

Counts can be validated from **Courts + Dockets + Clusters alone** — the giant
opinions text file is not needed for the count check. An optional one-time,
dev-only cross-check is CourtListener's REST `search?type=o&court=tex` result count;
this is a manual sanity check only, **never** a runtime/product dependency (preserves
the bulk-only license posture of DR-006).

### Eyeball check

`--sample=10` prints case name, court, date, and a text preview for 10 random
documents (seeded/deterministic). Confirm the previews are real opinion prose.

## Notes / trade-offs

- The Dockets 5 GB pass is unavoidable (Opinions have no court column); the
  `decompress.ts` system-`bzip2` fast-path and `--tables-dir` (pre-decompressed
  input) are the mitigations.
- Best-text order and the Courts filename are grounded as of 2026-07-07 but pinned
  to upstream CourtListener; header-driven parsing + configured court-code constants
  + recorded `textSourceField` keep the pipeline tolerant to upstream drift (which
  TASK-011 is designed to catch).
- Cluster-vs-opinion count ambiguity in the reference numbers is handled by recording
  **both** granularities in the manifest. The manifest's `perCourtCounts` is the input
  to the TASK-011 reconciliation count check (`src/main/rag/reconcile/`), which compares
  each court's **opinion** count against the previous good snapshot and halts the index
  swap on a sharp drop/spike.
- The three runtime libs (`csv-parse`, `unbzip2-stream`, `html-entities`) are in
  `dependencies` (not `devDependencies`) so electron-builder ships them (they are
  externalized from the main bundle). All are pure-JS, offline, no native builds.
