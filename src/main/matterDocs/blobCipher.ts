// Authenticated encryption for a matter's *original document blob* using
// libsodium's crypto_secretstream_xchacha20poly1305. The blob is encrypted with
// a per-matter subkey derived from the DEK (deriveMatterBlobKey) — no new key
// material is ever persisted. libsodium is a WASM module bundled offline; nothing
// here touches the network.
//
// On-disk framing (all lengths big-endian u32):
//   [ header (HEADERBYTES) ]
//   repeated: [ frameLen u32 ][ frame bytes (chunk plaintext + ABYTES) ]
// The last frame carries the secretstream FINAL tag, so a truncated file (missing
// its final frame) fails to authenticate rather than silently returning a prefix.

import _sodium from 'libsodium-wrappers'

/** Plaintext bytes fed into each secretstream frame. A fixed, modest window keeps
 *  memory bounded for large documents while staying well within libsodium limits. */
export const BLOB_CHUNK_SIZE = 64 * 1024

/** How many frames run back-to-back before yielding the event loop once. Without
 *  this, encrypting/decrypting a large document (thousands of 64KB frames) runs
 *  as one uninterrupted synchronous execution that blocks the Electron main
 *  process — and therefore all IPC/UI — for the whole operation. */
export const YIELD_EVERY_N_FRAMES = 16

/** Yield control back to the event loop so other IPC/UI work can run. */
function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve))
}

let readyPromise: Promise<typeof _sodium> | undefined

/** Resolve the initialized libsodium module (WASM init is async, done once). */
async function sodiumReady(): Promise<typeof _sodium> {
  if (!readyPromise) {
    readyPromise = _sodium.ready.then(() => _sodium)
  }
  return readyPromise
}

function assertKey(key: Buffer, sodium: typeof _sodium): void {
  const expected = sodium.crypto_secretstream_xchacha20poly1305_KEYBYTES
  if (key.length !== expected) {
    throw new Error(`blob key must be ${expected} bytes, got ${key.length}`)
  }
}

function writeUInt32(value: number): Buffer {
  const b = Buffer.alloc(4)
  b.writeUInt32BE(value, 0)
  return b
}

/**
 * Encrypt `plaintext` into a self-framed, authenticated ciphertext buffer.
 * The returned buffer is safe to write straight to disk; only the matching
 * subkey can recover the plaintext.
 */
export async function encryptBlob(plaintext: Buffer, key: Buffer): Promise<Buffer> {
  const sodium = await sodiumReady()
  assertKey(key, sodium)

  const { state, header } = sodium.crypto_secretstream_xchacha20poly1305_init_push(key)
  const TAG_MESSAGE = sodium.crypto_secretstream_xchacha20poly1305_TAG_MESSAGE
  const TAG_FINAL = sodium.crypto_secretstream_xchacha20poly1305_TAG_FINAL

  const parts: Buffer[] = [Buffer.from(header)]

  // At least one frame is always emitted (the FINAL frame), so an empty blob is
  // still an authenticated stream rather than a bare header.
  let offset = 0
  let framesSinceYield = 0
  do {
    const end = Math.min(offset + BLOB_CHUNK_SIZE, plaintext.length)
    const isLast = end >= plaintext.length
    const chunk = plaintext.subarray(offset, end)
    const frame = sodium.crypto_secretstream_xchacha20poly1305_push(
      state,
      chunk,
      null,
      isLast ? TAG_FINAL : TAG_MESSAGE,
    )
    parts.push(writeUInt32(frame.length), Buffer.from(frame))
    offset = end
    framesSinceYield += 1
    if (!isLast && framesSinceYield >= YIELD_EVERY_N_FRAMES) {
      await yieldToEventLoop()
      framesSinceYield = 0
    }
  } while (offset < plaintext.length)

  return Buffer.concat(parts)
}

/**
 * Decrypt a buffer produced by {@link encryptBlob}. Throws if the key is wrong,
 * the ciphertext was tampered with, or the stream was truncated before its FINAL
 * frame (authenticated: partial output is never returned).
 */
export async function decryptBlob(ciphertext: Buffer, key: Buffer): Promise<Buffer> {
  const sodium = await sodiumReady()
  assertKey(key, sodium)

  const HEADERBYTES = sodium.crypto_secretstream_xchacha20poly1305_HEADERBYTES
  const TAG_FINAL = sodium.crypto_secretstream_xchacha20poly1305_TAG_FINAL
  if (ciphertext.length < HEADERBYTES) {
    throw new Error('blob ciphertext is too short to contain a stream header')
  }

  const header = ciphertext.subarray(0, HEADERBYTES)
  const state = sodium.crypto_secretstream_xchacha20poly1305_init_pull(header, key)

  const out: Buffer[] = []
  let pos = HEADERBYTES
  let sawFinal = false
  let framesSinceYield = 0
  while (pos < ciphertext.length) {
    if (pos + 4 > ciphertext.length) throw new Error('blob ciphertext frame length is truncated')
    const frameLen = ciphertext.readUInt32BE(pos)
    pos += 4
    if (pos + frameLen > ciphertext.length) throw new Error('blob ciphertext frame is truncated')
    const frame = ciphertext.subarray(pos, pos + frameLen)
    pos += frameLen

    const result = sodium.crypto_secretstream_xchacha20poly1305_pull(state, frame, null)
    if (!result) throw new Error('blob decryption failed: authentication or key mismatch')
    out.push(Buffer.from(result.message))
    if (result.tag === TAG_FINAL) {
      sawFinal = true
      break
    }
    framesSinceYield += 1
    if (framesSinceYield >= YIELD_EVERY_N_FRAMES) {
      await yieldToEventLoop()
      framesSinceYield = 0
    }
  }

  if (!sawFinal) throw new Error('blob ciphertext ended before its FINAL frame (truncated)')
  return Buffer.concat(out)
}
