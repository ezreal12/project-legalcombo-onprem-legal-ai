import { describe, it, expect } from 'vitest'
import { join } from 'node:path'
import { resolveModelsDir } from '../../../src/main/llm/modelsDir'

describe('resolveModelsDir', () => {
  it('points at resourcesPath/models in a packaged build (where extraResources lands GGUFs)', () => {
    const dir = resolveModelsDir({
      isPackaged: true,
      resourcesPath: '/opt/LegalCombo/resources',
      userDataDir: '/home/u/.config/LegalCombo',
    })
    expect(dir).toBe(join('/opt/LegalCombo/resources', 'models'))
  })

  it('points at userDataDir/models in dev (unpackaged), never resourcesPath', () => {
    const dir = resolveModelsDir({
      isPackaged: false,
      resourcesPath: '/opt/LegalCombo/resources',
      userDataDir: '/home/u/.config/LegalCombo',
    })
    expect(dir).toBe(join('/home/u/.config/LegalCombo', 'models'))
  })
})
