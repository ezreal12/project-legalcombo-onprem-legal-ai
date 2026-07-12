import type { Database as DatabaseType } from 'better-sqlite3'
import type { Migration } from '../migrate'

/**
 * Ed25519-signed checkpoints of the `audit_log` hash chain (TASK-018 / DR-005).
 *
 * `verifyAuditChain` alone only re-hashes forward from the genesis sentinel —
 * it has no notion of "how many rows should exist", so an attacker with raw
 * file access who drops the append-only triggers and deletes the LATEST rows
 * leaves the remaining chain internally consistent (`valid: true`). A
 * checkpoint signs `(seq, head_hash)` at a point in time; re-verifying it
 * against the live table catches exactly that tail-deletion case (see
 * `verifyCheckpoint.ts`).
 */
const migration: Migration = {
  version: 2,
  name: 'audit-checkpoints',
  up(db: DatabaseType): void {
    db.exec(`
      CREATE TABLE audit_checkpoints (
        checkpoint_id INTEGER PRIMARY KEY AUTOINCREMENT,
        seq           INTEGER NOT NULL,
        head_hash     TEXT    NOT NULL,
        signature     TEXT    NOT NULL,
        pubkey_id     TEXT    NOT NULL,
        created_utc   TEXT    NOT NULL
      );

      -- Same append-only guarantee as audit_log: a checkpoint is only useful as
      -- tamper evidence if it cannot itself be silently rewritten.
      CREATE TRIGGER audit_checkpoints_no_update
        BEFORE UPDATE ON audit_checkpoints
      BEGIN
        SELECT RAISE(ABORT, 'audit_checkpoints is append-only');
      END;

      CREATE TRIGGER audit_checkpoints_no_delete
        BEFORE DELETE ON audit_checkpoints
      BEGIN
        SELECT RAISE(ABORT, 'audit_checkpoints is append-only');
      END;
    `)
  },
}

export default migration
