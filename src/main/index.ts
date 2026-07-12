import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { join, dirname } from 'node:path'
import { readFileSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { createMainWindowOptions } from '../shared/windowConfig'
import { resolveRendererTarget } from '../shared/rendererTarget'
import { registerDisclaimerIpc } from './ipc/disclaimerIpc'
import { registerInstallHardwareIpc } from './ipc/installHardwareIpc'
import { registerErrorLogIpc } from './ipc/errorLogIpc'
import { registerRecoveryIpc } from './ipc/recoveryIpc'
import { registerRecoveryUnlockIpc } from './ipc/recoveryUnlockIpc'
import { registerMatterIpc } from './ipc/matterIpc'
import { registerCorpusIpc } from './ipc/corpusIpc'
import { registerResearchIpc } from './ipc/researchIpc'
import { resolveCorpusPaths } from './corpus/corpusPaths'
import { readCorpusFreshness } from './corpus/corpusFreshnessStore'
import { createCorpusRun } from './corpus/corpusInstallTransportFactory'
import { resolveModelsDir } from './llm/modelsDir'
import { resolveSnapshotDate } from './ingestion/caselaw/bulkFiles'
import { CORPUS_PROGRESS_CHANNEL } from '../shared/corpusIpcChannels'
import { RESEARCH_PROGRESS_CHANNEL } from '../shared/researchIpcChannels'
import { CorpusRetriever, nodeLanceBinding, nodeIndexFs } from './rag/index'
import { SearchOrchestrator } from './rag/search'
import { readCoverageGapConfig } from './rag/coverage'
import {
  ResearchOrchestrator,
  createLlmAnswerGeneration,
  createLlmCorpusEmbedder,
} from './rag/orchestrator'
import {
  createSqliteAuditLogWriter,
  startCheckpointScheduler,
  createCheckpoint,
  type CheckpointScheduler,
} from './audit'
import { registerAuditCheckpointIpc } from './ipc/auditCheckpointIpc'
import { registerAuditSearchIpc } from './ipc/auditSearchIpc'
import { registerAuditExportIpc } from './ipc/auditExportIpc'
import { searchAuditLog } from './audit/searchAuditLog'
import { buildAuditExportBundle } from './audit/buildAuditExportBundle'
import { resolveAuditFontPath } from './audit/auditFont'
import { registerMatterDocumentIpc } from './ipc/matterDocumentIpc'
import { MatterService } from './db/matterService'
import { MatterDocumentService } from './matterDocs/matterDocumentService'
import { createLlmDocumentEmbedder } from './matterDocs/llmDocumentEmbedder'
import { createLlmService } from './llm'
import { bootstrap, recoverEncryptionCore, RecoveryStoreError, type EncryptionCore } from './bootstrap'
import { isRecoveryIssued } from './crypto/recoveryService'
import { RECOVERY_UNLOCK_CHANNEL } from '../shared/recoveryIpcChannels'
import { ErrorLogger } from './errorLog/errorLogger'
import { readErrorLogContext } from './errorLog/context'
import { installMainErrorHandlers } from './errorLog/exceptionHandlers'
import { createReportBundle } from './errorLog/reportBundle'
import { errorToEvent } from '../shared/errorLog/record'

/** Held only so the DEK can be scrubbed from memory on shutdown. */
let encryptionCore: EncryptionCore | undefined

/** Held so its open per-matter connections can be closed on shutdown. */
let matterService: MatterService | undefined

/** Held so the periodic timer can be stopped on shutdown. */
let checkpointScheduler: CheckpointScheduler | undefined

/** How often to sign a new audit-log checkpoint while the app is running (TASK-018 / DR-005). */
const CHECKPOINT_INTERVAL_MS = 60 * 60 * 1000

/**
 * Idempotency guard for {@link startApp}. `window.appShell.recovery.unlock`
 * is exposed to every window for the lifetime of the boot-time recovery
 * screen; without this guard a stray or replayed unlock call that reaches
 * `startApp()` a second time would re-run `registerRecoveryIpc()`, and
 * Electron's `ipcMain.handle()` throws synchronously ("Attempted to register
 * a second handler") on the second registration of the same channel,
 * destabilizing the running process.
 */
let appStarted = false

/** Load the renderer, optionally flagged into a special mode via a query string. */
function loadRenderer(win: BrowserWindow, query?: Record<string, string>): void {
  const target = resolveRendererTarget({
    devServerUrl: process.env['ELECTRON_RENDERER_URL'],
    indexHtmlPath: join(__dirname, '../renderer/index.html'),
  })

  if (target.kind === 'url') {
    const url = query ? `${target.url}?${new URLSearchParams(query).toString()}` : target.url
    void win.loadURL(url)
  } else {
    void win.loadFile(target.path, query ? { query } : undefined)
  }
}

function createWindow(): BrowserWindow {
  const win = new BrowserWindow(
    createMainWindowOptions({ preloadPath: join(__dirname, '../preload/index.js') }),
  )
  win.on('ready-to-show', () => win.show())
  loadRenderer(win)
  return win
}

/**
 * Route the user into the recovery-code entry screen (DR-004 slot ②) instead of
 * quitting. The renderer is flagged with `?recovery=1` so it mounts the
 * disaster-recovery screen instead of the normal first-run/app UI.
 */
function createRecoveryWindow(): BrowserWindow {
  const win = new BrowserWindow(
    createMainWindowOptions({ preloadPath: join(__dirname, '../preload/index.js') }),
  )
  win.on('ready-to-show', () => win.show())
  loadRenderer(win, { recovery: '1' })
  return win
}

/** Finish startup once a verified encryption core (normal boot or recovered) is available. */
function startApp(core: EncryptionCore): void {
  if (appStarted) {
    // See the appStarted doc comment: this path should be unreachable once
    // the unlock handler is torn down after a successful recovery (below),
    // but guard anyway rather than crash the process. The unused core's DEK
    // is scrubbed rather than left for GC to reclaim.
    core.dek.fill(0)
    return
  }
  appStarted = true
  encryptionCore = core
  registerDisclaimerIpc()
  // Matter CRUD + per-matter encrypted sqlite-vec stores (TASK-020). Derives
  // per-matter subkeys from the live DEK; no new key material is persisted.
  matterService = new MatterService({
    userDataDir: app.getPath('userData'),
    dek: core.dek,
  })
  registerMatterIpc(ipcMain, matterService)
  // Matter document upload/parse/encrypt/index (TASK-021). The embedding model is
  // lazy-loaded on the first upload (createLlmDocumentEmbedder), so wiring it here
  // costs nothing until a document is actually uploaded. Blobs are encrypted with
  // a DEK-derived per-matter key; no new key material is persisted.
  const matterDocumentService = new MatterDocumentService({
    userDataDir: app.getPath('userData'),
    dek: core.dek,
    matterService,
    embedder: createLlmDocumentEmbedder(createLlmService()),
  })
  registerMatterDocumentIpc(ipcMain, matterDocumentService)
  // Recovery-code flow (DR-004 KEK slot ②). `getDek` reads the live DEK held in
  // the encryption core so the code can wrap it at issuance time.
  registerRecoveryIpc(ipcMain, {
    userDataDir: app.getPath('userData'),
    getDek: () => {
      if (!encryptionCore) throw new Error('encryption core is not initialized')
      return encryptionCore.dek
    },
  })
  // Ed25519-signed checkpoints of the audit-log hash chain (TASK-018 / DR-005):
  // periodically, and once more right before quit, so a checkpoint exists close
  // to whatever the log looked like at shutdown. `getDb` mirrors the same lazy
  // pattern as the audit-log writer above.
  checkpointScheduler = startCheckpointScheduler({
    getDb: () => {
      if (!encryptionCore) throw new Error('encryption core is not initialized')
      return encryptionCore.db
    },
    signer: core.checkpointSigner,
    intervalMs: CHECKPOINT_INTERVAL_MS,
  })
  app.on('before-quit', () => {
    checkpointScheduler?.createNow()
  })
  // Queryable public-key surface (DR-005 "공개키를 앱 내부에 동봉"): lets TASK-019
  // and any future verify/about screen read the current checkpoint public key.
  registerAuditCheckpointIpc(ipcMain, {
    getSigner: () => {
      if (!encryptionCore) throw new Error('encryption core is not initialized')
      return encryptionCore.checkpointSigner
    },
  })
  // Audit-log search + verifiable export UI (TASK-019 / DR-005). Both reuse
  // the same lazy `encryptionCore.db` closure the writer/checkpoint scheduler
  // above already use. Export re-runs the search server-side from the
  // submitted filter (never trusts a renderer round-tripped result set) and
  // calls the idempotent `createCheckpoint` so the bundled attestation always
  // covers the exported head, not a stale periodic checkpoint. The Korean
  // font for the PDF ledger (a small, committed asset — see
  // `resolveAuditFontPath`) is read lazily, only when an export actually
  // runs, not eagerly at startup.
  const searchAudit = (filter: Parameters<typeof searchAuditLog>[1]): ReturnType<typeof searchAuditLog> => {
    if (!encryptionCore) throw new Error('encryption core is not initialized')
    return searchAuditLog(encryptionCore.db, filter)
  }
  registerAuditSearchIpc(ipcMain, { search: searchAudit })
  registerAuditExportIpc(ipcMain, {
    search: searchAudit,
    ensureCheckpoint: () => {
      if (!encryptionCore) throw new Error('encryption core is not initialized')
      return createCheckpoint({
        getDb: () => {
          if (!encryptionCore) throw new Error('encryption core is not initialized')
          return encryptionCore.db
        },
        signer: encryptionCore.checkpointSigner,
      })
    },
    getPublicKeyPem: () => {
      if (!encryptionCore) throw new Error('encryption core is not initialized')
      return encryptionCore.checkpointSigner.publicKeyPem
    },
    buildBundle: (options) => {
      const fontBytes = readFileSync(
        resolveAuditFontPath({
          isPackaged: app.isPackaged,
          resourcesPath: process.resourcesPath,
          appRootDir: app.getAppPath(),
        }),
      )
      return buildAuditExportBundle({ ...options, fontBytes })
    },
    writeFile: async (path, bytes) => {
      await mkdir(dirname(path), { recursive: true })
      await writeFile(path, bytes)
    },
    revealFile: (path) => shell.showItemInFolder(path),
    exportsDir: join(app.getPath('userData'), 'exports'),
  })
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
}

app.whenReady().then(async () => {
  // TASK-005: bring the local, whitelisted error log online FIRST and install the main
  // global exception handlers BEFORE bootstrap(), so that even a fail-closed encryption
  // core failure is recorded. The error log is a deliberately plaintext, non-sensitive
  // store, separate from the encrypted audit DB, so it is safe to write pre-bootstrap.
  const userData = app.getPath('userData')
  const reportsDir = join(userData, 'reports')
  const context = readErrorLogContext(app)
  const logger = new ErrorLogger({ logDir: join(userData, 'logs'), context })
  installMainErrorHandlers(logger)

  // Error-log and install-hardware IPC do not depend on the encryption core
  // (the error log is a deliberately plaintext, pre-bootstrap store), so
  // register them up-front, before bootstrap(). This keeps them available even
  // on the fail-closed / disaster-recovery path where startApp() never runs.
  registerInstallHardwareIpc({
    resolveModelsDir: () =>
      resolveModelsDir({
        isPackaged: app.isPackaged,
        resourcesPath: process.resourcesPath,
        userDataDir: userData,
      }),
  })
  // Install-step corpus download + index build (TASK-026). Independent of the encryption
  // core (the corpus is public caselaw/statute data), so register up-front like the
  // hardware step. The heavy pipeline runs in the corpus utilityProcess (see host.ts);
  // main only relays progress to the renderer and reads the freshness marker.
  registerCorpusIpc(ipcMain, {
    readFreshness: () => readCorpusFreshness(userData),
    broadcast: (progress) => {
      for (const win of BrowserWindow.getAllWindows()) {
        win.webContents.send(CORPUS_PROGRESS_CHANNEL, progress)
      }
    },
    run: createCorpusRun({
      userDataDir: userData,
      ...resolveCorpusPaths({ userDataDir: userData }),
      modelsDir: resolveModelsDir({
        isPackaged: app.isPackaged,
        resourcesPath: process.resourcesPath,
        userDataDir: userData,
      }),
      snapshotDate: resolveSnapshotDate(new Date()),
      courtCodes: ['tex', 'texapp', 'texcrimapp'],
    }),
  })
  // Research Q&A hero workflow (TASK-016). Independent of the encryption core (it
  // queries the PUBLIC caselaw/statute corpus), so register up-front like the corpus
  // step. The whole pipeline — hybrid search, LLM generation, citation verification —
  // runs here in main; the renderer only sends the question and consumes push events.
  // This is the ONLY place that touches the real LanceDB binding + LLM sidecar; every
  // stage sits behind a seam, so the logic is exercised by fakes in the unit tests.
  {
    const { indexDir } = resolveCorpusPaths({ userDataDir: userData })
    // One LlmService drives both the embedding model (query embedding) and the
    // generation model (answer), each lazily loaded on first use. Utility-process
    // crashes are routed to the local error log (source forced to 'utility').
    const researchLlm = createLlmService((event) => logger.log(event, 'utility'))
    const retriever = new CorpusRetriever({
      indexRoot: indexDir,
      embedder: createLlmCorpusEmbedder(researchLlm),
      binding: nodeLanceBinding,
      fs: nodeIndexFs,
    })
    const searchOrchestrator = new SearchOrchestrator({
      retriever,
      lookup: retriever,
      corpusAsOfDate: () => retriever.asOfDate(),
    })
    const generation = createLlmAnswerGeneration({ llm: researchLlm })
    // Audit-log writer (M4/TASK-017). `getDb` is a LAZY thunk: this whole block
    // is registered up-front (see comment above), before bootstrap() resolves
    // and assigns the module-level `encryptionCore` below — so the writer
    // cannot capture a live `Database` at construction time, only at call
    // time, once a request actually reaches a terminal point. Mirrors the
    // same lazy-closure pattern `registerRecoveryIpc`'s `getDek` already uses.
    const auditLog = createSqliteAuditLogWriter({
      getDb: () => {
        if (!encryptionCore) throw new Error('encryption core is not initialized')
        return encryptionCore.db
      },
    })
    const researchOrchestrator = new ResearchOrchestrator({
      search: (query) => searchOrchestrator.search(query),
      generation,
      readConfig: () => readCoverageGapConfig(userData),
      auditLog,
    })
    registerResearchIpc(ipcMain, {
      ask: (query, requestId, onProgress) =>
        researchOrchestrator.ask(query, requestId, onProgress),
      abort: (requestId) => generation.abort(requestId),
      broadcast: (progress) => {
        for (const win of BrowserWindow.getAllWindows()) {
          win.webContents.send(RESEARCH_PROGRESS_CHANNEL, progress)
        }
      },
    })
  }
  registerErrorLogIpc({
    // Renderer-forwarded errors are re-whitelisted here (source forced to 'renderer').
    logRendererError: (event) => logger.log(event, 'renderer'),
    createReport: () =>
      createReportBundle({
        reportsDir,
        logFiles: logger.existingLogFiles(),
        metadata: {
          appVersion: context.appVersion,
          osVersion: context.osVersion,
          hardwareTier: context.hardwareTier,
        },
      }),
    revealFile: (path) => shell.showItemInFolder(path),
  })

  // Bring the DR-004 encryption core online before showing UI. FAILS CLOSED:
  // bootstrap() propagates any init failure (corrupted envelope, unavailable
  // KEK, rejected SQLCipher key, migration error) rather than swallowing it —
  // the app must never open an unencrypted-equivalent window silently.
  try {
    startApp(await bootstrap())
    return
  } catch (error) {
    logger.log(errorToEvent(error), 'main')
    console.error(
      '[main] encryption core initialization failed - attempting DR-004 slot ② recovery:',
      error,
    )

    const userDataDir = app.getPath('userData')
    if (!isRecoveryIssued(userDataDir)) {
      // No recovery code was ever issued for this install: there is no path
      // back into the encrypted store, so fail closed exactly as before.
      dialog.showErrorBox(
        'LegalCombo cannot start',
        'The encrypted local data store could not be initialized, so LegalCombo cannot start ' +
          'safely. Please contact support if this problem persists.',
      )
      app.quit()
      return
    }

    // A recovery code exists: route into the recovery-code entry screen instead
    // of quitting, so the user can unwrap the DEK from the code alone (AC#2).
    const recoveryWin = createRecoveryWindow()
    registerRecoveryUnlockIpc(ipcMain, {
      recover: async (code) => {
        const recoveredCore = await recoverEncryptionCore(userDataDir, code)
        try {
          startApp(recoveredCore)
        } catch (error) {
          // startApp() obtained a live DEK but resuming the app failed: scrub
          // the raw key rather than leaving an un-zeroed copy for GC to
          // reclaim, then let the caller surface the failure. This failure can
          // come from anywhere in startApp() (BrowserWindow construction,
          // registerDisclaimerIpc, registerRecoveryIpc) and its raw message may
          // contain internal details (e.g. filesystem paths), so - just like
          // recoverEncryptionCore()'s own store/migration failures - wrap it in
          // RecoveryStoreError rather than rethrowing it verbatim. recoveryUnlockIpc
          // maps RecoveryStoreError to a generic, user-safe message.
          recoveredCore.dek.fill(0)
          throw new RecoveryStoreError(
            'Recovery code was correct, but resuming the app failed.',
            { cause: error },
          )
        }
        recoveryWin.close()
        // The unlock channel is only for the boot-time recovery screen; once
        // recovery has succeeded, tear it down so it can never be re-invoked
        // (accidentally or by a compromised renderer) against the now-normal,
        // already-running app.
        ipcMain.removeHandler(RECOVERY_UNLOCK_CHANNEL)
      },
    })
  }
})

app.on('window-all-closed', () => {
  // Stop the periodic checkpoint timer before tearing down the DB/DEK it reads.
  checkpointScheduler?.stop()
  checkpointScheduler = undefined
  // Close every open matter connection (and the registry) BEFORE scrubbing the
  // DEK, so no SQLCipher handle is left holding a key that is about to be zeroed.
  matterService?.dispose()
  matterService = undefined
  // Scrub the raw DEK from memory now that the encrypted store is done with it.
  encryptionCore?.dek.fill(0)
  encryptionCore = undefined
  if (process.platform !== 'darwin') app.quit()
})
