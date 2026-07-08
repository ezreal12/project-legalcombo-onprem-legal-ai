/**
 * Whether the renderer was routed here by the main process's boot-time
 * disaster-recovery path (DR-004 slot ②) — i.e. normal bootstrap failed with an
 * unavailable/lost OS credential-store slot, and this window is showing the
 * recovery-code entry screen instead of the ordinary first-run/app UI.
 *
 * Pure function over the location search string so it is testable without a DOM.
 */
export function isDisasterRecoveryMode(locationSearch: string): boolean {
  return new URLSearchParams(locationSearch).get('recovery') === '1'
}
