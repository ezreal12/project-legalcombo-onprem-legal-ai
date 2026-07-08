/**
 * Pure, Electron-free core of the local error log (TASK-005 / PRD §2 Privacy, DR-009).
 *
 * The structural privacy guarantee lives here: {@link toLogRecord} is a CONSTRUCTIVE
 * serializer, not a filter. It reads each allowed field BY NAME off the (possibly
 * tainted) event and builds a brand-new object. It NEVER spreads `{...event}`, so a
 * caller that accidentally throws an Error carrying `queryText` / `responseText` /
 * `matterId` / `userId` cannot leak it to disk — those keys are simply never read.
 *
 * Trusted context (which process, app/OS version, hardware tier, timestamp) is supplied
 * separately by the main process and can never be spoofed by the event payload.
 */

/** Severity of a log record. Anything unrecognised collapses to `'error'`. */
export type LogLevel = 'error' | 'warn' | 'info'

/** Which process produced the record. Stamped by the trusted caller, never by the event. */
export type ProcessSource = 'main' | 'renderer' | 'utility'

/** Trusted, non-spoofable context stamped onto every record by the main process. */
export interface TrustedContext {
  readonly source: ProcessSource
  readonly appVersion: string
  readonly osVersion: string
  readonly hardwareTier: string
  readonly timestamp: string
}

/** The whitelisted, on-disk shape. These are the ONLY fields that ever reach the log file. */
export interface LogRecord {
  readonly timestamp: string
  readonly level: LogLevel
  readonly source: ProcessSource
  readonly message: string
  readonly stack: string | null
  readonly appVersion: string
  readonly osVersion: string
  readonly hardwareTier: string
}

/** The (untrusted) event shape a caller supplies. Only these three fields are ever read. */
export interface LogEvent {
  readonly level?: LogLevel
  readonly message?: string
  readonly stack?: string | null
}

/** Byte caps guard against an oversized message/stack bloating the log or smuggling bulk data. */
export const MESSAGE_MAX_BYTES = 4096
export const STACK_MAX_BYTES = 16384

/** Key under which a child process tags an error forwarded to the parent over its message channel. */
export const ERROR_LOG_MESSAGE_KEY = '__errorLog'

const LEVELS: ReadonlySet<string> = new Set<LogLevel>(['error', 'warn', 'info'])

function asObject(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
}

function normalizeLevel(value: unknown): LogLevel {
  return typeof value === 'string' && LEVELS.has(value) ? (value as LogLevel) : 'error'
}

/** Truncate to at most `maxBytes` UTF-8 bytes without splitting a multibyte sequence. */
function truncateToBytes(value: string, maxBytes: number): string {
  const buf = Buffer.from(value, 'utf8')
  if (buf.length <= maxBytes) return value
  let end = maxBytes
  // Back off while `end` points at a UTF-8 continuation byte (0b10xxxxxx).
  while (end > 0 && (buf[end] & 0xc0) === 0x80) end -= 1
  return buf.subarray(0, end).toString('utf8')
}

/**
 * Build a fresh {@link LogRecord} from an untrusted event plus trusted context.
 * Reads ONLY `level`, `message`, `stack` off the event — every other event key
 * (queryText, responseText, matterId, userId, …) is ignored by construction.
 *
 * SCOPE OF THIS GUARANTEE (read before touching call sites): the whitelist operates at
 * the KEY level only. It does NOT inspect or scrub the CONTENT of `message`/`stack` (only
 * truncates it, see {@link MESSAGE_MAX_BYTES}/{@link STACK_MAX_BYTES}). If any call site
 * throws `new Error(`...${queryText}...`)` or similarly interpolates query/response/matter
 * data into a thrown Error's message, that string IS a legitimate `.message` and WILL be
 * written to the plaintext error.log verbatim — this function cannot detect or block that.
 * NEVER interpolate query text, LLM response text, matter/case IDs, or other user data
 * into a thrown Error's message or stack anywhere in the app (especially the LLM and
 * matter-handling modules) — construct a generic message and, if needed, pass identifiers
 * through a separate, non-logged channel instead.
 */
export function toLogRecord(event: unknown, trusted: TrustedContext): LogRecord {
  const e = asObject(event)
  const rawMessage = typeof e['message'] === 'string' ? (e['message'] as string) : ''
  const rawStack = typeof e['stack'] === 'string' ? (e['stack'] as string) : null

  return {
    timestamp: trusted.timestamp,
    level: normalizeLevel(e['level']),
    source: trusted.source,
    message: truncateToBytes(rawMessage, MESSAGE_MAX_BYTES),
    stack: rawStack === null ? null : truncateToBytes(rawStack, STACK_MAX_BYTES),
    appVersion: trusted.appVersion,
    osVersion: trusted.osVersion,
    hardwareTier: trusted.hardwareTier,
  }
}

/** Serialize one record as an NDJSON line (single line + trailing newline). */
export function serializeRecord(record: LogRecord): string {
  return `${JSON.stringify(record)}\n`
}

/** Reduce an arbitrary thrown value / rejection reason to a whitelisted {@link LogEvent}. */
export function errorToEvent(err: unknown): LogEvent {
  if (err instanceof Error) {
    return { level: 'error', message: err.message, stack: err.stack ?? null }
  }
  if (typeof err === 'string') {
    return { level: 'error', message: err, stack: null }
  }
  let message: string
  try {
    message = JSON.stringify(err) ?? String(err)
  } catch {
    message = String(err)
  }
  return { level: 'error', message, stack: null }
}

/** True when `msg` is a child-process message carrying a forwarded error event. */
export function isErrorLogMessage(msg: unknown): msg is { [ERROR_LOG_MESSAGE_KEY]: unknown } {
  return typeof msg === 'object' && msg !== null && ERROR_LOG_MESSAGE_KEY in msg
}
