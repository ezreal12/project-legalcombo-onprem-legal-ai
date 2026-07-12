import { contextBridge, ipcRenderer } from 'electron'
import {
  DISCLAIMER_GET_CHANNEL,
  DISCLAIMER_ACKNOWLEDGE_CHANNEL,
} from '../shared/disclaimerIpcChannels'
import {
  INSTALL_HARDWARE_DETECT_CHANNEL,
  INSTALL_VERIFY_MODEL_CHANNEL,
} from '../shared/installHardwareIpcChannels'
import { ERROR_LOG_RENDERER_CHANNEL, REPORT_CREATE_CHANNEL } from '../shared/errorLog/channels'
import {
  RECOVERY_STATUS_CHANNEL,
  RECOVERY_ISSUE_CHANNEL,
  RECOVERY_SUBMIT_CHANNEL,
  RECOVERY_UNLOCK_CHANNEL,
} from '../shared/recoveryIpcChannels'
import {
  MATTER_CREATE_CHANNEL,
  MATTER_LIST_CHANNEL,
  MATTER_DELETE_CHANNEL,
} from '../shared/matterIpcChannels'
import {
  CORPUS_GET_STATE_CHANNEL,
  CORPUS_START_CHANNEL,
  CORPUS_RETRY_CHANNEL,
  CORPUS_PROGRESS_CHANNEL,
  type CorpusProgress,
} from '../shared/corpusIpcChannels'
import {
  MATTER_DOC_UPLOAD_CHANNEL,
  MATTER_DOC_LIST_CHANNEL,
} from '../shared/matterDocumentIpcChannels'
import {
  RESEARCH_ASK_CHANNEL,
  RESEARCH_ABORT_CHANNEL,
  RESEARCH_PROGRESS_CHANNEL,
  type ResearchProgress,
} from '../shared/researchIpcChannels'
import { AUDIT_CHECKPOINT_PUBLIC_KEY_CHANNEL } from '../shared/auditCheckpointIpcChannels'
import { AUDIT_SEARCH_CHANNEL } from '../shared/auditSearchIpcChannels'
import { AUDIT_EXPORT_CHANNEL, type AuditExportFormat } from '../shared/auditExportIpcChannels'
import type { AuditSearchFilter } from '../shared/audit/auditSearch'

/** Minimal, safe bridge that keeps contextIsolation meaningful. Expanded in later tasks. */
contextBridge.exposeInMainWorld('appShell', {
  ready: true,
  disclaimer: {
    get: () => ipcRenderer.invoke(DISCLAIMER_GET_CHANNEL),
    acknowledge: () => ipcRenderer.invoke(DISCLAIMER_ACKNOWLEDGE_CHANNEL),
  },
  install: {
    detectHardware: () => ipcRenderer.invoke(INSTALL_HARDWARE_DETECT_CHANNEL),
    // Install-wizard step ②: confirm the bundled answer + embedding GGUFs are on disk.
    verifyModel: () => ipcRenderer.invoke(INSTALL_VERIFY_MODEL_CHANNEL),
  },
  errorLog: {
    // Fire-and-forget: forward a renderer-side error for whitelisted logging in main.
    reportError: (event: { level: 'error'; message: string; stack: string | null }) =>
      ipcRenderer.send(ERROR_LOG_RENDERER_CHANNEL, event),
    // Build the local support zip and reveal it; resolves with the outcome for aria-live.
    createReport: () => ipcRenderer.invoke(REPORT_CREATE_CHANNEL),
  },
  recovery: {
    status: () => ipcRenderer.invoke(RECOVERY_STATUS_CHANNEL),
    issue: () => ipcRenderer.invoke(RECOVERY_ISSUE_CHANNEL),
    submit: (code: string) => ipcRenderer.invoke(RECOVERY_SUBMIT_CHANNEL, code),
    // Boot-time disaster recovery (DR-004 slot ②): unlike `submit`, success here
    // actually resumes the app into a running encryption core.
    unlock: (code: string) => ipcRenderer.invoke(RECOVERY_UNLOCK_CHANNEL, code),
  },
  matter: {
    create: (title: string) => ipcRenderer.invoke(MATTER_CREATE_CHANNEL, title),
    list: () => ipcRenderer.invoke(MATTER_LIST_CHANNEL),
    delete: (matterId: string) => ipcRenderer.invoke(MATTER_DELETE_CHANNEL, matterId),
  },
  corpus: {
    getState: () => ipcRenderer.invoke(CORPUS_GET_STATE_CHANNEL),
    start: () => ipcRenderer.invoke(CORPUS_START_CHANNEL),
    retry: () => ipcRenderer.invoke(CORPUS_RETRY_CHANNEL),
    // The app's only push channel: subscribe to the main→renderer progress stream and
    // return an unsubscribe so the renderer hook can detach on unmount (no leaked listeners).
    onProgress: (listener: (progress: CorpusProgress) => void) => {
      const handler = (_event: unknown, progress: CorpusProgress): void => listener(progress)
      ipcRenderer.on(CORPUS_PROGRESS_CHANNEL, handler)
      return () => ipcRenderer.removeListener(CORPUS_PROGRESS_CHANNEL, handler)
    },
  },
  matterDoc: {
    // Uploads are processed entirely locally in the main process (TASK-021):
    // parse → encrypt → index. The renderer only ships the file bytes over IPC.
    upload: (input: { matterId: string; filename: string; bytes: ArrayBuffer }) =>
      ipcRenderer.invoke(MATTER_DOC_UPLOAD_CHANNEL, input),
    list: (matterId: string) => ipcRenderer.invoke(MATTER_DOC_LIST_CHANNEL, matterId),
  },
  research: {
    // The research Q&A pipeline (search → LLM generation → citation verification)
    // runs ENTIRELY in the main process (TASK-016). The renderer only sends the
    // question + a correlation id and consumes the push progress stream — it never
    // touches the LLM. `ask`/`abort` are fire-and-forget acks; results stream back
    // over the `research:progress` push channel.
    ask: (question: string, requestId: string) =>
      ipcRenderer.invoke(RESEARCH_ASK_CHANNEL, question, requestId),
    abort: (requestId: string) => ipcRenderer.invoke(RESEARCH_ABORT_CHANNEL, requestId),
    onProgress: (listener: (progress: ResearchProgress) => void) => {
      const handler = (_event: unknown, progress: ResearchProgress): void => listener(progress)
      ipcRenderer.on(RESEARCH_PROGRESS_CHANNEL, handler)
      return () => ipcRenderer.removeListener(RESEARCH_PROGRESS_CHANNEL, handler)
    },
  },
  auditCheckpoint: {
    // Read-only: the current checkpoint-signing public key (TASK-018 / DR-005),
    // for in-app display and future export-file embedding (TASK-019). Never
    // exposes the private key.
    getPublicKey: () => ipcRenderer.invoke(AUDIT_CHECKPOINT_PUBLIC_KEY_CHANNEL),
  },
  auditLog: {
    // Search + verifiable export (TASK-019 / DR-005). Both run entirely in
    // the main process — the renderer only sends a filter and consumes the
    // result / outcome.
    search: (filter: AuditSearchFilter) => ipcRenderer.invoke(AUDIT_SEARCH_CHANNEL, filter),
    export: (filter: AuditSearchFilter, format: AuditExportFormat) =>
      ipcRenderer.invoke(AUDIT_EXPORT_CHANNEL, { filter, format }),
  },
})
