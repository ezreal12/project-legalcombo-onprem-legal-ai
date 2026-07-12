import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import type { SafeStorageLike } from './safeStorageKekProvider'
import {
  generateCheckpointKeyPair,
  exportPrivateKeyDer,
  exportPublicKeyDer,
  exportPublicKeyPem,
  importPrivateKeyDer,
  importPublicKeyDer,
  computePubkeyId,
  signEd25519,
} from './ed25519'

const KEY_FILENAME = 'checkpoint-key.json'

/** On-disk (JSON) shape of the persisted checkpoint signing key. */
interface CheckpointKeyFile {
  pubkeyId: string
  publicKeySpkiDerB64: string
  /** Private key PKCS8 DER, encrypted at rest via `safeStorage`, then base64-encoded. */
  encryptedPrivateKeyPkcs8DerB64: string
  createdAt: string
}

/**
 * Reads and writes the checkpoint signing key as `checkpoint-key.json` under a
 * base directory (in production, Electron's `userData`). Mirrors
 * `EnvelopeMetadataStore`'s shape: base dir injected so tests can point it at
 * a temp directory, `0o600` file mode.
 */
export class CheckpointKeyFileStore {
  private readonly filePath: string

  constructor(private readonly baseDir: string) {
    this.filePath = join(baseDir, KEY_FILENAME)
  }

  exists(): boolean {
    return existsSync(this.filePath)
  }

  save(file: CheckpointKeyFile): void {
    mkdirSync(this.baseDir, { recursive: true })
    writeFileSync(this.filePath, JSON.stringify(file, null, 2), { mode: 0o600 })
  }

  load(): CheckpointKeyFile {
    if (!this.exists()) {
      throw new Error(`Checkpoint signing key not initialized at ${this.filePath}`)
    }
    return JSON.parse(readFileSync(this.filePath, 'utf8')) as CheckpointKeyFile
  }
}

/** The subset of a checkpoint signer that callers (checkpointWriter, IPC) need. */
export interface CheckpointSigner {
  readonly pubkeyId: string
  readonly publicKeyPem: string
  /** Sign a canonicalized checkpoint payload, returning a base64 signature. */
  sign(canonical: string): string
}

export interface EnsureCheckpointSignerOptions {
  /**
   * When true, a failure to decrypt an existing persisted key is treated as
   * "no usable key yet" and a fresh keypair is transparently generated,
   * instead of throwing.
   *
   * Used ONLY by disaster recovery (DR-004 slot ②): there, the primary DEK
   * has already unwrapped successfully via the recovery code — bypassing
   * `safeStorage` entirely — so a checkpoint key that was wrapped under a now
   * -lost/replaced OS keyring (new machine, restored OS profile, preserved
   * `userData`) must not block bring-up of an otherwise-recovered encryption
   * core. Regenerating restarts the tamper-evidence chain but does not deny
   * the user access to their own correctly-recovered data.
   *
   * Defaults to false: normal startup ({@link initializeEncryptionCore}) uses
   * the SAME OS keyring that wrapped the key, so a decrypt failure there
   * indicates real corruption/tampering and must fail closed rather than be
   * silently "repaired" by regenerating.
   */
  regenerateOnDecryptFailure?: boolean
}

/**
 * Generate-on-first-run / load-thereafter the checkpoint signing key, mirroring
 * `KeyManager.ensureDek`'s first-run/restart shape. The private key is
 * encrypted at rest via the injected `safeStorage` (same OS-credential-store
 * seam as KEK slot ①, DR-004) — no new key infrastructure.
 */
export function ensureCheckpointSigner(
  store: CheckpointKeyFileStore,
  safeStorage: SafeStorageLike,
  options: EnsureCheckpointSignerOptions = {},
): CheckpointSigner {
  if (store.exists()) {
    try {
      const file = store.load()
      const privateDer = Buffer.from(
        safeStorage.decryptString(Buffer.from(file.encryptedPrivateKeyPkcs8DerB64, 'base64')),
        'base64',
      )
      const privateKey = importPrivateKeyDer(privateDer)
      return {
        pubkeyId: file.pubkeyId,
        publicKeyPem: exportPublicKeyPem(importPublicKeyDer(Buffer.from(file.publicKeySpkiDerB64, 'base64'))),
        sign: (canonical: string) => signEd25519(privateKey, Buffer.from(canonical)).toString('base64'),
      }
    } catch (error) {
      if (!options.regenerateOnDecryptFailure) throw error
      // Fall through to regenerate a fresh keypair below.
    }
  }

  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('Checkpoint signing key store is unavailable: OS credential store is not available')
  }

  const { privateKey, publicKey } = generateCheckpointKeyPair()
  const privateDer = exportPrivateKeyDer(privateKey)
  const publicDer = exportPublicKeyDer(publicKey)
  const pubkeyId = computePubkeyId(publicDer)
  const publicKeyPem = exportPublicKeyPem(publicKey)

  store.save({
    pubkeyId,
    publicKeySpkiDerB64: publicDer.toString('base64'),
    encryptedPrivateKeyPkcs8DerB64: safeStorage
      .encryptString(privateDer.toString('base64'))
      .toString('base64'),
    createdAt: new Date().toISOString(),
  })

  return {
    pubkeyId,
    publicKeyPem,
    sign: (canonical: string) => signEd25519(privateKey, Buffer.from(canonical)).toString('base64'),
  }
}
