// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MatterScopeSelector } from '../../../src/renderer/src/components/MatterScopeSelector'
import type { MatterRecord } from '../../../src/shared/matter/matter'

const MATTERS: MatterRecord[] = [
  { matterId: 'm1', title: 'Acme v. Globex', createdAt: '2026-07-08T00:00:00.000Z' },
  { matterId: 'm2', title: 'Doe Estate', createdAt: '2026-07-08T00:00:00.000Z' },
]

function setup(selectedMatterId: string | undefined) {
  const onChange = vi.fn()
  render(<MatterScopeSelector matters={MATTERS} selectedMatterId={selectedMatterId} onChange={onChange} />)
  return { onChange }
}

describe('MatterScopeSelector (query-scope matter picker)', () => {
  it('exposes an accessibly-named combobox for choosing the query-scope matter', () => {
    setup(undefined)
    // Named via aria-label / associated text, not just visually.
    const select = screen.getByRole('combobox', { name: /질의 범위/ })
    expect(select).toHaveAccessibleName()
  })

  it('offers an explicit "no matter (corpus only)" default option and selects it when nothing is chosen', () => {
    setup(undefined)
    const select = screen.getByRole('combobox', { name: /질의 범위/ }) as HTMLSelectElement
    // The default option is present and is the current value.
    expect(screen.getByRole('option', { name: /매터 미선택/ })).toBeInTheDocument()
    expect(select.value).toBe('')
  })

  it('announces the current scope as screen-reader text — corpus-only when no matter is selected', () => {
    setup(undefined)
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent(/판례.?법령/)
  })

  it('announces the selected matter by name in live-region text (not colour alone)', () => {
    setup('m1')
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent(/Acme v\. Globex/)
    // And the live region updates politely.
    expect(status).toHaveAttribute('aria-live', 'polite')
  })

  it('is keyboard-operable: tab focuses it and choosing a matter emits its id', async () => {
    const user = userEvent.setup()
    const { onChange } = setup(undefined)

    await user.tab()
    const select = screen.getByRole('combobox', { name: /질의 범위/ })
    expect(select).toHaveFocus()

    await user.selectOptions(select, 'm2')
    expect(onChange).toHaveBeenCalledWith('m2')
  })

  it('emits undefined (not the empty string) when the user returns to the corpus-only option', async () => {
    const user = userEvent.setup()
    const { onChange } = setup('m1')

    const select = screen.getByRole('combobox', { name: /질의 범위/ })
    await user.selectOptions(select, '')
    expect(onChange).toHaveBeenCalledWith(undefined)
  })
})
