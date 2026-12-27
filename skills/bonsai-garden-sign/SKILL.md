---
name: bonsai-garden-sign
description: >
  Derive an agent's signing key from a master salt and sign with it, without the
  private key ever touching disk. HKDF-SHA256 (info "ed25519-agent-key") → Ed25519, with OS-native custody
  (macOS Keychain, Linux Secret Service, Windows DPAPI) behind one interface.
  The signing half of the garden's identity layer — mechanism only, no roster.
version: 1.5.7
---
> **Integrity first.** Before you read or run anything else in this package, run `node scripts/integrity/verify-manifest.mjs` from this skill's base directory. It checks every file against the sealed `MANIFEST.json` and asks the published keys at bon-sai.garden whose seal that is. Anything but `ok` (no `node`, no verifier, no key, no answer, a mismatch) means stop: use nothing here, and tell the gardener exactly what it said. A tampered file is not executed.

# Bonsai Sign

**What this is.** The capability behind every signature in a garden: take a master salt held in OS-native custody, derive a per-agent key from it, and sign. The private key is derived on use and never written down.

**Why it is in core.** It is a *capability*, not an instance — any garden needs to sign, and nothing here names an agent, reads a registry, or knows a roster. `bin/sign.mjs` says so of itself: *"Deliberately does NOT read any registry or locked-salts file on its own."* The salts and keys that make it **our** garden's signatures live in pot. See `LAYERS.md` → *capability vs. instance*.

```
lib/derive-key.mjs       master salt + agent id  →  Ed25519 keypair (HKDF-SHA256);
                         master salt + garden id →  the garden's salt secret (deriveSaltSecret, spec-gardeners-keys 6.7)
lib/custody-provider.mjs one interface over the three OS key stores
lib/key-provider.mjs     resolve which key to use, without a registry
custody/macos-keychain.mjs
custody/linux-secret-service.mjs
custody/windows-dpapi.mjs
bin/sign.mjs             the CLI entry point
sign-service.mjs         the long-running service form
```

## Using it

```bash
node skills/bonsai-garden-sign/bin/sign.mjs --help
```

The caller supplies the agent id and the material to sign. Where the master salt lives is the custody provider's business; where the agent ids come from is the caller's. This skill answers one question — *what is the signature?* — and deliberately knows nothing else.

## Relocated 2026-09-14

Was `tools/runtime/kanji-identicon`'s sibling at `tools/runtime/keyring/`. That directory name said *runtime*, which under `LAYERS.md` means *secure read/write into the garden repos* — a different layer. The code never moved; the label was wrong. The Aruji, 2026-09-14: *"I think the label is wrong."*

## Two forms, and the verbs that write and read each

| verb | form | covers | lands |
|---|---|---|---|
| `seal` | **embedded** | `body-hash` over the canonical body, frontmatter excluded | **into** the document's frontmatter |
| `verify` | **embedded** | the same, recomputed | a verdict |
| `sign-verify` | **embedded** | `seal`, then `verify` what was written | both |
| `sign-sidecar` | **detached** | `body-hash` over the file's **exact bytes** | a `.bonsaisig` beside it |
| `verify-sidecar` | **detached** | the same, recomputed | a verdict |
| `sign` | **detached** | the same | an envelope on **stdout**; writes nothing |

```bash
node bin/sign.mjs seal           --agent-salt <salt> --file <doc.md>    --as <slug>
node bin/sign.mjs verify         --file <doc.md>    [--keys published|garden]
node bin/sign.mjs sign-sidecar   --agent-salt <salt> --file <any-file>  --as <slug>
node bin/sign.mjs verify-sidecar --file <any-file>  [--keys published|garden]
node bin/sign.mjs verify-sidecar --file <any-file>  --keys pot --pot <dir> [--expect-fp <fp32> | --pins <file>]
```

**Whose keys a verdict trusts** (`references/trust-anchor.md`). By default, the published keys: the seal goes to `https://bon-sai.garden/verify`, and the answer is believed only when the workshop verifier key has signed it. If the site cannot be reached, the verdict is `keys-unreachable`, which is a FAIL. There is no offline pass and no fallback. A slow, broken or garbled answer is asked for again, three attempts in all within 30 seconds; a definitive refusal is never asked twice (`RETRY` in `lib/published-keys.mjs`). `--keys garden` reads the signer's key from a garden checkout instead. It is for host tooling that holds the source the site is built from, and it has to be named.

**The call home's receipt, and one question about one root** (`lib/published-keys.mjs`, used by `bonsai-garden-keys`). `adjudicateReceipt` believes a receipt only when it is in the expected format, `ok: true`, signed under the pinned verifier key and for the envelope that was sent; a check given no format, or no envelope to check against (a 64-hex hash, a 32-hex root, a `sequence` that is a count when one is named), believes nothing (`receipt-unchecked`). `lookupFingerprint` posts a fingerprint and nothing else, and only a 32-lowercase-hex one (`bad-fingerprint` otherwise, nothing posted); it believes a relayed or lapsed answer only when the same key has signed it and it echoes the fingerprint asked. An answer that carries `until`, `expires` or `created`, any key of `relayed` beyond `root`, `namespace`, `custody`, `lab-preview` and `holder` (the garden's ULID, `garden`, is not one of them: it is the planting day), a day or an epoch by shape (the verifier's issue time and the asker's echo aside), or a `lapsed` that is not `true`, is the miss; so is one whose `relayed.holder` is absent, not a string or none of the three words `HOLDERS` holds (`gardener`, `shin`, `garden`: what the garden lists the key as, its own word and unchecked, never guessed), one with a `kind` beside `relayed` (the origin's frames are for its own kin), one with a `holder` outside `relayed`, and a lapsed one that carries `relayed`; a stray key is drawn as the miss and never dropped, so that a build which put one back fails where it is used; `HOLDERS` and `keyHolders(body)`, the one function that reads which slot of an accepted body a key is in, are core's and are emitted with the reader (`lib/attestation-reader.mjs`), so the origin's store and this reader type the set once; `ok: true` beside `lapsed: true` is malformed. The call home's address, `PUBLISHED_ATTEST_URL`, sits beside the verify address and is moved by no flag, file or variable; `lookupFingerprint` takes its address as an argument with the pinned constant as its default, the one seam a later reading elsewhere needs.

**A package's own list of keys, under the gardener's pin** (`--keys bundle --bundle <package dir>`, `lib/bundle-keys.mjs`; spec-gardeners-keys §11, B10-66). A package of a planted garden carries that garden's latest key list as `identity/garden-attestation.json`; this takes the KEY from it and the TRUST from the gardener's pin, `~/.bonsai-garden/pins/<garden-id>.json` (runbook 7k), in his home and never in the package or the pot, the slug the seal claims choosing which pin is expected. In order: the reader whole and every signature (`lib/attestation-reader.mjs`, the emission of `bonsai-garden-keys`' one reader, `node skills/bonsai-garden-keys/lib/emit-reader.mjs --check` holds it to its master), the seal's key in the body, the pin, the seal under that key. The refusals are `[no-bundle]`, `[envelope-refused]` (the row's name), `[bundle-key-absent]`, `[bundle-untrusted]` (no pin; a body that says `lab-preview: true` is no pin here) and `[pin-mismatch]`; a custodian manifest is refused naming the pot route. No network, no clock. Its yes is `garden-ok`, never `ok` and never `pot-ok`; `verify-manifest.mjs --keys bundle` in a package says the same.

**A pot vouching for its own files** (`--keys pot --pot <dir>`). The pot is named, never inferred from where the file sits, and a registry vouching for its own files is internal consistency, not identity: so it is trusted only as a declared rehearsal (`"lab-preview": true` in its `garden.json`) or under the gardener's pin, kept in his home and never in the pot. `--expect-fp <fp32>` pins one signer; `--pins <file>` (`{"pins": {slug: fp32}}`) pins each signer by their own fingerprint, for a body sealed by more than one hand. Once a pin file is given, a rehearsal declaration is no pin for a signer the file does not name. Its yes is `pot-ok`, never `ok`, so no caller that matches `^ok` takes it for the published verdict. Node only: the Python twin takes `--expect-fp`, not `--pins`.

**`verify-sidecar` is the one that earns its keep.** It is the only thing in the garden that detects a *stale detached seal* — a file edited after its `.bonsaisig` was written. It is what found the garden's stale seals, which were then repaired. Run it before trusting any `.bonsaisig`, including this skill's own.

The verdicts are a fixed vocabulary, because callers branch on them: `ok` · `hash-mismatch` · `bad-signature` · `unknown-signer` · `no-sidecar` / `no-signature` · `bad-sidecar (…)`. On the published path, `unknown-signer` gives way to `rejected`, and five more refusals join it: `keys-unreachable` · `answer-unsigned` · `answer-forged` · `answer-malformed` · `open-unpublished`. Order matters as much as the values: a **fingerprint** that the signer's key does not derive is reported as `bad-signature` *before* the hash is looked at, so a wrong-key seal is never mistaken for a merely stale one.

**Not ported from `tools/sign.py`, deliberately** (decided on the caller evidence, when `sign.py`'s retirement was planned): `unsign`, `info` and `verify-response` — no live caller for any of the three. PNG seals are also not ported: they need Pillow, and `verify` **refuses** a `.png` loudly rather than returning a verdict it cannot compute.

`seal` is the Node port of sign.py, and exists because of the gardener's ruling of 2026-09-15: *"signing is a core concept for the garden. being able to sign md files is a necessity for core."* Under `LAYERS.md` core is the seed — a garden that cannot seal its own constitutions from core alone is not one the rite can deliver.

**It is byte-identical to `python3 tools/sign.py sign`.** Not "compatible": identical. Sealing the same document with either tool produces the same bytes, and a seal from one verifies under the other — 28/28 at function level, 18/18 on round trips including *"identical sealed bytes"* in both directions.

Three things a reimplementation gets wrong, all of which these tests exist to catch:

- the signature is over **`bytes.fromhex(body_hash)`** — the 64 raw hash bytes, not the body, not the hex string;
- the `sign:` block's `fingerprint` is **32 hex chars**, while this skill's own `provider.fingerprint()` returns **eight** under the same name;
- the frontmatter boundary is `sign.py`'s `_FM_RE`, **not** `core/frontmatter.py`'s — they disagree on CRLF.

```
node     test-document-format.mjs           14 unit checks
node     test-published-negative.mjs        39 checks on the published path; --live also asks the site
node     test-published-retry.mjs           29 checks: the transient is retried, a definitive answer never
```

Four more run only where the Python signer sits beside this one: 28 function-level checks and 18 round trips against it, the corpus harness (143 real `.bonsaisig` files, both tools, same verdict), and 85 negative checks, on keys made for the run.

The corpus harness is the one to believe. Fixtures are written by the same hand that writes the port, so they agree with its misunderstandings; the 143 sidecars in the origin garden's repository do not. Nine of them carry genuinely stale seals nobody planted, and the port has to flag exactly those nine — passing 134 and disagreeing on the nine that matter is a failure, not a near miss.

## What it refuses, and why

`bin/sign.mjs` **refuses a document carrying an embedded `sign:` block** (exit 3) and names the tool that owns that form. It produces the *detached* form — `file_hash` over exact bytes, in a `.bonsaisig` beside the file. The *embedded* form — `body-hash` over the canonical body, written into the document's own frontmatter — is `tools/sign.py`'s.

Before 2026-09-15 it signed them anyway: it hashed the whole file, the stale seal included, and returned an envelope with exit 0. Zensai hit it on his own `about-me.md` at the gardener's instruction and nothing said the document had not been sealed. That is the detached-only signer rule.

The guard is narrow. Plain markdown still signs; only a *sealed* document is refused. `lib/document-format.mjs` ports `tools/core/frontmatter.py`'s boundary rather than re-deriving it — and ports its *accessor semantics* too, verified 10/10 against the Python on the awkward inputs. Regression test: `node test-document-format.mjs` (14 checks, the first four on the refusal).

## Open

- Two competing `derive-key.mjs` existed, here and in the origin garden's repository. This is the survivor. The other copy retires with the signing-suite consolidation.
- **`sign-sidecar` takes the salt; `sign.py` looks it up.** sign.py resolves an agent's signing salt from the origin garden's `locked-salts.json`; this skill will not read a registry to find key material (`sign-service.mjs` says why), so the caller names the salt. Every caller repointed in step 3 of `sign.py`'s retirement has to learn that. It is arguably the better contract — it makes the caller say which key it signs with — but it is a real interface difference, not a detail.
- **Seal-open has no published contract.** Its second signature is over an open payload, not a body-hash, so it verifies only with `--keys garden` (`references/trust-anchor.md`).
- **PNG seals have no home in core** and `sign.py` is where they still live. Whoever retires `sign.py` owns that question.
