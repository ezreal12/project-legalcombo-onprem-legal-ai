// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AuditLogSearch } from '../../../src/renderer/src/components/AuditLogSearch'
import type { AuditLogEntry } from '../../../src/shared/audit/auditSearch'

function entry(): AuditLogEntry {
  return {
    entryId: 1,
    userId: 'local-user',
    matterId: null,
    timestamp: '2026-07-01T00:00:00.000Z',
    queryText: 'q',
    retrievedSources: [],
    responseText: 'r',
    coverageGap: false,
    prevHash: 'p',
    entryHash: 'h',
  }
}

let search: ReturnType<typeof vi.fn>
let exportFn: ReturnType<typeof vi.fn>

beforeEach(() => {
  search = vi.fn().mockResolvedValue({ entries: [] })
  exportFn = vi.fn().mockResolvedValue({ ok: true, entryCount: 1 })
  ;(window as unknown as { appShell: unknown }).appShell = {
    auditLog: { search, export: exportFn },
  }
})

afterEach(() => {
  delete (window as unknown as { appShell?: unknown }).appShell
})

describe('audit-log search & export accessibility & keyboard-only flow', () => {
  it('reaches every filter input and the search button via Tab alone, and submits with Enter', async () => {
    const user = userEvent.setup()
    render(<AuditLogSearch />)

    await user.tab()
    expect(screen.getByLabelText('매터 ID')).toHaveFocus()
    await user.tab()
    expect(screen.getByLabelText('시작일')).toHaveFocus()
    await user.tab()
    expect(screen.getByLabelText('종료일')).toHaveFocus()
    await user.tab()
    expect(screen.getByLabelText('커버리지갭만 보기')).toHaveFocus()
    await user.tab()
    expect(screen.getByTestId('audit-search-button')).toHaveFocus()

    await user.keyboard('{Enter}')
    expect(search).toHaveBeenCalledTimes(1)
  })

  it('announces the in-flight "검색 중" state before the search resolves', async () => {
    let resolveSearch!: (value: { entries: AuditLogEntry[] }) => void
    search.mockReturnValueOnce(new Promise((resolve) => (resolveSearch = resolve)))
    const user = userEvent.setup()
    render(<AuditLogSearch />)

    await user.click(screen.getByTestId('audit-search-button'))
    expect(screen.getByTestId('audit-search-status')).toHaveTextContent('검색 중')

    await act(async () => {
      resolveSearch({ entries: [entry()] })
    })
    expect(await screen.findByText(/1건/)).toBeInTheDocument()
  })

  it('the result-count status region is a polite live region that updates on search', async () => {
    search.mockResolvedValueOnce({ entries: [entry()] })
    const user = userEvent.setup()
    render(<AuditLogSearch />)

    const status = screen.getByTestId('audit-search-status')
    expect(status).toHaveAttribute('aria-live', 'polite')
    expect(status).toHaveTextContent('')

    await user.click(screen.getByTestId('audit-search-button'))
    expect(await screen.findByText(/1건/)).toBeInTheDocument()
    expect(status).toHaveTextContent('1건')
  })

  it('announces the empty-result state in the same live region', async () => {
    const user = userEvent.setup()
    render(<AuditLogSearch />)

    await user.click(screen.getByTestId('audit-search-button'))

    expect(await screen.findByTestId('audit-search-status')).toHaveTextContent('결과가 없습니다')
  })

  it('the export button is keyboard-operable (Space activates it) once results exist', async () => {
    search.mockResolvedValueOnce({ entries: [entry()] })
    const user = userEvent.setup()
    render(<AuditLogSearch />)

    await user.click(screen.getByTestId('audit-search-button'))
    await screen.findByText(/1건/)

    const exportButton = screen.getByTestId('audit-export-button')
    exportButton.focus()
    expect(exportButton).toHaveFocus()
    await user.keyboard(' ')

    expect(exportFn).toHaveBeenCalledTimes(1)
    expect(await screen.findByTestId('audit-export-status')).toHaveTextContent('완료')
  })
})
