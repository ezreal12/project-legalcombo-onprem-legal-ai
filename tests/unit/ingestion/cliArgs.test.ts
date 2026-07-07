import { describe, expect, it } from 'vitest'
import { parseCliArgs } from '../../../src/main/ingestion/cli/args'

describe('parseCliArgs', () => {
  it('parses snapshot, out, and courts with defaults', () => {
    const opts = parseCliArgs(['--snapshot=2026-06-30', '--out=./corpus'])
    expect(opts.snapshot).toBe('2026-06-30')
    expect(opts.out).toBe('./corpus')
    expect(opts.courts).toEqual(['tex', 'texapp', 'texcrimapp'])
    expect(opts.tablesDir).toBeUndefined()
    expect(opts.limit).toBeUndefined()
    expect(opts.sample).toBeUndefined()
  })

  it('parses optional tables-dir, limit, sample, and custom courts', () => {
    const opts = parseCliArgs([
      '--snapshot=2026-06-30',
      '--out=./corpus',
      '--courts=tex,texapp',
      '--tables-dir=./downloads',
      '--limit=100',
      '--sample=10',
    ])
    expect(opts.courts).toEqual(['tex', 'texapp'])
    expect(opts.tablesDir).toBe('./downloads')
    expect(opts.limit).toBe(100)
    expect(opts.sample).toBe(10)
  })

  it('defaults the snapshot to the resolved quarterly date when omitted', () => {
    const opts = parseCliArgs(['--out=./corpus'], new Date('2026-07-07T00:00:00Z'))
    expect(opts.snapshot).toBe('2026-06-30')
  })

  it('throws when --out is missing', () => {
    expect(() => parseCliArgs(['--snapshot=2026-06-30'])).toThrow(/out/i)
  })
})
