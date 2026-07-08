import { useCallback, type JSX } from 'react'
import { RecoveryCodeEntry } from './RecoveryCodeEntry'

/**
 * Boot-time disaster-recovery screen (DR-004 slot ②): mounted instead of the
 * normal app UI when the main process's `bootstrap()` fails because the OS
 * credential store (slot ①) is unavailable/lost — see `?recovery=1` /
 * {@link import('../recovery/isDisasterRecoveryMode').isDisasterRecoveryMode} in
 * App.tsx. Reuses {@link RecoveryCodeEntry} for its accessible-dialog contract,
 * but submits through `window.appShell.recovery.unlock`: unlike the first-run
 * "confirm you saved it" path, a correct code here actually resumes the app into
 * a running encryption core (the main process closes this window once that
 * happens), so a success here never re-renders — only errors do.
 */
export function DisasterRecovery(): JSX.Element {
  const onSubmit = useCallback(async (code: string): Promise<string | null> => {
    const result = await window.appShell.recovery.unlock(code)
    return result.ok ? null : (result.error ?? 'Incorrect recovery code')
  }, [])

  return <RecoveryCodeEntry onSubmit={onSubmit} />
}
