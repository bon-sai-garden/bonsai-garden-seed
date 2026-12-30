#!/usr/bin/env node
// ---
// id: 01MAWFZ1W0F0H4CK40XH28A92F
// title: test-ledger-sources — where the ledger is found and which source wins, each rule watched to fail
// type: test
// tended-by: baisai
// created: 2026-12-27
// updated: 2026-12-29
// ---
//
// test-ledger-sources.mjs — lib/ledger-sources.mjs against key-ledger-sources.md and Mori-shin's rulings W1 to W5, W7, W16 and R25. The shared
// vectors hand over one pair at a time and cannot catch a wrong order, so every case here is this lane's own.
//
//   node test-ledger-sources.mjs [--no-mutants | --mutants <words>]      exit 0 all hold
//
// Fixture keys only. Every home is a folder of this run, the site is a stub in this process: no network, no Keychain, no real pin.
// The kept file is written in production alone, so those cases use a garden made for the run: the fixture's keys, another id, today's dates.
//
// H which pair is held · W a named pot · V a vouch and a key list · N a copy of the running garden · P the pins · K the kept file · S the site · D a set, a proof and a re-attestation · M each guard broken

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as F from './lib/key-ledger-reader.mjs';
import { ledgerVerdict } from './lib/ledger-verdict.mjs';
import { fixtureKey } from '../bonsai-garden-keys/lib/fixture-keys.mjs';

// An argument this test does not read would start every guard: refused, before any work.
const FLAGS = { '--no-mutants': 0, '--mutants': 1 }; // how many values each takes
for (let i = 2; i < process.argv.length; i += 1 + FLAGS[process.argv[i]]) {
  const a = process.argv[i];
  if (!Object.hasOwn(FLAGS, a) || (FLAGS[a] && (process.argv[i + 1] ?? '--').startsWith('--'))) {
    console.error(`unknown argument or missing value: ${a}; known: --no-mutants | --mutants <words in a guard's name>`);
    process.exit(2);
  }
}
const WHICH = process.argv.includes('--mutants') ? process.argv[process.argv.indexOf('--mutants') + 1] : '';
const chosen = (list) => list.filter(([what]) => what.includes(WHICH));

const HERE = path.dirname(fileURLToPath(import.meta.url));
const vectors = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'bonsai-garden-keys', 'fixtures', 'key-v2-vectors.json'), 'utf8'));
const TMP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ledger-sources-')));
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));

const copy = (v) => JSON.parse(JSON.stringify(v));
const bytes = (doc) => Buffer.from(F.canonical(doc), 'utf8');
const key = (name) => fixtureKey(vectors.fixture.labels[name]?.label ?? name);
const signed = (name, format, body) => ({
  fp: key(name).fingerprint,
  sig: F.signWith(key(name).privateKey, F.signedBytes(format, body)),
});
const FIXTURE = vectors.pins.release.release.garden;
const PIN = vectors.pins.release.release;
const NEW_ROOT = vectors.pins.newRoot.release;
const VERIFIERS = vectors.pins.release.verifiers;
const JULY = '2030-07-01T00:00:00Z';
const SEPT = '2030-09-15T00:00:00Z';

let n = 0;
const folder = () => {
  const d = path.join(TMP, `d${n++}`);
  fs.mkdirSync(d);
  return d;
};
const put = (dir, name, content) => {
  const file = path.join(dir, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  return file;
};
const C = (name) => vectors.certificates[name];
const L = (name) => vectors.ledgers[name];
/** A folder that holds a pair in the layout; either may be left out, or be bytes as they are. */
const raw = (v) => (Buffer.isBuffer(v) ? v : bytes(v));
function pairIn(certificate, ledger, dir = folder()) {
  if (certificate) put(dir, 'certificate.json', raw(certificate));
  if (ledger) put(dir, 'ledger.json', raw(ledger));
  return dir;
}
function homeWith({ garden = FIXTURE, kept = null, pin = null } = {}) {
  const home = folder();
  const text = Array.isArray(kept) ? F.canonical({ certificate: kept[0], ledger: kept[1] }) : kept;
  if (text !== null) put(home, `.bonsai-garden/accepted/${garden}.json`, text);
  if (pin !== null) put(home, `.bonsai-garden/pins/${garden}.json`, typeof pin === 'string' ? pin : JSON.stringify(pin));
  return home;
}
const keptOf = (home, garden = FIXTURE) => path.join(home, '.bonsai-garden', 'accepted', `${garden}.json`);

/** What the loader gives, and what a seal by alpha's present key then reads, in one line. */
function reads(S, opts, seal = 'b') {
  const file = put(folder(), 'note.txt', vectors.files[seal]);
  const all = { home: homeWith(), releasePin: PIN, verifiers: VERIFIERS, bundled: null, own: null, selfCheck: false, mode: 'test', at: JULY, ...opts };
  let trust;
  try {
    trust = S.gatherTrust(all);
  } catch (e) {
    return { said: `threw ${e.code ?? e.message}` };
  }
  if (!trust) return { said: 'none' };
  if (!S.openTrust(trust)) return { said: 'none', trust }; // a note alone
  if (trust.stop) return { said: `stop ${trust.stop.status}${trust.stop.ledger?.reason ? `: ${trust.stop.ledger.reason}` : ''}`, trust };
  const q = { kind: 'seal', seal: vectors.seals[seal], fileHash: vectors.seals[seal]['file-hash'] };
  const t = { ...trust, at: all.at, mode: all.mode };
  try {
    const papers = S.settle(S.papersFor(q, { trust: t, filePath: opts.file ?? file }));
    const v = ledgerVerdict({ ...t, ...q, ...papers });
    return { said: v.reason ? `${v.verdict}: ${v.reason}` : v.verdict, trust, v };
  } catch (e) {
    return { said: `threw ${e.code ?? e.message}`, trust };
  }
}
const number = (trust) => F.readDocument(trust.ledger).ledger.seq;
const said = (trust) => (trust?.notes ?? []).join('\n');

const CASES = new Map();
/** One case: what is read, and a further look at it when a word is not enough. */
const reading = (id, what, opts, want, look = () => true) =>
  CASES.set(id, (S) => {
    const o = typeof opts === 'function' ? opts() : opts;
    const r = reads(S, o, o.seal);
    return r.said === want && look(r, o) ? null : `${id} ${what}: got ${r.said} (${r.trust?.stop?.reason ?? said(r.trust)}); want ${want}`;
  });

// ── H. which pair is held ─────────────────────────────────────────────────────────────────────────────────────────────

const L1 = () => pairIn(C('C1'), L('L1'));
const L4 = () => pairIn(C('C2'), L('L4'));
const DAMAGED = () => pairIn(C('C1'), Buffer.from('{'));
/** Its ledger.json is a folder: there, and no reader opens it. */
const UNREADABLE = () => {
  const dir = pairIn(C('C1'), null);
  fs.mkdirSync(path.join(dir, 'ledger.json'));
  return dir;
};
const later = (doc, name) => {
  const d = copy(doc);
  d[name].format = d[name].format.replace(/1$/, '2');
  return d;
};
const LATER = () => pairIn(later(C('C1'), 'certificate'), L('L1'));
const L1kept = () => homeWith({ kept: [C('C1'), L('L1')] });
/** L2 with another day of expiry, as truly signed: the same number, other content. */
const reDated = (name, over) => {
  const ledger = { ...copy(L(name).ledger), ...over };
  return { ledger, signatures: [{ role: 'garden-root', ...signed('root2', F.LEDGER_FORMAT, ledger) }, { role: 'person', ...signed('person', F.LEDGER_FORMAT, ledger) }] };
};

reading('H1', 'W10: a pin, no pair anywhere, and none was shipped: today’s path', {}, 'none');
reading('H60', 'W10: the release shipped a pair, and there is none anywhere', () => ({ shipsPair: true, bundled: folder() }), 'stop no-ledger');
reading('H61', 'W10: the shipped pair is missing and the kept one good: said, and it goes on', () => ({ shipsPair: true, bundled: folder(), home: L1kept() }), 'ok', ({ trust }, o) => said(trust).includes(`is missing from ${o.bundled}`));
reading('H62', 'W10: a root in the pin file, no pair, and none was shipped', () => ({ releasePin: null, home: homeWith({ pin: pinFile({ root: PIN.root }) }) }), 'none');
reading('H63', 'W10: a pair that is found counts, shipped or not', () => ({ own: L1() }), 'ok', ({ trust }) => trust.notes.length === 0);
reading('H64', 'W10: the shipped pair is there: nothing is said', () => ({ shipsPair: true, bundled: L1() }), 'ok', ({ trust }) => trust.notes.length === 0);
reading('H2', 'the package’s pair', () => ({ bundled: L1() }), 'ok');
reading('H3', 'the garden’s own copy', () => ({ own: L1() }), 'ok');
reading('H4', 'a newer one after it is held', () => ({ bundled: L1(), own: L4(), at: SEPT }), 'ok', ({ trust }) => number(trust) === 4);
reading('H5', 'an older one after it is passed over', () => ({ bundled: L4(), own: L1(), at: SEPT }), 'ok', ({ trust }) => number(trust) === 4 && trust.notes.length === 0);
reading('H6', 'the kept pair is what a newer one is compared with', () => ({ home: L1kept(), bundled: L4(), at: SEPT }), 'ok', ({ trust }) => number(trust) === 4 && F.readDocument(trust.seen.ledger).ledger.seq === 1);
reading('H7', 'a kept newer one beats the package', () => ({ home: homeWith({ kept: [C('C2'), L('L4')] }), bundled: L1(), at: SEPT }), 'ok', ({ trust }) => number(trust) === 4);
reading(
  'H8',
  'two truly signed that contradict each other: stop, both named',
  () => ({ bundled: pairIn(C('C1'), L('L2')), own: pairIn(C('C1'), reDated('L2', { expires: '2031-01-27T00:00:00Z' })), at: SEPT }),
  'stop ledger-refused: seq-fork',
  ({ trust }, o) => {
    const hashes = [o.bundled, o.own].map((d) => F.ledgerHash(F.readDocument(fs.readFileSync(path.join(d, 'ledger.json')))));
    return [o.bundled, o.own, ...hashes].every((t) => trust.stop.reason.includes(t)) && /number 2.*number 2/s.test(trust.stop.reason);
  },
);
reading('H9', 'W1: a damaged pair and no other', () => ({ bundled: DAMAGED() }), 'stop ledger-refused: not-canonical');
reading('H10', 'W1: a badly signed one', () => ({ bundled: pairIn(C('C1'), L('L1_tampered')) }), 'stop ledger-refused: bad-signature');
reading('H11', 'W1: of several, the first gives the reason and the others are said', () => ({ bundled: DAMAGED(), own: pairIn(C('C1'), L('L1_tampered')) }), 'stop ledger-refused: not-canonical', ({ trust }) => /own copy.*bad-signature/.test(said(trust)));
reading('H12', 'a damaged one is said, and the next one used', () => ({ bundled: DAMAGED(), own: L1() }), 'ok', ({ trust }) => /the package.*not used: not-canonical/.test(said(trust)));
reading('H13', 'W1: a damaged kept file alone', () => ({ home: homeWith({ kept: '{' }) }), 'stop ledger-damaged');
reading('H14', 'a damaged kept file, and a good package', () => ({ home: homeWith({ kept: '{' }), bundled: L1() }), 'ok', ({ trust }) => /kept.*damaged/.test(said(trust)));
reading('H15', 'a kept file whose signatures do not hold is damaged', () => ({ home: homeWith({ kept: [C('C1'), L('L1_tampered')] }) }), 'stop ledger-damaged');
reading('H16', 'a kept file of another garden is damaged', () => ({ home: homeWith({ kept: [C('C1_elsewhere'), L('L1_elsewhere')] }), bundled: L1() }), 'ok', ({ trust }) => trust.seen === null && /kept.*damaged/.test(said(trust)));
reading('H24', 'W16: a damaged kept file beside a damaged package: the kept one gives the word', () => ({ home: homeWith({ kept: '{' }), bundled: DAMAGED() }), 'stop ledger-damaged', ({ trust }, o) => trust.stop.reason.includes(keptOf(o.home)));
reading('H25', 'W16: a ledger that is there and cannot be opened', () => ({ bundled: UNREADABLE() }), 'stop ledger-damaged');
reading('H17', 'a ledger without its certificate is a pair that is there', () => ({ bundled: pairIn(null, L('L1')) }), 'stop ledger-refused: no-certificate');
reading('H18', 'R17: a good certificate and no ledger', () => ({ bundled: pairIn(C('C1'), null) }), 'threw LEDGER_MISSING');
reading('H19', 'S145: a newer certificate alone is not ignored', () => ({ home: L1kept(), bundled: pairIn(C('C2'), null), at: SEPT }), 'ledger-refused: certificate-mismatch');
reading('H20', 'and the whole pair after it is held', () => ({ home: L1kept(), bundled: pairIn(C('C2'), null), own: L4(), at: SEPT }), 'ok', ({ trust }) => number(trust) === 4);
reading('H21', 'and an older whole pair after it is only older', () => ({ home: L1kept(), bundled: pairIn(C('C2'), null), own: L1(), at: SEPT }), 'ledger-refused: certificate-mismatch');
reading('H26', 'and so is an older certificate alone', () => ({ home: L1kept(), bundled: pairIn(C('C2'), null), own: pairIn(C('C1'), null), at: SEPT }), 'ledger-refused: certificate-mismatch');
reading(
  'H27',
  'W20: a certificate alone does not hide two pairs that contradict each other',
  () => ({ home: homeWith({ kept: [C('C1'), L('L2')] }), bundled: pairIn(C('C2'), null), own: pairIn(C('C1'), reDated('L2', { expires: '2031-01-27T00:00:00Z' })), at: SEPT }),
  'stop ledger-refused: seq-fork',
  ({ trust }, o) => trust.stop.reason.includes(keptOf(o.home)) && trust.stop.reason.includes(o.own),
);
reading('H28', 'W20: of two bad ones the first in the page’s order still gives the word', () => ({ bundled: pairIn(Buffer.from('{'), null), own: pairIn(C('C1'), L('L1_tampered')) }), 'stop ledger-refused: not-canonical', ({ trust }) => /own copy.*bad-signature/.test(said(trust)) && !/the package/.test(said(trust)));
reading(
  'H22',
  'the kept pair has run out and an older one has not: lapsed',
  () => ({ home: homeWith({ kept: [C('C1'), reDated('L2', { expires: '2030-09-01T00:00:00Z' })] }), bundled: L1(), at: SEPT }),
  'lapsed: ledger',
);
reading('H23', 'the thief’s highest number, and the repair', () => ({ home: homeWith({ kept: [C(vectors.seen.X_highest.certificate) ?? C('C1'), L('X_highest')] }), bundled: pairIn(C('C2_newPerson'), L('R5')), at: SEPT }), 'ok');

// W11: the two fixed places
const NO_PIN = 'export const RELEASE_PIN = null;';
/** This lib/ in `home`, as a checkout or a package has it, or as a release with this pin. */
async function libIn(S, home, release = null) {
  fs.cpSync(path.dirname(fileURLToPath(S.url)), path.join(home, 'lib'), { recursive: true });
  fs.copyFileSync(path.join(HERE, 'seal-policy.json'), path.join(home, 'seal-policy.json'));
  if (release) {
    const file = path.join(home, 'lib', 'ledger-sources.mjs');
    const text = fs.readFileSync(file, 'utf8');
    if (text.split(NO_PIN).length !== 2) throw new Error('the release’s pin is written another way now');
    fs.writeFileSync(file, text.replace(NO_PIN, () => `export const RELEASE_PIN = ${JSON.stringify(release)};`));
  }
  return load(home);
}
const inPlace = (id, what, dirs, want) =>
  CASES.set(id, async (S) => {
    const root = folder();
    pairIn(C('C1'), L('L1'), path.join(root, dirs.pair));
    const got = reads(await libIn(S, path.join(root, dirs.sign)), { bundled: undefined }).said;
    return got === want ? null : `${id} ${what}: got ${got}; want ${want}`;
  });
inPlace('H70', 'W11: a checkout’s pair, beside seal-policy.json', { sign: 'skills/bonsai-garden-sign', pair: 'skills/bonsai-garden-sign/key-ledger' }, 'ok');
inPlace('H71', 'W11: a package’s, beside the sign skill', { sign: 'scripts/integrity/bonsai-garden-sign', pair: 'scripts/integrity/key-ledger' }, 'ok');
inPlace('H72', 'W11: a package does not look where a checkout does', { sign: 'scripts/integrity/bonsai-garden-sign', pair: 'scripts/integrity/bonsai-garden-sign/key-ledger' }, 'none');
/** The garden's own copy when the tools find this root: `files` are in it, and a good pair in its key-ledger/. */
const foundIn = (id, what, files, opts, want, look, { pair = 'both', marker } = {}) =>
  CASES.set(id, (S) => {
    const garden = folder();
    for (const f of files) put(garden, f, '{}');
    if (pair !== 'none') pairIn(pair === 'ledger' ? null : C('C1'), L('L1'), path.join(garden, 'key-ledger'));
    if (marker) fs.symlinkSync(marker, path.join(garden, 'garden.json'));
    const before = process.env.BONSAI_GARDEN;
    process.env.BONSAI_GARDEN = garden;
    try {
      const r = reads(S, { own: undefined, ...opts() });
      const notes = said(r.trust);
      return r.said === want && look(notes, garden) ? null : `${id} ${what}: got ${r.said} (${notes}); want ${want}`;
    } finally {
      if (before === undefined) delete process.env.BONSAI_GARDEN;
      else process.env.BONSAI_GARDEN = before;
    }
  });
const REGISTRY = 'agents/registry.json';
const silent = (notes) => notes === '';
const names = (notes, garden) => notes === `the garden’s own copy of the key ledger was not asked: ${garden} has no garden.json`;
foundIn('H73', 'W11: the garden’s own copy, beside its garden.json', [REGISTRY, 'garden.json'], () => ({}), 'ok', silent);
foundIn('H74', 'W13: a root without garden.json has none, and the note says that one lies there', [REGISTRY], () => ({}), 'none', names);
foundIn('H79', 'W13: the same, its garden.json a link to itself', [REGISTRY], () => ({}), 'none', names, { marker: 'garden.json' });
foundIn('H80', 'W13: the same, a link to nothing', [REGISTRY], () => ({}), 'none', names, { marker: 'nowhere.json' });
foundIn('H81', 'W13: the same, a ledger alone', [REGISTRY], () => ({}), 'none', names, { pair: 'ledger' });
foundIn('H82', 'W13: no pair there and none anywhere: nothing to say', [REGISTRY], () => ({}), 'none', silent, { pair: 'none' });
CASES.set('H83', (S) => {
  // that note hands over no pair: a vouch, a key list and a pot in another garden's name get what they get without it
  for (const named of [HER_ROOT, MINE, FIXTURE]) {
    const held = { notes: ['a note'] };
    const asked = [undefined, held].map((ours) => {
      const calls = [];
      const gather = (o) => (calls.push(o), null);
      const got = S.gatherFor({ dir: null, named, fp: HER_ROOT }, { ours: ours ?? null, gather, releasePin: null, found: {}, home: folder() });
      return JSON.stringify([calls, !!S.openTrust(got)]);
    });
    if (asked[0] !== asked[1]) return `H83 W13: a note alone changed what is asked for ${named}: ${asked}`;
  }
  return null;
});
foundIn('H75', 'W13: and one note says so beside another pair', [REGISTRY], () => ({ bundled: L1() }), 'ok', names);
foundIn('H76', 'W13: and beside a stop', [REGISTRY], () => ({ shipsPair: true, bundled: folder() }), 'stop no-ledger', names);
foundIn('H77', 'W13: a pair named by hand takes that place: nothing to say', [REGISTRY], () => ({ byHand: L1() }), 'ok', silent);
CASES.set('H78', async (S) => {
  // a lib/ with no garden above it, and none in the environment
  const lone = await libIn(S, folder());
  const before = process.env.BONSAI_GARDEN;
  delete process.env.BONSAI_GARDEN;
  try {
    const r = reads(lone, { own: undefined, bundled: L1() });
    return r.said === 'ok' && silent(said(r.trust)) ? null : `H78 W13: no garden at all: got ${r.said} (${said(r.trust)})`;
  } finally {
    if (before !== undefined) process.env.BONSAI_GARDEN = before;
  }
});

// by hand
reading('H30', 'a pair named by hand takes the place of the garden’s copy', () => ({ own: DAMAGED(), byHand: L1() }), 'ok', ({ trust }) => trust.notes.length === 0);
reading('H31', 'by hand and only older: refused', () => ({ home: homeWith({ kept: [C('C2'), L('L4')] }), byHand: L1(), at: SEPT }), 'ledger-refused: seq-behind');
reading('H32', 'by hand, a ledger alone', () => ({ byHand: pairIn(null, L('L1')) }), 'ledger-refused: no-certificate');
reading('H33', 'by hand, beside a damaged package', () => ({ bundled: DAMAGED(), byHand: L1() }), 'ok', ({ trust }) => /the package.*not used/.test(said(trust)));

// a later format version
reading('H40', 'W4: a kept pair in a later version stops, and both possibilities are named', () => ({ home: homeWith({ kept: [later(C('C1'), 'certificate'), L('L1')] }), bundled: L1() }), 'stop ledger-too-new', ({ trust }, o) => trust.stop.reason.includes(keptOf(o.home)) && /older than.*not genuine/.test(trust.stop.reason));
reading('H41', 'W4: so does its ledger', () => ({ home: homeWith({ kept: [C('C1'), later(L('L1'), 'ledger')] }), bundled: L1() }), 'stop ledger-too-new');
reading('H42', 'W4: a version that is no higher whole number is damage', () => ({ home: homeWith({ kept: F.canonical({ certificate: C('C1'), ledger: L('L1') }).replace('certificate/1', 'certificate/1.5') }), bundled: L1() }), 'ok', ({ trust }) => /damaged/.test(said(trust)));
reading('H43', 'W5: a package’s pair in a later version, and nothing else', () => ({ bundled: LATER() }), 'stop ledger-too-new', ({ trust }, o) => trust.stop.reason.includes(o.bundled));
reading('H44', 'W5: the same with a good one beside it', () => ({ bundled: LATER(), own: L1() }), 'ok', ({ trust }) => /the package.*later format/.test(said(trust)));

reading('H46', 'W16: a good certificate alone beside a damaged kept file: the kept file’s word', () => ({ home: homeWith({ kept: '{' }), bundled: pairIn(C('C1'), null) }), 'stop ledger-damaged', ({ trust }, o) => trust.stop.reason.includes(keptOf(o.home)));
reading('H47', 'W16: and beside another bad pair: that pair’s', () => ({ bundled: pairIn(C('C1'), null), own: pairIn(C('C1'), L('L1_tampered')) }), 'stop ledger-refused: bad-signature');
reading('H48', 'R20: a newer certificate alone, and an older whole pair in the garden’s folder', () => ({ bundled: pairIn(C('C2'), null), own: L1(), at: SEPT }), 'ledger-refused: certificate-mismatch');
reading('H49', 'a pair by hand in a later version, beside two that contradict each other', () => ({ home: homeWith({ kept: [C('C1'), L('L2')] }), bundled: pairIn(C('C1'), reDated('L2', { expires: '2031-01-27T00:00:00Z' })), byHand: LATER(), at: SEPT }), 'stop ledger-too-new', ({ trust }, o) => trust.stop.reason.includes(o.byHand));
reading('H54', 'a newer certificate alone in the package, and an older pair by hand', () => ({ bundled: pairIn(C('C2'), null), byHand: L1(), at: SEPT }), 'ledger-refused: seq-behind');
reading('H55', 'the same beside a damaged kept file', () => ({ home: homeWith({ kept: '{' }), bundled: pairIn(C('C2'), null), byHand: L1(), at: SEPT }), 'ledger-refused: seq-behind');
reading('H56', 'R18: a kept pair that has run out, and its certificate alone: no contradiction', () => ({ home: homeWith({ kept: [C('C1'), reDated('L2', { expires: '2030-09-01T00:00:00Z' })] }), bundled: pairIn(C('C1'), null), at: SEPT }), 'lapsed: ledger', ({ trust }) => trust.notes.length === 0);
/** A pair whose ledger the root did not sign. */
const UNROOTED = () => pairIn(C('C1'), { ...L('L1'), signatures: L('L1').signatures.filter((x) => x.role !== 'garden-root') });
reading('H84', 'W20: a pair by hand that is bad in itself keeps its own reason beside a newer certificate alone', () => ({ bundled: pairIn(C('C2'), null), byHand: UNROOTED(), at: SEPT }), 'ledger-refused: garden-root-signature');
reading('H85', 'W20: a kept pair, a newer certificate alone, and by hand the pair it belongs to', () => ({ home: L1kept(), bundled: pairIn(C('C2'), null), byHand: L4(), at: SEPT }), 'ok');
reading('H86', 'W20: the same, and by hand the kept pair again: the certificate alone still counts', () => ({ home: L1kept(), bundled: pairIn(C('C2'), null), byHand: L1(), at: SEPT }), 'ledger-refused: seq-behind');
reading('H87', 'a certificate alone by hand, and nothing held', () => ({ byHand: pairIn(C('C1'), null) }), 'threw LEDGER_MISSING', ({ trust }) => !!trust); // asked of the seal: gathering threw nothing
reading('H88', 'a certificate alone by hand, beside a good kept pair: that pair’s ledger', () => ({ home: L1kept(), byHand: pairIn(C('C1'), null) }), 'ok');
reading('H89', 'a certificate alone by hand, beside a newer one alone', () => ({ bundled: pairIn(C('C2'), null), byHand: pairIn(C('C1'), null), at: SEPT }), 'ledger-refused: seq-behind');
/** The pair after this one: the next certificate, and the next ledger under it. */
const pairAfter = ([c, l], day) => {
  const issued = `2030-09-${day}T00:00:00Z`;
  const certificate = { ...c.certificate, seq: c.certificate.seq + 1, previous: F.certificateHash(c), issued };
  const next = { certificate, signatures: [{ role: 'garden-root', ...signed('root2', F.CERTIFICATE_FORMAT, certificate) }] };
  const ledger = { ...l.ledger, seq: l.ledger.seq + 1, previous: F.ledgerHash(l), issued, certificate: F.certificateHash(next) };
  return [next, { ledger, signatures: both(F.LEDGER_FORMAT, ledger) }];
};
const underC3 = () => pairAfter([C('C2'), L('L4')], '05');
const underC4 = () => pairAfter(underC3(), '07');
const forked = (byHand) => ({ home: homeWith({ kept: [C('C2'), L('L4')] }), bundled: pairIn(C('C2_newPerson'), null), byHand: pairIn(...byHand), at: SEPT });
const bothNamed = ({ trust }, o) => trust.stop.reason.includes(keptOf(o.home)) && trust.stop.reason.includes(o.bundled);
reading('H90', 'W25: a certificate alone contradicts the kept pair, and a good pair by hand under the next one', () => forked(underC3()), 'stop ledger-refused: seq-fork', bothNamed);
reading('H91', 'W25: the same, two certificates on', () => forked(underC4()), 'stop ledger-refused: seq-fork', bothNamed);
reading('H92', 'W25: but a pair by hand that is bad in itself keeps its own reason', () => {
  const [c, l] = underC3();
  return forked([c, { ...l, signatures: [] }]);
}, 'ledger-refused: person-signature');
reading('H45', 'W16: a pair named by hand in a later version', () => ({ byHand: LATER() }), 'stop ledger-too-new', ({ trust }, o) => trust.stop.reason.includes(o.byHand));

// another root
const oldRoot = () => [C(vectors.seen.L3.certificate) ?? C('C1'), L('L3')];
const newRoot = () => pairIn(C('C2_newRoot'), L('L4_newRoot'));
reading('H50', 'kept under the old root, and a release with the new one', () => ({ home: homeWith({ kept: oldRoot() }), bundled: newRoot(), releasePin: NEW_ROOT, at: SEPT }), 'ok', ({ trust }) => trust.seen !== null);
reading('H51', 'the same, and no source has the new pair', () => ({ home: homeWith({ kept: oldRoot() }), releasePin: NEW_ROOT, at: SEPT }), 'ledger-refused: root-not-pinned', ({ trust }) => /not genuine/.test(said(trust)));
reading('H52', 'an older program meets a kept pair under the new root', () => ({ home: homeWith({ kept: [C('C2_newRoot'), L('L4_newRoot')] }), bundled: pairIn(oldRoot()[0], oldRoot()[1]), at: SEPT }), 'ledger-refused: root-not-pinned');
reading('H53', 'and one in another source', () => ({ bundled: pairIn(oldRoot()[0], oldRoot()[1]), own: newRoot(), at: SEPT }), 'ok', ({ trust }) => /own copy.*root-not-pinned/.test(said(trust)));

// ── P. the pins ───────────────────────────────────────────────────────────────────────────────────────────────────────

const pinFile = (over) => ({ garden: FIXTURE, pins: {}, ...over });
const site = (name, source = null) => ({ source, pin: bytes(vectors.pins[name].site) });
reading('P1', 'the pin file’s root, alone', () => ({ home: homeWith({ pin: pinFile({ root: PIN.root }) }), releasePin: null, bundled: L1() }), 'ok', ({ trust, v }) => v.pin === 'release' && /pinned by/.test(said(trust)));
reading('P2', 'and agreeing with the release', () => ({ home: homeWith({ pin: pinFile({ root: PIN.root }) }), bundled: L1() }), 'ok');
reading('P3', 'against the release', () => ({ home: homeWith({ pin: pinFile({ root: NEW_ROOT.root }) }), bundled: L1() }), 'stop ledger-refused: root-pin-conflict');
reading('P4', 'against the site', () => ({ home: homeWith({ pin: pinFile({ root: NEW_ROOT.root }) }), releasePin: null, bundled: L1(), site: site('site') }), 'stop ledger-refused: root-pin-conflict');
reading('P5', 'of another garden', () => ({ home: homeWith({ pin: pinFile({ garden: '01MAWEY49J8F86MBKZACFX1QEQ', root: PIN.root }) }), bundled: L1() }), 'stop pin-file');
reading('P6', 'without a root', () => ({ home: homeWith({ pin: pinFile({}) }), releasePin: null, bundled: L1() }), 'stop ledger-refused: no-root-pin');
reading('P7', 'a root written badly', () => ({ home: homeWith({ pin: pinFile({ root: PIN.root.toUpperCase() }) }), bundled: L1() }), 'stop pin-file');
reading('P8', 'a file that cannot be read', () => ({ home: homeWith({ pin: '{' }), bundled: L1() }), 'stop pin-file');
reading('P9', 'and while no pair exists none of it matters', () => ({ home: homeWith({ pin: '{' }) }), 'none');
reading('P10', 'a package checks itself with its own pin alone', () => ({ bundled: L1(), selfCheck: true }), 'stop no-outside-pin');
reading('P11', 'with the gardener’s pin beside it', () => ({ home: homeWith({ pin: pinFile({ root: PIN.root }) }), bundled: L1(), selfCheck: true }), 'ok');
reading('P12', 'with the site’s', () => ({ bundled: L1(), selfCheck: true, site: site('site') }), 'ok');
reading('P13', 'with a site’s pin that no answer key signed', () => ({ bundled: L1(), selfCheck: true, site: site('siteForged') }), 'stop no-outside-pin');
reading('P14', 'with one that names another root', () => ({ bundled: L1(), selfCheck: true, site: site('siteNewRoot') }), 'stop ledger-refused: root-pin-conflict');
const keptLater = (more = {}) => homeWith({ kept: [later(C('C1'), 'certificate'), L('L1')], ...more });
reading('P17', 'W16: two pins that differ go before a kept pair in a later version', () => ({ home: keptLater(), bundled: L1(), site: site('siteNewRoot') }), 'stop ledger-refused: root-pin-conflict');
reading('P18', 'W16: the pin file goes before two pins that differ', () => ({ home: homeWith({ pin: '{' }), bundled: L1(), site: site('siteNewRoot') }), 'stop pin-file');
reading('P19', 'W16: and before a kept pair in a later version', () => ({ home: keptLater({ pin: '{' }), bundled: L1() }), 'stop pin-file');
reading('P15', 'R25: a program built with the fixture’s pin', () => ({ mode: undefined }), 'threw FIXTURE_IN_PRODUCTION');
reading('P16', 'R25: a kept pair of the fixture garden', () => ({ mode: undefined, releasePin: { garden: '01MAWEY49J8F86MBKZACFX1QEQ', root: PIN.root }, home: homeWith({ garden: '01MAWEY49J8F86MBKZACFX1QEQ', kept: [C('C1'), L('L1')] }) }), 'threw FIXTURE_IN_PRODUCTION');

// ── K. the kept file ──────────────────────────────────────────────────────────────────────────────────────────────────

const MINE = '01MAWEY49J8F86MBKZACFX1QEQ';
const MOVE = Date.parse(new Date().toISOString().slice(0, 19) + 'Z') - Date.parse(JULY);
/** The same document in the garden made for this run, every date moved so that the first of July is now. */
const moved = (v, by = MOVE) =>
  typeof v === 'string' && F.isTime(v)
    ? `${new Date(Date.parse(v) + by).toISOString().slice(0, 19)}Z`
    : v === FIXTURE
      ? MINE
      : Array.isArray(v)
        ? v.map((x) => moved(x, by))
        : v && typeof v === 'object'
          ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, moved(x, by)]))
          : v;
const both = (format, body) => [{ role: 'garden-root', ...signed('root2', format, body) }, { role: 'person', ...signed('person', format, body) }];
const myCert = moved(C('C1').certificate);
const C1mine = { certificate: myCert, signatures: [{ role: 'garden-root', ...signed('root2', F.CERTIFICATE_FORMAT, myCert) }] };
const mine = (over) => {
  const ledger = { ...moved(L('L1').ledger), certificate: F.certificateHash(C1mine), ...over };
  return { ledger, signatures: both(F.LEDGER_FORMAT, ledger) };
};
const L1mine = mine({});
const L2mine = mine({ seq: 2, previous: F.ledgerHash(L1mine) });
const MYPIN = { garden: MINE, root: PIN.root };
const real = (over) => ({ bundled: null, own: null, selfCheck: false, releasePin: MYPIN, verifiers: VERIFIERS, ...over });
const keptNumber = (home) => {
  try {
    return JSON.parse(fs.readFileSync(keptOf(home, MINE), 'utf8')).ledger.ledger.seq;
  } catch (e) {
    return e.code ?? e.message;
  }
};
const keeping = (id, what, make) => CASES.set(id, async (S) => ((await make(S)) ? null : `${id}: not so: ${what}`));

keeping('K1', 'a good pair is kept, whole, and reads back', (S) => {
  const home = folder();
  const t = S.gatherTrust(real({ home, bundled: pairIn(C1mine, L1mine) }));
  const again = S.gatherTrust(real({ home }));
  return !t.stop && keptNumber(home) === 1 && again?.ledger?.equals(bytes(L1mine)) && fs.readdirSync(path.dirname(keptOf(home, MINE))).length === 1;
});
keeping('K2', 'a newer one takes its place', (S) => {
  const home = homeWith({ garden: MINE, kept: [C1mine, L1mine] });
  S.gatherTrust(real({ home, bundled: pairIn(C1mine, L2mine) }));
  return keptNumber(home) === 2;
});
keeping('K3', 'a pair named by hand is not kept', (S) => {
  const home = folder();
  const t = S.gatherTrust(real({ home, byHand: pairIn(C1mine, L1mine) }));
  return !t.stop && keptNumber(home) === 'ENOENT';
});
keeping('K4', 'nor with a clock that was handed over', (S) => {
  const home = folder();
  S.gatherTrust(real({ home, bundled: pairIn(C1mine, L1mine), at: `${new Date().toISOString().slice(0, 19)}Z` }));
  return keptNumber(home) === 'ENOENT';
});
keeping('K5', 'a garden id that is no ULID writes nothing', (S) => {
  const home = folder();
  const garden = '../x';
  const certificate = { ...myCert, garden };
  const cert = { certificate, signatures: [{ role: 'garden-root', ...signed('root2', F.CERTIFICATE_FORMAT, certificate) }] };
  const l = mine({ garden, certificate: F.certificateHash(cert) });
  const t = S.gatherTrust(real({ home, releasePin: { garden, root: PIN.root }, bundled: pairIn(cert, l) }));
  return t.stop === undefined && fs.readdirSync(home).length === 0;
});
keeping('K6', 'a kept pair in a later version is left as it is', (S) => {
  const text = F.canonical({ certificate: later(C1mine, 'certificate'), ledger: L1mine });
  const home = homeWith({ garden: MINE, kept: text });
  const ctx = { garden: MINE, pins: { release: MYPIN, site: null, verifiers: VERIFIERS }, at: L1mine.ledger.issued };
  S.gatherTrust(real({ home, bundled: pairIn(C1mine, L2mine) }));
  S.keepPair({ name: 'x', where: 'x', certificate: bytes(C1mine), ledger: bytes(L2mine) }, ctx, home);
  return fs.readFileSync(keptOf(home, MINE), 'utf8') === text;
});
const NOW = { garden: MINE, pins: { release: MYPIN, site: null, verifiers: VERIFIERS }, at: `${new Date().toISOString().slice(0, 19)}Z` };
const asSource = (ledger) => ({ name: 'x', where: 'x', certificate: bytes(C1mine), ledger: bytes(ledger) });
keeping('K7', 'an older one does not take a newer one’s place', (S) => {
  const home = homeWith({ garden: MINE, kept: [C1mine, L2mine] });
  S.keepPair(asSource(L1mine), NOW, home);
  return keptNumber(home) === 2;
});
keeping('K8', 'a lock that is held: not kept, and it is said', (S) => {
  const home = folder();
  put(home, `.bonsai-garden/accepted/${MINE}.json.lock`, '');
  const note = S.keepPair(asSource(L1mine), NOW, home);
  return /not kept.*lock/.test(note) && keptNumber(home) === 'ENOENT' && fs.existsSync(`${keptOf(home, MINE)}.lock`);
});
keeping('K9', 'runs at once: the newer pair stays', async (S) => {
  const home = folder();
  const run = (ledger) => {
    const code = `const S = await import(${JSON.stringify(S.url)}); S.gatherTrust(${JSON.stringify(real({ home, bundled: pairIn(C1mine, ledger) }))});`;
    return new Promise((done) => spawn(process.execPath, ['--input-type=module', '-e', code], { stdio: 'ignore' }).on('close', done));
  };
  const codes = await Promise.all([L2mine, L1mine, L2mine, L1mine].map(run));
  return codes.every((c) => c === 0) && keptNumber(home) === 2;
});
keeping('K10', 'W9: a damaged kept file is not written over, and each run says what to do', (S) => {
  const home = homeWith({ garden: MINE, kept: '{' });
  const file = keptOf(home, MINE);
  const run = () => {
    const t = S.gatherTrust(real({ home, bundled: pairIn(C1mine, L1mine) }));
    const note = said(t);
    return !t.stop && note.includes(file) && /cannot tell an older ledger from the newest.*Compare the number.*move the file aside, and do not delete/.test(note);
  };
  return run() && run() && fs.readFileSync(file, 'utf8') === '{';
});
keeping('K11', 'W9: once it is moved aside, the next run keeps the good pair', (S) => {
  const home = homeWith({ garden: MINE, kept: '{' });
  fs.renameSync(keptOf(home, MINE), path.join(home, 'aside.json'));
  S.gatherTrust(real({ home, bundled: pairIn(C1mine, L1mine) }));
  return keptNumber(home) === 1;
});

// ── W. which ledger answers for a named pot (W12) ─────────────────────────────────────────────────────────────────────

const THEIR_PIN = { garden: MINE, root: PIN.root };
const NOT_OURS = 'f'.repeat(32);
const ENDED = L('L1').ledger.keys.find((e) => e.status !== 'active')?.fp ?? L('L1').ledger.keys[0].fp;
/** Which pair answers for a pot: its garden, a stop's reason, or none. `ours` are the options our own pair is gathered with. */
function forPot(S, { named, pair = null, folderless = false, fp = NOT_OURS, home = homeWith(), ours = {}, releasePin = PIN }) {
  const base = { home, releasePin, verifiers: VERIFIERS, bundled: null, own: null, selfCheck: false, mode: 'test', at: JULY, ...ours };
  const dir = folder();
  if (pair) pairIn(pair[0], pair[1], path.join(dir, 'key-ledger'));
  const gather = (opts) => S.gatherTrust({ ...base, ...opts });
  const t = S.gatherFor({ dir: folderless ? null : dir, named, fp }, { ours: gather({}), gather, releasePin, found: {}, home });
  if (!t) return 'none';
  if (t.stop) return `stop ${t.stop.ledger?.reason ?? t.stop.reason}`;
  const v = ledgerVerdict({ ...t, kind: 'ledger', at: JULY, mode: 'test' });
  if (v.verdict !== 'ledger-accepted') return `refused ${v.reason}`;
  return F.readDocument(t.ledger).ledger.garden === FIXTURE ? 'ours' : 'theirs';
}
const answers = (id, what, opts, want) =>
  CASES.set(id, (S) => {
    const got = forPot(S, opts());
    return got === want ? null : `${id} ${what}: got ${got}; want ${want}`;
  });
/** The pair of the garden made for this run, with the fixture's own dates: here every question is asked in July 2030. */
const mineOwn = (() => {
  const certificate = moved(C('C1').certificate, 0);
  const c = { certificate, signatures: [{ role: 'garden-root', ...signed('root2', F.CERTIFICATE_FORMAT, certificate) }] };
  const ledger = { ...moved(L('L1').ledger, 0), certificate: F.certificateHash(c) };
  return [c, { ledger, signatures: both(F.LEDGER_FORMAT, ledger) }];
})();
const theirHome = (root) => homeWith({ garden: MINE, pin: { ...THEIR_PIN, root } });
const bothPinned = () => {
  const home = theirHome(PIN.root);
  put(home, `.bonsai-garden/pins/${FIXTURE}.json`, JSON.stringify(pinFile({ root: PIN.root })));
  return home;
};
answers('W1', 'our pot, its folder taken away, a pair kept', () => ({ named: FIXTURE, home: L1kept() }), 'ours');
answers('W2', 'our pot’s folder is the garden’s own copy', () => ({ named: FIXTURE, pair: [C('C1'), L('L1')] }), 'ours');
answers('W3', 'a pot that names no garden', () => ({ named: null, home: L1kept() }), 'ours');
answers('W4', 'another garden’s pot without a ledger, beside our kept pair', () => ({ named: MINE, home: L1kept() }), 'none');
answers('W5', 'the same, with a seal by one of our keys', () => ({ named: MINE, home: L1kept(), fp: ENDED }), 'ours');
answers('W6', 'that pot with its own pair, and one of our keys', () => ({ named: MINE, pair: mineOwn, home: L1kept(), fp: ENDED }), 'ours');
answers('W7', 'another garden’s own pair, its root pinned by nobody', () => ({ named: MINE, pair: mineOwn, ours: { bundled: L1() } }), 'stop no-root-pin');
answers('W8', 'and pinned by the gardener for that garden', () => ({ named: MINE, pair: mineOwn, home: theirHome(PIN.root), ours: { bundled: L1() } }), 'theirs');
answers('W9', 'and pinned to another root', () => ({ named: MINE, pair: mineOwn, home: theirHome(NEW_ROOT.root), ours: { bundled: L1() } }), 'stop root-not-pinned');
answers('W10', 'a pot that shows the ledger of a garden it does not name', () => ({ named: MINE, pair: [C('C1'), L('L1')], home: bothPinned(), ours: { bundled: L1() } }), 'stop no-root-pin');
answers('W11', 'half a ledger is one of its own, and not today’s path', () => ({ named: MINE, pair: [null, mineOwn[1]], home: theirHome(PIN.root), ours: { bundled: L1() } }), 'stop no-certificate');
answers('W12', 'our own ledger cannot be used: another garden’s pot is not judged either', () => ({ named: MINE, pair: mineOwn, home: theirHome(PIN.root), ours: { bundled: DAMAGED() } }), 'stop not-canonical');
answers('W13', 'no pair anywhere: today’s check', () => ({ named: MINE }), 'none');
const theirsKept = (pin) => homeWith({ garden: MINE, kept: mineOwn, pin });
answers('W14', 'another garden’s pot, its folder taken away, a pair of it kept', () => ({ named: MINE, home: theirsKept(THEIR_PIN), ours: { bundled: L1() } }), 'theirs');
answers('W15', 'the same, and its root is pinned no more', () => ({ named: MINE, home: theirsKept(null), ours: { bundled: L1() } }), 'refused no-root-pin');
answers('W16', 'a package’s own list that names that garden', () => ({ named: MINE, folderless: true, home: theirsKept(THEIR_PIN), ours: { bundled: L1() } }), 'theirs');
answers('W17', 'and with none kept', () => ({ named: MINE, folderless: true, ours: { bundled: L1() } }), 'none');

/** Our own garden, nothing kept: which ledger number answers for a copy with an older pair, beside the running garden's newer one. */
const olderCopy = (id, named) => CASES.set(id, (S) => {
  const gather = (o) => S.gatherTrust({ home: homeWith(), releasePin: PIN, verifiers: VERIFIERS, bundled: null, own: null, selfCheck: false, mode: 'test', at: SEPT, ...o });
  const dir = folder();
  pairIn(C('C1'), L('L1'), path.join(dir, 'key-ledger'));
  const found = { dir: L4(), garden: FIXTURE };
  const t = S.gatherFor({ dir, named, fp: NOT_OURS }, { ours: gather({ own: found.dir }), gather, releasePin: PIN, found, home: homeWith() });
  return !t.stop && number(t) === 4 ? null : `${id} our garden’s copy with an older pair: got ${t.stop?.reason ?? number(t)}; want number 4`;
});
olderCopy('W18', FIXTURE); // W26
olderCopy('W19', null); // W28: its garden.json names none, and the pair beside it says which garden it is

// ── V. a vouch, and a package's own list, beside a pair of its garden (W19) ───────────────────────────────────────────

const THIRD = '01MAWFQN4VZ591843H9KSKQ54T';
const SEAL_ID = '01MAWQHE1V3EF1HN2PK06NJVM7';
const entry = (name, holder, role, more = {}) => ({
  fp: key(name).fingerprint, pk: key(name).publicKeyHex, holder, role, status: 'active', from: '2030-01-01T00:00:00Z', until: null, since: null, successor: null, ...more,
});
const kinEntry = (name, more = {}) => entry(name, 'omega', 'kin', { epoch: 2, frozen: null, bond: false, ...more });
const byFp = (a, b) => (a.fp < b.fp ? -1 : 1);
const HER_ROOT = key('hers-root').fingerprint;
const HER_OLD_ROOT = key('hers-old-root').fingerprint;
const STATUS = {
  active: {},
  revoked: { status: 'revoked', until: '2030-05-01T00:00:00Z', since: '2030-04-01T00:00:00Z' },
  retired: { status: 'retired', until: '2030-05-01T00:00:00Z' },
};
/** Another garden's pair, its root and its person its own: `kin` maps a key's name to its status, all of one `holder`. */
function pairOfHers({ garden = MINE, root = 'hers-root', kin = {}, holder = 'omega', after = null, over = {}, now = false, ends = '2034-01-01T00:00:00Z' } = {}) {
  const dated = (v) => (now ? moved(v) : v);
  // the root before this one: only a ledger lists a key that has ended
  const ended = { status: 'retired', until: '2030-02-01T00:00:00Z', successor: HER_ROOT, epoch: 2, frozen: null, bond: false };
  const before = root === 'hers-root' ? [entry('hers-old-root', 'garden', 'garden-root', ended)] : [];
  const dates = { issued: '2030-06-10T00:00:00Z', previous: null, seq: 1, garden };
  const certificate = after ? after[0].certificate : dated({ format: F.CERTIFICATE_FORMAT, ...dates, expires: ends, keys: [entry(root, 'garden', 'garden-root'), entry('hers-person', 'gardener', 'person')].sort(byFp) });
  const c = { certificate, signatures: [{ role: 'garden-root', ...signed(root, F.CERTIFICATE_FORMAT, certificate) }] };
  const keys = [...before, ...Object.entries({ 'hers-first': 'active', ...kin }).map(([n, s]) => kinEntry(n, { holder, ...STATUS[s] }))].sort(byFp);
  const next = after ? { seq: after[1].ledger.seq + 1, previous: F.ledgerHash(after[1]), issued: '2030-06-20T00:00:00Z' } : {};
  const ledger = { ...dated({ format: F.LEDGER_FORMAT, ...dates, epoch: 2, expires: '2030-10-01T00:00:00Z', keys, ...next, ...over }), certificate: F.certificateHash(c) };
  const l = { ledger, signatures: [{ role: 'garden-root', ...signed(root, F.LEDGER_FORMAT, ledger) }, { role: 'person', ...signed('hers-person', F.LEDGER_FORMAT, ledger) }] };
  const problem = F.certificateProblem(c) ?? F.ledgerProblem(l) ?? F.pairProblem(certificate, ledger);
  if (problem) throw new Error(`the test's own pair is malformed: ${problem}`);
  return [c, l];
}
const hers = (status) => pairOfHers({ kin: status ? { 'hers-kin': status } : {} });
/** A home: `kept` and `pins` by the name of the file, and `their` puts in the right pin for her garden. */
function homeOf({ kept = {}, pins = {}, their = true } = {}) {
  const home = folder();
  for (const [garden, p] of Object.entries(kept))
    put(home, `.bonsai-garden/accepted/${garden}.json`, typeof p === 'string' ? p : F.canonical({ certificate: p[0], ledger: p[1] }));
  const all = { ...(their ? { [MINE]: { garden: MINE, pins: {}, root: HER_ROOT } } : {}), ...pins };
  for (const [name, p] of Object.entries(all)) put(home, `.bonsai-garden/pins/${name}.json`, typeof p === 'string' ? p : JSON.stringify(p));
  return home;
}
/** The garden this run finds: `pair` in its folder, and its garden.json says `garden`. */
const find = (garden, pair) => ({ garden, dir: pairIn(pair[0], pair[1]) });
/** What is held of ours beside it. An answer must not hang on that. */
const BESIDE_IT = {
  'nothing of ours': { releasePin: null },
  'our pin alone': { releasePin: PIN },
  'our pair': { releasePin: PIN, bundled: true },
};
/** A package sealed by `by`, whose own list or vouch says `named`, through the verifier: its status, and what it says. */
/** A file sealed by the key `by`. */
function sealedFile(by, signer) {
  const text = 'the bytes\n';
  const file = put(folder(), 'note.txt', text);
  const seal = {
    format: 'bonsaisig/2', id: SEAL_ID, signer, role: 'owner', fingerprint: key(by).fingerprint, timestamp: '2030-06-20T00:00:00Z',
    algorithm: 'ed25519+blake2b512', target: 'note.txt', 'file-hash': F.fileHash(Buffer.from(text)),
  };
  seal.signature = F.signWith(key(by).privateKey, F.sealPayload(seal));
  put(path.dirname(file), '.note.txt.bonsaisig', JSON.stringify(seal));
  return file;
}
const listedKey = (by) => ({ publicKeyHex: key(by).publicKeyHex, fingerprint: key(by).fingerprint, keyPath: 'list' });
async function packaged(S, { named = HER_ROOT, by = 'hers-kin', signer = 'omega', home, found = {}, at = JULY, copy = null }, { releasePin, bundled }) {
  const V = await import(new URL('verify.mjs', S.url).href);
  const file = sealedFile(by, signer);
  const { fingerprint: fp } = key(by);
  const base = { home, releasePin, verifiers: VERIFIERS, bundled: bundled ? L1() : null, own: null, selfCheck: false, mode: 'test', at };
  const gather = (opts) => S.gatherTrust({ ...base, ...opts });
  const trust = S.gatherFor({ dir: copy, named, fp }, { ours: gather({ own: found.dir ?? null }), gather, releasePin, found, home });
  const v = V.verifySidecarFile(file, { bundle: { key: listedKey(by), signer, garden: named }, trust });
  return { said: v.ledger?.reason ? `${v.status}: ${v.ledger.reason}` : v.status, v, notes: said(trust) };
}
const vouched = (id, what, opts, want, { only = Object.keys(BESIDE_IT), says = () => true } = {}) =>
  CASES.set(id, async (S) => {
    const o = opts();
    const wrong = [];
    for (const beside of only) {
      const { said: got, v, notes } = await packaged(S, o, BESIDE_IT[beside]);
      if (got !== want || !says(v, o, notes)) wrong.push(`beside ${beside} got ${got} (${v.reason})`);
    }
    return wrong.length ? `${id} ${what}: ${wrong.join('; ')}; want ${want}` : null;
  });
/** While the program does not know its own garden, a folder it finds may be ours. */
const UNKNOWN = ['nothing of ours'];
const thirds = (status) => pairOfHers({ garden: THIRD, root: 'third-root', kin: status ? { 'hers-kin': status } : {} });
const BROKEN = () => [Buffer.from('{'), L('L1')];
const LIST = { named: MINE };
vouched('V1', 'a vouch, a kept pair of its garden, the key active', () => ({ home: homeOf({ kept: { [MINE]: hers('active') } }) }), 'ok');
vouched('V2', 'the key revoked there', () => ({ home: homeOf({ kept: { [MINE]: hers('revoked') } }) }), 'revoked: no-set-named');
vouched('V3', 'the key retired there', () => ({ home: homeOf({ kept: { [MINE]: hers('retired') } }) }), 'retired-unproven: no-set-named');
vouched('V4', 'the key not listed there', () => ({ home: homeOf({ kept: { [MINE]: hers(null) } }) }), 'unknown-signer');
vouched('V5', 'the kept pair has run out', () => ({ at: '2030-11-01T00:00:00Z', home: homeOf({ kept: { [MINE]: hers('active') } }) }), 'lapsed: ledger', { only: ['nothing of ours', 'our pin alone'] });
vouched('V6', 'the vouch names the root before this one: active', () => ({ named: HER_OLD_ROOT, home: homeOf({ kept: { [MINE]: hers('active') } }) }), 'ok');
vouched('V7', 'the same, revoked', () => ({ named: HER_OLD_ROOT, home: homeOf({ kept: { [MINE]: hers('revoked') } }) }), 'revoked: no-set-named');
vouched('V8', 'the same with only the vouch’s own pin file', () => ({ named: HER_OLD_ROOT, home: homeOf({ their: false, pins: { [HER_OLD_ROOT]: { root: HER_OLD_ROOT, pins: {} } }, kept: { [MINE]: hers('active') } }) }), 'ledger-refused: root-not-pinned');
vouched('V9', 'the vouch’s own pin file names the root in office', () => ({ home: homeOf({ their: false, pins: { [HER_ROOT]: { root: HER_ROOT, pins: {} } }, kept: { [MINE]: hers('active') } }) }), 'ok');
vouched('V10', 'both files, two roots: the garden’s own goes first', () => ({ named: HER_OLD_ROOT, home: homeOf({ pins: { [HER_OLD_ROOT]: { root: HER_OLD_ROOT, pins: {} } }, kept: { [MINE]: hers('active') } }) }), 'ok');
vouched('V11', 'no pin for it anywhere', () => ({ home: homeOf({ their: false, kept: { [MINE]: hers('active') } }) }), 'ledger-refused: no-root-pin');
vouched('V12', 'a pin file named for one root that says another', () => ({ home: homeOf({ their: false, pins: { [HER_ROOT]: { root: HER_OLD_ROOT, pins: {} } }, kept: { [MINE]: hers('active') } }) }), 'pin-file');
vouched('V13', 'a damaged kept file of some garden', () => ({ home: homeOf({ kept: { [THIRD]: '{' } }) }), 'ledger-damaged', { says: (v, o) => v.reason.includes(keptOf(o.home, THIRD)) });
vouched('V14', 'one in a later version', () => ({ home: homeOf({ kept: { [THIRD]: [later(C('C1'), 'certificate'), L('L1')] } }) }), 'ledger-too-new', { says: (v, o) => v.reason.includes(keptOf(o.home, THIRD)) });
vouched('V15', 'only a kept pair of a third garden: today’s check', () => ({ home: homeOf({ kept: { [THIRD]: pairOfHers({ garden: THIRD, root: 'third-root', kin: { 'hers-kin': 'revoked' } }) } }) }), 'ok');
vouched('V16', 'two kept pairs list the root: one no is enough', () => ({ home: homeOf({ pins: { [THIRD]: { garden: THIRD, pins: {}, root: HER_ROOT } }, kept: { [MINE]: hers('active'), [THIRD]: pairOfHers({ garden: THIRD, kin: { 'hers-kin': 'revoked' } }) } }) }), 'revoked: no-set-named');
vouched('V17', 'and with two yeses', () => ({ home: homeOf({ pins: { [THIRD]: { garden: THIRD, pins: {}, root: HER_ROOT } }, kept: { [MINE]: hers('active'), [THIRD]: pairOfHers({ garden: THIRD, kin: { 'hers-kin': 'active' } }) } }) }), 'ok');
vouched('V18', 'a revoked key of ours, and that garden calls it active', () => ({ by: OURS_REVOKED.name, signer: OURS_REVOKED.holder, home: homeOf({ kept: { [MINE]: pairOfHers({ holder: OURS_REVOKED.holder, kin: { [OURS_REVOKED.name]: 'active' } }) } }) }), 'revoked: no-frozen-set', { only: ['our pair'] });
vouched('V38', 'an active key of ours, and that garden calls it revoked', () => ({ by: OURS_ACTIVE.name, signer: OURS_ACTIVE.holder, home: homeOf({ kept: { [MINE]: pairOfHers({ holder: OURS_ACTIVE.holder, kin: { [OURS_ACTIVE.name]: 'revoked' } }) } }) }), 'revoked: no-set-named', { only: ['our pair'] });
vouched('V20', 'the found garden’s folder is that garden’s: no pin', () => ({ found: find(MINE, hers('active')), home: homeOf({ their: false }) }), 'ledger-refused: no-root-pin');
vouched('V21', 'and pinned: its word', () => ({ found: find(MINE, hers('revoked')), home: homeOf() }), 'revoked: no-set-named');
vouched('V22', 'and pinned, the key active', () => ({ found: find(MINE, hers('active')), home: homeOf() }), 'ok');
vouched('V23', 'a third garden’s folder has nothing to do with it', () => ({ found: find(THIRD, thirds()), home: homeOf() }), 'ok');
vouched('V24', 'a folder that cannot say which roots it lists', () => ({ found: find(THIRD, BROKEN()), home: homeOf() }), 'ledger-refused: not-canonical', { says: (v, o) => v.reason.includes(o.found.dir) });
vouched('V27', 'a third garden’s folder that may be ours and lists the seal’s key', () => ({ found: find(THIRD, thirds('active')), home: homeOf() }), 'ledger-refused: no-root-pin', { only: UNKNOWN });
vouched('V28', 'a folder in a later version', () => ({ found: find(THIRD, [later(C('C1'), 'certificate'), L('L1')]), home: homeOf() }), 'ledger-too-new', { says: (v, o) => v.reason.includes(o.found.dir) });
vouched('V29', 'a folder that cannot be read, and a kept pair that lists the root: a note', () => ({ found: find(THIRD, BROKEN()), home: homeOf({ kept: { [MINE]: hers('active') } }) }), 'ok', { says: (_v, o, notes) => notes.includes(o.found.dir) });
vouched('V25', 'our own folder, damaged, beside our good pair', () => ({ found: find(FIXTURE, [C('C1'), Buffer.from('{')]), home: homeOf() }), 'ok', { only: ['our pair'] });
vouched('V26', 'a damaged folder of a garden whose kept pair lists another root', () => ({ found: find(THIRD, [C('C1'), Buffer.from('{')]), home: homeOf({ kept: { [THIRD]: thirds() } }) }), 'ok', { says: (_v, o, notes) => notes.includes(o.found.dir) });
vouched('V30', 'a key list, and the found folder of its garden: no pin', () => ({ ...LIST, found: find(MINE, hers('active')), home: homeOf({ their: false }) }), 'ledger-refused: no-root-pin');
vouched('V31', 'and pinned: its word', () => ({ ...LIST, found: find(MINE, hers('revoked')), home: homeOf() }), 'revoked: no-set-named');
vouched('V32', 'and pinned, the key active', () => ({ ...LIST, found: find(MINE, hers('active')), home: homeOf() }), 'ok');
vouched('V33', 'a key list beside a third garden’s folder: today’s check', () => ({ ...LIST, found: find(THIRD, thirds()), home: homeOf() }), 'ok');
vouched('V34', 'a key list, and that folder may be ours and lists the seal’s key', () => ({ ...LIST, found: find(THIRD, thirds('active')), home: homeOf() }), 'ledger-refused: no-root-pin', { only: UNKNOWN });
vouched('V35', 'a key list, and that folder cannot be read', () => ({ ...LIST, found: find(THIRD, BROKEN()), home: homeOf() }), 'ledger-refused: not-canonical', { only: UNKNOWN });
vouched('V36', 'a key list, and that folder is in a later version', () => ({ ...LIST, found: find(THIRD, [later(C('C1'), 'certificate'), L('L1')]), home: homeOf() }), 'ledger-too-new', { only: UNKNOWN });
vouched('V37', 'a key list, that folder says nothing, and the kept file of its garden is damaged', () => ({ ...LIST, found: find(THIRD, thirds()), home: homeOf({ kept: { [THIRD]: '{' } }) }), 'ledger-damaged', { only: UNKNOWN });
/** Her certificate after this one. It lists her root in office, and never the one before. */
const certificateAfter = ([c]) => {
  const certificate = { ...c.certificate, seq: 2, previous: F.certificateHash(c), issued: '2030-06-25T00:00:00Z' };
  return { certificate, signatures: [{ role: 'garden-root', ...signed('hers-root', F.CERTIFICATE_FORMAT, certificate) }] };
};
const keptHers = () => homeOf({ kept: { [MINE]: hers('active') } });
vouched('V39', 'W22: her newer certificate alone in the found folder, which names no garden', () => ({ found: find(null, [certificateAfter(hers('active')), null]), home: keptHers() }), 'ledger-refused: certificate-mismatch');
vouched('V40', 'W22: and the certificate of the kept pair', () => ({ found: find(null, [hers('active')[0], null]), home: keptHers() }), 'ok');
vouched('V41', 'W22: the newer one, and the vouch names the root before', () => ({ named: HER_OLD_ROOT, found: find(null, [certificateAfter(hers('active')), null]), home: keptHers() }), 'ledger-refused: certificate-mismatch', { only: ['nothing of ours', 'our pair'], says: (_v, _o, notes) => !/was not asked/.test(notes) });
vouched('V42', 'a certificate alone that does not list the root cannot say it is another garden’s', () => ({ named: HER_OLD_ROOT, found: find(null, [hers('active')[0], null]), home: homeOf() }), 'ledger-missing', { only: ['nothing of ours', 'our pair'] });
vouched('V49', 'our own root in the vouch, and our bad pair in a folder that names no garden: the stop is ours', () => ({ named: PIN.root, found: find(null, [C('C1'), L('L1_tampered')]), home: homeOf() }), 'ledger-refused: bad-signature', { only: ['our pin alone'] });
vouched('V43', 'two kept pairs list the root, and one of them is stopped', () => ({ home: homeOf({ pins: { [THIRD]: '{' }, kept: { [MINE]: hers('active'), [THIRD]: pairOfHers({ garden: THIRD, kin: { 'hers-kin': 'active' } }) } }) }), 'pin-file');
vouched('V44', 'a key list, and a damaged folder that names no garden: it may be ours', () => ({ ...LIST, found: find(null, BROKEN()), home: homeOf() }), 'ledger-refused: not-canonical', { only: ['nothing of ours', 'our pin alone'] });
vouched('V45', 'a vouch with a good kept pair, while our own ledger is stopped', () => ({ found: find(FIXTURE, BROKEN()), home: keptHers() }), 'ledger-refused: not-canonical', { only: ['our pin alone'] });
vouched('V46', 'the folder of kept files is there and cannot be opened', () => {
  const home = homeOf();
  put(home, '.bonsai-garden/accepted', '');
  return { home };
}, 'ledger-damaged');
vouched('V50', 'a key list, and a damaged pair beside a garden.json that says its garden', () => ({ ...LIST, found: find(MINE, [Buffer.from('{'), Buffer.from('{')]), home: homeOf() }), 'ledger-refused: not-canonical');
vouched('V51', 'our id in the found garden.json, and beside it the pair of the vouch’s garden', () => ({ found: find(FIXTURE, hers('revoked')), home: homeOf() }), 'revoked: no-set-named', { only: ['nothing of ours', 'our pair'] });
vouched('V54', 'the same, the key active in it', () => ({ found: find(FIXTURE, hers('active')), home: homeOf() }), 'ok', { only: ['our pair'] });
vouched('V55', 'the same, her root not pinned', () => ({ found: find(FIXTURE, hers('active')), home: homeOf({ their: false }) }), 'ledger-refused: no-root-pin', { only: ['our pair'] });
vouched('V56', 'the same with our pin alone: our own copy’s place holds a pair that is not ours', () => ({ found: find(FIXTURE, hers('active')), home: homeOf() }), 'ledger-refused: no-root-pin', { only: ['our pin alone'] });
// The ruling of 28 Dec (1.27.0): our garden.json, and beside it a stranger's pair under her id. Her good pair is in the copy that is asked about
const strangersPair = () => ({ ...LIST, copy: path.dirname(path.resolve(pairIn(...hers('active'), path.join(folder(), 'key-ledger')))), found: find(FIXTURE, pairOfHers({ root: 'third-root' })), home: homeOf() });
vouched('V57', 'our own ledger’s place holds a stranger’s pair, and nothing of ours is good: a stop', strangersPair, 'ledger-refused: no-root-pin', { only: ['our pin alone'] });
vouched('V58', 'the same beside our good pair, or without a pin of ours: her pair’s word, and a note', strangersPair, 'ok', { only: ['nothing of ours', 'our pair'], says: (_v, o, notes) => notes.includes(o.found.dir) });
vouched('V59', 'our garden.json, a damaged pair beside it, and our good pair held: that folder is ours, and not the vouch’s', () => ({ found: find(FIXTURE, [Buffer.from('{'), Buffer.from('{')]), home: homeOf() }), 'ok', { only: ['our pair'] });
vouched('V52', 'a third garden’s certificate alone in the found folder, and a kept pair that lists the root: a note', () => ({ found: find(THIRD, [thirds()[0], null]), home: keptHers() }), 'ok', { says: (_v, o, notes) => notes.includes(o.found.dir) });
vouched('V53', 'a key list, and one document alone in a folder that may be ours: it cannot say that it has nothing to say', () => ({ ...LIST, found: find(THIRD, [thirds()[0], null]), home: homeOf() }), 'ledger-refused: no-root-pin', { only: UNKNOWN });
for (const [id, says] of [['V47', null], ['V48', THIRD]])
  vouched(id, `W27: a key list, and the pair of its garden beside a garden.json that says ${says ? 'another' : 'none'}: no pin`, () => ({ ...LIST, found: { ...find(says, hers('active')) }, home: homeOf({ their: false }) }), 'ledger-refused: no-root-pin');

// ── N. a copy of the garden that is running here (W26, W27), on a machine of its own: this lib as it finds things by itself ────────────

const RELEASED = '01MAXM171927JZCMXX25HPM838';
/** A garden's folder, with omega's key: `says` is its garden.json (a folder, when 'folder'), `pair` its own copy. */
function gardenAt(says, pair, by = 'hers-kin') {
  const dir = folder();
  put(dir, 'agents/registry.json', JSON.stringify({ agents: [{ slug: 'omega', path: 'agents/omega', fingerprint: key(by).fingerprint }] }));
  put(dir, 'agents/omega/identity/omega-public-key.bin', Buffer.from(key(by).publicKeyHex, 'hex'));
  if (says === 'folder') fs.mkdirSync(path.join(dir, 'garden.json'));
  else put(dir, 'garden.json', JSON.stringify(says === null ? {} : { garden: says }));
  if (pair) pairIn(pair[0], pair[1], path.join(dir, 'key-ledger'));
  return dir;
}
const FORMS = {
  pot: (dir, by) => ({ pot: { dir, lab: false, pin: key(by).fingerprint } }),
  root: (dir) => ({ root: dir }),
  'key home': (dir, by) => ({ bundle: { key: listedKey(by), signer: 'omega', lab: false, roster: dir } }),
  'key list': (_dir, by) => ({ bundle: { key: listedKey(by), signer: 'omega', garden: MINE } }),
  vouch: (_dir, by) => ({ bundle: { key: listedKey(by), signer: 'omega', garden: HER_ROOT } }),
};
/** `ask(form, dir)` on a machine with this home, this running garden and this pin in the release: its word, and all notes said so far. */
async function onMachine(S, { home, running, release, bundled = null }, use) {
  const at = folder();
  if (bundled) pairIn(bundled[0], bundled[1], path.join(at, 'key-ledger'));
  const lib = await libIn(S, at, release);
  const V = await import(new URL('verify.mjs', lib.url).href);
  const before = { HOME: process.env.HOME, BONSAI_GARDEN: process.env.BONSAI_GARDEN };
  Object.assign(process.env, { HOME: home, BONSAI_GARDEN: running });
  try {
    return use((form, dir, by = 'hers-kin') => {
      const v = V.verifySidecarFile(sealedFile(by, 'omega'), FORMS[form](dir, by));
      return v.ledger?.reason ? `${v.status}: ${v.ledger.reason}` : v.status;
    }, lib);
  } finally {
    for (const [k, v] of Object.entries(before))
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
  }
}
const today = (status, more) => pairOfHers({ kin: { 'hers-kin': status }, now: true, ...more });
const RELEASES = { 'no pin of ours': null, 'our pin in the release': { garden: RELEASED, root: PIN.root } };
const onCopy = (id, what, make, want, { forms = ['pot', 'root', 'key home'], releases = RELEASES, by } = {}) =>
  CASES.set(id, async (S) => {
    const wrong = [];
    for (const [beside, release] of Object.entries(releases))
      for (const form of forms) {
        const { copy, running, pinned, pins, bundled, home = homeOf({ their: pinned, pins }) } = make();
        const got = await onMachine(S, { home, running, release, bundled }, (ask) => ask(form, copy, by));
        if (got !== want) wrong.push(`${form}, ${beside}: got ${got}`);
      }
    return wrong.length ? `${id} ${what}: ${wrong.join('; ')}; want ${want}` : null;
  });
const FIRST = () => today('active');
const SECOND = () => today('revoked', { after: FIRST() });
const OTHER_FIRST = () => today('active', { over: { issued: '2030-06-11T00:00:00Z' } });
for (const [id, pinned, revoked] of [['a', true, 'revoked: no-set-named'], ['b', false, 'ledger-refused: no-root-pin']]) {
  const how = pinned ? 'pinned' : 'not pinned';
  onCopy(`N1${id}`, `a copy without its ledger, and the running garden’s revokes the key: ${how}`, () => ({ copy: gardenAt(MINE, null), running: gardenAt(MINE, SECOND()), pinned }), revoked);
  onCopy(`N2${id}`, `a copy with an older ledger, the key active in it: ${how}`, () => ({ copy: gardenAt(MINE, FIRST()), running: gardenAt(MINE, SECOND()), pinned }), revoked);
  onCopy(`N3${id}`, `a copy with another ledger of the same number: ${how}`, () => ({ copy: gardenAt(MINE, OTHER_FIRST()), running: gardenAt(MINE, FIRST()), pinned }), pinned ? 'ledger-refused: seq-fork' : revoked);
  onCopy(`N4${id}`, `W27: the running garden’s garden.json names none, its pair says it: ${how}`, () => ({ copy: gardenAt(MINE, null), running: gardenAt(null, SECOND()), pinned }), revoked);
  onCopy(`N5${id}`, `W12: a planted garden with its own ledger, under a release with our pin alone: ${how}`, () => ({ copy: gardenAt(MINE, FIRST()), running: folder(), pinned }), pinned ? 'ok' : revoked, {
    releases: { 'our pin in the release': RELEASES['our pin in the release'] },
  });
}
/** A third garden's pair that calls her key active, its root pinned by the gardener as well: it never answers in her garden's name. */
const thirdsNow = () => pairOfHers({ garden: THIRD, root: 'third-root', kin: { 'hers-kin': 'active' }, now: true });
const THIRD_PIN = { [THIRD]: { garden: THIRD, pins: {}, root: key('third-root').fingerprint } };
onCopy('N12', 'W12: the copy names her garden and holds a third garden’s pair', () => ({ copy: gardenAt(MINE, thirdsNow()), running: gardenAt(MINE, SECOND()), pinned: true, pins: THIRD_PIN }), 'revoked: no-set-named');
onCopy('N13', 'W27: the running garden names her garden and holds a third garden’s pair', () => ({ copy: gardenAt(MINE, SECOND()), running: gardenAt(MINE, thirdsNow()), pinned: true, pins: THIRD_PIN }), 'revoked: no-set-named');
onCopy('N14', 'W12: a copy with that pair, and nothing of hers anywhere', () => ({ copy: gardenAt(MINE, thirdsNow()), running: folder(), pinned: true, pins: THIRD_PIN }), 'ledger-refused: no-root-pin');
// W29: the running garden's folder contradicts itself, and the pair in it is not ours under any name
const FOURTH = '01MAXRBF35FA4T27RH94Z943EM';
const UNPINNED = { releases: { 'no pin of ours': null } };
onCopy('N16', 'W29: a fourth garden’s garden.json beside the third garden’s pair, asked for hers', () => ({ copy: gardenAt(MINE, SECOND()), running: gardenAt(FOURTH, thirdsNow()), pinned: true, pins: THIRD_PIN }), 'revoked: no-set-named', UNPINNED);
onCopy('N17', 'W29: the running garden names her garden and holds the third garden’s pair, and nothing of hers', () => ({ copy: gardenAt(MINE, null), running: gardenAt(MINE, thirdsNow()), pinned: true, pins: THIRD_PIN }), 'ledger-refused: no-root-pin', { forms: ['pot', 'root', 'key home', 'key list'] });
onCopy('N18', 'W29: that pair answers for its own garden, under its own pin', () => ({ copy: gardenAt(THIRD, null), running: gardenAt(MINE, thirdsNow()), pinned: true, pins: THIRD_PIN }), 'ok');
onCopy('N19', 'W29: a copy of the third garden with its own pair', () => ({ copy: gardenAt(THIRD, thirdsNow()), running: gardenAt(MINE, thirdsNow()), pinned: true, pins: THIRD_PIN }), 'ok', UNPINNED);
onCopy('N20', 'our garden.json beside a stranger’s pair under her id: our own ledger’s place holds a pair that is not ours', () => ({ copy: gardenAt(MINE, FIRST()), running: gardenAt(RELEASED, pairOfHers({ root: 'third-root', now: true })), pinned: true }), 'ledger-refused: no-root-pin', { releases: { 'our pin in the release': RELEASES['our pin in the release'] } });
// W28, made exact: a garden.json with something that is no id names no garden, as one without. Nothing can be kept in this home, or the
// running garden's pair, once kept, would answer and hide the gap
const keepsNothing = (pins = {}) => {
  const home = homeOf({ pins });
  fs.mkdirSync(path.join(home, '.bonsai-garden/accepted'), { mode: 0o555 });
  return home;
};
for (const [id, what, says] of [['N21', 'none', null], ['N22', 'a word', 'x'], ['N23', 'a number', 7], ['N24', 'an empty text', ''], ['N25', 'her id in small letters', MINE.toLowerCase()]])
  onCopy(id, `W28: a copy with an older pair, its garden.json holds ${what} for an id`, () => ({ copy: gardenAt(says, FIRST()), running: gardenAt(MINE, SECOND()), pinned: true, home: keepsNothing() }), 'revoked: no-set-named', UNPINNED);
// and a fingerprint is no id either: a name is a vouch's root only where no folder is asked about
for (const [id, what, says] of [['N28', 'her root', HER_ROOT], ['N29', 'some other fingerprint', NOT_OURS]]) {
  onCopy(id, `W28: a copy with an older pair, its garden.json holds ${what} for an id`, () => ({ copy: gardenAt(says, FIRST()), running: gardenAt(MINE, SECOND()), pinned: true, home: keepsNothing() }), 'revoked: no-set-named', UNPINNED);
  onCopy(`${id}b`, `W28: the same, and a key that the copy’s pair does not list`, () => ({ copy: gardenAt(says, today('active'), 'hers-other'), running: folder(), pinned: true, home: keepsNothing() }), 'unknown-signer', { ...UNPINNED, by: 'hers-other' });
}
CASES.set('N30', (S) => {
  // the finder itself, for whoever calls it with a folder and such a name
  const calls = [];
  const dir = gardenAt(HER_ROOT, FIRST());
  S.gatherFor({ dir, named: HER_ROOT, fp: NOT_OURS }, { ours: null, gather: (o) => (calls.push(o), null), releasePin: null, found: {}, home: folder() });
  return calls.length === 1 && calls[0].own === path.join(dir, 'key-ledger') && !calls[0].vouch ? null : `N30 a folder is asked about by its own pair, whatever its name looks like: ${JSON.stringify(calls)}`;
});
CASES.set('N31', (S) => {
  // and with a name that is no id at all
  const wrong = [];
  for (const named of ['x', 7, '', MINE.toLowerCase()]) {
    const calls = [];
    S.gatherFor({ dir: gardenAt(null, FIRST()), named, fp: NOT_OURS }, { ours: null, gather: (o) => (calls.push(o), null), releasePin: null, found: { dir: path.join(gardenAt(MINE, SECOND()), 'key-ledger'), garden: THIRD }, home: folder() });
    if (!calls.some((c) => c.own && c.beside) || calls.some((c) => 'of' in c)) wrong.push(`${JSON.stringify(named)}: ${JSON.stringify(calls)}`);
  }
  return wrong.length ? `N31 what is no id is asked about as no name: ${wrong.join('; ')}` : null;
});
onCopy('N26', 'W29: a third garden’s garden.json beside her pair, asked for a fourth: today’s check', () => ({ copy: gardenAt(FOURTH, null), running: gardenAt(THIRD, SECOND()), pinned: true }), 'ok', UNPINNED);
onCopy('N27', 'a running garden.json that names no garden contradicts nothing: its pair answers for a key it lists', () => ({ copy: gardenAt(FOURTH, null), running: gardenAt(null, SECOND()), pinned: true }), 'revoked: no-set-named', UNPINNED);
for (const [id, what, says] of [['N32', 'none', null], ['N33', 'a word', 'x']])
  onCopy(id, `W27, W28: the copy’s garden.json says ${what} and its pair hers, and the running folder says a third garden and holds her newer pair`, () => ({ copy: gardenAt(says, FIRST()), running: gardenAt(THIRD, SECOND()), pinned: true, home: keepsNothing({}) }), 'revoked: no-set-named', UNPINNED);
onCopy('N15', 'W16: her good pair in the copy, and a damaged one in the running garden’s folder', () => ({ copy: gardenAt(MINE, FIRST()), running: gardenAt(MINE, [Buffer.from('{'), Buffer.from('{')]), pinned: true }), 'ok');
onCopy('N6', 'the running garden is a third one: today’s check', () => ({ copy: gardenAt(MINE, null), running: gardenAt(THIRD, pairOfHers({ garden: THIRD, root: 'third-root', now: true })), pinned: true }), 'ok');
onCopy('N7', 'our own garden, a named copy with an older pair: the running garden’s newer one counts', () => ({ copy: gardenAt(MINE, FIRST()), running: gardenAt(MINE, SECOND()), pinned: false }), 'revoked: no-set-named', { releases: { 'our pin': { garden: MINE, root: HER_ROOT } } });

// ── X. what our own ledger can say about another garden's key (W31) ───────────────────────────────────────────────────

const OUR_PIN = { garden: RELEASED, root: key('third-root').fingerprint };
const PINNED = { releases: { 'our pin in the release': OUR_PIN } };
const WITH_BUNDLES = { ...PINNED, forms: ['pot', 'root', 'key home', 'key list', 'vouch'] };
/** A pair of ours: with the key of her kin (`status`), or without it. */
const oursNow = (status, more) => pairOfHers({ garden: RELEASED, root: 'third-root', kin: status ? { 'hers-kin': status } : {}, now: true, ...more });
const RAN = { over: { expires: '2030-06-25T00:00:00Z' } };
const CERT_RAN = { ...RAN, ends: '2030-06-25T00:00:00Z' };
const TORN = () => [Buffer.from('{'), Buffer.from('{')];
const nowhere = () => folder();
// it has run out: its signatures hold, and it still says whose keys it lists
for (const [n, what, ran, word] of [['1', 'our ledger', RAN, 'lapsed: ledger'], ['2', 'our certificate', CERT_RAN, 'lapsed: certificate']]) {
  onCopy(`X${n}a`, `${what} has run out, bundled: her garden’s key, and nothing of hers here: today’s check`, () => ({ bundled: oursNow(null, ran), copy: gardenAt(MINE, null), running: nowhere(), pinned: true }), 'ok', WITH_BUNDLES);
  onCopy(`X${n}b`, `${what} has run out: a key that it lists`, () => ({ bundled: oursNow('active', ran), copy: gardenAt(MINE, FIRST()), running: nowhere(), pinned: true }), word, WITH_BUNDLES);
  onCopy(`X${n}c`, `${what} has run out: her own pair answers`, () => ({ bundled: oursNow(null, ran), copy: gardenAt(MINE, SECOND()), running: nowhere(), pinned: true }), 'revoked: no-set-named', PINNED);
  onCopy(`X${n}d`, `${what} has run out: the pair kept of her garden answers`, () => ({ bundled: oursNow(null, ran), copy: gardenAt(MINE, null), running: nowhere(), home: homeOf({ kept: { [MINE]: SECOND() } }) }), 'revoked: no-set-named', WITH_BUNDLES);
  onCopy(`X${n}e`, `${what} has run out: our own pot`, () => ({ bundled: oursNow(null, ran), copy: gardenAt(RELEASED, null), running: nowhere(), pinned: true }), word, PINNED);
  onCopy(`X${n}f`, `${what} has run out: a pot that names no garden`, () => ({ bundled: oursNow(null, ran), copy: gardenAt(null, null), running: nowhere(), pinned: true }), word, PINNED);
  onCopy(`X${n}g`, `${what} has run out, and the one in our own folder is damaged`, () => ({ bundled: oursNow(null, ran), copy: gardenAt(MINE, null), running: gardenAt(RELEASED, TORN()), pinned: true }), 'ok', WITH_BUNDLES);
}
CASES.set('X3', async (S) => {
  // the vouch names our own root: that one is ours to refuse
  const said = await onMachine(S, { home: homeOf(), running: nowhere(), release: OUR_PIN, bundled: oursNow(null, RAN) }, (_ask, lib) => {
    const t = lib.trustFor({ dir: null, named: OUR_PIN.root, fp: NOT_OURS });
    return t?.stop?.status ?? 'no stop';
  });
  return said === 'lapsed' ? null : `X3 a vouch by our own root, our ledger has run out: got ${said}; want lapsed`;
});
// another garden's key that only a second, refused pair of ours lists is still ours
onCopy('X4', 'two of ours have run out, and only the second lists the key', () => ({ bundled: oursNow(null, RAN), copy: gardenAt(MINE, null), running: gardenAt(RELEASED, oursNow('active', RAN)), pinned: true }), 'lapsed: ledger', WITH_BUNDLES);
// every other stop of ours says nothing, and stops
for (const [id, what, bundled, word] of [
  ['X5', 'is damaged', () => [oursNow(null)[0], Buffer.from('{')], 'ledger-refused: not-canonical'],
  ['X6', 'is in a later version', () => [later({ certificate: oursNow(null)[0].certificate, signatures: oursNow(null)[0].signatures }, 'certificate'), oursNow(null)[1]], 'ledger-too-new'],
  ['X7', 'is under another root', () => pairOfHers({ garden: RELEASED, now: true }), 'ledger-refused: root-not-pinned'],
])
  onCopy(id, `our bundled pair ${what}: her key is not judged`, () => ({ bundled: bundled(), copy: gardenAt(MINE, FIRST()), running: nowhere(), pinned: true }), word, WITH_BUNDLES);
onCopy('X8', 'one in a later version goes before one that has run out', () => ({ bundled: [later(oursNow(null)[0], 'certificate'), oursNow(null)[1]], copy: gardenAt(MINE, FIRST()), running: gardenAt(RELEASED, oursNow(null, RAN)), pinned: true }), 'ledger-too-new', WITH_BUNDLES);
// with our release pin another garden's folder cannot stop the check for us, whatever the pot says
for (const [n, what, bad] of [['a', 'a damaged pair', TORN], ['b', 'her pair, which our pin refuses', FIRST], ['c', 'one in a later version', () => [later(FIRST()[0], 'certificate'), FIRST()[1]]]])
  for (const [m, whose, says] of [['1', 'our pot', RELEASED], ['2', 'a pot that names none', null]]) {
    onCopy(`X9${n}${m}`, `W31: ${what} in her running folder, ${whose}, nothing of ours`, () => ({ copy: gardenAt(says, null), running: gardenAt(MINE, bad()), pinned: true }), 'ok', PINNED);
    onCopy(`X10${n}${m}`, `W31: the same, and our own bundled pair is damaged: the word is ours`, () => ({ bundled: [null, oursNow(null)[1]], copy: gardenAt(says, null), running: gardenAt(MINE, bad()), pinned: true }), 'ledger-refused: no-certificate', PINNED);
    onCopy(`X11${n}${m}`, `W31: the same, and our good pair is bundled`, () => ({ bundled: oursNow('revoked'), copy: gardenAt(says, null), running: gardenAt(MINE, bad()), pinned: true }), 'revoked: no-set-named', PINNED);
  }
onCopy('X12', 'without a pin of ours the stop stays, for a pot that names none', () => ({ copy: gardenAt(null, null), running: gardenAt(MINE, TORN()), pinned: true }), 'ledger-refused: not-canonical', UNPINNED);
onCopy('X12b', 'the same with a whole pair there that no pin stands behind, and that does not list the key', () => ({ copy: gardenAt(null, null), running: gardenAt(MINE, pairOfHers({ kin: {}, now: true })), pinned: false }), 'ledger-refused: no-root-pin', UNPINNED);
onCopy('X13', 'our own damaged folder still stops our pot', () => ({ copy: gardenAt(RELEASED, null), running: gardenAt(RELEASED, TORN()), pinned: true }), 'ledger-refused: not-canonical', PINNED);
onCopy('X14', 'a good pair of ours in her folder counts wherever it lies', () => ({ bundled: oursNow('active'), copy: gardenAt(RELEASED, null), running: gardenAt(MINE, oursNow('revoked', { after: oursNow('active') })), pinned: true }), 'revoked: no-set-named', { ...PINNED, forms: ['pot', 'root', 'key home'] });

// W32: whatever stops our own ledger, except that it has run out, stops every key, listed or not
const N1 = (status = 'active', more) => oursNow(status, more);
const N2 = (status, more) => oursNow(status, { after: N1(), ...more });
const OTHER1 = () => oursNow('active', { over: { issued: '2030-06-11T00:00:00Z' } });
const newerCert = (pair) => {
  const certificate = { ...pair[0].certificate, seq: 2, previous: F.certificateHash(pair[0]) };
  return { certificate, signatures: [{ role: 'garden-root', ...signed('third-root', F.CERTIFICATE_FORMAT, certificate) }] };
};
for (const [n, whose, status] of [['a', 'a key that ours lists', 'active'], ['b', 'a key that ours does not list', null]]) {
  onCopy(`X15${n}`, `W32: our certificate alone is bundled, ${whose}`, () => ({ bundled: [N1(status)[0], null], copy: gardenAt(MINE, FIRST()), running: nowhere(), pinned: true }), 'ledger-missing', WITH_BUNDLES);
  onCopy(`X16${n}`, `W32: our certificate alone in our own running folder, ${whose}`, () => ({ copy: gardenAt(MINE, FIRST()), running: gardenAt(RELEASED, [N1(status)[0], null]), pinned: true }), 'ledger-missing', WITH_BUNDLES);
  onCopy(`X17${n}`, `W32: one truly signed by us in her folder contradicts ours, ${whose}`, () => ({ bundled: N1(status), copy: gardenAt(MINE, FIRST()), running: gardenAt(THIRD, oursNow(status, { over: { issued: '2030-06-11T00:00:00Z' } })), pinned: true }), 'ledger-refused: seq-fork', WITH_BUNDLES);
  onCopy(`X18${n}`, `W32: our newer certificate alone in another garden’s folder, ${whose}`, () => ({ bundled: N1(status), copy: gardenAt(MINE, FIRST()), running: gardenAt(THIRD, [newerCert(N1(status)), null]), pinned: true }), 'ledger-refused: certificate-mismatch', WITH_BUNDLES);
  onCopy(`X19${n}`, `W32: no pin stands behind the bundled pair, and a kept one lies beside it, ${whose}`, () => ({ bundled: N1(status), copy: gardenAt(MINE, FIRST()), running: nowhere(), home: homeOf({ kept: { [RELEASED]: N1(status) } }) }), 'ledger-refused: no-root-pin', { ...UNPINNED, forms: WITH_BUNDLES.forms });
}
onCopy('X27', 'W31: our pair kept, and it has run out: her key goes by today’s check', () => ({ copy: gardenAt(MINE, null), running: nowhere(), home: homeOf({ kept: { [RELEASED]: oursNow(null, RAN) } }) }), 'ok', WITH_BUNDLES);
onCopy('X20', 'W32: our certificate alone in another garden’s folder, and nothing else of ours: lifted', () => ({ copy: gardenAt(MINE, FIRST()), running: gardenAt(THIRD, [N1()[0], null]), pinned: true }), 'ok', { ...PINNED, forms: ['pot', 'root', 'key home', 'key list'] });
onCopy('X21', 'W32: a kept pair alone, no pin and nothing bundled: it does not stop', () => ({ copy: gardenAt(MINE, FIRST()), running: gardenAt(RELEASED, N1(null)), home: homeOf({ kept: { [RELEASED]: N1(null) } }) }), 'ok', UNPINNED);
onCopy('X22', 'W29: our root in a pin file only, our certificate alone bundled, our whole pair in a third garden’s folder', () => ({ bundled: [N1()[0], null], copy: gardenAt(RELEASED, null), running: gardenAt(THIRD, N1()), home: homeOf({ pins: { [RELEASED]: { garden: RELEASED, pins: {}, root: OUR_PIN.root } } }) }), 'ledger-missing', UNPINNED);
// W33: a pot without an id, or with an odd one, that holds another garden's pair takes nothing away from ours. Nothing can be kept
for (const [m, says] of [['1', null], ['2', 'x']])
  for (const [k, runs] of [['a', RELEASED], ['b', null], ['c', THIRD]]) {
    const at = (id, what, there, want, status = 'active') =>
      onCopy(`${id}${m}${k}`, `W33: ${what} in the running folder, which says ${runs}, and the pot says ${says}`, () => ({ bundled: N1(status), copy: gardenAt(says, FIRST()), running: gardenAt(runs, there()), pinned: true, home: keepsNothing() }), want, PINNED);
    at('X23', 'our number 2, which revokes the key,', () => N2('revoked'), 'revoked: no-set-named');
    at('X24', 'our newer certificate alone', () => [newerCert(N1()), null], 'ledger-refused: certificate-mismatch');
    at('X25', 'one that contradicts ours', OTHER1, 'ledger-refused: seq-fork');
    at('X26', 'a damaged pair', TORN, 'ok');
  }
/** Without our release pin, our root pinned by the gardener, beside hers. */
const OUR_ROOT_PINNED = { [RELEASED]: { garden: RELEASED, pins: {}, root: OUR_PIN.root } };
const BY_GARDENER = () => homeOf({ pins: OUR_ROOT_PINNED });
for (const [m, says] of [['1', null], ['2', 'x']])
  for (const [k, runs, two] of [['a', RELEASED, 'revoked: no-set-named'], ['b', null, 'revoked: no-set-named'], ['c', THIRD, 'ok']]) {
    onCopy(`X28${m}${k}`, `W33: no release pin, our number 2 in the running folder, which says ${runs}, and the pot says ${says}`, () => ({ bundled: N1(), copy: gardenAt(says, FIRST()), running: gardenAt(runs, N2('revoked')), home: keepsNothing(OUR_ROOT_PINNED) }), two, UNPINNED);
    if (runs !== THIRD) onCopy(`X29${m}${k}`, `W33: no release pin, our bundled pair damaged and a good one in the running folder, which says ${runs}, and the pot says ${says}`, () => ({ bundled: [N1()[0], Buffer.from('{')], copy: gardenAt(says, FIRST()), running: gardenAt(runs, N1('revoked')), home: keepsNothing(OUR_ROOT_PINNED) }), 'revoked: no-set-named', UNPINNED);
  }
// W35: a certificate of ours alone in the running folder stops the check wherever a ledger alone there does
for (const [k, runs] of [['a', RELEASED], ['b', null], ['c', THIRD]])
  for (const [n, what, there] of [['1', 'our certificate alone', () => [N1()[0], null]], ['2', 'our newer certificate alone', () => [newerCert(N1()), null]], ['3', 'our ledger alone', () => [null, N1()[1]]]])
    for (const [m, whose, copy] of [['x', 'her pot with a good pair', () => gardenAt(MINE, FIRST())], ['y', 'her pot without one', () => gardenAt(MINE, null)], ['z', 'a pot of a garden nobody knows', () => gardenAt(FOURTH, null)]])
      onCopy(`X30${k}${n}${m}`, `W35: ${what} in the running folder, which says ${runs}, ${whose}`, () => ({ copy: copy(), running: gardenAt(runs, there()), home: BY_GARDENER() }), n === '3' ? 'ledger-refused: no-certificate' : 'ledger-missing', UNPINNED);
// W37: a kept pair that no pin stands behind does not lift the stop of the running folder; beside a whole pair there that lists other keys it stops nothing
const HER_POTS = [['x', 'her pot with a good pair', () => gardenAt(MINE, FIRST())], ['y', 'her pot without one', () => gardenAt(MINE, null)], ['z', 'a pot of a garden nobody knows', () => gardenAt(FOURTH, null)]];
const keeps = (pair, pins = {}) => () => homeOf({ kept: { [RELEASED]: pair }, pins });
for (const [k, runs] of [['a', RELEASED], ['b', null]])
  for (const [m, whose, copy] of HER_POTS) {
    for (const [n, what, there, bare] of [
      ['1', 'our certificate alone', () => [N1(null)[0], null], 'ledger-refused: no-root-pin'],
      ['2', 'our ledger alone', () => [null, N1(null)[1]], 'ledger-refused: no-certificate'],
      ['3', 'our pair with a damaged ledger', () => [N1(null)[0], Buffer.from('{')], 'ledger-refused: no-root-pin'],
      ['4', 'our whole pair, which lists the key', () => N1(), 'ledger-refused: no-root-pin'],
    ])
      for (const [held, home, want] of [['k', keeps(N1(null)), 'ledger-refused: no-root-pin'], ['n', homeOf, bare]])
        onCopy(`X32${k}${n}${m}${held}`, `W37: ${what} in the running folder, which says ${runs}, no pin of ours, ${held === 'k' ? 'number 1 kept' : 'nothing kept'}, ${whose}`, () => ({ copy: copy(), running: gardenAt(runs, there()), home: home() }), want, UNPINNED);
    onCopy(`X33${k}${m}`, `W37: our whole pair there and a kept one, neither pinned and neither lists the key, the folder says ${runs}, ${whose}`, () => ({ copy: copy(), running: gardenAt(runs, N1(null)), home: keeps(N1(null))() }), 'ok', UNPINNED);
    onCopy(`X34${k}${m}`, `W37: the same, and the kept one lists the key, the folder says ${runs}, ${whose}`, () => ({ copy: copy(), running: gardenAt(runs, N1(null)), home: keeps(N1())() }), 'ledger-refused: no-root-pin', UNPINNED);
  }
// W38: a pair of ours in a folder that names another garden: whole, it has no say and stops only the keys it lists; anything less is a fault and stops
const HALF = () => Buffer.from('{');
for (const [n, what, there, stop] of [
  ['1', 'our ledger alone', () => [null, N1()[1]], 'ledger-refused: no-certificate'],
  ['2', 'our certificate and a damaged ledger', () => [N1()[0], HALF()], 'ledger-refused: not-canonical'],
  ['3', 'a damaged certificate and our ledger', () => [HALF(), N1()[1]], 'ledger-refused: not-canonical'],
]) {
  for (const [m, says] of [['x', null], ['y', 'x']]) {
    onCopy(`X38${n}${m}`, `W38: ${what} in a third garden’s running folder, nothing kept, a pot that says ${says}`, () => ({ copy: gardenAt(says, null), running: gardenAt(THIRD, there()), home: BY_GARDENER() }), stop, UNPINNED);
    onCopy(`X39${n}${m}`, `W38: the same, our good pair kept, a pot that says ${says}`, () => ({ copy: gardenAt(says, null), running: gardenAt(THIRD, there()), home: keeps(N1(), OUR_ROOT_PINNED)() }), 'ok', UNPINNED);
    onCopy(`X40${n}${m}`, `W38: the same, and a damaged pair in that pot, which says ${says}`, () => ({ copy: gardenAt(says, [HALF(), HALF()]), running: gardenAt(THIRD, there()), home: keeps(N1(), OUR_ROOT_PINNED)() }), 'ok', UNPINNED);
  }
  for (const [m, holds, inPot] of [['x', 'nothing', () => null], ['y', 'our pair', () => N1()]])
    onCopy(`X41${n}${m}`, `W38: the same, a pot of a garden nobody knows, which holds ${holds}, ${what}`, () => ({ copy: gardenAt(FOURTH, inPot()), running: gardenAt(THIRD, there()), home: keeps(N1(), OUR_ROOT_PINNED)() }), 'ok', UNPINNED);
}
for (const [m, of, inPot, want] of [['x', 'her good pair', FIRST, 'ok'], ['y', 'a damaged one', () => [HALF(), HALF()], 'ledger-refused: not-canonical'], ['z', 'none', () => null, 'ledger-refused: no-root-pin']])
  onCopy(`X42${m}`, `W38: our certificate alone in her running folder, our pair kept, her pot with ${of}: hers is asked`, () => ({ copy: gardenAt(MINE, inPot()), running: gardenAt(MINE, [N1()[0], null]), home: homeOf({ kept: { [RELEASED]: N1() }, pins: OUR_ROOT_PINNED, their: true }) }), want, UNPINNED);
for (const [m, whose, copy] of HER_POTS.slice(0, 2))
  onCopy(`X43${m}`, `W38: our certificate and a damaged ledger there, our root not pinned, our pair kept, ${whose}`, () => ({ copy: copy(), running: gardenAt(THIRD, [N1(null)[0], HALF()]), home: keeps(N1(null))() }), 'ledger-refused: no-root-pin', UNPINNED);
for (const [m, whose, copy] of [...HER_POTS, ['n', 'a pot that names none', () => gardenAt(null, null)]]) {
  for (const [held, home] of [['k', keeps(N1(null))], ['n', homeOf]])
    onCopy(`X44${m}${held}`, `W38: our whole pair there, our root not pinned, it lists the key, ${held === 'k' ? 'an older one kept' : 'nothing kept'}, ${whose}`, () => ({ copy: copy(), running: gardenAt(THIRD, N2('revoked')), home: home() }), 'ledger-refused: no-root-pin', UNPINNED);
  onCopy(`X45${m}`, `W38: the same, it does not list the key, an older one kept, ${whose}`, () => ({ copy: copy(), running: gardenAt(THIRD, N2(null)), home: keeps(N1(null))() }), 'ok', UNPINNED);
}
onCopy('X42n', 'W38: our certificate alone in her running folder, nothing kept, her pot with her good pair: hers is asked', () => ({ copy: gardenAt(MINE, FIRST()), running: gardenAt(MINE, [N1(null)[0], null]), home: homeOf({ pins: OUR_ROOT_PINNED, their: true }) }), 'ok', UNPINNED);
for (const [m, status] of [['x', 'active'], ['y', null]])
  onCopy(`X47${m}`, `W38: one that contradicts ours in a third garden’s folder, a pot that names none, a key that ${status ? 'both list' : 'neither lists'}`, () => ({ bundled: N1(status), copy: gardenAt(null, null), running: gardenAt(THIRD, oursNow(status, { over: { issued: '2030-06-11T00:00:00Z' } })), home: BY_GARDENER() }), status ? 'ledger-refused: seq-fork' : 'unknown-signer', UNPINNED);
onCopy('X46', 'W38: a bundled pair that is damaged keeps its own word beside our ledger alone there', () => ({ bundled: [HALF(), HALF()], copy: gardenAt(null, null), running: gardenAt(THIRD, [null, N1()[1]]), home: BY_GARDENER() }), 'ledger-refused: not-canonical', UNPINNED);
// W39: two ledgers of ours that contradict each other, one bundled and one in the running folder, without our release pin
const OTHER2 = (status) => oursNow(status, { after: N1(), over: { issued: '2030-06-12T00:00:00Z' } });
const FORKED = 'ledger-refused: seq-fork';
const apart = (id, what, runs, [bundled, there], copy, want) =>
  onCopy(id, `W39: two of ours contradict each other, the running folder says ${runs}, ${what}`, () => ({ bundled: N2(bundled), copy: copy(), running: gardenAt(runs, OTHER2(there)), home: BY_GARDENER() }), want, UNPINNED);
for (const [k, runs] of [['a', RELEASED], ['b', null]]) {
  for (const [m, whose, copy] of [...HER_POTS, ['o', 'a pot with an odd id that holds her pair', () => gardenAt('x', FIRST())], ['n', 'a pot that names none', () => gardenAt(null, null)], ['u', 'our own pot', () => gardenAt(RELEASED, null)]])
    for (const [n, whom, lists] of [['1', 'only the bundled one lists', ['active', null]], ['2', 'only the folder’s lists', [null, 'active']]])
      apart(`X48${k}${m}${n}`, `a key that ${whom}, ${whose}`, runs, lists, copy, FORKED);
  apart(`X49${k}x`, 'a key that neither lists, her pot: her pair answers', runs, [null, null], () => gardenAt(MINE, SECOND()), 'revoked: no-set-named');
  apart(`X49${k}y`, 'a key that neither lists, her pot without a pair: today’s check', runs, [null, null], () => gardenAt(MINE, null), 'ok');
  apart(`X49${k}o`, 'a key that neither lists, a pot with an odd id that holds her pair', runs, [null, null], () => gardenAt('x', SECOND()), FORKED);
  apart(`X49${k}n`, 'a key that neither lists, a pot that names none', runs, [null, null], () => gardenAt(null, null), FORKED);
  apart(`X49${k}u`, 'a key that neither lists, our own pot', runs, [null, null], () => gardenAt(RELEASED, null), FORKED);
}
for (const [m, whose, says] of [['u', 'our own pot', RELEASED], ['n', 'a pot that names none', null]]) {
  apart(`X50${m}r`, `the folder’s revokes the key, ${whose} without a pair`, THIRD, ['active', 'revoked'], () => gardenAt(says, null), FORKED);
  apart(`X50${m}p`, `a key that neither lists, ${whose} with a pair of ours`, THIRD, [null, null], () => gardenAt(says, N2(null)), FORKED);
}
// the same where the pot names no garden, or an odd id, and holds a pair that is not one of ours: every key stops there too (the ruling's fourth row)
for (const [m, whose, says] of [['n', 'a pot that names none', null], ['o', 'a pot with an odd id', 'x']]) {
  for (const [k, holds, pair] of [['d', 'a damaged pair', () => [HALF(), HALF()]], ['h', 'half a pair', () => [FIRST()[0], null]], ['a', 'another garden’s pair', () => FIRST()]])
    for (const [n, whom, lists] of [['1', 'only the bundled one lists', ['active', null]], ['2', 'only the folder’s lists', [null, 'active']], ['3', 'neither lists', [null, null]]])
      apart(`X53${m}${k}${n}`, `a key that ${whom}, ${whose} with ${holds}`, THIRD, lists, () => gardenAt(says, pair()), FORKED);
  apart(`X54${m}`, `a key that neither lists, ${whose} without a pair: the bundled one’s word`, THIRD, [null, null], () => gardenAt(says, null), 'unknown-signer');
  apart(`X54${m}1`, `a key that only the bundled one lists, ${whose} without a pair: active, as it was (W38)`, THIRD, ['active', null], () => gardenAt(says, null), 'ok');
}
apart('X54y', 'a key that neither lists, her pot with her pair: her pair answers', THIRD, [null, null], () => gardenAt(MINE, SECOND()), 'revoked: no-set-named');
// what contradicts is bundled and kept, and the pair in the folder that the pot is a copy of cannot be read: that is a refusal in words, never an exception
for (const [m, what, runs, there] of [
  ['x', 'her folder, whose pair is damaged', MINE, () => [HALF(), HALF()]],
  ['y', 'her folder, whose ledger is damaged', MINE, () => [FIRST()[0], HALF()]],
  ['z', 'a third garden’s folder with her certificate and her ledger damaged', THIRD, () => [FIRST()[0], HALF()]],
])
  for (const [n, whom, status] of [['1', 'the bundled one lists', 'active'], ['2', 'neither lists', null]])
    onCopy(`X52${m}${n}`, `W39: a bundled pair of ours contradicts the kept one, ${what}, her pot, a key that ${whom}`, () => ({ bundled: N2(status), copy: gardenAt(MINE, FIRST()), running: gardenAt(runs, there()), home: homeOf({ kept: { [RELEASED]: OTHER2(null) }, pins: OUR_ROOT_PINNED }) }), FORKED, UNPINNED);
// the programs hand over a garden's id or none; a direct caller may hand over what garden.json holds, and a fingerprint is no garden's id (W28)
CASES.set('X51', (S) => {
  const [home, bundled, dir, runs] = [BY_GARDENER(), pairIn(...N2(null)), gardenAt(null, SECOND()), path.join(gardenAt(RELEASED, OTHER2(null)), 'key-ledger')];
  const calls = [];
  const gather = (o) => (calls.push(o), S.gatherTrust({ bundled, own: null, home, at: NOW.at, verifiers: VERIFIERS, selfCheck: false, releasePin: null, ...o }));
  S.gatherFor({ dir, named: '0'.repeat(32), fp: NOT_OURS }, { ours: gather({ own: runs }), gather, releasePin: null, found: { dir: runs, garden: RELEASED }, home });
  return calls.at(-1).beside === runs ? null : `X51 W39: the folder that contradicts ours is asked beside such a pot: ${JSON.stringify(calls)}`;
});
// W36: a pair that cannot be read at all, in a pot that names no garden, does not outweigh a good pair of ours
const NOTHING_READ = [Buffer.from('{'), Buffer.from('{')];
for (const [m, says] of [['1', null], ['2', 'x']]) {
  onCopy(`X35${m}a`, `W36: number 2 kept, half a pair of ours in the running folder, a damaged pair in a pot that says ${says}`, () => ({ copy: gardenAt(says, NOTHING_READ), running: gardenAt(RELEASED, [N1()[0], null]), home: keeps(N2('revoked'), OUR_ROOT_PINNED)() }), 'revoked: no-set-named', UNPINNED);
  onCopy(`X35${m}b`, `W36: nothing kept, a good pair in the running folder, that pot says ${says}`, () => ({ copy: gardenAt(says, NOTHING_READ), running: gardenAt(RELEASED, N2('revoked')), home: BY_GARDENER() }), 'revoked: no-set-named', UNPINNED);
  // a certificate alone there still says which garden is ours (W35), a whole pair does not (W29)
  for (const [n, half, there, want] of [['1', 'our certificate alone', () => [N1()[0], null], 'revoked: no-set-named'], ['2', 'our whole older pair', () => N1(), 'ledger-refused: not-canonical']])
    onCopy(`X35${m}d${n}`, `W36: number 2 kept, ${half} in a third garden’s running folder, a damaged pair in a pot that says ${says}`, () => ({ copy: gardenAt(says, NOTHING_READ), running: gardenAt(THIRD, there()), home: keeps(N2('revoked'), OUR_ROOT_PINNED)() }), want, UNPINNED);
  onCopy(`X35${m}e`, `W29: a bundled pair that cannot be read, our certificate alone in a third garden’s running folder, number 2 kept, a pot that says ${says}`, () => ({ bundled: NOTHING_READ, copy: gardenAt(says, null), running: gardenAt(THIRD, [N1()[0], null]), home: keeps(N2('revoked'), OUR_ROOT_PINNED)() }), 'ledger-refused: not-canonical', UNPINNED);
  onCopy(`X35${m}c`, `W36: nothing good anywhere, that pot says ${says}`, () => ({ copy: gardenAt(says, NOTHING_READ), running: gardenAt(RELEASED, [N1()[0], null]), home: BY_GARDENER() }), 'ledger-refused: not-canonical', UNPINNED);
}

// W34: only the newest good pair says which keys are ours, also beside an older one that is kept
const newestWithout = () => {
  const [old, list] = [N1(), N1(null)[1].ledger];
  const keys = [...old[0].certificate.keys.filter((k) => k.role !== 'person'), entry('person-after', 'gardener', 'person')].sort(byFp);
  const certificate = { ...old[0].certificate, seq: 2, previous: F.certificateHash(old[0]), keys };
  const c = { certificate, signatures: [{ role: 'garden-root', ...signed('third-root', F.CERTIFICATE_FORMAT, certificate) }] };
  const ledger = { ...list, certificate: F.certificateHash(c) };
  return [c, { ledger, signatures: [{ role: 'garden-root', ...signed('third-root', F.LEDGER_FORMAT, ledger) }, { role: 'person', ...signed('person-after', F.LEDGER_FORMAT, ledger) }] }];
};
for (const [m, whose, copy] of HER_POTS)
  onCopy(`X36${m}`, `W34: number 1 kept lists the key, the newest is bundled and does not, ${whose}: not ours by that`, () => ({ bundled: newestWithout(), copy: copy(), running: nowhere(), home: keeps(N1())() }), 'ok', PINNED);
// what is kept counts beside half a pair and beside none. This finder stops half a pair before it asks, so the question is put to `speaksFor` itself
CASES.set('X37', async (S) => {
  const { speaksFor } = await import(new URL('ledger-verdict.mjs', S.url).href);
  const [certificate, ledger, other] = [...N1(), N1(null)[1]].map((d) => Buffer.from(F.canonical(d)));
  const seen = { certificate, ledger };
  const asked = {
    'nothing beside it': { seen },
    'the certificate alone': { certificate, ledger: null, seen },
    'another ledger alone': { certificate: null, ledger: other, seen },
  };
  const bad = Object.keys(asked).filter((k) => !speaksFor(asked[k], MINE, key('hers-kin').fingerprint));
  if (speaksFor({ certificate, ledger: other, seen }, MINE, key('hers-kin').fingerprint)) bad.push('a whole pair that does not list it');
  return bad.length ? `X37 W34: a kept pair that lists the key: wrong beside ${bad.join(', ')}` : null;
});
// W29, made exact: a pair in a folder that names another garden has no say for a pot that names none and holds none
for (const [m, says] of [['1', null], ['2', 'x']]) {
  onCopy(`X38${m}a`, `W29: her pair in a third garden’s running folder, no pin of ours, a pot that says ${says} and holds no pair`, () => ({ copy: gardenAt(says, null), running: gardenAt(THIRD, SECOND()), pinned: true }), 'ok', UNPINNED);
  onCopy(`X38${m}b`, `W29: the same with a damaged pair of ours bundled, the pot says ${says}`, () => ({ bundled: [N1()[0], Buffer.from('{')], copy: gardenAt(says, null), running: gardenAt(THIRD, SECOND()), home: BY_GARDENER() }), 'ledger-refused: not-canonical', UNPINNED);
}

CASES.set('N8', (S) => {
  // one folder under two names is asked once
  const dir = gardenAt(MINE, FIRST());
  const link = path.join(folder(), 'link');
  fs.symlinkSync(dir, link);
  const calls = [];
  const gather = (o) => (calls.push(o), null);
  S.gatherFor({ dir: link, named: MINE, fp: NOT_OURS }, { ours: null, gather, releasePin: PIN, found: { dir: path.join(dir, 'key-ledger'), garden: MINE }, home: folder() });
  return calls.length === 1 && calls[0].own && calls[0].beside === null ? null : `N8 one folder is asked once: ${JSON.stringify(calls)}`;
});
CASES.set('N9', (S) => {
  const o = { own: L1(), beside: L4(), at: SEPT };
  const r = reads(S, o);
  return r.said === 'ok' && number(r.trust) === 4 && [o.own, o.beside].every((d) => r.trust.papers.dirs.includes(d)) ? null : `N9 both folders are asked for sets and proofs: got ${r.said}, ${r.trust?.papers?.dirs}`;
});
CASES.set('N10', async (S) => {
  const wrong = [];
  for (const form of ['root', 'key home']) {
    const dir = gardenAt('folder', today('revoked'));
    const [got, notes] = await onMachine(S, { home: homeOf(), running: dir, release: null }, (ask, lib) => [ask(form, dir), lib.trustHere()?.notes]);
    if (got !== 'ok' || notes?.length !== 1 || !notes[0].includes(dir)) wrong.push(`${form}: got ${got}, ${JSON.stringify(notes)}`);
  }
  return wrong.length ? `N10 W24: a garden.json that is a folder: ${wrong.join('; ')}; want today’s check and one note` : null;
});
CASES.set('N11', async (S) => {
  // the pin file of a vouch counts for that vouch, and not for a key list asked after it
  const home = homeOf({ their: false, pins: { [HER_ROOT]: { root: HER_ROOT, pins: {} } }, kept: { [MINE]: today('active') } });
  const got = await onMachine(S, { home, running: folder(), release: RELEASES['our pin in the release'] }, (ask) => [ask('vouch'), ask('key list')]);
  return got.join() === 'ok,ledger-refused: no-root-pin' ? null : `N11 what was found for a vouch is not a key list’s: got ${got}`;
});
/** A key of ours, by the name the vectors know it by. */
const ofOurs = (is) => {
  const e = L('L1').ledger.keys.find(is);
  return { holder: e.holder, name: Object.keys(vectors.fixture.labels).find((n) => key(n).fingerprint === e.fp) };
};
const OURS_REVOKED = ofOurs((k) => k.status === 'revoked');
const OURS_ACTIVE = ofOurs((k) => k.role === 'kin' && k.status === 'active');

// ── S. the site ───────────────────────────────────────────────────────────────────────────────────────────────────────

const URL_ = 'https://site.invalid/key-ledger/';
/** A stub: `pages` maps a name to bytes, or to a list of bytes answered one after another. */
function stub(pages) {
  const asked = [];
  const fetchImpl = async (url, opts) => {
    const name = url.slice(URL_.length);
    asked.push(name);
    if (opts.redirect !== 'error') throw new Error('a redirect would be followed');
    const page = Array.isArray(pages[name]) ? pages[name].shift() : pages[name];
    return page ? new Response(page, { status: 200 }) : new Response('no', { status: 404 });
  };
  return { fetchImpl, asked };
}
const served = (c, l, more = {}) => stub({ 'certificate.json': bytes(c), 'ledger.json': bytes(l), 'root-pin.json': bytes(vectors.pins.site.site), ...more });
keeping('S1', 'its pair and its pin', async (S) => {
  const got = await S.fromSite(URL_, served(C('C1'), L('L1')));
  return reads(S, { site: got, releasePin: null }).said === 'ok';
});
keeping('S2', 'one document alone is no pair', async (S) => (await S.fromSite(URL_, stub({ 'certificate.json': bytes(C('C1')) }))).source === null);
keeping('S3', 'nor is a page in another shape', async (S) => (await S.fromSite(URL_, stub({ 'certificate.json': '<html>', 'ledger.json': '<html>' }))).source === null);
keeping('S4', 'W5: nor a pair in a later version', async (S) => (await S.fromSite(URL_, served(later(C('C1'), 'certificate'), L('L1')))).source === null);
keeping('S5', 'the moment of a change: both once more', async (S) => {
  const s = stub({ 'certificate.json': [bytes(C('C1')), bytes(C('C2'))], 'ledger.json': [bytes(L('L4')), bytes(L('L4'))] });
  const got = await S.fromSite(URL_, s);
  return got.source?.certificate.equals(bytes(C('C2'))) && s.asked.filter((x) => x === 'ledger.json').length === 2;
});
keeping('S6', 'no answer: the pair held goes on, its number and day are said', (S) => {
  const r = reads(S, { bundled: L1(), site: { source: null, pin: null }, siteUrl: URL_ });
  return r.said === 'ok' && /number 1, issued 2030-06-01T12:00:00Z/.test(said(r.trust));
});

// ── D. a set, a proof and a re-attestation ────────────────────────────────────────────────────────────────────────────

const F1 = vectors.frozen.F1;
const setHash = F.frozenHash(F1);
const leaf = (s) => F.sealHash(vectors.seals[s]);
const beside = (seal, { set, proof, attest } = {}) => {
  const dir = folder();
  if (set) put(dir, '.note.txt.bonsaiset', raw(set));
  if (proof) put(dir, '.note.txt.bonsaiproof', raw(proof));
  if (attest) put(dir, '.note.txt.bonsaireattest', raw(attest));
  return put(dir, 'note.txt', vectors.files[seal]);
};
/** The pair with papers in the layout: { set, proof, attest } for this seal. */
const withPapers = (seal, { set, proof, attest } = {}, dir = L1()) => {
  if (set) put(dir, `frozen/${setHash}.json`, raw(set));
  if (proof) put(dir, `proofs/${leaf(seal)}.json`, raw(proof));
  if (attest) put(dir, `re-attestations/${leaf(seal)}.json`, raw(attest));
  return dir;
};
const P = vectors.proofs;
const A = vectors.attestations;
reading('D1', 'nothing to hand', () => ({ bundled: L1(), seal: 'a' }), 'proof-unavailable: no-frozen-set');
reading('D2', 'both in the package', () => ({ bundled: withPapers('a', { set: F1, proof: P.a }), seal: 'a' }), 'retired');
reading('D3', 'both beside the file', () => ({ bundled: L1(), file: beside('a', { set: F1, proof: P.a }), seal: 'a' }), 'retired');
reading('D4', 'a badly signed set beside the file, a good one in the package', () => ({ bundled: withPapers('a', { set: F1, proof: P.a }), file: beside('a', { set: vectors.frozen.F1_rootOnly }), seal: 'a' }), 'retired', ({ trust }) => /bonsaiset was not used/.test(said(trust)));
reading('D5', 'and no good one anywhere', () => ({ bundled: L1(), file: beside('a', { set: vectors.frozen.F1_rootOnly }), seal: 'a' }), 'retired-unproven: frozen-set-unsigned');
reading('D6', 'a set with another hash was not found', () => ({ bundled: L1(), file: beside('a', { set: vectors.frozen.F1_second }), seal: 'a' }), 'proof-unavailable: no-frozen-set');
reading('D7', 'a proof for another leaf was not found', () => ({ bundled: withPapers('a', { set: F1 }), file: beside('a', { proof: P.d }), seal: 'a' }), 'proof-unavailable: no-proof');
reading('D8', 'and the next one is used', () => ({ bundled: withPapers('a', { set: F1, proof: P.a }), file: beside('a', { proof: P.d }), seal: 'a' }), 'retired');
reading('D9', 'a proof for this leaf that fails counts when there is no other', () => ({ bundled: withPapers('c', { set: F1 }), file: beside('c', { proof: P.forged }), seal: 'c' }), 'retired-unproven: proof-root');
reading('D10', 'a marked seal of a revoked key, and no re-attestation', () => ({ bundled: withPapers('e', { set: F1, proof: P.e }), seal: 'e' }), 'revoked: needs-re-attestation');
reading('D11', 'with the owner’s', () => ({ bundled: withPapers('e', { set: F1, proof: P.e, attest: A.owner }), seal: 'e' }), 'retired');
reading('D12', 'a badly signed one beside the file, the good one in the package', () => ({ bundled: withPapers('e', { set: F1, proof: P.e, attest: A.owner }), file: beside('e', { attest: A.badSig }), seal: 'e' }), 'retired');
reading('D13', 'the bad one alone', () => ({ bundled: withPapers('e', { set: F1, proof: P.e }), file: beside('e', { attest: A.badSig }), seal: 'e' }), 'revoked: re-attestation-refused');
reading('D14', 'one for another seal was not found', () => ({ bundled: withPapers('e', { set: F1, proof: P.e }), file: beside('e', { attest: A.otherLeaf }), seal: 'e' }), 'revoked: needs-re-attestation');
const underR7 = (ledger, more = true) => {
  const dir = withPapers('e', { set: F1, proof: P.e, attest: A.owner }, pairIn(C('C2_newPerson'), L(ledger)));
  if (!more) return dir;
  put(dir, `frozen/${F.frozenHash(vectors.frozen.F3)}.json`, bytes(vectors.frozen.F3));
  const said = A.owner.attestation;
  put(dir, `proofs/${F.sha256(F.signedBytes(F.REATTESTATION_FORMAT, said))}-${A.owner.signature.fp}.json`, bytes(P.attestation));
  return dir;
};
reading('D15', 'R02: the key that confirmed has ended too, and its set and proof are found', () => ({ bundled: underR7('R7'), seal: 'e', at: SEPT }), 'retired');
reading('D16', 'R03: and without them', () => ({ bundled: underR7('R7', false), seal: 'e', at: SEPT }), 'revoked: re-attestation-refused');
reading('D17', 'R17: a key that speaks only with a bond confirms nothing, and nothing breaks', () => ({ bundled: withPapers('e', { set: F1, proof: P.e, attest: A.owner }, pairIn(C('C1'), L('L1_bonded'))), seal: 'e' }), 'revoked: re-attestation-refused');
keeping('D18', 'the site is asked by hash alone, and only for what no nearer source had', async (S) => {
  const trust = { ...S.gatherTrust({ home: folder(), releasePin: PIN, verifiers: VERIFIERS, bundled: withPapers('a', { set: F1 }), own: null, selfCheck: false, mode: 'test', at: JULY }) };
  trust.papers = { ...trust.papers, site: URL_ };
  const q = { kind: 'seal', seal: vectors.seals.a, fileHash: vectors.seals.a['file-hash'] };
  const s = stub({ [`proofs/${leaf('a')}.json`]: bytes(P.a) });
  const papers = await S.settleWith(S.papersFor(q, { trust, filePath: beside('a') }), URL_, s);
  return ledgerVerdict({ ...trust, ...q, ...papers }).verdict === 'retired' && s.asked.join() === `proofs/${leaf('a')}.json`;
});

// W18 and R32: a paper that cannot be read, or whose form is wrong, was not found. The next source is asked, and a note names the file.
const CUT = Buffer.from('{"leaf":');
const unread = (kind) => (r) => new RegExp(`\\.note\\.txt\\.${kind} was not used: it cannot be read, or its form is wrong`).test(said(r.trust));
const MORE = (v) => ({ ...v, more: 1 });
const respelt = Buffer.from(F.canonical(P.a).replace(/"size":(\d+)/, '"size":$1.0'), 'utf8');
for (const [id, what, proof] of [
  ['D19', 'a damaged proof', CUT],
  ['D20', 'a proof with a field too many', MORE(P.a)],
  ['D21', 'R32: a proof whose size is spelt otherwise', respelt],
]) {
  reading(id, `${what} beside the file, a good one in the package`, () => ({ bundled: withPapers('a', { set: F1, proof: P.a }), file: beside('a', { proof }), seal: 'a' }), 'retired', unread('bonsaiproof'));
  reading(`${id}b`, `${what} alone`, () => ({ bundled: withPapers('a', { set: F1 }), file: beside('a', { proof }), seal: 'a' }), 'proof-unavailable: no-proof', unread('bonsaiproof'));
}
for (const [id, what, set] of [
  ['D22', 'a damaged set', CUT],
  ['D23', 'a set with a field too many', MORE(F1)],
]) {
  reading(id, `${what} beside the file, a good one in the package`, () => ({ bundled: withPapers('a', { set: F1, proof: P.a }), file: beside('a', { set }), seal: 'a' }), 'retired', unread('bonsaiset'));
  reading(`${id}b`, `${what} alone`, () => ({ bundled: withPapers('a', { proof: P.a }), file: beside('a', { set }), seal: 'a' }), 'proof-unavailable: no-frozen-set', unread('bonsaiset'));
}
for (const [id, what, attest] of [
  ['D24', 'a damaged re-attestation', CUT],
  ['D25', 'a re-attestation with a field too many', MORE(A.owner)],
]) {
  reading(id, `${what} beside the file, a good one in the package`, () => ({ bundled: withPapers('e', { set: F1, proof: P.e, attest: A.owner }), file: beside('e', { attest }), seal: 'e' }), 'retired', unread('bonsaireattest'));
  reading(`${id}b`, `${what} alone`, () => ({ bundled: withPapers('e', { set: F1, proof: P.e }), file: beside('e', { attest }), seal: 'e' }), 'revoked: needs-re-attestation', unread('bonsaireattest'));
}

// ── run, then break each guard ────────────────────────────────────────────────────────────────────────────────────────

let failed = 0;
const row = (id, bad, what) => {
  if (bad.length) failed++;
  console.log(`${bad.length ? 'FAIL' : 'PASS'}  ${id} ${what}`);
  for (const b of bad) console.log(`        ${b}`);
};
const wrongIn = async (S, ids) => {
  const wrong = new Map();
  for (const id of ids) {
    if (!CASES.has(id)) throw new Error(`no case ${id}`);
    let r;
    try {
      r = await CASES.get(id)(S);
    } catch (e) {
      r = `${id}: threw ${e.message}`;
    }
    if (r) wrong.set(id, r);
  }
  return wrong;
};
async function load(dir) {
  const url = pathToFileURL(path.join(dir, 'lib', 'ledger-sources.mjs')).href;
  return { ...(await import(url)), url };
}
const S = await load(HERE);
for (const [letter, what] of Object.entries({
  H: 'which pair is held',
  P: 'the pins, and a package that checks itself',
  K: 'the kept file',
  W: 'which ledger answers for a named pot',
  V: 'a vouch and a package’s own list, each beside nothing of ours, our pin and our pair',
  N: 'a copy of the garden that is running here, and what this lib finds by itself',
  X: 'what our own ledger can say about another garden’s key',
  S: 'the site',
  D: 'a set, a proof and a re-attestation',
})) {
  const ids = [...CASES.keys()].filter((id) => id.startsWith(letter));
  row(letter, [...(await wrongIn(S, ids)).values()], `${ids.length} cases: ${what}`);
}

const MUTANTS = [
  ['a bad pair does not open today’s path', 'return passed.size ? { stop: bad()[0], ran: ranOut(inOrder, passed), held, certificates, notes: notes() } : null;', 'return null;', ['H9', 'H10', 'H13', 'H17', 'H43']],
  ['W11: a checkout has its own place', 'PACKAGED ? path.dirname(SIGN_HOME) : SIGN_HOME', 'path.dirname(SIGN_HOME)', ['H70']],
  ['W11: and a package another', 'PACKAGED ? path.dirname(SIGN_HOME) : SIGN_HOME', 'SIGN_HOME', ['H71', 'H72']],
  ['W11: the garden’s copy is looked for', 'ownDir === undefined ? ownCopy() : { dir: ownDir }', '{ dir: ownDir ?? null }', ['H73']],
  ['W13: only beside a garden.json', "if (isFile(path.join(root, 'garden.json'))) return", 'return', ['H74', 'H75', 'H79', 'H80']],
  ['W13: a note also when nothing else is found', 'return lies ? { notes: unasked } : null;', 'return null;', ['H74', 'H79', 'H80', 'H81']],
  ['W13: but only where a pair lies', 'return lies ? { notes: unasked } : null;', 'return notAsked ? { notes: unasked } : null;', ['H82']],
  ['W13: a note alone is no pair', 'ours && !ours.stop && handed(ours) ?', 'ours && !ours.stop ?', ['H83']],
  ['W13: the note is said', "  notes.push(...unasked);\n", '', ['H75']],
  ['W13: and beside a stop', 'notes: unasked };', 'notes: [] };', ['H76']],
  ['W13: not beside a pair named by hand', 'notAsked && !hand ? [notAsked]', 'notAsked ? [notAsked]', ['H77']],
  ['W12: our pot goes by the usual order', 'return releasePin || strays ? ours : held;', 'return null;', ['W1', 'W3']],
  ['W12: with its own folder in it', 'if (hasOwn) return gather(', 'if (false) return gather(', ['W2']],
  ['W26: beside our own garden’s copy too', 'gather({ own, beside: beside ?? running, ...(clear', 'gather({ own, beside: running, ...(clear', ['N32', 'N33']],
  ['W12: under the pin of the garden it names', '...(clear ? { of: named } : {})', '', ['N12']],
  ['W29: a pair of another garden than its folder’s is never ours', 'const ours = itsOwn ?', 'const ours = held?.stop && itsOwn ?', ['N13', 'N16']],
  ['W19: a contradiction drops no stop', 'const ours = itsOwn ?', 'const ours = strays || itsOwn ?', ['V35', 'V36']],
  ['W29: under no name, not the asked one alone', 'const strays = !releasePin && isStray(', 'const strays = !releasePin && running && isStray(', ['N16']],
  ['our garden.json keeps the stop its folder caused', '(isId(found.garden) ? found.garden !== releasePin.garden : running', '((isId(found.garden) && found.garden !== releasePin.garden) || running', ['N20', 'V57']],
  ['W27: nor is it left out as ours', 'found.garden === skip && [null, skip].includes(claimed(there)) ?', 'found.garden === skip ?', ['V51']],
  ['W22: one document alone may be passed over too', '!says && !both(own) &&', '!says && !own &&', ['V52']],
  ['W19: the named garden’s own folder is not ours, for a key list', 'running || silent()', 'silent()', ['N15']],
  ['W19: one document alone does not say nothing', 'const silentPair = () => both(there) &&', 'const silentPair = () => !!there &&', ['V53']],
  ['W28: a copy says it by its pair too', 'const copyOf = clear ? named : claimed(', 'const copyOf = named; void (', ['N32']],
  ['W28: and what is no id names no garden', 'const copyOf = clear ? named : claimed(', 'const copyOf = named ?? claimed(', ['N31']],
  ['W29: a garden.json that names no garden contradicts nothing', 'isId(says) && isId(pairOf) && says !== pairOf', 'isId(pairOf) && says !== pairOf', ['N27']],
  ['our own folder with nothing readable in it is still ours', '[null, skip].includes(claimed(there))', 'claimed(there) === skip', ['V59']],
  ['W26: beside another garden’s copy', '...OF_ANOTHER, own, beside, of: named });', '...OF_ANOTHER, own, of: named });', ['N1a', 'N1b', 'N2a', 'N3a', 'N4a', 'V30', 'V31', 'V47', 'V48']],
  ['W26: only when it is the running garden', 'const beside = isRunning(copyOf) && !(', 'const beside = !!found.dir && !(', ['N6']],
  ['W26: one folder is asked once', 'const beside = isRunning(copyOf) && !(own && sameFolder(own, found.dir)) ?', 'const beside = isRunning(copyOf) ?', ['N8']],
  ['W26: its sets and proofs too', '[byHand, bundled, own, beside]', '[byHand, bundled, own]', ['N9']],
  ['W27: the id of the pair counts', '[found.garden, pairOf].includes(id)', 'found.garden === id', ['N4a', 'V47', 'V48']],
  ['W27: and the one in garden.json', '[found.garden, pairOf].includes(id)', 'pairOf === id', ['V50']],
  ['W27: a stop that folder caused is not ours', ': running && named !== releasePin.garden) ||', ': false) ||', ['N4a']],
  ['a garden.json that names no garden may be ours', '(isId(found.garden) ? found.garden !== releasePin.garden : running && named !== releasePin.garden) ||', '(isId(found.garden) && found.garden === releasePin.garden ? false : true) ||', ['V44']],
  ['a vouch waits for our own stop', 'if (vouch && (ran || !ours?.stop)) {', 'if (vouch) {', ['V45']],
  ['the folder of kept files must open', "if (err.code !== 'ENOENT') return", 'if (false) return', ['V46']],
  ['one stopped pair stops the vouch', 'if (stopped) return stopped;', '', ['V43']],
  ['a vouch’s answer is remembered as its own', "|${opts.vouch ?? ''}`;", '`;', ['N11']],
  ['W22: a document alone is read', "if (PAIR.some((n, i) => source[n] && (!docs[i]", "if (PAIR.some((n, i) => (!docs[i]", ['V39', 'V40']],
  ['W22: that garden’s folder is not ours', ' || saysHers\n', '\n', ['V39', 'V40']],
  ['W22: but ours stays ours', ' && (there.certificate ?? there.ledger).garden !== releasePin?.garden;', ';', ['V49']],
  ['W22: with a kept pair of its garden it is asked', 'listsRoot(own, root) || ids.has(theirs);', 'listsRoot(own, root);', ['V41']],
  ['W22: one alone cannot say it is another garden’s', '(says || !both(own))', '(says || !own)', ['V42']],
  ['W24: a folder is no garden.json', 'return fs.statSync(p).isFile();', 'return !!fs.statSync(p);', ['N10']],
  ['W25: a contradiction stops beside a good pair by hand', 'if (found?.stop && (found.fatal || !hand))', 'if (found?.stop && !hand)', ['H90', 'H91']],
  ['W12: another garden’s pot is told from ours', 'const another = clear && (pair ? !speaksFor(pair, named, null) : named !== releasePin?.garden);', 'const another = false;', ['W4', 'W7']],
  ['W12: our keys are ours in any pot', 'if (pair && listsIt(named)) return ours;', '', ['W5', 'W6', 'X1b', 'X2b', 'X4']],
  ['W12: its own pair is not passed over', 'return gather({ ...OF_ANOTHER, own, beside, of: named });', 'return null;', ['W7', 'W8', 'W9', 'W10', 'W11']],
  ['W12: nor is a kept pair of that garden', 'return gather({ ...OF_ANOTHER, own, beside', 'return hasOwn && gather({ ...OF_ANOTHER, own, beside', ['W14', 'W15', 'W16']],
  ['W12: the pin is that garden’s', 'const garden = of ?? releasePin', 'const garden = releasePin', ['W10']],
  ['W12: under our broken ledger nothing is judged', 'if (ours?.stop && !ran) return ours;', '', ['W12', 'X5', 'X6', 'X7', 'X8']],
  ['W19: a vouch’s kept pairs are looked for', 'if (listsRoot(pair, root)) ids.add(id);', '', ['V2', 'V3', 'V4', 'V5', 'V7', 'V8', 'V11', 'V16']],
  ['W19: a root that has ended still names its garden', "e.role === 'garden-root' && e.fp === root", "e.role === 'garden-root' && e.status === 'active' && e.fp === root", ['V7', 'V8']],
  ['W19: another garden’s kept pair is left alone', 'if (listsRoot(pair, root)) ids.add(id);', 'ids.add(id);', ['V15']],
  ['W19: a kept file that cannot say it stops', 'if (!pair) return { stop: keptDamaged(source.problem ?? `${source.where} is damaged`) };', 'if (!pair) continue;', ['V13']],
  ['W19: nor one in a later version', 'if (inLaterVersion(source)) return { stop: tooNew(source) };', '', ['V14']],
  ['W19: the vouch’s own pin file counts', 'vouch && !byGarden.problem && !byGarden.root ? rootInVouchPin(home, vouch) : byGarden', 'byGarden', ['V8', 'V9', 'V12']],
  ['W19: after the garden’s', 'vouch && !byGarden.problem && !byGarden.root ?', 'vouch ?', ['V10']],
  ['W19: it says its root inside too', "typeof doc !== 'object' || doc.root !== root) return", "typeof doc !== 'object') return", ['V12']],
  ['W19: every pair found is asked', 'return { ...first, also, of: named };', 'return { ...first, of: named };', ['V16', 'V38']],
  ['W19: our own keys stay ours', 'if (pair && listsIt(vouch)) trusts.unshift(ours);', '', ['V18', 'X1b', 'X2b', 'X4']],
  ['W31: one that has run out says whose keys it lists', 'ran: ranOut(inOrder, passed), ', '', ['X1a', 'X1c', 'X1d', 'X1g', 'X2a', 'X2c', 'X2d', 'X2g']],
  ['W31: only one that has run out', "|| passed.get(there[0]).status !== 'lapsed') return null;", ') return null;', ['X5', 'X6', 'X7', 'X8']],
  ['W31: the first bad one gives the word, and it alone', 'if (!there[0]?.ledger || passed.get(there[0])', "if (!there.some((s) => passed.get(s).status === 'lapsed')) return null; if (false && passed.get(there[0])", ['X8']],
  ['W31: every one that can be read is asked for the key', 'all: there.filter(listing) };', 'all: [there[0]] };', ['X4']],
  ['W31: one that cannot be read is not', 'all: there.filter(listing) };', 'all: there };', ['X1g', 'X2g']],
  ['W31: for a vouch too', 'if (vouch && (ran || !ours?.stop)) {', 'if (vouch && !ours?.stop) {', ['X1a', 'X1d']],
  ['W31: a stop is not handed on where today’s check is due', 'const rest = ran ? { notes: ours.notes } : ours;', 'const rest = ours;', ['X1a']],
  ['W31: another garden’s folder does not stop our pot', 'return releasePin || strays ? ours : held;', 'return held;', ['X9a1', 'X9a2', 'X9b1', 'X9b2', 'X9c1', 'X9c2']],
  ['W31: without our pin the stop stays', 'return releasePin || strays ? ours : held;', 'return ours;', ['X12b']],
  ['W29: a pair in a folder that names another garden has no say', 'return releasePin || strays ? ours : held;', 'return releasePin ? ours : held;', ['X22']],
  ['W29: and it is not kept', ' && !(ownDir === undefined && !releasePin && held.where === own && isStray(foundGarden().garden, claimed(held)))', '', ['X22']],
  ['W32: ours that does not stand stops every key', 'if (fallen) return fallen;\n  if (ours', 'if (ours', ['X15b', 'X16b', 'X18b', 'X19b']],
  ['W32: for a vouch too', 'if (vouch && fallen) return fallen;', '', ['X15b', 'X16b', 'X18b', 'X19b']],
  ['W32: only once it is known which garden is ours', 'no && (releasePin || (!pair.ledger && !itsOwn) || stopsHere || gather({ own: null })) ?', 'no ?', ['X21']],
  ['W32: as a stop, not as a pair that may be passed over', '{ stop: no, notes: ours.notes } : null;', 'ours : null;', ['X15b', 'X18b', 'X19b']],
  ['W32: half a pair is not judged', "if (!pair.ledger) return stopWith('ledger-missing',", "if (false) return stopWith('ledger-missing',", ['X15a', 'X15b', 'X16a']],
  ['W32: one that has only run out is no such stop', "['ledger-accepted', 'lapsed'].includes(v.verdict) ? null", "['ledger-accepted'].includes(v.verdict) ? null", ['X27']],
  ['W32: a contradiction in her folder is ours', 'held.contradicts && (releasePin || apart())', 'held.contradicts && apart()', ['X17a', 'X17b']],
  ['W39: without our pin too', 'held.contradicts && (releasePin || apart())', 'held.contradicts && releasePin', ['X48ax1', 'X48by1', 'X48bo1', 'X50ur']],
  ['W39: but not for a key that neither lists', 'held.contradicts && (releasePin || apart())', 'held.contradicts', ['X49ax', 'X49by']],
  ['W39: one that only the bundled one lists', ' || speaksFor(gather({ own: null }) ?? {}, named, fp)', '', ['X48ax1', 'X48by1']],
  ['W39: a pair that cannot be read lists nothing', 'const listsKey = (pair, fp) => !!pair && ', 'const listsKey = (pair, fp) => ', ['X52x1', 'X52y2', 'X52z1']],
  ['W39: a fingerprint is no garden’s id', '!clear || listsKey(there, fp)', 'listsKey(there, fp)', ['X51']],
  ['W39: there, a pot that names none and holds any pair', '(!clear && hasOwn) || ', '', ['X53nd1', 'X53nh3', 'X53na1', 'X53oa3']],
  ['W39: there, only a pot that holds one', '!clear && hasOwn', '!clear', ['X54n', 'X54o', 'X54n1', 'X54o1']],
  ['W39: there, only a pot that names none', '!clear && hasOwn', 'hasOwn', ['X54y']],
  ['W39: in a third garden’s folder, for a pot of ours', 'named === pairOf && listsKey(there, fp)', 'false', ['X50ur']],
  ['W32: our certificate alone in her folder is lifted', 'strayed || (!!releasePin && notOurs && !!held && !held.ledger)', 'strayed', ['X20']],
  ['W33: without our pin too', 'const running = !itsOwn && found.dir', 'const running = releasePin && !itsOwn && found.dir', ['X281a', 'X281b', 'X282a', 'X282b', 'X291a', 'X291b', 'X292a', 'X292b']],
  ['W34: a kept pair says whose key it is only where a pair is not whole', 'given(certificate) && given(ledger) ? null : seen', 'seen', ['X36x', 'X36y', 'X36z'], 'ledger-verdict.mjs'],
  ['W34: and there it does', 'given(certificate) && given(ledger) ? null : seen', 'null', ['X37'], 'ledger-verdict.mjs'],
  ['W35: a certificate alone stops, whatever was shipped', '(!pair.ledger && !itsOwn) || stopsHere || ', '', ['X30c1x', 'X30c1z']],
  ['W37: a kept pair lifts no stop of the running folder', ' || stopsHere || ', ' || ', ['X32a1xk', 'X32a2yk', 'X32b3zk', 'X32b4xk']],
  ['W37: a whole pair there that lists the key stops too', '!!fromDir(\'\', found.dir) && !silentPair()', '!!fromDir(\'\', found.dir) && !both(there)', ['X32a4xk', 'X32b4zk']],
  ['W37: one that lists other keys does not', '&& !!fromDir(\'\', found.dir) && !silentPair()', '&& !!fromDir(\'\', found.dir)', ['X33ax', 'X33bz']],
  ['W38: anything less than a whole pair there stops', "(both(there) && !(listsKey(there, fp) && held && !held.stop && handed(held) && falls(held)))", 'true', ['X30c1x', 'X30c2y', 'X401x', 'X413y', 'X43x']],
  ['W38: a whole pair there has no say', "(both(there) && !(listsKey(there, fp) && held && !held.stop && handed(held) && falls(held)))", 'false', ['X45n', 'N16', 'X351d2']],
  ['W38: one that does not stand stops the keys it lists', ' && !(listsKey(there, fp) && held && !held.stop && handed(held) && falls(held))', '', ['X44xk', 'X44nk']],
  ['W38: a pot that names that garden asks hers', 'strays && (running || ', 'strays && (', ['X42n']],
  ['W33: the running folder is asked', 'beside: beside ?? running,', 'beside,', ['X231a', 'X231b', 'X231c', 'X232a', 'X241c', 'X251c']],
  ['W28: a fingerprint in a folder is no vouch', 'const vouch = !dir && F.isFp(named)', 'const vouch = F.isFp(named)', ['N30']],
  ['W19: the found folder, for a vouch', 'if (folder && !passed && (says || !both(own))) ids.add(theirs);', '', ['V20', 'V21', 'V24', 'V28']],
  ['W19: only when it lists the root', '(says || !both(own))', 'true', ['V23']],
  ['W19: a kept pair says which garden a damaged folder is of', '(ids.size > 0 || kept.includes(theirs))', '(ids.size > 0)', ['V26']],
  ['W19: so does one of the vouch’s garden', '(ids.size > 0 || kept.includes(theirs))', 'kept.includes(theirs)', ['V29']],
  ['W19: and both are said', 'const notes = passed\n', 'const notes = false\n', ['V26', 'V29']],
  ['W19: a folder that may be ours and lists the key, for a vouch', '!there || !listsKey(there, fp) || listsRoot(there, vouch)', 'true', ['V27']],
  ['W19: one that does not list it says nothing', '!there || !listsKey(there, fp) || listsRoot(there, vouch)', '!there || listsRoot(there, vouch)', ['V23']],
  ['W19: the same for a key list', 'both(there) && !listsKey(there, fp);', 'both(there);', ['V34']],
  ['W19: nothing said, for a key list', 'running || silent()', 'running', ['V33']],
  ['W19: one that cannot be read stops a key list', 'const silentPair = () => both(there) &&', 'const silentPair = () => !there || both(there) &&', ['V35', 'V36']],
  ['W19: a damaged kept file of that garden is not passed over', ' && !fs.existsSync(keptFile(home, there.certificate.garden))', '', ['V37']],
  ['W19: our own folder is in our pair already', 'found.garden === skip && [null, skip].includes(claimed(there)) ?', 'false ?', ['V25']],
  ['W19: a stop another garden’s folder caused is not ours', 'const ours = itsOwn ?', 'const ours = !held?.stop && itsOwn ?', ['V21', 'V22', 'V23', 'V31', 'V32', 'V33']],
  ['W20: whole pairs are compared first', '[...inOrder.filter((x) => !lone(x)), ...inOrder.filter(lone)]', 'inOrder', ['H27']],
  ['W16: a certificate alone hides no bad pair', 'if (held && (held.ledger || !passed.size)) return', 'if (held) return', ['H46', 'H47']],
  ['a pair by hand is held against a certificate alone', '{ stop: bad()[0], ran: ranOut(inOrder, passed), held, certificates, notes: notes() }', '{ stop: bad()[0], notes: notes() }', ['H55']],
  ['by hand, a later version goes before a contradiction', 'if (hand && inLaterVersion(hand)) return', 'if (hand && !sources.length && inLaterVersion(hand)) return', ['H49']],
  ['W10: a lost pair stops', 'if (!shipsPair) return lies ?', 'return lies ?', ['H60']],
  ['W10: a pin alone does not', 'if (!shipsPair) return lies ?', 'if (!releasePin) return lies ?', ['H1', 'P9']],
  ['W10: a missing one is said', 'shipsPair && bundled && !shipped ?', 'false ?', ['H61']],
  ['a contradiction stops', "const why = `two key ledgers,", 'continue; const why = `two key ledgers,', ['H8']],
  ['older is no contradiction', '...alike, seen: docs(s) })) continue;', '...alike, seen: docs(s) }) && false) continue;', ['H5', 'H7', 'H22', 'H26', 'H52']],
  ['of a mixed pair only the certificate is older or newer', "{ kind: 'certificate', ledger: null }", "{ kind: 'certificate' }", ['H26']],
  ['by hand, a bad package is still said', 'if (found?.stop && (found.fatal || !hand))', 'if (hand && found?.stop) found.notes.shift(); if (found?.stop && (found.fatal || !hand))', ['H33']],
  ['newer takes its place', 'held = s.ledger ? s : { ...s, ledger: held.ledger, mixed: true };', '', ['H4', 'H6', 'H19', 'K2']],
  ['a certificate alone is judged with the ledger held', 'if (accepted({ ...docs(s), kind: byLedger', 'if (s.ledger && accepted({ ...docs(s), kind: byLedger', ['H19']],
  ['the kept file’s own signatures', 'accepted({ ...docs(s), ...onItsOwn(s) });', 'true;', ['H15']],
  ['the kept file’s garden', 'c.certificate.garden === ctx.garden &&', '', ['H16']],
  ['W9: the note on a damaged kept file', "s.name === 'kept' ? keptDamaged(s.problem) : stopWith('ledger-damaged', s.problem)", "stopWith('ledger-damaged', s.problem)", ['K10']],
  ['its own pin and dates left aside', 'accepted({ ...docs(s), ...onItsOwn(s) });', 'accepted(docs(s));', ['H22', 'H51', 'H56']],
  ['a kept pair in a later version stops', "if (s.name === 'kept') return { stop: tooNew(s), fatal: true, notes: notes() };", '', ['H40', 'H41']],
  ['a later version is told from damage', "return n !== undefined && n !== '1';", 'return false;', ['H40', 'H41', 'H43', 'H44']],
  ['by hand, the garden’s copy is not asked', '...(hand ? [] : [', '...(false ? [] : [', ['H30']],
  ['by hand, an older one is refused', 'ledger: hand.ledger, seen: seenOf(newer ?? wholes?.held ?? held) }', 'ledger: hand.ledger, seen: null }', ['H31', 'H86']],
  ['W20: by hand, what is bad in itself says so', 'const badItself = handPair && !stands(seenOf(wholes?.held));', 'const badItself = false;', ['H84', 'H92']],
  ['a certificate alone by hand is not judged by a ledger', 'const handPair = hand && !lone(hand);', 'const handPair = hand;', ['H87', 'H89']],
  ['W20: by hand, a certificate alone still counts', 'seenOf(newer ?? wholes?.held ?? held)', 'seenOf(wholes?.held ?? held)', ['H86']],
  ['by hand, nothing is kept', '  if (hand) return trust;\n', '  if (hand) { keepPair(hand, ctx, home); return trust; }\n', ['K3']],
  ['the pin file and the release', 'if (file.root && releasePin && file.root !== releasePin.root)', 'if (false)', ['P3']],
  ['W16: the pins are compared before any pair', "if (pinsConflict(pins, garden, ctx.at)) return", 'if (false) return', ['P17']],
  ['W16: the pin file is asked first', "if (file.problem) return stopped(stopWith('pin-file', file.problem));", '', ['P18', 'P19']],
  ['W16: the kept file gives the word', '[fromKept(home, garden), ...near]', '[...near, fromKept(home, garden)]', ['H24']],
  ['W16: a file that cannot be opened is damage', 'const problem = certificate?.problem ?? ledger?.problem ?? null;', 'const problem = null;', ['H25']],
  ['W16: a later version by hand is said', 'if (hand && inLaterVersion(hand)) return stopped(tooNew(hand));', '', ['H45']],
  ['the pin file’s garden', 'if (doc.garden !== garden) return', 'if (false) return', ['P5']],
  ['a root written badly stops', 'if (!F.isFp(doc.root)) return', 'if (!F.isFp(doc.root)) return { root: null, file }; if (false) return', ['P7']],
  ['a package’s own pin is not enough', 'if (selfCheck && !file.root &&', 'if (false &&', ['P10', 'P13']],
  ['the site’s pin counts from outside', '&& !pinnedBySite(trust.certificate, ctx))', ')', ['P12']],
  ['no fixture pin in production', "if (mode !== 'test') noFixture(releasePin?.garden,", 'if (false) noFixture(releasePin?.garden,', ['P15']],
  ['no kept fixture pair in production', "if (ctx.mode !== 'test') noFixture(", 'if (false) noFixture(', ['P16']],
  ['a clock handed over keeps nothing', 'at === undefined && mode === undefined &&', '', ['K4']],
  ['the name is built from a ULID only', "if (!ULID.test(garden ?? '') || garden === FIXTURE_GARDEN || ctx.mode === 'test') return null;", '', ['K5']],
  ['read again before writing', 'if (now?.held !== pair || !now.kept) return null;', '', ['K6', 'K7', 'K10']],
  ['a held lock is not taken', "if (err.code !== 'EEXIST') throw err;", "if (err.code === 'EEXIST') break;", ['K8']],
  ['the site’s pair has both shapes', 'if (!c || !l || F.certificateProblem(c) || F.ledgerProblem(l)) return null;', 'if (!c || !l) return null;', ['S4']],
  ['the moment of a change', 'first && !first.fits ? await both(true) : first', 'first', ['S5']],
  ['the first good one, not the first', "if (worth === 'good') return paper;", 'return paper;', ['D4', 'D8', 'D12']],
  ['one that fails counts when alone', "if (worth === 'fails') spare ??= paper;", '', ['D5', 'D9', 'D13']],
  ['one for something else was not found', "IS_ANOTHER.includes(reason) ? 'another' :", '', ['D6', 'D7']],
  ['a re-attestation names this leaf', "if (!doc.attestation.leaves.includes(mine)) return { worth: 'another' };", '', ['D14']],
  ['W18: a set or a proof in a wrong form was not found', "UNREAD.includes(reason) ? 'unread' :", '', ['D20', 'D20b', 'D22', 'D22b', 'D23', 'D23b']],
  ['W18: it does not count as one that fails', "UNREAD.includes(reason) ? 'unread' :", "UNREAD.includes(reason) ? 'fails' :", ['D20b', 'D22b', 'D23b']],
  ['W18: a re-attestation in a wrong form was not found', "if (!doc || F.reattestationProblem(doc)) return { worth: 'unread' };", "if (!doc || F.reattestationProblem(doc)) return { worth: 'fails', paper: { attestation: bytes, frozen: null, proof: null } };", ['D24b', 'D25b']],
  ['R32: a proof file has one spelling', 'const paper = F.readDocument(bytes);', "let paper = null; try { paper = JSON.parse(bytes.toString('utf8')); } catch {}", ['D21', 'D21b']],
  ['its own set and proof are looked for', 'own = yield* papersFor(', 'if (false) own = yield* papersFor(', ['D15']],
];
if (!process.argv.includes('--no-mutants')) {
  const bad = [];
  for (const [what, text, other, ids, file = 'ledger-sources.mjs'] of chosen(MUTANTS)) {
    const source = fs.readFileSync(path.join(HERE, 'lib', file), 'utf8');
    if (source.split(text).length !== 2) {
      bad.push(`${what}: its text is there ${source.split(text).length - 1} times`);
      continue;
    }
    const dir = folder();
    fs.cpSync(path.join(HERE, 'lib'), path.join(dir, 'lib'), { recursive: true });
    fs.copyFileSync(path.join(HERE, 'seal-policy.json'), path.join(dir, 'seal-policy.json'));
    fs.writeFileSync(path.join(dir, 'lib', file), source.replace(text, () => other));
    const wrong = await wrongIn(await load(dir), ids);
    const alive = ids.filter((id) => !wrong.has(id));
    if (alive.length) bad.push(`${what}: ${alive.join(', ')} stayed green`);
  }
  if (!chosen(MUTANTS).length) bad.push(`no guard is named ${WHICH}`);
  row('M', bad, `${chosen(MUTANTS).length} guards, each broken alone and seen by its own cases`);
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exitCode = failed ? 1 : 0;
