import type { DisclaimerState } from '../shared/disclaimerConfig'
import type {
  RecoveryStatus,
  RecoveryIssueResult,
  RecoverySubmitResult,
  RecoveryUnlockResult,
} from '../shared/recoveryIpcChannels'

export interface DisclaimerApi {
  readonly get: () => Promise<DisclaimerState>
  readonly acknowledge: () => Promise<DisclaimerState>
}

export interface RecoveryApi {
  readonly status: () => Promise<RecoveryStatus>
  readonly issue: () => Promise<RecoveryIssueResult>
  readonly submit: (code: string) => Promise<RecoverySubmitResult>
  /** Boot-time disaster recovery: success resumes the app with the recovered DEK. */
  readonly unlock: (code: string) => Promise<RecoveryUnlockResult>
}

export interface AppShellApi {
  readonly ready: boolean
  readonly disclaimer: DisclaimerApi
  readonly recovery: RecoveryApi
}

declare global {
  interface Window {
    appShell: AppShellApi
  }
}
