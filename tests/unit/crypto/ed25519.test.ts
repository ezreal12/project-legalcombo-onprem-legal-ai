import { describe, it, expect } from 'vitest'
import {
  generateCheckpointKeyPair,
  exportPrivateKeyDer,
  exportPublicKeyDer,
  exportPublicKeyPem,
  importPrivateKeyDer,
  importPublicKeyDer,
  computePubkeyId,
  signEd25519,
  verifyEd25519,
} from '../../../src/main/crypto/ed25519'

describe('ed25519 checkpoint-signing helpers', () => {
  it('generates a keypair whose private/public DER round-trips through import', () => {
    const { privateKey, publicKey } = generateCheckpointKeyPair()

    const privateDer = exportPrivateKeyDer(privateKey)
    const publicDer = exportPublicKeyDer(publicKey)

    const importedPrivate = importPrivateKeyDer(privateDer)
    const importedPublic = importPublicKeyDer(publicDer)

    // round-tripped keys sign/verify identically to the originals
    const data = Buffer.from('round-trip check')
    const sig = signEd25519(importedPrivate, data)
    expect(verifyEd25519(importedPublic, data, sig)).toBe(true)
  })

  it('exports a PEM-formatted public key', () => {
    const { publicKey } = generateCheckpointKeyPair()

    const pem = exportPublicKeyPem(publicKey)

    expect(pem).toMatch(/^-----BEGIN PUBLIC KEY-----\n/)
    expect(pem.trim()).toMatch(/-----END PUBLIC KEY-----$/)
  })

  it('computes a deterministic pubkeyId (sha256 hex of the SPKI DER bytes)', () => {
    const { publicKey } = generateCheckpointKeyPair()
    const der = exportPublicKeyDer(publicKey)

    const id1 = computePubkeyId(der)
    const id2 = computePubkeyId(der)

    expect(id1).toBe(id2)
    expect(id1).toMatch(/^[0-9a-f]{64}$/)
  })

  it('two different keypairs produce different pubkeyIds', () => {
    const a = exportPublicKeyDer(generateCheckpointKeyPair().publicKey)
    const b = exportPublicKeyDer(generateCheckpointKeyPair().publicKey)

    expect(computePubkeyId(a)).not.toBe(computePubkeyId(b))
  })

  it('sign/verify round-trips for the freshly generated keypair', () => {
    const { privateKey, publicKey } = generateCheckpointKeyPair()
    const data = Buffer.from('checkpoint payload')

    const signature = signEd25519(privateKey, data)

    expect(verifyEd25519(publicKey, data, signature)).toBe(true)
  })

  it('rejects verification when the payload was tampered with', () => {
    const { privateKey, publicKey } = generateCheckpointKeyPair()
    const signature = signEd25519(privateKey, Buffer.from('original payload'))

    expect(verifyEd25519(publicKey, Buffer.from('tampered payload'), signature)).toBe(false)
  })

  it('rejects verification when the signature bytes were tampered with', () => {
    const { privateKey, publicKey } = generateCheckpointKeyPair()
    const data = Buffer.from('checkpoint payload')
    const signature = signEd25519(privateKey, data)
    const tampered = Buffer.from(signature)
    tampered[0] = tampered[0]! ^ 0xff

    expect(verifyEd25519(publicKey, data, tampered)).toBe(false)
  })
})
