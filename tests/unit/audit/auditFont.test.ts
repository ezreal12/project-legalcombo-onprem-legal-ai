import { describe, it, expect } from 'vitest'
import { resolveAuditFontPath } from '../../../src/main/audit/auditFont'

describe('resolveAuditFontPath', () => {
  it('resolves under resourcesPath/fonts when packaged (electron-builder extraResources)', () => {
    const path = resolveAuditFontPath({
      isPackaged: true,
      resourcesPath: '/app/resources',
      appRootDir: '/dev/repo',
    })

    expect(path).toBe('/app/resources/fonts/noto-sans-kr-regular.woff')
  })

  it('resolves under the repo resources/fonts dir when not packaged (dev)', () => {
    const path = resolveAuditFontPath({
      isPackaged: false,
      resourcesPath: '/app/resources',
      appRootDir: '/dev/repo',
    })

    expect(path).toBe('/dev/repo/resources/fonts/noto-sans-kr-regular.woff')
  })
})
