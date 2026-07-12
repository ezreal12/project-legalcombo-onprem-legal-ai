import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

// DR-005 / PRD §3.5: the audit-log feature must never be positioned as legal
// evidence. This test operationalizes that acceptance criterion by scanning
// every source file for the banned phrases, rather than trusting a one-off
// manual read of the new UI copy.
const BANNED_PHRASES = ['법적 증거', '증빙자료', '증거능력']

function listSourceFiles(root: string): string[] {
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name))
}

describe('audit positioning compliance (DR-005)', () => {
  it('no source file under src/ contains legal-evidence wording', () => {
    const root = join(__dirname, '../../../src')
    const files = listSourceFiles(root)
    expect(files.length).toBeGreaterThan(0)

    const offenders: string[] = []
    for (const file of files) {
      const content = readFileSync(file, 'utf8')
      for (const phrase of BANNED_PHRASES) {
        if (content.includes(phrase)) offenders.push(`${file}: "${phrase}"`)
      }
    }

    expect(offenders).toEqual([])
  })
})
