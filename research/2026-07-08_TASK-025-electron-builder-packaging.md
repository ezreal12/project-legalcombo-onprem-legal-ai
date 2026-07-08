# TASK-025: electron-builder packaging (model bundling + native-binary signing)

**Date:** 2026-07-08
**Milestone:** M6 — 설치/온보딩
**Requirements:** PRD-OBD-REQ-001
**Decisions:** DR-008 (electron-builder, not Inno Setup)
**Outcome (one line):** Config + model-bundling + asarUnpack + #8640 source-exclusion **VERIFIED (Tier-1 structural, Linux)**; **real Azure code-signing** and **signed-installer-on-clean-Windows-VM** are **DEFERRED** to a Windows runner with credentials — a complete, valid result per the honest-deferral precedent set by the TASK-006 sqlite-vec spike ("실패/보류도 유효한 결과").

---

## 1. Environment this ran on

Headless **Linux / WSL2** (no Windows host, no wine, no Azure subscription). The
Windows-only optional deps (`@node-llama-cpp/win-x64`, `sqlite-vec-windows-x64`,
`@lancedb/lancedb-win32-x64-msvc`) are **not installed** when `npm install` runs
on Linux — only the current platform's optional dep is fetched. This is the same
root reason the packaged-Windows run is deferred, exactly as the TASK-006 spike
documented for sqlite-vec.

## 2. What was VERIFIED HERE (Tier-1 structural, authoritative for Linux)

Config lives in a pure, unit-tested factory
(`src/shared/build/electronBuilderConfig.ts`); the root `electron-builder.ts` is
a 1-line default-export wrapper. electron-builder 25.1.8 auto-loads the `.ts`
config via its bundled `config-file-ts` (confirmed: `• loaded configuration
file=…/electron-builder.ts`).

- **Config validity + typecheck:** `npm run typecheck` passes; `config-file-ts`
  transpiles the whole import graph (`electron-builder.ts` →
  `electronBuilderConfig.ts` → `modelCatalog.ts`) and returns the expected object.
- **`npm run build:unpack` (electron-builder --dir) succeeded** and produced
  `release/linux-unpacked/`. Native rebuild of `better-sqlite3-multiple-ciphers`
  against Electron 33.3.1 completed.
- **Natives land OUTSIDE `app.asar`** — verified present in
  `release/linux-unpacked/resources/app.asar.unpacked/…`:
  - `@node-llama-cpp/linux-x64/bins/linux-x64/llama-addon.node` (+ every sibling
    `libggml-*.so`, `libllama*.so` shared lib),
  - `sqlite-vec/node_modules/sqlite-vec-linux-x64/vec0.so`,
  - `@lancedb/.../lancedb.linux-x64-gnu.node`,
  - `better-sqlite3-multiple-ciphers/build/Release/better_sqlite3.node`.
  `app.asar` (229 MB) sits alongside — proving the split is real.
- **asarUnpack globs match the REAL on-disk binaries** — automated in
  `tests/unit/build/asarUnpackMatches.test.ts` (discovers the actual `.node`/`.so`
  files and asserts each matches ≥1 glob via the self-contained `matchesAnyGlob`
  helper; skips-with-`return` for platform binaries absent on this host — never
  false-passes). Proven-with-teeth: dropping the narrowed
  `node_modules/@node-llama-cpp/*/**/*` glob leaves the `.so` shared libs
  unmatched (`**/*.node` alone is insufficient).
- **#8640 workaround confirmed:** the node-llama-cpp `llama/` C++ source tree
  (39 `.cpp/.h` outside `localBuilds/`) is **absent from `app.asar.unpacked`
  (count 0)** AND **absent from `app.asar` itself (count 0)** — the narrowed
  asarUnpack globs + `files` negations keep the source out of the package.
- **extraResources path/filter resolve:** `extraResources: [{ from:
  'build/models', to: 'models', filter: ['**/*.gguf'] }]` loaded and applied.
  With `build/models/` empty (no multi-GB GGUFs staged locally), electron-builder
  correctly creates no `resources/models` — the copy mechanism is structurally
  valid and will populate once real GGUFs are staged. The bundled filename
  contract is asserted against `MODEL_CATALOG` + `EMBEDDING_MODEL` in
  `electronBuilderConfig.test.ts` (single source of truth — no drift).
- **%LOCALAPPDATA% install path:** `nsis.oneClick:false` + `nsis.perMachine:false`
  → a per-user assisted install defaults to `%LOCALAPPDATA%\Programs\LegalCombo`,
  avoiding Program Files (there is no direct `installDir` option; LOCALAPPDATA is
  the consequence of per-user mode). Asserted in the config unit test.
- **`resolveModelsDir` dev/packaged bridge:** packaged →
  `process.resourcesPath/models` (where extraResources lands the GGUFs); dev →
  `userData/models`. Wired into `src/main/llm/index.ts`, unit-tested in
  `tests/unit/llm/modelsDir.test.ts`.

## 3. What is DEFERRED (and why — no fabrication)

### 3a. Real Azure Trusted Signing — DEFERRED (config-only implemented)
Real signing requires a provisioned **Azure Trusted Signing** subscription
(~$10/mo, DR-008) plus Microsoft Entra credentials. **No account was created and
no credentials were fabricated or hardcoded.** The config shape is populated
purely from documented, currently-unset env vars and is **omitted entirely** when
they are absent, so unsigned `--dir`/dev builds still succeed. Env vars a human
must set on the signing runner:

| Env var | Maps to |
| --- | --- |
| `AZURE_TRUSTED_SIGNING_ENDPOINT` | `win.azureSignOptions.endpoint` |
| `AZURE_CODE_SIGNING_ACCOUNT_NAME` | `win.azureSignOptions.codeSigningAccountName` |
| `AZURE_CERTIFICATE_PROFILE_NAME` | `win.azureSignOptions.certificateProfileName` |
| `AZURE_PUBLISHER_NAME` | `win.publisherName` (signature verification) |
| `AZURE_TENANT_ID` / `AZURE_CLIENT_ID` / `AZURE_CLIENT_SECRET` | Entra `EnvironmentCredential` (auth, out-of-band — never in config) |

All three of endpoint/account/profile must be present or signing stays off.

### 3b. Signed installer runs on a clean Windows VM — DEFERRED (core AC)
Cannot build or run a Windows NSIS installer here (no Windows host / wine). This
is the authoritative check for the residual **#7652/#7655** risk that
electron-builder signs the top-level `.exe` but misses the `.node`/`.dll` under
`app.asar.unpacked`, tripping SmartScreen/AV on a clean VM.

**Concrete next steps for a Windows runner:**
1. On Windows (or a Windows CI runner): `git checkout task/TASK-025` → `npm
   install` (this pulls `@node-llama-cpp/win-x64`, `sqlite-vec-windows-x64`,
   `@lancedb/lancedb-win32-x64-msvc`).
2. Stage the two runnable GGUF families + the embedding GGUF into `build/models/`
   (filenames from `MODEL_CATALOG`/`EMBEDDING_MODEL`:
   `Qwen3-8B-Q5_K_M.gguf`, `Qwen3-8B-Q4_K_M.gguf`, `Qwen3-4B-Q4_K_M.gguf`,
   `Qwen3-Embedding-0.6B-Q8_0.gguf`).
3. Set the Azure env vars from §3a → `npm run dist:win`.
4. Install the NSIS output; confirm it lands under
   `%LOCALAPPDATA%\Programs\LegalCombo`.
5. On a **clean** Windows VM: launch → confirm **no SmartScreen/AV block**
   (validates #7652/#7655 signing of the unpacked natives), and that
   `llama-addon.node`, `vec0.dll`, and the LanceDB `.node` resolve from
   `resources\app.asar.unpacked\…` at runtime.
6. Confirm `resources\models\*.gguf` are present **uncompressed** (extraResources)
   and that `resolveModelsDir` (packaged branch) points the LLM service at them.

If unpacked-native signing turns out to be missed on Windows, the electron-builder
`win.signtoolOptions.sign` / `afterSign` custom-hook seam is the place to re-sign
the `.node`/`.dll` files — add it only if the clean-VM run proves it necessary.

## 4. Files delivered by this task

- `electron-builder.ts` (root) — default-export wrapper; **replaces** the deleted
  `electron-builder.yml` (loader searches `.yml` before `.ts`, so the YAML had to
  go or it would silently shadow the TS config; scripts also pass `--config
  electron-builder.ts` as a guard).
- `src/shared/build/electronBuilderConfig.ts` — pure `buildElectronBuilderConfig(env)`
  factory, `packagedModelFilenames()`, `ASAR_UNPACK_GLOBS`.
- `src/shared/build/globMatch.ts` — self-contained `matchesGlob`/`matchesAnyGlob`.
- `src/main/llm/modelsDir.ts` — `resolveModelsDir` dev/packaged bridge; wired into
  `src/main/llm/index.ts`.
- `tests/unit/build/{globMatch,electronBuilderConfig,asarUnpackMatches}.test.ts`,
  `tests/unit/llm/modelsDir.test.ts` — 27 tests.
- `package.json` — `build:unpack`/`dist:win` retarget `--config electron-builder.ts`.
- `.gitignore` — `build/models/` (multi-GB staged GGUFs, never committed).
- `tsconfig.node.json` — includes `electron-builder.ts`.

## 5. Incidental spec-drift note (out of scope for this task)

`specs/architecture/08-infrastructure.md` still lists "Inno Setup" in the
build-pipeline table, contradicting DR-008's electron-builder correction. Worth a
one-line fix in a housekeeping pass.
