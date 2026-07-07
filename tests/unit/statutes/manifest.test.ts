import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { parseManifest, buildZipUrl, validateManifest } from '../../../src/main/ingestion/statutes/manifest'

const here = dirname(fileURLToPath(import.meta.url))
const fixturePath = join(here, '../../fixtures/statutes/StatuteCodeDownloads.json')
const rawManifest = JSON.parse(readFileSync(fixturePath, 'utf8'))

describe('parseManifest', () => {
  it('yields one entry per TLC code with code, codeName and html zip path', () => {
    const entries = parseManifest(rawManifest)

    expect(entries).toHaveLength(31)
    const pe = entries.find((e) => e.code === 'PE')
    expect(pe).toEqual({
      code: 'PE',
      codeName: 'Penal Code',
      htmlZipPath: '/Zips/PE.htm.zip',
    })
  })

  it('throws on a payload missing the StatuteCode array', () => {
    expect(() => parseManifest({})).toThrow(/Invalid TLC manifest/)
  })

  it('throws when StatuteCode is not an array', () => {
    expect(() => parseManifest({ StatuteCode: 'not-an-array' })).toThrow(/Invalid TLC manifest/)
  })

  it('throws on a null payload', () => {
    expect(() => parseManifest(null)).toThrow(/Invalid TLC manifest/)
  })
})

describe('buildZipUrl', () => {
  it('resolves the html zip path against the tcss resources host', () => {
    const url = buildZipUrl({ code: 'PE', codeName: 'Penal Code', htmlZipPath: '/Zips/PE.htm.zip' })

    expect(url).toBe('https://tcss.legis.texas.gov/resources/Zips/PE.htm.zip')
  })
})

describe('validateManifest', () => {
  it('accepts the real manifest that covers exactly the 31 expected codes', () => {
    const entries = parseManifest(rawManifest)

    expect(() => validateManifest(entries)).not.toThrow()
  })

  it('throws when a code is missing (coverage drift)', () => {
    const entries = parseManifest(rawManifest).filter((e) => e.code !== 'PE')

    expect(() => validateManifest(entries)).toThrow(/PE/)
  })

  it('throws when an unexpected code appears (annotated / non-TLC source drift)', () => {
    const entries = parseManifest(rawManifest)
    entries.push({ code: 'ZZ', codeName: "Vernon's Annotated", htmlZipPath: '/Zips/ZZ.htm.zip' })

    expect(() => validateManifest(entries)).toThrow(/ZZ/)
  })
})
