# Unworked Review Issues

**Run:** 2026-07-08 00:23:13
**Task:** TASK-002: 봉투암호화 코어(DEK/KEK + SQLCipher)
**Total:** 30 (0 critical, 0 major, 30 minor)

## Minor

1. [ ] **architecture-alignment-checker** | `src/main/crypto/safeStorageKekProvider.ts:39` | adr-violation
   TASK-002's action items explicitly call for using ONLY the async safeStorage.encryptStringAsync/decryptStringAsync. The implementation falls back to the synchronous encryptString/decryptString when the async methods are absent. Verified against the pinned electron@33.3.1 typings (node_modules/electron/electron.d.ts) — that version only exposes the synchronous API, so in practice this code always uses the sync path today, not the async-only path the task specifies.
   *Recommendation:* This is a reasonable, well-documented pragmatic adaptation (the async API genuinely doesn't exist yet in the pinned Electron version) rather than an architectural violation — no change required, but consider noting the version gap in DR-004 or the component doc so future readers don't assume async-only is already in effect.

2. [ ] **architecture-alignment-checker** | `src/main/db/sqlcipher.ts:21` | adr-violation
   specs/architecture/04-components/encryption-key-management.md describes SQLCipher usage as 'AES-256-CBC+HMAC-SHA512, PBKDF2', but the implementation intentionally uses SQLCipher's RAW key mode (PRAGMA key = x'<hex>') to skip PBKDF2 passphrase derivation, since the DEK is already a full-entropy 256-bit key. This matches TASK-002's own action item ('RAW 키 사용(반복 키파생 방지)') and is sound engineering, but the architecture doc's technology description is now slightly stale/inconsistent with the actual key-derivation approach.
   *Recommendation:* Update encryption-key-management.md (or add a note) to reflect that the DEK is applied as a SQLCipher RAW key, not via PBKDF2 passphrase derivation, so the architecture doc matches the implemented design.

3. [ ] **architecture-alignment-checker** | `src/main/index.ts:33` | pattern-violation
   index.ts is now the only place in src/main with a try/catch, and it correctly owns the fail-closed UI decision (dialog.showErrorBox + app.quit). This is a good architectural placement per 04-components/app-shell.md (App Shell owns 'process lifecycle management' and OS-facing UI), not a defect — noting only because it's worth keeping as the single fail-closed decision point as more init steps are added in later tasks (e.g. TASK-003's loadExtension wiring) rather than letting future code add its own ad hoc catch/continue paths.
   *Recommendation:* No change required now; when TASK-003 adds sqlite-vec loadExtension to sqlcipher.ts, keep letting failures throw up to this same catch block rather than introducing a new swallow point.

4. [ ] **code-quality-reviewer** | `src/main/crypto/envelope.ts:86` | code-elegance
   parseEnvelope only checks that the top-level value is an object, `version === ENVELOPE_VERSION`, and `slots` is an array (lines 88-97), then casts the rest with `as Envelope`. It never validates individual slot shape (slotId/algorithm/wrappedDekB64/createdAt) or the `kdf`/`dekLengthBytes` fields, so a truncated or hand-edited envelope.json would pass parseEnvelope and only fail later, with a less specific error, deep inside KeyManager.loadDek or the KEK unwrap call.
   *Recommendation:* Either validate slot field presence/types in parseEnvelope for a clearer failure point, or add a one-line comment noting this file is a trusted local artifact (written only by this same code) so the shallow validation is an intentional trade-off rather than an oversight.

5. [ ] **code-quality-reviewer** | `src/main/crypto/keyManager.ts:1051` | readability
   The corruption guard `dek.length !== envelope.dekLengthBytes || dek.length !== DEK_BYTE_LENGTH` is partially redundant: every envelope written by `initializeDek()` sets `dekLengthBytes: DEK_BYTE_LENGTH`, so in the non-tampered case the two comparisons are equivalent. The comment explains the intent (defend against a tampered envelope) but doesn't explain why both checks are needed together, which makes a reader stop to work out the case each clause independently guards against.
   *Recommendation:* Add a one-line comment clarifying that the first clause catches a tampered `dekLengthBytes` field and the second catches an unwrap that doesn't match the app's own constant — or simplify to a single check against `DEK_BYTE_LENGTH` if the `dekLengthBytes` field is not meant to be trusted independently.

6. [ ] **code-quality-reviewer** | `src/main/db/sqlcipher.ts:68` | elegance
   `getAuditDb()` is a bare module-level singleton keyed by nothing: the first call's `{ userDataDir, rawKey }` wins and any subsequent call with different options silently returns the original connection instead of erroring. Pre-existing pattern (not touched by this fix commit), but combined with the new fail-closed bootstrap semantics it's worth flagging — a future bug where `bootstrap()` is accidentally invoked twice with a different DEK would fail silently rather than loudly.
   *Recommendation:* Consider asserting the requested options match the already-open singleton's options (or just accept it's fine given there is exactly one call site today) — no action required this iteration, noted for awareness.

7. [ ] **code-quality-reviewer** | `src/main/index.ts:53` | readability
   On darwin, `window-all-closed` does not quit the app, yet the handler still zeroes and clears the module-level `encryptionCore` (lines 55-56) while the SQLCipher connection singleton in sqlcipher.ts stays open. A later `activate` reopens a window via the existing DB connection without ever re-validating or re-establishing `encryptionCore`, so the global silently becomes a stale `undefined` for the remainder of the process. Currently harmless (nothing reads `encryptionCore` after startup), but it's an easy trap for the next feature that needs the live DEK/db handle post-reactivate.
   *Recommendation:* Either close the SQLCipher connection (`closeAll()`) symmetrically when zeroing the DEK on darwin's window-all-closed, or gate DEK zeroing on `app.isQuitting`/actual quit so the encryption-core lifecycle and the window lifecycle stay in sync.

8. [ ] **code-quality-reviewer** | `tests/e2e/encryption.e2e.ts:39` | test-coverage
   The only e2e test that exercises the real Electron safeStorage (as opposed to the injected fake used everywhere else) unconditionally test.skip()s whenever safeStorage.isEncryptionAvailable() is false, which is the case on headless CI and WSL — i.e., essentially every environment this suite runs in today. Acceptance criteria #1/#2 (DEK generation+wrap on first run, auto-unwrap on restart) are therefore only verified against the real OS credential store on a developer's own Windows machine, not in CI.
   *Recommendation:* Acceptable as an explicitly-documented interim state (the test comment correctly defers authoritative verification to the M1 Windows spike), but track that spike as a follow-up so this gap doesn't go unnoticed once the task is marked done.

9. [ ] **code-quality-reviewer** | `tests/unit/main-index.test.ts:1` | test-reliability
   Running this single test file in isolation (`vitest run tests/unit/main-index.test.ts`) intermittently produced one 'Unhandled Rejection: TypeError: win.on is not a function' on a cold run in this session, though the test itself still reported as passing and 15 subsequent isolated re-runs plus 5 full-suite runs (41/41) were all clean. This suggests a rare timing/cold-start interaction rather than a deterministic bug in the test, and did not affect correctness of results, but is worth a note in case it recurs in CI.
   *Recommendation:* If this resurfaces in CI, consider awaiting the full whenReady().then() chain more explicitly (e.g. via a resolvable/rejectable promise handle) rather than relying solely on vi.waitFor for the dialog spy, to remove any residual race window.

10. [ ] **code-quality-reviewer** | `tests/unit/main-index.test.ts:40` | test-coverage
   Only the fail-closed (bootstrap rejects) path is covered. There is no companion test asserting the happy path (bootstrap resolves -> createWindow is called, dialog/quit are not). Without it, a future regression that accidentally also skips window creation on success (e.g. a misplaced `return`) would not be caught by this file, though such a regression would likely be caught elsewhere (e2e/app.e2e.ts).
   *Recommendation:* Optionally add a second `it` for the success path (bootstrap resolves) asserting BrowserWindow is constructed and dialog/quit are not called, mirroring the existing test's structure.

11. [ ] **code-quality-reviewer** | `tests/unit/main-index.test.ts:6` | readability
   The vi.hoisted electron mock builds a fuller surface (BrowserWindow.getAllWindows, app.on) than this single test exercises (only whenReady/quit/dialog paths are asserted). This is reasonable defensive setup for a module with top-level side effects, not a real issue.
   *Recommendation:* No action needed; flagged only for completeness given the file's small size makes any unused surface easy to spot.

12. [ ] **code-simplifier** | `src/main/crypto/envelope.ts:86` | error-handling
   `parseEnvelope` validates only that `raw` is an object, `version` matches, and `slots` is an array — it does not validate individual slot shape (`slotId`, `algorithm`, `wrappedDekB64`, `createdAt`) before the final `env as Envelope` cast. A corrupted/truncated envelope.json with a malformed slot would pass `parseEnvelope` and only fail later (e.g. in `getWrappedDek`'s base64 decode, or as a silent `undefined` field), with a less direct error message than 'invalid envelope'.
   *Recommendation:* Optional: extend the guard to check that each slot has the expected string fields, so malformed envelopes fail fast inside `parseEnvelope` with a clear message rather than failing downstream in `KeyManager`. Not required for this task's acceptance criteria — flagging for future robustness only, since the shape is currently controlled entirely by this module's own `save`/`serializeEnvelope`.

13. [ ] **code-simplifier** | `src/main/crypto/keyManager.ts:56` | naming
   The corruption/tamper guard combines two distinct checks (`dek.length !== envelope.dekLengthBytes` and `dek.length !== DEK_BYTE_LENGTH`) into one `||` condition with a single error message that only mentions `envelope.dekLengthBytes`. If the first check ever passes but the second fails (i.e. the on-disk envelope's `dekLengthBytes` field was itself tampered to match the corrupted unwrap output), the resulting error message would misleadingly claim the two lengths differ when they don't, making the failure harder to diagnose.
   *Recommendation:* Keep both checks (do not drop the second — it defends against a tampered `dekLengthBytes` field, not just a length mismatch) but split them into two guard clauses with distinct messages, e.g.: `if (dek.length !== DEK_BYTE_LENGTH) throw new Error('Unwrapped DEK is not ' + DEK_BYTE_LENGTH + ' bytes...')` followed by `if (dek.length !== envelope.dekLengthBytes) throw new Error('Unwrapped DEK length does not match the envelope's recorded dekLengthBytes...')`. This preserves the same fail-closed behavior while making the two failure modes distinguishable.

14. [ ] **code-simplifier** | `src/main/db/migrate.ts:35` | code-structure
   `[...MIGRATIONS].sort((a, b) => a.version - b.version)` re-sorts the migrations array on every call to `runMigrations`, even though `MIGRATIONS` is a small, manually-ordered constant array declared just above. The spread+sort adds a small amount of indirection for a value that is already in order.
   *Recommendation:* If defending against future out-of-order appends to `MIGRATIONS` is the intent, consider sorting once at module load (`const SORTED_MIGRATIONS = [...MIGRATIONS].sort(...)`) instead of on every `runMigrations()` invocation, or add a one-line comment noting the sort exists to protect against future accidental ordering rather than doing it in the hot path. Purely cosmetic — current behavior is correct and cheap at this array size.

15. [ ] **code-simplifier** | `tests/unit/main-index.test.ts:32` | naming
   `electronMock.app.whenReady.mockReturnValue(Promise.resolve())` in beforeEach re-specifies the same resolved-promise behavior the hoisted factory (line 10) already provides, and it's the only mock in beforeEach reset via mockReturnValue instead of mockClear() like its siblings on lines 33-36. This is harmless (no assertions depend on whenReady's call count/implementation) but reads as inconsistent with the surrounding reset pattern.
   *Recommendation:* Either drop the redundant line (the hoisted `vi.fn(() => Promise.resolve())` already covers it) or add a one-line comment explaining it's a defensive reset in case a future test in this describe block overrides whenReady's behavior. Not required before merge — purely a readability nit.

16. [ ] **performance-reviewer** | `src/main/crypto/metadataStore.ts:20` | blocking-io
   `EnvelopeMetadataStore` uses synchronous fs (`existsSync`, `readFileSync`, `writeFileSync`, `mkdirSync`) on the main process. Negligible today given the tiny `envelope.json`, but it executes inside the same blocking pre-window-show path flagged in finding 1, and any future growth of this file's role would compound that.
   *Recommendation:* Low priority: consider `node:fs/promises` for consistency with the rest of the async bootstrap flow (`ensureDek()` is already async). Not worth the churn on its own given file size, but worth doing together with finding 1's rework if that's undertaken.

17. [ ] **performance-reviewer** | `src/main/crypto/safeStorageKekProvider.ts:33` | blocking-io
   wrap()/unwrap() still call the synchronous safeStorage.encryptString/decryptString on the main process thread during app.whenReady(), blocking window creation until the OS credential store responds. This is unchanged behavior, not a new regression from this fix commit — the prior code already fell back to the same sync calls because the pinned Electron 33.3.1 never exposed encryptStringAsync/decryptStringAsync, so removing the dead feature-detection branch is a no-op for runtime behavior. Carried forward from iteration 1.
   *Recommendation:* No action required for this fix commit. If Electron is later upgraded to a version with async safeStorage, switch to the async variant to keep OS-keystore round trips off the main thread.

18. [ ] **performance-reviewer** | `src/main/db/sqlcipher.ts:1` | memory-allocation
   openEncryptedDatabase() still only sets journal_mode=WAL; no synchronous/cache_size/mmap_size pragma tuning was added in this fix commit. Pre-existing, not a regression — carried forward from iteration 1.
   *Recommendation:* Consider PRAGMA synchronous=NORMAL (safe under WAL) and a cache_size tune once real audit-log write volume is known; not blocking for this task.

19. [ ] **performance-reviewer** | `src/main/db/sqlcipher.ts:24` | resource-leak
   `openEncryptedDatabase` sets no `busy_timeout` pragma. Harmless today with a single process holding the only connection, but if a second connection is ever introduced (e.g. a CLI/debug tool, or a future worker thread) concurrent writers would fail immediately with `SQLITE_BUSY` instead of waiting a bounded time.
   *Recommendation:* Defensively add `db.pragma('busy_timeout = 5000')` (or similar) alongside the WAL pragma so this doesn't need to be remembered later when a second connection is added.

20. [ ] **performance-reviewer** | `src/main/db/sqlcipher.ts:37` | blocking-io
   `journal_mode = WAL` is set but `synchronous` is left at SQLite's default `FULL`, which still fsyncs on every commit and gives up most of WAL's write-throughput benefit. Currently this only affects the one-time migration insert, but `audit_log` becomes a per-query append target starting M4.
   *Recommendation:* Pair WAL with `db.pragma('synchronous = NORMAL')` (durable-enough under WAL, since only an OS crash — not app crash — can lose the most recent commit) to get full WAL write-throughput before the audit-log write path goes live.

21. [ ] **performance-reviewer** | `src/main/index.ts:23` | blocking-io
   `app.whenReady().then(async () => { await bootstrap(); createWindow(); ... })` runs the entire encryption-core startup path — synchronous envelope fs reads/writes (metadataStore.ts), the native SQLCipher `new Database()` open, two `PRAGMA` calls, and `runMigrations`' transaction — serially on the main process before the first `BrowserWindow` is created. With today's tiny single-row audit db the added latency is likely low single-digit ms, but this is a growing critical path: TASK-003 adds a loadExtension call in the same window, and M4 adds per-query audit writes, all still gating window creation.
   *Recommendation:* Consider creating/showing the window immediately (optionally with a loading state) and running `initializeEncryptionCore` in parallel, gating only DB-dependent IPC handlers on the resolved promise. If the current design intentionally requires the encryption core before any UI (security requirement), leave as-is but note the trade-off; otherwise decouple to keep startup latency flat as later tasks add work to this path.

22. [ ] **performance-reviewer** | `src/main/index.ts:34` | resource-leak
   The `window-all-closed` handler calls `app.quit()` but never calls `closeAll()` (src/main/db/sqlcipher.ts) to close the singleton audit DB connection. SQLite/WAL is crash-safe so this isn't a corruption risk, but the WAL file is never explicitly checkpointed on a clean shutdown, and the native handle is closed only implicitly by process exit.
   *Recommendation:* Add an `app.on('before-quit', () => closeAll())` (or similar) so the audit DB gets an explicit WAL checkpoint and clean close on normal shutdown, not just on process termination.

23. [ ] **security-reviewer** | `src/main/index.ts:34` | logging
   console.error logs the raw caught `error` object on init failure. Reviewed error paths (KEK unavailable, DEK length mismatch, SQLCipher RAW-key-length guard, envelope version mismatch) only ever include lengths/slot ids/paths in their messages, never key material, so there is no key leakage today. This is a hardening note, not an exploitable issue: if a future error path ever wraps a lower-level exception that embeds a buffer/key (e.g. a native addon error message), it would land in Electron's main-process log/console.
   *Recommendation:* Optional: when centralizing error handling further, keep a scrubbing/allowlist convention for what's logged on this path so a future change can't accidentally log key material.

24. [ ] **spec-alignment-checker** | `specs/tasks/M1-foundation-security/TASK-002.md:13` | specification-gap
   It's unclear whether Electron ever ships (or has concrete plans to ship) safeStorage.encryptStringAsync/decryptStringAsync — this could not be confirmed from official Electron API docs bundled in node_modules. If no such API exists in any Electron release, the task action item as written may be based on a mistaken premise (perhaps confusing it with an internal `keytar`-style async wrapper or a different Electron API), which would explain why the implementer built a defensive fallback rather than a hard implementation.
   *Recommendation:* Confirm with an authoritative Electron changelog/release-notes check whether encryptStringAsync/decryptStringAsync exist in any released Electron version. If they don't exist, correct the task text (and possibly the architecture component doc) rather than leaving a permanently-dead code branch.

25. [ ] **spec-alignment-checker** | `src/main/bootstrap.ts:null` | specification-gap
   The fix commit also changed bootstrap() from a 'log and continue' failure mode to a fail-closed mode (propagates errors; src/main/index.ts now shows an error dialog and quits via app.quit() on init failure). This is a beneficial behavior change well-aligned with DR-004's intent (never silently run in an unencrypted-equivalent state), but it is not explicitly called for by any TASK-002 action item or acceptance criterion text, so it is a scope addition beyond the literal task wording.
   *Recommendation:* No action required — this strengthens rather than violates the spec. Optionally note the fail-closed behavior explicitly in the task's acceptance criteria or a decision record so it's traceable to a requirement rather than only to inline code comments.

26. [ ] **test-quality-reviewer** | `src/main/crypto/envelope.ts:86` | missing-test
   parseEnvelope has two guard branches ('not an object' at line 88-90, 'missing/invalid slots array' at line 95-97) that are not covered by tests/unit/crypto/envelope.test.ts — only the version-mismatch and JSON-parse-error branches are exercised.
   *Recommendation:* Add two small cases (e.g. parseEnvelope('[]') / parseEnvelope('null') for the not-an-object branch, and a version-1 object with slots omitted or non-array) to close the boundary coverage.

27. [ ] **test-quality-reviewer** | `tests/unit/bootstrap.test.ts:94` | naming-convention
   The test 'initializes the encryption core against the injected Electron app/safeStorage' (line 94) substantially overlaps with 'first run: creates the envelope...' (line 43) in the initializeEncryptionCore describe block — both assert dek.length === 32 and envelope.json existence. The only incremental value is confirming bootstrap()'s electron-module wiring (app.getPath/safeStorage resolution), which is real and worth keeping, but the assertions themselves duplicate the lower-level test almost verbatim.
   *Recommendation:* Trim this test's assertions to just what's unique to bootstrap() itself (e.g. that it correctly threads app.getPath('userData') and safeStorage through to initializeEncryptionCore), and leave DEK-shape/round-trip assertions to the initializeEncryptionCore tests, to keep the two test bodies visibly distinct in intent.

28. [ ] **test-quality-reviewer** | `tests/unit/bootstrap.test.ts:94` | redundant-test
   The 'initializes the encryption core against the injected Electron app/safeStorage' test in the 'bootstrap (fail-closed main-process entry point)' describe block substantially overlaps with 'initializeEncryptionCore' > 'first run' test (both assert dek.length===32 and envelope.json creation via a full happy-path init). Carried over from iter-2 as an accepted minor.
   *Recommendation:* Optionally trim this test to assert only the electron-specific wiring (app.getPath/safeStorage plumbed through) since the underlying init behavior is already covered by the initializeEncryptionCore first-run test.

29. [ ] **test-quality-reviewer** | `tests/unit/db/sqlcipher.test.ts:46` | multiple-concerns
   'cannot be read without the key — the file is encrypted at rest (acceptance #4)' bundles two distinct scenarios (opening with no key at all, and opening with a wrong key) into one test with two separate arrange/act/assert sequences on two different DB handles.
   *Recommendation:* Split into two tests, e.g. 'rejects reading the encrypted file with no key' and 'rejects reading the encrypted file with the wrong key', so a failure in one path doesn't mask the other.

30. [ ] **test-quality-reviewer** | `tests/unit/db/sqlcipher.test.ts:71` | naming-convention
   Uses an inline `require('node:fs')` inside the test body instead of importing `readFileSync` at the top of the file alongside the other node:fs imports already present on line 2.
   *Recommendation:* Add `readFileSync` to the existing `import { mkdtempSync, rmSync, existsSync } from 'node:fs'` on line 2 and use it directly, for consistency and to avoid a CJS `require` in an ESM/TS test file.
