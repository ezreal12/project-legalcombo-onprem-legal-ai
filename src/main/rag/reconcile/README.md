# Integrity Reconciliation (TASK-011)

A quality gate that verifies the freshly-built local corpus has not drifted from
the official sources before it is allowed to go live. A parsing regression that
silently drops or mangles content is treated as a first-class failure — the same
severity as citing a non-existent case — rather than shipped as a "successful"
build.

## Placement: a pre-swap gate

The gate runs as the **last step inside `buildCorpusIndex` (TASK-010), after the
staging build is fully embedded + indexed but BEFORE the `current.json` pointer
flip**:

- **PASS** → the pointer flips as normal; the new index goes live.
- **FAIL** → the pointer is **not** flipped, the rejected staging build is
  pruned, and a `ReconciliationAbortedError` is thrown. Because the flip never
  happened, the previous `current.json`/build is left entirely intact — zero
  service interruption (reusing TASK-010's no-partial-swap invariant verbatim).

The gate is injected as the optional `reconcile?` seam on
`BuildCorpusIndexOptions`; absent seam = unchanged TASK-010 behavior.

## The two checks

1. **Caselaw per-court count sanity check** (`countCheck.ts`, pure) — compares
   the new manifest's per-court **opinion** counts against the previous good
   snapshot's. A court that vanished/collapsed to zero, or whose ratio falls
   outside the configurable band (default 0.9–1.3, per the ingestion README's
   flagged 90–130% band), fails. A brand-new court is recorded for audit but
   never fails (no baseline to regress against).

2. **Statute sample diff** (`statuteSampleDiff.ts`, injectable seams) —
   re-requests a small fixed set of sample sections (`samples.ts`) from the
   official TLC site and diffs them against the local snapshot. Per sample:
   re-fetch error → `refetch-error`; section missing locally → `missing-local`
   (the "일부 조문이 빠진" corruption case); normalized text/catchline differ →
   `text-mismatch`; else `match`. Both sides are seams, so unit tests are fully
   offline.

## Local side of the statute diff

Statutes are not persisted to disk — they are re-ingested live at index-build
time and streamed straight into the index. So the CLI (`cli/buildIndex.ts`)
captures the sampled sections into a `Map` as documents stream through
ingestion, exposed to the gate as the `localLookup` seam. A corrupted snapshot
missing a section → `localLookup` returns `null` → `missing-local`.

## Audit report

Every run (pass or fail) persists a `ReconciliationReport` to
`{indexRoot}/reconciliation/{ingestRunId}.json` — written **outside** the staging
build dir so a failure audit survives the prune of the rejected build. Each
report carries `caselawCounts` forward so the next run reads it as the count-check
baseline, without depending on retained caselaw manifests.

## Notification (CLI / pipeline, no GUI)

On failure the CLI logs a structured `[TASK-011] RECONCILIATION FAILED …` line
plus each failure to stderr and sets `process.exitCode = 1`, matching the
existing `[TASK-010]` console surface.

## Opt-in live path

`liveRefetch.ts` wires the real `HttpFetch` (download + parse) for production;
unit tests fake `refetch` directly. The end-to-end network path is exercised
only by `tests/integration/reconcile.integration.test.ts`, gated behind
`RUN_LIVE_INGEST=1` (self-skips in the default unit suite).
