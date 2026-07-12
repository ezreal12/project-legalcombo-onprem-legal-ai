// TASK-025 — electron-builder packaging config as a pure, testable factory.
//
// This module is imported by BOTH the root `electron-builder.ts` (which
// electron-builder's config loader transpiles via config-file-ts) AND the
// packaging unit tests. It therefore imports ONLY pure, type-safe modules
// (`import type` from electron-builder; the pure model catalog) so both loaders
// can consume it without pulling in native binaries or the Electron runtime.
//
// Deferred/config-only concerns (documented in
// research/2026-07-08_TASK-025-electron-builder-packaging.md):
//   * Real Azure Trusted Signing requires a paid subscription + Entra creds; the
//     shape here is populated purely from documented env vars and OMITTED when
//     they are absent, so unsigned `--dir`/dev builds still succeed.
//   * Running the signed installer on a clean Windows VM needs a Windows runner.

import type { Configuration } from 'electron-builder'
import { MODEL_CATALOG, EMBEDDING_MODEL } from '../llm/modelCatalog'

/**
 * asarUnpack globs. Native binaries (and the SQLite loadable `vec0.*`) cannot be
 * dlopen'd from *inside* `app.asar`, so they are copied to `app.asar.unpacked/`.
 *
 * The node-llama-cpp globs are deliberately NARROW (mirroring the official
 * node-llama-cpp electron scaffold). electron-builder #8640: a broad
 * `**\/node_modules/node-llama-cpp/**` would unpack the entire `llama/` C++
 * source tree (39 `.cpp/.h` files) needlessly. We unpack only the prebuilt
 * `bins/`, any `localBuilds/`, and the per-platform `@node-llama-cpp/*` addon
 * packages.
 */
export const ASAR_UNPACK_GLOBS: readonly string[] = [
  '**/*.node',
  'node_modules/node-llama-cpp/bins/**/*',
  'node_modules/node-llama-cpp/llama/localBuilds/**/*',
  'node_modules/@node-llama-cpp/*/**/*',
  '**/node_modules/sqlite-vec-*/**',
  '**/node_modules/@lancedb/**',
]

/**
 * `files` negations that keep the node-llama-cpp C++ source tree OUT of the
 * package entirely (#8640). The runtime never compiles from source inside a
 * read-only asar, so shipping the `.cpp/.h` sources only bloats the installer.
 */
const LLAMA_SOURCE_EXCLUSIONS: readonly string[] = [
  '!**/node_modules/node-llama-cpp/llama/*.{h,cpp,hpp,cc}',
  '!**/node_modules/node-llama-cpp/llama/{addon,gpuInfo}/**',
]

/**
 * The GGUF filenames that MUST be bundled, derived from the single source of
 * truth (`MODEL_CATALOG` upper/fallback tiers + the embedding model). Kept in
 * lockstep with what `LlmService`/`installHardware` resolve at runtime.
 */
export function packagedModelFilenames(): string[] {
  const catalog = Object.values(MODEL_CATALOG).map((spec) => spec.filename)
  return [...new Set([...catalog, EMBEDDING_MODEL.filename])]
}

/**
 * Azure Trusted Signing wiring, credentials-from-env ONLY. Returns `undefined`
 * (→ unsigned build) unless the three required fields are all present. Entra
 * auth is supplied out-of-band via `AZURE_TENANT_ID`/`AZURE_CLIENT_ID`/
 * `AZURE_CLIENT_SECRET` (EnvironmentCredential), never in this config.
 */
function azureSigningFromEnv(
  env: NodeJS.ProcessEnv,
): { endpoint: string; codeSigningAccountName: string; certificateProfileName: string } | undefined {
  const endpoint = env.AZURE_TRUSTED_SIGNING_ENDPOINT
  const codeSigningAccountName = env.AZURE_CODE_SIGNING_ACCOUNT_NAME
  const certificateProfileName = env.AZURE_CERTIFICATE_PROFILE_NAME
  if (!endpoint || !codeSigningAccountName || !certificateProfileName) return undefined
  return { endpoint, codeSigningAccountName, certificateProfileName }
}

/**
 * Build the electron-builder configuration. Pure: all environment-dependent
 * behaviour (signing) is decided from the passed `env`, nothing is read from
 * the ambient process, so tests drive it deterministically.
 */
export function buildElectronBuilderConfig(env: NodeJS.ProcessEnv): Configuration {
  const azure = azureSigningFromEnv(env)
  const publisherName = azure ? env.AZURE_PUBLISHER_NAME : undefined

  const win: NonNullable<Configuration['win']> = {
    target: [{ target: 'nsis', arch: ['x64'] }],
    artifactName: '${productName}-${version}-setup.${ext}',
    // WindowsAzureSigningConfiguration has an index signature `[k: string]: string`,
    // so every field must be string-typed. Omitted entirely (undefined) when the
    // signing env is absent, so unsigned dev builds still succeed.
    ...(azure && {
      azureSignOptions: {
        endpoint: azure.endpoint,
        codeSigningAccountName: azure.codeSigningAccountName,
        certificateProfileName: azure.certificateProfileName,
      },
    }),
    ...(publisherName && { publisherName }),
  }

  return {
    appId: 'kr.co.frameout.legalcombo',
    productName: 'LegalCombo',
    directories: {
      output: 'release',
      buildResources: 'build',
    },
    files: ['out/**', 'package.json', ...LLAMA_SOURCE_EXCLUSIONS],
    // Rebuild native addons (better-sqlite3-multiple-ciphers) against the
    // Electron ABI at package time; the .node binary must be unpacked to load.
    npmRebuild: true,
    asarUnpack: [...ASAR_UNPACK_GLOBS],
    // Multi-GB GGUF models are staged into build/models/ by CI/a human before
    // `dist:win` (never committed). extraResources copies them UNCOMPRESSED into
    // resources/models/ — they never enter app.asar. This is the mechanism that
    // satisfies the AC "installer contains model files in uncompressed state".
    extraResources: [
      { from: 'build/models', to: 'models', filter: ['**/*.gguf'] },
      // The audit-export PDF's Korean font (TASK-019) is a small, committed
      // repo asset (unlike the multi-GB GGUFs staged separately at build
      // time), so it copies directly from the repo tree — see
      // `resolveAuditFontPath`.
      { from: 'resources/fonts', to: 'fonts' },
    ],
    win,
    nsis: {
      // Per-user (perMachine:false) + assisted (oneClick:false) install →
      // defaults to %LOCALAPPDATA%\Programs\LegalCombo, avoiding Program Files.
      oneClick: false,
      perMachine: false,
      allowToChangeInstallationDirectory: true,
    },
  }
}
