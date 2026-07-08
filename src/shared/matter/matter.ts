/**
 * Shared matter (legal case) contract. Pure and Electron-free so both the
 * main-process service and the renderer can import it.
 */

/** A matter as stored in the encrypted registry and surfaced to the renderer. */
export interface MatterRecord {
  /** Stable, filename-safe identifier (a UUID). */
  readonly matterId: string
  /** Human-readable title. Privileged — often a client name — so stored encrypted. */
  readonly title: string
  /** ISO-8601 creation timestamp. */
  readonly createdAt: string
}

/** Result returned to the renderer after a matter is deleted. */
export interface MatterDeleteResult {
  readonly matterId: string
  /**
   * User-facing notice that deleting a matter removes its documents/vectors but
   * leaves the immutable audit-log entries intact (they are append-only per
   * DR-005). Surface this in the delete-confirmation UI.
   */
  readonly auditNotice: string
}

/**
 * Static informational message shown when a matter is deleted: the matter's
 * encrypted store is destroyed, but audit-log entries about it are retained
 * because the audit trail is append-only and tamper-evident.
 *
 * NOTE: TASK-017 (audit-log write path) does not exist yet — this is a static
 * notice only. No audit rows are written from the delete path here.
 */
export const MATTER_DELETE_AUDIT_NOTICE =
  '매터를 삭제하면 매터의 문서와 벡터 저장소는 완전히 제거됩니다. ' +
  '다만 감사 로그(audit log) 항목은 변경·삭제할 수 없는 기록이므로 그대로 보존됩니다.'
