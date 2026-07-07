import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { decompressBz2 } from '../../../src/main/ingestion/caselaw/decompress'

const FIX = join(__dirname, '../../fixtures/courtlistener')
const EXPECTED = 'id,reporter,page\ns1,S.W.3d,100\ns2,Tex.,42\n'

let tmp: string
beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'bz2-'))
})
afterEach(() => {
  rmSync(tmp, { recursive: true, force: true })
})

describe('decompressBz2', () => {
  it('decompresses a .csv.bz2 to a plain .csv file using the pure-JS path', async () => {
    const dest = join(tmp, 'sample.csv')
    await decompressBz2(join(FIX, 'sample.csv.bz2'), dest, { useSystemBinary: false })
    expect(readFileSync(dest, 'utf8')).toBe(EXPECTED)
  })

  it('decompresses a .csv.bz2 to a plain .csv file using the system bzip2 binary, matching the pure-JS path', async () => {
    const dest = join(tmp, 'sample-system.csv')
    await decompressBz2(join(FIX, 'sample.csv.bz2'), dest, { useSystemBinary: true })
    expect(readFileSync(dest, 'utf8')).toBe(EXPECTED)
  })

  it('rejects when the system bzip2 binary exits with a non-zero code', async () => {
    // Not a valid bzip2 stream, so `bzip2 -dc` exits non-zero.
    const notBz2 = join(tmp, 'not-a-bz2-file.csv.bz2')
    writeFileSync(notBz2, 'this is plain text, not bzip2-compressed data\n')
    const dest = join(tmp, 'out.csv')

    await expect(
      decompressBz2(notBz2, dest, { useSystemBinary: true }),
    ).rejects.toThrow(/bzip2 exited with code/)
  })

  it('rejects when the system bzip2 binary cannot be spawned', async () => {
    const dest = join(tmp, 'out.csv')
    const originalPath = process.env.PATH
    process.env.PATH = '' // makes 'bzip2' unresolvable on PATH
    try {
      await expect(
        decompressBz2(join(FIX, 'sample.csv.bz2'), dest, { useSystemBinary: true }),
      ).rejects.toThrow()
    } finally {
      process.env.PATH = originalPath
    }
  })
})
