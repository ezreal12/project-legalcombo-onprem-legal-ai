import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Static guard (AC#1 / PRD-MTR-REQ-001): matter-document ingestion must process
 * uploads as LOCAL files only — zero external network transfer. We scan the raw
 * source of every ingestion module for any network primitive token. This is a
 * structural "code-review-as-test" backstop complementing the behavioral
 * zero-network check in matterDocumentService.test.ts and the E2E monitor.
 */

const SRC = join(__dirname, '../../../src')

const GUARDED_MODULES = [
  'main/matterDocs/parseDocument.ts',
  'main/matterDocs/parsePdf.ts',
  'main/matterDocs/parseDocx.ts',
  'main/matterDocs/chunkMatterText.ts',
  'main/matterDocs/blobCipher.ts',
  'main/matterDocs/matterDocumentService.ts',
  'main/matterDocs/matterBlobPaths.ts',
  'main/ipc/matterDocumentIpc.ts',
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

describe('matter-document ingestion performs no network IO (static guard)', () => {
  for (const rel of GUARDED_MODULES) {
    it(`${rel} contains no network primitives`, () => {
      const source = readFileSync(join(SRC, rel), 'utf8')
      for (const pattern of FORBIDDEN) {
        expect(source, `${rel} matched forbidden network pattern ${pattern}`).not.toMatch(pattern)
      }
    })
  }
})
