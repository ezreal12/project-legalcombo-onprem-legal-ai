import { describe, it, expect } from 'vitest'
import { join } from 'node:path'
import {
  matterDocsDir,
  matterBlobPath,
  assertSafeDocumentId,
} from '../../../src/main/matterDocs/matterBlobPaths'

const USER = '/tmp/userData'

describe('matterBlobPaths', () => {
  it('places a matter document directory alongside its DB under matters/', () => {
    expect(matterDocsDir(USER, 'm1')).toBe(join(USER, 'matters', 'matter-m1.docs'))
  })

  it('names each blob <documentId>.blob inside the matter docs directory', () => {
    expect(matterBlobPath(USER, 'm1', 'doc-42')).toBe(
      join(USER, 'matters', 'matter-m1.docs', 'doc-42.blob'),
    )
  })

  it('rejects a path-traversing matterId', () => {
    expect(() => matterBlobPath(USER, '../evil', 'doc-1')).toThrow(/matterId/i)
  })

  it('rejects a path-traversing documentId', () => {
    expect(() => matterBlobPath(USER, 'm1', '../../etc/passwd')).toThrow(/documentId/i)
    expect(() => assertSafeDocumentId('a/b')).toThrow(/documentId/i)
  })

  it('accepts a UUID-style documentId', () => {
    expect(() => assertSafeDocumentId('7c9e6679-7425-40de-944b-e07fc1f90ae7')).not.toThrow()
  })
})
