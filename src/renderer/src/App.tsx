import type { JSX } from 'react'
import { DisclaimerBanner } from './components/DisclaimerBanner'
import { InstallWizard } from './components/InstallWizard'
import { MatterWorkspace } from './components/MatterWorkspace'
import { ResearchWorkspace } from './components/ResearchWorkspace'
import { AuditLogSearch } from './components/AuditLogSearch'
import { ReportProblem } from './components/ReportProblem'
import { DisasterRecovery } from './components/DisasterRecovery'
import { isDisasterRecoveryMode } from './recovery/isDisasterRecoveryMode'
import { useInstallWizard } from './hooks/useInstallWizard'

export function App(): JSX.Element {
  // The main process routes here (instead of the normal renderer target) when bootstrap()
  // failed because the OS credential store (slot ①) is unavailable/lost but a recovery code
  // was issued (DR-004 slot ②). Nothing else in the app is reachable in this mode; recovering
  // the DEK is the only thing the user can do.
  if (isDisasterRecoveryMode(window.location.search)) {
    return <DisasterRecovery />
  }

  return (
    <>
      {/* App-title is always-visible shell chrome. */}
      <h1 data-testid="app-title">LegalCombo</h1>
      <AppBody />
      {/* Report-a-problem is available on every non-recovery screen (install wizard included),
          since the error-log IPC it uses is registered pre-bootstrap. */}
      <ReportProblem />
    </>
  )
}

/**
 * Onboarding-aware body. TASK-027 replaced the old disclaimer-first hard gate with the DR-008
 * install wizard: until onboarding is complete (corpus built + disclaimer acknowledged + recovery
 * code issued) the wizard drives the whole first-run flow; afterwards the main app is shown. The
 * completeness decision is derived purely from existing IPC signals — no new persisted flag.
 */
function AppBody(): JSX.Element {
  const wizard = useInstallWizard()

  if (wizard.loading) {
    return <div data-testid="app-loading" aria-busy="true" />
  }

  // The mount-time signal read (disclaimer/recovery/corpus IPC) failed. Surface a plain-language,
  // screen-reader-announced error with a way back — instead of leaving a non-technical user
  // stranded on the silent loading screen forever, or on a wizard step with no real data.
  if (wizard.loadError) {
    return (
      <div role="alert" data-testid="app-load-error">
        <p>{wizard.loadError}</p>
        <button type="button" data-testid="app-load-retry" onClick={wizard.retry}>
          다시 시도
        </button>
      </div>
    )
  }

  if (!wizard.onboardingComplete) {
    return <InstallWizard controller={wizard} />
  }

  return (
    <main data-testid="main-content" tabIndex={-1}>
      {/* Persistent "not legal advice" banner on every answer screen. */}
      <DisclaimerBanner />
      {/* Matter document workspace (TASK-021); full matter management is TASK-022. */}
      <MatterWorkspace />
      {/* M3 hero workflow (TASK-016): question → search-scope → grounded answer with
          clickable local-source citations, or an honest coverage-gap notice. */}
      <ResearchWorkspace />
      {/* M4 감사로그 검색+내보내기 (TASK-019): 복기·참고용 검색/내보내기 UI. */}
      <AuditLogSearch />
    </main>
  )
}
