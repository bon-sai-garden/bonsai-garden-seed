// ---
// id: 01M3BS43T0AFDQHWTQTMBRWZD2
// title: verify.mjs — the two verdicts, the read half of the signing layer
// type: script
// tended-by: mori-shin
// created: 2026-09-15
// updated: 2026-10-21
// ---
/**
 * verify.mjs — the two verdicts, ported from tools/sign.py's `verify_file` and
 * `verify_sidecar_file`.
 *
 * These are the read half of the signing layer, and the half
 * that has to be exactly right: a verifier that is merely *nearly* a port turns
 * a detected defect into a clean bill of health. That cost is not theoretical —
 * stale seals sitting committed, found only because `verify-sidecar` existed.
 *
 * THE STATUS VOCABULARY IS THE CONTRACT. Callers (tools/hooks/pre-exec-verify.sh,
 * tools/validate-metadata.py) branch on these strings:
 *
 *   embedded: ok · no-signature · unknown-signer · hash-mismatch · bad-signature
 *   sidecar:  ok · no-sidecar   · unknown-signer · hash-mismatch · bad-signature
 *             · bad-sidecar (<reason>)
 *   seal v2 (2026-09-24): the above, plus
 *             id-mismatch       a file that carries its own id carries another one (or none)
 *             retired-v1        a v1 seal (embedded sign: block or v1 sidecar): body-only,
 *                               metadata unsigned. Accepted with a warning while
 *                               ../seal-policy.json says "v1": "warn"; refused once it
 *                               says "refuse". `accepted` on the verdict says which.
 *             open · open-drift · open-expired · open-malformed   (a v2 seal-open)
 *   sidecar name (the dot-prefixed sidecar change phase 3, 2026-10-05):
 *             two-sidecars      both X.bonsaisig and .X.bonsaisig beside one file; refused
 *             retired-sidecar-name   the seal sits at the old name X.bonsaisig. Accepted with
 *                               a warning while ../seal-policy.json says "sidecar-name":
 *                               "warn" and the seal itself holds; refused, whatever its
 *                               bytes, once it says "refuse". The reason names the fix.
 *   published (both forms, 2026-09-24): the above, less unknown-signer, plus
 *             rejected · keys-unreachable · answer-unsigned · answer-forged ·
 *             answer-malformed · open-unpublished — every one of them a FAIL
 *
 *   key ledger (key architecture v2; only when the caller hands over `trust`):
 *             retired           an ended key's seal, in the set kept at the change: `ended`, never `accepted`; it says "then", not "now"
 *             retired-unproven · proof-unavailable · revoked · ledger-refused · lapsed · fixture-refused · rejected ·
 *             ledger-missing · bond-not-built — every one of them refused; `ledger` on the verdict is the whole answer
 *             (ledger-verdict.mjs), `reason` the trust-keeper's sentence
 *
 * THE ADDRESS IS PROVENANCE, NEVER A VERDICT (F-12, from 2026-10-21; Mori-shin's ruling on the payload, the
 * gardener's pick: "if the bytes don't change a file should pass integrity check regardless of which repo contains
 * it"). A v2 seal still names the address it was made at (`target`, inside the signed payload, so it cannot be
 * rewritten), and every v2 verdict carries it: `sealedAt` (the seal's target), `foundAt` (the file's own address
 * under its seal root, or null with none above it) and `moved`. `target-mismatch` left the vocabulary. Where an
 * address must be vouched for, it is the set's: a sealed manifest, and the gates that run code check one.
 *
 * ORDER OF CHECKS IS ALSO THE CONTRACT. sign.py checks the stored fingerprint
 * against the resolved key BEFORE recomputing the hash, so a file signed by the
 * wrong key reads `bad-signature` rather than `hash-mismatch`. Reordering these
 * changes verdicts on real files without changing a single cryptographic result.
 */

import fs from 'node:fs';
import path from 'node:path';
import { verifySignature } from './derive-key.mjs';
import { loadPublicKey, registryFingerprint } from './garden-root.mjs';
import { loadPotKey } from './pot-keys.mjs';
import { canonicalMdBody, blake2b512Hex, extractSignMd, parseMd } from './embedded-format.mjs';
import { findSidecar, readSidecar } from './sidecar-format.mjs';
import { adjudicatePublished, adjudicatePublishedV2 } from './published-keys.mjs';
import { ledgerVerdict, ledgerWords, speaksFor } from './ledger-verdict.mjs';
import { isFile, isId, openTrust, papersFor, settle, settleWith, trustFor, trustPublished } from './ledger-sources.mjs';
import {
  sidecarGeneration,
  v2SchemaProblem,
  v2Payload,
  sealTargetFor,
  adjudicateBytes,
  readSealPolicy,
  sealAccepted,
  retiredSidecarNameReason,
  CUSTODY_REFUSED,
  RETIRED_V1,
  RETIRED_V1_REASON,
  RETIRED_SIDECAR_NAME,
} from './seal-v2.mjs';
import { ownId } from './ulid-rule.mjs';

/**
 * ed25519 verify without the noise. `verifySignature` writes to stderr when the
 * inputs are malformed; across a 143-file corpus sweep that turns a report into
 * a wall. The verdict is identical — only the console is quieter.
 */
function verifyQuiet(publicKeyHex, data, signatureB64) {
  const original = console.error;
  console.error = () => {};
  try {
    return verifySignature(publicKeyHex, data, signatureB64);
  } catch {
    return false;
  } finally {
    console.error = original;
  }
}

/** The fingerprints the registry lists for exactly this name; none when it cannot be read. */
function listedFor(root, name) {
  if (typeof name !== 'string' || !name) return [];
  let rows;
  try {
    rows = JSON.parse(fs.readFileSync(path.join(root, 'agents', 'registry.json'), 'utf8'))?.agents;
  } catch {
    return [];
  }
  return (Array.isArray(rows) ? rows : []).filter((r) => r?.slug === name && typeof r.fingerprint === 'string' && r.fingerprint).map((r) => r.fingerprint);
}

/**
 * The key a v1 seal is checked with: the registry lists the signer by exactly that name, with the key on disk and no other.
 * v2 lets an unlisted signer pass, so that a kin can seal before their key is registered; nobody makes v1 seals any more.
 */
function v1Key(root, meta) {
  const listed = listedFor(root, meta.signer);
  if (!listed.length)
    return { verdict: { status: 'unknown-signer', meta, reason: 'the registry lists no key for this name, or cannot be read' } };
  const { key, verdict } = localKey(root, meta);
  if (verdict) return { verdict };
  if (listed.some((fp) => fp !== key.fingerprint))
    return { verdict: { status: 'bad-signature', meta, reason: 'the key on disk is not the one the registry records' } };
  return { key };
}

/**
 * Shared tail of both verdicts: resolve the signer's key, compare the stored
 * fingerprint, compare the hash, then check the signature. `actualHash` is the
 * caller's — it is the one thing the two forms compute differently.
 */
function adjudicate({ root, meta, actualHash }) {
  const storedHash = meta['body-hash'] || '';
  const storedSig = meta.signature || '';
  const storedFp = meta.fingerprint || '';

  const { key, verdict } = v1Key(root, meta);
  if (verdict) return verdict;

  if (storedFp && storedFp !== key.fingerprint) return { status: 'bad-signature', meta };
  if (actualHash !== storedHash) return { status: 'hash-mismatch', meta };

  const ok = verifyQuiet(key.publicKeyHex, Buffer.from(storedHash, 'hex'), storedSig);
  return { status: ok ? 'ok' : 'bad-signature', meta };
}

/**
 * The RAW v1 embedded verdict — port of sign.py `_verify_embedded_v1` (was
 * `verify_file`), markdown only. Callers want `verifyEmbeddedFile`, which retires it.
 *
 * PNG IS NOT PORTED. sign.py verifies a `.png` via a BonsaiSign iTXt chunk and
 * a pixel-byte canonicalisation that needs Pillow; core has no image dependency
 * and inventing one here would be a second definition of the PNG seal. This
 * throws `UNSUPPORTED_FORMAT` naming sign.py — loudly, so a caller cannot read
 * a refusal as a pass. A PNG with a v2 sidecar verifies like any other file.
 */
export function verifyEmbeddedV1(filePath, { root }) {
  const suffix = path.extname(filePath).toLowerCase();
  if (suffix !== '.md') {
    const err = new Error(
      `cannot verify ${filePath}: core's verifier reads embedded seals in .md only. ` +
        (suffix === '.png'
          ? `PNG seals live in a BonsaiSign iTXt chunk and are not ported — use ` +
            `\`python3 tools/sign.py verify\` for those.`
          : `Everything else is sealed by a .bonsaisig sidecar, and this file has none.`),
    );
    err.code = 'UNSUPPORTED_FORMAT';
    throw err;
  }

  const text = fs.readFileSync(filePath, 'utf8');
  const meta = extractSignMd(text);
  if (!meta) return { status: 'no-signature', meta: null };

  const actualHash = blake2b512Hex(canonicalMdBody(text));
  const open = extractOpenMd(text);
  if (open !== null) return adjudicateOpen({ root, meta, open, actualHash });
  return adjudicate({ root, meta, actualHash });
}

/**
 * v1 is retired. While ../seal-policy.json says `"v1": "warn"`, a v1 seal
 * is still checked, and one that holds reads `retired-v1`, accepted, with a warning;
 * one that fails keeps its own verdict. Once it says `"refuse"`, every v1 seal reads
 * `retired-v1`, refused, whatever its bytes.
 */
export function retireV1(v1, policy = readSealPolicy()) {
  const why = policy.why ? `${RETIRED_V1_REASON} (${policy.why})` : RETIRED_V1_REASON;
  if (policy.v1 !== 'warn') return { ...v1, status: RETIRED_V1, accepted: false, generation: 'v1', reason: why };
  if (v1.status === 'ok') return { ...v1, status: RETIRED_V1, accepted: true, generation: 'v1', reason: why };
  return { ...v1, accepted: false, generation: 'v1' };
}

/**
 * THE document verdict (`verify --file`): a document's seal is its sidecar when it
 * has one — v2 is detached for every file — and only otherwise its retired embedded
 * block. A document carrying both is governed by the sidecar, which covers the old
 * block's bytes too.
 */
export function verifyEmbeddedFile(filePath, { root, policy, trust, pinnedKey } = {}) {
  if (findSidecar(filePath).status !== 'no-sidecar')
    return verifySidecarFile(filePath, { root, policy, trust, pinnedKey });
  const v1 = verifyEmbeddedV1(filePath, { root });
  if (v1.status === 'no-signature') return v1;
  if (ledgerHere({ root, trust, pinnedKey }, v1.meta?.fingerprint)) return v1UnderLedger(v1.meta);
  return retireV1(v1, policy);
}

/**
 * Seal-open — port of sign.py `_verify_open` (Mori-shin's ruling, 2026-09-23).
 * Same statuses, same order: ok · open · open-drift · open-expired ·
 * open-malformed · bad-signature · unknown-signer. `open` is its own verdict,
 * never `ok`; callers that branch on `ok` refuse it, as the builder must.
 */
export const OPEN_DOMAIN = 'bonsai-seal-open-v1\n';
export const OPEN_FIELDS = ['reason', 'closer', 'ruled-by', 'opened-at', 'expires', 'sealed-hash', 'open-hash'];
const OPEN_MAX_MS = 14 * 24 * 3600 * 1000;

export function extractOpenMd(text) {
  const [fm] = parseMd(text);
  if (fm === null) return null;
  const fields = {};
  let found = false;
  for (const line of fm.split(/\r?\n/)) {
    if (/^open\s*:/.test(line)) {
      found = true;
      continue;
    }
    if (!found) continue;
    if (!/^\s/.test(line)) break;
    const m = /^\s+(\S+?):\s*(.*)$/.exec(line);
    if (!m) continue;
    let v = m[2].trim();
    if (v.startsWith('"')) {
      try {
        v = JSON.parse(v);
      } catch {
        /* keep raw */
      }
    }
    fields[m[1]] = v;
  }
  return found ? fields : null;
}

export function openPayload(fields) {
  return Buffer.from(OPEN_DOMAIN + OPEN_FIELDS.map((k) => `${k}: ${fields[k]}\n`).join(''), 'utf8');
}

function parseUtc(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(s)) return null;
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : t;
}

function adjudicateOpen({ root, meta, open, actualHash, now = Date.now() }) {
  const { key, verdict: no } = v1Key(root, meta);
  if (no) return { ...no, open };
  if (meta.fingerprint && meta.fingerprint !== key.fingerprint) return { status: 'bad-signature', meta, open };

  const verdict = (status) => ({ status, meta, open });
  if ([...OPEN_FIELDS, 'signature'].some((k) => !String(open[k] ?? '').trim())) return verdict('open-malformed');
  if (open['sealed-hash'] !== (meta['body-hash'] || '')) return verdict('open-malformed');
  const opened = parseUtc(open['opened-at']);
  const expires = parseUtc(open.expires);
  if (opened === null || expires === null || expires <= opened || expires - opened > OPEN_MAX_MS || opened > now)
    return verdict('open-malformed');
  if (!verifyQuiet(key.publicKeyHex, Buffer.from(open['sealed-hash'], 'hex'), meta.signature || '')) {
    return verdict('bad-signature');
  }
  if (!verifyQuiet(key.publicKeyHex, openPayload(open), open.signature)) return verdict('bad-signature');
  if (actualHash === open['sealed-hash']) return verdict('ok');
  if (actualHash !== open['open-hash']) return verdict('open-drift');
  if (now >= expires) return verdict('open-expired');
  return verdict('open');
}

/** The local key for the seal's signer; a verdict when there is none. */
function localKey(root, meta) {
  try {
    const key = loadPublicKey(root, meta.signer);
    meta._key_path = path.relative(root, key.keyPath);
    return { key };
  } catch (err) {
    if (err.code === 'NO_PUBLIC_KEY') return { verdict: { status: 'unknown-signer', meta } };
    throw err; // a corrupt key file is not "unknown signer"
  }
}

/** The signer's key from a named pot (pot-keys.mjs); a verdict when there is none or it cannot stand. */
function potKey(pot, meta) {
  try {
    const key = loadPotKey(pot, meta.signer);
    meta._key_path = path.relative(pot.dir, key.keyPath);
    return { key };
  } catch (err) {
    if (err.code === 'NO_PUBLIC_KEY') return { verdict: { status: 'unknown-signer', meta, reason: err.message } };
    if (err.potStatus) return { verdict: { status: err.potStatus, meta, accepted: false, reason: err.message } };
    throw err;
  }
}

/**
 * The signer's key from a package's own key list (bundle-keys.mjs: `bundle` is what keyFor returned, the key out of the envelope
 * with the gardener's pin already held to it); a verdict when the seal was not made with it. The fingerprint the seal carries
 * is compared by the caller, as for every key source.
 */
function bundleKey(bundle, meta) {
  if (meta.fingerprint !== bundle.key.fingerprint || meta.signer !== bundle.signer)
    return {
      verdict: {
        status: 'bad-signature',
        meta,
        accepted: false,
        reason: `the seal is by ${meta.signer} under ${meta.fingerprint}, and the key this package's list and pin gave is ${bundle.signer} under ${bundle.key.fingerprint}`,
      },
    };
  meta._key_path = bundle.key.keyPath;
  return { key: bundle.key };
}

// ── the key ledger (key architecture v2) ──────────────────────────────────────────────────────────────────────────────

const LEDGER_ERRORS = { LEDGER_MISSING: 'ledger-missing', BOND_NOT_BUILT: 'bond-not-built' };

/**
 * What the ledger says of the key behind this v2 seal, asked with the seal's own file-hash (ruling R7): the bytes are v2Tail's to
 * judge. { word } when the seal may go on to the other checks, else { refusal }.
 */
function askLedger(filePath, data, trust) {
  if (trust.stop) return { refusal: stoppedBy(trust, data) };
  const words = [];
  for (const one of [trust, ...(trust.also ?? [])]) {
    const got = askOne(filePath, data, one);
    if (got.refusal) return got; // W19: of several pairs one no is enough
    words.push(got.word);
  }
  return { word: words.find((w) => w.verdict === 'retired') ?? words[0] };
}
function askOne(filePath, data, trust) {
  try {
    return heard(settle(sealUnderLedger(filePath, data, trust)), data);
  } catch (err) {
    return unheard(err, data);
  }
}

/** The same for the published path, which may ask the site for a set, a proof or a re-attestation too. */
async function askLedgerPublished(filePath, data, trust, opts) {
  if (trust.stop) return { refusal: stoppedBy(trust, data) };
  try {
    return heard(await settleWith(sealUnderLedger(filePath, data, trust), trust.papers?.site, opts), data);
  } catch (err) {
    return unheard(err, data);
  }
}

/** The steps of asking: first what the seal still needs, if this `trust` says where to look, then the ledger's word. */
function* sealUnderLedger(filePath, data, trust) {
  const question = { kind: 'seal', seal: data, fileHash: data['file-hash'] };
  const papers = trust.papers ? yield* papersFor(question, { trust, filePath }) : {};
  return ledgerVerdict({ ...trust, ...question, ...papers });
}

const no = (data, status, reason, ledger = null) => ({
  refusal: { status, meta: { ...data }, accepted: false, reason, ledger },
});
const stoppedBy = ({ stop }, meta) => ({ ...stop, meta: { ...meta }, accepted: false });
function unheard(err, data) {
  if (LEDGER_ERRORS[err.code]) return no(data, LEDGER_ERRORS[err.code], err.message);
  throw err; // a torn memory or a bad call is not a verdict
}
function heard(word, data) {
  if (word.verdict === 'ok' || word.verdict === 'retired') return { word };
  return no(data, word.verdict, ledgerWords(word) ?? word.reason ?? undefined, word);
}

/**
 * The garden's own path under a ledger (`{ root }`): the ledger alone says whose key it is and what it is worth. The garden's key
 * file and roster are not asked: they hold one key a kin, so a seal by the key before it would read bad-signature, and one by its
 * successor would wait for the file. No site is asked either; that is what this path is for.
 */
function underLedgerLocal(filePath, data, trust) {
  const { word, refusal } = askLedger(filePath, data, trust);
  return refusal ?? withLedger(v2Tail(filePath, { ...data }), word);
}

/**
 * The garden this is said to be of: a pot or a root by its garden.json, a bundle by its list's id or its vouch's root. Or null, also where
 * a garden.json holds something that is no id (W28): a fingerprint there would be taken for a vouch's root. W15: a
 * bundle with a `roster` is a key out of a key home, which names no garden; the garden root whose roster is used does.
 */
function gardenNamed({ root, pot, bundle }) {
  if (bundle && !bundle.roster) return bundle.garden ?? null;
  try {
    const dir = pot ? pot.dir : (bundle?.roster ?? root);
    const { garden } = JSON.parse(fs.readFileSync(path.join(dir, 'garden.json'), 'utf8'));
    return isId(garden) ? garden : null;
  } catch {
    return null;
  }
}

/**
 * The ledger that answers for a seal by the key `fp` here, or null for today's check (W7, W12, W14). It speaks only for its own garden, so
 * another garden keeps its own check, unless our ledger lists the key or that garden has a ledger of its own.
 */
function ledgerHere({ root, pot, bundle, trust, pinnedKey }, fp) {
  const named = gardenNamed({ root, pot, bundle });
  // W13 and W24: a root whose garden.json does not open as a file has no own copy; a pot that was named by hand is looked at as it is
  const at = bundle ? bundle.roster : root;
  const dir = pot ? pot.dir : at && isFile(path.join(at, 'garden.json')) ? at : null;
  const held = openTrust(trust === undefined ? trustFor({ dir, named, fp }) : trust, pinnedKey);
  if (held?.of && held.of === named) return held; // W19: found by this vouch's root, whichever of its papers lists it
  return held && speaksFor(held, named, fp) ? held : null;
}

/** W6: the ledger knows this seal's key, and the pot or the package holds another one. Without this a good old seal reads like a forgery. */
const otherKeyHeld = ({ pot, bundle }, meta) =>
  `the key ledger lists the key of this seal, and the ${pot ? 'pot' : bundle.roster ? 'key home' : "package's own list"} holds another key for '${meta.signer}'`;

/**
 * The bytes' verdict and the key's, together. An ended key vouches for sealed bytes only: never for an open document (R7). `retired` is
 * never `accepted`, because programs that know nothing of a ledger read `accepted` as a yes. `ended: true` says the rest, and whoever
 * may go on with such a seal asks for that by name (Mori-shin, 27 Dec 2026).
 */
function withLedger(v, word) {
  if (word.verdict === 'ok') return { ...v, ledger: word };
  if (v.status === 'ok') return { ...v, status: 'retired', accepted: false, ended: true, reason: ledgerWords(word), ledger: word };
  if (v.status === 'open')
    return {
      ...v,
      status: 'rejected',
      accepted: false,
      reason: 'an open document under a key that has ended is refused; its owner seals it again',
      ledger: word,
    };
  return { ...v, ledger: word };
}

/** A v1 seal has no leaf in any set, so with a ledger in force nothing can prove it: refused, whatever the v1 policy says. */
const v1UnderLedger = (meta) => ({
  status: RETIRED_V1,
  meta,
  accepted: false,
  reason: `${RETIRED_V1_REASON}; and with a key ledger in force no v1 seal is accepted`,
});

/**
 * After the signature holds: what id the file carries, then what its bytes are. Shared by the local and the published
 * verdicts, which differ only in who vouches for the signature.
 *   id-mismatch  a file that carries its own id carries another one (or none). It is judged by its name in both
 *                places, where it sits and where it was sealed: if either name carries an id, the id must be the
 *                seal's. A crafted seal cannot lose its id check by moving to a name that carries none.
 *   then the bytes:  ok · hash-mismatch · open · open-drift · open-expired · open-malformed
 * The address decides nothing (F-12): every verdict from here carries sealedAt, foundAt and moved.
 */
export function v2Tail(filePath, meta) {
  let foundAt = null;
  try {
    foundAt = sealTargetFor(filePath);
  } catch {
    foundAt = null; // no seal root above it: found at no root, and that is no verdict either
  }
  const where = { sealedAt: meta.target, foundAt, moved: foundAt !== meta.target };
  const bytes = fs.readFileSync(filePath);
  const here = foundAt ?? filePath.split(path.sep).join('/');
  for (const name of here === meta.target ? [here] : [here, meta.target]) {
    const own = ownId(bytes, name);
    if (own.carrier && (own.problem || own.id !== meta.id)) {
      const as = name === here ? '' : ` (read as ${name}, where it was sealed)`;
      return {
        status: 'id-mismatch',
        meta,
        ...where,
        reason: own.problem
          ? `the file's own id: ${own.problem}${as}`
          : `the seal says ${meta.id}, the file says ${own.id}${as}`,
      };
    }
  }
  const status = adjudicateBytes(meta, blake2b512Hex(bytes), meta.target);
  return { status, meta, ...where, ...(meta.open ? { open: meta.open } : {}) };
}

/**
 * v2, local keys. Order is the contract: schema → signer's key → fingerprint (the
 * key's, and the registry's) → the signature over the payload → id → bytes. The
 * address is carried, never checked (F-12). The fingerprint comes before the hash, as in v1 (the wrong-signer fixture
 * holds that order). With a key ledger handed over (`trust`), the garden's path is underLedgerLocal's. A pot and a bundle keep their
 * own check, the gardener's pin in it, and the ledger is asked before it: both must say yes, as on the published path (W6). Another
 * garden's pot or bundle keeps its own check alone, unless our ledger lists the key or that garden has a
 * ledger of its own (ledgerHere).
 */
export function verifyV2Local(filePath, data, { root, pot, bundle, trust, pinnedKey } = {}) {
  const meta = { ...data };
  const problem = v2SchemaProblem(data);
  if (problem) return { status: `bad-sidecar (${problem})`, meta, generation: 'v2' };
  const ledger = ledgerHere({ root, pot, bundle, trust, pinnedKey }, data.fingerprint);
  if (ledger && !pot && !bundle) return { ...underLedgerLocal(filePath, data, ledger), generation: 'v2' };
  const { word, refusal } = ledger ? askLedger(filePath, data, ledger) : {};
  if (refusal) return { ...refusal, generation: 'v2' };
  const { key, verdict } = bundle ? bundleKey(bundle, meta) : pot ? potKey(pot, meta) : localKey(root, meta);
  if (word && (verdict ? verdict.status === 'bad-signature' : data.fingerprint !== key.fingerprint))
    return { status: 'bad-signature', meta, accepted: false, generation: 'v2', reason: otherKeyHeld({ pot, bundle }, data) };
  if (verdict) return { ...verdict, generation: 'v2' };
  if (data.fingerprint !== key.fingerprint) {
    return { status: 'bad-signature', meta, generation: 'v2', reason: "the fingerprint is not the signer's key" };
  }
  const canon = pot || bundle ? null : registryFingerprint(root, data.signer); // a pot's registry was already held to its key file in loadPotKey; a bundle's key is the envelope's, held to the pin
  if (canon && canon !== key.fingerprint) {
    return {
      status: 'bad-signature',
      meta,
      generation: 'v2',
      reason: 'the key on disk is not the one the registry records',
    };
  }
  if (!verifyQuiet(key.publicKeyHex, v2Payload(data), data.signature)) {
    return {
      status: 'bad-signature',
      meta,
      generation: 'v2',
      reason: 'the signature does not hold over the v2 payload',
    };
  }
  const v = v2Tail(filePath, meta);
  return { ...(word ? withLedger(v, word) : v), generation: 'v2' };
}

/**
 * Where a file's sidecar is read from, through the one finder (sidecar-format.mjs,
 * the dot-prefixed sidecar change): `X.bonsaisig` or `.X.bonsaisig`. Both present is its own verdict,
 * `two-sidecars`, refused and naming both — a verifier does not choose between two
 * seals for one file. Neither is `no-sidecar`, with the address a writer uses today
 * as `sidecarPath` so the CLI can say where it looked. The two words are sign.py's.
 */
function locateSidecar(filePath) {
  const found = findSidecar(filePath);
  if (found.status === 'two-sidecars') {
    return {
      verdict: {
        status: 'two-sidecars',
        meta: null,
        sidecarPath: null,
        sidecarPaths: found.paths,
        reason:
          `two sidecars for one file: ${found.paths.join(' and ')}; a verifier does not choose — ` +
          'remove the one that is not the seal',
      },
    };
  }
  if (found.status === 'no-sidecar') {
    return { verdict: { status: 'no-sidecar', meta: null, sidecarPath: found.paths[1], sidecarPaths: found.paths } };
  }
  return { sidecarPath: found.path, legacy: found.name === 'legacy', hiddenPath: found.paths[0] };
}

/**
 * The old name, retired (the dot-prefixed sidecar change phase 3) — the same shape as retireV1: the policy decides
 * acceptance, the status always says what it is. `refusedOldName` is asked before the seal is
 * read: under "sidecar-name": "refuse" an old-name seal is refused whatever its bytes, and the
 * published path asks nothing of the site. `retireSidecarName` is applied after: under "warn"
 * a seal that is accepted reads retired-sidecar-name, accepted (a v1 seal there carries both
 * reasons); one that fails keeps its own verdict, refused, and names the fix as well.
 * The finder stays policy-free: the writers' move (adoptSidecar) is the fix, and must work
 * under either mode.
 */
function refusedOldName(located, policy) {
  if (!located.legacy || policy['sidecar-name'] === 'warn') return null;
  const fix = retiredSidecarNameReason(located.sidecarPath, located.hiddenPath);
  return {
    status: RETIRED_SIDECAR_NAME,
    meta: null,
    accepted: false,
    sidecarPath: located.sidecarPath,
    reason: policy.whyName ? `${fix} (${policy.whyName})` : fix,
  };
}

/**
 * A seal that declares `custody: software-fallback` is a pass only while ../seal-policy.json says
 * "custody-fallback": "warn" (the lab preview; the Aruji's fifth decision, 2026-10-06). Missing
 * reads refuse: for a stranger the fallback is below the floor. A worse finding stands: a drifted
 * or forged fallback seal keeps its own verdict, so this never hides one. Other tiers pass through.
 */
/** A verdict that is turned into another refusal no longer says that only the key has ended. */
const notEnded = ({ ended: _ended, ...v }) => v;

function applyCustodyPolicy(v, policy) {
  if (v.meta?.custody !== 'software-fallback') return v;
  const passes =
    v.status === 'ok' ||
    v.ended === true ||
    (sealAccepted(v.status, policy) && v.accepted !== false);
  if (!passes) return v;
  if (policy['custody-fallback'] === 'warn') return v;
  const why = 'the seal rests on the software-fallback custody tier, which the policy refuses outside the lab preview';
  return {
    ...notEnded(v),
    status: CUSTODY_REFUSED,
    accepted: false,
    reason: policy.whyCustody ? `${why} (${policy.whyCustody})` : why,
  };
}

function retireSidecarName(v, located, policy) {
  if (!located.legacy) return v;
  const fix = retiredSidecarNameReason(located.sidecarPath, located.hiddenPath);
  if (policy['sidecar-name'] !== 'warn') {
    // refusedOldName answers first; this holds if a caller skips it
    return {
      ...notEnded(v),
      status: RETIRED_SIDECAR_NAME,
      accepted: false,
      reason: policy.whyName ? `${fix} (${policy.whyName})` : fix,
    };
  }
  if (sealAccepted(v.status, policy) && v.accepted !== false) {
    return {
      ...v,
      status: RETIRED_SIDECAR_NAME,
      accepted: true,
      reason: v.status === RETIRED_V1 && v.reason ? `${fix}; and ${v.reason}` : fix,
    };
  }
  return { ...notEnded(v), accepted: false, reason: v.reason ? `${v.reason}; also: ${fix}` : fix };
}

/**
 * The sidecar verdict. A v2 sidecar is checked in full; a v1 sidecar is retired
 * (retireV1); anything else is a bad sidecar. The one difference from the embedded
 * form: the hash is over the file's EXACT BYTES, frontmatter and all.
 */
export function verifySidecarFile(filePath, { root, policy, pot, bundle, trust, pinnedKey } = {}) {
  const located = locateSidecar(filePath);
  if (located.verdict) return located.verdict;
  const pol = policy || readSealPolicy();
  const refused = refusedOldName(located, pol);
  if (refused) return refused;
  const raw = verifyLocatedLocal(filePath, located.sidecarPath, { root, policy: pol, pot, bundle, trust, pinnedKey });
  let v = applyCustodyPolicy(raw, pol);
  if ((pot?.lab || bundle?.lab) && v.status === CUSTODY_REFUSED) {
    // A declared rehearsal softens custody-fallback for ITS root only (core's seal-policy.json is untouched), and says so, every time.
    // A package's own list that says `lab-preview: true` is the same declaration, signed by every key it lists, and the pin is the trust.
    const soft = applyCustodyPolicy(raw, { ...pol, 'custody-fallback': 'warn' });
    if (soft.status !== CUSTODY_REFUSED) v = { ...soft, labSoftened: true };
  }
  return retireSidecarName(v, located, pol);
}

function verifyLocatedLocal(filePath, sidecarPath, { root, policy, pot, bundle, trust, pinnedKey }) {
  const { data, error, missing } = readSidecar(sidecarPath);
  if (missing) return { status: 'no-sidecar', meta: null, sidecarPath };
  if (error) return { status: `bad-sidecar (${error})`, meta: null, sidecarPath };
  const gen = sidecarGeneration(data);
  if (gen === 'v2')
    return { ...verifyV2Local(filePath, data, { root, pot, bundle, trust, pinnedKey }), sidecarPath };
  if (gen === 'v1' && (pot || bundle))
    return { status: RETIRED_V1, meta: data, accepted: false, reason: RETIRED_V1_REASON, sidecarPath }; // a pot's only yes is pot-ok, for a v2 seal
  if (gen === 'v1' && ledgerHere({ root, trust, pinnedKey }, data.fingerprint)) return { ...v1UnderLedger(data), sidecarPath };
  if (gen === 'v1') {
    const actualHash = blake2b512Hex(fs.readFileSync(filePath));
    return { ...retireV1(adjudicate({ root, meta: data, actualHash }), policy), sidecarPath };
  }
  // a bare scalar in place of the object names null, as sign.py does (Mori-shin's ruling, 2026-10-15)
  return { status: `bad-sidecar (unknown format ${JSON.stringify(data?.format ?? null)})`, meta: data, sidecarPath };
}

/**
 * The same verdicts, adjudicated by the published keys instead of a garden root
 * (published-keys.mjs; ../references/trust-anchor.md). This is the default the CLI
 * uses. The `{ root }` forms above stay for host tooling that holds the source the
 * site is built from, and only when it names them (`--keys garden`).
 *
 * The file is read and hashed here, locally; only the seal goes to the site. A v2
 * seal-open verifies here too: its OPEN declaration is inside the one signed
 * payload. A v1 seal-open is refused (`open-unpublished`), as before.
 */
export async function verifyEmbeddedFilePublished(filePath, opts = {}) {
  if (findSidecar(filePath).status !== 'no-sidecar') return verifySidecarFilePublished(filePath, opts);
  const suffix = path.extname(filePath).toLowerCase();
  if (suffix !== '.md') {
    return verifyEmbeddedV1(filePath, { root: null }); // throws UNSUPPORTED_FORMAT, same words
  }
  const text = fs.readFileSync(filePath, 'utf8');
  const meta = extractSignMd(text);
  if (!meta) return { status: 'no-signature', meta: null };
  if (openTrust(opts.trust === undefined ? await trustPublished() : opts.trust)) return v1UnderLedger(meta);
  if (extractOpenMd(text) !== null) {
    return retireV1(
      {
        status: 'open-unpublished',
        meta,
        reason:
          'a v1 seal-open cannot be verified by the published keys; ' +
          'on a host that holds the source, name it: --keys garden',
      },
      opts.policy,
    );
  }
  return retireV1(
    await adjudicatePublished({ ...opts, meta, actualHash: blake2b512Hex(canonicalMdBody(text)) }),
    opts.policy,
  );
}

export async function verifySidecarFilePublished(filePath, opts = {}) {
  const located = locateSidecar(filePath);
  if (located.verdict) return located.verdict;
  const pol = opts.policy || readSealPolicy();
  const refused = refusedOldName(located, pol);
  if (refused) return refused;
  return retireSidecarName(
    applyCustodyPolicy(await verifyLocatedPublished(filePath, located.sidecarPath, { ...opts, policy: pol }), pol),
    located,
    pol,
  );
}

async function verifyLocatedPublished(filePath, sidecarPath, opts) {
  const { data, error, missing } = readSidecar(sidecarPath);
  if (missing) return { status: 'no-sidecar', meta: null, sidecarPath };
  if (error) return { status: `bad-sidecar (${error})`, meta: null, sidecarPath };
  const gen = sidecarGeneration(data);
  const trust = openTrust(opts.trust === undefined ? await trustPublished() : opts.trust, opts.pinnedKey);
  if (gen === 'v2' && trust && !v2SchemaProblem(data)) {
    // The site vouches for the old key and the new one alike, so only the ledger tells them apart; both must say yes. The
    // ledger is asked first: what it refuses is not sent anywhere.
    const { word, refusal } = await askLedgerPublished(filePath, data, trust, opts);
    if (refusal) return { ...refusal, generation: 'v2', sidecarPath };
    const believes = (answer) => ledgerVerdict({ ...trust, kind: 'answer', use: 'answer', answer }).verdict === 'answer-believed';
    const v = await adjudicatePublishedV2({ ...opts, data, believes });
    if (v.status !== 'signature-vouched') return { ...v, generation: 'v2', sidecarPath };
    return { ...withLedger(v2Tail(filePath, v.meta), word), generation: 'v2', sidecarPath };
  }
  if (gen === 'v2') {
    const v = await adjudicatePublishedV2({ ...opts, data });
    if (v.status !== 'signature-vouched') return { ...v, generation: 'v2', sidecarPath };
    return { ...v2Tail(filePath, v.meta), generation: 'v2', sidecarPath };
  }
  if (gen === 'v1' && trust) return { ...v1UnderLedger(data), sidecarPath };
  if (gen === 'v1') {
    const verdict = await adjudicatePublished({
      ...opts,
      meta: data,
      actualHash: blake2b512Hex(fs.readFileSync(filePath)),
    });
    return { ...retireV1(verdict, opts.policy), sidecarPath };
  }
  // a bare scalar in place of the object names null, as sign.py does (Mori-shin's ruling, 2026-10-15)
  return { status: `bad-sidecar (unknown format ${JSON.stringify(data?.format ?? null)})`, meta: data, sidecarPath };
}
