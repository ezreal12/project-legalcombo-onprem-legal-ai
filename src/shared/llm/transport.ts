// Process-agnostic message transport contract. Abstracts the MessagePort so the
// main <-> utility wiring is testable in-memory (a linked fake pair) without
// spawning a real utilityProcess. Concrete implementations wrap Electron's
// MessagePortMain on each side.

export interface Transport {
  post(message: unknown): void
  onMessage(handler: (message: unknown) => void): void
  /** Fired when the other end disconnects (process exit/crash or explicit close()). */
  onClose(handler: () => void): void
  close(): void
}
