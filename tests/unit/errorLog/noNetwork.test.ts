import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Static guard (DR-009): the error-log + report-bundle modules must contain NO code
 * capable of transmitting data off the machine. We scan the raw source for any network
 * primitive token. This is a structural "code-review-as-test" backstop complementing the
 * behavioral zero-network spy in reportBundle.test.ts.
 */

const SRC = join(__dirname, '../../../src')

const GUARDED_MODULES = [
  'main/errorLog/reportBundle.ts',
  'main/errorLog/errorLogger.ts',
  'main/errorLog/context.ts',
  'main/ipc/errorLogIpc.ts',
  'shared/errorLog/record.ts',
]

// Word-boundary-ish patterns for network primitives. Kept deliberately broad.
const FORBIDDEN: readonly RegExp[] = [
  /\bhttps?\b/i,
  /\bfetch\s*\(/i,
  /\bXMLHttpRequest\b/,
  /\bWebSocket\b/,
  /\bnode:net\b/,
  /\bnode:dgram\b/,
  /\bnode:https?\b/,
  /\brequire\(['"](net|http|https|dgram|dns|tls)['"]\)/,
  /\.request\s*\(/,
  /\.connect\s*\(/,
]

describe('error-log modules perform no network IO (static guard)', () => {
  for (const rel of GUARDED_MODULES) {
    it(`${rel} contains no network primitives`, () => {
      const source = readFileSync(join(SRC, rel), 'utf8')
      for (const pattern of FORBIDDEN) {
        expect(source, `${rel} matched forbidden network pattern ${pattern}`).not.toMatch(pattern)
      }
    })
  }
})
