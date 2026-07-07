# SPIKE (TASK-006): sqlite-vec extension load on an encrypted SQLCipher connection

**Date:** 2026-07-08
**Milestone:** M1 — 기반+보안
**Decisions:** DR-003, DR-004
**Outcome (one line):** Dev-mode **PASS** + Linux-packaging asar-unpack mechanics **PASS (structural)**; packaged-**Windows** runtime **DEFERRED** (documented) — a complete, valid spike result per the acceptance criterion ("실패도 유효한 결과").

---

## 1. Question

Does `sqlite-vec` load and run vector search on top of a `better-sqlite3-multiple-ciphers`
connection that is already keyed with SQLCipher — including inside a packaged
electron-builder build with `asarUnpack`? The known risk is a build that works in
dev but fails when packaged.

## 2. Environment this spike actually ran on

Headless **Linux / WSL2** (no Windows host, no wine). Live-probed facts:

| Fact | Value |
| --- | --- |
| SQLite version (via `better-sqlite3-multiple-ciphers`) | **3.48.0** — the exact version where the load-order constraint bites |
| `sqlite-vec` version | 0.1.9 (pinned) |
| `vec_version()` on keyed connection | `v0.1.9` |
| FTS5 compiled in | yes (no separate install) |
| Loadable for this platform | `node_modules/sqlite-vec/node_modules/sqlite-vec-linux-x64/vec0.so` |

**Key architectural insight:** the sqlite-vec loadable is a **SQLite C-ABI (dlopen)
extension** — independent of the Node/Electron ABI. It does NOT need
`electron-rebuild`. The ONLY packaging-specific risk is asar path resolution: a
loadable cannot be `dlopen`'d from *inside* `app.asar`. That is solved by
`asarUnpack` + a path rewrite (`app.asar` → `app.asar.unpacked`).

## 3. The mandatory ordering (the core thing proven)

```
1. open connection            new Database(path)
2. PRAGMA key = "x'<64hex>'"  RAW 256-bit DEK, no PBKDF2  (DR-004)
3. loadExtension(vec0)        <-- MUST be here: after key, before any vtable
4. journal_mode = WAL
5. CREATE VIRTUAL TABLE ... USING vec0(...)   (caller, after open returns)
```

Reversing steps 2 and 3 (loading the extension before the key is set) fails on
SQLite 3.48+. This ordering was already reserved as an empty hook in
`src/main/db/sqlcipher.ts` (TASK-002); TASK-006 fills it behind an opt-in flag.

## 4. What was VERIFIED HERE (Linux, automated)

### 4a. Dev mode — `tests/unit/db/vec.test.ts` (10 tests, all green)
- vec extension loads on a **keyed** connection; `vec_version()` non-empty (core ordering proof on SQLite 3.48).
- `vec0` virtual table create + vector insert + **KNN** returns correct nearest-neighbour order `[1, 3, 2]`.
- **FTS5** compiled in — `CREATE VIRTUAL TABLE ... USING fts5(...)` + MATCH works with no separate install.
- **Encrypted at rest with vectors present:** reopening the file with no key throws; the plaintext needle does not appear in the raw bytes on disk (same proof style as `sqlcipher.test.ts`).
- **Opt-in guard:** `openEncryptedDatabase()` WITHOUT `loadVectorExtension` leaves `vec_version()` undefined → the audit-log DB (`getAuditDb`) stays vec-free.
- Path rewrite: `app.asar/…/vec0.dll` → `app.asar.unpacked/…/vec0.dll`; dev paths and already-unpacked paths are left unchanged.

### 4b. Linux packaging — `npm run build:unpack` (electron-builder --dir)
- Native rebuild of `better-sqlite3-multiple-ciphers` against Electron 33.3.1 ABI **completed**.
- **Tier 1 (structural, authoritative for Linux):** the loadable landed at
  `release/linux-unpacked/resources/app.asar.unpacked/node_modules/sqlite-vec/node_modules/sqlite-vec-linux-x64/vec0.so`.
  The `asarUnpack` glob `**/node_modules/sqlite-vec-*/**` works, and it lives OUTSIDE `app.asar` (confirmed `app.asar` also present alongside). This is the exact mechanism that makes the load succeed when packaged.

## 5. What is DEFERRED (and why — no fabrication)

### 5a. Packaged-**Windows** NSIS runtime — DEFERRED to a Windows runner
This sandbox has no Windows host and no wine, so the packaged-Windows executable
cannot be built or run here. Per the task acceptance criterion, this is recorded
as an explicit deferral rather than a fabricated pass. Windows-specific notes:
- The Windows loadable is `vec0.dll` inside `sqlite-vec-windows-x64` (npm optional
  dependency). It is **not installed when `npm install` runs on Linux** — only the
  current platform's optional dep is fetched. A Windows build MUST install on
  Windows (or with the Windows optional dep present) so `sqlite-vec-windows-x64`
  exists to be unpacked. The `asarUnpack` glob already covers it.
- The C-ABI/dlopen independence argument applies identically on Windows; the only
  Windows-specific unknown is `dll` load + the same asar path rewrite, which the
  `getVecExtensionPath()` regex handles for `\`-separated paths (unit-tested with a
  synthetic `C:\…\app.asar\…\vec0.dll` path).

### 5b. In-process packaged self-test on Linux — SKIPPED (not failed)
`tests/e2e/vecPackaged.e2e.ts` launches the actual `release/linux-unpacked/legalcombo`
binary and re-runs the full ordering in the packaged main process. On this headless
WSL host the binary **starts** (runs under xvfb until SIGTERM with no error) but the
Playwright automation handshake to drive it in-process does not complete, so the test
**skips with a message** — never false-passes, never false-fails. Tier 1 (§4b) is the
authoritative Linux-packaging evidence.

## 6. Incidental finding for downstream RAG indexing (M2/M5)

`vec0` rejects a **plain JS number** bound as the `rowid` primary key
("Only integers are allowed for primary key values") because
`better-sqlite3-multiple-ciphers` binds it as a non-integer storage class. **Bind
rowids as `BigInt`** (e.g. `stmt.run(1n, embedding)`) or omit the rowid. Vectors
themselves are passed as **JSON-array text** (`'[1,0,0]'`) — the portable, verified
encoding. (A raw Float32 BLOB bound via a prepared statement did not round-trip
through this stack in testing; JSON text is the recommended encoding for now.)

## 7. Recommended path for a human to finish Windows verification

1. On a Windows machine (or Windows CI runner), `git checkout task/TASK-006`, `npm install`
   (this pulls `sqlite-vec-windows-x64`), then `npm run dist:win`.
2. Install the NSIS output and launch. Add a one-shot main-process self-test (or reuse
   the `vecPackaged.e2e.ts` evaluate body) that: opens an encrypted DB → `PRAGMA key`
   → `loadVecExtension` → `CREATE VIRTUAL TABLE ... vec0` → insert + KNN, and asserts
   the nearest-neighbour order. Expected: identical `[1, 3, 2]`.
3. Confirm `vec0.dll` resolves from `resources\app.asar.unpacked\…\sqlite-vec-windows-x64\`.

## 8. Fallback directions IF Windows verification fails (evaluate-only, not decided)

These are directions to assess *only on failure* — not a decision:
- Keep the vector index in a **separate, un-encrypted sidecar DB** (vectors are derived
  embeddings, not the source documents), while source text stays in the encrypted DB.
  Trade-off: embeddings can leak semantic content; weigh against DR-004.
- Ship a self-compiled `vec0.dll` and load by absolute unpacked path (removes reliance
  on the npm optional-dep layout).
- Fall back to FTS5-only retrieval (already compiled in, no extension load) as a
  degraded mode while the vector path is fixed.

## 9. Files delivered by this spike

- `src/main/db/vec.ts` — `getVecExtensionPath()` (asar→unpacked rewrite) + `loadVecExtension()`.
- `src/main/db/sqlcipher.ts` — opt-in `loadVectorExtension` at the reserved step-3 hook; audit DB unaffected.
- `tests/unit/db/vec.test.ts` — 10 dev-mode tests (ordering, KNN, FTS5, encrypted-at-rest, opt-in guard, path rewrite).
- `tests/e2e/vecPackaged.e2e.ts` — best-effort packaged-binary self-test (skips with message where it cannot launch).
- `electron-builder.yml` — `asarUnpack: **/node_modules/sqlite-vec-*/**`.
- `package.json` — `sqlite-vec@0.1.9` (pinned, runtime dependency).
