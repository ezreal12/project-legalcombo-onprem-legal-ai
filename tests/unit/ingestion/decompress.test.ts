import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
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
})
