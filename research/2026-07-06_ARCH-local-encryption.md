# Research: Data-at-Rest Encryption for a Solo-Built, Offline-First Legal AI Desktop App

- **Date:** 2026-07-06
- **Topic tag:** ARCH-local-encryption
- **Researcher:** groundwork researcher agent
- **Overall confidence:** Medium-High
- **Context:** One-person-built, fully offline desktop AI legal research tool for solo/small-firm Texas attorneys. Stores (1) privileged client documents, (2) a local vector index, (3) an audit-log database — all on the attorney's own machine. Constraints: solo maintainer long-term; favor mature, well-documented libraries over custom crypto; avoid the support burden of "customer locked themselves out of their own data."

---

## 0. Executive Summary

The 2026 consensus for sensitive local data is **defense in depth: OS full-disk encryption (FDE) as the baseline you rely on but do not control, PLUS application-level encryption you do control.** For an attorney-client-privilege product whose trust story is "your data is protected by *the product*," OS FDE alone is not defensible — you cannot prove the customer enabled BitLocker/FileVault, and it gives you nothing to market.

The mature, boring, correct stack:

- **Encrypt the structured stores (audit log + vector index metadata, ideally the whole SQLite-based store) with SQLCipher** (AES-256-CBC + HMAC-SHA512, PBKDF2 defaults). It is the de-facto standard, ~5-15% overhead, one dependency.
- **Do NOT derive the database key directly from a user passphrase.** Use an **envelope-encryption / key-slot design**: one random Data Encryption Key (DEK) protects the data; it is wrapped by one or more Key-Encryption Keys (KEKs). This is the single most important decision for avoiding lockout.
- **Primary KEK = OS credential store** (Electron `safeStorage` → DPAPI / macOS Keychain / libsecret; or a Rust `keyring` crate for Tauri). Zero passphrase burden for the non-technical attorney.
- **Second KEK slot = a one-time printable Recovery Code** generated at setup. This is your escape hatch: it survives OS reinstalls, profile corruption, and machine migration, and it is the answer to "customer locked out."
- **Optional third slot = user master password** (only if the trust story demands "even we/thieves with your logged-in machine can't open it").

Deprecated/avoid in 2026: **`keytar`** (archived Mar 2026 — migrate to `safeStorage`), **Tauri Stronghold** (being removed in Tauri v3), **PGP/GnuPG for file encryption** (use age/libsodium), deriving the DB key straight from a passphrase with no recovery slot, and rolling your own crypto.

---

## 1. The Three Approaches Compared (Research Question 1)

### (a) OS full-disk encryption alone (BitLocker / FileVault)

| | |
|---|---|
| What it is | BitLocker = AES-128/256, TPM-backed, Windows. FileVault = XTS-AES-128 with a 256-bit key, macOS. Transparent, whole-volume. |
| Protects against | **Device lost or stolen while powered off / locked.** That's essentially the entire threat model it covers. |
| Does NOT protect against | Anything while the user is logged in: malware running as the user, another app under the same account, a running/unlocked machine, or a machine where the customer simply never turned FDE on. |
| Verification | verified (Microsoft, Apple docs) |

**Verdict for this product: necessary baseline, insufficient as the sole control.** Three fatal gaps for a privilege-grade product: (1) you cannot verify or enforce that a solo attorney enabled it — it is off by default on many Windows Home installs; (2) it is invisible to your marketing/ethics story; (3) it protects the whole disk uniformly, so it says nothing specific about *client documents*. It is table stakes, not a product feature.

### (b) Application-level encryption of the structured store — SQLCipher

| | |
|---|---|
| What it is | A fork of SQLite adding transparent 256-bit AES full-database encryption. Encrypts **everything**: pages, indexes, WAL/journal, metadata. Defaults (SQLCipher 4): **AES-256-CBC**, **HMAC-SHA512** per-page tamper detection, **PBKDF2-HMAC-SHA512 @ 256,000 iterations**, 4096-byte pages. |
| Maturity | De-facto standard; used in thousands of commercial + OSS products (Signal-lineage, password managers, etc.). Community edition is open-source (BSD-style). Commercial from ~$999/yr adds FIPS + up to ~4x faster crypto. |
| Overhead | Official: "as little as 5-15%." Dominated by key derivation (mitigate with a singleton connection + RAW key), HMAC per page, and un-batched writes. |
| Current version | Mature 4.x line. GitHub releases showed **v4.16.0 (May 2026)**, tracking SQLite 3.53.x baseline. *(Pin the exact patch at implementation; see gap in §7.)* |
| Verification | verified (Zetetic official design + performance pages) |

**Verdict: the recommended core.** One dependency, encrypts the audit log and the vector-index SQLite store transparently, and gives you a concrete, demonstrable, product-level security claim. See §4 for the vector-search performance caveat.

### (c) Per-file encryption of uploaded documents with a locally-managed key

| | |
|---|---|
| What it is | Encrypt each uploaded document blob at rest with a modern AEAD stream cipher. Libraries: **libsodium** `crypto_secretstream` (XChaCha20-Poly1305, streams files of any size, tamper detection, no nonce-reuse risk), **age** (modern PGP replacement, X25519 / scrypt passphrase modes), or **Google Tink** (misuse-resistant, "keyset" management). |
| When you need it | Original documents are often large and better stored as files on disk than as SQLite BLOBs. Those files sit *outside* the SQLCipher DB and therefore need their own encryption. |
| Key sharing | Encrypt the files with the **same DEK** managed by the envelope scheme (§3), so there is exactly one secret to protect and back up — not a per-file key sprawl. |
| Verification | corroborated (libsodium docs, age, Tink; Soatok "what to use instead of PGP") |

**Verdict: use it for the document blobs specifically**, keyed off the same envelope DEK. Prefer **libsodium `secretstream`** (most mature, smallest surface, bindings in every language) unless you are all-Go (Tink) or want CLI-composable files (age).

---

## 2. Key Management for a Non-Technical Solo Attorney (Research Question 2)

This is the crux. The attorney has no IT staff and cannot be trusted to safeguard a passphrase reliably. The three raw options and their honest tradeoffs:

| Option | UX burden | Security | Lockout / support risk |
|---|---|---|---|
| **OS keychain / credential manager** (DPAPI, macOS Keychain, libsecret) | **None** — unlocks automatically at login | Good against other users & (on macOS) other apps; **weak against same-user malware on an already-unlocked machine** | Key is tied to the OS user profile — **lost on OS reinstall, profile corruption, or new machine** unless separately backed up |
| **User-set master password** | High — they must choose, remember, and never lose it | Strongest "at rest while logged in" — protects even against a thief with the running machine | **Highest lockout risk** — forget it = data gone forever. This is exactly the support nightmare to avoid |
| **Hardware-backed (TPM / Secure Enclave / passkey)** | Low-none | Strongest key protection | Bound to one device; migration/backup is hard; uneven across cheap Windows laptops |

### The synthesis: envelope encryption with multiple KEK "slots"

Do not pick one. Use the **LUKS-style key-slot pattern** (the same design modern local-first password managers use): one random **Vault/Data Encryption Key (DEK)** actually encrypts the data; each *unlock method* derives its own **KEK** that unwraps an independent copy of that DEK. Adding or revoking an unlock method never re-encrypts the data.

**Recommended slot configuration for this product:**

1. **Slot 1 — OS credential store (primary, default).** Zero friction. `safeStorage`/`keyring` stores the KEK; the attorney just opens the app. Covers the everyday case.
2. **Slot 2 — one-time Recovery Code (mandatory at setup).** A high-entropy, printable code shown **once**, never stored in plaintext, that independently unwraps the DEK. This is the answer to *every* "I got a new laptop / reinstalled Windows / my profile broke" support ticket. Tell the user to print it and put it in their physical client file or safe.
3. **Slot 3 — master password (optional, opt-in).** Offer for attorneys who want "even someone at my logged-in machine can't open it." Derive its KEK with **Argon2id** (2026 OWASP top pick: t=3, m=64 MiB, p=1) or PBKDF2 if FIPS is required.

This design makes the OS keychain a **convenience** layer, not a **single point of failure**, and turns lockout from "data destroyed" into "use your recovery code."

Verification: corroborated (Google Cloud/AWS envelope-encryption docs for the DEK/KEK pattern; local-first password-manager designs for the key-slot + recovery-code application).

---

## 3. App-Level vs OS-Level: The Privilege / Trust-Story Tradeoff (Research Question 3)

**Legal/ethical backdrop (verified/corroborated):**
- **ABA Model Rule 1.6(c)** imposes a duty to make *reasonable efforts* to prevent unauthorized disclosure of client information when using technology.
- **ABA Formal Opinion 477R (2017)** — encryption is required when sensitivity warrants it (SSNs, financial records, trade secrets, sophisticated adversaries). Privileged material squarely qualifies.
- Guidance repeatedly states privileged data should be encrypted **in transit and at rest, with keys controlled by the firm where possible.**
- As of 2026, ~40-42 states have adopted the duty-of-technology-competence comment; encryption at rest is treated as a **minimum reasonable standard** by most state bars.

**Why this pushes hard toward app-level encryption (SQLCipher), not FDE alone:**

| Dimension | OS FDE alone | App-level (SQLCipher + envelope) |
|---|---|---|
| Provable to a client / bar | No — you can't show the customer enabled it | **Yes** — the product always encrypts; you can attest to it |
| "Keys controlled by the firm" (477R) | Partially / opaque | **Yes** — explicit, product-managed key with recovery code |
| Marketing claim | "make sure your OS is encrypted" (weak) | **"Client documents are AES-256 encrypted by the application"** (strong) |
| Granular to *client documents* | No | Yes |
| Protects data when machine is running/logged in | No | Yes (data-file confidentiality independent of session) |

**Honest counterpoint:** application-level encryption does **not** protect against malware running as the logged-in user while the app/DB is open (the key is in process memory). Neither does FDE. No at-rest scheme does. Be precise in marketing: the claim is **"encrypted at rest,"** not "unhackable." Overclaiming is itself an ethics risk.

**Verdict: ship both.** Rely on FDE as an uncontrolled baseline; make **app-level SQLCipher + envelope key management the demonstrable, marketable control.** This is the defensible posture for a privilege-grade product.

---

## 4. Pitfalls (Research Question 4)

| Severity | Pitfall | Consequence | Correct approach |
|---|---|---|---|
| **Critical** | **Deriving the DB key directly from a passphrase / storing the only key in the OS keychain.** | Forgotten password or lost/reinstalled OS profile = **all local data permanently unrecoverable.** This is the exact support nightmare to avoid. | Envelope encryption with an independent **recovery-code slot** (§2). Lost metadata required for decryption is unrecoverable by design — that's the point of encryption, so the recovery path must be built in. |
| **Critical** | **Key stored on the same disk/profile as the data with no separate backup.** | A profile-corruption or disk event takes the key *and* the data together. | Recovery code lives *off* the machine (printed). Consider an encrypted key-escrow the user can store in their own cloud/USB. |
| **Major** | **Vector search over an encrypted store is I/O-heavy.** SQLCipher decrypts every page touched; a brute-force similarity scan reads the whole table → HMAC + AES on every page. Searchable-encryption schemes that keep vectors ciphertext-side have "high computational overhead" and are not real-time. | Slow queries as the index grows; temptation to weaken crypto. | Keep the ANN index structure so scans stay bounded (don't full-scan). Use a **singleton connection** (avoid repeated key derivation), **batch in transactions**, index join/filter columns, run `ANALYZE`, and consider a larger page size. Accept the 5-15% overhead; do **not** attempt homomorphic/searchable-encryption for vectors (research-grade, not real-time). Local-first encrypted vector DBs (e.g. SimpleVecDB on SQLCipher) exist and work. |
| **Major** | **SQLCipher cross-platform build friction.** GitHub issues confirm: cross-compiling to Windows from Linux is painful; Windows needs OpenSSL + Tcl + MSVC/nmake; Linux/macOS support was dropped from some package managers (vcpkg); "unresolved external symbol" link errors on Windows are common. | Solo dev burns days on build toolchains per platform. | Use language bindings that **bundle** SQLCipher rather than cross-compiling C yourself: Rust `libsqlite3-sys` with the `bundled-sqlcipher` (+`-vendored-openssl`) feature; `better-sqlite3-multiple-ciphers` / `@journeyapps/sqlcipher` for Node/Electron; `sqlcipher3`/`pysqlcipher3` for Python. **Build natively per-OS in CI** (GitHub Actions matrix), not via cross-compilation. |
| **Major** | **`safeStorage` on Linux is weak/inconsistent.** Falls back to hardcoded plaintext "encryption" if no gnome-libsecret/kwallet is present; on Windows/Linux it does not protect against other apps under the same user. | False sense of security on Linux; key exposure. | Treat OS store as a convenience KEK only (the recovery-code slot is the real durable secret). Detect missing secret store on Linux and warn / require a master password there. |
| **Minor** | **Re-opening the DB connection per query.** | Pays PBKDF2 (256k iters) every open → orders-of-magnitude slowdown. | Singleton/pooled connection held open. |
| **Minor** | **Weakening crypto for speed** (`cipher_use_hmac=OFF`, low `kdf_iter`). | Loses tamper detection / weakens key. | Don't. Use a RAW key + singleton connection to get speed without lowering security. |

Verification: performance & build items verified/corroborated (Zetetic docs + SQLCipher/vcpkg GitHub issues); key-loss items verified (multiple backup/recovery sources).

---

## 5. Deprecated / Discouraged in 2026 (Research Question 5)

| Item | Status | Replacement |
|---|---|---|
| **`keytar` / `node-keytar`** | **Archived Mar 25, 2026** (repo read-only). VS Code, Element, etc. migrated off it. | **Electron `safeStorage`** (built-in, no native dep) or a maintained `keyring` binding. verified |
| **Tauri Stronghold plugin** | **"No longer recommended; will be deprecated and removed in Tauri v3."** | **SQLCipher via `libsqlite3-sys` (`bundled-sqlcipher`)** + OS `keyring` crate for the KEK. corroborated |
| **PGP / GnuPG for file-at-rest encryption** | Discouraged (complex, foot-guns, poor defaults) | **age** or **libsodium `secretstream`**. corroborated |
| **Passphrase → DB key with no recovery slot** | Anti-pattern | Envelope encryption + recovery code (§2). |
| **Rolling your own crypto** | Never | SQLCipher / libsodium / Tink / age. |
| **Electron `safeStorage` *synchronous* API** | Discouraged | Async `encryptStringAsync` / `decryptStringAsync` (supports key rotation, handles store unavailability). verified |

**Not deprecated (still correct in 2026):** AES-256 (GCM for new AEAD work; CBC+HMAC as SQLCipher uses is fine), Argon2id (OWASP top pick), PBKDF2-HMAC-SHA256 @ ≥600k iters (only FIPS-approved KDF of the set), SQLCipher itself, libsodium, age, Tink.

---

## 6. Recommended Architecture (synthesis for the architect)

```
                      ┌─────────────────────────────────────────┐
                      │   Random DEK (256-bit)  — encrypts data  │
                      └───────────────┬─────────────────────────┘
        wrap(DEK) by each KEK slot:   │
   ┌──────────────────────┬──────────┴───────────┬───────────────────────┐
   │ Slot 1: OS keychain  │ Slot 2: Recovery Code │ Slot 3: Master pw     │
   │ (safeStorage/keyring)│ (printed, one-time)   │ (opt-in, Argon2id)    │
   │ default, zero-UX     │ escape hatch, durable │ "even-a-thief" mode   │
   └──────────────────────┴───────────────────────┴───────────────────────┘
                                  │ DEK unlocks ↓
   ┌───────────────────────────────────────────────────────────────────────┐
   │ SQLCipher DB  →  audit log  +  vector index/metadata (AES-256, HMAC)   │
   │ libsodium secretstream  →  uploaded document blobs (same DEK)          │
   └───────────────────────────────────────────────────────────────────────┘
   Baseline underneath everything:  OS FDE (BitLocker / FileVault) — assumed, not relied upon
```

- **Store choice:** encrypt the audit log and vector-index store with **SQLCipher**; store large original documents as **libsodium-`secretstream`-encrypted files** keyed by the same DEK.
- **Key mgmt:** envelope DEK + 3 KEK slots (OS keychain default, mandatory recovery code, optional master password).
- **Build:** bundle SQLCipher via language bindings; native per-OS CI matrix; never hand-roll cross-compilation.
- **Marketing/ethics language:** "Client documents and audit records are encrypted at rest with AES-256; you hold the keys; a recovery code prevents lockout." Do **not** claim protection against malware on an unlocked, logged-in machine.

---

## 7. Research Gaps / To Verify at Implementation

- **Exact current SQLCipher patch version:** the GitHub releases fetch reported **v4.16.0 (May 2026)**; my training baseline expected the 4.6.x line, so treat the precise number as single-source and **pin/verify at build time** from Zetetic/GitHub. The architectural recommendation (mature 4.x, Community edition) is unaffected.
- **App runtime stack is unspecified** (Electron vs Tauri vs native Python/.NET). The recommendation covers Electron (`safeStorage` + `better-sqlite3-multiple-ciphers`) and Tauri/Rust (`keyring` + `libsqlite3-sys` bundled-sqlcipher); confirm once the stack is chosen.
- **Vector index engine unspecified.** If using a dedicated engine (FAISS/hnswlib/`sqlite-vec`) rather than raw SQLite tables, re-check how its on-disk index interacts with SQLCipher (an index living *outside* SQLite needs its own file encryption via the same DEK). Not verified for a specific engine here.
- **FIPS requirement:** if a client/agency ever mandates FIPS 140, that forces SQLCipher Enterprise FIPS (paid) + PBKDF2 (not Argon2). Not expected for solo TX attorneys but worth a note in the ethics/marketing copy.
- **Recovery-code escrow UX** (print vs encrypted file vs QR) not researched in depth — a product-design follow-up.

---

## 8. Sources (accessed 2026-07-06)

**Official docs (high reliability):**
- Zetetic — SQLCipher product / design / performance: https://www.zetetic.net/sqlcipher/ , https://www.zetetic.net/sqlcipher/design/ , https://www.zetetic.net/sqlcipher/performance/
- SQLCipher GitHub (releases, cross-platform issues): https://github.com/sqlcipher/sqlcipher , https://github.com/sqlcipher/sqlcipher/issues/176 , https://github.com/sqlcipher/sqlcipher/releases
- Electron `safeStorage`: https://www.electronjs.org/docs/latest/api/safe-storage
- Tauri Stronghold (deprecation) + Security: https://v2.tauri.app/plugin/stronghold/ , https://v2.tauri.app/security/
- libsodium `secretstream` / encrypted files: https://libsodium.gitbook.io/doc/secret-key_cryptography/secretstream
- Google Cloud / AWS envelope encryption: https://docs.cloud.google.com/kms/docs/envelope-encryption , https://docs.aws.amazon.com/eks/latest/userguide/envelope-encryption.html

**Ecosystem / migration (medium-high):**
- keytar archival + safeStorage migration: https://github.com/microsoft/vscode/issues/185677 , https://github.com/element-hq/element-desktop/issues/1947 , https://freek.dev/2103-replacing-keytar-with-electrons-safestorage-in-ray
- Tauri + SQLCipher (Rust/sqlx): https://mhmtsr.medium.com/building-a-local-first-password-manager-tauri-rust-sqlx-and-sqlcipher-09d0134db5bc , https://github.com/tauri-apps/plugins-workspace/issues/2528
- Local-first encrypted vector DB on SQLCipher: https://github.com/CoderDayton/SimpleVecDB
- Key-slot + recovery-code design (Bramble): https://github.com/flythenimbus/bramble

**Legal / ethics (medium-high):**
- ABA Formal Opinion 477R (cloud security & attorney ethics): https://nonasec.com/resources/aba-opinion-477r-attorney-cloud-security
- Safeguarding Client Data (IADC / Michigan Bar): https://www.iadclaw.org/assets/1/7/7_(ETHICS)_Ries_Safeguarding_Client_Data.pdf
- 2026 law-firm data security guidance: https://www.clio.com/blog/data-security-law-firms/ , https://cyberdefenseagent.ai/guides/law-firm-cybersecurity-guide

**Crypto guidance (medium-high):**
- Password hashing / KDF 2026 (Argon2id, PBKDF2 600k, FIPS): https://guptadeepak.com/research/password-hashing-guide-2026/ , https://securityboulevard.com/2026/06/bcrypt-vs-argon2-vs-scrypt-vs-pbkdf2-a-2026-decision-framework/
- AES-256 status 2026: https://passwork.pro/blog/aes-256-encryption-unbreakable-2026/
- "What to use instead of PGP" (age/libsodium): https://soatok.blog/2024/11/15/what-to-use-instead-of-pgp/
- OS keychain threat model / same-user malware: https://www.sentinelone.com/blog/session-cookies-keychains-ssh-keys-and-more-7-kinds-of-data-malware-steals-from-macos-users/

**Disk encryption comparison (medium):**
- BitLocker vs FileVault: https://www.donemax.com/wiki/filevault-vs-bitlocker.html , disk-vs-file encryption: https://axcrypt.net/blog/disk-encryption-vs-file-encryption/

---

## 9. Structured Summary (machine-readable)

```json
{
  "recommendation": "Defense in depth: OS FDE as baseline + application-level SQLCipher (audit log + vector index) + libsodium secretstream (document blobs), all keyed by an envelope-encrypted DEK with three KEK slots (OS keychain default, mandatory one-time recovery code, optional master password).",
  "confidence": "medium-high",
  "core_library": {"name": "SQLCipher", "line": "4.x", "latest_seen": "v4.16.0 (May 2026, single-source - pin at build)", "cipher": "AES-256-CBC + HMAC-SHA512 + PBKDF2-HMAC-SHA512 256k iters", "license": "Community open-source; Commercial from ~$999/yr", "overhead": "5-15%", "verification": "verified"},
  "key_management": {"pattern": "envelope DEK/KEK key-slots (LUKS-style)", "slots": ["OS credential store (safeStorage/keyring)", "one-time printable recovery code", "optional Argon2id master password"], "verification": "corroborated"},
  "file_encryption": {"choice": "libsodium crypto_secretstream (XChaCha20-Poly1305)", "alternatives": ["age", "Tink"], "verification": "corroborated"},
  "deprecated": ["keytar (archived Mar 2026)", "Tauri Stronghold (removed in v3)", "PGP/GnuPG for files", "passphrase->DBkey with no recovery slot", "safeStorage sync API", "custom crypto"],
  "top_pitfalls": ["no recovery slot = permanent lockout", "vector full-scan over encrypted pages is slow", "SQLCipher cross-compile pain (build native per-OS)", "safeStorage weak/plaintext-fallback on Linux"],
  "legal_basis": ["ABA Model Rule 1.6(c)", "ABA Formal Op. 477R", "~40-42 states duty of tech competence, encryption-at-rest = minimum reasonable standard"]
}
```
