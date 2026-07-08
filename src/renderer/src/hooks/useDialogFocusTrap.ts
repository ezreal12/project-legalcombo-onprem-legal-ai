import { useEffect, useRef, type KeyboardEvent, type RefObject } from 'react'

export interface DialogFocusTrap<T extends HTMLElement> {
  /** Attach to the dialog's outermost element (the one with role="dialog"). */
  readonly dialogRef: RefObject<T>
  /** Attach to the same element's onKeyDown. */
  readonly handleKeyDown: (event: KeyboardEvent<T>) => void
}

/**
 * Shared accessible-modal contract (matches DisclaimerModal.tsx, the
 * established pattern in this codebase): captures the pre-open focused element
 * on mount and restores it on unmount, and traps Tab/Shift+Tab within the
 * dialog's focusable elements so keyboard focus can never escape to content
 * behind an `aria-modal="true"` dialog while it is open.
 */
export function useDialogFocusTrap<T extends HTMLElement>(): DialogFocusTrap<T> {
  const dialogRef = useRef<T>(null)

  useEffect(() => {
    const origin = document.activeElement as HTMLElement | null
    return () => origin?.focus?.()
  }, [])

  function handleKeyDown(event: KeyboardEvent<T>): void {
    if (event.key !== 'Tab') return
    const focusables = dialogRef.current?.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    )
    if (!focusables || focusables.length === 0) return

    const first = focusables[0]
    const last = focusables[focusables.length - 1]
    const activeEl = document.activeElement

    if (event.shiftKey && activeEl === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && activeEl === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return { dialogRef, handleKeyDown }
}
