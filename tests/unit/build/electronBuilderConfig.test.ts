import { describe, it, expect } from 'vitest'
import {
  buildElectronBuilderConfig,
  packagedModelFilenames,
  ASAR_UNPACK_GLOBS,
} from '../../../src/shared/build/electronBuilderConfig'
import { MODEL_CATALOG, EMBEDDING_MODEL } from '../../../src/shared/llm/modelCatalog'

// A fully-populated Azure Trusted Signing env (the "signing runner" case).
const SIGNING_ENV: NodeJS.ProcessEnv = {
  AZURE_TRUSTED_SIGNING_ENDPOINT: 'https://eus.codesigning.azure.net',
  AZURE_CODE_SIGNING_ACCOUNT_NAME: 'legalcombo-signing',
  AZURE_CERTIFICATE_PROFILE_NAME: 'legalcombo-profile',
  AZURE_PUBLISHER_NAME: 'Frameout Co., Ltd.',
}

describe('buildElectronBuilderConfig — identity + NSIS install path', () => {
  it('keeps the established app identity and output dir', () => {
    const cfg = buildElectronBuilderConfig({})
    expect(cfg.appId).toBe('kr.co.frameout.legalcombo')
    expect(cfg.productName).toBe('LegalCombo')
    expect(cfg.directories?.output).toBe('release')
  })

  it('rebuilds native addons against the Electron ABI at package time', () => {
    expect(buildElectronBuilderConfig({}).npmRebuild).toBe(true)
  })

  it('uses a per-user NSIS install so it lands under %LOCALAPPDATA%, not Program Files', () => {
    const nsis = buildElectronBuilderConfig({}).nsis as Record<string, unknown>
    // Per-user (perMachine:false) + assisted (oneClick:false) NSIS installs default to
    // %LOCALAPPDATA%\Programs\<productName>; there is no direct installDir option.
    expect(nsis.oneClick).toBe(false)
    expect(nsis.perMachine).toBe(false)
    expect(nsis.allowToChangeInstallationDirectory).toBe(true)
  })
})

describe('buildElectronBuilderConfig — model bundling (extraResources, uncompressed)', () => {
  it('bundles GGUF models into resources/models via an uncompressed extraResources copy', () => {
    const cfg = buildElectronBuilderConfig({})
    const entries = (cfg.extraResources ?? []) as Array<{ from: string; to: string; filter?: string[] }>
    const models = entries.find((e) => e.to === 'models')
    expect(models).toBeDefined()
    expect(models?.from).toBe('build/models')
    expect(models?.filter).toContain('**/*.gguf')
  })

  it('derives the packaged model list from MODEL_CATALOG + EMBEDDING_MODEL (single source of truth)', () => {
    const names = packagedModelFilenames()
    for (const spec of Object.values(MODEL_CATALOG)) {
      expect(names).toContain(spec.filename)
    }
    expect(names).toContain(EMBEDDING_MODEL.filename)
    // No duplicate filenames leak into the bundle contract.
    expect(new Set(names).size).toBe(names.length)
  })
})

describe('buildElectronBuilderConfig — audit-export Korean font bundling (TASK-019)', () => {
  it('bundles the committed Noto Sans KR font into resources/fonts via extraResources', () => {
    const cfg = buildElectronBuilderConfig({})
    const entries = (cfg.extraResources ?? []) as Array<{ from: string; to: string }>
    const fonts = entries.find((e) => e.to === 'fonts')
    expect(fonts).toBeDefined()
    expect(fonts?.from).toBe('resources/fonts')
  })
})

describe('buildElectronBuilderConfig — asarUnpack / #8640 source-tree guard', () => {
  it('unpacks the native binaries with narrowed node-llama-cpp globs', () => {
    const cfg = buildElectronBuilderConfig({})
    const unpack = cfg.asarUnpack as string[]
    expect(unpack).toEqual(ASAR_UNPACK_GLOBS as unknown as string[])
    expect(unpack).toContain('**/*.node')
    expect(unpack).toContain('node_modules/@node-llama-cpp/*/**/*')
    expect(unpack).toContain('**/node_modules/sqlite-vec-*/**')
    expect(unpack).toContain('**/node_modules/@lancedb/**')
  })

  it('does NOT use the over-broad node-llama-cpp glob that drags the C++ source in (#8640)', () => {
    const unpack = buildElectronBuilderConfig({}).asarUnpack as string[]
    expect(unpack).not.toContain('**/node_modules/node-llama-cpp/**')
  })

  it('excludes the node-llama-cpp C++ source tree from the package via files negations (#8640)', () => {
    const files = buildElectronBuilderConfig({}).files as string[]
    expect(files).toContain('!**/node_modules/node-llama-cpp/llama/*.{h,cpp,hpp,cc}')
    expect(files).toContain('!**/node_modules/node-llama-cpp/llama/{addon,gpuInfo}/**')
  })
})

describe('buildElectronBuilderConfig — Azure code signing (credentials-from-env only)', () => {
  it('populates win.azureSignOptions + publisherName when the signing env is present', () => {
    const win = buildElectronBuilderConfig(SIGNING_ENV).win as Record<string, unknown>
    const azure = win.azureSignOptions as Record<string, string>
    expect(azure.endpoint).toBe('https://eus.codesigning.azure.net')
    expect(azure.codeSigningAccountName).toBe('legalcombo-signing')
    expect(azure.certificateProfileName).toBe('legalcombo-profile')
    expect(win.publisherName).toBe('Frameout Co., Ltd.')
  })

  it('omits azureSignOptions entirely when the signing env is absent (unsigned dev build still builds)', () => {
    const win = buildElectronBuilderConfig({}).win as Record<string, unknown>
    expect(win.azureSignOptions).toBeUndefined()
  })

  it('does not enable signing when the env is only partially set', () => {
    const win = buildElectronBuilderConfig({
      AZURE_TRUSTED_SIGNING_ENDPOINT: 'https://eus.codesigning.azure.net',
      // account name + profile name missing → cannot sign
    }).win as Record<string, unknown>
    expect(win.azureSignOptions).toBeUndefined()
  })
})
