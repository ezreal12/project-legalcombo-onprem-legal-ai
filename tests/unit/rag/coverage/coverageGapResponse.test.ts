import { describe, it, expect } from 'vitest'
import { buildCoverageGapResponse } from '../../../../src/main/rag/coverage/coverageGapResponse'

describe('buildCoverageGapResponse', () => {
  it('states honestly that nothing was found in this corpus', () => {
    const response = buildCoverageGapResponse()
    expect(response.message).toContain('이 코퍼스에서 찾지 못함')
  })

  it('surfaces Fastcase and Casemaker as alternative resources (PRD-GAP-REQ-003)', () => {
    const response = buildCoverageGapResponse()
    const names = response.alternativeResources.map((r) => r.name)
    expect(names).toContain('Fastcase')
    expect(names).toContain('Casemaker')
  })

  it('gives every alternative resource a non-empty description', () => {
    const response = buildCoverageGapResponse()
    expect(response.alternativeResources.length).toBeGreaterThan(0)
    for (const resource of response.alternativeResources) {
      expect(resource.description.trim().length).toBeGreaterThan(0)
    }
  })
})
