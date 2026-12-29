// ---
// id: 01M5FY6W9DW1H675M0GCZZW1QW
// title: The call home's envelope, bonsai-garden-attestation/1, and the one reader that judges it (spec-gardeners-keys §10)
// type: script
// tended-by: baisai
// created: 2026-10-21
// updated: 2026-11-02
// ---
//
// attestation.mjs — the envelope `attest` writes and `attest consent` completes, and the reader that judges it,
// whoever made it (spec-gardeners-keys.md 0.9.4 §10 and §13; Mori-shin's rulings of 2026-10-21 on names and on the
// shin, and of 2026-10-29 and 2026-10-30 on the call home). Offline: no key, no custody, no network, and NO CLOCK:
// the reader compares `expires` to `created` and to nothing else (A47); what a day means today is `endState`'s,
// which takes the day as an argument. Every check returns problems, each named by its reason, and none throws for
// a refusal.
//
//   signedBytes(body)                  what every key of the body signs: the domain, a newline, the canonical body
//   envelopeHash(body)                 the SHA-256 of those signed bytes: the one hash the receipt, `previous` and the
//                                      withdrawal all name
//   canonical(value)                   keys sorted, arrays in their order; strings, safe integers, booleans only
//   bodyProblems(body, { parent })     shape · names-in-body · fingerprint · fp-attests · shin-order · key-reuse ·
//                                      id-reuse · parent (Bonsai's fingerprint as the pot's registry holds it) ·
//                                      expires · sequence · release · previous (0.9.4)
//   signatureProblems(env, { need })   signature-role (a `by` outside root, guardian, gardener and shin; a key without
//                                      its signature, a shin signature without its entry, a key twice, the shin
//                                      signatures out of the entries' order) · signature (not that key's fingerprint,
//                                      or not good over the body under that key)
//   envelopeProblems(env, opts)        the envelope's own shape, then both of the above
//   shinOrder(entries)                 the writer's duty: `canonical` sorts keys, never an array's elements
//   endState(expires, today)           ends · due · lapsed · none, from the day it is given (RENEWAL_DAYS lives here only)
//   FRESH_DAYS                         the door's freshness rule, 30 (0.9.6): emitted with the reader, used by the door, and (0.10.1) by `attest send`,
//                                      which refuses a list older than it before any request, and by `attest`, which makes the next list over an old one
//   ageDays(created, today)            whole days from a list's `created` to a day, both YYYY-MM-DD (0.10.1); older than FRESH_DAYS is stale
//   HOLDERS                            what a relayed key can be listed as, the closed set: gardener, shin, garden (0.9.7, his Q13)
//   keyHolders(body)                   which of them each key of an accepted body is, by the body's own slot of it (0.9.7): the one
//                                      function that reads the slot, emitted with the reader, called by the door's store at step 10
//
// What the envelope delivers is said in the spec and not repeated here: no name in its bytes, and the names still
// testable, about 20 bits each, against the namespace and the IDs by anyone holding a list of them (§10).

import crypto from 'node:crypto';
import { RANK } from './custody.mjs';
import { fpIndices } from './garden.mjs';
import { chars } from '../../bonsai-garden-mark/namespace.mjs';
import { whyBad } from '../../bonsai-garden-sign/lib/ulid-rule.mjs';

export const FORMAT = 'bonsai-garden-attestation/1';
/** The domain the signed bytes begin with: the format's own name, so a signature here is good nowhere else. */
export const DOMAIN = FORMAT;
/** The three keys that sign once each. Every shin signs too, one signature per entry, after these (§10, 0.9.4). */
export const ROLES = Object.freeze(['root', 'guardian', 'gardener']);
/** What `need` may name: the three, and `shin` for every shin entry's own signature. */
export const NEEDS = Object.freeze([...ROLES, 'shin']);
/** The renewal is due in the last this many days (§10). One constant, read by `endState` and nowhere else. */
export const RENEWAL_DAYS = 30;
/**
 * How old a list may be when the origin's door takes it (§10, 0.9.6, *What a withdrawal leaves*): a list whose `created` is more than
 * this many days before the door's UTC day is refused as `stale`, and thirty days old is the last good day. It is also the life of the
 * one scrambled mark a withdrawal leaves (a list made today and withdrawn today leaves it for this long), and the number the privacy
 * notice states. One constant, read here and in the door that the reader is emitted into, and (0.10.1) by `attest send`, which refuses a list
 * older than it before any request, and by `attest`, which makes the next list rather than say *already* over one older than it (both the
 * sender's courtesy: the door's clock is the judge); never typed a second time. The reader itself reads no clock and does not use it: the
 * door does, with its own.
 */
export const FRESH_DAYS = 30;
const HOLDER = Object.freeze({ gardener: 'gardener', shin: 'shin', garden: 'garden' });
/**
 * What the answer for another garden's key says it is listed as (§10, 0.9.7, *What a relayed key says of its holder*; the gardener,
 * 2026-10-31, his Q13): `gardener`, `shin` or `garden`, the garden's own word and nobody has checked it. The closed set the door's
 * store writes into each `key:` row, that `lookupFingerprint` judges an answer by (a `holder` outside it, or none, is the miss) and
 * that the page reads; one set, emitted with the reader, and never typed a second time. `kind` (`sai`, `shin`, `aruji`) is the
 * origin's own word about its own marks and is not this: a relayed answer never carries it.
 */
export const HOLDERS = Object.freeze(Object.values(HOLDER));
export const R = Object.freeze({
  SHAPE: 'shape',
  NAMES: 'names-in-body',
  FINGERPRINT: 'fingerprint',
  FP_ATTESTS: 'fp-attests',
  SHIN_ORDER: 'shin-order',
  KEY_REUSE: 'key-reuse',
  ID_REUSE: 'id-reuse',
  PARENT: 'parent',
  ROLE: 'signature-role',
  SIGNATURE: 'signature',
  EXPIRES: 'expires',
  SEQUENCE: 'sequence',
  RELEASE: 'release',
  PREVIOUS: 'previous',
});

const ENVELOPE_KEYS = ['body', 'format', 'signatures'];
const BODY_KEYS = [
  'created',
  'custody-tier',
  'garden',
  'gardener',
  'guardian',
  'lab-preview',
  'rite',
  'shin',
];
/**
 * Keys the exact-keys row lets be absent: `expires` only when the gardener chose an end date and `previous` only above
 * sequence 1 (one form per fact, §10); `sequence` and `release` are required, and say so by their own rows (an absent one
 * is read once, as `sequence` or `release`, never twice).
 */
const BODY_OPTIONAL = ['expires', 'previous', 'sequence', 'release'];
const GARDEN_KEYS = ['id', 'namespace', 'root-fingerprint', 'root-public-key'];
/** One of the 1,024 kanji, by the one `chars` the master and the emitted reader both have (0.10.3: the reader counted characters, and a mark is drawn from kanji). */
let KANJI_SET = null;
const isKanji = (c) => (KANJI_SET ??= new Set(Array.from({ length: 1024 }, (_, i) => chars([i])))).has(c);

const ENTITY_KEYS = ['fingerprint', 'fp-attests', 'id', 'public-key'];
const GUARDIAN_KEYS = [...ENTITY_KEYS, 'parent', 'picked'];
const SIGNATURE_KEYS = ['by', 'fingerprint', 'signature'];
const NAME_KEYS = new Set(['name', 'slug']);
const HEX32 = /^[0-9a-f]{32}$/;
const HEX64 = /^[0-9a-f]{64}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const NIWA = '庭';
const SPKI = Buffer.from('302a300506032b6570032100', 'hex');

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** At most this many objects and lists stand inside one another in a paper, the outermost one counted (key format ruling R36). */
export const MAX_LEVELS = 64;
export const TOO_DEEP = `more than ${MAX_LEVELS} objects and lists stand inside one another`;

/** Is a parsed paper nested deeper than that? Asked at each reader's door, before anything walks the paper or writes a part of it as text: both call
 * themselves once a level, and a paper nobody has signed could stop the program with no verdict. This one keeps a list and never calls itself. */
export function tooDeep(paper) {
  const left = [[paper, 1]];
  while (left.length) {
    const [v, level] = left.pop();
    if (v === null || typeof v !== 'object') continue;
    if (level > MAX_LEVELS) return true;
    for (const x of Object.values(v)) left.push([x, level + 1]);
  }
  return false;
}

/** The one serialization the three sign: keys sorted, arrays in their order, nothing a parser could read two ways. */
export function canonical(v) {
  if (typeof v === 'string' || typeof v === 'boolean') return JSON.stringify(v);
  if (typeof v === 'number') {
    if (!Number.isSafeInteger(v)) throw new TypeError(`the envelope carries integers only, not ${v}`);
    return String(v);
  }
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (isObj(v))
    return `{${Object.keys(v)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`)
      .join(',')}}`;
  throw new TypeError(`the envelope carries no ${v === null ? 'null' : typeof v}`);
}

export const signedBytes = (body) => Buffer.from(`${DOMAIN}\n${canonical(body)}`, 'utf8');

/** The envelope-hash: SHA-256 of the signed bytes. Ed25519 is deterministic, so one body under one set of keys is one hash. */
export const envelopeHash = (body) => crypto.createHash('sha256').update(signedBytes(body)).digest('hex');

/** A real calendar day, `YYYY-MM-DD`: `2027-02-30` and `2027-1-1` are not (the reader's `expires` row). */
export function isRealDay(s) {
  if (typeof s !== 'string' || !DAY.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

const dayNumber = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
};

/** The same month and day one year on (29 February goes to 1 March): the day the refusal and the walk recommend. */
export function oneYearAfter(day) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y + 1, m - 1, d)).toISOString().slice(0, 10);
}

/** Whole days from a list's `created` to a day, both YYYY-MM-DD: a list is stale for the door, and for the sender's courtesy, when this exceeds FRESH_DAYS (thirty days old is the last good day). */
export function ageDays(created, today) {
  return dayNumber(today) - dayNumber(created);
}

/**
 * Where an end date stands on a given day (UTC), from files alone and the day it is told: `none` (no end date), `ends`
 * (more than RENEWAL_DAYS left), `due` (RENEWAL_DAYS or fewer, down to and including the last day), `lapsed` (the day
 * after). The reader reads no clock; this is the sender's courtesy, and the day is always an argument (A42).
 */
export function endState(expires, today) {
  if (expires === undefined) return { state: 'none', days: null };
  const days = dayNumber(expires) - dayNumber(today);
  if (days < 0) return { state: 'lapsed', days };
  return { state: days <= RENEWAL_DAYS ? 'due' : 'ends', days };
}

/** The body less what a renewal moves (`sequence`, `previous`, `created`, `release`): two bodies equal here are one list. */
export function contentKey(body) {
  const { sequence: _s, previous: _p, created: _c, release: _r, ...rest } = body;
  return canonical(rest);
}

/** The words `attest --no-end-date` prints and `consent` shows, the spec's, byte for byte (§10, A48). */
export const NO_END_DATE_COST =
  'This list never ends by itself. It stands until you replace it or withdraw it. If you lose your master secret, nobody can sign to end it; you can ask bon-sai.garden to delete it. If someone steals it, they can keep it standing or replace it, and nobody can revoke it.';
/** The limit of an end date, printed with either choice (§10, A48). */
export const END_DATE_LIMIT =
  'An end date does not stop a thief, who can renew it; it stops a list nobody is tending.';

/** A base64 public key's fingerprint (the first 32 hex of its SHA-256), or null when it is not 32 bytes, canonically. */
export function fingerprintOf(b64) {
  if (typeof b64 !== 'string') return null;
  const raw = Buffer.from(b64, 'base64');
  if (raw.length !== 32 || raw.toString('base64') !== b64) return null;
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 32);
}

/** The shin entries as one body has them, whatever order garden.json lists the shin in (§10). */
export const shinOrder = (entries) =>
  [...entries].sort((a, b) => (a.fingerprint < b.fingerprint ? -1 : a.fingerprint > b.fingerprint ? 1 : 0));

/**
 * Which of HOLDERS each key of a body is, by the slot the body puts it in (§10, 0.9.7): the `gardener` slot gives `gardener`; each
 * entry of `shin` gives `shin`; **the guardian gives `shin` too** (every other garden's guardian is a `bonsai-shin`, and who a guardian
 * is stays unsaid: its answer and any other shin's differ in `identity` and in the fingerprint echo and in nothing else); the root key
 * (`garden.root-fingerprint`) gives `garden`. The answer is `{ <fingerprint>: holder }` for the `3 + shin.length` keys of the body,
 * frozen. The slot is the garden's claim, not a finding: a garden may list a shin's key as its gardener's, and this says what the
 * body says. Nothing is added to the envelope, so no `envelope-hash` moves.
 *
 * It is called on a body the reader has accepted and reads the body and nothing else: no signature, no clock, no file, no network.
 * It never guesses: a body that lacks a slot, a fingerprint that is not 32 lowercase hex, an entry that is not an object, or one
 * fingerprint in two slots (the reader's `key-reuse` row) throws a TypeError naming it, so that a door that skipped the reader fails
 * where it writes and not quietly in what it says.
 */
export function keyHolders(body) {
  if (!isObj(body)) throw new TypeError('keyHolders: the body is not an object');
  const { garden, guardian, gardener, shin } = body;
  if (!isObj(garden) || !isObj(guardian) || !isObj(gardener) || !Array.isArray(shin))
    throw new TypeError('keyHolders: the body lacks a slot (garden, guardian, gardener, or shin as an array)');
  const slots = [
    ['garden.root-fingerprint', garden['root-fingerprint'], HOLDER.garden],
    ['guardian.fingerprint', guardian.fingerprint, HOLDER.shin],
    ['gardener.fingerprint', gardener.fingerprint, HOLDER.gardener],
    ...shin.map((e, i) => {
      if (!isObj(e)) throw new TypeError(`keyHolders: shin[${i}] is not an object`);
      return [`shin[${i}].fingerprint`, e.fingerprint, HOLDER.shin];
    }),
  ];
  const out = {};
  const where = new Map();
  for (const [at, fp, holder] of slots) {
    if (typeof fp !== 'string' || !HEX32.test(fp)) throw new TypeError(`keyHolders: ${at} is not 32 lowercase hex`);
    if (where.has(fp)) throw new TypeError(`keyHolders: ${where.get(fp)} and ${at} carry one fingerprint (the reader's key-reuse row refuses such a body)`);
    where.set(fp, at);
    out[fp] = holder;
  }
  return Object.freeze(out);
}

/** The paths of every `name` and `slug` key anywhere in a value: the body of an envelope names no one (§10). Exported with the rows below for the passport's reader (batch 1, 2026-11-08). */
export function namesIn(v, where, out) {
  if (Array.isArray(v)) for (const [i, x] of v.entries()) namesIn(x, `${where}[${i}]`, out);
  else if (isObj(v))
    for (const [k, x] of Object.entries(v)) {
      if (NAME_KEYS.has(k)) out.push(`${where}.${k}`);
      namesIn(x, `${where}.${k}`, out);
    }
  return out;
}

/*
 * The rows below were inside bodyProblems and are exported, with no change to what they say or to the order they say it in, so that
 * the passport's reader (lib/passport.mjs) takes the call-home envelope's own rows and keeps no copy of them (spec-passport 0.2.2
 * §2.1, "one reader"). Each returns problems and throws for none. `noun` is what a body that carries a field it should not is said to
 * be: the envelope, here, and a vouch, an exit or an entry in the passport's reader.
 */

/** Three kanji ending in 庭: a garden's namespace. */
export const isNamespace = (ns) => typeof ns === 'string' && [...ns].length === 3 && ns.endsWith(NIWA) && [...ns].every(isKanji);

/** A custody tier the garden knows. */
export const isTier = (t) => Object.hasOwn(RANK, t);

/** Every field of `want` is there, and nothing else but `optional` and the name keys (the names row reports those). */
export function exactProblems(o, want, where, optional = [], noun = 'the envelope') {
  const out = [];
  for (const k of want) if (!(k in o)) out.push({ reason: R.SHAPE, detail: `${where} lacks ${k}` });
  for (const k of Object.keys(o))
    if (!want.includes(k) && !optional.includes(k) && !NAME_KEYS.has(k))
      out.push({ reason: R.SHAPE, detail: `${where} carries ${k}, which ${noun} does not have` });
  return out;
}

/** A public key and the fingerprint beside it: 32 bytes of base64, 32 lowercase hex, and the one the other's. → { out, fp (the key's own, or null), fpOk (the fingerprint is well formed) }. */
export function keyProblems(publicKey, fingerprint, keyLabel, fpLabel) {
  const out = [];
  const fp = fingerprintOf(publicKey);
  if (!fp) out.push({ reason: R.SHAPE, detail: `${keyLabel} is not 32 bytes of base64` });
  const fpOk = typeof fingerprint === 'string' && HEX32.test(fingerprint);
  if (!fpOk) out.push({ reason: R.SHAPE, detail: `${fpLabel} is not 32 lowercase hex` });
  else if (fp && fp !== fingerprint) out.push({ reason: R.FINGERPRINT, detail: `${fpLabel} ${fingerprint} is not its key's (${fp})` });
  return { out, fp, fpOk };
}

/**
 * One person's entry: its fields, a four-kanji id, a key and the fingerprint beside it, and `fp-attests` (the first 1 or 2 kanji of the
 * fingerprint are the first 1 or 2 of the id). → { out, key: [where, public-key, fingerprint], id: [where, id] } for the repeated-key and
 * repeated-id rows (twiceProblems), or key and id null when the entry is no object.
 */
export function entityRows(e, want, where, { noun } = {}) {
  const out = [];
  const no = (reason, detail) => out.push({ reason, detail });
  if (!isObj(e)) {
    no(R.SHAPE, `${where} is not an object`);
    return { out, key: null, id: null };
  }
  out.push(...exactProblems(e, want, where, [], noun));
  const idOk = typeof e.id === 'string' && [...e.id].length === 4 && [...e.id].every(isKanji);
  if (!idOk) no(R.SHAPE, `${where}.id is not four kanji`);
  const k = keyProblems(e['public-key'], e.fingerprint, `${where}.public-key`, `${where}.fingerprint`);
  out.push(...k.out);
  const n = e['fp-attests'];
  if (n !== 1 && n !== 2) no(R.FP_ATTESTS, `${where}.fp-attests is ${JSON.stringify(n)}, not 1 or 2`);
  else if (idOk && k.fpOk) {
    const rendered = chars(fpIndices(e.fingerprint, n));
    const claimed = [...e.id].slice(0, n).join('');
    if (rendered !== claimed)
      no(R.FP_ATTESTS, `${where}: the fingerprint renders ${rendered}, not ${claimed}, the first ${n} of its id ${e.id}`);
  }
  return { out, key: [where, e['public-key'], e.fingerprint], id: [where, e.id] };
}

/** One value in two places lets one signature stand for both: each repeat of a string among `pairs` ([where, value]) is a problem of `reason`. */
export function twiceProblems(pairs, reason, what) {
  const out = [];
  const seen = new Map();
  for (const [where, v] of pairs) {
    if (typeof v !== 'string') continue;
    if (seen.has(v)) out.push({ reason, detail: `${seen.get(v)} and ${where} carry one ${what}` });
    else seen.set(v, where);
  }
  return out;
}

/** The body's refusals (§10's table, and `parent`). `parent` is Bonsai's fingerprint as the pot's registry holds it. */
export function bodyProblems(body, { parent = null } = {}) {
  const out = [];
  const no = (reason, detail) => out.push({ reason, detail });
  if (!isObj(body)) {
    no(R.SHAPE, 'the body is not an object');
    return out;
  }
  if (tooDeep(body)) {
    no(R.SHAPE, `the body: ${TOO_DEEP}`);
    return out;
  }
  for (const p of namesIn(body, 'body', []))
    no(R.NAMES, `${p}: the envelope names no one; its keys say the role and the public key says who`);
  const exactly = (o, want, where, optional = []) => out.push(...exactProblems(o, want, where, optional));
  exactly(body, BODY_KEYS, 'the body', BODY_OPTIONAL);

  const keys = []; // [where, public-key, fingerprint]: one key in two places lets one signature stand for both
  const ids = []; // [where, id]
  const g = body.garden;
  if (!isObj(g)) no(R.SHAPE, 'garden is not an object');
  else {
    exactly(g, GARDEN_KEYS, 'garden');
    // the ULID's own time rule asks the clock whether the id is from the future; the reader reads none (A47), so it is not asked
    if (typeof g.id !== 'string' || whyBad(g.id, Infinity)) no(R.SHAPE, 'garden.id is not a ULID');
    if (!isNamespace(g.namespace)) no(R.SHAPE, `garden.namespace is not three kanji ending in ${NIWA}`);
    out.push(...keyProblems(g['root-public-key'], g['root-fingerprint'], 'garden.root-public-key', 'garden.root-fingerprint').out);
    keys.push(['garden.root', g['root-public-key'], g['root-fingerprint']]);
  }

  const entity = (e, want, where) => {
    const r = entityRows(e, want, where);
    out.push(...r.out);
    if (r.key) {
      keys.push(r.key);
      ids.push(r.id);
    }
  };

  entity(body.guardian, GUARDIAN_KEYS, 'guardian');
  if (isObj(body.guardian)) {
    const p = body.guardian.parent;
    if (typeof p !== 'string' || !HEX32.test(p)) no(R.SHAPE, 'guardian.parent is not 32 lowercase hex');
    else if (!parent) no(R.PARENT, "the reader holds no fingerprint of Bonsai's to check guardian.parent against");
    else if (p !== parent)
      no(R.PARENT, `guardian.parent ${p} is not Bonsai's fingerprint as the registry holds it (${parent})`);
    else keys.push(['guardian.parent (Bonsai)', null, p]);
    if (body.guardian.picked !== 'gardener' && body.guardian.picked !== 'default')
      no(R.SHAPE, 'guardian.picked is neither gardener nor default');
  }
  entity(body.gardener, ENTITY_KEYS, 'gardener');
  if (!Array.isArray(body.shin)) no(R.SHAPE, 'shin is not an array (it is always one, [] for a garden with none)');
  else {
    for (const [i, e] of body.shin.entries()) entity(e, ENTITY_KEYS, `shin[${i}]`);
    const fps = body.shin.map((e) => (isObj(e) ? e.fingerprint : null));
    if (fps.every((f) => typeof f === 'string'))
      for (let i = 1; i < fps.length; i++)
        if (!(fps[i - 1] < fps[i]))
          no(R.SHIN_ORDER, `shin[${i - 1}] and shin[${i}] are not in ascending fingerprint order`);
  }

  if (!isTier(body['custody-tier']))
    no(R.SHAPE, `custody-tier ${JSON.stringify(body['custody-tier'])} is no tier`);
  if (typeof body['lab-preview'] !== 'boolean') no(R.SHAPE, 'lab-preview is not true or false');
  if (body.rite !== 'bunshin') no(R.SHAPE, 'rite is not bunshin');
  if (typeof body.created !== 'string' || !DAY.test(body.created)) no(R.SHAPE, 'created is not YYYY-MM-DD');

  // 0.9.4: the four fields the call home adds (§10). `expires` and `previous` are keys that are absent, never null.
  if ('expires' in body) {
    if (!isRealDay(body.expires))
      no(R.EXPIRES, `expires is ${JSON.stringify(body.expires)}, not a real YYYY-MM-DD day (no end date is the key absent)`);
    else if (isRealDay(body.created) && !(body.expires > body.created))
      no(R.EXPIRES, `expires ${body.expires} is not after created ${body.created}`);
  }
  const seq = body.sequence;
  const seqOk = Number.isSafeInteger(seq) && seq >= 1;
  if (!seqOk) no(R.SEQUENCE, `sequence is ${JSON.stringify(seq)}, not a safe integer of at least 1`);
  const rel = body.release;
  if (typeof rel !== 'string' || rel.length < 1 || rel.length > 64 || /\s/.test(rel))
    no(R.RELEASE, 'release is not a non-empty string of at most 64 characters with no whitespace');
  if ('previous' in body) {
    if (typeof body.previous !== 'string' || !HEX64.test(body.previous))
      no(R.PREVIOUS, 'previous is not 64 lowercase hex');
    else if (seqOk && seq === 1) no(R.PREVIOUS, 'previous is present at sequence 1: a first envelope replaces none');
  } else if (seqOk && seq > 1) no(R.PREVIOUS, `previous is absent at sequence ${seq}: it names the envelope this one replaces`);

  const twice = (pairs, reason, what) => out.push(...twiceProblems(pairs, reason, what));
  twice(
    keys.map(([w, k]) => [w, k]),
    R.KEY_REUSE,
    'public key',
  );
  twice(
    keys.map(([w, , f]) => [w, f]),
    R.KEY_REUSE,
    'fingerprint',
  );
  twice(ids, R.ID_REUSE, 'id');
  return out;
}

/** Whether a base64 public key holds a base64 signature over these bytes: false for anything that is not one. Exported for the passport's reader. */
export function keyHolds(b64, bytes, sig) {
  try {
    const raw = Buffer.from(b64, 'base64');
    const s = Buffer.from(sig, 'base64');
    if (raw.length !== 32 || s.length !== 64 || s.toString('base64') !== sig) return false;
    const key = crypto.createPublicKey({ key: Buffer.concat([SPKI, raw]), format: 'der', type: 'spki' });
    return crypto.verify(null, bytes, key, s);
  } catch {
    return false;
  }
}

/**
 * Each signature checked alone, with its key's own entry in the body. `need`: who must have signed: any of `root`,
 * `guardian`, `gardener`, and `shin` (every shin entry, in the entries' order). Default: all four, `3 + shin.length`.
 */
export function signatureProblems(env, { need = NEEDS } = {}) {
  const out = [];
  const no = (reason, detail) => out.push({ reason, detail });
  if (tooDeep(env)) {
    no(R.SHAPE, `the envelope: ${TOO_DEEP}`);
    return out;
  }
  const body = env?.body;
  const sigs = env?.signatures;
  if (!Array.isArray(sigs)) {
    no(R.SHAPE, 'signatures is not an array');
    return out;
  }
  let bytes = null;
  try {
    bytes = signedBytes(body);
  } catch (e) {
    no(R.SIGNATURE, `the body has no canonical form (${e.message}); no signature can hold over it`);
  }
  const entries = Array.isArray(body?.shin) ? body.shin : [];
  const of = {
    root: () => [body?.garden?.['root-public-key'], body?.garden?.['root-fingerprint']],
    guardian: () => [body?.guardian?.['public-key'], body?.guardian?.fingerprint],
    gardener: () => [body?.gardener?.['public-key'], body?.gardener?.fingerprint],
  };
  const check = (who, key, fp, s) => {
    if (s.fingerprint !== fp) no(R.SIGNATURE, `the ${who}'s signature names ${s.fingerprint}, not the ${who}'s fingerprint in the body`);
    else if (bytes && !keyHolds(key, bytes, s.signature))
      no(R.SIGNATURE, `the ${who}'s signature does not hold over this body under the ${who}'s key`);
  };
  const seen = new Set();
  let shins = 0; // how many `shin` signatures so far: the next one is the entry at this index
  sigs.forEach((s, i) => {
    const where = `signatures[${i}]`;
    if (!isObj(s)) {
      no(R.SHAPE, `${where} is not an object`);
      return;
    }
    for (const k of SIGNATURE_KEYS) if (!(k in s)) no(R.SHAPE, `${where} lacks ${k}`);
    for (const k of Object.keys(s)) if (!SIGNATURE_KEYS.includes(k)) no(R.SHAPE, `${where} carries ${k}`);
    if (s.by === 'shin') {
      const at = shins++;
      const entry = entries[at];
      if (!isObj(entry)) {
        no(R.ROLE, `${where} is a shin signature with no shin entry to hold it (the body lists ${entries.length})`);
        return;
      }
      if (s.fingerprint !== entry.fingerprint) {
        const other = entries.findIndex((e) => isObj(e) && e.fingerprint === s.fingerprint);
        if (other >= 0)
          no(R.ROLE, `${where} is shin[${other}]'s signature where shin[${at}]'s belongs: the shin sign in the entries' order, each once`);
        else no(R.SIGNATURE, `the shin[${at}]'s signature names ${s.fingerprint}, not the shin's fingerprint in the body`);
        return;
      }
      check(`shin[${at}]`, entry['public-key'], entry.fingerprint, s);
      return;
    }
    if (!ROLES.includes(s.by)) {
      no(R.ROLE, `${where} is by ${JSON.stringify(s.by)}: only the root, the guardian, the gardener and each shin sign`);
      return;
    }
    if (seen.has(s.by)) {
      no(R.ROLE, `the ${s.by} signs twice`);
      return;
    }
    seen.add(s.by);
    const [key, fp] = of[s.by]();
    check(s.by, key, fp, s);
  });
  for (const r of need) {
    if (r === 'shin') {
      if (shins < entries.length) no(R.ROLE, `no signature by shin[${shins}]${entries.length - shins > 1 ? ` and ${entries.length - shins - 1} more` : ''}: every key in the body signs`);
    } else if (!seen.has(r)) no(R.ROLE, `no signature by the ${r}`);
  }
  return out;
}

/** The whole envelope: its own shape, the body's table, and each signature. */
export function envelopeProblems(env, { parent = null, need = NEEDS } = {}) {
  if (!isObj(env)) return [{ reason: R.SHAPE, detail: 'the envelope is not an object' }];
  if (tooDeep(env)) return [{ reason: R.SHAPE, detail: `the envelope: ${TOO_DEEP}` }];
  const out = [];
  for (const k of ENVELOPE_KEYS) if (!(k in env)) out.push({ reason: R.SHAPE, detail: `the envelope lacks ${k}` });
  for (const k of Object.keys(env))
    if (!ENVELOPE_KEYS.includes(k)) out.push({ reason: R.SHAPE, detail: `the envelope carries ${k}` });
  if (env.format !== FORMAT) out.push({ reason: R.SHAPE, detail: `the envelope is not ${FORMAT}` });
  return [...out, ...bodyProblems(env.body, { parent }), ...(isObj(env.body) ? signatureProblems(env, { need }) : [])];
}
