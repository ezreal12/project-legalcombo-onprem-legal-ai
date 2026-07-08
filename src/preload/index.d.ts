import type { DisclaimerState } from '../shared/disclaimerConfig'
import type { InstallHardwareReport } from '../shared/llm/installHardware'
import type {
  RecoveryStatus,
  RecoveryIssueResult,
  RecoverySubmitResult,
  RecoveryUnlockResult,
} from '../shared/recoveryIpcChannels'
import type { MatterRecord, MatterDeleteResult } from '../shared/matter/matter'
import type { MatterDocumentRecord } from '../shared/matterDocs/matterDocument'

export interface DisclaimerApi {
  readonly get: () => Promise<DisclaimerState>
  readonly acknowledge: () => Promise<DisclaimerState>
}

export interface InstallApi {
  readonly detectHardware: () => Promise<InstallHardwareReport>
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

export interface RecoveryApi {
  readonly status: () => Promise<RecoveryStatus>
  readonly issue: () => Promise<RecoveryIssueResult>
  readonly submit: (code: string) => Promise<RecoverySubmitResult>
  /** Boot-time disaster recovery: success resumes the app with the recovered DEK. */
  readonly unlock: (code: string) => Promise<RecoveryUnlockResult>
}

export interface MatterApi {
  readonly create: (title: string) => Promise<MatterRecord>
  readonly list: () => Promise<MatterRecord[]>
  readonly delete: (matterId: string) => Promise<MatterDeleteResult>
}

export interface MatterDocumentUploadInput {
  readonly matterId: string
  readonly filename: string
  readonly bytes: ArrayBuffer
}

export interface MatterDocApi {
  readonly upload: (input: MatterDocumentUploadInput) => Promise<MatterDocumentRecord>
  readonly list: (matterId: string) => Promise<MatterDocumentRecord[]>
}

export interface AppShellApi {
  readonly ready: boolean
  readonly disclaimer: DisclaimerApi
  readonly install: InstallApi
  readonly errorLog: ErrorLogApi
  readonly recovery: RecoveryApi
  readonly matter: MatterApi
  readonly matterDoc: MatterDocApi
}

declare global {
  interface Window {
    appShell: AppShellApi
  }
}
