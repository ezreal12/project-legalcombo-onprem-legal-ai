import type { DisclaimerState } from '../shared/disclaimerConfig'

export interface DisclaimerApi {
  readonly get: () => Promise<DisclaimerState>
  readonly acknowledge: () => Promise<DisclaimerState>
}

export interface RendererErrorPayload {
  readonly level: 'error'
  readonly message: string
  readonly stack: string | null
}

export interface ReportOutcome {
  readonly ok: boolean
  readonly error?: string
}

export interface ErrorLogApi {
  readonly reportError: (event: RendererErrorPayload) => void
  readonly createReport: () => Promise<ReportOutcome>
}

export interface AppShellApi {
  readonly ready: boolean
  readonly disclaimer: DisclaimerApi
  readonly errorLog: ErrorLogApi
}

declare global {
  interface Window {
    appShell: AppShellApi
  }
}
