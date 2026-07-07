import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { type Envelope, serializeEnvelope, parseEnvelope } from './envelope'

const ENVELOPE_FILENAME = 'envelope.json'

/**
 * Reads and writes the DR-004 key envelope as `envelope.json` under a base
 * directory (in production, Electron's `userData`). The base dir is injected so
 * tests can point it at a temp directory.
 */
export class EnvelopeMetadataStore {
  private readonly filePath: string

  constructor(private readonly baseDir: string) {
    this.filePath = join(baseDir, ENVELOPE_FILENAME)
  }

  /** Whether an envelope has already been persisted (i.e. app initialized). */
  exists(): boolean {
    return existsSync(this.filePath)
  }

  /** Persist the envelope, creating the base directory if needed. */
  save(envelope: Envelope): void {
    mkdirSync(this.baseDir, { recursive: true })
    // 0o600: readable/writable by owner only, where the OS honors file modes.
    writeFileSync(this.filePath, serializeEnvelope(envelope), { mode: 0o600 })
  }

  /** Load the persisted envelope. Throws if the app has not been initialized. */
  load(): Envelope {
    if (!this.exists()) {
      throw new Error(`Key envelope not initialized at ${this.filePath}`)
    }
    return parseEnvelope(readFileSync(this.filePath, 'utf8'))
  }
}
