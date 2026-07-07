import type { DisclaimerState } from '../shared/disclaimerConfig'

export interface DisclaimerApi {
  readonly get: () => Promise<DisclaimerState>
  readonly acknowledge: () => Promise<DisclaimerState>
}

export interface AppShellApi {
  readonly ready: boolean
  readonly disclaimer: DisclaimerApi
}

declare global {
  interface Window {
    appShell: AppShellApi
  }
}
