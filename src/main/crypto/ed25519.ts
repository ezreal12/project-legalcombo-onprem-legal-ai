import {
  createHash,
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  sign,
  verify,
  type KeyObject,
} from 'node:crypto'

/**
 * Pure, Electron-free Ed25519 helpers for the audit-checkpoint signing key
 * (TASK-018 / DR-005). Node's built-in `crypto` supports Ed25519 keygen,
 * DER/PEM export, and detached sign/verify natively (verified empirically
 * against the pinned Node 24 runtime) — no `libsodium`/`tweetnacl` dependency
 * needed.
 */

export interface CheckpointKeyPair {
  privateKey: KeyObject
  publicKey: KeyObject
}

/** Generate a fresh Ed25519 keypair. */
export function generateCheckpointKeyPair(): CheckpointKeyPair {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  return { privateKey, publicKey }
}

/** Export a private key as PKCS8 DER bytes, for opaque at-rest storage. */
export function exportPrivateKeyDer(key: KeyObject): Buffer {
  return key.export({ type: 'pkcs8', format: 'der' })
}

/** Export a public key as SPKI DER bytes. */
export function exportPublicKeyDer(key: KeyObject): Buffer {
  return key.export({ type: 'spki', format: 'der' })
}

/** Export a public key as a PEM string, for embedding in the app / exports. */
export function exportPublicKeyPem(key: KeyObject): string {
  return key.export({ type: 'spki', format: 'pem' }) as string
}

/** Reconstruct a private key from PKCS8 DER bytes. */
export function importPrivateKeyDer(der: Buffer): KeyObject {
  return createPrivateKey({ key: der, format: 'der', type: 'pkcs8' })
}

/** Reconstruct a public key from SPKI DER bytes. */
export function importPublicKeyDer(der: Buffer): KeyObject {
  return createPublicKey({ key: der, format: 'der', type: 'spki' })
}

/**
 * Deterministic identifier for a public key: the SHA-256 hex digest of its
 * SPKI DER bytes. Stored alongside each checkpoint so a verifier can confirm
 * which key produced a given signature (relevant if the signing key is ever
 * rotated).
 */
export function computePubkeyId(publicKeyDer: Buffer): string {
  return createHash('sha256').update(publicKeyDer).digest('hex')
}

/** Sign `data` with an Ed25519 private key. Ed25519 is a "pure" scheme — pass `null` as the digest algorithm. */
export function signEd25519(privateKey: KeyObject, data: Buffer): Buffer {
  return sign(null, data, privateKey)
}

/** Verify an Ed25519 signature over `data`. Returns `false` (not a throw) on tampered payload/signature. */
export function verifyEd25519(publicKey: KeyObject, data: Buffer, signature: Buffer): boolean {
  return verify(null, data, publicKey, signature)
}
