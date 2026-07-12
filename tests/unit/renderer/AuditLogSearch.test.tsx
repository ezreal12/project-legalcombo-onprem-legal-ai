// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AuditLogSearch } from '../../../src/renderer/src/components/AuditLogSearch'
import type { AuditLogEntry } from '../../../src/shared/audit/auditSearch'

function entry(overrides: Partial<AuditLogEntry> = {}): AuditLogEntry {
  return {
    entryId: 1,
    userId: 'local-user',
    matterId: null,
    timestamp: '2026-07-01T00:00:00.000Z',
    queryText: 'is a voluntary act required?',
    retrievedSources: [],
    responseText: 'yes',
    coverageGap: false,
    prevHash: 'p',
    entryHash: 'h',
    ...overrides,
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

describe('AuditLogSearch', () => {
  it('submits the matter/date/coverage-gap filter and renders the results', async () => {
    search.mockResolvedValueOnce({ entries: [entry()] })
    const user = userEvent.setup()
    render(<AuditLogSearch />)

    await user.type(screen.getByLabelText('매터 ID'), 'matter-1')
    await user.type(screen.getByLabelText('시작일'), '2026-01-01')
    await user.type(screen.getByLabelText('종료일'), '2026-12-31')
    await user.click(screen.getByLabelText('커버리지갭만 보기'))
    await user.click(screen.getByTestId('audit-search-button'))

    expect(search).toHaveBeenCalledWith({
      matterId: 'matter-1',
      dateFrom: '2026-01-01T00:00:00.000Z',
      dateTo: '2026-12-31T23:59:59.999Z',
      coverageGapOnly: true,
    })
    expect(await screen.findByText(/1건/)).toBeInTheDocument()
    expect(screen.getByText('is a voluntary act required?')).toBeInTheDocument()
  })

  it('omits an empty matterId from the filter rather than sending an empty string', async () => {
    const user = userEvent.setup()
    render(<AuditLogSearch />)

    await user.click(screen.getByTestId('audit-search-button'))

    expect(search).toHaveBeenCalledWith({})
  })

  it('announces the empty-result state distinctly (AC: 빈결과 안내)', async () => {
    const user = userEvent.setup()
    render(<AuditLogSearch />)

    await user.click(screen.getByTestId('audit-search-button'))

    expect(await screen.findByTestId('audit-search-status')).toHaveTextContent('검색 결과가 없습니다')
  })

  it('announces a search failure', async () => {
    search.mockRejectedValueOnce(new Error('db down'))
    const user = userEvent.setup()
    render(<AuditLogSearch />)

    await user.click(screen.getByTestId('audit-search-button'))

    expect(await screen.findByText(/db down/)).toBeInTheDocument()
  })

  it('disables the export button (via aria-disabled, not hidden) when there are zero results', async () => {
    const user = userEvent.setup()
    render(<AuditLogSearch />)
    await user.click(screen.getByTestId('audit-search-button'))
    await screen.findByTestId('audit-search-status')

    const exportButton = screen.getByTestId('audit-export-button')
    expect(exportButton).toBeInTheDocument()
    expect(exportButton).toHaveAttribute('aria-disabled', 'true')

    await user.click(exportButton)
    expect(exportFn).not.toHaveBeenCalled()
  })

  it('exports the current filter with the selected format and announces success', async () => {
    search.mockResolvedValueOnce({ entries: [entry()] })
    const user = userEvent.setup()
    render(<AuditLogSearch />)

    await user.click(screen.getByTestId('audit-search-button'))
    await screen.findByText(/1건/)

    await user.click(screen.getByLabelText('CSV'))
    await user.click(screen.getByTestId('audit-export-button'))

    expect(exportFn).toHaveBeenCalledWith({}, 'csv')
    expect(await screen.findByText(/완료/)).toBeInTheDocument()
  })

  it('never renders legal-evidence wording and shows the 복기·참고용 notice', () => {
    render(<AuditLogSearch />)

    expect(screen.getByTestId('audit-positioning-notice')).toHaveTextContent('복기')
    expect(document.body.textContent).not.toMatch(/법적\s*증거|증빙자료|증거능력/)
  })
})
