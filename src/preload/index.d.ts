import type { DisclaimerState } from '../shared/disclaimerConfig'
import type { InstallHardwareReport } from '../shared/llm/installHardware'
import type { ModelVerificationResult } from '../shared/llm/bundledModelVerification'
import type {
  RecoveryStatus,
  RecoveryIssueResult,
  RecoverySubmitResult,
  RecoveryUnlockResult,
} from '../shared/recoveryIpcChannels'
import type { MatterRecord, MatterDeleteResult } from '../shared/matter/matter'
import type { CorpusProgress, CorpusState, CorpusStartAck } from '../shared/corpusIpcChannels'
import type { MatterDocumentRecord } from '../shared/matterDocs/matterDocument'
import type {
  ResearchProgress,
  ResearchAskAck,
  ResearchAbortAck,
} from '../shared/researchIpcChannels'
import type { AuditCheckpointPublicKeyResult } from '../shared/auditCheckpointIpcChannels'
import type { AuditSearchFilter } from '../shared/audit/auditSearch'
import type { AuditSearchResult } from '../shared/auditSearchIpcChannels'
import type { AuditExportFormat, AuditExportResult } from '../shared/auditExportIpcChannels'

export interface DisclaimerApi {
  readonly get: () => Promise<DisclaimerState>
  readonly acknowledge: () => Promise<DisclaimerState>
}

export interface InstallApi {
  readonly detectHardware: () => Promise<InstallHardwareReport>
  readonly verifyModel: () => Promise<ModelVerificationResult>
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

export interface CorpusApi {
  readonly getState: () => Promise<CorpusState>
  readonly start: () => Promise<CorpusStartAck>
  readonly retry: () => Promise<CorpusStartAck>
  /** Subscribe to the push progress stream; returns an unsubscribe function. */
  readonly onProgress: (listener: (progress: CorpusProgress) => void) => () => void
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

export interface ResearchApi {
  readonly ask: (question: string, requestId: string) => Promise<ResearchAskAck>
  readonly abort: (requestId: string) => Promise<ResearchAbortAck>
  /** Subscribe to the push progress stream; returns an unsubscribe function. */
  readonly onProgress: (listener: (progress: ResearchProgress) => void) => () => void
}

export interface AuditCheckpointApi {
  /** Read-only: the current checkpoint-signing public key. Never exposes the private key. */
  readonly getPublicKey: () => Promise<AuditCheckpointPublicKeyResult>
}

export interface AuditLogApi {
  /** Search the audit log by matter/date-range/coverage-gap (TASK-019 / DR-005). */
  readonly search: (filter: AuditSearchFilter) => Promise<AuditSearchResult>
  /** Re-runs the search server-side and writes a verifiable PDF/CSV export bundle, revealing it in the OS file manager. */
  readonly export: (filter: AuditSearchFilter, format: AuditExportFormat) => Promise<AuditExportResult>
}

export interface AppShellApi {
  readonly ready: boolean
  readonly disclaimer: DisclaimerApi
  readonly install: InstallApi
  readonly errorLog: ErrorLogApi
  readonly recovery: RecoveryApi
  readonly matter: MatterApi
  readonly corpus: CorpusApi
  readonly matterDoc: MatterDocApi
  readonly research: ResearchApi
  readonly auditCheckpoint: AuditCheckpointApi
  readonly auditLog: AuditLogApi
}

declare global {
  interface Window {
    appShell: AppShellApi
  }
}
