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

`buildReport.ts` records `embedDurationMs` / `indexDurationMs` /
`totalDurationMs` (injected monotonic clock) and `peakRssBytes` (poll-based
`PeakRssSampler`, sampled at each embedding-batch boundary — the memory-heavy
phase). The report is written to `builds/{ingestRunId}/build-report.json` and
logged. The index build is a **setup-time batch job, not concurrent with the
chat LLM**, so its peak RSS is reconciled against the DR-002 **8 GB fallback
tier**'s available RAM (leaving `OVERHEAD_RESERVE_BYTES` = 2 GiB free for the
OS/app). This closes the decision variable earlier research left unmeasured.

Fill from the opt-in run (`EMBEDDING_MODEL_PATH=… npm run test:integration`):

| Corpus scale (rows) | dim | embed (ms) | index (ms) | total (ms) | peak RSS (MiB) | Fits 8 GB tier? |
|---|---|---|---|---|---|---|
| _fixture (4)_ | 1024 | _tbd_ | _tbd_ | _tbd_ | _tbd_ | _tbd_ |
| _full TX corpus_ | 1024 | _tbd_ | _tbd_ | _tbd_ | _tbd_ | _tbd_ |

## What is verified, and at what scale

- **Unit tests** (`tests/unit/rag/index/*.test.ts`, fully offline) cover the
  sizing policy, schema encode/decode round-trip, atomic-swap pointer + prune
  (injected fs), peak-RSS sampler, the builder flow against a **fake embedder +
  fake LanceDB** (batch sizing, insert-all, ANN-skip threshold, pointer-flip
  ordering, over-long-input truncation), and the retriever against a **tiny
  real LanceDB dataset** (offline, brute-force) proving the hybrid AC and
  `RetrievalHit` normalization at fixture scale.
- **Integration test** (`tests/integration/corpusIndex.integration.test.ts`,
  opt-in via `EMBEDDING_MODEL_PATH`) embeds real chunks through the real GGUF,
  builds a real index, asserts the `형법 2.01조` AC end-to-end, and records the
  BuildReport numbers for the table above.

## Operator runbook

```bash
npm run build:index -- \
  --corpus=./corpus \
  --index-out=./corpus-index \
  --models-dir=./models \
  [--limit=N]
```

Caselaw documents are read from `{corpus}/caselaw/{ingestRunId}/documents.jsonl`
(resolved via `{corpus}/caselaw/current.json`). Statutes are re-ingested live
from TLC at build time. Every document is chunked via `chunkDocument` and
streamed into the embedder + index. `--limit` bounds a smoke slice.
```
