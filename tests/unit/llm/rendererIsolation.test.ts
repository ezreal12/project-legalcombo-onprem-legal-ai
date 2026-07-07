import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Architectural invariant (TASK-012 AC): the renderer process must NEVER call the
// model directly — all inference goes main -> utilityProcess. Encoded as a static
// import scan so any regression that pulls the engine into the renderer fails CI.

const RENDERER_DIR = join(process.cwd(), 'src', 'renderer')

const FORBIDDEN = [
  /['"]node-llama-cpp['"]/, // the native library
  /utility\/llm/, // the utility-process engine
  /main\/llm/, // the main-side service internals
]

function collectSourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) {
      out.push(...collectSourceFiles(full))
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry)) {
      out.push(full)
    }
  }
  return out
}

describe('renderer isolation', () => {
  it('no renderer source imports the model engine, native library, or main/utility llm internals', () => {
    const files = collectSourceFiles(RENDERER_DIR)
    expect(files.length).toBeGreaterThan(0) // guard: scan actually found renderer files

    const violations: string[] = []
    for (const file of files) {
      const source = readFileSync(file, 'utf8')
      for (const pattern of FORBIDDEN) {
        if (pattern.test(source)) {
          violations.push(`${file} matches ${pattern}`)
        }
      }
    }

    expect(violations).toEqual([])
  })
})
