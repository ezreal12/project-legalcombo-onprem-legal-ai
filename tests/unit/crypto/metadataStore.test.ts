import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { EnvelopeMetadataStore } from '../../../src/main/crypto/metadataStore'
import { createEnvelope } from '../../../src/main/crypto/envelope'

let baseDir: string
let store: EnvelopeMetadataStore

function sampleEnvelope() {
  return createEnvelope({
    slotId: 'os-credential-store',
    algorithm: 'electron-safeStorage',
    wrappedDek: Buffer.from('wrapped'),
    dekLengthBytes: 32,
  })
}

beforeEach(() => {
  baseDir = mkdtempSync(join(tmpdir(), 'lc-meta-'))
  store = new EnvelopeMetadataStore(baseDir)
})

afterEach(() => {
  rmSync(baseDir, { recursive: true, force: true })
})

describe('EnvelopeMetadataStore', () => {
  it('reports not initialized before anything is written', () => {
    expect(store.exists()).toBe(false)
  })

  it('persists an envelope and loads back an equal value', () => {
    const env = sampleEnvelope()

    store.save(env)

    expect(store.exists()).toBe(true)
    expect(existsSync(join(baseDir, 'envelope.json'))).toBe(true)
    expect(store.load()).toEqual(env)
  })

  it('throws a clear "not initialized" error when loading before save', () => {
    expect(() => store.load()).toThrow(/not initialized/i)
  })
})
