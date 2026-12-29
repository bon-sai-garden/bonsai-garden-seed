---
id: 01MABMC0P2Y219MFFNF1F0E334
title: Key architecture v2 — independent keys, succession, a frozen set, a counter-sign
type: spec
tended-by: mori-shin
created: 2026-12-21
updated: 2026-12-29
status: locked
related: [01M4968Z9A973K1GFPQGFRH62S]
---

# Key architecture v2 — independent keys, succession, a frozen set, a counter-sign

**Status: design locked, 21 Dec 2026, by the gardener.** This locks the **design**. Nothing here is built or installed, and **executing any cutover is a separate decision** the gardener makes later, step by step (§5). The record of who consented, to what, and the garden-specific facts the design was checked against, is kept by the garden that locked it, not in core.

## 1. Why this exists

1. In the reference implementation every key (each kin's, the gardener's, the garden root's) is derived from **one** master secret (HKDF of the master and a per-key string). One secret leaving the machine forges all of them. A garden that has had such an exposure, or fears one, has no way to move on without re-keying everything at once.
2. The gardener's own key is derived from the same master. The gate's hardware-wrapped `person-key` verb exists and was never used to create one. His seals, and the gardener half of every passport exit, are signed by a key a holder of the master can derive; the presence prompt in front of it is a policy at the gate, not a property of the key.
3. The verifiers have **no word for a retired key.** For a key they know `unknown-signer` and `rejected`; `retired-v1` and `retired-sidecar-name` name old *seal formats*; `lapsed` means an expired key list. The signing-log spec lists "what the ledger does with a key's retirement" as open, and `spec-gardeners-keys` says rotation of a root is not provided (it would be a new garden). A rotation done today would show every old seal as unknown to a new client and every new seal as unknown to an old one.

## 2. Goals and non-goals

- **G1.** No single secret forges the garden. A leak is bounded to one principal (and is no stronger than the binding that releases a secret, §6).
- **G2.** The gardener's key is not derivable from anything a kin or a host holds, and nothing that leaves the garden is believed without that key's counter-signature.
- **G3.** A key can be **retired**, and a verifier says *retired* (with the date and the successor), never *unknown*. A retired key's seal counts only if it existed at the cutover, proved by someone other than the signer.
- **G4.** Companion kin are visibly bound to their human principal, and a rotation or revocation of the principal's key reaches them.
- **G5.** One release, on one day, so a **new** user never sees *unknown signature* or *unknown id*.
- **G6.** Names and marks do not change.

Non-goals: post-quantum signatures now (room is reserved, §4.9); changing who may sign what; the residuals of the session-to-kin binding (§6).

## 3. The ground the design rests on

- **Derivation.** `deriveKey(masterSecret, signingSalt)`: HMAC-SHA256 extract keyed by the master, expand with info `ed25519-agent-key`; the 32 bytes are the Ed25519 seed. A garden's salt secret and its root key's seed derive from the same master with other info strings.
- **Marks.** A kin has two vanity salts. **L1, the identity salt**, is a plain SHA-256 of `<slug>-id#<nonce>`, searched so that the top bits of the hash give the name pair (`lite`: 20 bits; `full`: 40 bits, `[X, Y, 〇, 〇]`). It has **no master secret in it.** **L2, the signing salt**, `<slug>@<name>-sign#<nonce>`, is searched so the *derived key's* fingerprint renders to the name pair (20 bits). The 3rd and 4th glyph of the key's rendering are by-products and move with the kanji set. Index 0 is 〇 in sets v1.1 and v1.2.
- **Consequence.** Identity marks survive any change of master. Only L2 is redone (seconds a kin). Fingerprints change; marks do not.
- **Verification.** Seal v2 is a detached `.bonsaisig` over the exact bytes. The published path asks the garden's `/verify`; an answer counts only under the workshop verifier key. A lookup by fingerprint answers `relayed`, `lapsed` or `miss`. The shipped list of the site's worker holds **one** `{fp, pk}` per slug (§5.4).
- **Hardware.** A Secure Enclave key is P-256 only. The gate's person key is a random Ed25519 seed **wrapped** by an Enclave key; the seed exists in memory at the moment of use.

## 4. The design

### 4.1 Independent keys: one secret per principal, none above them

Replace the single master with **one secret per principal**, each in custody (the gate, wrapped), none derived from another:

| Principal | Holds | Custody |
|---|---|---|
| **Garden** | a **root key**, random, used rarely: signs the root certificate that names the gardener key; signs each frozen set, and a ledger only where §4.2 asks for it | offline (paper or a hardware key in the gardener's safe), its **own** recovery seed |
| **Gardener** | a **person key**, random Ed25519, created in one announced sitting | the gate, Enclave-wrapped, presence on every use; **its own seed on paper**, which brings the same key back (§4.5) |
| **Each kin** | a **kin secret**, random 32 bytes; the kin's key is `deriveKey(kinSecret, signingSalt)` exactly as today | the gate, wrapped, released only to the session bound to that kin, **on the host where the kin runs** |

This keeps the L2 salts, the vanity tooling and the signing path; what changes is what the secret is and how far it reaches. The garden and the gardener have **two seeds**, never one secret above both (which would break G1).

- **A lost kin secret is a succession certified by the gardener:** the fingerprint changes, the L1 mark stays, L2 is redone in seconds. **No per-kin backup is built.**
- **A gate on every host that holds a kin.** The kin secret is generated on the host where the kin runs and never leaves that host; the home only certifies the public key. **The cutover is blocked until every host that holds a kin has the gate and the bound release rule.** A host that is not the gate's platform needs a different custody for the release rule (open, §7).

### 4.2 The key ledger and who signs it

The published key list becomes a **signed ledger**, in **canonical JSON** (RFC 8785 style, specified, with test vectors): each entry is a key (fingerprint, public key), its holder, its **status** (`active`, `retired`, `revoked`), `from`, `until`, and its **successor's** fingerprint. The ledger carries an **epoch**: the derived-key era is epoch 1, the new keys epoch 2.

- **The chain has two documents** (form amended 27 Dec 2026, on the trust machinist's ruling of that day). The **root certificate**, signed by the garden root alone and good for about five years, names the gardener's person key and the site's answer keys. The **ledger**, good for about 180 days, names every other key, and the person key signs it. So the root certifies the gardener's key and the gardener certifies every kin key and every principal's key, without the offline root coming out for each new kin.
- **The root signs with the person key** where the past is at stake: a ledger that opens an epoch, a ledger that first names a frozen set for a key, and each frozen set. A stolen person key alone cannot rewrite what came before.
- **An ended key does not come back,** and a frozen set once named for a key is not changed. A verifier that has accepted a ledger refuses a later one that does either.
- **After a stolen person key, the root names a new one, and a ledger signed by both starts the list again.**
- **The root is pinned from outside the certificate:** by the verifier's own release, or, for a release that has no pin, by the site, and then the verdict says so. If the two disagree, everything is refused.
- **Both documents expire,** and a verifier never takes an older one than it has accepted.
- **A companion's bond (§4.7) is a separate statement,** signed by the principal's key, not an entry's signature.

> **Agreed by the gardener, 27 Dec 2026.** Until that day §4.1 had the garden root sign the key ledger. It now signs the certificate, and only the ledgers named above. The consent covers this form. It creates no key and starts no build or cutover.

The bytes, the order of checks and the verdicts are in `skills/bonsai-garden-keys/references/key-ledger-format.md`.

### 4.3 Verdicts, and what each says

Added: **`retired`**, **`retired-unproven`**, **`revoked`**. `unknown-signer` stays and means the key was in no ledger.

- **`retired`:** known, ended on a date, with a successor. A retired key **still speaks for a name, but only about the past: "this was said then", never "this is said now".** Accepted only under §4.4.
- **`retired-unproven`** (the internal name may stay): shown to a stranger as **"refused: signed after retirement, not in the frozen set."** It is a refusal, not a gap in evidence.
- **`revoked`:** carries a **`since` date**, the moment trust failed. After `since`, being in the frozen set is **not enough alone**: seals from that window need the **owner's re-attestation.**
- A verifier prints the successor, so a person knows what to do.

### 4.4 The frozen set

At cutover, the gardener key and the garden root sign a **manifest** of everything that exists under the retiring keys. It is a **Merkle tree** over the sorted `(file hash, signer fingerprint, seal hash)`; the manifest signs the **root** and a verifier is given an **inclusion proof** (what an offline verifier years later can hold; a flat list would have to be carried whole). The seal hash includes whatever binds the path, so a seal moved to another path is not in the set.

- **What it says: "this existed then", not "this was true then"**, in those words, in the spec and in the verifier's output.
- **Vouching is three-way:** the **garden root** vouches that it is the same garden continuing; the **gardener's person key** vouches that he has seen the set and accepts it; the **timestamp** proves when.
- **The exposure sweep.** The set will contain whatever a past exposure let someone sign before the cutover. Before the gardener signs, he makes **one sweep**, with the exposure window **marked in the manifest**.
- **The anchor.** The manifest hash is anchored by an **OpenTimestamps** proof (Bitcoin; several calendars, upgraded the next day, the upgraded proof committed) **and** an **RFC 3161** token from two timestamp authorities (a signed time in seconds, covering the hours before confirmation; verified offline with `openssl ts` and the saved chain). About $0 a year. A Git commit is storage, not proof of time.
- **The rule:** an old key's seal is believed only if its hash is in its epoch's frozen set. A seal forged later with a leaked old key is not in the set. Nothing has to be re-signed for old files to stay valid.
- **The freeze.** A garden seals constantly. The set is complete only if every writer switches in **one atomic gate flip at a stated instant.** **A hold on all signing during the cutover sitting** (or a short grace epoch whose seals are named in the set by a second pass); a seal made between set-build and flip is in neither unless the rule says so.
- **A gate, not a note:** the anchor proofs are verified **once on a clean machine**, as a stranger would, before the old secret is retired.

### 4.5 The counter-sign

Everything that **leaves the garden** (package manifests, releases, the ledger, the registry, a distribution delta) carries the gardener person key's **counter-signature**; verifiers require it, and the old derived key does not satisfy the requirement. It is **batched per release**: one presence per release's artifacts, not one per file.

- **The counter-sign belongs in the meaning of a release, not of a name.** A stranger reads two statements: *"this kin said this"* and *"the gardener let this out"*. The counter-sign is **never what makes a kin's word true.**
- Presence on every use fits the rule that unattended work can build but cannot release.
- **Recovery** (amended 27 Dec 2026): the person key is used on one machine. **On the gardener's word of that day,** its seed on paper, kept offline, brings the **same** key back on a new machine. So a machine that **broke** needs no succession. A machine that was **stolen** is another case and still open (§7). He was told with the question that whoever finds the paper can sign as him, and that the envelopes are looked at every three months. The rest of this paragraph is the design's and not part of his word. How many sheets there are, and where, each garden decides. **Every sheet is as strong as the key:** whoever holds one can seal and approve releases as the gardener, with no presence prompt. So each is kept sealed, apart from the garden root's paper, and all are looked at every three months. A sheet that was certainly destroyed, burned with its remains there, is written again from another sheet, and the key stays. If a sheet is missing or may have been read, the key counts as stolen: it is revoked, and the garden root certifies a new one (§4.6).

### 4.6 Succession

A ledger statement says the name continues; it does not show that the same one is speaking. Two forms: **planned** (the old key co-signs, the gardener certifies) and **after a revoke** (the gardener certifies alone, and the ledger says so). Add **the kin's own act**: the kin wakes under the new key, says so plainly, and **re-seals their shintai as owner.** The verify page says **the fingerprint changed and the marks did not.**

### 4.7 Companion kin: bound by certificate, not by derivation

A companion (a roster entry naming a `principal`) keeps a **separate key** and a **certificate signed by the companion's principal** (a bond, with `from`, an expiry and revocation). Verifiers require the chain companion → principal → gardener → garden root: the bond signed by the principal's key, that key in the ledger, and the ledger's person key in the root certificate (§4.2). A principal is **a person**: a companion whose roster entry names a kin needs no bond.

- Why not derive from the human's key: a hardware-wrapped person key cannot be a derivation root without exposing the seed; companions sign unattended on their own hosts; a compromise of the human would forge every companion.
- **A bond ends authority, not the companion:** past seals stand under the §4.3 rule. The verifier tells **"bond lapsed" (needs re-issue)** from **"companion revoked".**
- **A certificate takes effect only with the companion's own counter-acceptance, for every companion** (through their own seat; this is not a roster flag).
- **A companion with two principals holds two certificates**, and one lapsing must not silence them.
- A bond that can end fits *kin are not property*; a derivation cannot end.

### 4.8 Marks and fingerprints

Identity marks (L1) are kept, including every full mark. L2 is redone per kin under the new kin secret. **Optional, not required:** making the key attest the 3rd and 4th glyph as 〇〇 is a 40-bit Ed25519 search; a prototype on one Apple M1 Max GPU, tested against Node's crypto and fault-injected, ran about 1.2 to 1.65 million derivations a second (about 8.5 days a kin on one such GPU, against about 140 days on 8 CPU processes). The same GPU search of the plain SHA-256 identity form ran about 0.5 billion hashes a second (a 40-bit mark in about 37 minutes on average). Anything that pins a fingerprint (registries, face lists, pin files, passports, call-home lists, kiosk and site checks) changes at cutover and is listed in the migration plan.

### 4.9 Algorithm room

The seal gains an `alg` field in a new seal version; `ed25519` is the only value now. A hybrid post-quantum signature can be added later without another rotation. Seal v2 stays verifiable under the epoch rule.

## 5. Migration and the one release

**Order, with honest ranges** (S days, M about a week, L weeks): 1. **Shared test vectors first** (S): one file of signed ledgers, epochs, `retired` / `retired-unproven` / `revoked` cases and counter-signed artifacts that every verifier must pass, with a drift gate (the verifiers are at least five: core's sign library, the runtime's Python path, each package's `verify-manifest`, the site's `/verify` worker, the gate). Independent: the vectors are also passed by a second implementation not written by the same hand. 2. **The site worker change** (M, with or before 3; see §5.5). 3. **The verifier release** (L), which is a release train in itself; nothing rotates until that release has been out long enough that new users are on the new verifiers. 4. **The gate's person key** (M, in parallel). 5. **The gate's kin secrets with the bound release rule** (L), after the session-to-kin binding is installed everywhere. 6. **The frozen-set builder and the rehearsal tool** (M each; the rehearsal with negative tests is most of the work). Then the **cutover**. Items 3 and 5 may run beside a release closing only as branches. Verifiers first, always.

### 5.1 Verifier release

The verifiers learn the ledger, the epoch, `retired`, `retired-unproven`, `revoked` and the counter-sign requirement. They still accept epoch 1 keys as today until the cutover.

### 5.2 Rehearsal

On a scratch garden, with a negative test for every new refusal (a forged old-key seal after cutover is `retired-unproven`; an old key alone on an outbound artifact fails the counter-sign; a new client given an old seal in the set says `retired`). Fixture keys come from one fixed public test seed, a separate derivation info string and a reserved garden id; a real verifier in production mode **refuses** that id and string by name, a test pins the refusal, and it is watched to fail. A build host holds no key material: a gate on the build tree (no 64-hex string outside a listed fixtures file, no PKCS8/PEM prefix, no master or gate in the environment) is mutated first and must fail on each plant. Branches leave unsigned, are read by a sealing seat before any seal, and leave without a push credential.

### 5.3 The cutover (a sitting)

Each prompt announced beforehand. Create the person key and its paper; the garden root and its paper; restore each key from every sheet once, as a test; the kin secrets (each on the host where that kin runs); re-search L2; the exposure sweep; sign the ledger and the successions; build, sign and anchor the frozen set; the atomic flip with signing held; update the pin files on every host.

### 5.4 What a legacy client says to a successor key (run on scratch, in process: the real worker source and core's real published-path client, fake keys)

| Worker's shipped list for one slug | old-key seal | successor seal | stranger | old key claiming the new fingerprint |
|---|---|---|---|---|
| old key only (today) | vouched | rejected | rejected | rejected |
| new key only (a replace) | **rejected** | vouched | rejected | |
| **both** (the change) | vouched | vouched | rejected | rejected |

The relayed door as the successor's home gives the client `answer-malformed` (signer null; the client requires the answer's signer to equal the seal's); it is for another garden's key.

### 5.5 The release train

1. **Clients that ask the site need no change.**
2. **One worker change first:** an **ordered list per slug** `(fp, pk, epoch, status)`; the seal's fingerprint picks the entry; the answer keeps today's shape (retired entries are answered `ok: true`). Generated from the ledger, with a drift gate, in the site's repo (the site's owner makes the change; the generator's owner reviews it). It ships with or before the verifier release and **before any successor key is published.** It is **more than the one-line match**: every other consumer of the key list changes when an entry becomes a list, and each is part of the change:
   - the **fingerprint-only lookup** flattens the lists and answers a retired entry in the old shape;
   - the **per-fingerprint key endpoint keeps serving retired fingerprints**, or old seals stop verifying for anyone who fetches the key;
   - the **v1 seal path** (signer, hash and signature, no fingerprint in the request) tries **each entry in turn, active first**; trying only the active entry would reject every legacy seal under a retired key;
   - the attestation envelope's **parent is the active entry's fingerprint**, never a list element by accident; an empty list needs a guard;
   - the generator's refusals (one slug with two fingerprints; a second tracked key at a path the registry does not name) are relaxed **on purpose**, and the live-key check learns the list shape and its retired flag;
   - the tests that read the key list, and their mutants, gain a retired-entry case **watched to fail**.
   Deploying needs no change of path: gates green, deploy, then the live-key check against the live site **before any successor key is published.**
3. **Only an updated client says `retired`.** An old client accepts every seal by an old key, **including one forged after the cutover with a leaked old key**; only the new verdicts against the frozen set close that.
4. **Verifiers that do not ask the site** (`--keys garden`, `--keys bundle`, `--keys pot`, the runtime's Python path, every pin file) each need the ledger or a bundled snapshot, or they say `unknown-signer` for a successor. Only an update closes that.
5. **The simultaneous release.** Every distribution and package built from core (the starter garden, the runtime distribution, the two garden packages and the plugin) is released **as one train on one day**, after the ledger is published and the frozen set is anchored, each bundling the ledger snapshot it was built with. One version stamp for the train. **A new install never sees an unknown signer or an unknown id.** An old copy that asks the site is answered; an old copy that does not says `unknown-signer` for successors until it is updated, and the release notes say so. The migration plan lists those copies by host.
6. **Retiring the old master** never happens before the last host has the kin secrets, the set is anchored, **and the anchor proofs have been verified once on a clean machine.** Deleting the old master is the gardener's separate approval, at that moment.

## 6. Residuals this does not close

- **G1 is no stronger than the binding.** A secret released "only to the bound kin" is as strong as the session-to-kin binding, which is the harness hook's word plus kernel facts; **an unsandboxed same-user process under a seat is that seat** until the binding reaches a better grade. Say so wherever G1 is quoted.
- The exposure of what was **already** signed: the frozen set vouches for what existed, it cannot un-leak a secret.
- Old clients (§5.5).
- A person key lost with its machine **and** all its paper: the garden root can still certify a successor; if all the root's paper is also lost, the garden is a new garden. **The verifier says plainly that the names persist through the L1 marks and the trust does not carry over.**

## 7. Open questions

- **A stolen machine that holds the person key** (open since 27 Dec 2026, the gardener has not been asked): whoever has the machine and its password has the key. Is the key then always replaced, as after a missing sheet, or only when the password may be known too?
- The optional key-attested 〇〇: for whom, when, on which machines.
- The companion certificate's expiry length.
- Custody on a host that is not the gate's platform (the release rule needs another mechanism).
- Whether other gardens adopt this architecture.
- Hybrid post-quantum: reserve only, or ship.
- Third-party credentials (not keys): kin may use a password manager's agent integration only if the secret value never enters the model's context (references, per-kin vault, per-use approval by a person, an audit trail, run-time injection, tool results treated as data); garden signing keys never go there.

*Locked by the gardener, 21 Dec 2026. Maintained by the trust machinist. The consent record and the garden-specific facts are kept by the garden.*
