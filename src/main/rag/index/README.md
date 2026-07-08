# Corpus Index (embedding + LanceDB hybrid search + atomic swap)

TASK-010. Embeds the chunks produced by TASK-009 and builds a hybrid
(vector + BM25) search index over `@lancedb/lancedb`, with a quarterly
rebuild-and-swap mechanism. Producer of the `Retriever` / `RetrievalHit`
contract (`src/shared/rag/retrieval.ts`) consumed by M3.

## Why `@lancedb/lancedb` (not `vectordb`)

`vectordb` is the deprecated predecessor. `@lancedb/lancedb` provides, in one
embedded (no server) library: IVF-PQ ANN vector search, a BM25 full-text index,
and RRF hybrid fusion — the exact stack DR-003 mandates. It ships prebuilt napi
binaries per platform (no `electron-rebuild`), unpacked from the asar at package
time (`electron-builder.yml` → `asarUnpack: @lancedb/**`).

`apache-arrow` is pinned to a version inside LanceDB's peer range
(`>=15 <=18.1`); a mismatched arrow breaks schema `instanceof` checks at the
native boundary.

## Module map

| File | Responsibility |
|---|---|
| `../../../shared/rag/retrieval.ts` | `RetrievalHit` / `Retriever` pure contract (M3-facing) |
| `lanceBinding.ts` | Mock seam — the thin projection of `@lancedb/lancedb` the builder/retriever use (types only) |
| `nodeLanceBinding.ts` | The ONLY file importing `@lancedb/lancedb` (dynamic import; napi binary enters here) |
| `nodeIndexFs.ts` | Real `fs/promises` wiring for the `IndexFs` swap seam |
| `lanceSchema.ts` | Explicit Arrow schema (fixed-size 1024 vector) + `toIndexRecord`/`metadataFromRecord` |
| `indexParams.ts` | Pure `computeIvfPqParams(rows, dim)` sizing policy |
| `atomicSwap.ts` | `current.json` pointer (temp-write + rename), build-dir naming, stale-build pruning |
| `buildReport.ts` | `BuildReport` shape + poll-based `PeakRssSampler` |
| `corpusIndexBuilder.ts` | Orchestrator: stream → batch-embed → insert → index → flip pointer |
| `corpusRetriever.ts` | Query-time hybrid search → normalized `RetrievalHit[]` |
| `cli/args.ts`, `cli/buildIndex.ts` | Operator CLI (pure argv parser + thin shim) |

## Index parameters (`indexParams.ts`)

- **Distance metric:** `cosine` (Qwen3-Embedding-0.6B, 1024-dim).
- **`numSubVectors ≈ dim/8`** and must divide `dim` (a hard PQ requirement).
  1024 → **128**.
- **`numPartitions ≈ rowCount / 4096`**, clamped to ≥ 1.
- **Below `MIN_ANN_ROWS` (256)** → `computeIvfPqParams` returns `null`: the
  builder **skips the ANN index** and keeps exact/brute-force vector search.
  Brute force is exact and correct at small/fixture scale, and it means the
  offline unit suite never triggers k-means / PQ codebook training. The full
  Texas corpus is far above this floor, so production always builds IVF-PQ.
- **FTS** is built on `contextualText` (summary + body) so exact
  citation/section tokens like `Tex. Penal Code Sec. 2.01` maximize BM25 recall.
  This is why the AC query `형법 2.01조` resolves via the BM25 side even though
  the corpus body is English.
- **Compaction before indexing.** Bulk insert writes one on-disk fragment per
  `table.add()` call (bounded by `MAX_EMBED_TEXTS` rows each), so a
  full-corpus build accumulates many small fragments. `buildCorpusIndex` calls
  `table.compact()` (native `optimize()`) once, immediately after the insert
  loop and before `createVectorIndex`/`createFtsIndex`, so ANN training and
  FTS building always scan a compacted dataset instead of paying
  fragment/file-handle overhead proportional to `rowCount / MAX_EMBED_TEXTS`.

The real production tuning numbers (partition count, recall/latency) are
confirmed by the opt-in integration run and recorded below.

## Atomic swap / reindex timing (`atomicSwap.ts` + `corpusIndexBuilder.ts`)

Reuses the caselaw ingestion pointer pattern verbatim:

```
corpus-index/
  builds/{ingestRunId}/     # a self-contained LanceDB dataset (table "corpus") + build-report.json
  current.json              # { ingestRunId, versionTag, path, builtAt, report }
```

Each quarterly refresh builds a **brand-new** build dir, fully populates and
**indexes** it (IVF-PQ + FTS), then flips `current.json` with a
temp-write + `rename` (atomic on one filesystem). Readers resolve the live table
through `current.json`, so:

- **The live index is never mutated in place.** A reader only ever sees the old
  or the new build, never a half-built one.
- **`optimize()`/reindex timing is explicit.** LanceDB does *not* auto-index new
  rows, so index construction is a **named phase that always runs BEFORE the
  pointer flip** — there are never unindexed live rows. v1 has **no incremental
  append path** by design; if one is ever added, `createIndex`/`optimize` MUST
  be re-run at that point before the appended rows are considered indexed.
- **The previous build is retained** for rollback (TASK-011 keep-previous
  posture); older builds are pruned by a keep-current-plus-previous policy.

## Build-time / memory measurement (DR-002 reconciliation)

### Methodology

`buildReport.ts` records, via an injected monotonic `clock` and `memoryReader`
(so the whole thing is unit-testable without touching real time/memory):

- `embedDurationMs` — cumulative time spent inside `embedder.embed()` across
  every batch.
- `indexDurationMs` — wall time for the index-construction phase
  (`createVectorIndex` + `createFtsIndex`), measured as a single named phase
  that always runs immediately before the pointer flip (see "Atomic swap"
  above).
- `totalDurationMs` — wall time for the whole `buildCorpusIndex` call.
- `peakRssBytes` — the maximum `process.memoryUsage().rss` observed across
  every `PeakRssSampler.sample()` call. `sample()` is called: (a) after every
  embedding-batch insert (the RSS-heavy embed+insert loop), (b) immediately
  after `createVectorIndex` completes — i.e. right after IVF-PQ k-means/PQ
  codebook training, the single most memory-intensive phase for a large
  corpus, captured on its own rather than folded into one post-hoc sample —
  and (c) again after `createFtsIndex`. The peak across all three is what is
  reported.

**Reconciliation against DR-002.** The index build is a **setup-time batch
job, not concurrent with the chat LLM**, so `peakRssBytes` is compared
directly against the DR-002 **8 GB fallback tier**'s available RAM, leaving
`OVERHEAD_RESERVE_BYTES` (2 GiB, `src/shared/llm/modelCatalog.ts`) free for the
OS/app: the build **fits the 8 GB tier** iff
`peakRssBytes <= totalTierRamBytes - OVERHEAD_RESERVE_BYTES`. This is the
same margin the chat-time model-selection logic reserves, applied here at
build time instead.

### Measured numbers: pending operator OQ run

**No numeric measurement exists yet in this environment.** This is a CPU-only
CI/batch worktree with no embedding model present (no `.gguf` file,
`EMBEDDING_MODEL_PATH` unset) and no downloaded corpus — an inherent property
of an on-prem app whose model and corpus are provisioned at
install/operator time, not committed to the repo. Real build-time/memory
numbers can only be produced on a machine that has both. The cells below are
**not placeholders for values that were simply forgotten** — they are an
explicitly deferred verification step, to be closed by an operator running the
commands below and pasting the results back into this table before the index
is relied on for a production RAM-tier go/no-go decision.

To populate this table:

```bash
# Fixture-scale (fast, ~seconds): runs the opt-in integration test, which
# builds a 4-chunk index through the real embedder and logs a
# `[TASK-010][OQ] ...` line with rows/dim/embedMs/indexMs/totalMs/peakRssMiB.
EMBEDDING_MODEL_PATH=/path/to/qwen3-embedding-0.6b.gguf npm run test:integration

# Full-corpus scale (slow): runs the real CLI end-to-end over an ingested
# corpus and logs the same fields via `[TASK-010] ...` (see corpusIndexBuilder.ts).
npm run build:index -- --corpus=./corpus --index-out=./corpus-index --models-dir=./models
```

Both paths write the full `BuildReport` JSON to
`builds/{ingestRunId}/build-report.json` in addition to the log line, so the
exact numbers are also recoverable from that file after a run.

| Corpus scale (rows) | dim | embed (ms) | index (ms) | total (ms) | peak RSS (MiB) | Fits 8 GB tier? |
|---|---|---|---|---|---|---|
| _fixture (4)_ | 1024 | _pending operator OQ run_ | _pending operator OQ run_ | _pending operator OQ run_ | _pending operator OQ run_ | _pending operator OQ run_ |
| _full TX corpus_ | 1024 | _pending operator OQ run_ | _pending operator OQ run_ | _pending operator OQ run_ | _pending operator OQ run_ | _pending operator OQ run_ |

## What is verified, and at what scale

- **Unit tests** (`tests/unit/rag/index/*.test.ts`, fully offline, no GGUF, no
  network) cover the sizing policy, schema encode/decode round-trip,
  atomic-swap pointer + prune + rollback-retention + failure-before-flip
  safety (injected fs), peak-RSS sampler (including the ANN-training-phase
  sample), fragment compaction ordering, the builder flow against a **fake
  embedder + fake LanceDB** (batch sizing, insert-all, ANN-skip threshold,
  pointer-flip ordering, over-long-input truncation), and the retriever
  against a **tiny real LanceDB dataset** (offline, brute-force, real Tantivy
  FTS) proving the hybrid-search AC — both a full natural-language query and a
  citation-token-only query, the closer offline proxy for `형법 2.01조` — plus
  `RetrievalHit` normalization, at fixture scale. This is the suite that runs
  in CI/this environment and is confirmed green (see repo root for the
  current `npm run test:unit` status).
- **Integration test** (`tests/integration/corpusIndex.integration.test.ts`,
  opt-in via `EMBEDDING_MODEL_PATH`) embeds real chunks through the real GGUF,
  builds a real index, asserts the literal `형법 2.01조` AC end-to-end against
  real embeddings, and records the real BuildReport numbers for the table
  above. **This test is skipped, not run, whenever `EMBEDDING_MODEL_PATH` is
  unset — which is the case in CI and in this repo's CPU-only dev/batch
  environment** (no `.gguf` file is committed; the embedding model is an
  operator-provisioned, install-time asset by design). Its skip is
  intentional and must not be weakened (e.g. by faking the embedder) — doing
  so would defeat the one test that exercises the real model + real Korean
  query end-to-end. Until an operator runs it per the commands above, the
  literal AC1 query is verified only by the offline citation-token proxy in
  `corpusRetriever.test.ts`, not by the real GGUF against real Korean text.

## Operator runbook

```bash
npm run build:index -- \
  --corpus=./corpus \
  --index-out=./corpus-index \
  --models-dir=./models \
  [--limit=N]
```

Caselaw documents are read from `{corpus}/caselaw/{ingestRunId}/documents.jsonl`
(resolved via `{corpus}/caselaw/current.json`), streamed line-by-line. Statutes
are re-ingested live from TLC at build time; the CLI streams each TLC code's
documents into chunking as soon as that code finishes downloading + parsing,
via `runIngestion`'s `onCodeDocuments` callback feeding a capacity-bounded
queue (`cli/boundedQueue.ts`), rather than awaiting the full 31-code corpus
and holding every statute document in memory at once. Backpressure is real,
not just sequencing: `onCodeDocuments` returns a Promise that `runIngestion`
awaits before starting the next code on that download worker, so a producer
(download+parse) that outpaces the consumer (chunking + CPU embedding) is
blocked — peak memory is bounded by the queue's capacity plus the handful of
codes mid-download (`DOWNLOAD_CONCURRENCY`), not the full corpus. Every
document is chunked via `chunkDocument` and streamed into the embedder +
index. `--limit` bounds a smoke slice, and is validated (rejects non-numeric,
zero, or negative values) so an operator typo can never build-then-publish an
empty live index.

## Integrity reconciliation gate (TASK-011)

`buildCorpusIndex` accepts an optional `reconcile?` gate that runs as its last
step — after the staging build is fully indexed but BEFORE the `current.json`
flip. On a `pass` verdict the flip proceeds; on `fail` the rejected staging
build is pruned and a `ReconciliationAbortedError` is thrown WITHOUT flipping,
so the previous live corpus is left intact (zero service interruption, reusing
the no-partial-swap invariant). The CLI wires the real gate for full builds
(skipped for `--limit` smoke slices, which truncate the statute sample capture)
and logs `[TASK-011] RECONCILIATION FAILED` + `process.exitCode = 1` on failure.
See `../reconcile/README.md` for the two checks (caselaw count sanity + statute
sample diff) and the audit-report contract.
