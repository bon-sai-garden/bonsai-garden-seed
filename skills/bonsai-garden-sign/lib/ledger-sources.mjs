// ---
// id: 01MAWFQN4VZ591843H9KSKQ54T
// title: ledger-sources — where the verifier finds the certificate, the ledger, a set, a proof and a re-attestation, and which source wins
// type: script
// tended-by: baisai
// created: 2026-12-27
// updated: 2026-12-29
// ---
/**
 * ledger-sources.mjs — loads what ledger-verdict.mjs judges. Written from skills/bonsai-garden-keys/references/key-ledger-sources.md
 * 0.6.0 and Mori-shin's rulings W1 to W20, which go before the page.
 *
 * WHERE A DOCUMENT CAME FROM GIVES IT NO TRUST. Every one passes the format's own checks (ledgerVerdict, and no second copy of a rule
 * here); the source decides only the order of asking: kept, bundled, the garden's own copy, the site.
 *
 * Until a pair exists somewhere, trustHere() is null and every check is what it was before key v2.
 *
 * What a caller gets is null, or the `trust` verify.mjs takes: { certificate, ledger, seen, pins, papers, notes }, or { stop, notes } when
 * nothing may be judged. `notes` are the lines a tool shows beside its verdict. No environment variable moves a source, a pin or the clock.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as F from './key-ledger-reader.mjs';
import { FIXTURE_GARDEN, ledgerVerdict, pinsConflict, refused, speaksFor } from './ledger-verdict.mjs';
import { resolveGardenRoot } from './garden-root.mjs';
import { WORKSHOP_VERIFY_PK } from './published-keys.mjs';

/** The garden and root this release is built for: { garden, root }. Null until the cutover, by the gardener's own step. */
export const RELEASE_PIN = null;
/**
 * Does this release ship a pair (ruling W10)? The pin alone does not say it: the pin ships weeks before the first key ledger exists. It is
 * written here and not in a file, which could be lost together with the pair. The builder is to refuse a release where this and the
 * package disagree.
 */
export const SHIPS_PAIR = false;
/** Proposed as https://bon-sai.garden/key-ledger/ and null until the site's keeper has confirmed it: then no site is asked for a ledger. */
export const LEDGER_URL = null;

const ULID = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/;
const DAY_MS = 86_400_000;
const FETCH_MS = 10_000;

const SIGN_HOME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** Inside a package the verifier sits at scripts/integrity/bonsai-garden-sign, and the package's documents beside it. */
const PACKAGED = path.basename(path.dirname(SIGN_HOME)) === 'integrity';
/** Ruling W11: in a checkout it lies beside seal-policy.json, so that core alone is enough. */
const BUNDLED = path.join(PACKAGED ? path.dirname(SIGN_HOME) : SIGN_HOME, 'key-ledger');

/** Does the path open as a file? Not a folder, not a link to nothing or to itself. */
export function isFile(p) {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

/**
 * W11 and W13: the garden's own copy, beside its garden.json: { dir, note, lies }. The garden is found as every tool here finds it. A root without
 * a garden.json has no own copy, and the note says so; nothing looks further, because core does not read its way to another repo. A link to
 * nothing or to itself is no garden.json. `lies`: a pair, or half of one, is in the folder that was not asked. It is looked for, not read.
 */
export function ownCopy() {
  let root;
  try {
    root = resolveGardenRoot();
  } catch {
    return { dir: null, note: null }; // no garden here, or a sync copy, which nothing is read from
  }
  const dir = path.join(root, 'key-ledger');
  if (isFile(path.join(root, 'garden.json'))) return { dir, note: null };
  const lies = PAIR.some((n) => isFile(path.join(dir, `${n}.json`)));
  return { dir: null, lies, note: `the garden’s own copy of the key ledger was not asked: ${root} has no garden.json` };
}

/** An error of the program, not a verdict (ruling R25). */
export class FixtureInProduction extends Error {
  code = 'FIXTURE_IN_PRODUCTION';
}
function noFixture(garden, what) {
  if (garden === FIXTURE_GARDEN)
    throw new FixtureInProduction(`${what} is of the fixture garden, which only tests may use: nothing was checked`);
}

const stopWith = (status, reason, ledger = null) => ({ status, reason, ledger });
const parsed = (bytes) => {
  try {
    return JSON.parse(Buffer.from(bytes).toString('utf8'));
  } catch {
    return null;
  }
};
/** The file's bytes; null when it is not there; { problem } when it is there and cannot be read. */
function fileBytes(file) {
  try {
    return fs.readFileSync(file);
  } catch (err) {
    return err.code === 'ENOENT' || err.code === 'ENOTDIR' ? null : { problem: `${file} cannot be read (${err.code})` };
  }
}

// ── the sources of a pair ─────────────────────────────────────────────────────────────────────────────────────────────
// { name, where, certificate, ledger, problem }: bytes, or null for a document that is not there

const PAIR = ['certificate', 'ledger'];

function fromDir(name, dir) {
  if (!dir) return null;
  const [certificate, ledger] = PAIR.map((n) => fileBytes(path.join(dir, `${n}.json`)));
  if (!certificate && !ledger) return null;
  const problem = certificate?.problem ?? ledger?.problem ?? null;
  return { name, where: dir, certificate, ledger, problem };
}

export const keptFile = (home, garden) => path.join(home, '.bonsai-garden', 'accepted', `${garden}.json`);

/** The kept file, as a source. Its two documents go back to their exact bytes: a signed document IS its canonical form. */
function fromKept(home, garden) {
  if (!ULID.test(garden ?? '')) return null;
  const where = keptFile(home, garden);
  const bytes = fileBytes(where);
  if (bytes === null) return null;
  const source = { name: 'kept', where, certificate: null, ledger: null, problem: bytes.problem ?? null };
  if (source.problem) return source;
  const doc = parsed(bytes);
  try {
    if (Object.keys(doc).sort().join() !== PAIR.join()) throw new Error('not a kept pair');
    for (const n of PAIR) source[n] = Buffer.from(F.canonical(doc[n]), 'utf8');
  } catch {
    source.problem = `${where} is damaged`;
    source.later = PAIR.some((n) => isLater(doc?.[n]?.[n]?.format));
  }
  return source;
}

/** One of our two names with a higher whole number, and nothing else. */
const isLater = (format) => {
  const n = /^bonsai-garden-(?:root-certificate|key-ledger)\/([1-9][0-9]*)$/.exec(typeof format === 'string' ? format : '')?.[1];
  return n !== undefined && n !== '1';
};
const inLaterVersion = (s) => s.later === true || PAIR.some((n) => s[n] && !s[n].problem && isLater(parsed(s[n])?.[n]?.format));

/** Its two documents came together, from one source. */
const whole = (pair) => !!pair.ledger && !pair.mixed;

// ── which pair is held ────────────────────────────────────────────────────────────────────────────────────────────────

const bodyOf = (pair, n) => pair[n] && F.readDocument(pair[n])[n];
const hashOf = { certificate: F.certificateHash, ledger: F.ledgerHash };
const hash = (pair, n) => (pair[n] ? hashOf[n](F.readDocument(pair[n])) : null);

/** A pair's own root as the pin, and a day on which both its documents were good: its pin and its dates left aside. */
function onItsOwn(pair) {
  const c = bodyOf(pair, 'certificate');
  const l = bodyOf(pair, 'ledger');
  const root = c.keys.find((e) => e.role === 'garden-root' && e.status === 'active')?.fp;
  return { pins: { release: { garden: c.garden, root }, site: null }, at: l && l.issued > c.issued ? l.issued : c.issued };
}

const described = (pair) =>
  `${pair.name} (${pair.where}): ` +
  PAIR.filter((n) => pair[n])
    .map((n) => `${n} number ${bodyOf(pair, n).seq}, ${hash(pair, n)}`)
    .join('; ');

const eitherWay = 'either this program is older than the garden’s keys and must be updated, or the file is not genuine';
const tooNew = (s) =>
  stopWith('ledger-too-new', `${s.where} holds a key ledger in a later format version than this program reads: ${eitherWay}`);

/** W9: no verifier writes over it, because it may have held a newer pair than the one found. So the note says what a person does. */
const keptDamaged = (why) =>
  stopWith(
    'ledger-damaged',
    `${why}. Nothing is kept here, so this check cannot tell an older ledger from the newest. ` +
      'Compare the number of the package’s ledger with the published one first; then move the file aside, and do not delete it: it is the evidence',
  );

/** A certificate that lies somewhere without its ledger. */
const lone = (s) => s.name !== 'kept' && !!s.certificate && !s.ledger;

/**
 * The sources in their order, and one pair held at a time. `ctx` is { garden, pins, at, mode }.
 * Returns { held, kept, certificates, notes }, or { stop, notes } (with a certificate that lies alone as `held`), or null when no source has any pair. A stop is `fatal` when no other pair could
 * undo it; one that only says that every pair found was bad gives way to a pair named by hand.
 */
export function holdPair(sources, ctx) {
  const ask = (q) => ledgerVerdict({ kind: 'ledger', pins: ctx.pins, at: ctx.at, mode: ctx.mode, ...q });
  const yes = (v) => ['ledger-accepted', 'certificate-accepted'].includes(v.verdict);
  const accepted = (q) => yes(ask(q));
  const docs = ({ certificate, ledger }) => ({ certificate, ledger });
  const passed = new Map();
  let held = null;
  let kept = null;

  const inOrder = sources.filter(Boolean);
  const pass = (s, stop) => passed.set(s, stop);
  // said in the sources' own order, whatever order they are compared in
  const bad = () => inOrder.filter((s) => passed.has(s)).map((s) => passed.get(s));
  const notes = () =>
    inOrder.filter((s) => passed.has(s)).map((s) => `the key ledger from ${s.name} (${s.where}) was not used: ${passed.get(s).ledger?.reason ?? passed.get(s).reason}`);

  // W20: whole pairs first, and only then a certificate that lies somewhere alone (R20), or it would hide that two pairs contradict each other
  const certificates = []; // those that lie alone and are good
  for (const s of [...inOrder.filter((x) => !lone(x)), ...inOrder.filter(lone)]) {
    if (inLaterVersion(s)) {
      if (s.name === 'kept') return { stop: tooNew(s), fatal: true, notes: notes() };
      pass(s, tooNew(s));
      continue;
    }
    if (s.problem) {
      pass(s, s.name === 'kept' ? keptDamaged(s.problem) : stopWith('ledger-damaged', s.problem));
      continue;
    }
    if (s.name === 'kept') {
      // compared with whatever its root or its dates are: only its shape, its garden and its own signatures are asked here
      const c = F.readDocument(s.certificate);
      if (ctx.mode !== 'test') noFixture(c?.certificate?.garden, s.where);
      const good =
        !F.certificateProblem(c) &&
        !F.ledgerProblem(F.readDocument(s.ledger)) &&
        c.certificate.garden === ctx.garden &&
        accepted({ ...docs(s), ...onItsOwn(s) });
      if (good) held = kept = s;
      else pass(s, keptDamaged(`${s.where} is damaged`));
      continue;
    }

    const alone = ask({ ...docs(s), kind: s.ledger ? 'ledger' : 'certificate' });
    if (!yes(alone)) {
      pass(s, stopWith(alone.verdict, `the key ledger from ${s.name} (${s.where})`, alone));
      continue;
    }
    if (lone(s)) certificates.push(s);
    if (!held) {
      held = s;
      continue;
    }
    const sameCertificate = hash(s, 'certificate') === hash(held, 'certificate');
    if (sameCertificate && (!s.ledger || hash(s, 'ledger') === hash(held, 'ledger'))) continue;
    const byLedger = s.ledger && held.ledger;
    if (accepted({ ...docs(s), kind: byLedger ? 'ledger' : 'certificate', seen: docs(held) })) {
      // a certificate alone is never ignored: it is judged with the ledger held, which then names another one (S145)
      held = s.ledger ? s : { ...s, ledger: held.ledger, mixed: true };
      continue;
    }
    // older is no fault. A pair put together from two sources is compared by its certificate: its ledger names another one
    const alike = whole(s) && whole(held) ? { kind: 'ledger' } : { kind: 'certificate', ledger: null };
    if (accepted({ ...docs(held), ...onItsOwn(held), ...alike, seen: docs(s) })) continue;
    const v = ask({ ...docs(s), kind: byLedger ? 'ledger' : 'certificate', seen: docs(held) });
    const why = `two key ledgers, each truly signed, contradict each other: ${described(held)} | ${described(s)}`;
    return { stop: stopWith(v.verdict, why, v), fatal: true, contradicts: true, notes: notes() };
  }
  // W16, point 6: a certificate alone gives way to the first bad pair's word; a pair named by hand is still held against it
  if (held && (held.ledger || !passed.size)) return { held, kept, certificates, notes: notes() };
  return passed.size ? { stop: bad()[0], ran: ranOut(inOrder, passed), held, certificates, notes: notes() } : null; // W1: today's path is open only when no source has any pair
}

/**
 * W31: with nothing good held, does the stop come from a pair that has only run out? Its signatures hold, so it still says whose keys it lists.
 * Then { pair, all }: that pair, and every pair here that can be read, because a key that any of them lists is not passed over. Else null.
 */
function ranOut(inOrder, passed) {
  const there = inOrder.filter((s) => passed.has(s));
  if (!there[0]?.ledger || passed.get(there[0]).status !== 'lapsed') return null;
  return { pair: there[0], all: there.filter(listing) };
}

// ── the pins ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The garden root in the gardener's own pin file: { root } (null when it names none) or { problem }. */
export function rootInPinFile(home, garden) {
  if (!ULID.test(garden ?? '')) return { root: null };
  const file = path.join(home, '.bonsai-garden', 'pins', `${garden}.json`);
  const bytes = fileBytes(file);
  if (bytes === null) return { root: null, file };
  const doc = bytes.problem ? null : parsed(bytes);
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return { problem: `${file} cannot be read as a pin file` };
  if (!Object.hasOwn(doc, 'root')) return { root: null, file };
  if (doc.garden !== garden) return { problem: `${file} names a root for another garden than its name says` };
  if (!F.isFp(doc.root)) return { problem: `${file} names a root in a wrong form` };
  return { root: doc.root, file };
}

/**
 * W19: the root in the pin file the gardener wrote for a vouch. It is named by the root the vouch names, and says it inside as well
 * (bundle-keys.mjs reads the kin's pin out of the same file).
 */
function rootInVouchPin(home, root) {
  const file = path.join(home, '.bonsai-garden', 'pins', `${root}.json`);
  const bytes = fileBytes(file);
  if (bytes === null) return { root: null };
  const doc = bytes.problem ? null : parsed(bytes);
  if (!doc || typeof doc !== 'object' || doc.root !== root) return { problem: `${file} cannot be read as the pin file for the root ${root}` };
  return { root, file };
}

// ── the kept file, written ────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Keep this pair, if it is newer than what is kept. Written whole, under a lock, and what is there is read again first. A note is
 * returned when it was not kept and somebody should know; a failure here never changes a verdict.
 */
export function keepPair(pair, ctx, home) {
  const { garden } = ctx;
  if (!ULID.test(garden ?? '') || garden === FIXTURE_GARDEN || ctx.mode === 'test') return null;
  const file = keptFile(home, garden);
  const lock = `${file}.lock`;
  const text = `{"certificate":${pair.certificate.toString('utf8')},"ledger":${pair.ledger.toString('utf8')}}`;
  let mine = false;
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    for (let i = 0; !mine; i++) {
      try {
        fs.closeSync(fs.openSync(lock, 'wx', 0o600));
        mine = true;
      } catch (err) {
        if (err.code !== 'EEXIST') throw err;
        if (i === 40) return `the key ledger was not kept: ${lock} is held; remove it if no other check is running`;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
      }
    }
    const there = fromKept(home, garden);
    if (there) {
      const now = holdPair([there, pair], ctx); // the one rule for "newer": anything but this pair held leaves the file alone
      if (now?.held !== pair || !now.kept) return null;
    }
    const tmp = `${file}.${process.pid}.tmp`;
    const fd = fs.openSync(tmp, 'w', 0o600);
    try {
      fs.writeFileSync(fd, text);
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    fs.renameSync(tmp, file);
    return null;
  } catch (err) {
    return `the key ledger was not kept (${err.code ?? err.message})`;
  } finally {
    if (mine) fs.rmSync(lock, { force: true });
  }
}

// ── the site ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/** One document from the site, or null: no answer, a wrong page and an unsigned page are all "said nothing". */
async function fetchOne(url, name, { fetchImpl, fresh = false }) {
  try {
    const r = await fetchImpl(new URL(name, url).href, {
      redirect: 'error',
      signal: AbortSignal.timeout(FETCH_MS),
      ...(fresh ? { cache: 'no-store' } : {}),
    });
    return r.status === 200 ? Buffer.from(await r.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

/** { source, pin }: the site has a pair only when it sends both documents and both have their shape (W1). */
export async function fromSite(url, { fetchImpl = fetch } = {}) {
  const both = async (fresh) => {
    const [certificate, ledger] = await Promise.all(PAIR.map((n) => fetchOne(url, `${n}.json`, { fetchImpl, fresh })));
    if (!certificate || !ledger) return null;
    const c = F.readDocument(certificate);
    const l = F.readDocument(ledger);
    if (!c || !l || F.certificateProblem(c) || F.ledgerProblem(l)) return null;
    return { source: { name: 'the site', where: url, certificate, ledger, problem: null }, fits: l.ledger.certificate === F.certificateHash(c) };
  };
  const [first, pin] = await Promise.all([both(false), fetchOne(url, 'root-pin.json', { fetchImpl })]);
  // two requests can meet the moment of a change: once more, past the cache, and what then comes is judged
  const got = first && !first.fits ? await both(true) : first;
  return { source: got?.source ?? null, pin };
}

// ── the trust a caller hands to the verifier ──────────────────────────────────────────────────────────────────────────

/** The garden a source's certificate or ledger claims: it only says which kept file and which pin file to open. */
const claimed = (s) => {
  const doc = PAIR.map((n) => s?.[n] && !s[n].problem && parsed(s[n])?.[n]?.garden).find((g) => typeof g === 'string');
  return doc ?? null;
};

/**
 * Everything found, as the trust verify.mjs takes, or null when no source has any pair. That null is today's path, and it is open only
 * to a program whose release shipped no pair (W10): one that shipped with it and finds none has lost it, and stops.
 *   bundled, own   folders that hold the layout (W11 fixes both places; `own` left out: ownCopy's)
 *   beside         the running garden's own copy, when `own` is that of another folder which says it is that garden (W26)
 *   byHand  a folder named by a flag: it takes the place of the garden's copy and the site
 *   site           what fromSite gave, or null when no site was asked
 *   selfCheck      the verifier is inside the package it checks: its own pin is then not enough
 *   of             the garden the pair must be of, when what is checked has said which (trustFor); without it the release or the pair says it
 *   vouch          the root a vouch names: its pin file names the root when the garden's own pin file does not (W19)
 * `home`, `at`, `mode`, `releasePin`, `shipsPair` and `verifiers` are for tests; with `at` or `mode` given nothing is kept.
 */
export function gatherTrust({
  bundled = BUNDLED,
  own: ownDir,
  beside = null,
  byHand = null,
  site = null,
  siteUrl = null,
  selfCheck = PACKAGED,
  of = null,
  vouch = null,
  home = os.homedir(),
  releasePin = RELEASE_PIN,
  shipsPair = SHIPS_PAIR,
  verifiers = [Buffer.from(WORKSHOP_VERIFY_PK, 'base64').toString('hex')],
  at,
  mode,
} = {}) {
  if (mode !== 'test') noFixture(releasePin?.garden, 'the pin this program was built with');
  const hand = fromDir('the pair named by hand', byHand);
  const { dir: own, note: notAsked = null, lies = false } = ownDir === undefined ? ownCopy() : { dir: ownDir };
  const unasked = notAsked && !hand ? [notAsked] : [];
  const shipped = fromDir('the package', bundled);
  const near = [shipped, ...(hand ? [] : [fromDir('the garden’s own copy', own), fromDir('the running garden’s own copy', beside), site?.source])].filter(Boolean);
  const garden = of ?? releasePin?.garden ?? [...near, hand].map(claimed).find(Boolean) ?? null;
  const sources = [fromKept(home, garden), ...near].filter(Boolean);
  if (!sources.length && !hand) {
    if (!shipsPair) return lies ? { notes: unasked } : null; // W13: a note alone hands over no pair: today's path
    const why = 'this program was released with a key ledger, and it finds none, not even its own: get it again';
    return { stop: stopWith('no-ledger', why), notes: unasked };
  }
  if (mode !== 'test') noFixture(garden, 'the key ledger found');

  const notes = shipsPair && bundled && !shipped ? [`the key ledger this program was released with is missing from ${bundled}`] : [];
  notes.push(...unasked);
  const stopped = (stop, more = [], { ran, contradicts } = {}) => ({ stop, notes: [...notes, ...more], ...(ran ? { ran } : {}), ...(contradicts ? { contradicts } : {}) });
  const byGarden = rootInPinFile(home, garden);
  const file = vouch && !byGarden.problem && !byGarden.root ? rootInVouchPin(home, vouch) : byGarden;
  if (file.problem) return stopped(stopWith('pin-file', file.problem));
  // W16: a reason of `ledger-refused`, as the format has it, and it goes before anything a pair could say
  const conflict = (why) => stopped(stopWith('ledger-refused', why, refused('root-pin-conflict')));
  if (file.root && releasePin && file.root !== releasePin.root)
    return conflict(`this program is built for the root ${releasePin.root}, and ${file.file} names ${file.root}`);
  const root = file.root ?? releasePin?.root ?? null;
  const pins = { release: root ? { garden, root } : null, site: site?.pin ?? null, verifiers };
  if (file.root) notes.push(`the garden root is pinned by ${file.file}`);

  const ctx = { garden, pins, at: at ?? `${new Date().toISOString().slice(0, 19)}Z`, mode };
  if (pinsConflict(pins, garden, ctx.at)) return conflict('the pins this program has name different garden roots');
  if (hand && inLaterVersion(hand)) return stopped(tooNew(hand)); // before anything the other pairs say
  // W20: a pair named by hand is judged against the whole pair held, and only if it stands there against each certificate that lies alone. A
  // certificate alone by hand has no ledger to be judged by: it goes with what is held, as one from any other source does
  const seenOf = (p) => (p ? { certificate: p.certificate, ledger: p.ledger } : null);
  const stands = (seen) => judged({ certificate: hand.certificate, ledger: hand.ledger, pins, seen }, ctx) === 'ledger-accepted';
  const handPair = hand && !lone(hand);
  const wholes = handPair ? holdPair(sources.filter((s) => !lone(s)), ctx) : null;
  const badItself = handPair && !stands(seenOf(wholes?.held));
  const found = badItself ? wholes : holdPair(sources, ctx);
  if (found?.stop && (found.fatal || !hand))
    return stopped(found.stop, found.fatal ? found.notes : found.notes.slice(1), found); // the first bad pair is the stop itself
  notes.push(...(found?.notes ?? []));

  const papers = { dirs: [byHand, bundled, own, beside].filter(Boolean), site: siteUrl };
  const common = { pins, papers, notes, ...(mode ? { mode } : {}), ...(at ? { at } : {}) };
  const held = found?.held ?? null;
  const newer = badItself ? null : found?.certificates?.find((c) => handPair && !stands(seenOf(c)));
  // a pair named by hand is judged as it is, against the pair held, also when it is only older; and it is never kept
  const trust = hand
    ? { ...common, certificate: hand.certificate, ledger: hand.ledger, seen: seenOf(newer ?? wholes?.held ?? held) }
    : { ...common, certificate: held.certificate, ledger: held.ledger, seen: held === found.kept ? null : seenOf(found.kept) };
  if (hand?.problem) return stopped(stopWith('ledger-damaged', hand.problem));

  if (selfCheck && !file.root && !pinnedBySite(trust.certificate, ctx))
    return stopped(stopWith('no-outside-pin', 'this package checks itself, and no pin from outside it names the garden root: its own is not enough'));
  if (hand) return trust;

  if (held.name === 'kept')
    notes.push(...(rootStands(held, ctx) ? [] : [`${held.where} is under a root this program does not pin: ${eitherWay}`]));
  else if (whole(held) && !(ownDir === undefined && !releasePin && held.where === own && isStray(foundGarden().garden, claimed(held))) && at === undefined && mode === undefined && judged(trust, ctx) === 'ledger-accepted') {
    const note = keepPair(held, ctx, home);
    if (note) notes.push(note);
  }
  if (siteUrl && !site?.source && held.ledger) {
    const { seq, issued } = F.readDocument(held.ledger).ledger;
    notes.push(`the site gave no key ledger; the one used is number ${seq}, issued ${issued}`);
  }
  return trust;
}

/** W32: why this pair cannot speak for its garden, as a stop, or null when it can: also when it has only run out. */
function falls(pair) {
  if (!pair.ledger) return stopWith('ledger-missing', 'of our own key ledger only the certificate is here, and it does not say whose keys are ours');
  const v = ledgerVerdict({ ...pair, kind: 'ledger', at: pair.at ?? `${new Date().toISOString().slice(0, 19)}Z` });
  return ['ledger-accepted', 'lapsed'].includes(v.verdict) ? null : stopWith(v.verdict, 'our own key ledger, as it is found here, does not stand', v);
}
const judged = (trust, { at, mode }) => ledgerVerdict({ ...trust, kind: 'ledger', at, mode }).verdict;
const rootStands = (pair, { pins, at, mode }) =>
  ledgerVerdict({ kind: 'certificate', certificate: pair.certificate, pins, at, mode }).reason !== 'root-not-pinned';
/** Does the site's signed pin, alone, name this certificate's root? */
const pinnedBySite = (certificate, { pins, at, mode }) =>
  !!certificate &&
  !!pins.site &&
  !['no-root-pin', 'root-not-pinned'].includes(
    ledgerVerdict({ kind: 'certificate', certificate, pins: { ...pins, release: null }, at, mode }).reason,
  );

let here = null; // { trust, until }: found once per run, and in a program that keeps running again after 24 hours at the latest
let published = null;
let lastTrust = null;
const fresh = (memo) => memo && Date.now() < memo.until;

/** The trust of this run, from this machine alone. Null, or notes alone, is today's path: no pair exists anywhere that is asked. */
export function trustHere() {
  if (!fresh(here)) here = { trust: gatherTrust(), until: Date.now() + DAY_MS };
  lastTrust = here.trust;
  return lastTrust;
}

/** The same for a check that asks the site anyway: the site is the last source, asked once. Without LEDGER_URL no site is asked. */
export async function trustPublished() {
  if (!LEDGER_URL) return trustHere();
  if (!fresh(published)) {
    const asked = fromSite(LEDGER_URL).then((site) => gatherTrust({ site, siteUrl: LEDGER_URL }));
    published = { asked, until: Date.now() + DAY_MS };
  }
  lastTrust = await published.asked;
  return lastTrust;
}

/** The garden this run finds, when its folder has a garden.json: { dir, garden }, the folder of its own copy and the id it says; or {}. */
function foundGarden() {
  const { dir } = ownCopy();
  if (!dir) return {};
  const said = fileBytes(path.join(path.dirname(dir), 'garden.json'));
  return { dir, garden: (said && !said.problem && parsed(said)?.garden) || null };
}

/** W29: a folder that says it is one garden's, with a pair of another in it. Such a pair is not kept either, or it would answer from there. */
const isStray = (says, pairOf) => isId(says) && isId(pairOf) && says !== pairOf;
/** Is this a garden's id, well formed? */
export const isId = (garden) => typeof garden === 'string' && ULID.test(garden);
const SHAPE = { certificate: F.certificateProblem, ledger: F.ledgerProblem };
/**
 * What a source lists: { certificate, ledger } as bodies, or null when one that is there cannot be read or has another shape. One that is not
 * there is null in it: that is not one that cannot be read (W22). No signature is asked.
 */
function listing(source) {
  if (!source || source.problem || inLaterVersion(source)) return null;
  const docs = PAIR.map((n) => source[n] && F.readDocument(source[n]));
  if (PAIR.some((n, i) => source[n] && (!docs[i] || SHAPE[n](docs[i])))) return null;
  return Object.fromEntries(PAIR.map((n, i) => [n, docs[i]?.[n] ?? null]));
}
const both = (pair) => !!pair && PAIR.every((n) => pair[n]);
const listsKey = (pair, fp) => !!pair && PAIR.some((n) => pair[n]?.keys.some((e) => e.fp === fp));
/** W19: is this pair of the garden whose root this is? A vouch signed before the root was replaced names the old one, which is listed as ended. */
const listsRoot = (pair, root) => !!pair && PAIR.some((n) => pair[n]?.keys.some((e) => e.role === 'garden-root' && e.fp === root));

/** Another garden's pair: under the root the gardener pinned for it, and nothing of ours beside it. */
const OF_ANOTHER = { bundled: null, releasePin: null, shipsPair: false, selfCheck: false };

/**
 * W19: a vouch names its garden by a root, and the kept files are named by garden id, so each is opened. Every pair that lists the root is
 * asked, and one no is enough: { trusts, notes }, or { stop } for a kept file that cannot say which roots it lists.
 * `skip` is the garden our own pair speaks for: its folder is in that pair already, unless the pair in it is of another garden (W27).
 */
function vouchedBy(root, { gather, found, home, skip }) {
  const accepted = path.dirname(keptFile(home, 'x'));
  let names;
  try {
    names = fs.readdirSync(accepted).sort();
  } catch (err) {
    if (err.code !== 'ENOENT') return { stop: stopWith('ledger-damaged', `${accepted} cannot be read (${err.code})`) };
    names = [];
  }
  const kept = names.filter((n) => n.endsWith('.json') && isId(n.slice(0, -5))).map((n) => n.slice(0, -5));
  const ids = new Set();
  for (const id of kept) {
    const source = fromKept(home, id);
    if (!source) continue; // taken away since the folder was read
    if (inLaterVersion(source)) return { stop: tooNew(source) };
    const pair = listing(source);
    if (!pair) return { stop: keptDamaged(source.problem ?? `${source.where} is damaged`) };
    if (listsRoot(pair, root)) ids.add(id);
  }
  const there = fromDir('the garden’s own copy', found.dir);
  const folder = found.garden === skip && [null, skip].includes(claimed(there)) ? null : there;
  const own = listing(folder);
  const theirs = own ? (own.certificate ?? own.ledger).garden : found.garden;
  // W22: one document that lists the root says it is that garden's. One that cannot be read cannot say it, and one alone cannot say that it is
  // not, because a root that has ended is listed in the ledger only: it is judged, and so refused, unless a kept pair is of the vouch's garden
  // (of that one's own folder it is asked together with it), or of this folder's
  const says = listsRoot(own, root) || ids.has(theirs);
  const passed = folder && !says && !both(own) && (ids.size > 0 || kept.includes(theirs));
  if (folder && !passed && (says || !both(own))) ids.add(theirs);
  const notes = passed
    ? [`the key ledger in ${found.dir} cannot say whether it is of the vouch’s garden and was not asked: a kept one answers for its garden or for the vouch’s`]
    : [];
  return { notes, trusts: [...ids].map((id) => gather({ ...OF_ANOTHER, own: folder && id === theirs ? found.dir : null, of: id, vouch: root })).filter(Boolean) };
}

function sameFolder(a, b) {
  try {
    return fs.realpathSync(a) === fs.realpathSync(b);
  } catch {
    return false; // one of them is not there
  }
}

/** Several pairs to be asked about one seal, as one trust: the first with the others in `also` (askLedger in verify.mjs asks them all). */
function together(trusts, named, more) {
  const stopped = trusts.find((t) => t.stop);
  if (stopped) return stopped;
  const notes = [...trusts.flatMap((t) => t.notes), ...more];
  const [first, ...also] = trusts.map((t) => ({ ...t, notes }));
  return { ...first, also, of: named };
}

/**
 * Rulings W12, W14 and W19: the trust for a seal by the key `fp` in the garden at `dir`, which says it is `named`: a pot, or the root itself. A
 * package's own list or its vouch has no folder, and `dir` is null. For our garden, or one not clearly named, the usual order with that folder as
 * the garden's own copy. Clearly another garden's: our pair when it lists the key; else the pair kept of that garden, then the folder's own (for a
 * package the found garden's, when it is that garden's), under a root the gardener pinned for that garden and no other; with neither null,
 * today's check. A vouch names a root and no id: vouchedBy.
 * W26: a folder that says it is the garden running here is a copy of it, and may lack the ledger or hold an older one. So the running garden's own
 * copy is asked beside it, for our garden and for another. W27: that folder is the named garden's when its garden.json or the pair in it says so.
 * W31 to W33: what is ours is found the same way whatever the folder says of itself. Whatever stops it stops every key, except that it has run out.
 * `ours` is what is held without the folder, and `gather` gathers; `found` is foundGarden's. All are for trustFor and the tests.
 */
export function gatherFor({ dir, named, fp }, { ours: held, gather, releasePin = RELEASE_PIN, found = foundGarden(), home = os.homedir() }) {
  const own = dir ? path.join(dir, 'key-ledger') : null;
  const hasOwn = fromDir('', own) !== null;
  const clear = isId(named);
  const vouch = !dir && F.isFp(named) ? named : null; // W28: a package has no folder, and a folder's garden.json holds an id
  const pairOf = claimed(fromDir('', found.dir));
  const isRunning = (id) => isId(id) && !!found.dir && [found.garden, pairOf].includes(id);
  const running = isRunning(named);
  // W28: where the copy's garden.json names no garden, or holds something that is no id, the pair in it says which one it is a copy of
  const copyOf = clear ? named : claimed(fromDir('', own));
  const beside = isRunning(copyOf) && !(own && sameFolder(own, found.dir)) ? found.dir : null;
  // W29: a folder whose garden.json names one garden while the pair in it is of another. While the release has no pin of ours, that pair would be
  // taken for ours under its own garden's pin, and then answer under any name (W7). With our pin it is refused.
  // A folder that stopped the check is no answer, and goes by W19 below
  const strays = !releasePin && isStray(found.garden, pairOf);
  // W19: a stop the found garden's folder caused counts here only while that folder may be ours and has something to say. The named garden's is
  // asked further down, under that garden's pin. Otherwise, with a release pin, the id in its garden.json tells; without one its listing does: a
  // pair that does not list the seal's key would not be asked if it were ours (W7). For a vouch a folder that cannot be read is left to
  // vouchedBy; for the rest it stops the check
  const there = listing(fromDir('', found.dir));
  const silentPair = () => both(there) && !listsKey(there, fp);
  const silent = () => silentPair() && !fs.existsSync(keptFile(home, there.certificate.garden));
  // W22: a garden.json that names no garden, and beside it a document of another garden than ours that lists the vouch's root
  const saysHers = !!vouch && !isId(found.garden) && listsRoot(there, vouch) && (there.certificate ?? there.ledger).garden !== releasePin?.garden;
  const notOurs = releasePin
    ? (isId(found.garden) ? found.garden !== releasePin.garden : running && named !== releasePin.garden) || saysHers
    : vouch
      ? !there || !listsKey(there, fp) || listsRoot(there, vouch)
      : running || silent();
  // W32: with our pin only we can sign what contradicts ours, so that stop is ours wherever the document lies. A certificate of ours alone there,
  // and nothing else of ours, is that folder's own stop. W35: without our pin, and with nothing shipped, it is ours like a ledger alone there
  // W38: so is anything less than a whole pair there. A whole one has no say, but if it does not stand it stops the keys it lists
  const strayed = strays && (running || (both(there) && !(listsKey(there, fp) && held && !held.stop && handed(held) && falls(held))) || !!gather({ own: null }));
  // W39: without our pin, two of ours that contradict each other stop every key that either lists, and every key where the pot names no other garden.
  // In a third garden's folder that holds for a pot of ours too, but only for the keys listed there (W38); a pot that names no garden and holds
  // anything, whole or damaged, ours or not, stops every key there too
  const apart = () => !vouch && (strays ? (!clear && hasOwn) || (named === pairOf && listsKey(there, fp)) : !clear || listsKey(there, fp) || speaksFor(gather({ own: null }) ?? {}, named, fp));
  const itsOwn = held?.stop ? notOurs && !(held.contradicts && (releasePin || apart())) : strayed || (!!releasePin && notOurs && !!held && !held.ledger);
  const ours = itsOwn ? gather({ own: null }) : held;
  // W31: one of ours that has run out still says which garden and whose keys it lists, as a valid one does. Every other stop says nothing
  const ran = ours?.stop ? ours.ran : null;
  const pair = ran ? ran.pair : ours && !ours.stop && handed(ours) ? ours : null;
  const listsIt = (name) => (ran ? ran.all : [pair]).some((p) => speaksFor(p, name, fp));
  // W32: a pair of ours that is held and does not stand (half of it, a newer certificate, no pin behind it) stops every key, once this program
  // knows which garden is ours: by its pin, or by what it was shipped with; W35: a certificate alone stops in any case. As a stop: a pair that does not list the key would be passed over
  const no = pair && !ran ? falls(pair) : null;
  // W37: a kept pair with no pin behind it does not lift the stop of the found garden's own folder: half a pair, a damaged one, or one that lists the key
  const stopsHere = !itsOwn && !notOurs && !!fromDir('', found.dir) && !silentPair();
  const fallen = no && (releasePin || (!pair.ledger && !itsOwn) || stopsHere || gather({ own: null })) ? { stop: no, notes: ours.notes } : null;
  if (vouch && fallen) return fallen;
  if (vouch && (ran || !ours?.stop)) {
    if (pair ? speaksFor(pair, vouch, null) : releasePin?.root === vouch) return ours;
    const { stop, trusts, notes } = vouchedBy(vouch, { gather, found, home, skip: pair ? claimed(pair) : releasePin?.garden });
    if (stop) return { stop, notes: [] };
    // our own keys are ours under any name (W7), and that garden's pair is asked beside ours
    if (pair && listsIt(vouch)) trusts.unshift(ours);
    if (trusts.length) return together(trusts, vouch, notes);
    const rest = ran ? { notes: ours.notes } : ours;
    return notes.length ? { ...rest, notes: [...(rest?.notes ?? []), ...notes] } : rest; // a note alone hands over no pair: today's check
  }
  const another = clear && (pair ? !speaksFor(pair, named, null) : named !== releasePin?.garden);
  if (!another) {
    // W33: what is ours in the running garden's folder is asked whatever this folder says of itself
    const running = !itsOwn && found.dir && !sameFolder(own, found.dir) ? found.dir : null;
    if (hasOwn) return gather({ own, beside: beside ?? running, ...(clear ? { of: named } : {}) }); // W29: asked as the garden it names
    return releasePin || strays ? ours : held; // W31: with our pin another garden's folder does not stop the check for us
  }
  if (fallen) return fallen;
  if (ours?.stop && !ran) return ours; // our own ledger cannot say whether the key is one of ours
  if (pair && listsIt(named)) return ours;
  return gather({ ...OF_ANOTHER, own, beside, of: named });
}

const gardens = new Map(); // what gatherTrust gave for a garden's folder and name, as `here` for the rest
export function trustFor(garden) {
  const gather = (opts) => {
    const name = `${opts.own}|${opts.beside ?? ''}|${opts.of ?? ''}|${opts.vouch ?? ''}`;
    if (!fresh(gardens.get(name))) gardens.set(name, { trust: gatherTrust(opts), until: Date.now() + DAY_MS });
    return gardens.get(name).trust;
  };
  const trust = gatherFor(garden, { ours: trustHere(), gather });
  lastTrust = trust ?? lastTrust;
  return trust;
}

const handed = (trust) => [trust.certificate, trust.ledger, trust.seen?.certificate, trust.seen?.ledger].some(Boolean);

/**
 * The key ledger, ready to be asked, or null: then every path is what it was before key v2. A caller that says nothing of
 * it gets what trustHere finds; one that hands over `null` asks for none; one that hands over a `trust` is taken at its word.
 * A `trust` with a `stop` refuses everything: no source had a pair that may be believed.
 * `trust` is { certificate, ledger, seen, frozen, proof, attest, pins: { release, site }, at, mode } as ledger-verdict.mjs takes
 * them. The answer keys this verifier was built with come from the code (`pinnedKey`), never from `trust`.
 */
export function openTrust(trust = trustHere(), pinnedKey = WORKSHOP_VERIFY_PK) {
  if (trust?.stop) return trust;
  if (!trust || !handed(trust)) return null;
  const at = trust.at ?? `${new Date().toISOString().slice(0, 19)}Z`;
  const pins = { ...trust.pins, verifiers: [pinnedKey].flat().map((k) => Buffer.from(k, 'base64').toString('hex')) };
  return { ...trust, at, pins, ...(trust.also ? { also: trust.also.map((t) => openTrust(t, pinnedKey)) } : {}) };
}

/**
 * The keys whose answers (`use`: 'answer') or receipts (`use`: 'receipt') are believed, for a question to the site that asks nothing of
 * a seal: null while there is no pair, and the caller checks with the key it was built with. Else { stop } or { believes }, which takes
 * the answer's bytes as they came (rulings R26 and R27). Under a certificate that lists answer keys the built-in one counts only as listed there.
 */
export async function siteKeys(use, { trust, pinnedKey }) {
  const held = openTrust(trust === undefined ? await trustPublished() : trust, pinnedKey);
  if (!held) return null;
  if (held.stop) return { stop: held.stop };
  return { believes: (answer) => ledgerVerdict({ ...held, kind: 'answer', use, answer }).verdict === 'answer-believed' };
}

/** What a tool says beside its verdicts, on stderr as it ends: which source was not used and why. Nothing, while no pair exists. */
export function showNotesAtExit() {
  process.on('exit', () => {
    for (const n of new Set(lastTrust?.notes ?? [])) console.error(`note     ${n}`);
  });
}

// ── a set, a proof and a re-attestation, for one seal ─────────────────────────────────────────────────────────────────
//
// They are never newer or older, so the first GOOD one wins: beside the file, the package, the garden's own copy, the site. What
// makes one good is asked of ledgerVerdict, by the reason it gives. One for something else was not found, and neither was one that
// cannot be read or whose shape is wrong (W18); one that is for the right thing and fails counts only when no source has a good one. The steps are generators: each `yield` asks the site for one address
// and gets its bytes or null, so the same steps serve a check that may ask the site (settleWith) and one that may not (settle).

const BESIDE = { frozen: 'bonsaiset', proofs: 'bonsaiproof', 're-attestations': 'bonsaireattest' };
const UNREAD = ['frozen-set-malformed', 'proof-malformed'];
const IS_ANOTHER = ['frozen-set-not-named', 'proof-other-leaf'];
const FAILS = ['frozen-set-unsigned', 'proof-size', 'proof-root'];

const WHY_NOT = { fails: 'it does not hold', another: 'it is for something else', unread: 'it cannot be read, or its form is wrong' };

function* choose(kind, name, weigh, { trust, filePath }) {
  const near = [
    path.join(path.dirname(filePath), `.${path.basename(filePath)}.${BESIDE[kind]}`),
    ...trust.papers.dirs.map((d) => path.join(d, kind, `${name}.json`)),
  ];
  let spare = null;
  for (const where of [...near, ...(trust.papers.site ? [null] : [])]) {
    const bytes = where ? fileBytes(where) : yield `${kind}/${name}.json`;
    if (bytes === null) continue;
    const { worth, paper } = bytes.problem ? { worth: 'unread' } : yield* weigh(bytes);
    if (worth === 'good') return paper;
    if (worth === 'fails') spare ??= paper;
    trust.notes.push(`${where ?? `the site’s ${kind}/${name}.json`} was not used: ${bytes.problem ?? WHY_NOT[worth]}`);
  }
  return spare;
}
const worthBy = (reason) => (UNREAD.includes(reason) ? 'unread' : IS_ANOTHER.includes(reason) ? 'another' : FAILS.includes(reason) ? 'fails' : 'good');

/** What `question` (a seal or a statement, as ledgerVerdict takes it) still needs: { frozen, proof, attest }, each null or found. */
export function* papersFor(question, ctx, { nested = false } = {}) {
  const got = { frozen: null, proof: null, attest: null };
  const ask = (more = {}) => ledgerVerdict({ ...ctx.trust, ...question, ...got, ...more });
  const fp = nested ? question.signature.fp : question.seal.fingerprint;
  let v = ask();
  if (!v) return got;

  if (v.reason === 'no-frozen-set') {
    const { ledger, seen } = ctx.trust;
    const named = F.readDocument(ledger ?? seen.ledger).ledger.keys.find((e) => e.fp === fp).frozen;
    got.frozen = yield* choose(
      'frozen',
      named,
      function* (bytes) {
        return { worth: worthBy(ask({ frozen: bytes }).reason), paper: bytes };
      },
      ctx,
    );
    v = ask();
  }
  if (v.reason === 'no-proof') {
    const leaf = nested ? `${F.sha256(question.statement)}-${fp}` : F.sealHash(question.seal);
    got.proof = yield* choose(
      'proofs',
      leaf,
      function* (bytes) {
        const paper = F.readDocument(bytes);
        return { worth: paper ? worthBy(ask({ proof: paper }).reason) : 'unread', paper };
      },
      ctx,
    );
    v = ask();
  }
  if (!nested && v.reason === 'needs-re-attestation') {
    const mine = F.leafHash(got.proof.leaf).toString('hex');
    got.attest = yield* choose(
      're-attestations',
      F.sealHash(question.seal),
      function* (bytes) {
        const doc = F.readDocument(bytes);
        if (!doc || F.reattestationProblem(doc)) return { worth: 'unread' };
        if (!doc.attestation.leaves.includes(mine)) return { worth: 'another' };
        // the key that signed it may have ended too: then the re-attestation needs a set and a proof of its own
        const statement = F.signedBytes(F.REATTESTATION_FORMAT, doc.attestation);
        const { fp: by, sig } = doc.signature;
        let own = {};
        try {
          own = yield* papersFor({ kind: 'statement', statement, signature: { fp: by, sig } }, ctx, { nested: true });
        } catch (err) {
          if (err.code !== 'BOND_NOT_BUILT') throw err; // such a key confirms nothing: the paper fails below, and the next is asked
        }
        const paper = { attestation: bytes, frozen: own.frozen ?? null, proof: own.proof ?? null };
        return { worth: ask({ attest: paper }).verdict === 'retired' ? 'good' : 'fails', paper };
      },
      ctx,
    );
  }
  return got;
}

/** Run the steps without a site: every address it would be asked for is not there. */
export function settle(steps) {
  let s = steps.next();
  while (!s.done) s = steps.next(null);
  return s.value;
}
/** Run them with one: `siteUrl` is asked by hash only, and only for what no nearer source had. */
export async function settleWith(steps, siteUrl, { fetchImpl = fetch } = {}) {
  let s = steps.next();
  while (!s.done) s = steps.next(await fetchOne(siteUrl, s.value, { fetchImpl }));
  return s.value;
}
