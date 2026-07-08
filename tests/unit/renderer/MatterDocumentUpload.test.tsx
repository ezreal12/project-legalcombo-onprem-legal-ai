// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MatterDocumentUpload } from '../../../src/renderer/src/components/MatterDocumentUpload'
import type { MatterDocumentRecord } from '../../../src/shared/matterDocs/matterDocument'

const RECORD: MatterDocumentRecord = {
  documentId: 'doc-1',
  matterId: 'm1',
  originalName: 'brief.pdf',
  mime: 'application/pdf',
  sha256: 'a'.repeat(64),
  chunkCount: 3,
  createdAt: '2026-07-08T00:00:00.000Z',
}

let upload: ReturnType<typeof vi.fn>

function mockAppShell(): void {
  upload = vi.fn().mockResolvedValue(RECORD)
  ;(window as unknown as { appShell: unknown }).appShell = {
    ready: true,
    matterDoc: { upload, list: vi.fn().mockResolvedValue([]) },
  }
}

function pdfFile(name = 'brief.pdf'): File {
  return new File([new Uint8Array([1, 2, 3, 4])], name, { type: 'application/pdf' })
}

describe('MatterDocumentUpload (accessibility + local upload)', () => {
  beforeEach(() => {
    mockAppShell()
  })

  it('exposes a keyboard-focusable, labeled file picker alongside the drop zone', async () => {
    const user = userEvent.setup()
    render(<MatterDocumentUpload matterId="m1" />)

    const input = screen.getByLabelText(/파일 선택/)
    expect(input).toHaveAttribute('type', 'file')
    expect(input).toHaveAttribute('accept', expect.stringContaining('.pdf'))
    expect(input.getAttribute('accept')).toContain('.docx')

    // Keyboard reachable: tabbing lands on the file input (no mouse needed).
    await user.tab()
    expect(input).toHaveFocus()
  })

  it('completes an upload selected with the keyboard and announces success via aria-live (AC#4)', async () => {
    const user = userEvent.setup()
    const onUploaded = vi.fn()
    render(<MatterDocumentUpload matterId="m1" onUploaded={onUploaded} />)

    const input = screen.getByLabelText(/파일 선택/)
    await user.tab()
    expect(input).toHaveFocus()

    // Selecting a file via the (keyboard-focused) input triggers the local upload.
    await user.upload(input, pdfFile())

    await waitFor(() => expect(upload).toHaveBeenCalledTimes(1))
    const arg = upload.mock.calls[0][0]
    expect(arg.matterId).toBe('m1')
    expect(arg.filename).toBe('brief.pdf')
    expect(arg.bytes).toBeInstanceOf(ArrayBuffer)

    const status = screen.getByTestId('matter-doc-upload-status')
    expect(status).toHaveAttribute('aria-live', 'polite')
    await waitFor(() => expect(status).toHaveTextContent(/완료/))
    expect(onUploaded).toHaveBeenCalledWith(RECORD)
  })

  it('announces a failure via aria-live when the upload is rejected', async () => {
    const user = userEvent.setup()
    upload.mockRejectedValueOnce(new Error('지원하지 않는 형식입니다'))
    render(<MatterDocumentUpload matterId="m1" />)

    await user.upload(screen.getByLabelText(/파일 선택/), pdfFile('bad.pdf'))

    const status = screen.getByTestId('matter-doc-upload-status')
    await waitFor(() => expect(status).toHaveTextContent(/실패/))
    expect(status).toHaveTextContent('지원하지 않는 형식입니다')
  })
})
