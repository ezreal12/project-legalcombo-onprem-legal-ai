import type { DisclaimerState } from '../shared/disclaimerConfig'
import type { InstallHardwareReport } from '../shared/llm/installHardware'

export interface DisclaimerApi {
  readonly get: () => Promise<DisclaimerState>
  readonly acknowledge: () => Promise<DisclaimerState>
}

export interface InstallApi {
  readonly detectHardware: () => Promise<InstallHardwareReport>
}

export interface AppShellApi {
  readonly ready: boolean
  readonly disclaimer: DisclaimerApi
  readonly install: InstallApi
}

declare global {
  interface Window {
    appShell: AppShellApi
  }
}
