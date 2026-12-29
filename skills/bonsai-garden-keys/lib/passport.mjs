// ---
// id: 01M6XP2MW02767CQ48A5TKZ6QM
// title: The passport's reader: the one function that judges identity/passport.json, whoever wrote it (spec-passport 0.2.2, batch 1)
// type: script
// tended-by: baisai
// created: 2026-11-08
// updated: 2026-11-08
// ---
//
// passport.mjs — spec-passport.md 0.2.2 §2.1, §3.2, §5.1 and §8 (T1, T12, T15), and Mori-shin's P1 of 2026-11-07: the file
// `agents/<kin>/identity/passport.json`, `bonsai-garden-passport/1`, read as a PURE function. No custody, no file, no clock, no
// network, and no salt: what a passport says is judged from the passport alone (T12), and a passport written by hand in any
// language reads as core's own if every row holds (T15). Every check returns problems, each named by its reason, and none throws
// for a refusal.
//
//   passportProblems(passport)       every problem, in the order of the file; [] means the passport reads clean
//   readPassport(passport)           { problems, vouches, exits, entries, certificates, carried }: each item of `certificates` sorted by
//                                    its `format`, as { index, value }. A format the reader does not know is CARRIED and counts for
//                                    nothing (§5.1); a passport of another version is refused as `format` and nothing in it is read
//   appendStatement(passport, item)  a copy of the passport with `item` last; every item already there stays where it was, as it was
//   vouchHash(vouch) · exitHash(exit) · entryHash(entry)
//                                    the SHA-256 of the signed bytes (not of the file, and not of the signatures): the hash an exit names
//                                    its vouch by, an entry its exit by
//   statementBytes(format, body)     what every key of a statement signs: the format's name, a newline, the canonical body (the call
//                                    home's envelope has the same form)
//
// The reader never says a statement is accepted. It gives problems, and `pending` when a signature is still owed; `pending` is its word
// for "not yet", never a pass, and the host's check (batch 2) treats a pending exit as a refusal of the signature.
//
// A statement's body is the statement less its `format`; the vouch holds `format` outside its body, and the two read the same way.
// The signatures of an exit and an entry are an array of { by, fingerprint, signature }, `by` of `kin` or `gardener`, in either order,
// each role at most once; the vouch keeps its one `signature` object. Mori-shin's rulings of 2026-11-08 (R-red, batch 1).
// The rows of an entity (shape, fingerprint, fp-attests) and of a key, of a repeated key or id, a name in a body, a namespace and a
// custody tier are the call-home envelope's, taken from lib/attestation.mjs and not copied (T1: "the envelope's own rows ... the same
// function and no copy of it").
//
// What is not here: the host's own checks (destination, single use, ended, the anchor words) need the host and are batch 2; `issue`
// and `enter` need custody and are batches 3 and 4. A `bonsai-garden-stamp-end/1` note is, until batch 2, a format this reader does
// not know, and is carried.

import crypto from 'node:crypto';
import {
  TOO_DEEP,
  canonical,
  entityRows,
  exactProblems,
  isNamespace,
  isRealDay,
  isTier,
  keyHolds,
  keyProblems,
  namesIn,
  tooDeep,
  twiceProblems,
} from './attestation.mjs';

export const FORMATS = Object.freeze({
  passport: 'bonsai-garden-passport/1',
  vouch: 'bonsai-garden-vouch/1',
  exit: 'bonsai-garden-exit/1',
  entry: 'bonsai-garden-entry/1',
  certificate: 'bonsai-garden-certificate/1',
});
export const R = Object.freeze({
  FORMAT: 'format',
  SHAPE: 'shape',
  NAMES: 'names-in-body',
  ULID: 'ulid-in-body',
  FINGERPRINT: 'fingerprint',
  FP_ATTESTS: 'fp-attests',
  KEY_REUSE: 'key-reuse',
  ID_REUSE: 'id-reuse',
  ROLE: 'signature-role',
  SIGNATURE: 'signature',
  PENDING: 'pending',
  VOUCH: 'vouch',
  HALF_FORM: 'exit-half-form',
});
/** The residences an exit may name (P1): the kin lives in two gardens, or moves home. */
export const RESIDENCES = Object.freeze(['both', 'moves']);
/** The two custodies that sign an exit and an entry, in parallel, over the same bytes. */
export const STATEMENT_ROLES = Object.freeze(['kin', 'gardener']);

const ENTITY_KEYS = ['fingerprint', 'fp-attests', 'id', 'public-key'];
const SIGNATURE_KEYS = ['by', 'fingerprint', 'signature'];
const HEX32 = /^[0-9a-f]{32}$/;
const HEX64 = /^[0-9a-f]{64}$/;
const SLUG = /^[a-z0-9][a-z0-9-]{0,62}$/;
// a ULID: 26 Crockford characters, the first no more than 7 (48 bits of time). Bounded, so a run inside a longer word is not one.
const ULID = /(?<![0-9A-Za-z])[0-7][0-9A-HJKMNP-TV-Z]{25}(?![0-9A-Za-z])/;

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const rest = (statement) => {
  const { format: _f, ...body } = statement;
  return body;
};

/** What a key of a statement signs: the format's name, a newline, the canonical body. Throws for what has no canonical form (a float, a null). */
export const statementBytes = (format, body) => Buffer.from(`${format}\n${canonical(body)}`, 'utf8');
export const vouchHash = (vouch) => sha256(statementBytes(FORMATS.vouch, vouch.body));
export const exitHash = (exit) => sha256(statementBytes(FORMATS.exit, rest(exit.statement)));
export const entryHash = (entry) => sha256(statementBytes(FORMATS.entry, rest(entry.statement)));

/** Whether a public key is a key at all (32 bytes of base64): the master's own answer, so that a signature is judged only under a key that is one. */
const keyIsKey = (publicKey) => keyProblems(publicKey, undefined, '', '').fp !== null;

/** A copy of the passport with `item` as its last item; the items already there are copied as they are, in their order. */
export function appendStatement(passport, item) {
  if (!isObj(passport) || !Array.isArray(passport.certificates)) throw new TypeError('appendStatement: not a passport');
  const next = structuredClone(passport);
  next.certificates.push(structuredClone(item));
  return next;
}

// ── the parts ──────────────────────────────────────────────────────────────────────────────────────────────────────

function ulidsIn(v, where, out) {
  if (typeof v === 'string') {
    if (ULID.test(v)) out.push(where);
  } else if (Array.isArray(v)) v.forEach((x, i) => ulidsIn(x, `${where}[${i}]`, out));
  else if (isObj(v)) for (const [k, x] of Object.entries(v)) if (k !== 'public-key') ulidsIn(x, `${where}.${k}`, out);
  return out;
}

/**
 * A garden as the exit's `from` and the entry's `host` name it: a root fingerprint and a namespace. The exit's `from` may leave the root
 * fingerprint out (`rootOptional`): that is half of the origin form (spec 0.2.3), and its other half is the exit's missing `vouch`.
 */
function gardenRefProblems(o, where, noun, rootOptional = false) {
  const out = [];
  if (!isObj(o)) return [{ reason: R.SHAPE, detail: `${where} is not an object` }];
  out.push(...exactProblems(o, rootOptional ? ['namespace'] : ['namespace', 'root-fingerprint'], where, rootOptional ? ['root-fingerprint'] : [], noun));
  if (!isNamespace(o.namespace)) out.push({ reason: R.SHAPE, detail: `${where}.namespace is not three kanji ending in 庭` });
  if ((!rootOptional || 'root-fingerprint' in o) && (typeof o['root-fingerprint'] !== 'string' || !HEX32.test(o['root-fingerprint'])))
    out.push({ reason: R.SHAPE, detail: `${where}.root-fingerprint is not 32 lowercase hex` });
  return out;
}

/** The kin or the gardener as a statement carries them: the entity's rows, and a slug (names are fine in a passport, ruled 2026-10-21). */
function personRows(e, where, noun) {
  const r = entityRows(e, [...ENTITY_KEYS, 'slug'], where, { noun });
  const out = [...r.out];
  if (isObj(e)) {
    if ('name' in e) out.push({ reason: R.SHAPE, detail: `${where} carries name, which is no field of ${noun}: the slug names a kin here` });
    if ('slug' in e && (typeof e.slug !== 'string' || !SLUG.test(e.slug)))
      out.push({ reason: R.SHAPE, detail: `${where}.slug is not a slug (lower case, digits and hyphens)` });
  }
  return { out, key: r.key, id: r.id };
}

/**
 * The signatures of a statement, each checked alone against its role's own key in the statement: who must have signed (`roles`),
 * who has not yet (`pending`, naming whose), who signed twice or as a role the statement lacks (`signature-role`), and whose
 * signature does not hold (`signature`, naming that signer and no other). `held` takes the roles whose signature VERIFIED, and only those: a signature is listed after a key said
 * yes over the statement's bytes, never because no problem was raised (a signature is not judged at all under a key that is no key, and a role that signed twice is listed for neither row).
 */
function signatureProblems(sigs, roles, entityOf, bytes, where, what, held = []) {
  const out = [];
  let by = null; // whose row the problem is about, once a row is being read; the host's `signed` list is NOT the roles with no such problem: it is read from `held`, the signatures that verified
  const no = (reason, detail) => out.push(by ? { reason, detail, by } : { reason, detail });
  if (!Array.isArray(sigs)) return [{ reason: R.SHAPE, detail: `${where}.signatures is not an array` }];
  const seen = new Set();
  const twice = new Set();
  const heldBy = [];
  sigs.forEach((s, i) => {
    by = isObj(s) && typeof s.by === 'string' ? s.by : null;
    const at = `${where}.signatures[${i}]`;
    if (!isObj(s)) return no(R.SHAPE, `${at} is not an object`);
    out.push(...exactProblems(s, SIGNATURE_KEYS, at, [], 'a signature'));
    if (!('by' in s)) return; // the row lacks `by`, which is said above; whose it was stays unsigned, which is said below as pending
    if (typeof s.by !== 'string') return no(R.SHAPE, `${at}.by is not a string`);
    if (!roles.includes(s.by)) return no(R.ROLE, `${at} is by ${JSON.stringify(s.by)}: only ${roles.map((r) => `the ${r}`).join(' and ')} sign${roles.length > 1 ? '' : 's'} ${what}`);
    if (seen.has(s.by)) {
      twice.add(s.by);
      return no(R.ROLE, `the ${s.by} signs ${what} twice`);
    }
    seen.add(s.by);
    const who = entityOf(s.by);
    if (!who) return; // the statement's own entity is faulty: its own rows say so
    if (s.fingerprint !== who.fingerprint) return no(R.SIGNATURE, `the ${s.by}'s signature names ${String(s.fingerprint).slice(0, 12)}, not the ${s.by}'s fingerprint in ${what}`);
    // a key that is no key is already a shape fault; no signature is judged under it
    if (bytes && keyIsKey(who['public-key'])) {
      if (keyHolds(who['public-key'], bytes, s.signature)) heldBy.push(s.by);
      else no(R.SIGNATURE, `the ${s.by}'s signature does not hold over ${what} under the ${s.by}'s key`);
    }
  });
  by = null;
  for (const r of roles) if (!seen.has(r)) no(R.PENDING, `${where}: no signature by the ${r} yet on ${what}`);
  for (const b of heldBy) if (!twice.has(b)) held.push(b);
  return out;
}

/** The bytes of a statement, or the shape problem when it has none (a float or a null is no canonical form). */
function bytesOrProblem(format, body, where, out) {
  try {
    return statementBytes(format, body);
  } catch (e) {
    out.push({ reason: R.SHAPE, detail: `${where} has no canonical form: ${e.message}` });
    return null;
  }
}

// ── the vouch ──────────────────────────────────────────────────────────────────────────────────────────────────────

export function vouchProblems(v, where = 'the vouch', held = []) {
  // 5b, M1 (Mori-shin's R-red): a vouch FILE may hold any JSON (`null`, a string, a number, an array), and this reader is the wake's: a throw there is an unnamed refusal and a stack trace where a
  // named word belongs. A thing that is not an object is a `shape` row, as the envelope reader gives it.
  if (!isObj(v)) return [{ reason: R.SHAPE, detail: `${where} is not an object` }];
  if (tooDeep(v)) return [{ reason: R.SHAPE, detail: `${where}: ${TOO_DEEP}` }];
  const out = [];
  const no = (reason, detail) => out.push({ reason, detail });
  out.push(...exactProblems(v, ['body', 'format'], where, ['signature'], 'a vouch'));
  const b = v.body;
  if (!isObj(b)) {
    no(R.SHAPE, `${where}.body is not an object`);
    return out;
  }
  for (const p of namesIn(b, `${where}.body`, [])) no(R.NAMES, `${p}: a vouch names no one; its keys say the role and the public key says who`);
  for (const p of ulidsIn(b, `${where}.body`, [])) no(R.ULID, `${p}: a ULID carries the day a garden was planted, and a vouch names the garden by its root fingerprint`);
  out.push(...exactProblems(b, ['custody-tier', 'date', 'garden', 'gardener', 'kin', 'lab-preview'], `${where}.body`, [], 'a vouch'));

  const keys = []; // [where, public-key, fingerprint]: one key in two places lets one signature stand for both
  const ids = [];
  const g = b.garden;
  if (!isObj(g)) no(R.SHAPE, `${where}.body.garden is not an object`);
  else {
    out.push(...exactProblems(g, ['namespace', 'root-fingerprint', 'root-public-key'], `${where}.body.garden`, [], 'a vouch'));
    if (!isNamespace(g.namespace)) no(R.SHAPE, `${where}.body.garden.namespace is not three kanji ending in 庭`);
    out.push(...keyProblems(g['root-public-key'], g['root-fingerprint'], `${where}.body.garden.root-public-key`, `${where}.body.garden.root-fingerprint`).out);
    keys.push(['garden.root', g['root-public-key'], g['root-fingerprint']]);
  }
  for (const who of ['kin', 'gardener']) {
    const r = entityRows(b[who], ENTITY_KEYS, `${where}.body.${who}`, { noun: 'a vouch' });
    out.push(...r.out);
    if (r.key) keys.push([who, r.key[1], r.key[2]]);
    if (r.id) ids.push([who, r.id[1]]);
  }
  if (!isTier(b['custody-tier'])) no(R.SHAPE, `${where}.body.custody-tier ${JSON.stringify(b['custody-tier'])} is no tier`);
  if (typeof b['lab-preview'] !== 'boolean') no(R.SHAPE, `${where}.body.lab-preview is not true or false`);
  if (!isRealDay(b.date)) no(R.SHAPE, `${where}.body.date is not a real YYYY-MM-DD day`);
  out.push(...twiceProblems(keys.map(([w, k]) => [w, k]), R.KEY_REUSE, 'public key'));
  out.push(...twiceProblems(keys.map(([w, , f]) => [w, f]), R.KEY_REUSE, 'fingerprint'));
  out.push(...twiceProblems(ids, R.ID_REUSE, 'id'));

  // the root's one signature
  const bytes = bytesOrProblem(FORMATS.vouch, b, `${where}.body`, out);
  const s = v.signature;
  if (s === undefined) no(R.PENDING, `${where}: no signature by the root yet on this vouch`);
  else if (!isObj(s)) no(R.SHAPE, `${where}.signature is not an object`);
  else {
    out.push(...exactProblems(s, SIGNATURE_KEYS, `${where}.signature`, [], 'a signature'));
    if (!('by' in s)) no(R.PENDING, `${where}: no signature by the root yet on this vouch (its signature row lacks by)`);
    else if (typeof s.by !== 'string') {
      no(R.SHAPE, `${where}.signature.by is not a string`);
      no(R.PENDING, `${where}: no signature by the root yet on this vouch`);
    } else if (s.by !== 'root') no(R.ROLE, `${where}.signature is by ${JSON.stringify(s.by)}: only the root signs a vouch`);
    else if (s.fingerprint !== g?.['root-fingerprint']) no(R.SIGNATURE, `the root's signature names ${String(s.fingerprint).slice(0, 12)}, not the root's fingerprint in this vouch`);
    else if (bytes && keyIsKey(g?.['root-public-key'])) {
      if (keyHolds(g?.['root-public-key'], bytes, s.signature)) held.push('root');
      else no(R.SIGNATURE, "the root's signature does not hold over this vouch under the root's key");
    }
  }
  return out;
}

// ── the exit and the entry ─────────────────────────────────────────────────────────────────────────────────────────

/** One statement signed by two custodies: its own shape, its two people, and the two signatures. `extra(s, out)` adds the rows only this kind has. */
function statementRows(item, format, want, optional, where, what, extra, held = []) {
  const out = [];
  const no = (reason, detail) => out.push({ reason, detail });
  out.push(...exactProblems(item, ['signatures', 'statement'], where, [], `an ${what}`));
  const s = item.statement;
  if (!isObj(s)) {
    no(R.SHAPE, `${where}.statement is not an object`);
    return out;
  }
  out.push(...exactProblems(s, ['format', ...want], `${where}.statement`, optional, `an ${what}`));
  const keys = [];
  const ids = [];
  for (const who of STATEMENT_ROLES) {
    const r = personRows(s[who], `${where}.statement.${who}`, `an ${what}`);
    out.push(...r.out);
    if (r.key) keys.push([who, r.key[1], r.key[2]]);
    if (r.id) ids.push([who, r.id[1]]);
  }
  extra(s, out);
  if (!isRealDay(s.date)) no(R.SHAPE, `${where}.statement.date is not a real YYYY-MM-DD day`);
  out.push(...twiceProblems(keys.map(([w, k]) => [w, k]), R.KEY_REUSE, 'public key'));
  out.push(...twiceProblems(keys.map(([w, , f]) => [w, f]), R.KEY_REUSE, 'fingerprint'));
  out.push(...twiceProblems(ids, R.ID_REUSE, 'id'));
  const bytes = bytesOrProblem(format, rest(s), `${where}.statement`, out);
  out.push(...signatureProblems(item.signatures, STATEMENT_ROLES, (r) => (isObj(s[r]) ? s[r] : null), bytes, where, `this ${what}`, held));
  return out;
}

/**
 * The exit has two forms (spec 0.2.3). The HOME form names the vouch it rests on (`vouch`) and the root it leaves (`from.root-fingerprint`),
 * and the vouch is in the passport. The ORIGIN form has neither: `vouch` absent and `from.root-fingerprint` absent, with `from.namespace`
 * kept as a claim and not a check. One of the two without the other is `exit-half-form`. What anchors an origin-form exit is the host's
 * business (batch 2), never this reader's, which knows no relay and no pin.
 */
export function exitProblems(item, where = 'the exit', vouches = [], held = []) {
  return statementRows(item, FORMATS.exit, ['from', 'gardener', 'kin', 'residence', 'to', 'date'], ['consent', 'home-certificate', 'suitcase', 'vouch'], where, 'exit', (s, out) => {
    const no = (reason, detail) => out.push({ reason, detail });
    out.push(...gardenRefProblems(s.from, `${where}.statement.from`, 'an exit', true));
    if (!isObj(s.to)) no(R.SHAPE, `${where}.statement.to is not an object`);
    else {
      out.push(...exactProblems(s.to, ['name', 'root-fingerprint'], `${where}.statement.to`, [], 'an exit'));
      if (typeof s.to.name !== 'string' || s.to.name.length < 1 || [...s.to.name].length > 64 || /[\u0000-\u001f\u007f]/.test(s.to.name))
        no(R.SHAPE, `${where}.statement.to.name is not a name of 1 to 64 characters with no control character`);
      if (typeof s.to['root-fingerprint'] !== 'string' || !HEX32.test(s.to['root-fingerprint'])) no(R.SHAPE, `${where}.statement.to.root-fingerprint is not 32 lowercase hex`);
    }
    const hasVouch = 'vouch' in s;
    const hasRoot = isObj(s.from) && 'root-fingerprint' in s.from;
    if (isObj(s.from) && hasVouch !== hasRoot)
      no(R.HALF_FORM, `${where}.statement has ${hasVouch ? 'a vouch but no from.root-fingerprint' : 'from.root-fingerprint but no vouch'}: the home form has both and the origin form neither`);
    if (hasVouch && (typeof s.vouch !== 'string' || !HEX64.test(s.vouch))) no(R.SHAPE, `${where}.statement.vouch is not 64 lowercase hex`);
    if (!RESIDENCES.includes(s.residence)) no(R.SHAPE, `${where}.statement.residence is ${JSON.stringify(s.residence)}, not one of ${RESIDENCES.join(' and ')}`);
    for (const k of ['consent', 'home-certificate', 'suitcase'])
      if (k in s && (typeof s[k] !== 'string' || !HEX64.test(s[k]))) no(R.SHAPE, `${where}.statement.${k} is not 64 lowercase hex`);
    // the exit rests on the vouch it names (§3.3 check 2): the vouch is in the passport, and it says the same of the home and of the two people
    if (hasVouch && typeof s.vouch === 'string' && HEX64.test(s.vouch)) {
      const v = vouches.find((x) => x.hash === s.vouch);
      if (!v) no(R.VOUCH, `${where}: the exit names vouch ${s.vouch.slice(0, 12)}, which this passport does not hold`);
      else {
        const g = v.value.body?.garden;
        if (hasRoot && g && s.from['root-fingerprint'] !== g['root-fingerprint']) no(R.VOUCH, `${where}: the exit leaves root ${String(s.from['root-fingerprint']).slice(0, 12)}, not the vouch's`);
        if (isObj(s.from) && g && s.from.namespace !== g.namespace) no(R.VOUCH, `${where}: the exit leaves ${s.from.namespace}, not the vouch's namespace`);
        for (const who of STATEMENT_ROLES) {
          const a = s[who];
          const b = v.value.body?.[who];
          if (isObj(a) && isObj(b) && ENTITY_KEYS.some((k) => a[k] !== b[k])) no(R.VOUCH, `${where}: the exit's ${who} is not the vouch's ${who}`);
        }
      }
    }
  }, held);
}

export function entryProblems(item, where = 'the entry', held = []) {
  return statementRows(item, FORMATS.entry, ['exit', 'gardener', 'host', 'kin', 'date'], [], where, 'entry', (s, out) => {
    const no = (reason, detail) => out.push({ reason, detail });
    out.push(...gardenRefProblems(s.host, `${where}.statement.host`, 'an entry'));
    if (typeof s.exit !== 'string' || !HEX64.test(s.exit)) no(R.SHAPE, `${where}.statement.exit is not 64 lowercase hex`);
  }, held);
}

// ── the passport ───────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Each item of the passport sorted by its `format` (a statement by its own), and every problem. A passport of another version is read no further. `held` lists the signatures that
 * VERIFIED, { item, by }, each pushed only after a key said yes over the statement's bytes (S1): the absence of a problem is not on it, and nothing here is a verdict on the passport.
 */
export function readPassport(passport) {
  const r = { problems: [], vouches: [], exits: [], entries: [], certificates: [], carried: [], held: [] };
  const keep = (index, roles) => {
    for (const by of roles) r.held.push({ item: index, by });
  };
  const no = (reason, detail) => r.problems.push({ reason, detail });
  if (!isObj(passport)) {
    no(R.SHAPE, 'the passport is not an object');
    return r;
  }
  if (tooDeep(passport)) {
    no(R.SHAPE, `the passport: ${TOO_DEEP}`);
    return r;
  }
  if (passport.format !== FORMATS.passport) {
    no(R.FORMAT, `the passport is ${JSON.stringify(passport.format)}, not ${FORMATS.passport}: it is read no further, and the kin wakes without the link`);
    return r;
  }
  r.problems.push(...exactProblems(passport, ['certificates', 'format', 'slug'], 'the passport', [], 'a passport'));
  if (typeof passport.slug !== 'string' || !SLUG.test(passport.slug)) no(R.SHAPE, 'the passport.slug is not a slug (lower case, digits and hyphens)');
  if (!Array.isArray(passport.certificates)) {
    no(R.SHAPE, 'the passport.certificates is not an array');
    return r;
  }
  // the vouches first: an exit rests on the one it names
  const kinds = passport.certificates.map((item) => {
    if (!isObj(item)) return 'invalid';
    if (typeof item.format === 'string') return item.format === FORMATS.vouch ? 'vouch' : 'unknown';
    if (isObj(item.statement) && typeof item.statement.format === 'string') {
      const f = item.statement.format;
      return f === FORMATS.exit ? 'exit' : f === FORMATS.entry ? 'entry' : f === FORMATS.certificate ? 'certificate' : 'unknown';
    }
    return 'invalid';
  });
  const vouches = [];
  kinds.forEach((kind, index) => {
    if (kind !== 'vouch') return;
    const value = passport.certificates[index];
    let hash = null;
    try {
      hash = isObj(value.body) ? vouchHash(value) : null;
    } catch {
      hash = null; // no canonical form: the vouch's own rows say so
    }
    vouches.push({ index, value, hash });
  });
  kinds.forEach((kind, index) => {
    const value = passport.certificates[index];
    const where = `certificates[${index}]`;
    const tag = (ps) => ps.map((p) => ({ ...p, item: index, kind }));
    if (kind === 'invalid') return r.problems.push(...tag([{ reason: R.SHAPE, detail: `${where} is neither a vouch nor a statement with a format` }]));
    if (kind === 'unknown') return r.carried.push({ index, value });
    if (kind === 'certificate') return r.certificates.push({ index, value });
    if (kind === 'vouch') {
      r.vouches.push({ index, value });
      const h = [];
      r.problems.push(...tag(vouchProblems(value, where, h)));
      return keep(index, h);
    }
    if (kind === 'exit') {
      r.exits.push({ index, value });
      const h = [];
      r.problems.push(...tag(exitProblems(value, where, vouches, h)));
      return keep(index, h);
    }
    r.entries.push({ index, value });
    const h = [];
    r.problems.push(...tag(entryProblems(value, where, h)));
    keep(index, h);
  });
  return r;
}

/** Every problem of a passport. The verdict is of the passport alone: nothing else is read, and a second argument is not looked at. */
export function passportProblems(passport) {
  return readPassport(passport).problems;
}

/**
 * The kin's yes comes first (Mori-shin's ruling, F4): the other hand (the gardener's) never signs a statement while the kin's half of it is still owed, in this call or already in the file.
 * One master for the sentence and the rule, so the exit's and the entry's verbs, and the terminal's, read alike. → the refusal's words, or null. `noun` is `exit` or `entry`.
 */
export function kinFirstWords(pending, roles, noun) {
  if (!Array.isArray(pending) || !Array.isArray(roles)) throw new TypeError('kinFirstWords takes the pending roles and the roles asked');
  return roles.includes('gardener') && !roles.includes('kin') && pending.includes('kin') ? `the kin's half of this ${noun} is missing: the gardener signs after the kin; nothing signed` : null;
}

/** The rule for a slug (lower case, digits and hyphens): the host's consent carries one (`host-slug`), and reads it by the same rule. */
export const SLUG_RULE = SLUG;
export { personRows };
