// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MatterWorkspace } from '../../../src/renderer/src/components/MatterWorkspace'
import type { MatterRecord } from '../../../src/shared/matter/matter'

const MATTER: MatterRecord = { matterId: 'm1', title: 'Acme v. Globex', createdAt: '2026-07-08T00:00:00.000Z' }

let list: ReturnType<typeof vi.fn>
let create: ReturnType<typeof vi.fn>

function mockAppShell(matters: MatterRecord[]): void {
  list = vi.fn().mockResolvedValue(matters)
  create = vi.fn().mockResolvedValue({ matterId: 'm2', title: 'New Matter', createdAt: 'x' })
  ;(window as unknown as { appShell: unknown }).appShell = {
    ready: true,
    matter: { create, list, delete: vi.fn() },
    matterDoc: { upload: vi.fn(), list: vi.fn().mockResolvedValue([]) },
  }
}

describe('MatterWorkspace (minimal matter selection + upload host)', () => {
  beforeEach(() => {
    mockAppShell([MATTER])
  })

  it('loads matters and renders the upload control for the selected matter', async () => {
    render(<MatterWorkspace />)
    await waitFor(() => expect(list).toHaveBeenCalled())
    // The selected matter's title is shown (as the heading) and the upload
    // file-picker is present.
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: /Acme v\. Globex/ })).toBeInTheDocument(),
    )
    expect(screen.getByLabelText(/파일 선택/)).toBeInTheDocument()
  })

  it('shows the query-scope selector, defaulting to corpus-only (판례·법령), once matters load', async () => {
    render(<MatterWorkspace />)
    await waitFor(() => expect(list).toHaveBeenCalled())

    const scope = await screen.findByRole('combobox', { name: /질의 범위/ })
    expect(scope).toBeInTheDocument()
    // Default scope is corpus-only, stated as text for screen readers.
    const banner = screen.getByRole('region', { name: /질의 범위/ })
    expect(within(banner).getByRole('status')).toHaveTextContent(/판례.?법령만/)
  })

  it('scopes a query to a selected matter and announces it as text', async () => {
    const user = userEvent.setup()
    render(<MatterWorkspace />)
    await waitFor(() => expect(list).toHaveBeenCalled())

    const scope = await screen.findByRole('combobox', { name: /질의 범위/ })
    await user.selectOptions(scope, 'm1')
    const banner = screen.getByRole('region', { name: /질의 범위/ })
    expect(within(banner).getByRole('status')).toHaveTextContent(/Acme v\. Globex/)
  })

  it('offers to create a matter when none exist yet', async () => {
    mockAppShell([])
    const user = userEvent.setup()
    render(<MatterWorkspace />)

    await waitFor(() => expect(list).toHaveBeenCalled())
    const createButton = await screen.findByRole('button', { name: /매터 만들기/ })
    await user.click(createButton)
    await waitFor(() => expect(create).toHaveBeenCalled())
    // After creation, the upload control becomes available.
    await waitFor(() => expect(screen.getByLabelText(/파일 선택/)).toBeInTheDocument())
  })
})
