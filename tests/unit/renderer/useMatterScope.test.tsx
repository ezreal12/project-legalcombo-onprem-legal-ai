// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useMatterScope } from '../../../src/renderer/src/hooks/useMatterScope'

describe('useMatterScope', () => {
  it('starts corpus-only (no matter selected) by default', () => {
    const { result } = renderHook(() => useMatterScope())
    expect(result.current.selectedMatterId).toBeUndefined()
  })

  it('honors an initial matter when provided', () => {
    const { result } = renderHook(() => useMatterScope('m1'))
    expect(result.current.selectedMatterId).toBe('m1')
  })

  it('selects a matter and clears back to corpus-only', () => {
    const { result } = renderHook(() => useMatterScope())

    act(() => result.current.selectMatter('m2'))
    expect(result.current.selectedMatterId).toBe('m2')

    act(() => result.current.selectMatter(undefined))
    expect(result.current.selectedMatterId).toBeUndefined()
  })
})
