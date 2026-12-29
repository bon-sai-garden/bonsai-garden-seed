// ---
// id: 01MAP8XTX92ZFS648CW635BWEY
// title: key-ledger — canonical JSON, the root certificate, the signed key ledger, the frozen set's Merkle tree and the counter-sign statement (key v2, C1)
// type: script
// tended-by: baisai
// created: 2026-12-25
// updated: 2026-12-28
// ---
//
// key-ledger.mjs — the FORMATS of key architecture v2 (core rituals/specs/spec-key-architecture-v2.md §4.2, §4.4, §4.5), as
// bytes: what is signed, how a tree is hashed, how a proof is walked. It holds no verdict: what a verifier SAYS about a seal
// (ok, retired, retired-unproven, revoked, unknown-signer) is fixed by the shared vectors (fixtures/key-v2-vectors.json) and
// written against them only after Mori-shin has read them (the 1.0 sprint, A2). The format is described for a reader in
// references/key-ledger-format.md.
//
// Canonical JSON (canonical()): RFC 8785 for the values these formats use. Object keys sorted by UTF-16 code units; no
// whitespace; strings as ECMAScript's JSON.stringify writes them; integers only (a float, NaN, an infinity, -0 or an integer
// past 2^53 is refused, so no number formatting rule is ever needed); a lone surrogate is refused; undefined is refused.
//
// Strict bytes (readDocument()): a signed document on disk or on the wire IS its canonical form, byte for byte, with nothing
// before or after it. That one rule refuses a duplicate key, a BOM, trailing bytes, whitespace, an odd escape and bad UTF-8,
// because none of them survives a parse and a re-write. Every hex and base64 field then has one spelling (HEX32, HEX64, isSig).
//
// The shape checks (certificateProblem, ledgerProblem, pairProblem, frozenProblem, countersignProblem, rootPinProblem,
// successionProblem, reattestationProblem, anchorProblem, proofProblem) say whether a document is well formed. They check no signature, no pin and no time: those are a verifier's, in the order the format document gives.

import crypto from 'node:crypto';

export const CERTIFICATE_FORMAT = 'bonsai-garden-root-certificate/1';
export const LEDGER_FORMAT = 'bonsai-garden-key-ledger/1';
export const FROZEN_FORMAT = 'bonsai-garden-frozen-set/1';
export const COUNTERSIGN_FORMAT = 'bonsai-garden-countersign/1';
export const ROOT_PIN_FORMAT = 'bonsai-garden-root-pin/1';
export const SUCCESSION_FORMAT = 'bonsai-garden-succession/1';
export const REATTESTATION_FORMAT = 'bonsai-garden-re-attestation/1';
export const ANCHOR_FORMAT = 'bonsai-garden-anchor/1';
export const SEAL_DOMAIN = 'bonsai-seal-v2';

/** Which document lists a key of which role. The certificate holds the keys in office: the root's own, the gardener's person
 * key, the site's answer keys and any recovery key. The ledger holds everyone else, and a root or person key once it has ended. */
export const CERTIFICATE_ROLES = Object.freeze(['garden-root', 'person', 'verifier', 'recovery']);
export const LEDGER_ROLES = Object.freeze(['garden-root', 'person', 'kin', 'principal']);
/** The roles whose keys may seal a file or sign a statement. A `verifier` key signs the site's answers and receipts only, a
 * `principal` key companion bonds only, a `recovery` key nothing yet: the word is reserved. */
export const SEALING_ROLES = Object.freeze(['garden-root', 'person', 'kin']);
/** The last epoch whose ledger may rest on a root pin learned from the site: a later era's root comes in a release. */
export const SITE_PIN_MAX_EPOCH = 2;
/** The longest a document may run from `issued` to `expires`, in days, and how far ahead of a verifier's clock `issued` may be. */
export const LEDGER_MAX_DAYS = 200;
export const CERTIFICATE_MAX_DAYS = 1900;
export const SITE_PIN_MAX_DAYS = 200;
const DAY = 86400000;
/** Is a document dated more than a day after the verifier's clock? The day allows for a clock that is wrong. */
export const notYetValid = (issued, at) => Date.parse(issued) - Date.parse(at) > DAY;
export const STATUSES = Object.freeze(['active', 'retired', 'revoked']);
export const CERTIFICATE_FIELDS = Object.freeze(['format', 'garden', 'seq', 'issued', 'expires', 'previous', 'keys']);
export const LEDGER_FIELDS = Object.freeze(['format', 'garden', 'epoch', 'seq', 'issued', 'expires', 'previous', 'certificate', 'keys']);
/** Every field of an entry, always present (null where it does not apply): an unknown or missing field is refused. */
export const CERTIFICATE_ENTRY_FIELDS = Object.freeze(['fp', 'pk', 'holder', 'role', 'status', 'from', 'until', 'since', 'successor']);
export const ENTRY_FIELDS = Object.freeze([...CERTIFICATE_ENTRY_FIELDS, 'epoch', 'frozen', 'bond']);
export const FROZEN_FIELDS = Object.freeze(['format', 'garden', 'size', 'root', 'signers', 'window', 'built']);
export const COUNTERSIGN_FIELDS = Object.freeze(['format', 'garden', 'release', 'issued', 'ledger', 'artifacts']);
export const ROOT_PIN_FIELDS = Object.freeze(['format', 'garden', 'root', 'issued', 'expires']);
export const SUCCESSION_FIELDS = Object.freeze(['format', 'garden', 'holder', 'role', 'form', 'from', 'to', 'issued']);
export const REATTESTATION_FIELDS = Object.freeze(['format', 'garden', 'holder', 'issued', 'leaves']);
export const ANCHOR_FIELDS = Object.freeze(['format', 'set', 'opentimestamps', 'rfc3161']);
/** Who certifies that a key of this role was succeeded. A root's successor comes with a release's pin, never by a statement. */
export const CERTIFIER_OF = Object.freeze({ person: 'garden-root', kin: 'person', principal: 'person' });

export class CanonicalError extends Error {}

/** R36: how many objects and arrays may stand inside one another. The outermost one counts, a value inside does not. */
export const MAX_LEVELS = 64;

function walk(v, at, level) {
  if (v === null || typeof v === 'boolean') return JSON.stringify(v);
  if (typeof v === 'number') {
    if (!Number.isSafeInteger(v) || Object.is(v, -0)) throw new CanonicalError(`${at}: ${v} is not a safe integer`);
    return String(v);
  }
  if (typeof v === 'string') {
    if (/\p{Surrogate}/u.test(v.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, ''))) throw new CanonicalError(`${at}: a lone surrogate`);
    return JSON.stringify(v);
  }
  if (typeof v === 'object' && level > MAX_LEVELS) throw new CanonicalError(`more than ${MAX_LEVELS} levels`);
  if (Array.isArray(v)) return `[${v.map((x, i) => walk(x, `${at}[${i}]`, level + 1)).join(',')}]`;
  if (typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) {
    const keys = Object.keys(v).sort();
    return `{${keys.map((k) => `${walk(k, at, level)}:${walk(v[k], `${at}.${k}`, level + 1)}`).join(',')}}`;
  }
  throw new CanonicalError(`${at}: ${typeof v} has no canonical form`);
}

/** RFC 8785 canonical JSON of `v`, for the values these formats use. Throws CanonicalError on anything else. */
export const canonical = (v) => walk(v, '$', 1);

/** The bytes a signature covers: the format's domain line, then the canonical JSON. */
export const signedBytes = (domain, body) => Buffer.from(`${domain}\n${canonical(body)}`, 'utf8');

export const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex');
export const fpOf = (pkHex) => sha256(Buffer.from(pkHex, 'hex')).slice(0, 32);

const SPKI = Buffer.from('302a300506032b6570032100', 'hex');
export const publicKeyOf = (pkHex) =>
  crypto.createPublicKey({ key: Buffer.concat([SPKI, Buffer.from(pkHex, 'hex')]), format: 'der', type: 'spki' });

// ── public keys no entry may list ───────────────────────────────────────────────────────────────────────────────────

const P = 2n ** 255n - 19n;
const D = 37095705934669439343138083508754565189542113879843219016388785533085940283555n;
const Y8 = 2707385501144840649318225287225658788936804267575313519463743609750303402022n;
/** The y of every point whose order divides 8. Under such a key one signature holds over many messages, and nobody needs a
 * private key to make it. */
export const SMALL_ORDER_Y = Object.freeze([0n, 1n, P - 1n, Y8, P - Y8]);
const power = (b, e) => {
  let r = 1n;
  for (; e > 0n; e >>= 1n, b = (b * b) % P) if (e & 1n) r = (r * b) % P;
  return r;
};

/** Is `pkHex` the one spelling of a point on the curve that is not of small order? Libraries differ on this, so it is asked here. */
export function strongKey(pkHex) {
  if (!isHash(pkHex)) return false;
  const y = BigInt(`0x${Buffer.from(pkHex, 'hex').reverse().toString('hex')}`) & (2n ** 255n - 1n);
  if (y >= P) return false;
  if (SMALL_ORDER_Y.includes(y)) return false;
  // x² = (y² - 1) / (d·y² + 1) has a root exactly when the product of the two is a square
  const yy = (y * y) % P;
  return power(((yy - 1n) * (D * yy + 1n)) % P, (P - 1n) / 2n) === 1n;
}

// ── one spelling for every field ───────────────────────────────────────────────────────────────────────────────────

const HEX32 = /^[0-9a-f]{32}$/;
const HEX64 = /^[0-9a-f]{64}$/;
export const isFp = (v) => typeof v === 'string' && HEX32.test(v);
export const isHash = (v) => typeof v === 'string' && HEX64.test(v);
/** `YYYY-MM-DDTHH:MM:SSZ`, and a day and an hour that exist; there is no year 0000. Such strings sort as the times they name. */
export const isTime = (v) =>
  typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(v) && !v.startsWith('0000') && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString() === v.replace('Z', '.000Z');
/** A signature: 64 bytes in padded standard base64, 88 characters, the one spelling those bytes have. */
export const isSig = (v) => {
  if (typeof v !== 'string' || v.length !== 88) return false;
  const b = Buffer.from(v, 'base64');
  return b.length === 64 && b.toString('base64') === v;
};

/** Does `sigB64` hold over `bytes` under the raw public key `pkHex`? A key or signature in any other spelling does not. */
export function holds(pkHex, bytes, sigB64) {
  if (!isHash(pkHex) || !isSig(sigB64)) return false;
  try {
    return crypto.verify(null, bytes, publicKeyOf(pkHex), Buffer.from(sigB64, 'base64'));
  } catch {
    return false;
  }
}

export const signWith = (privateKey, bytes) => crypto.sign(null, bytes, privateKey).toString('base64');

// ── reading a signed document ─────────────────────────────────────────────────────────────────────────────────────────

/** The document in `bytes`, or null when the bytes are not exactly its canonical JSON. */
export function readDocument(bytes) {
  try {
    const doc = JSON.parse(Buffer.from(bytes).toString('utf8'));
    return Buffer.from(canonical(doc), 'utf8').equals(Buffer.from(bytes)) ? doc : null;
  } catch {
    return null;
  }
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const exactly = (o, fields) => isObject(o) && Object.keys(o).length === fields.length && fields.every((f) => Object.hasOwn(o, f));
const text = (v) => typeof v === 'string' && v.length > 0;
const count = (v) => Number.isSafeInteger(v) && v >= 1;
/** Strictly ascending. Strings compare by UTF-16 code units, the order canonical JSON sorts its keys in. */
const ascending = (list, key) => list.every((x, i) => i === 0 || key(list[i - 1]) < key(x));

/** `signatures` is a list of {role, fp, sig}, each role at most once, in the order garden-root, person. Which must be there,
 * and by which key, is the verifier's question. */
function signaturesProblem(list, order = ['garden-root', 'person']) {
  if (!Array.isArray(list)) return 'signatures';
  for (const s of list) if (!exactly(s, ['role', 'fp', 'sig']) || !order.includes(s.role) || !isFp(s.fp) || !isSig(s.sig)) return 'signatures';
  return ascending(list, (s) => order.indexOf(s.role)) ? null : 'signatures';
}

const inOrder = (list, one) => Array.isArray(list) && list.every(one) && ascending(list, (x) => x);

/** What is the same in both documents' entries: the key, the words, the dates. */
function entryProblem(e, fields, roles) {
  if (!exactly(e, fields)) return 'entry-fields';
  if (!isFp(e.fp) || !isHash(e.pk) || fpOf(e.pk) !== e.fp) return 'entry-key';
  if (!strongKey(e.pk)) return 'entry-weak-key';
  if (!text(e.holder) || !roles.includes(e.role) || !STATUSES.includes(e.status)) return 'entry-words';
  if (!isTime(e.from) || ![e.until, e.since].every((t) => t === null || isTime(t))) return 'entry-times';
  const dates = { active: e.until === null && e.since === null, retired: e.until !== null && e.since === null, revoked: e.until !== null && e.since !== null };
  if (!dates[e.status] || (e.status === 'active' && e.successor !== null)) return 'entry-status';
  return e.successor === null || isFp(e.successor) ? null : 'entry-successor';
}

function headProblem(b, format, days) {
  if (b.format !== format) return 'format';
  if (!text(b.garden) || !count(b.seq)) return 'fields';
  if (!isTime(b.issued) || !isTime(b.expires) || b.expires <= b.issued) return 'times';
  if (Date.parse(b.expires) - Date.parse(b.issued) > days * DAY) return 'too-long';
  // null: the first one published. Its number may be higher than 1, since the number of one never published is spent
  if (b.previous !== null && (b.seq === 1 || !isHash(b.previous))) return 'previous';
  return Array.isArray(b.keys) && b.keys.every(isObject) && ascending(b.keys, (e) => e.fp) ? null : 'keys-order';
}

/** What is wrong with a root certificate's shape, in one word, or null. */
export function certificateProblem(doc) {
  if (!exactly(doc, ['certificate', 'signatures']) || !exactly(doc.certificate, CERTIFICATE_FIELDS)) return 'fields';
  const c = doc.certificate;
  const head = headProblem(c, CERTIFICATE_FORMAT, CERTIFICATE_MAX_DAYS);
  if (head) return head;
  for (const e of c.keys) {
    const p = entryProblem(e, CERTIFICATE_ENTRY_FIELDS, CERTIFICATE_ROLES);
    if (p) return p;
    // a root or person key that has ended is the ledger's to list
    if (['garden-root', 'person'].includes(e.role) && e.status !== 'active') return 'entry-status';
  }
  if (['garden-root', 'person'].some((role) => c.keys.filter((e) => e.role === role).length !== 1)) return 'one-root-one-person';
  // the root's signature and no other: whether it is there, and whose it is, is the verifier's question
  return signaturesProblem(doc.signatures, ['garden-root']);
}

/** What is wrong with a ledger document's shape, in one word, or null. */
export function ledgerProblem(doc) {
  if (!exactly(doc, ['ledger', 'signatures']) || !exactly(doc.ledger, LEDGER_FIELDS)) return 'fields';
  const l = doc.ledger;
  const head = headProblem(l, LEDGER_FORMAT, LEDGER_MAX_DAYS);
  if (head) return head;
  // epoch 1 is the derived era: it has no ledger
  if (!count(l.epoch) || l.epoch < 2 || !isHash(l.certificate)) return 'fields';
  for (const e of l.keys) {
    const p = entryProblem(e, ENTRY_FIELDS, LEDGER_ROLES);
    if (p) return p;
    if (!count(e.epoch) || e.epoch > l.epoch || (e.epoch === 1 && e.status === 'active')) return 'entry-epoch';
    // a root or person key in office is the certificate's to list: a ledger cannot name one
    if (['garden-root', 'person'].includes(e.role) && e.status === 'active') return 'entry-status';
    if (e.frozen !== null && (e.status === 'active' || !isHash(e.frozen))) return 'entry-frozen';
    if (typeof e.bond !== 'boolean' || (e.bond && e.role !== 'kin')) return 'entry-bond';
  }
  return signaturesProblem(doc.signatures);
}

/** What a ledger and the certificate it names may not say between them, or null: one key in both, or a successor that is
 * not a listed key of the same holder and role. */
export function pairProblem(certificate, ledger) {
  const all = new Map(certificate.keys.map((e) => [e.fp, e]));
  for (const e of ledger ? ledger.keys : []) {
    if (all.has(e.fp)) return 'key-twice';
    all.set(e.fp, e);
  }
  for (const e of all.values()) {
    if (e.successor === null) continue;
    const next = all.get(e.successor);
    if (!next || next === e || next.holder !== e.holder || next.role !== e.role) return 'entry-successor';
  }
  return null;
}

/** What a later list of keys may not change about an earlier one's, or null. A key stays listed, with its public half, holder
 * and role; an ended key never comes back to office and a revoked one stays revoked; a named set is never renamed or dropped;
 * and the facts of a key stay as they were: its epoch and `from`, its `until` and `successor` once set, and a `since` that may
 * only move earlier. When several keys break different rules, the first rule that any key breaks gives the word: the order of the
 * keys says nothing.
 * `later` holds every key of the later certificate and ledger. */
export function historyProblem(earlier, later) {
  const now = new Map(later.map((e) => [e.fp, e]));
  const any = (broken) => earlier.some((was) => broken(was, now.get(was.fp)));
  if (any((was, is) => !is || is.holder !== was.holder || is.role !== was.role)) return 'key-dropped';
  if (any((was, is) => STATUSES.indexOf(is.status) < STATUSES.indexOf(was.status))) return 'key-returned';
  if (any((was, is) => (was.frozen ?? null) !== null && is.frozen !== was.frozen)) return 'frozen-changed';
  // the certificate's entries have no epoch: one that ends there gets it in the ledger
  if (any((was, is) => is.from !== was.from || (was.epoch !== undefined && is.epoch !== was.epoch))) return 'key-changed';
  if (any((was, is) => ['until', 'successor'].some((f) => was[f] !== null && is[f] !== was[f]))) return 'key-changed';
  if (any((was, is) => was.since !== null && is.since > was.since)) return 'key-changed';
  return null;
}

/** What is wrong with a frozen set document's shape, or null. */
export function frozenProblem(doc) {
  if (!exactly(doc, ['set', 'signatures']) || !exactly(doc.set, FROZEN_FIELDS)) return 'fields';
  const s = doc.set;
  if (s.format !== FROZEN_FORMAT) return 'format';
  if (!text(s.garden) || !count(s.size) || !isHash(s.root) || !inOrder(s.signers, isFp) || !s.signers.length) return 'fields';
  if (!isTime(s.built)) return 'times';
  if (s.window !== null && (!exactly(s.window, ['from', 'until']) || !isTime(s.window.from) || !isTime(s.window.until) || s.window.until < s.window.from)) return 'times';
  return signaturesProblem(doc.signatures);
}

/** What is wrong with a counter-sign document's shape, or null. `signature` may be null: no counter-sign. */
export function countersignProblem(doc) {
  if (!exactly(doc, ['statement', 'signature']) || !exactly(doc.statement, COUNTERSIGN_FIELDS)) return 'fields';
  const s = doc.statement;
  if (s.format !== COUNTERSIGN_FORMAT) return 'format';
  if (!text(s.garden) || !text(s.release) || !isTime(s.issued) || !isHash(s.ledger)) return 'fields';
  if (!Array.isArray(s.artifacts) || !s.artifacts.length || !s.artifacts.every((a) => exactly(a, ['name', 'sha256']) && text(a.name) && isHash(a.sha256))) return 'artifacts';
  if (!ascending(s.artifacts, (a) => a.name)) return 'artifacts';
  if (doc.signature !== null && (!exactly(doc.signature, ['fp', 'sig']) || !isFp(doc.signature.fp) || !isSig(doc.signature.sig))) return 'signatures';
  return null;
}

/** What is wrong with a root pin document's shape, or null. */
export function rootPinProblem(doc) {
  if (!exactly(doc, ['pin', 'signature']) || !exactly(doc.pin, ROOT_PIN_FIELDS)) return 'fields';
  const p = doc.pin;
  if (p.format !== ROOT_PIN_FORMAT) return 'format';
  if (!text(p.garden) || !isFp(p.root)) return 'fields';
  if (!isTime(p.issued) || !isTime(p.expires) || p.expires <= p.issued) return 'times';
  if (Date.parse(p.expires) - Date.parse(p.issued) > SITE_PIN_MAX_DAYS * DAY) return 'too-long';
  return exactly(doc.signature, ['fp', 'sig']) && isFp(doc.signature.fp) && isSig(doc.signature.sig) ? null : 'signatures';
}

/** What is wrong with a succession statement's shape, or null. After a revoke the old key signs nothing. */
export function successionProblem(doc) {
  if (!exactly(doc, ['succession', 'signatures']) || !exactly(doc.succession, SUCCESSION_FIELDS)) return 'fields';
  const s = doc.succession;
  if (s.format !== SUCCESSION_FORMAT) return 'format';
  if (!text(s.garden) || !text(s.holder) || !Object.hasOwn(CERTIFIER_OF, s.role) || !isFp(s.from) || !isFp(s.to) || !isTime(s.issued)) return 'fields';
  if (s.form !== 'planned' && s.form !== 'after-revoke') return 'fields';
  return signaturesProblem(doc.signatures, s.form === 'planned' ? ['old', 'certifier'] : ['certifier']);
}

/** What is wrong with a re-attestation's shape, or null. `leaves` are leaf hashes (leafHash), sorted. */
export function reattestationProblem(doc) {
  if (!exactly(doc, ['attestation', 'signature']) || !exactly(doc.attestation, REATTESTATION_FIELDS)) return 'fields';
  const a = doc.attestation;
  if (a.format !== REATTESTATION_FORMAT) return 'format';
  if (!text(a.garden) || !text(a.holder) || !isTime(a.issued) || !inOrder(a.leaves, isHash)) return 'fields';
  return exactly(doc.signature, ['fp', 'sig']) && isFp(doc.signature.fp) && isSig(doc.signature.sig) ? null : 'signatures';
}

const isB64 = (v) => text(v) && Buffer.from(v, 'base64').toString('base64') === v;

/** An OpenTimestamps proof file begins with this magic, major version 1, then the hash operation and the digest it stamps
 * (python-opentimestamps, core/timestamp.py, DetachedTimestampFile). */
export const OTS_HEADER = Buffer.concat([Buffer.from('\0OpenTimestamps\0\0Proof\0', 'latin1'), Buffer.from('bf89e2e884e8929401', 'hex')]);
/** The sha256 digest an OpenTimestamps proof file says it stamps, hex, or null when it is no such file. It proves no time. */
export function otsDigest(bytes) {
  const at = OTS_HEADER.length;
  // 0x08 is sha256; something must follow the digest, or nothing has stamped it
  if (bytes.length <= at + 33 || !bytes.subarray(0, at).equals(OTS_HEADER) || bytes[at] !== 0x08) return null;
  return bytes.subarray(at + 1, at + 33).toString('hex');
}

/** What is wrong with an anchor record's shape, or null: one OpenTimestamps proof, and tokens from two authorities or more. */
export function anchorProblem(doc) {
  if (!exactly(doc, ANCHOR_FIELDS)) return 'fields';
  if (doc.format !== ANCHOR_FORMAT) return 'format';
  if (!isHash(doc.set) || !isB64(doc.opentimestamps) || otsDigest(Buffer.from(doc.opentimestamps, 'base64')) === null) return 'fields';
  const tokens = doc.rfc3161;
  if (!Array.isArray(tokens) || tokens.length < 2) return 'tokens';
  if (!tokens.every((t) => exactly(t, ['authority', 'token', 'chain']) && text(t.authority) && isB64(t.token) && Array.isArray(t.chain) && t.chain.length > 0 && t.chain.every(isB64))) return 'tokens';
  return ascending(tokens, (t) => t.authority) ? null : 'tokens';
}

/** The hash a document is named by elsewhere: sha256 of its signed bytes. */
export const certificateHash = (doc) => sha256(signedBytes(CERTIFICATE_FORMAT, doc.certificate));
export const ledgerHash = (doc) => sha256(signedBytes(LEDGER_FORMAT, doc.ledger));
export const frozenHash = (doc) => sha256(signedBytes(FROZEN_FORMAT, doc.set));

// ── seal v2 (skills/bonsai-garden-sign/references/seal-v2.md), only as far as the frozen set needs it ─────────────────

/** blake2b-512 of a file's exact bytes: a seal v2's `file-hash`. */
export const fileHash = (bytes) => crypto.createHash('blake2b512').update(bytes).digest('hex');

/** A seal v2 payload's signed bytes: "bonsai-seal-v2\n" + every field but `signature`, keys sorted, no whitespace. */
export function sealPayload(seal) {
  const { signature, ...rest } = seal;
  return signedBytes(SEAL_DOMAIN, rest);
}

/** The frozen set's seal hash: sha256 of the canonical JSON of every field of the seal, the signature with them. The
 * payload holds `target`, so a seal moved to another path is another seal hash and is not in the set (§4.4). */
export const sealHash = (seal) => sha256(Buffer.from(canonical(seal), 'utf8'));

// ── the frozen set: an RFC 6962 Merkle tree over sorted leaves ──────────────────────────────────────────────────────

/** A seal's leaf: the sealed file's hash, the signer's fingerprint, the seal's hash, and whether the gardener's exposure
 * sweep marked it as inside the exposure window (§4.4). */
export const leafOf = (seal, window) => ({ kind: 'seal', file: seal['file-hash'], signer: seal.fingerprint, seal: sealHash(seal), window: !!window });

/** A statement's format word. A seal's own first line is not one: a seal has a leaf of its own kind, and only that. */
export const isStatementFormat = (v) => typeof v === 'string' && /^[a-z0-9-]+(\/[0-9]+)?$/.test(v) && v !== SEAL_DOMAIN;

/** The first line of a signed statement's bytes (its format), or null when there is none. */
export function statementFormat(bytes) {
  const at = bytes.indexOf(0x0a);
  const line = at > 0 ? bytes.subarray(0, at).toString('utf8') : '';
  return isStatementFormat(line) ? line : null;
}

/** The leaf of a signed statement that is not a seal (a consent, an exit, an entry, a certificate, a vouch): its format line,
 * the signer and the sha256 of the exact bytes signed. Two signers of one statement, two leaves. */
export function statementLeafOf(bytes, signer, window) {
  const format = statementFormat(bytes);
  if (format === null) throw new Error('a statement leaf needs a format line');
  return { kind: 'statement', format, signer, statement: sha256(bytes), window: !!window };
}

const LEAF_FIELDS = Object.freeze({
  seal: ['kind', 'file', 'signer', 'seal', 'window'],
  statement: ['kind', 'format', 'signer', 'statement', 'window'],
});
/** A leaf without its window, as one string: what two leaves may not share, and what they are sorted by. */
export const leafKey = (l) => LEAF_FIELDS[l.kind].slice(0, -1).map((f) => l[f]).join('\u0000');

/** What is wrong with a proof's shape, or null: {leaf, index, size, path}, every hash in its one spelling. */
export function proofProblem(proof) {
  if (!exactly(proof, ['leaf', 'index', 'size', 'path'])) return 'fields';
  const { leaf, index, size, path: steps } = proof;
  if (!isObject(leaf) || !Object.hasOwn(LEAF_FIELDS, leaf.kind) || !exactly(leaf, LEAF_FIELDS[leaf.kind])) return 'leaf';
  if (!isFp(leaf.signer) || typeof leaf.window !== 'boolean') return 'leaf';
  if (leaf.kind === 'seal' ? !/^[0-9a-f]{128}$/.test(leaf.file) || !isHash(leaf.seal) : !isStatementFormat(leaf.format) || !isHash(leaf.statement)) return 'leaf';
  if (!Number.isSafeInteger(index) || !count(size) || index < 0 || index >= size) return 'index';
  return Array.isArray(steps) && steps.every(isHash) ? null : 'path';
}

export const leafBytes = (leaf) => Buffer.from(canonical(leaf), 'utf8');
const H = (...parts) => crypto.createHash('sha256').update(Buffer.concat(parts)).digest();
/** A seal's leaf is hashed under 0x00 and a statement's under 0x02 (a node's prefix is 0x01), so none can stand for another. */
const LEAF_PREFIX = Object.freeze({ seal: 0x00, statement: 0x02 });
export const leafHash = (leaf) => H(Buffer.from([LEAF_PREFIX[leaf.kind]]), leafBytes(leaf));
const nodeHash = (l, r) => H(Buffer.from([0x01]), l, r);

/** Sort leaves by leafKey: seals first, by (file, signer, seal), the order the spec names; then statements, by (format, signer,
 * statement). Two leaves that differ only in their window, or not at all, are refused. */
export function sortLeaves(leaves) {
  const key = leafKey;
  const s = [...leaves].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
  for (let i = 1; i < s.length; i++) if (key(s[i]) === key(s[i - 1])) throw new Error('two equal leaves in one frozen set');
  return s;
}

const split = (n) => {
  let k = 1;
  while (k * 2 < n) k *= 2;
  return k;
};

function mth(hashes) {
  if (hashes.length === 1) return hashes[0];
  const k = split(hashes.length);
  return nodeHash(mth(hashes.slice(0, k)), mth(hashes.slice(k)));
}

/** The Merkle tree hash of the sorted leaves (RFC 6962 §2.1), hex. An empty set has no root. */
export function merkleRoot(sorted) {
  if (!sorted.length) throw new Error('an empty frozen set has no root');
  return mth(sorted.map(leafHash)).toString('hex');
}

function path(m, hashes) {
  if (hashes.length === 1) return [];
  const k = split(hashes.length);
  return m < k ? [...path(m, hashes.slice(0, k)), mth(hashes.slice(k))] : [...path(m - k, hashes.slice(k)), mth(hashes.slice(0, k))];
}

/** The audit path for leaf `index` of the sorted leaves (RFC 6962 §2.1.1): {leaf, index, size, path: [hex, …]}. */
export function inclusionProof(sorted, index) {
  const hashes = sorted.map(leafHash);
  return { leaf: sorted[index], index, size: hashes.length, path: path(index, hashes).map((b) => b.toString('hex')) };
}

/** Walk a proof from a leaf up (RFC 9162 §2.1.3.2); true only when the proof is for a tree of the set's own `setSize`
 * and lands exactly on `rootHex` with no step left over. The size is the set's, never the proof's word: a proof for leaf 0
 * of a three-leaf tree that claims four leaves walks to the same root. */
export function proofHolds(proof, rootHex, setSize) {
  if (proofProblem(proof)) return false;
  let { index: fn, size } = proof;
  if (size !== setSize) return false;
  let sn = size - 1;
  let r = leafHash(proof.leaf);
  for (const p of proof.path) {
    if (sn === 0) return false;
    const b = Buffer.from(p, 'hex');
    if (fn % 2 === 1 || fn === sn) {
      r = nodeHash(b, r);
      if (fn % 2 === 0) while (fn % 2 === 0 && fn !== 0) ((fn >>= 1), (sn >>= 1));
    } else r = nodeHash(r, b);
    fn >>= 1;
    sn >>= 1;
  }
  return sn === 0 && r.toString('hex') === rootHex;
}
