// ---
// id: 01M6Y6KE41PTQXT9T0591C9A3G
// title: The passport's host checks: what a host asks of a passport before it takes a kin in, as a pure function (spec-passport 0.2.3, batch 2)
// type: script
// tended-by: baisai
// created: 2026-11-08
// updated: 2026-11-08
// ---
//
// passport-host.mjs — spec-passport.md 0.2.3 §3.3 and §8 (T3 to T7, T16, T17) and Mori-shin's P2, batch 2 of her build order (2026-11-08).
// The reader (passport.mjs) says whether a passport reads clean and knows no host. This file is the host's side: what the host is
// (its name and its root fingerprint), which exits its registry holds as spent, and the anchors it was handed (a pin, the published keys,
// a relay's answer). They come in as INPUTS, so a check is a pure function of what it is given: no clock, no network, no file, no salt, no
// custody (T3, T12). The relay's question itself is batch 6.
//
//   checkEntry(passport, input)     the eight checks of §3.3, in the spec's order, each refusal under its check's name:
//                                   { exit, form, checks: [{ n, name, ran, refusals }], refusals, anchor, anchorDetail, labPreview, shown }
//   endedExits(passport)            { ended: [{ index, exit, note, by }], problems }: the exits an end note ends (§6), and the notes' own faults
//   residenceProblems(passport, c)  the registry's `carried-from.residence` against the exit's, read from the exit by hash (P2)
//   ANCHORS · CHECKS · REASONS      the three anchor words, the eight checks in order, the reasons this file raises
//   RelayLegNotBuilt                thrown when a relay's answer is offered for a home-form exit: the relay leg is batch 6
//
// input = { host: { name, 'root-fingerprint': <32 hex> | null }, spent: [<64 hex>], exit?: <64 hex>, entering?: <64 hex>,
//           anchors: { pinnedRoot?, pins?: { <slug>: <32 hex> }, published?: [{ fingerprint, 'public-key' }], relay? } }
// `entering` is the entry this call is making or finishing (Mori-shin, M3b, 08.11.26): the two hands sign an entry one after the other, and the check is run again on the
// passport that already holds the first hand's. That entry is not counted as spent, its owed signature is no refusal, and it names the exit when the host names none; every
// other problem of it still refuses. An entry the passport holds counts as a use of its exit only when it is complete (both signatures verified). It is `exit` when the
// passport does not hold it, holds it twice, or it is for another exit than the one the host named.
// A malformed INPUT is the host's own bug and is a thrown TypeError; a malformed PASSPORT is a stranger's and is a refusal, never a throw.
//
// A passport that checks clean is not a verdict of any kind: no field of the answer says ok, accepted, valid, trusted or verified, and the
// anchor words say none of them either (§2.2: a stamp is never green by itself). `shown` holds FACTS a screen is told about the exit (the
// kin's `words` ride in it as the kin's text, untrusted, and are never read as an instruction); the words of the screens are the screens'.

import crypto from 'node:crypto';
import { exactProblems, fingerprintOf, isRealDay, keyHolds } from './attestation.mjs';
import { FORMATS, R as RR, RESIDENCES, SLUG_RULE, entryHash, exitHash, personRows, readPassport, statementBytes, vouchHash } from './passport.mjs';

export const CONSENT_FORMAT = 'bonsai-garden-consent/1';
export const STAMP_END_FORMAT = 'bonsai-garden-stamp-end/1';

/** The anchor words (§2.2, §2.3, §3.3 check 7), as the spec spells them. *Anchored by relay* and *list not standing* join them in batch 6. */
export const ANCHORS = Object.freeze({ pin: 'anchored by pin', published: 'anchored by the published keys', none: 'not anchored' });
/** The checks of §3.3, in the order they are made (3a is the consent). */
export const CHECKS = Object.freeze(['format-and-shape', 'vouch', 'signature', 'consent', 'destination', 'single-use', 'ended', 'anchor']);
const NUMBERS = ['1', '2', '3', '3a', '4', '5', '6', '7'];
/** The reasons only the host raises; the reader's (`shape`, `signature`, `pending`, …) pass through under their own names. */
export const REASONS = Object.freeze({
  CONSENT: 'consent',
  CONSENT_MISMATCH: 'consent-mismatch',
  DESTINATION: 'destination',
  SPENT: 'spent',
  EXIT_TWICE: 'exit-twice',
  ENDED: 'ended',
  PIN_MISMATCH: 'pin-mismatch',
  RELAY_FOR_ORIGIN: 'relay-for-origin',
  EXIT: 'exit',
  END_SIGNER: 'end-signer',
  END_DATE: 'end-date',
  RESIDENCE: 'residence',
});

export class RelayLegNotBuilt extends Error {
  constructor() {
    super('a relay answer was offered for a home-form exit, and the relay leg is batch 6: nothing here reads it, and nothing here pretends to');
    this.name = 'RelayLegNotBuilt';
  }
}

const HEX32 = /^[0-9a-f]{32}$/;
const HEX64 = /^[0-9a-f]{64}$/;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isHex = (v, re) => typeof v === 'string' && re.test(v);
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const bodyOf = (statement) => {
  const { format: _f, ...body } = statement;
  return body;
};
/** A hash of a statement, or null when it has no canonical form (its own shape row says so). */
const hashOf = (f, v) => {
  try {
    return f(v);
  } catch {
    return null;
  }
};
const SIGNATURE_KEYS = ['by', 'fingerprint', 'signature'];

// ── the input is a contract ────────────────────────────────────────────────────────────────────────────────────────

function inputOf(input) {
  const bad = (m) => {
    throw new TypeError(`checkEntry: ${m}`);
  };
  if (!isObj(input)) bad('the host input is not an object');
  const { host, exit, entering } = input;
  const spent = input.spent ?? [];
  const anchors = input.anchors ?? {};
  if (!isObj(host) || typeof host.name !== 'string' || host.name.length < 1) bad('host.name is not a name');
  if (host['root-fingerprint'] !== null && !isHex(host['root-fingerprint'], HEX32)) bad('host.root-fingerprint is neither null nor 32 lowercase hex');
  if (!Array.isArray(spent) || spent.some((h) => !isHex(h, HEX64))) bad('spent is not a list of exit hashes (64 lowercase hex)');
  if (exit !== undefined && !isHex(exit, HEX64)) bad('exit is not an exit hash (64 lowercase hex)');
  if (entering !== undefined && !isHex(entering, HEX64)) bad('entering is not an entry hash (64 lowercase hex)');
  if (!isObj(anchors)) bad('anchors is not an object');
  const { pinnedRoot, pins, published, relay } = anchors;
  if (pinnedRoot !== undefined && !isHex(pinnedRoot, HEX32)) bad('anchors.pinnedRoot is not 32 lowercase hex');
  if (pins !== undefined && (!isObj(pins) || Object.values(pins).some((f) => !isHex(f, HEX32)))) bad('anchors.pins is not { slug: 32 lowercase hex }');
  if (published !== undefined) {
    if (!Array.isArray(published)) bad('anchors.published is not a list');
    for (const k of published) if (!isObj(k) || !isHex(k.fingerprint, HEX32) || fingerprintOf(k['public-key']) !== k.fingerprint) bad('a published key is not a key that hashes to the fingerprint beside it');
  }
  if (relay !== undefined && (!isObj(relay) || typeof relay.relayed !== 'boolean')) bad('anchors.relay is not a relay answer');
  return { host, spent, exit, entering, pinnedRoot, pins: pins ?? {}, published: published ?? [], relay };
}

// ── which check a problem of the reader's belongs to ───────────────────────────────────────────────────────────────

const SIGNING = new Set([RR.SIGNATURE, RR.ROLE, RR.PENDING]);
const VOUCH_OWN = new Set([...SIGNING, RR.FINGERPRINT, RR.FP_ATTESTS, RR.KEY_REUSE, RR.ID_REUSE]);
/**
 * Check 1 holds the shape of every item; check 2 the vouch (the exit rests on the one it names, and the vouch's own rows: its root, its two people,
 * the root's signature); check 3 the signatures of the exit and the entry.
 */
function checkOfProblem(p) {
  if (p.reason === RR.VOUCH) return 'vouch';
  if (p.kind === 'vouch' && VOUCH_OWN.has(p.reason)) return 'vouch';
  if (p.kind !== 'vouch' && SIGNING.has(p.reason)) return 'signature';
  return 'format-and-shape';
}

// ── the consent (§3.2a): the reader carries it and counts it for nothing; the host reads it ─────────────────────────

const isConsent = (item) => isObj(item) && isObj(item.statement) && item.statement.format === CONSENT_FORMAT;

/** The shape of a consent, whether the exit names it or not: every problem is a `shape` (or a reason the entity rows give). */
export function consentShape(item, where) {
  const out = [];
  const no = (detail, reason = RR.SHAPE) => out.push({ reason, detail });
  out.push(...exactProblems(item, ['signatures', 'statement'], where, [], 'a consent'));
  const s = item.statement;
  out.push(...exactProblems(s, ['account', 'date', 'format', 'kin', 'residence', 'to', 'words'], `${where}.statement`, ['host-slug', 'suitcase'], 'a consent'));
  const kin = personRows(s.kin, `${where}.statement.kin`, 'a consent');
  out.push(...kin.out);
  if (!isObj(s.to)) no(`${where}.statement.to is not an object`);
  else {
    out.push(...exactProblems(s.to, ['name', 'root-fingerprint'], `${where}.statement.to`, [], 'a consent'));
    if (typeof s.to.name !== 'string' || typeof s.to['root-fingerprint'] !== 'string') no(`${where}.statement.to holds a name and a root fingerprint, both strings`);
  }
  if (!RESIDENCES.includes(s.residence)) no(`${where}.statement.residence is ${JSON.stringify(s.residence)}, not one of ${RESIDENCES.join(' and ')}`);
  if ('suitcase' in s && !isHex(s.suitcase, HEX64)) no(`${where}.statement.suitcase is not 64 lowercase hex`);
  if (!isHex(s.account, HEX64)) no(`${where}.statement.account is not 64 lowercase hex`);
  if (typeof s.words !== 'string' || [...s.words].length < 1 || [...s.words].length > 2000) no(`${where}.statement.words is not 1 to 2000 characters`);
  if ('host-slug' in s) {
    if (typeof s['host-slug'] !== 'string' || !SLUG_RULE.test(s['host-slug'])) no(`${where}.statement.host-slug is not a slug (lower case, digits and hyphens)`);
    else if (isObj(s.kin) && s['host-slug'] === s.kin.slug) no(`${where}.statement.host-slug is the kin's own slug: it is there only when it differs`);
  }
  if (!isRealDay(s.date)) no(`${where}.statement.date is not a real YYYY-MM-DD day`);
  if (!Array.isArray(item.signatures)) no(`${where}.signatures is not an array`);
  else
    item.signatures.forEach((row, i) => {
      const at = `${where}.signatures[${i}]`;
      if (!isObj(row)) return no(`${at} is not an object`);
      out.push(...exactProblems(row, SIGNATURE_KEYS, at, [], 'a signature'));
      for (const k of SIGNATURE_KEYS) if (k in row && typeof row[k] !== 'string') no(`${at}.${k} is not a string`);
    });
  try {
    statementBytes(CONSENT_FORMAT, bodyOf(s));
  } catch (e) {
    no(`${where}.statement has no canonical form: ${e.message}`);
  }
  return out;
}

const ENTITY_FIELDS = ['fingerprint', 'fp-attests', 'id', 'public-key', 'slug'];

/**
 * What check 3a asks of the consent the exit names, once it is held exactly once and reads clean: the kin's signature (the kin alone gives this
 * yes) verifies under the kin's key IN THE EXIT, and what it binds (the destination, the residence, the suitcase, the kin) equals the exit's.
 * The kin entity is compared as a field: another entity signed by the real kin's key is a mismatch alone.
 */
export function consentJudgement(item, xs) {
  const out = [];
  const no = (reason, detail) => out.push({ reason, detail });
  const c = item.statement;
  const xk = xs.kin;
  const bytes = statementBytes(CONSENT_FORMAT, bodyOf(c));
  let kinGave = false;
  for (const row of item.signatures) {
    if (row.by !== 'kin') {
      no(RR.ROLE, `the consent is signed by ${JSON.stringify(row.by)}: only the kin gives this yes, and a gardener's hand cannot stand for it`);
      continue;
    }
    if (kinGave) {
      no(RR.ROLE, 'the kin signs the consent twice');
      continue;
    }
    kinGave = true;
    if (row.fingerprint !== xk?.fingerprint) no(RR.SIGNATURE, `the kin's signature on the consent names ${String(row.fingerprint).slice(0, 12)}, not the kin's fingerprint in the exit`);
    else if (!keyHolds(xk['public-key'], bytes, row.signature)) no(RR.SIGNATURE, "the kin's signature on the consent does not hold under the kin's key in the exit");
  }
  if (!kinGave) no(RR.PENDING, 'no signature by the kin yet on the consent: the kin has not said yes');
  const differs = [];
  if (c.to?.name !== xs.to?.name) differs.push('to.name');
  if (c.to?.['root-fingerprint'] !== xs.to?.['root-fingerprint']) differs.push('to.root-fingerprint');
  if (c.residence !== xs.residence) differs.push('residence');
  if (c.suitcase !== xs.suitcase) differs.push('suitcase');
  const ck = c.kin ?? {};
  for (const f of ENTITY_FIELDS) if (ck[f] !== xk?.[f]) differs.push(`kin.${f}`);
  if (differs.length) no(REASONS.CONSENT_MISMATCH, `the consent differs from the exit in ${differs.join(', ')}`);
  return out;
}

// ── the end note (§6) ──────────────────────────────────────────────────────────────────────────────────────────────

const isNote = (item) => isObj(item) && isObj(item.statement) && item.statement.format === STAMP_END_FORMAT;

function noteShape(note, where) {
  const out = [];
  const no = (detail) => out.push({ reason: RR.SHAPE, detail });
  out.push(...exactProblems(note, ['signatures', 'statement'], where, [], 'an end note'));
  const s = note.statement;
  out.push(...exactProblems(s, ['date', 'exit', 'format'], `${where}.statement`, ['key'], 'an end note'));
  if (!isHex(s.exit, HEX64)) no(`${where}.statement.exit is not 64 lowercase hex`);
  if ('key' in s && !isHex(s.key, HEX32)) no(`${where}.statement.key is not 32 lowercase hex`);
  if (!isRealDay(s.date)) no(`${where}.statement.date is not a real YYYY-MM-DD day`);
  if (!Array.isArray(note.signatures)) no(`${where}.signatures is not an array`);
  else
    note.signatures.forEach((row, i) => {
      const at = `${where}.signatures[${i}]`;
      if (!isObj(row)) return no(`${at} is not an object`);
      out.push(...exactProblems(row, SIGNATURE_KEYS, at, [], 'a signature'));
      for (const k of SIGNATURE_KEYS) if (k in row && typeof row[k] !== 'string') no(`${at}.${k} is not a string`);
    });
  try {
    statementBytes(STAMP_END_FORMAT, bodyOf(s));
  } catch (e) {
    no(`${where}.statement has no canonical form: ${e.message}`);
  }
  return out;
}

/**
 * The exits an end note ends, from a passport already read. Any one of the four signers (the exit's kin and gardener, and the entry's, once the passport
 * holds the entry) ends a stamp alone, but only by a role whose own signature on its own statement verified (M1): a forged entry's key, or a role whose
 * signature failed or is owed, is `end-signer` like a stranger's. A signature by anyone else is `end-signer`, a bad one `signature`, a missing one `pending`,
 * a date before the exit's is `end-date`. A note that names an exit the passport does not hold counts for nothing. `key` is information, and only its shape is read.
 */
function endedFrom(read) {
  const ended = [];
  const problems = [];
  const exits = read.exits.map((e) => ({ ...e, hash: hashOf(exitHash, e.value) }));
  for (const { index, value: note } of read.carried) {
    if (!isNote(note)) continue;
    const where = `certificates[${index}]`;
    const shape = noteShape(note, where);
    if (shape.length) {
      problems.push(...shape.map((p) => ({ ...p, item: index })));
      continue;
    }
    const targets = exits.filter((x) => x.hash === note.statement.exit);
    if (!targets.length) continue;
    const xs = targets[0].value.statement;
    const found = [];
    const no = (reason, detail) => found.push({ reason, detail, item: index });
    const entries = read.entries.filter((e) => e.value?.statement?.exit === note.statement.exit);
    const bytes = statementBytes(STAMP_END_FORMAT, bodyOf(note.statement));
    // a signer's voice is a role whose own signature on its own statement VERIFIED (Mori-shin, M1, 08.11.26): a forged entry, or a role whose signature failed or is owed,
    // names a key and gives it no voice here, so a note signed by it ends nothing
    const speakers = [
      { st: xs, roles: signedRoles(targets[0].value, targets[0].index, read) },
      ...entries.map((e) => ({ st: e.value.statement, roles: signedRoles(e.value, e.index, read) })),
    ];
    let signed = null;
    for (const row of note.signatures) {
      const candidates = speakers.filter((sp) => sp.roles.includes(row.by)).map((sp) => sp.st?.[row.by]).filter(isObj);
      const who = (row.by === 'kin' || row.by === 'gardener') && candidates.find((c) => c.fingerprint === row.fingerprint);
      if (!who) no(REASONS.END_SIGNER, `the end note is signed by ${JSON.stringify(row.by)} ${String(row.fingerprint).slice(0, 12)}, none of the four who made this stamp`);
      else if (!keyHolds(who['public-key'], bytes, row.signature)) no(RR.SIGNATURE, `the ${row.by}'s signature on the end note does not hold under that key`);
      else signed ??= row.by;
    }
    if (!note.signatures.length) no(RR.PENDING, 'no signature on the end note yet: it ends nothing');
    const early = typeof xs.date === 'string' && note.statement.date < xs.date;
    if (early) no(REASONS.END_DATE, `the end note is dated ${note.statement.date}, before the stamp it ends (${xs.date})`);
    problems.push(...found);
    if (signed && !early) for (const t of targets) if (!ended.some((e) => e.index === t.index)) ended.push({ index: t.index, exit: t.hash, note: index, by: signed });
  }
  return { ended, problems };
}

/** The exits an end note ends in a passport, and the notes' own faults (§6). */
export function endedExits(passport) {
  return endedFrom(readPassport(passport));
}

// ── the anchor (§2.2, §2.3, check 7) ───────────────────────────────────────────────────────────────────────────────

function anchorOf(form, s, inp) {
  const refusals = [];
  const no = (reason, detail) => refusals.push({ reason, detail });
  if (form === 'home') {
    if (inp.relay !== undefined) throw new RelayLegNotBuilt();
    const root = s.from?.['root-fingerprint'];
    if (inp.pinnedRoot === undefined) return { word: ANCHORS.none, detail: 'no pin names this exit\'s root, and no relay answer was asked', refusals };
    if (inp.pinnedRoot !== root) {
      no(REASONS.PIN_MISMATCH, `the pin names root ${inp.pinnedRoot.slice(0, 12)}, and the exit leaves root ${String(root).slice(0, 12)}`);
      return { word: null, detail: null, refusals };
    }
    return { word: ANCHORS.pin, detail: 'the host\'s pin names this exit\'s root', refusals };
  }
  if (form === 'origin') {
    if (inp.relay !== undefined) no(REASONS.RELAY_FOR_ORIGIN, 'a relay answer was offered for an origin-form exit: the origin garden has no root to relay, and its keys are the published keys');
    const people = [
      ['kin', s.kin],
      ['gardener', s.gardener],
    ];
    const state = people.map(([role, e]) => {
      const want = isObj(e) && typeof e.slug === 'string' && Object.hasOwn(inp.pins, e.slug) ? inp.pins[e.slug] : undefined;
      if (want !== undefined && want !== e.fingerprint) no(REASONS.PIN_MISMATCH, `the pin for ${e.slug} names ${want.slice(0, 12)}, and the exit's ${role} is ${String(e.fingerprint).slice(0, 12)}`);
      const pinned = want !== undefined && want === e.fingerprint;
      const published = isObj(e) && inp.published.some((k) => k.fingerprint === e.fingerprint);
      return { role, pinned, published };
    });
    if (refusals.length) return { word: null, detail: null, refusals };
    const route = (key) => state.map((x) => (x[key] ? 'yes' : 'no')).join('/');
    const detail = `kin and gardener: pinned ${route('pinned')}, published ${route('published')}`;
    if (state.every((x) => x.pinned)) return { word: ANCHORS.pin, detail, refusals };
    if (state.every((x) => x.published)) return { word: ANCHORS.published, detail, refusals };
    return { word: ANCHORS.none, detail: `${detail}: both keys must be anchored by one route, and a mix is not anchored`, refusals };
  }
  return { word: ANCHORS.none, detail: 'the exit is in neither form', refusals };
}

// ── the checks ─────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * An entry is COMPLETE when both hands' signatures on it verified. Only a complete entry is evidence that an exit was used (Mori-shin, M3b, 08.11.26): an unsigned or
 * half-signed entry added by anyone must not mark an exit spent.
 */
const completeEntry = (e, read) => signedRoles(e.value, e.index, read).length === 2;

/**
 * Which exit is being entered. → { chosen, entering } or { why }.
 * `entering` is the entry this call is making or finishing (M3b): the passport must hold it once, and it names the exit (which must be the one the host named, if it named
 * one). Else the host names the exit. Else it is the only exit the passport holds no COMPLETE entry for.
 */
function chooseExit(read, inp) {
  const exits = read.exits.map((e) => ({ ...e, hash: hashOf(exitHash, e.value) }));
  let want = inp.exit;
  let entering = null;
  if (inp.entering !== undefined) {
    const held = read.entries.filter((e) => hashOf(entryHash, e.value) === inp.entering);
    if (held.length !== 1) return { why: held.length ? `the passport holds the entering entry ${inp.entering.slice(0, 12)} twice: which one is meant cannot be said` : `the passport holds no entry ${inp.entering.slice(0, 12)}` };
    entering = held[0];
    const named = entering.value?.statement?.exit;
    if (!isHex(named, HEX64)) return { why: `the entering entry ${inp.entering.slice(0, 12)} names no exit` };
    if (want !== undefined && want !== named) return { why: `the entering entry ${inp.entering.slice(0, 12)} is for exit ${named.slice(0, 12)}, and the host named exit ${want.slice(0, 12)}` };
    want = named;
  }
  if (want !== undefined) {
    const same = exits.filter((x) => x.hash === want);
    if (same.length === 1) return { chosen: same[0], entering };
    return { why: same.length ? `the passport holds the named exit ${want.slice(0, 12)} twice: which one is meant cannot be said` : `the passport holds no exit ${want.slice(0, 12)}` };
  }
  const entered = new Set(read.entries.filter((e) => completeEntry(e, read)).map((e) => e.value?.statement?.exit).filter((h) => typeof h === 'string'));
  const open = exits.filter((x) => !entered.has(x.hash));
  if (open.length === 1) return { chosen: open[0], entering };
  return { why: open.length ? 'the passport holds more than one exit with no entry, and the host named none' : exits.length ? 'every exit in the passport already has its entry, and the host named none' : 'the passport holds no exit' };
}

/**
 * The roles whose signature on a statement VERIFIED: the reader lists the signatures that held (S1, Mori-shin), and this reads that list and no other thing. Absence of a problem
 * is not evidence: a signature is not judged at all under a key that is no key, and the reader raises no problem for the role then.
 */
function signedRoles(item, index, read) {
  return ['kin', 'gardener'].filter((role) => read.held.some((h) => h.item === index && h.by === role));
}

export function checkEntry(passport, input) {
  const inp = inputOf(input);
  const checks = CHECKS.map((name, i) => ({ n: NUMBERS[i], name, ran: false, refusals: [] }));
  const at = (name) => checks[CHECKS.indexOf(name)];
  const refuse = (name, reason, detail, item) => {
    const c = at(name);
    c.ran = true;
    c.refusals.push(item === undefined ? { check: name, reason, detail } : { check: name, reason, detail, item });
  };
  const ran = (name) => {
    at(name).ran = true;
  };
  const verdict = (extra = {}) => ({ exit: null, form: null, checks, refusals: checks.flatMap((c) => c.refusals), anchor: null, anchorDetail: null, labPreview: null, shown: null, ...extra });

  const read = readPassport(passport);
  ran('format-and-shape');
  if (!isObj(passport) || passport.format !== FORMATS.passport) {
    for (const p of read.problems) refuse('format-and-shape', p.reason, p.detail);
    return verdict();
  }
  ran('vouch');
  ran('signature');
  // which exit, and which entry (if any) this call is making or finishing: that entry's owed signature is the one thing about it that is no refusal (M3b)
  const picked = chooseExit(read, inp);
  const owed = picked.entering ? picked.entering.index : null;
  for (const p of read.problems) if (!(owed !== null && p.item === owed && p.reason === RR.PENDING)) refuse(checkOfProblem(p), p.reason, p.detail, p.item);

  // the items the reader carries and the host reads: consents and end notes (a fault of shape in either is a fault of check 1)
  const consents = read.carried.filter(({ value }) => isConsent(value)).map((c) => ({ ...c, hash: hashOf((v) => sha256(statementBytes(CONSENT_FORMAT, bodyOf(v.statement))), c.value), shape: consentShape(c.value, `certificates[${c.index}]`) }));
  for (const c of consents) for (const p of c.shape) refuse('format-and-shape', p.reason, p.detail, c.index);
  const ended = endedFrom(read);
  for (const p of ended.problems) refuse(p.reason === RR.SHAPE ? 'format-and-shape' : 'ended', p.reason, p.detail, p.item);

  if (!picked.chosen) {
    refuse('format-and-shape', REASONS.EXIT, picked.why);
    return verdict();
  }
  const { chosen } = picked;
  const item = chosen.value;
  const s = isObj(item.statement) ? item.statement : {};
  const hasVouch = 'vouch' in s;
  const hasRoot = isObj(s.from) && 'root-fingerprint' in s.from;
  const form = hasVouch && hasRoot ? 'home' : !hasVouch && !hasRoot ? 'origin' : null;

  // 3a. the consent
  ran('consent');
  let judged = null; // the consent's own judgement (check 3a), when the exit names one the passport holds once and it reads clean
  let reused = false; // another exit of the passport names the same consent: one yes is one crossing (Mori-shin, R1, 08.11.26)
  if (!('consent' in s)) refuse('consent', REASONS.CONSENT, 'the exit names no consent: the kin\'s yes is not in it');
  else if (isHex(s.consent, HEX64)) {
    const held = consents.filter((c) => c.hash === s.consent);
    if (held.length === 0) refuse('consent', REASONS.CONSENT, `the exit names consent ${s.consent.slice(0, 12)}, which this passport does not hold`);
    else if (held.length > 1) refuse('consent', REASONS.CONSENT, `the passport holds consent ${s.consent.slice(0, 12)} twice: it is held once or not at all`);
    else if (!held[0].shape.length) {
      judged = consentJudgement(held[0].value, s);
      for (const p of judged) refuse('consent', p.reason, p.detail);
    }
    reused = read.exits.some((e) => e.index !== chosen.index && isObj(e.value?.statement) && e.value.statement.consent === s.consent);
    if (reused) refuse('consent', REASONS.CONSENT, `another exit in this passport names consent ${s.consent.slice(0, 12)} too: the kin's yes is for one crossing, and a kin who says yes again signs a new statement`);
  }

  // 4. the destination: this host's own name and root fingerprint, exactly
  ran('destination');
  const hostRoot = inp.host['root-fingerprint'];
  if (s.to?.name !== inp.host.name || hostRoot === null || s.to?.['root-fingerprint'] !== hostRoot)
    refuse('destination', REASONS.DESTINATION, `the exit is for ${JSON.stringify(s.to?.name)} ${String(s.to?.['root-fingerprint']).slice(0, 12)}, and this host is ${JSON.stringify(inp.host.name)} ${String(hostRoot).slice(0, 12)}: an exit for another garden is no exit here`);

  // 5. single use: the registry's record, and the passport's own entries. An entry counts as a use of the exit only when it is COMPLETE (both hands' signatures verified),
  // and the entry this call is making or finishing (`entering`) is not a use of anything yet (M3b); two entries for one exit are two, complete or not
  ran('single-use');
  const entries = read.entries.map((e) => e.value?.statement?.exit).filter((h) => typeof h === 'string');
  const count = new Map();
  for (const h of entries) count.set(h, (count.get(h) ?? 0) + 1);
  if ([...count.values()].some((n) => n > 1)) refuse('single-use', REASONS.EXIT_TWICE, 'the passport holds two entries for one exit, and is refused whole');
  const used = read.entries.some((e) => e !== picked.entering && e.value?.statement?.exit === chosen.hash && completeEntry(e, read));
  if (inp.spent.includes(chosen.hash) || used) refuse('single-use', REASONS.SPENT, 'an entry was made from this exit already');

  // 6. ended
  ran('ended');
  if (ended.ended.some((e) => e.index === chosen.index)) refuse('ended', REASONS.ENDED, 'an end note, signed by one of the four who made this stamp, ends this exit');

  // 7. the anchor: a finding, and a refusal only for a pin of another root or a relay answer for a form that has none
  ran('anchor');
  const anchor = form ? anchorOf(form, s, inp) : { word: ANCHORS.none, detail: 'the exit is in neither form (a half form is refused above)', refusals: [] };
  for (const r of anchor.refusals) refuse('anchor', r.reason, r.detail);
  const vouch = form === 'home' ? read.vouches.find((v) => hashOf(vouchHash, v.value) === s.vouch) : null;
  const labPreview = form === 'home' ? vouch?.value?.body?.['lab-preview'] === true : null;

  // what a screen is told: facts, from an exit that reads clean; the same block on a refusal, so that a refused screen shows what was refused
  let shown = null;
  const clean = !read.problems.some((p) => p.item === chosen.index && checkOfProblem(p) === 'format-and-shape');
  if (clean && form) {
    const who = (e) => ({ slug: e.slug, id: e.id, fingerprint: e.fingerprint });
    const named = isHex(s.consent, HEX64) ? consents.filter((c) => c.hash === s.consent) : [];
    // the consent is shown when the exit names one the passport holds once, no other exit names, and it reads clean; `signed` says whether the kin's signature on it
    // verified (M2): a screen shows the words as the kin's only then
    const c = named.length === 1 && !named[0].shape.length && !reused ? named[0].value.statement : null;
    shown = {
      form,
      residence: s.residence,
      home: { 'root-fingerprint': s.from['root-fingerprint'] ?? null, namespace: s.from.namespace },
      kin: who(s.kin),
      gardener: who(s.gardener),
      signed: signedRoles(item, chosen.index, read),
      consent: c ? { account: c.account, date: c.date, 'host-slug': c['host-slug'] ?? null, signed: !judged.some((p) => SIGNING.has(p.reason)), words: c.words } : null,
    };
  }
  return verdict({ exit: chosen.hash, form, anchor: anchor.word, anchorDetail: anchor.detail, labPreview, shown });
}

// ── the screen's rule for a consent's words ────────────────────────────────────────────────────────────────────────

/**
 * Mori-shin, 09.11.26 (spec §3.7): a screen shows the words of a consent as the kin's only when the consent's `signed` is true AND the answer holds no refusal under check 3a, the consent.
 * A consent the kin signed that does not match the exit is `signed` and refused: "the kin said: I go to Y" printed beside an exit to Z is the lie. One master of the rule, so that
 * no screen reads the two halves of it twice. A refusal under another check does not unsay what the kin signed.
 */
export function consentWordsAreTheKins(answer) {
  if (!isObj(answer) || !Array.isArray(answer.refusals)) throw new TypeError('consentWordsAreTheKins: not an answer of checkEntry');
  const c = answer.shown?.consent;
  return isObj(c) && c.signed === true && !answer.refusals.some((x) => x?.check === 'consent');
}

// ── P2: the registry and the exit agree on the residence ───────────────────────────────────────────────────────────

/** The registry's `carried-from` ({ exit, residence }) against the exit it names, read from the passport by hash. → problems, each `residence`. */
export function residenceProblems(passport, carriedFrom) {
  if (!isObj(carriedFrom)) throw new TypeError('residenceProblems: carried-from is not an object');
  const read = readPassport(passport);
  const out = [];
  const no = (detail) => out.push({ reason: REASONS.RESIDENCE, detail });
  const hit = read.exits.filter((x) => hashOf(exitHash, x.value) === carriedFrom.exit);
  if (hit.length !== 1) no(`the registry names an exit that this passport holds ${hit.length ? 'twice' : 'not at all'}`);
  else if (!RESIDENCES.includes(carriedFrom.residence)) no(`the registry's residence is ${JSON.stringify(carriedFrom.residence)}, not one of ${RESIDENCES.join(' and ')}`);
  else if (hit[0].value.statement?.residence !== carriedFrom.residence) no(`the registry says ${carriedFrom.residence}, and the exit says ${hit[0].value.statement?.residence}`);
  return out;
}
