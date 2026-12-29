// ---
// id: 01MAP8XTZY33S2BE6RD4J6DER9
// title: key-v2-vectors — the shared test vectors every key v2 verifier must pass (C1), made from the fixture keys alone
// type: script
// tended-by: baisai
// created: 2026-12-25
// updated: 2026-12-28
// ---
//
// key-v2-vectors.mjs — makes fixtures/key-v2-vectors.json, the one file of signed ledgers, epochs, frozen sets, seals and
// counter-signed releases that every verifier of key architecture v2 must answer the same way (core
// rituals/specs/spec-key-architecture-v2.md §5, item 1: "Shared test vectors first"). The verifiers are at least five
// (core's sign library, the runtime's Python path, each package's verify-manifest, the site's /verify worker, the gate);
// none is written against this file until Mori-shin has read it (the 1.0 sprint, A2).
//
//   node skills/bonsai-garden-keys/key-v2-vectors.mjs --write   (re)write the fixtures file
//   node skills/bonsai-garden-keys/key-v2-vectors.mjs --check   exit 1 when the committed file is not what this makes (the drift gate)
//   node skills/bonsai-garden-keys/key-v2-vectors.mjs           a summary of what it would write
//
// Deterministic: every key is a fixture key (lib/fixture-keys.mjs, the public test seed), Ed25519 signs deterministically,
// every time is fixed, so the file is the same bytes on every machine. Every vector names the reserved fixture garden, so a
// verifier in production mode refuses all of them by name (case P1); the vectors are run in test mode. A case whose answer
// waits for a ruling carries `open`, the question itself, and is not to be built against until it is answered.
//
// Every case names what the verifier holds: the pins it trusts (`pins`), its clock (`at`), the certificate and ledger it
// accepted last (`seen`), and the documents it was handed. `want` is the whole verdict object, null where a field does not apply.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FIXTURE_GARDEN_ID, FIXTURE_INFO, fixtureKey } from './lib/fixture-keys.mjs';
import * as L from './lib/key-ledger.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const OUT = path.join(HERE, 'fixtures', 'key-v2-vectors.json');

// ── the fixture garden's principals and its timeline (invented; 2030, so no real date is suggested) ──────────────────
const T = {
  e1from: '2030-01-01T00:00:00Z',
  since: '2030-03-01T00:00:00Z', // gamma's key is revoked from here: the exposure
  certified: '2030-05-01T00:00:00Z', // the root signs its certificate; nothing has rotated
  hold: '2030-06-01T08:00:00Z', // the signing hold: old keys end here, new ones begin here
  built: '2030-06-01T11:00:00Z', // the frozen set is built, signing held
  opened: '2030-06-01T12:00:00Z', // the ledger that opens epoch 2
  release: '2030-06-02T09:00:00Z',
  after: '2030-07-01T00:00:00Z', // a verifier's clock under the first ledger
  lost: '2030-08-01T00:00:00Z', // beta's second key is lost: an ordinary ledger, by the person key alone
  lostSet: '2030-08-02T00:00:00Z', // a set for that one key, and the ledger that names it
  recertified: '2030-09-01T00:00:00Z', // a new certificate: the site's first answer key retires
  later: '2030-09-15T00:00:00Z', // a verifier's clock under the last ledger
  openedEnds: '2030-11-28T12:00:00Z', // 180 days after `opened`
  tooLate: '2030-11-28T12:00:00Z', // the instant the first ledger ends: it no longer counts
  between: '2030-12-15T00:00:00Z', // the first ledger has run out, the fourth has not
  laterEnds: '2031-01-28T00:00:00Z',
  certifiedEnds: '2035-05-01T00:00:00Z',
  muchTooLate: '2035-05-01T00:00:00Z',
};
const daysAfter = (t, days, seconds = 0) => new Date(Date.parse(t) + (days * 86400 + seconds) * 1000).toISOString().replace('.000Z', 'Z');
const K = Object.fromEntries(
  [
    ['root1', 'garden-root@e1'],
    ['gardener1', 'gardener@e1'],
    ['alpha1', 'kin:alpha@e1'],
    ['beta1', 'kin:beta@e1'],
    ['gamma1', 'kin:gamma@e1'],
    ['delta1', 'kin:delta@e1'],
    ['root2', 'garden-root@e2'],
    ['person', 'gardener@e2'],
    ['alpha2', 'kin:alpha@e2'],
    ['beta2', 'kin:beta@e2'],
    ['beta3', 'kin:beta@e2#2'],
    ['gamma2', 'kin:gamma@e2'],
    ['delta2', 'kin:delta@e2'],
    ['friend', 'principal:friend@e2'],
    ['person2', 'gardener@e2#2'],
    ['delta3', 'kin:delta@e2#2'],
    ['verifier1', 'site-verifier@1'],
    ['verifier2', 'site-verifier@2'],
    ['verifier3', 'site-verifier@3'],
    ['recovery', 'recovery@e2'],
    ['stranger', 'kin:stranger'],
    ['strangerRoot', 'garden-root:stranger'],
    ['strangerPerson', 'gardener:stranger'],
    ['root3', 'garden-root@e2#2'],
    ['gamma1b', 'kin:gamma@e1#2'],
  ].map(([k, label]) => [k, fixtureKey(label)]),
);

const byFp = (a, b) => (a.fp < b.fp ? -1 : 1);
const sigOf = (role, k, bytes) => ({ role, fp: K[k].fingerprint, sig: L.signWith(K[k].privateKey, bytes) });
const signed = (name, format) => (body, signers) => {
  const bytes = L.signedBytes(format, body);
  return { [name]: body, signatures: signers.map(([role, k]) => sigOf(role, k, bytes)) };
};
const signCertificate = signed('certificate', L.CERTIFICATE_FORMAT);
const signLedger = signed('ledger', L.LEDGER_FORMAT);
const signFrozen = signed('set', L.FROZEN_FORMAT);
const ROOT = [['garden-root', 'root2']];
const PERSON = [['person', 'person']];
const BOTH = [...ROOT, ...PERSON];

/** A certificate's entry. */
const office = (k, holder, role, status = 'active', extra = {}) => ({
  fp: K[k].fingerprint,
  pk: K[k].publicKeyHex,
  holder,
  role,
  status,
  from: T.certified,
  until: null,
  since: null,
  ...extra,
  successor: extra.successor ? K[extra.successor].fingerprint : null,
});
/** A ledger's entry. */
const entry = (k, holder, role, epoch, status, extra = {}) => ({
  ...office(k, holder, role, status, { from: epoch === 1 ? T.e1from : T.hold, ...extra }),
  epoch,
  frozen: extra.frozen ?? null,
  bond: extra.bond ?? false,
});

// ── the root certificate: signed offline, once in about five years ───────────────────────────────────────────────────
const C1body = {
  format: L.CERTIFICATE_FORMAT,
  garden: FIXTURE_GARDEN_ID,
  seq: 1,
  issued: T.certified,
  expires: T.certifiedEnds,
  previous: null,
  keys: [
    office('root2', 'garden', 'garden-root'),
    office('person', 'gardener', 'person'),
    office('verifier1', 'site', 'verifier'),
    office('verifier2', 'site', 'verifier'),
    office('recovery', 'garden', 'recovery'),
  ].sort(byFp),
};
const C1 = signCertificate(C1body, ROOT);
const C2body = {
  ...C1body,
  seq: 2,
  issued: T.recertified,
  previous: L.certificateHash(C1),
  keys: [
    office('root2', 'garden', 'garden-root'),
    office('person', 'gardener', 'person'),
    office('verifier1', 'site', 'verifier', 'retired', { until: T.recertified, successor: 'verifier2' }),
    office('verifier2', 'site', 'verifier'),
    office('verifier3', 'site', 'verifier', 'active', { from: T.recertified }),
    office('recovery', 'garden', 'recovery'),
  ].sort(byFp),
};
const C2 = signCertificate(C2body, ROOT);
const strangerCertificate = signCertificate(
  { ...C1body, keys: [office('strangerRoot', 'garden', 'garden-root'), office('strangerPerson', 'gardener', 'person')].sort(byFp) },
  [['garden-root', 'strangerRoot']],
);
const CERTIFICATES = {
  C1,
  C1_unsigned: signCertificate(C1body, []),
  C1_byPerson: signCertificate(C1body, [['garden-root', 'person']]),
  C1_tampered: (() => {
    const c = structuredClone(C1);
    c.certificate.keys.find((e) => e.role === 'person').holder = 'someone';
    return c;
  })(),
  C1_noAnswerKey: signCertificate({ ...C1body, keys: C1body.keys.filter((e) => e.role !== 'verifier') }, ROOT),
  C1_fork: signCertificate({ ...C1body, issued: T.hold }, ROOT),
  C2,
  // the person key was stolen: the root names a new one
  C2_newPerson: signCertificate({ ...C2body, keys: C1body.keys.map((e) => (e.role === 'person' ? office('person2', 'gardener', 'person', 'active', { from: T.recertified }) : e)).sort(byFp) }, ROOT),
  C2_unchained: signCertificate({ ...C2body, previous: L.certificateHash(strangerCertificate) }, ROOT),
  C2_revoked: signCertificate(
    {
      ...C2body,
      keys: C2body.keys.map((e) => (e.fp === K.verifier1.fingerprint ? { ...e, status: 'revoked', since: T.lost } : e)),
    },
    ROOT,
  ),
  stranger: strangerCertificate,
  C1_elsewhere: signCertificate({ ...C1body, garden: 'another-garden' }, ROOT), // a garden that is not the reserved one, for production mode
  C1_elsewhereNumberless: signCertificate({ ...C1body, garden: 'another-garden', seq: 0 }, ROOT), // the same, malformed: numbers start at 1
};

// ── seals (real seal v2, made with fixture keys) over small fixture files ────────────────────────────────────────────
/** One name in two spellings that look alike (R40): the accented letter as one character, and as a letter with an accent after it. */
const ACCENT = { one: 'andr\u00e9', two: 'andre\u0301' };
const FILES = {
  a: 'alpha wrote this before the cutover.\n',
  b: 'this was written after the cutover, with a new key.\n',
  c: 'someone with alpha\u2019s old key wrote this after the cutover.\n',
  d: 'gamma wrote this before the exposure.\n',
  e: 'gamma\u2019s old key signed this inside the exposure window.\n',
  f: 'gamma\u2019s old key signed this after the cutover.\n',
  g: 'a stranger wrote this.\n',
  h: 'beta\u2019s old key signed this inside the exposure window.\n',
  bChanged: 'this was written after the cutover, with a new key, and changed while its seal was open.\n',
};
const idOf = (file) => `01MAP8Y0${`${file.toUpperCase()}0`.repeat(9)}`;
function seal(k, slug, file, target, timestamp) {
  const s = {
    format: 'bonsaisig/2',
    id: idOf(file),
    signer: slug,
    role: 'owner',
    fingerprint: K[k].fingerprint,
    timestamp,
    algorithm: 'ed25519+blake2b512',
    target,
    'file-hash': L.fileHash(Buffer.from(FILES[file], 'utf8')),
  };
  return { ...s, signature: L.signWith(K[k].privateKey, L.sealPayload(s)) };
}
const newSeal = (k, slug) => seal(k, slug, 'b', 'notes/b.md', '2030-06-05T10:00:00Z');
const S = {
  a: seal('alpha1', 'alpha', 'a', 'notes/a.md', '2030-02-01T10:00:00Z'),
  b: newSeal('alpha2', 'alpha'),
  c: seal('alpha1', 'alpha', 'c', 'notes/c.md', '2030-02-01T10:00:00Z'), // claims a time before the cutover; not in the set
  d: seal('gamma1', 'gamma', 'd', 'notes/d.md', '2030-02-01T10:00:00Z'),
  e: seal('gamma1', 'gamma', 'e', 'notes/e.md', '2030-04-01T10:00:00Z'),
  f: seal('gamma1', 'gamma', 'f', 'notes/f.md', '2030-02-15T10:00:00Z'), // backdated; not in the set
  g: seal('stranger', 'stranger', 'g', 'notes/g.md', '2030-06-05T10:00:00Z'),
  h: seal('beta1', 'beta', 'h', 'notes/h.md', '2030-04-02T10:00:00Z'),
  aMoved: seal('alpha1', 'alpha', 'a', 'elsewhere/a.md', '2030-02-01T10:00:00Z'),
  bAsBeta: newSeal('alpha2', 'beta'), // alpha's key under beta's name
  byStranger: newSeal('stranger', 'alpha'), // a stranger's key under alpha's name
  byGardener: newSeal('person', 'gardener'),
  byVerifier: newSeal('verifier2', 'site'),
  byPrincipal: newSeal('friend', 'friend'),
  byRecovery: newSeal('recovery', 'garden'),
  byCompanion: newSeal('delta2', 'delta'),
  byLost: newSeal('beta2', 'beta'),
  byAccent: newSeal('alpha2', ACCENT.one), // the ledger L1_accent spells the name so
  byAccentSplit: newSeal('alpha2', ACCENT.two), // it looks the same, and is another text
};
// seal v2's open state: the owner says that the file is being worked on. The seal still names the bytes it was made over
S.bOpen = (() => {
  const { signature, ...s } = S.b;
  const open = { reason: 'being edited', closer: 'alpha', 'ruled-by': 'gardener', 'opened-at': '2030-06-06T10:00:00Z', expires: '2030-07-06T10:00:00Z', 'open-hash': L.fileHash(Buffer.from(FILES.bChanged, 'utf8')) };
  return { ...s, open, signature: L.signWith(K.alpha2.privateKey, L.sealPayload({ ...s, open })) };
})();
S.aBadSig = { ...S.a, signature: S.b.signature };

// ── signed statements that are not seals: `bytes` is exactly what was signed, the format line first ──────────────────
const statementOf = (format, body, signers) => {
  const bytes = L.signedBytes(format, body);
  return { bytes: bytes.toString('utf8'), signatures: signers.map((k) => ({ fp: K[k].fingerprint, sig: L.signWith(K[k].privateKey, bytes) })) };
};
const ST = {
  consent: statementOf('bonsai-garden-consent/1', { example: 'alpha consents to a visit, before the cutover' }, ['alpha1']),
  exit: statementOf('bonsai-garden-exit/1', { example: 'alpha leaves for a visit, before the cutover' }, ['alpha1', 'gardener1']),
  late: statementOf('bonsai-garden-consent/1', { example: 'made with alpha\u2019s old key after the cutover' }, ['alpha1']),
  current: statementOf('bonsai-garden-consent/1', { example: 'alpha consents, after the cutover' }, ['alpha2']),
};
// a seal's own signed bytes and signature, handed over as if they were a statement
ST.sealAsStatement = { bytes: L.sealPayload(S.a).toString('utf8'), signatures: [{ fp: S.a.fingerprint, sig: S.a.signature }] };
ST.badSig = { ...ST.current, signatures: [{ fp: K.alpha2.fingerprint, sig: S.b.signature }] };
const signedLine = (text) => ({ bytes: text, signatures: [{ fp: K.alpha2.fingerprint, sig: L.signWith(K.alpha2.privateKey, Buffer.from(text, 'utf8')) }] });
ST.noFormat = signedLine('{"example":"no format line"}');
// a format line is a text, never read as a number, and it begins with the first byte (R39)
ST.numberWithZero = signedLine('bonsai-garden-consent/01\n{"example":"alpha consents, after the cutover"}');
ST.byteOrderMark = signedLine(`\ufeff${ST.current.bytes}`);
const stLeaf = (name, k) => L.statementLeafOf(Buffer.from(ST[name].bytes, 'utf8'), K[k].fingerprint, false);

// ── the frozen sets ─────────────────────────────────────────────────────────────────────────────────────────────────
const LEAVES = L.sortLeaves([
  L.leafOf(S.a, false),
  L.leafOf(S.d, false),
  L.leafOf(S.e, true),
  L.leafOf(S.h, true),
  stLeaf('consent', 'alpha1'),
  stLeaf('exit', 'alpha1'),
  stLeaf('exit', 'gardener1'),
]);
const fps = (...ks) => ks.map((k) => K[k].fingerprint).sort();
const ENDED = fps('root1', 'gardener1', 'alpha1', 'beta1', 'gamma1', 'delta1');
const setBody = (leaves, signers, over = {}) => ({
  format: L.FROZEN_FORMAT,
  garden: FIXTURE_GARDEN_ID,
  size: leaves.length,
  root: L.merkleRoot(leaves),
  signers,
  window: { from: T.since, until: T.hold },
  built: T.built,
  ...over,
});
const F1 = signFrozen(setBody(LEAVES, ENDED), BOTH); // the cutover's: every derived key
const LEAVES_c = L.sortLeaves([...LEAVES, L.leafOf(S.c, false)]);
const LEAVES_lost = L.sortLeaves([L.leafOf(S.byLost, false), L.leafOf(S.c, false)]);
const FROZEN = {
  F1,
  F1_rootOnly: signFrozen(F1.set, ROOT),
  F1_personOnly: signFrozen(F1.set, PERSON),
  F1_oldGardener: signFrozen(F1.set, [...ROOT, ['person', 'gardener1']]),
  F1_loose: { ...F1, signatures: F1.signatures.map((s) => ({ ...s, sig: s.sig.slice(0, 86) })) }, // base64 without its padding
  // as truly signed, and it also holds the forged seal c: no ledger names it
  F1_second: signFrozen(setBody(LEAVES_c, ENDED), BOTH),
  // one lost key's own set, with no window. A builder's mistake put alpha's seal c in it; the set covers beta's key alone
  F2: signFrozen(setBody(LEAVES_lost, fps('beta2'), { window: null, built: T.lostSet }), BOTH),
  F1_windowBack: signFrozen(setBody(LEAVES, ENDED, { window: { from: T.hold, until: T.since } }), BOTH),
  F1_noSigners: signFrozen(setBody(LEAVES, []), BOTH),
  F1_otherGarden: signFrozen(setBody(LEAVES, ENDED, { garden: 'another-garden' }), BOTH), // F1 in all but its garden
};
const SET1 = L.frozenHash(F1);
const SET2 = L.frozenHash(FROZEN.F2);

// ── the ledgers: the one that opens epoch 2, an ordinary one, one that names a set, one under a new certificate ──────
const ended = (k, holder, role, successor, extra = {}) => entry(k, holder, role, 1, 'retired', { until: T.hold, successor, frozen: SET1, ...extra });
const E1 = {
  root1: ended('root1', 'garden', 'garden-root', 'root2'),
  gardener1: ended('gardener1', 'gardener', 'person', 'person'),
  alpha1: ended('alpha1', 'alpha', 'kin', 'alpha2'),
  beta1: ended('beta1', 'beta', 'kin', 'beta2'),
  gamma1: { ...ended('gamma1', 'gamma', 'kin', 'gamma2'), status: 'revoked', since: T.since },
  delta1: ended('delta1', 'delta', 'kin', 'delta2'),
  alpha2: entry('alpha2', 'alpha', 'kin', 2, 'active'),
  beta2: entry('beta2', 'beta', 'kin', 2, 'active'),
  gamma2: entry('gamma2', 'gamma', 'kin', 2, 'active'),
  delta2: entry('delta2', 'delta', 'kin', 2, 'active', { bond: true }), // a companion's key
  friend: entry('friend', 'friend', 'principal', 2, 'active'),
};
const keysOf = (over = {}) => Object.values({ ...E1, ...over }).filter(Boolean).sort(byFp);
const L1body = {
  format: L.LEDGER_FORMAT,
  garden: FIXTURE_GARDEN_ID,
  epoch: 2,
  seq: 1,
  issued: T.opened,
  expires: T.openedEnds,
  previous: null,
  certificate: L.certificateHash(C1),
  keys: keysOf(),
};
const L1 = signLedger(L1body, BOTH);
const alphaAs = (holder) => keysOf({ alpha1: { ...E1.alpha1, holder }, alpha2: { ...E1.alpha2, holder } });
const L1_accent = signLedger({ ...L1body, keys: alphaAs(ACCENT.one) }, BOTH);
const beta2Lost = entry('beta2', 'beta', 'kin', 2, 'retired', { until: T.lost, successor: 'beta3' });
const lostOver = { beta2: beta2Lost, beta3: entry('beta3', 'beta', 'kin', 2, 'active', { from: T.lost }) };
const L2body = { ...L1body, seq: 2, issued: T.lost, expires: T.laterEnds, previous: L.ledgerHash(L1), keys: keysOf(lostOver) };
const L2 = signLedger(L2body, PERSON);
const namedOver = { ...lostOver, beta2: { ...beta2Lost, frozen: SET2 } };
const L3body = { ...L2body, seq: 3, issued: T.lostSet, previous: L.ledgerHash(L2), keys: keysOf(namedOver) };
const L3 = signLedger(L3body, BOTH);
const L4body = { ...L3body, seq: 4, issued: T.recertified, previous: L.ledgerHash(L3), certificate: L.certificateHash(C2) };
const L4 = signLedger(L4body, PERSON);
const next = (over, signers = BOTH, from = L3) => signLedger({ ...L3body, seq: from.ledger.seq + 1, issued: T.recertified, previous: L.ledgerHash(from), ...over }, signers);
const deltaLost = { ...namedOver, delta2: { ...E1.delta2, status: 'retired', until: T.recertified } };
const L4_noSuccessor = next({ keys: keysOf(deltaLost) }, PERSON);
const NEW_PERSON = [['person', 'person2']];
const REPAIR = [...ROOT, ...NEW_PERSON];
const R5body = {
  ...L3body,
  seq: 5, // the thief has used 4
  issued: T.recertified,
  previous: L.ledgerHash(L3), // the last honest one
  certificate: L.certificateHash(CERTIFICATES.C2_newPerson),
  keys: keysOf({ ...namedOver, person: entry('person', 'gardener', 'person', 2, 'revoked', { from: T.certified, until: T.recertified, since: T.lostSet, successor: 'person2' }) }),
};
const R5 = signLedger(R5body, REPAIR);
const LEDGERS = {
  L1,
  L1_noPerson: signLedger(L1body, ROOT),
  L1_noRoot: signLedger(L1body, PERSON),
  L1_oldGardener: signLedger(L1body, [...ROOT, ['person', 'gardener1']]),
  L1_otherPerson: signLedger(L1body, [...ROOT, ['person', 'strangerPerson']]),
  L1_otherRoot: signLedger(L1body, [['garden-root', 'strangerRoot'], ...PERSON]),
  L1_tampered: (() => {
    const l = structuredClone(L1);
    const e = l.ledger.keys.find((k) => k.fp === K.gamma1.fingerprint);
    e.status = 'retired';
    e.since = null;
    return l;
  })(),
  L1_fork: signLedger({ ...L1body, issued: T.release }, BOTH),
  // alpha's old key pointed at the set that covers beta's lost one
  L1_otherSet: signLedger({ ...L1body, keys: keysOf({ alpha1: { ...E1.alpha1, frozen: SET2 } }) }, BOTH),
  // the right certificate's hash, under another garden's name
  L1_otherGarden: signLedger({ ...L1body, garden: 'another-garden' }, BOTH),
  // alpha's old key names a set of another garden
  L1_otherGardenSet: signLedger({ ...L1body, keys: keysOf({ alpha1: { ...E1.alpha1, frozen: L.frozenHash(FROZEN.F1_otherGarden) } }) }, BOTH),
  // each key names a set of a wrong shape
  L1_badSets: signLedger({ ...L1body, keys: keysOf({ alpha1: { ...E1.alpha1, frozen: L.frozenHash(FROZEN.F1_windowBack) }, beta1: { ...E1.beta1, frozen: L.frozenHash(FROZEN.F1_noSigners) } }) }, BOTH),
  L1_elsewhere: signLedger({ ...L1body, garden: 'another-garden', certificate: L.certificateHash(CERTIFICATES.C1_elsewhere) }, BOTH),
  L1_badRootNoPerson: { ledger: L1body, signatures: [{ ...L1.signatures[0], sig: S.b.signature }] },
  L1_noRootBadPerson: { ledger: L1body, signatures: [{ ...L1.signatures[1], sig: S.b.signature }] },
  L1_unsigned: signLedger(L1body, []),
  L2,
  L2_unchained: signLedger({ ...L2body, previous: SET1 }, PERSON),
  L3,
  L3_noRoot: signLedger(L3body, PERSON),
  // number 3 was signed and never published, so it is spent, and number 4 follows 2
  L4_after2: signLedger({ ...L3body, seq: 4 }, BOTH),
  L4_after2_noRoot: signLedger({ ...L3body, seq: 4 }, PERSON),
  L2_first: signLedger({ ...L1body, seq: 2 }, BOTH), // the first one published; number 1 is spent
  L2_first_noRoot: signLedger({ ...L1body, seq: 2 }, PERSON),
  L5_first: next({ seq: 5, previous: null }),
  L4_otherSet: next({ keys: keysOf({ ...namedOver, alpha1: { ...E1.alpha1, frozen: SET2 } }) }),
  L4,
  L4_epoch3: next({ epoch: 3 }),
  L4_epoch3_noRoot: next({ epoch: 3 }, PERSON),
  L5_epochBack: next({}, BOTH, next({ epoch: 3 })),
  L4_setRenamed: next({ keys: keysOf({ ...namedOver, beta2: { ...beta2Lost, frozen: SET1 } }) }),
  L4_setDropped: next({ keys: keysOf({ ...namedOver, beta2: beta2Lost }) }),
  L4_returned: next({ keys: keysOf({ ...namedOver, beta2: E1.beta2 }) }),
  L4_unrevoked: next({ keys: keysOf({ ...namedOver, gamma1: { ...E1.gamma1, status: 'retired', since: null } }) }),
  L4_dropped_C2: next({ certificate: L.certificateHash(C2), keys: keysOf({ ...namedOver, gamma1: null }) }),
  // facts of a listed key, changed by the person key alone
  L4_until: next({ keys: keysOf({ ...namedOver, alpha1: { ...E1.alpha1, until: T.since } }) }, PERSON),
  L4_from: next({ keys: keysOf({ ...namedOver, alpha2: { ...E1.alpha2, from: T.release } }) }, PERSON),
  L4_epoch: next({ keys: keysOf({ ...namedOver, beta2: { ...namedOver.beta2, epoch: 1 } }) }, PERSON),
  L4_sinceLater: next({ keys: keysOf({ ...namedOver, gamma1: { ...E1.gamma1, since: T.certified } }) }, PERSON),
  L4_sinceEarlier: next({ keys: keysOf({ ...namedOver, gamma1: { ...E1.gamma1, since: T.e1from } }) }, PERSON),
  L4_successor: next({ keys: keysOf({ ...namedOver, beta1: { ...E1.beta1, successor: K.beta3.fingerprint } }) }, PERSON),
  L4_noSuccessor,
  L5_successorFilled: next(
    { keys: keysOf({ ...deltaLost, delta2: { ...deltaLost.delta2, successor: K.delta3.fingerprint }, delta3: entry('delta3', 'delta', 'kin', 2, 'active', { from: T.recertified, bond: true }) }) },
    PERSON,
    L4_noSuccessor,
  ),
  // the person key is stolen: what a thief can sign with it, and the repair
  X_adds: next({ keys: keysOf({ ...namedOver, stranger: entry('stranger', 'alpha', 'kin', 2, 'active') }) }, PERSON),
  X_revokes: next({ keys: keysOf({ ...namedOver, alpha2: { ...E1.alpha2, status: 'revoked', until: T.recertified, since: T.hold } }) }, PERSON),
  X_highest: next({ seq: Number.MAX_SAFE_INTEGER }, PERSON),
  X_epoch: next({ seq: 40, epoch: 9 }, PERSON),
  R5,
  R5_noRoot: signLedger(R5body, NEW_PERSON),
  R6: signLedger({ ...R5body, seq: 6, issued: daysAfter(T.recertified, 1), previous: L.ledgerHash(R5) }, NEW_PERSON), // the first ordinary one after the repair
  // the person key replaced with no false ledger published: the new key's first ledger follows the last honest one
  R4: signLedger({ ...R5body, seq: 4 }, REPAIR),
  R4_noRoot: signLedger({ ...R5body, seq: 4 }, NEW_PERSON),
  R5_personLeftOut: signLedger({ ...R5body, keys: keysOf({ ...namedOver, gardener1: { ...E1.gardener1, successor: K.person2.fingerprint } }) }, REPAIR),
  // two keys break two rules: alpha's start moved, and it stands first in the list; the friend's key is gone
  L4_twoRules: next({ keys: keysOf({ ...namedOver, alpha2: { ...E1.alpha2, from: T.release }, friend: null }) }, PERSON),
  L1_accent,
  L2_accentSplit: signLedger({ ...L1body, seq: 2, issued: T.lost, previous: L.ledgerHash(L1_accent), keys: alphaAs(ACCENT.two) }, BOTH),
  L4_keyDropped: next({ keys: keysOf({ ...namedOver, gamma1: null }) }),
  stranger: signLedger(
    { ...L1body, certificate: L.certificateHash(strangerCertificate), keys: [entry('stranger', 'alpha', 'kin', 2, 'active')] },
    [['garden-root', 'strangerRoot'], ['person', 'strangerPerson']],
  ),
};

// ── part B: a succession, an owner's re-attestation, a set's anchor ─────────────────────────────────────────────────
const signSuccession = signed('succession', L.SUCCESSION_FORMAT);
const succession = (from, to, holder, signers, over = {}) =>
  signSuccession({ format: L.SUCCESSION_FORMAT, garden: FIXTURE_GARDEN_ID, holder, role: 'kin', form: 'planned', from: K[from].fingerprint, to: K[to].fingerprint, issued: T.hold, ...over }, signers);
const CERTIFIED = [['certifier', 'person']];
const AFTER = { form: 'after-revoke' };
const planned = succession('alpha1', 'alpha2', 'alpha', [['old', 'alpha1'], ...CERTIFIED]);
const withSig = (doc, role) => ({ ...doc, signatures: doc.signatures.map((x) => (x.role === role ? { ...x, sig: S.b.signature } : x)) });
const SUCCESSIONS = {
  planned,
  afterRevoke: succession('gamma1', 'gamma2', 'gamma', CERTIFIED, AFTER),
  person: succession('gardener1', 'person', 'gardener', [['old', 'gardener1'], ['certifier', 'root2']], { role: 'person' }),
  personByItself: succession('gardener1', 'person', 'gardener', [['old', 'gardener1'], ...CERTIFIED], { role: 'person' }),
  noOld: succession('alpha1', 'alpha2', 'alpha', CERTIFIED),
  oldIsAnother: succession('alpha1', 'alpha2', 'alpha', [['old', 'beta1'], ...CERTIFIED]),
  noCertifier: succession('alpha1', 'alpha2', 'alpha', [['old', 'alpha1']]),
  byKin: succession('alpha1', 'alpha2', 'alpha', [['old', 'alpha1'], ['certifier', 'alpha2']]),
  byOldGardener: succession('alpha1', 'alpha2', 'alpha', [['old', 'alpha1'], ['certifier', 'gardener1']]),
  badOldSig: withSig(planned, 'old'),
  badCertifierSig: withSig(planned, 'certifier'),
  otherGarden: succession('alpha1', 'alpha2', 'alpha', [['old', 'alpha1'], ...CERTIFIED], { garden: 'another-garden' }),
  notRevoked: succession('alpha1', 'alpha2', 'alpha', CERTIFIED, AFTER),
  plannedRevoked: succession('gamma1', 'gamma2', 'gamma', [['old', 'gamma1'], ...CERTIFIED]),
  otherSuccessor: succession('alpha1', 'beta2', 'alpha', [['old', 'alpha1'], ...CERTIFIED]),
  otherHolder: succession('alpha1', 'alpha2', 'beta', [['old', 'alpha1'], ...CERTIFIED]),
  otherRole: succession('alpha1', 'alpha2', 'alpha', [['old', 'alpha1'], ...CERTIFIED], { role: 'principal' }),
  notListed: succession('stranger', 'alpha2', 'alpha', [['old', 'stranger'], ...CERTIFIED]),
  ofRoot: succession('root1', 'root2', 'garden', [['old', 'root1'], ...CERTIFIED], { role: 'garden-root' }),
  marked: succession('alpha1', 'alpha2', 'alpha', [['old', 'alpha1'], ...CERTIFIED], { issued: T.built }), // the certifier's leaf is marked by the sweep, below
  personRevoked: succession('person', 'person2', 'gardener', [['certifier', 'root2']], { ...AFTER, role: 'person', issued: T.recertified }),
  oldAfterRevoke: succession('gamma1', 'gamma2', 'gamma', [['old', 'gamma1'], ...CERTIFIED], AFTER),
};
const leafHashOf = (s, window) => L.leafHash(L.leafOf(s, window)).toString('hex');
const attestation = (k, over = {}) => {
  const a = { format: L.REATTESTATION_FORMAT, garden: FIXTURE_GARDEN_ID, holder: 'gamma', issued: T.release, leaves: [leafHashOf(S.d, false), leafHashOf(S.e, true)].sort(), ...over };
  return { attestation: a, signature: { fp: K[k].fingerprint, sig: L.signWith(K[k].privateKey, L.signedBytes(L.REATTESTATION_FORMAT, a)) } };
};
const owner = attestation('gamma2');
const ATTESTATIONS = {
  owner,
  byRevoked: attestation('gamma1'),
  byAnother: attestation('alpha2'),
  underAnotherName: attestation('gamma2', { holder: 'alpha' }),
  otherLeaf: attestation('gamma2', { leaves: [leafHashOf(S.d, false)] }),
  unmarkedLeaf: attestation('gamma2', { leaves: [leafHashOf(S.e, false)] }),
  noLeaf: attestation('gamma2', { leaves: [] }),
  otherGarden: attestation('gamma2', { garden: 'another-garden' }),
  badSig: { ...owner, signature: { ...owner.signature, sig: S.b.signature } },
  marked: attestation('gamma2', { issued: T.lost }), // its own leaf is marked by the sweep, below
};
// later: the person key was revoked and gamma's new key has ended. What each had signed is in a set of their own
const signedLeaf = (format, body, fp, window) => L.statementLeafOf(L.signedBytes(format, body), fp, window);
const B_LEAVES = {
  certifier: signedLeaf(L.SUCCESSION_FORMAT, planned.succession, K.person.fingerprint, false),
  owner: signedLeaf(L.REATTESTATION_FORMAT, owner.attestation, K.gamma2.fingerprint, false),
  marked: signedLeaf(L.REATTESTATION_FORMAT, ATTESTATIONS.marked.attestation, K.gamma2.fingerprint, true),
};
B_LEAVES.certifierMarked = signedLeaf(L.SUCCESSION_FORMAT, SUCCESSIONS.marked.succession, K.person.fingerprint, true);
// that marked signature of the revoked person key, handed over as a statement of its own, and the gardener's word for it
ST.byPerson = {
  bytes: L.signedBytes(L.SUCCESSION_FORMAT, SUCCESSIONS.marked.succession).toString('utf8'),
  signatures: SUCCESSIONS.marked.signatures.filter((x) => x.role === 'certifier').map(({ fp, sig }) => ({ fp, sig })),
};
ATTESTATIONS.ofStatement = attestation('person2', { holder: 'gardener', issued: daysAfter(T.recertified, 3), leaves: [L.leafHash(B_LEAVES.certifierMarked).toString('hex')] });
const LEAVES_b = L.sortLeaves(Object.values(B_LEAVES));
FROZEN.F3 = signFrozen(setBody(LEAVES_b, fps('person', 'gamma2'), { built: daysAfter(T.recertified, 1) }), REPAIR);
const SET3 = L.frozenHash(FROZEN.F3);
const R5keys = Object.fromEntries(R5body.keys.map((e) => [e.fp, e]));
const laterLedger = (person) => signLedger(
  {
    ...R5body,
    seq: 7,
    issued: daysAfter(T.recertified, 2),
    previous: L.ledgerHash(LEDGERS.R6),
    keys: R5body.keys.map((e) => {
      if (e.fp === K.person.fingerprint) return { ...R5keys[e.fp], frozen: SET3, ...person };
      return e.fp === K.gamma2.fingerprint ? { ...e, status: 'retired', until: daysAfter(T.recertified, 1), frozen: SET3 } : e;
    }),
  },
  REPAIR,
);
LEDGERS.R7 = laterLedger({});
LEDGERS.R7_goodOrder = laterLedger({ status: 'retired', since: null }); // the same, had the person key ended in good order

// the same, had gamma's ended key been a companion's, which speaks only with a bond
LEDGERS.R7_bonded = signLedger({ ...LEDGERS.R7.ledger, keys: LEDGERS.R7.ledger.keys.map((e) => (e.fp === K.gamma2.fingerprint ? { ...e, bond: true } : e)) }, REPAIR);

// and gamma's present key as a companion's, still active
LEDGERS.L1_bonded = signLedger({ ...L1body, keys: keysOf({ gamma2: { ...E1.gamma2, bond: true } }) }, BOTH);

// and alpha's ended key as a companion's: its seals from before are in the set
LEDGERS.L1_endedBond = signLedger({ ...L1body, keys: keysOf({ alpha1: { ...E1.alpha1, bond: true } }) }, BOTH);

// what someone with the leaked master could have made before the set was built, and a sweep by eye could miss: the old
// gardener key certifies, and a second derived key of gamma's confirms. Both are in the set, and unmarked
ATTESTATIONS.byEpoch1 = attestation('gamma1b');
const LEAVES_1 = L.sortLeaves([
  signedLeaf(L.SUCCESSION_FORMAT, SUCCESSIONS.byOldGardener.succession, K.gardener1.fingerprint, false),
  signedLeaf(L.REATTESTATION_FORMAT, ATTESTATIONS.byEpoch1.attestation, K.gamma1b.fingerprint, false),
]);
FROZEN.F4 = signFrozen(setBody(LEAVES_1, fps('gardener1', 'gamma1b')), BOTH);
const SET4 = L.frozenHash(FROZEN.F4);
LEDGERS.L1_epoch1Vouches = signLedger({ ...L1body, keys: keysOf({ gardener1: { ...E1.gardener1, frozen: SET4 }, gamma1b: ended('gamma1b', 'gamma', 'kin', 'gamma2', { frozen: SET4 }) }) }, BOTH);
// alpha's old key ended in good order, and was found leaked later
LEDGERS.L4_alphaRevoked = next({ keys: keysOf({ ...namedOver, alpha1: { ...E1.alpha1, status: 'revoked', since: T.lost } }) }, PERSON);

// the garden root is replaced: a new certificate by the new root, and the old root goes to the ledger as an ended key
const newRoot = (e) => (e.role === 'garden-root' ? office('root3', 'garden', 'garden-root', 'active', { from: T.recertified }) : e);
const ROOT3 = [['garden-root', 'root3']];
const C2rootBody = { ...C1body, seq: 2, issued: T.recertified, previous: L.certificateHash(C1), keys: C1body.keys.map(newRoot).sort(byFp) };
CERTIFICATES.C2_newRoot = signCertificate(C2rootBody, ROOT3);
CERTIFICATES.C2_newRoot_byOld = signCertificate(C2rootBody, ROOT);
CERTIFICATES.C3_oldRoot = signCertificate({ ...C2body, seq: 3, previous: L.certificateHash(CERTIFICATES.C2_newRoot) }, ROOT);
const oldRoot = (status, extra = {}) => entry('root2', 'garden', 'garden-root', 2, status, { from: T.certified, until: T.recertified, successor: 'root3', ...extra });
const underNewRoot = (over = {}) => next({ certificate: L.certificateHash(CERTIFICATES.C2_newRoot), keys: keysOf({ ...namedOver, ...over }) }, PERSON);
LEDGERS.L4_newRoot = underNewRoot({ root2: oldRoot('retired') });
LEDGERS.L4_newRoot_revoked = underNewRoot({ root2: oldRoot('revoked', { since: T.lostSet }) });
LEDGERS.L4_newRoot_leftOut = underNewRoot({ root1: { ...E1.root1, successor: K.root3.fingerprint } });

// the root key is stolen: a thief's certificate that names their own person key, with a ledger under it; and one that only adds
// an answer key
const thief = (body) => signCertificate({ ...C1body, seq: Number.MAX_SAFE_INTEGER, issued: T.lostSet, previous: L.certificateHash(C1), ...body }, ROOT);
CERTIFICATES.X_root = thief({ keys: C1body.keys.map((e) => (e.role === 'person' ? office('strangerPerson', 'gardener', 'person') : e)).sort(byFp) });
CERTIFICATES.X_rootAnswerKey = thief({ keys: [...C1body.keys, office('stranger', 'site', 'verifier')].sort(byFp) });
LEDGERS.X_root = next(
  {
    seq: Number.MAX_SAFE_INTEGER,
    certificate: L.certificateHash(CERTIFICATES.X_root),
    keys: keysOf({ ...namedOver, person: entry('person', 'gardener', 'person', 2, 'revoked', { from: T.certified, until: T.lostSet, since: T.lostSet, successor: 'strangerPerson' }) }),
  },
  [...ROOT, ['person', 'strangerPerson']],
);

/** Placeholders: the first bytes of an OpenTimestamps file are true, everything after them, the tokens and the chains are not. */
const stamp = (digest) => Buffer.concat([L.OTS_HEADER, Buffer.from([0x08]), Buffer.from(digest, 'hex'), Buffer.from('placeholder')]).toString('base64');
const token = (authority) => ({ authority, token: Buffer.from(`placeholder token of ${authority}`).toString('base64'), chain: [Buffer.from(`placeholder chain of ${authority}`).toString('base64')] });
const anchor = (over = {}) => ({ format: L.ANCHOR_FORMAT, set: SET1, opentimestamps: stamp(SET1), rfc3161: [token('authority-one'), token('authority-two')], ...over });
const ANCHORS = {
  F1: anchor(),
  otherSet: anchor({ set: SET2, opentimestamps: stamp(SET2) }),
  otherDigest: anchor({ opentimestamps: stamp(SET2) }),
  oneAuthority: anchor({ rfc3161: [token('authority-one')] }),
  sameAuthority: anchor({ rfc3161: [token('authority-one'), token('authority-one')] }),
  noChain: anchor({ rfc3161: [token('authority-one'), { ...token('authority-two'), chain: [] }] }),
  emptyAuthority: anchor({ rfc3161: [token(''), token('authority-two')] }),
  noBitcoin: anchor({ opentimestamps: null }),
  notAProof: anchor({ opentimestamps: Buffer.from(`not a proof of ${SET1}, though it is long enough to hold one`).toString('base64') }),
  nothingAfter: anchor({ opentimestamps: Buffer.from(stamp(SET1), 'base64').subarray(0, L.OTS_HEADER.length + 33).toString('base64') }),
  // it names a malformed set by that set's own hash, and the Bitcoin proof stamps the same: only the set's form is wrong
  malformedSet: anchor({ set: L.frozenHash(FROZEN.F1_windowBack), opentimestamps: stamp(L.frozenHash(FROZEN.F1_windowBack)) }),
};

// ── proofs ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const proofOf = (leaves, leaf) => L.inclusionProof(leaves, leaves.findIndex((l) => L.leafKey(l) === L.leafKey(leaf)));
const LEAF0 = Object.keys(S).find((k) => L.sealHash(S[k]) === LEAVES[0].seal);
const proofA = proofOf(LEAVES, L.leafOf(S.a, false));
const PROOFS = {
  a: proofA,
  d: proofOf(LEAVES, L.leafOf(S.d, false)),
  e: proofOf(LEAVES, L.leafOf(S.e, true)),
  h: proofOf(LEAVES, L.leafOf(S.h, true)),
  consent: proofOf(LEAVES, stLeaf('consent', 'alpha1')),
  exitKin: proofOf(LEAVES, stLeaf('exit', 'alpha1')),
  exitGardener: proofOf(LEAVES, stLeaf('exit', 'gardener1')),
  lost: proofOf(LEAVES_lost, L.leafOf(S.byLost, false)),
  // a's path under another leaf: well formed, and it walks to another root
  forged: { ...proofA, leaf: L.leafOf(S.c, false) },
  forgedRevoked: { ...proofA, leaf: L.leafOf(S.f, false) },
  // e's own path, with the window flag turned off
  eUnmarked: { ...proofOf(LEAVES, L.leafOf(S.e, true)), leaf: L.leafOf(S.e, false) },
  // leaf 0's own path, claiming a tree of one more: it walks to the same root, and only the set's size refuses it
  oversized: { ...L.inclusionProof(LEAVES, 0), size: LEAVES.length + 1 },
  // the same bytes to a lenient hex reader
  pathUpper: { ...proofA, path: proofA.path.map((p) => p.toUpperCase()) },
  pathTail: { ...proofA, path: proofA.path.map((p, i) => (i ? p : `${p}zz`)) },
  // an index past the last leaf, and a leaf whose file hash is in upper case
  indexIsSize: { ...proofA, index: proofA.size },
  leafUpper: { ...proofA, leaf: { ...proofA.leaf, file: proofA.leaf.file.toUpperCase() } },
  // a size of 2^53, which two whole numbers are read as
  sizeTooBig: { ...proofA, size: 2 ** 53 },
  cInSecond: proofOf(LEAVES_c, L.leafOf(S.c, false)),
  cInF2: proofOf(LEAVES_lost, L.leafOf(S.c, false)),
  certifier: proofOf(LEAVES_b, B_LEAVES.certifier),
  attestation: proofOf(LEAVES_b, B_LEAVES.owner),
  attestationMarked: proofOf(LEAVES_b, B_LEAVES.marked),
  certifierMarked: proofOf(LEAVES_b, B_LEAVES.certifierMarked),
  certifierEpoch1: L.inclusionProof(LEAVES_1, LEAVES_1.findIndex((l) => l.signer === K.gardener1.fingerprint)),
  attestationEpoch1: L.inclusionProof(LEAVES_1, LEAVES_1.findIndex((l) => l.signer === K.gamma1b.fingerprint)),
};

// ── what a verifier trusts before it reads anything: the root pin, and the site's answer keys it was built with ──────
const releasePin = (k, garden = FIXTURE_GARDEN_ID) => ({ garden, root: K[k].fingerprint });
const sitePin = (k, signer = 'verifier1', expires = T.openedEnds, issued = T.opened) => {
  const pin = { format: L.ROOT_PIN_FORMAT, garden: FIXTURE_GARDEN_ID, root: K[k].fingerprint, issued, expires };
  return { pin, signature: { fp: K[signer].fingerprint, sig: L.signWith(K[signer].privateKey, L.signedBytes(L.ROOT_PIN_FORMAT, pin)) } };
};
const pinsOf = (release, site = null) => ({ release, site, verifiers: [K.verifier1.publicKeyHex, K.verifier2.publicKeyHex] });
const PINS = {
  release: pinsOf(releasePin('root2')),
  site: pinsOf(null, sitePin('root2')),
  siteSecond: pinsOf(null, sitePin('root2', 'verifier2')),
  agree: pinsOf(releasePin('root2'), sitePin('root2')),
  conflict: pinsOf(releasePin('root2'), sitePin('strangerRoot')),
  // a stranger's pin under the answer key's own fingerprint
  siteForged: pinsOf(null, (({ pin, signature }) => ({ pin, signature: { ...signature, fp: K.verifier1.fingerprint } }))(sitePin('strangerRoot', 'stranger'))),
  siteByUnknown: pinsOf(null, sitePin('root2', 'verifier3')), // a key named only by the certificate being judged
  siteLapsed: pinsOf(null, sitePin('root2', 'verifier1', T.release)),
  siteEndsNow: pinsOf(null, sitePin('root2', 'verifier1', T.after)), // it ends at the very second of the verifier's clock
  siteRenewed: pinsOf(null, sitePin('root2', 'verifier1', daysAfter(T.recertified, 180), T.recertified)), // signed after the release was
  // it ends before it starts, and at the verifier's clock it is neither past its end nor too far ahead
  siteEndsFirst: pinsOf(null, sitePin('root2', 'verifier1', daysAfter(T.after, 0, 6 * 3600), daysAfter(T.after, 0, 12 * 3600))),
  siteLongest: pinsOf(null, sitePin('root2', 'verifier1', daysAfter(T.opened, 200))),
  siteTooLong: pinsOf(null, sitePin('root2', 'verifier1', daysAfter(T.opened, 200, 1))),
  siteAhead: pinsOf(null, sitePin('root2', 'verifier1', T.openedEnds, daysAfter(T.after, 1))),
  siteTooFarAhead: pinsOf(null, sitePin('root2', 'verifier1', T.openedEnds, daysAfter(T.after, 1, 1))),
  otherGarden: pinsOf(releasePin('root2', 'another-garden')),
  newRoot: pinsOf(releasePin('root3')), // a later release, after the root was replaced
  siteNewRoot: pinsOf(null, sitePin('root3')),
  newRootBoth: pinsOf(releasePin('root3'), sitePin('root3')), // and the site names it too: the ordinary state after the change
  newRootOldSite: pinsOf(releasePin('root3'), sitePin('root2', 'verifier1', daysAfter(T.opened, 200))),
  none: pinsOf(null),
};
// what a verifier has accepted before (or was shipped with): the later documents are held to it
const SEEN = {
  L1: { certificate: 'C1', ledger: 'L1' },
  L2: { certificate: 'C1', ledger: 'L2' },
  L1_accent: { certificate: 'C1', ledger: 'L1_accent' },
  L3: { certificate: 'C1', ledger: 'L3' },
  L4: { certificate: 'C2', ledger: 'L4' },
  L4_epoch3: { certificate: 'C1', ledger: 'L4_epoch3' },
  L4_noSuccessor: { certificate: 'C1', ledger: 'L4_noSuccessor' },
  X_adds: { certificate: 'C1', ledger: 'X_adds' },
  X_revokes: { certificate: 'C1', ledger: 'X_revokes' },
  X_highest: { certificate: 'C1', ledger: 'X_highest' },
  X_epoch: { certificate: 'C1', ledger: 'X_epoch' },
  R5: { certificate: 'C2_newPerson', ledger: 'R5' },
  X_root: { certificate: 'X_root', ledger: 'X_root' },
  X_rootAnswerKey: { certificate: 'X_rootAnswerKey', ledger: 'L3' }, // the thief's certificate, before any ledger of theirs
  X_adds_C2: { certificate: 'C2_newPerson', ledger: 'X_adds' }, // the new certificate came before the repaired ledger
  C1: { certificate: 'C1', ledger: null }, // a certificate alone: no ledger was ever accepted
};

// ── the site's answers, in the form /verify gives today: sorted JSON without response_sig, no format line ────────────
const answerBy = (k) => {
  const answer = { ok: true, signer: 'alpha', verified_at: T.after };
  return { ...answer, response_sig: L.signWith(K[k].privateKey, Buffer.from(L.canonical(answer), 'utf8')) };
};
const ANSWERS = Object.fromEntries(['verifier1', 'verifier2', 'verifier3', 'person'].map((k) => [k, answerBy(k)]));
// an object inside, its keys not in order as they arrive. The signature is over the canonical form, sorted all the way down
ANSWERS.nested = (() => {
  const answer = { ok: true, signer: 'alpha', verified_at: T.after, relayed: { signer: 'alpha', garden: 'another-garden' } };
  return { ...answer, response_sig: L.signWith(K.verifier1.privateKey, Buffer.from(L.canonical(answer), 'utf8')) };
})();
// Answers that stand here as text, so that a strict reader can still read this file. Each is signed by a good answer key over what a
// loose reader makes of it, so only the way it is written refuses it
const signedText = (text, read = text) => `${text.slice(0, -1)},"response_sig":"${L.signWith(K.verifier1.privateKey, Buffer.from(read, 'utf8'))}"}`;
const scored = (n) => `{"ok":true,"score":${n},"signer":"alpha","verified_at":"${T.after}"}`;
const relayedBy = (inner) => `{"ok":true,"relayed":{${inner}},"signer":"alpha","verified_at":"${T.after}"}`;
const ANSWERS_AS_TEXT = {
  float: signedText(scored('1.5')), // it has no canonical form: signed over the JSON a careless program would write
  wholeAsFloat: signedText(scored('1.0'), scored('1')),
  keyTwice: signedText(relayedBy('"garden":"another-garden","garden":"a-third-garden"'), relayedBy('"garden":"a-third-garden"')), // most readers keep the last
  bigRounded: signedText(scored('9007199254740993'), scored('9007199254740992')), // a reader with floating-point numbers takes in the neighbour
  bigExact: signedText(scored('9007199254740993')), // and one with long integers the number itself
  accentTwice: signedText(`{"${ACCENT.two}":1,"${ACCENT.one}":2,"ok":true,"signer":"alpha","verified_at":"${T.after}"}`), // two keys (R40)
};
/** `n` objects and lists inside one another, in turn, and a value in the innermost one, which is no level (R36). */
const nested = (n) => (n === 0 ? '1' : n % 2 ? `{"a":${nested(n - 1)}}` : `[${nested(n - 1)}]`);
const deepAnswer = (levels) => signedText(`{"deep":${nested(levels - 1)},"ok":true,"signer":"alpha","verified_at":"${T.after}"}`);
Object.assign(ANSWERS_AS_TEXT, { levels64: deepAnswer(64), levels65: deepAnswer(65) }); // each signed over its own text, the answer itself the first level
// Answers as bytes, in hex: no text can carry these
const wide = (digits) => digits.replace(/[0-9]/g, (d) => String.fromCodePoint(0xff10 + Number(d))); // full-width digits (R41)
const ANSWERS_AS_BYTES = (() => {
  const loose = `{"ok":true,"signer":"alpha\ufffd","verified_at":"${T.after}"}`; // what a reader that replaces bad bytes makes of it
  const hex = (text) => Buffer.from(text, 'utf8').toString('hex');
  return {
    badByte: hex(signedText(loose)).replace('efbfbd', 'ff'),
    wideEscape: hex(signedText(scored('1').replace('alpha', `\\u${wide('0061')}lpha`), scored('1'))),
    wideNumber: hex(signedText(scored(`1${wide('2')}`), scored('12'))),
    byteOrderMark: hex(`\ufeff${JSON.stringify(ANSWERS.verifier1)}`),
  };
})();

// ── the counter-sign: one statement per release, by the person key, naming the ledger it was signed under ────────────
const ARTIFACT = L.sha256(Buffer.from('the release artifact.\n', 'utf8'));
const countersign = (k, ledger = L1, names = ['starter.zip'], garden = FIXTURE_GARDEN_ID, issued = T.release) => {
  const statement = { format: L.COUNTERSIGN_FORMAT, garden, release: '9.9.9', issued, ledger: L.ledgerHash(ledger), artifacts: names.map((name) => ({ name, sha256: ARTIFACT })) };
  return { statement, signature: k ? { fp: K[k].fingerprint, sig: L.signWith(K[k].privateKey, L.signedBytes(L.COUNTERSIGN_FORMAT, statement)) } : null };
};
const countersignOver = (names) => countersign('person', L1, names);
const COUNTERSIGNS = {
  person: countersign('person'),
  gardener1: countersign('gardener1'),
  alpha2: countersign('alpha2'),
  verifier1: countersign('verifier1'),
  none: countersign(null),
  underOther: countersign('person', L3),
  underOtherByKin: countersign('alpha2', L3),
  underStranger: countersign('person', LEDGERS.stranger),
  lastSecond: countersign('person', L1, ['starter.zip'], FIXTURE_GARDEN_ID, '9999-12-31T23:59:59Z'),
  underNewer: countersign('person', L4, ['starter.zip'], FIXTURE_GARDEN_ID, daysAfter(T.recertified, 1)),
  otherGarden: countersign('person', L1, ['starter.zip'], 'another-garden'), // it names this garden's own ledger
  noArtifact: countersignOver([]),
  emptyName: countersignOver(['', 'starter.zip']),
  sortedByUnits: countersignOver(['\ud83d\ude00.zip', '\ufb33.zip']),
  sortedByPoints: countersignOver(['\ufb33.zip', '\ud83d\ude00.zip']),
  badSig: { ...countersign('person'), signature: { fp: K.person.fingerprint, sig: S.b.signature } },
};

// ── documents as bytes, well written and not (base64: some of these are not text any JSON reader should take). A small
// ledger, so that the file stays readable: alpha's two keys ───────────────────────────────────────────────────────────
const TINYbody = { ...L1body, keys: [E1.alpha1, E1.alpha2].sort(byFp) };
const TINY = signLedger(TINYbody, BOTH);
const tiny = L.canonical(TINY);
const resigned = (over, signers = BOTH) => L.canonical(signLedger({ ...TINYbody, ...over }, signers));
const recertified = (over) => L.canonical(signCertificate({ ...C1body, ...over }, ROOT));
const swapped = (from, to) => {
  if (tiny.split(from).length !== 2) throw new Error(`the anchor ${from} is not in the ledger once`);
  return tiny.replace(from, () => to);
};
const SIG = TINY.signatures[0].sig;
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
// the same 64 bytes to a lenient reader: only the unused low bits of the last letter differ
const sigLooseBits = `${SIG.slice(0, 85)}${B64[B64.indexOf(SIG[85]) ^ 1]}==`;
// the same signature with the group order added to S: RFC 8032 §5.1.7 refuses S out of range
const sigHighS = (() => {
  const b = Buffer.from(SIG, 'base64');
  const order = 2n ** 252n + 27742317777372353535851937790883648493n;
  let v = BigInt(`0x${Buffer.from(b.subarray(32)).reverse().toString('hex')}`) + order;
  for (let i = 32; i < 64; i++, v >>= 8n) b[i] = Number(v & 255n);
  return b.toString('base64');
})();
/** The small ledger with one entry changed: alpha's old key, unless another is named. */
const keysWith = (change, k = 'alpha1') => TINYbody.keys.map((e) => (e.fp === K[k].fingerprint ? change({ ...e }) : e));
const officesWith = (change, k) => C1body.keys.map((e) => (e.fp === K[k].fingerprint ? change({ ...e }) : e));
const firstSig = (over) => L.canonical({ ...TINY, signatures: [{ ...TINY.signatures[0], ...over }, TINY.signatures[1]] });
const b64 = (t) => Buffer.from(t, 'utf8').toString('base64');
const ledgerDoc = (bytes) => ({ certificate: 'C1', bytes });
const certificateDoc = (bytes) => ({ certificate: null, bytes });
// public keys no document may list: every encoding of the eight points of small order that some library reads (under the
// first, one signature holds over every message), one that is not canonical though its point is a good one, and one that is
// no point at all
const flip = (pk) => pk.slice(0, 62) + (parseInt(pk.slice(62), 16) | 0x80).toString(16);
const spelled = (y) => Buffer.from(y.toString(16).padStart(64, '0'), 'hex').reverse().toString('hex');
const [ZERO, ONE, MINUS, EIGHT, EIGHT2] = L.SMALL_ORDER_Y;
const SMALL = [
  ['order 1', spelled(ONE)],
  ['order 2', spelled(MINUS)],
  ['order 4', spelled(ZERO)],
  ['order 8', spelled(EIGHT)],
  ['order 8, the other one', spelled(EIGHT2)],
  ['order 4, written as p', spelled(MINUS + 1n)],
  ['order 1, written as p + 1', spelled(MINUS + 2n)],
];
const WEAK = [
  ...SMALL.flatMap(([order, pk]) => [[`a point of ${order}`, pk], [`a point of ${order}, its sign bit set`, flip(pk)]]),
  ['a good point written as p + 3', spelled(MINUS + 4n)],
  ['no point on the curve', spelled(2n)],
];
const weakly = (e, pk) => ({ ...e, pk, fp: L.fpOf(pk) });
const DOCUMENTS = [
  // [id, title, the document, why it is refused]
  ['D01', 'a ledger, byte for byte its canonical form', ledgerDoc(b64(tiny)), null],
  ['D02', 'a duplicate object key: two readers would see two ledgers', ledgerDoc(b64(swapped('"seq":1}', '"seq":9,"seq":1}'))), 'not-canonical'],
  ['D03', 'a newline after the document', ledgerDoc(b64(`${tiny}\n`)), 'not-canonical'],
  ['D04', 'a second document after the first', ledgerDoc(b64(`${tiny}{}`)), 'not-canonical'],
  ['D05', 'a leading byte order mark', ledgerDoc(b64(`\ufeff${tiny}`)), 'not-canonical'],
  ['D06', 'whitespace inside', ledgerDoc(b64(swapped('"seq":1}', '"seq": 1}'))), 'not-canonical'],
  ['D07', 'an escape the canonical form does not write', ledgerDoc(b64(swapped('"format":"bonsai-garden-key-ledger/1"', '"format":"bonsai-garden-key-ledger\\/1"'))), 'not-canonical'],
  ['D08', 'a number written another way', ledgerDoc(b64(swapped('"seq":1}', '"seq":1e0}'))), 'not-canonical'],
  ['D09', 'bytes that are not UTF-8', ledgerDoc(Buffer.concat([Buffer.from(tiny.slice(0, -1), 'utf8'), Buffer.from([0xff]), Buffer.from('}')]).toString('base64')), 'not-canonical'],
  ['D10', 'a signature in base64 with stray low bits', ledgerDoc(b64(swapped(SIG, sigLooseBits))), 'malformed'],
  ['D11', 'a signature in base64 without its padding', ledgerDoc(b64(swapped(SIG, SIG.slice(0, 86)))), 'malformed'],
  ['D12', 'a signature with S out of range (RFC 8032 §5.1.7)', ledgerDoc(b64(swapped(SIG, sigHighS))), 'bad-signature'],
  ['D13', 'a signer’s fingerprint in upper case', ledgerDoc(b64(firstSig({ fp: K.root2.fingerprint.toUpperCase() }))), 'malformed'],
  ['D14', 'a signer’s fingerprint one digit short', ledgerDoc(b64(firstSig({ fp: K.root2.fingerprint.slice(0, 31) }))), 'malformed'],
  ['D15', 'one role signing twice', ledgerDoc(b64(L.canonical({ ...TINY, signatures: [TINY.signatures[1], TINY.signatures[1]] }))), 'malformed'],
  ...[
    ['D16', 'a public key in upper case', { keys: keysWith((e) => ({ ...e, pk: e.pk.toUpperCase() })) }],
    ['D17', 'a public key that is not its fingerprint’s', { keys: keysWith((e) => ({ ...e, pk: K.stranger.publicKeyHex })) }],
    ['D18', 'an unknown field', { keys: keysWith((e) => ({ ...e, note: 'new' })) }],
    ['D19', 'a missing field', { keys: keysWith(({ bond, ...e }) => e) }],
    ['D20', 'an unknown role', { keys: [...TINYbody.keys, { ...E1.friend, role: 'admin' }].sort(byFp) }],
    ['D21', 'keys out of order', { keys: [...TINYbody.keys].reverse() }],
    ['D22', 'an answer key listed by the ledger: only the certificate names one', { keys: [...TINYbody.keys, entry('verifier3', 'site', 'verifier', 2, 'active')].sort(byFp) }],
    ['D23', 'no expiry', { expires: null }],
    ['D24', 'a day that does not exist', { expires: '2030-02-30T00:00:00Z', issued: T.e1from }],
    ['D25', 'an end that is not after the start', { expires: T.opened }],
    ['D26', 'the first ledger naming a previous one', { previous: SET1 }],
    ['D27', 'a later ledger whose previous is not a hash', { seq: 2, previous: 'none' }],
    ['D28', 'an active key with an end date', { keys: keysWith((e) => ({ ...e, until: T.lost }), 'alpha2') }],
    ['D29', 'a revoked key with no since date', { keys: keysWith((e) => ({ ...e, status: 'revoked' })) }],
    ['D30', 'a successor that is not listed', { keys: keysWith((e) => ({ ...e, successor: K.beta2.fingerprint })) }],
    ['D31', 'a bond asked of a key that is not a kin’s', { keys: [...TINYbody.keys, { ...E1.friend, bond: true }].sort(byFp) }],
    ['D32', 'a key of an epoch the ledger has not reached', { keys: keysWith((e) => ({ ...e, epoch: 3 }), 'alpha2') }],
    ['D33', 'an epoch 1 ledger: the derived era has none', { epoch: 1, keys: [] }],
    ['D34', 'a derived key still active', { keys: keysWith((e) => ({ ...e, epoch: 1 }), 'alpha2') }],
    ['D35', 'an active key with a frozen set', { keys: keysWith((e) => ({ ...e, frozen: SET1 }), 'alpha2') }],
    ['D36', 'an active person key listed by the ledger: only the certificate names one', { keys: [...TINYbody.keys, entry('strangerPerson', 'gardener', 'person', 2, 'active')].sort(byFp) }],
    ['D37', 'a key in office that the ledger calls retired', { keys: [...TINYbody.keys, entry('person', 'gardener', 'person', 2, 'retired', { until: T.lost })].sort(byFp) }],
    ['D38', 'a recovery key listed by the ledger: only the certificate names one', { keys: [...TINYbody.keys, entry('stranger', 'garden', 'recovery', 2, 'active')].sort(byFp) }],
    ['D39', 'a holder that is an empty text', { keys: [...TINYbody.keys, { ...E1.friend, holder: '' }].sort(byFp) }],
    ['D74', 'a key that is its own successor', { keys: keysWith((e) => ({ ...e, successor: e.fp })) }],
  ].map(([id, title, over]) => [id, `${title}, validly signed`, ledgerDoc(b64(resigned(over))), 'malformed']),
  ...WEAK.map(([title, pk], i) => [`D${50 + i}`, `a principal’s public key that is ${title}, validly signed`, ledgerDoc(b64(resigned({ keys: [...TINYbody.keys, weakly(E1.friend, pk)].sort(byFp) }))), 'malformed']),
  ['D70', 'a ledger that runs for 200 days', ledgerDoc(b64(resigned({ expires: daysAfter(T.opened, 200) }))), null],
  ['D71', 'a ledger that runs for 200 days and a second, validly signed', ledgerDoc(b64(resigned({ expires: daysAfter(T.opened, 200, 1) }))), 'malformed'],
  ['D72', 'a certificate that runs for 1,900 days', certificateDoc(b64(recertified({ expires: daysAfter(T.certified, 1900) }))), null],
  ['D73', 'a certificate that runs for 1,900 days and a second, validly signed', certificateDoc(b64(recertified({ expires: daysAfter(T.certified, 1900, 1) }))), 'malformed'],
  ['D75', 'a certificate dated in the year 0000, which does not exist, validly signed', certificateDoc(b64(recertified({ issued: '0000-01-01T00:00:00Z', expires: '0005-01-01T00:00:00Z' }))), 'malformed'],
  ['D40', 'a certificate, byte for byte its canonical form', certificateDoc(b64(L.canonical(C1))), null],
  ['D41', 'a certificate with a newline after it', certificateDoc(b64(`${L.canonical(C1)}\n`)), 'not-canonical'],
  ['D76', '64 objects and lists inside one another: its bytes are canonical, and it is no ledger', ledgerDoc(b64(nested(64))), 'malformed'],
  ['D77', '65 of them: that has no canonical form', ledgerDoc(b64(nested(65))), 'not-canonical'],
  ['D80', 'a ledger with a letter written as `\\u` and four full-width digits: that is no JSON', ledgerDoc(b64(tiny.replace('alpha', `\\u${wide('0061')}lpha`))), 'not-canonical'],
  ['D78', 'a certificate’s file that holds only `null`: it is there, its bytes are canonical, and its shape is wrong', certificateDoc(b64('null')), 'malformed'],
  ['D79', 'a ledger’s file that holds only `null`', ledgerDoc(b64('null')), 'malformed'],
  ['D47', 'a certificate with a second signature, the person key’s, valid beside the root’s', certificateDoc(b64(L.canonical(signCertificate(C1body, BOTH)))), 'malformed'],
  ...[
    ['D42', 'a certificate with two person keys', { keys: [...C1body.keys, office('strangerPerson', 'gardener', 'person')].sort(byFp) }],
    ['D43', 'a certificate that lists a kin’s key', { keys: [...C1body.keys, office('alpha2', 'alpha', 'kin')].sort(byFp) }],
    ['D44', 'a certificate whose person key has ended', { keys: officesWith((e) => ({ ...e, status: 'retired', until: T.lost }), 'person') }],
    ['D45', 'a certificate with no expiry', { expires: null }],
    ['D46', 'a certificate whose second answer key is a point of small order', { keys: officesWith((e) => weakly(e, WEAK[0][1]), 'verifier2').sort(byFp) }],
  ].map(([id, title, over]) => [id, `${title}, validly signed`, certificateDoc(b64(recertified(over))), 'malformed']),
];
const DOCS = Object.fromEntries(DOCUMENTS.map(([id, , d]) => [id, { kind: d.certificate ? 'ledger' : 'certificate', bytes: d.bytes }]));

// ── the other papers as their files' bytes, base64 (R37): `loose` ones are a good paper with a newline after it, and `null` is a file
// too. A case names them as it names a parsed one, and no name stands in both tables ────────────────────────────────
const loosely = (doc) => b64(`${L.canonical(doc)}\n`);
const nullFile = b64('null');
const PAPERS_AS_BYTES = {
  pins: { siteLoose: loosely(PINS.site.site), siteNull: nullFile },
  frozen: { F1_newline: loosely(F1), F1_null: nullFile },
  proofs: { aNewline: loosely(PROOFS.a), aNull: nullFile },
  countersigns: { newline: loosely(COUNTERSIGNS.person), noneNewline: loosely(COUNTERSIGNS.none), null: nullFile, empty: b64('{}'), fieldLeftOut: b64(L.canonical({ statement: COUNTERSIGNS.person.statement })), emptySignature: b64(L.canonical({ ...COUNTERSIGNS.person, signature: '' })), list: b64('[]') },
  successions: { plannedNewline: loosely(SUCCESSIONS.planned), null: nullFile },
  attestations: { ownerNewline: loosely(ATTESTATIONS.owner), null: nullFile },
  anchors: { F1_newline: loosely(ANCHORS.F1), null: nullFile },
};
for (const name of Object.keys(PAPERS_AS_BYTES.pins)) PINS[name] = pinsOf(null); // what stands beside that site pin

// ── the cases ────────────────────────────────────────────────────────────────────────────────────────────────────────
const day = (t) => t.slice(0, 10);
const SHOWN = {
  unproven: 'refused: made with a retired key, and not in the record kept at the change.',
  unreliable: 'Nothing could be confirmed: the record given from the change cannot be relied on.',
  unsigned: 'Nothing could be confirmed: the record made at the change does not carry the signatures it needs.',
};
const BLANK = { until: null, since: null, 'revoked-since': null, successor: null, window: null, reason: null, note: null, pin: null };
const verdict = (v, over = {}) => ({ verdict: v, ...BLANK, ...over });
const held = (v, over = {}) => verdict(v, { pin: 'release', ...over });
const alphaEnded = { until: T.hold, successor: K.alpha2.fingerprint };
const gammaEnded = { until: T.hold, successor: K.gamma2.fingerprint };
const retired = (window, over = alphaEnded) => held('retired', { ...over, window });
const unproven = (reason, over = alphaEnded) => held('retired-unproven', { ...over, reason });
const unavailable = (reason, over = alphaEnded) => held('proof-unavailable', { ...over, reason });
const revoked = (reason, window = null) => held('revoked', { ...gammaEnded, since: T.since, window, reason });
const rejected = (reason) => held('rejected', { reason });
const refused = (reason) => verdict('ledger-refused', { reason });

const CERTIFICATE_OF = { L4: 'C2', L4_dropped_C2: 'C2', R5: 'C2_newPerson', R5_noRoot: 'C2_newPerson', R6: 'C2_newPerson', R4: 'C2_newPerson', R4_noRoot: 'C2_newPerson', R5_personLeftOut: 'C2_newPerson', L1_elsewhere: 'C1_elsewhere', R7: 'C2_newPerson', R7_goodOrder: 'C2_newPerson', R7_bonded: 'C2_newPerson', X_root: 'X_root', L4_newRoot: 'C2_newRoot', L4_newRoot_revoked: 'C2_newRoot', L4_newRoot_leftOut: 'C2_newRoot', stranger: 'stranger' };
const AT = { L1: T.after, stranger: T.after };
/** One case. The verifier's own state is on every one of them: `pins`, `at` (its clock), `seen` (what it accepted before). */
const one = (kind, id, title, spec, given, want, { shown, open } = {}) => {
  const name = given.ledger ?? 'L1';
  return {
    id,
    kind,
    title,
    spec,
    mode: 'test',
    pins: 'release',
    at: AT[name.split('_')[0]] ?? T.later,
    seen: null,
    certificate: CERTIFICATE_OF[name] ?? 'C1',
    ledger: name,
    ...given,
    want,
    ...(shown ? { shown } : {}),
    ...(open ? { open } : {}),
  };
};
const sealCase = (id, title, spec, { s, file = Object.hasOwn(FILES, s) ? s : 'b', frozen = 'F1', proof = null, ...rest }, want, more) =>
  one('seal', id, title, spec, { frozen, seal: s, file, proof, ...rest }, want, more);
const statementCase = (id, title, s, signature, proof, want, more) =>
  one('statement', id, title, '§4.4', { frozen: 'F1', statement: s, signature, proof }, want, more);
/** The rules about ledgers and certificates, each shown on the same good seal: alpha's, by the new key. */
const ledgerCase = (id, title, given, want, more) => sealCase(id, title, '§4.2', { s: 'b', frozen: null, ...given }, want, more);
const leaf0 = LEAVES[0].signer;
const successionCase = (id, title, name, given, want) => one('succession', id, title, '§4.6', { frozen: null, succession: name, proof: null, ...given }, want);
/** Gamma's marked seal, proved, with a re-attestation beside it. */
const attestCase = (id, title, name, given, want, proving = { frozen: null, proof: null }) =>
  sealCase(id, title, '§4.3', { s: 'e', proof: 'e', attest: { attestation: name, ...proving }, ...given }, want);
const confirmedByOwner = retired(true, { ...gammaEnded, 'revoked-since': T.since });

/** Production, under the certificate, ledger and pin of a garden that is not the reserved one. */
const ELSEWHERE = { mode: 'production', pins: 'otherGarden', certificate: 'C1_elsewhere', ledger: 'L1_elsewhere', at: T.after };

const CASES = [
  // the seal itself, and its signer
  sealCase('S02', 'a key in no list is unknown-signer', '§4.3', { s: 'g' }, held('unknown-signer')),
  sealCase('S03', 'a seal whose signature does not hold is rejected', 'seal v2', { s: 'aBadSig', file: 'a', proof: 'a' }, rejected('bad-signature')),
  sealCase('S04', 'a seal beside other bytes than it was made over is rejected', 'seal v2', { s: 'b', file: 'a' }, rejected('file-hash')),
  sealCase('S10', 'after the cutover, the successor key vouches', '§4.2, §4.6', { s: 'b' }, held('ok')),
  sealCase('S05', 'the gardener’s person key, listed by the certificate, vouches for the gardener’s own seal', '§4.2', { s: 'byGardener' }, held('ok')),
  sealCase('S52', 'a kin’s active key under another kin’s name is rejected', '§4.2', { s: 'bAsBeta' }, rejected('holder')),
  sealCase('S157', 'a holder whose name has an accented letter as one character, in the ledger and in the seal', '§4.2', { ledger: 'L1_accent', s: 'byAccent' }, held('ok')),
  sealCase('S158', 'the same, and the seal has the letter and the accent as two: it looks the same and is another name', '§4.2', { ledger: 'L1_accent', s: 'byAccentSplit' }, rejected('holder')),
  sealCase('S53', 'the site’s answer key never vouches for a seal', '§4.2', { s: 'byVerifier' }, rejected('role')),
  sealCase('S54', 'a principal’s key signs bonds only, never a seal', '§4.7', { s: 'byPrincipal' }, rejected('role')),
  sealCase('S57', 'a recovery key never vouches for a seal: the word is reserved', '§4.2', { s: 'byRecovery' }, rejected('role')),
  sealCase('S55', 'a companion’s key, and no bond this verifier was shown or can read', '§4.7', { s: 'byCompanion' }, held('bond-unproven')),
  // an ended key and the frozen set
  sealCase('S11', 'an old key’s seal in the frozen set, with a proof that walks to the signed root, is retired: said then, with its date and successor', '§4.3, §4.4', { s: 'a', proof: 'a' }, retired(false)),
  sealCase('S12', 'an old key’s seal with no proof to hand (here a forgery made after the cutover, backdated) is not accepted, and not called refused', '§4.3, §4.4', { s: 'c' }, unavailable('no-proof')),
  sealCase('S13', 'another leaf’s path under this seal’s own leaf walks to another root', '§4.4', { s: 'c', proof: 'forged' }, unproven('proof-root'), { shown: SHOWN.unproven }),
  sealCase('S14', 'a seal in the set, re-made at another path, is another seal hash: the proof is another leaf’s', '§4.4', { s: 'aMoved', file: 'a', proof: 'a' }, unproven('proof-other-leaf'), { shown: SHOWN.unproven }),
  sealCase('S15', 'a frozen set signed by the garden root alone proves nothing', '§4.4', { frozen: 'F1_rootOnly', s: 'a', proof: 'a' }, unproven('frozen-set-unsigned'), { shown: SHOWN.unsigned }),
  sealCase('S16', 'a revoked key’s seal with no proof to hand stays revoked: a missing proof never hides a revocation', '§4.3', { s: 'f' }, revoked('no-proof')),
  sealCase('S58', 'a revoked key’s seal, and the set itself not to hand', '§4.3', { s: 'd', frozen: null, proof: 'd' }, revoked('no-frozen-set')),
  sealCase('S17', 'a revoked key’s seal in the set and marked inside the exposure window needs the owner’s re-attestation: revoked', '§4.3', { s: 'e', proof: 'e' }, revoked('needs-re-attestation', true)),
  sealCase('S18', 'a revoked key’s seal in the set and outside the exposure window is retired, and carries the later revocation', '§4.3, §4.4', { s: 'd', proof: 'd' }, retired(false, { ...gammaEnded, 'revoked-since': T.since })),
  sealCase('S19', 'a revoked key’s seal whose proof does not walk is revoked', '§4.3', { s: 'f', proof: 'forgedRevoked' }, revoked('proof-root')),
  sealCase('S23', 'a proof that claims a larger tree than the set walks to the same root and is still refused: the size is the set’s', '§4.4', { s: LEAF0, proof: 'oversized' },
    leaf0 === K.gamma1.fingerprint ? revoked('proof-size') : unproven('proof-size', leaf0 === K.alpha1.fingerprint ? alphaEnded : { until: T.hold, successor: K.beta2.fingerprint })),
  sealCase('S50', 'a retired key’s seal in the set and inside the exposure window is retired, and says so', '§4.4', { s: 'h', proof: 'h' }, retired(true, { until: T.hold, successor: K.beta2.fingerprint })),
  sealCase('S51', 'the window flag turned off in the proof’s leaf walks to another root', '§4.4', { s: 'e', proof: 'eUnmarked' }, revoked('proof-root')),
  sealCase('S60', 'a second set, as truly signed, that the entry does not name proves nothing', '§4.4', { s: 'c', frozen: 'F1_second', proof: 'cInSecond' }, unproven('frozen-set-not-named'), { shown: SHOWN.unreliable }),
  sealCase('S61', 'a set the entry names, but which does not cover this signer', '§4.4', { ledger: 'L1_otherSet', s: 'c', frozen: 'F2', proof: 'cInF2' }, unproven('signer-not-covered'), { shown: SHOWN.unproven }),
  sealCase('S62', 'a frozen set signed by the old derived gardener key in place of the person key proves nothing', '§4.4', { frozen: 'F1_oldGardener', s: 'a', proof: 'a' }, unproven('frozen-set-unsigned'), { shown: SHOWN.unsigned }),
  sealCase('S63', 'an old key’s seal, and the set itself not to hand', '§4.4', { s: 'a', frozen: null, proof: 'a' }, unavailable('no-frozen-set')),
  sealCase('S64', 'a proof path in upper-case hex is refused', '§4.4', { s: 'a', proof: 'pathUpper' }, unproven('proof-malformed')),
  sealCase('S65', 'a proof path element with a tail that a lenient reader drops is refused', '§4.4', { s: 'a', proof: 'pathTail' }, unproven('proof-malformed')),
  sealCase('S66', 'a frozen set not in its one spelling is refused', '§4.4', { frozen: 'F1_loose', s: 'a', proof: 'a' }, unproven('frozen-set-malformed'), { shown: SHOWN.unreliable }),
  sealCase('S67', 'a frozen set without the garden root’s signature proves nothing: a stolen person key cannot rewrite the past', '§4.4', { frozen: 'F1_personOnly', s: 'a', proof: 'a' }, unproven('frozen-set-unsigned')),
  sealCase('S68', 'a key that ended and has no set yet: nothing it signed can be proved', '§4.4', { ledger: 'L2', s: 'byLost', frozen: 'F2', proof: 'lost' }, unproven('no-set-named', { until: T.lost, successor: K.beta3.fingerprint })),
  sealCase('S69', 'the same seal once a ledger names a set for that one key; the set has no window of its own', '§4.4', { ledger: 'L3', s: 'byLost', frozen: 'F2', proof: 'lost' }, retired(false, { until: T.lost, successor: K.beta3.fingerprint })),
  // signatures over the certificate and the ledger
  ledgerCase('S20', 'a certificate the root has not signed is refused, so nothing under it vouches', { certificate: 'C1_unsigned' }, refused('garden-root-signature')),
  ledgerCase('S26', 'a certificate signed by the person key in the root’s place is refused', { certificate: 'C1_byPerson' }, refused('garden-root-signature')),
  ledgerCase('S27', 'a certificate changed after signing is refused', { certificate: 'C1_tampered' }, refused('bad-signature')),
  ledgerCase('S21', 'a ledger signed by the old derived gardener key in place of the person key is refused', { ledger: 'L1_oldGardener' }, refused('person-signature')),
  ledgerCase('S25', 'a ledger signed by a person key the certificate does not list is refused', { ledger: 'L1_otherPerson' }, refused('person-signature')),
  ledgerCase('S28', 'a ledger the person key has not signed is refused', { ledger: 'L1_noPerson' }, refused('person-signature')),
  ledgerCase('S22', 'a ledger changed after signing (the revoked key re-marked retired) is refused', { ledger: 'L1_tampered' }, refused('bad-signature')),
  ledgerCase('S29', 'a root signature on a ledger that is not the pinned root’s is refused, though the person key signed too', { ledger: 'L1_otherRoot' }, refused('garden-root-signature')),
  ledgerCase('S91', 'the first ledger opens an epoch: by the person key alone it is refused, whatever this verifier has seen', { ledger: 'L1_noRoot' }, refused('garden-root-signature')),
  ledgerCase('S70', 'an ordinary ledger, by the person key alone, vouches', { ledger: 'L2' }, held('ok')),
  ledgerCase('S71', 'a ledger with no certificate', { certificate: null }, refused('no-certificate')),
  ledgerCase('S72', 'a ledger under another certificate than the one it names is refused', { certificate: 'C2', ledger: 'L3' }, refused('certificate-mismatch')),
  // the root pin
  ledgerCase('S24', 'a stranger’s certificate and ledger, whole and validly signed by their own keys, are refused: that root is not the pinned one', { ledger: 'stranger', s: 'byStranger' }, refused('root-not-pinned')),
  ledgerCase('S30', 'the release and the site name different roots: refused', { pins: 'conflict' }, refused('root-pin-conflict')),
  ledgerCase('S31', 'no pin from anywhere: refused, never taken on the certificate’s own word', { pins: 'none' }, refused('no-root-pin')),
  ledgerCase('S32', 'a site pin that no answer key signed is no pin', { ledger: 'stranger', s: 'byStranger', pins: 'siteForged' }, refused('no-root-pin')),
  ledgerCase('S33', 'a site pin by an answer key the verifier was not built with is no pin, though the certificate being judged lists it', { certificate: 'C2', ledger: 'L4', pins: 'siteByUnknown' }, refused('no-root-pin')),
  ledgerCase('S34', 'a site pin past its end is no pin', { pins: 'siteLapsed' }, refused('no-root-pin')),
  ledgerCase('S35', 'a verifier with no pin of its own takes the site’s, and says so', { pins: 'site' }, held('ok', { pin: 'site' })),
  ledgerCase('S36', 'a pin for another garden is no pin', { pins: 'otherGarden' }, refused('no-root-pin')),
  ledgerCase('S37', 'the release and the site name the same root: the release’s pin is the one used', { pins: 'agree' }, held('ok')),
  ledgerCase('S38', 'a site pin by the second answer key the verifier was built with', { pins: 'siteSecond' }, held('ok', { pin: 'site' })),
  // freshness, and what a later ledger may not change
  ledgerCase('S40', 'a ledger at its signed end: nothing is confirmed either way', { at: T.tooLate }, verdict('lapsed', { reason: 'ledger' })),
  ledgerCase('S48', 'a certificate at its signed end', { at: T.muchTooLate }, verdict('lapsed', { reason: 'certificate' })),
  ledgerCase('S41', 'a ledger with a lower number than one already accepted is refused', { seen: 'L2' }, refused('seq-behind')),
  ledgerCase('S42', 'the ledger already accepted, again', { seen: 'L1' }, held('ok')),
  ledgerCase('S43', 'another ledger under the number of the one already accepted is refused, however well signed', { ledger: 'L1_fork', seen: 'L1' }, refused('seq-fork')),
  ledgerCase('S44', 'the next ledger, which names the accepted one as its previous', { ledger: 'L2', seen: 'L1' }, held('ok')),
  ledgerCase('S45', 'the next number, but its previous is not the accepted ledger', { ledger: 'L2_unchained', seen: 'L1' }, refused('chain-broken')),
  ledgerCase('S46', 'a certificate with a lower number than one already accepted is refused', { ledger: 'L3', seen: 'L4' }, refused('seq-behind')),
  ledgerCase('S47', 'another certificate under the number of the one already accepted is refused', { certificate: 'C1_fork', ledger: null, seen: 'L1' }, refused('seq-fork')),
  ledgerCase('S49', 'the next certificate, but its previous is not the accepted one', { certificate: 'C2_unchained', ledger: null, at: T.later, seen: 'L3' }, refused('chain-broken')),
  ledgerCase('S80', 'the next ledger first names a set, with the root’s signature', { ledger: 'L3', seen: 'L2' }, held('ok')),
  ledgerCase('S81', 'the same ledger by the person key alone is refused', { ledger: 'L3_noRoot', seen: 'L2' }, refused('garden-root-signature')),
  ledgerCase('S82', 'a gap: an ordinary ledger that carries a set named in one this verifier never saw', { certificate: 'C2', ledger: 'L4', seen: 'L2' }, held('ok')),
  ledgerCase('S83', 'the next ledger opens an epoch, with the root’s signature', { ledger: 'L4_epoch3', seen: 'L3' }, held('ok')),
  ledgerCase('S84', 'the next ledger opens an epoch by the person key alone', { ledger: 'L4_epoch3_noRoot', seen: 'L3' }, refused('garden-root-signature')),
  ledgerCase('S85', 'a higher number with an earlier epoch is refused', { ledger: 'L5_epochBack', seen: 'L4_epoch3' }, refused('epoch-behind')),
  ledgerCase('S86', 'a named set changed to another', { ledger: 'L4_setRenamed', seen: 'L3' }, refused('frozen-changed')),
  ledgerCase('S87', 'a named set taken back to none', { ledger: 'L4_setDropped', seen: 'L3' }, refused('frozen-changed')),
  ledgerCase('S88', 'an ended key made active again', { ledger: 'L4_returned', seen: 'L3' }, refused('key-returned')),
  ledgerCase('S89', 'a revoked key re-marked as only retired', { ledger: 'L4_unrevoked', seen: 'L3' }, refused('key-returned')),
  ledgerCase('S90', 'a revoked key left out: its seals would read as an unknown signer’s', { ledger: 'L4_keyDropped', seen: 'L3' }, refused('key-dropped')),
  ledgerCase('S159', 'the next ledger lists the same key under a name that looks the same and is spelled with other characters', { ledger: 'L2_accentSplit', seen: 'L1_accent' }, refused('key-dropped')),
  ledgerCase('S92', 'across a gap too: an ended key made active again', { ledger: 'L4_returned', seen: 'L2' }, refused('key-returned')),
  ledgerCase('S93', 'across a gap too: a named set changed to another', { ledger: 'L4_otherSet', seen: 'L1' }, refused('frozen-changed')),
  ledgerCase('S94', 'a root pin learned from the site carries no ledger past epoch 2: a later era’s root comes in a release', { ledger: 'L4_epoch3', pins: 'site' }, refused('no-root-pin')),
  ledgerCase('S95', 'a number skipped because it was never published: the next ledger names the last published one', { ledger: 'L4_after2', seen: 'L2' }, held('ok')),
  ledgerCase('S96', 'the same, first naming a set by the person key alone', { ledger: 'L4_after2_noRoot', seen: 'L2' }, refused('garden-root-signature')),
  ledgerCase('S97', 'the first ledger published may have a higher number than 1', { ledger: 'L2_first', at: T.after }, held('ok')),
  ledgerCase('S98', 'the same by the person key alone', { ledger: 'L2_first_noRoot', at: T.after }, refused('garden-root-signature')),
  ledgerCase('S99', 'a ledger that says it is the first, to a verifier that has accepted one', { ledger: 'L5_first', seen: 'L3' }, refused('chain-broken')),
  // how long, and how far ahead
  ledgerCase('S100', 'a ledger issued a day and a second after this verifier’s clock', { at: '2030-05-31T11:59:59Z' }, refused('not-yet-valid')),
  ledgerCase('S101', 'the same a second later: a day allows for a clock that is wrong', { at: '2030-05-31T12:00:00Z' }, held('ok')),
  ledgerCase('S102', 'a certificate issued a day and a second after this verifier’s clock', { ledger: null, at: '2030-04-29T23:59:59Z' }, refused('not-yet-valid')),
  // the facts of a key that was listed before
  ledgerCase('S103', 'an ended key’s end moved', { ledger: 'L4_until', seen: 'L3' }, refused('key-changed')),
  ledgerCase('S104', 'a key’s start moved', { ledger: 'L4_from', seen: 'L3' }, refused('key-changed')),
  ledgerCase('S105', 'an ended key moved to the derived era', { ledger: 'L4_epoch', seen: 'L3' }, refused('key-changed')),
  ledgerCase('S106', 'a revoked key trusted for longer than was said', { ledger: 'L4_sinceLater', seen: 'L3' }, refused('key-changed')),
  ledgerCase('S107', 'a revoked key distrusted from earlier: more was learned', { ledger: 'L4_sinceEarlier', seen: 'L3' }, held('ok')),
  ledgerCase('S108', 'an ended key given another successor', { ledger: 'L4_successor', seen: 'L3' }, refused('key-changed')),
  ledgerCase('S109', 'an ended key given its first successor', { ledger: 'L5_successorFilled', seen: 'L4_noSuccessor' }, held('ok')),
  // a stolen person key, and the repair
  ledgerCase('S110', 'what a thief can do until the root answers: with the person key alone, a stranger’s key speaks as alpha', { ledger: 'X_adds', seen: 'L3', s: 'byStranger' }, held('ok')),
  ledgerCase('S111', 'the repair, after a false ledger that added a key: a new person key in a new certificate, and a ledger signed by the root and by it', { ledger: 'R5', seen: 'X_adds' }, held('ok')),
  ledgerCase('S112', 'the repair, after a false ledger that revoked an honest kin’s key', { ledger: 'R5', seen: 'X_revokes' }, held('ok')),
  ledgerCase('S113', 'the repair, after a false ledger with the highest number there is', { ledger: 'R5', seen: 'X_highest' }, held('ok')),
  ledgerCase('S114', 'the repair, after a false ledger that opened a false epoch through a gap', { ledger: 'R5', seen: 'X_epoch' }, held('ok')),
  ledgerCase('S115', 'after the repair, the stranger’s key is in no list', { ledger: 'R5', seen: 'X_adds', s: 'byStranger' }, held('unknown-signer')),
  ledgerCase('S116', 'the false ledger shown again after the repair', { ledger: 'X_adds', seen: 'R5' }, refused('seq-behind')),
  ledgerCase('S117', 'the repair without the root’s signature on its ledger: a verifier that holds the false ledger cannot see that this is the new key’s first one', { ledger: 'R5_noRoot', seen: 'X_adds' }, held('ok')),
  ledgerCase('S118', 'a new certificate with the same person key frees nothing: a key left out is still refused', { ledger: 'L4_dropped_C2', seen: 'L3' }, refused('key-dropped')),
  sealCase('S119', 'a frozen set signed by a person key that has since been revoked still counts: the root signed it too', '§4.4', { ledger: 'R5', seen: 'X_adds', s: 'a', proof: 'a' }, retired(false)),
  ledgerCase('S120', 'the repair, when the new certificate was accepted before the repaired ledger came', { ledger: 'R5', seen: 'X_adds_C2' }, held('ok')),
  ledgerCase('S121', 'the same without the root’s signature, for the same reason as S117', { ledger: 'R5_noRoot', seen: 'X_adds_C2' }, held('ok')),
  sealCase('S122', 'a repaired ledger that leaves the stolen person key out: the sets it signed stop counting, so it must be listed as revoked', '§4.4', { ledger: 'R5_personLeftOut', seen: 'X_adds', s: 'a', proof: 'a' }, unproven('frozen-set-unsigned'), { shown: SHOWN.unsigned }),
  // how long a site pin runs, and how far ahead it is dated
  ledgerCase('S123', 'a site pin that runs for 200 days', { pins: 'siteLongest' }, held('ok', { pin: 'site' })),
  ledgerCase('S124', 'a site pin that runs for 200 days and a second is no pin', { pins: 'siteTooLong' }, refused('no-root-pin')),
  ledgerCase('S125', 'a site pin issued a day after this verifier’s clock', { pins: 'siteAhead' }, held('ok', { pin: 'site' })),
  ledgerCase('S126', 'a site pin issued a day and a second after this verifier’s clock is no pin', { pins: 'siteTooFarAhead' }, refused('no-root-pin')),
  // a verifier that was off while the repair was published, and wakes to the ordinary ledger after it
  sealCase('S150', 'S122 for a verifier that holds the certificate alone: without the held ledger’s signer it cannot tell a repair from a fault, so it compares no list of keys', '§4.4', { ledger: 'R5_personLeftOut', seen: 'C1', s: 'a', proof: 'a' }, unproven('frozen-set-unsigned'), { shown: SHOWN.unsigned }),
  ledgerCase('S127', 'asleep during the repair, after a false ledger with the highest number', { ledger: 'R6', seen: 'X_highest' }, held('ok')),
  ledgerCase('S128', 'asleep during the repair, after a false ledger that revoked an honest kin’s key', { ledger: 'R6', seen: 'X_revokes' }, held('ok')),
  ledgerCase('S129', 'a new person key’s first ledger, whose previous is the accepted one, without the root’s signature', { ledger: 'R4_noRoot', seen: 'L3' }, refused('garden-root-signature')),
  ledgerCase('S130', 'the same with the root’s signature', { ledger: 'R4', seen: 'L3' }, held('ok')),
  // the garden, wherever one is named; and a pin at its very end
  ledgerCase('S131', 'a ledger of another garden, which names this certificate by its true hash', { ledger: 'L1_otherGarden' }, refused('certificate-mismatch')),
  sealCase('S132', 'a set of another garden, as truly signed and named by the entry', '§4.4', { ledger: 'L1_otherGardenSet', s: 'a', frozen: 'F1_otherGarden', proof: 'a' }, unproven('frozen-set-not-named'), { shown: SHOWN.unreliable }),
  ledgerCase('S133', 'a site pin at the very second of its end is no pin', { pins: 'siteEndsNow' }, refused('no-root-pin')),
  ledgerCase('S134', 'two keys break two rules: the first rule in the table gives the reason, whichever key stands first in the list', { ledger: 'L4_twoRules', seen: 'L3' }, refused('key-dropped')),
  // what a verifier holds is used when nothing is handed over
  sealCase('S135', 'neither a certificate nor a ledger is handed over, and this verifier holds both: an ended key’s seal is judged under them', '§4.2, §4.4', { certificate: null, ledger: null, seen: 'L1', s: 'a', proof: 'a' }, retired(false)),
  sealCase('S136', 'a seal its owner has opened, beside the changed file: the bytes are not the sealed ones', 'seal v2', { s: 'bOpen', file: 'bChanged' }, rejected('file-hash')),
  // shapes
  sealCase('S137', 'a set whose window ends before it begins, named by the entry', '§4.4', { ledger: 'L1_badSets', frozen: 'F1_windowBack', s: 'a', proof: 'a' }, unproven('frozen-set-malformed'), { shown: SHOWN.unreliable }),
  sealCase('S138', 'a set with no signers, named by the entry', '§4.4', { ledger: 'L1_badSets', frozen: 'F1_noSigners', s: 'h', proof: 'h' }, unproven('frozen-set-malformed', { until: T.hold, successor: K.beta2.fingerprint }), { shown: SHOWN.unreliable }),
  ledgerCase('S139', 'a site pin that ends before it starts is no pin, though its end is still ahead', { pins: 'siteEndsFirst' }, refused('no-root-pin')),
  sealCase('S140', 'a proof whose index is its size', '§4.4', { s: 'a', proof: 'indexIsSize' }, unproven('proof-malformed')),
  sealCase('S141', 'a proof whose leaf has a file hash in upper case: its shape is asked before whose leaf it is', '§4.4', { s: 'a', proof: 'leafUpper' }, unproven('proof-malformed')),
  // the root's signature, if there is one, completely; then the person's; then whether the root had to sign
  ledgerCase('S142', 'the root’s signature on a ledger does not hold, and the person’s is missing', { ledger: 'L1_badRootNoPerson' }, refused('bad-signature')),
  ledgerCase('S143', 'the first ledger without the root’s signature, and the person’s does not hold', { ledger: 'L1_noRootBadPerson' }, refused('bad-signature')),
  ledgerCase('S144', 'the first ledger with no signature at all', { ledger: 'L1_unsigned' }, refused('person-signature')),
  { ...statementCase('T11', 'a statement: nothing is handed over, and this verifier holds both', 'consent', 0, 'consent', retired(false)), certificate: null, ledger: null, seen: 'L1' },
  { ...successionCase('N27', 'a succession: nothing is handed over, and this verifier holds both', 'planned', {}, held('succession-confirmed', { successor: K.alpha2.fingerprint })), certificate: null, ledger: null, seen: 'L1' },
  // a newer certificate is never ignored
  sealCase('S145', 'a newer certificate is handed over alone, and the pair this verifier holds is older: it does not go back to that pair', '§4.2', { certificate: 'C2', ledger: null, seen: 'L1', s: 'b', at: T.later }, refused('certificate-mismatch')),
  sealCase('S146', 'S135 once the ledger this verifier holds has run out: it is not passed over', '§4.2', { certificate: null, ledger: null, seen: 'L1', s: 'a', proof: 'a', at: T.between }, verdict('lapsed', { reason: 'ledger' })),
  sealCase('S147', 'an ended companion’s key, its seal in the set: it goes by the set, as any ended key’s does', '§4.4, §4.7', { ledger: 'L1_endedBond', s: 'a', proof: 'a' }, retired(false)),
  sealCase('S149', 'a proof whose size is 2^53', '§4.4', { s: 'a', proof: 'sizeTooBig' }, unproven('proof-malformed')),
  sealCase('S148', 'a ledger is handed over without its certificate, and this verifier holds both: the held certificate does not step in', '§4.2', { certificate: null, seen: 'L1', s: 'b' }, refused('no-certificate')),
  // a paper is read from its file: one that is not canonical, and one that holds only `null` (R37)
  sealCase('S151', 'the named set, with a newline after it', '§4.4', { s: 'a', frozen: 'F1_newline', proof: 'a' }, unproven('frozen-set-malformed'), { shown: SHOWN.unreliable }),
  sealCase('S152', 'a set’s file that holds only `null`: it is there', '§4.4', { s: 'a', frozen: 'F1_null', proof: 'a' }, unproven('frozen-set-malformed'), { shown: SHOWN.unreliable }),
  sealCase('S153', 'a good proof, with a newline after it', '§4.4', { s: 'a', proof: 'aNewline' }, unproven('proof-malformed')),
  sealCase('S154', 'a proof’s file that holds only `null`: it is there', '§4.4', { s: 'a', proof: 'aNull' }, unproven('proof-malformed')),
  ledgerCase('S155', 'the site’s good pin, with a newline after it, is no pin', { pins: 'siteLoose' }, refused('no-root-pin')),
  ledgerCase('S156', 'nor is one that holds only `null`', { pins: 'siteNull' }, refused('no-root-pin')),
  // signed statements that are not seals: one leaf for each signer
  statementCase('T01', 'a consent signed by a retired key, in the frozen set', 'consent', 0, 'consent', retired(false)),
  statementCase('T02', 'an exit’s first signer, the kin', 'exit', 0, 'exitKin', retired(false)),
  statementCase('T03', 'the same exit’s second signer, the gardener, has a leaf of their own', 'exit', 1, 'exitGardener', retired(false, { until: T.hold, successor: K.person.fingerprint })),
  statementCase('T04', 'one signer’s proof does not stand for the other’s', 'exit', 1, 'exitKin', unproven('proof-other-leaf', { until: T.hold, successor: K.person.fingerprint })),
  statementCase('T05', 'a statement made with the old key after the cutover, and no proof', 'late', 0, null, unavailable('no-proof')),
  statementCase('T06', 'a seal’s leaf does not prove a statement', 'late', 0, 'a', unproven('proof-other-leaf')),
  statementCase('T07', 'a statement by an active key needs no proof', 'current', 0, null, held('ok')),
  statementCase('T08', 'signed bytes with no format line are no statement', 'noFormat', 0, null, rejected('format-line')),
  statementCase('T09', 'a statement whose signature does not hold', 'badSig', 0, null, rejected('bad-signature')),
  statementCase('T10', 'a seal’s own signed bytes are no statement, so one signature never has two kinds of leaf', 'sealAsStatement', 0, 'a', rejected('format-line')),
  statementCase('T12', 'a format line that ends in `/01`: it is a text, and no number', 'numberWithZero', 0, null, held('ok')),
  statementCase('T13', 'a byte order mark before the format line', 'byteOrderMark', 0, null, rejected('format-line')),
  // the site's answer keys. A receipt is an answer kept: the key that signed it may have retired since
  ...[
    ['A01', 'with no certificate, either key the verifier was built with is believed', 'answer', 'verifier2', { certificate: null }, verdict('answer-believed')],
    ['A02', 'with no certificate, no other key is', 'answer', 'verifier3', { certificate: null }, verdict('answer-refused', { reason: 'verifier-key' })],
    ['A03', 'a later answer key that a certificate under the release’s pin lists is believed', 'answer', 'verifier3', { certificate: 'C2' }, held('answer-believed')],
    ['A04', 'both answer keys are active during the overlap', 'answer', 'verifier1', {}, held('answer-believed')],
    ['A05', 'a live answer by a retired answer key is not believed', 'answer', 'verifier1', { certificate: 'C2' }, held('answer-refused', { reason: 'verifier-key' })],
    ['A06', 'a receipt by a retired answer key still is', 'receipt', 'verifier1', { certificate: 'C2' }, held('answer-believed')],
    ['A07', 'a receipt by a revoked answer key is not', 'receipt', 'verifier1', { certificate: 'C2_revoked' }, held('answer-refused', { reason: 'verifier-key' })],
    ['A08', 'the person key does not sign the site’s answers', 'answer', 'person', {}, held('answer-refused', { reason: 'verifier-key' })],
    ['A10', 'a certificate that lists no answer key leaves the built-in ones standing', 'answer', 'verifier1', { certificate: 'C1_noAnswerKey' }, held('answer-believed')],
    ['A09', 'under a pin learned from the site, a certificate adds no answer key: the site could announce its own', 'answer', 'verifier3', { certificate: 'C2', pins: 'site' }, held('answer-refused', { pin: 'site', reason: 'verifier-key' })],
    // A11 and A12 are the names of two rulings, so no case has them
    ['A13', 'an answer under a certificate the root has not signed: the built-in keys do not step in', 'answer', 'verifier1', { certificate: 'C1_unsigned' }, refused('garden-root-signature')],
    ['A14', 'an answer under a certificate that has run out: nor here', 'answer', 'verifier1', { at: T.muchTooLate }, verdict('lapsed', { reason: 'certificate' })],
    ['A15', 'an answer with an object inside, whose keys do not arrive in order', 'answer', 'nested', {}, held('answer-believed')],
    ['A16', 'no certificate is handed over: the one this verifier holds counts, and the ledger beside it, which has run out, is not asked', 'answer', 'verifier1', { certificate: null, seen: 'L1', at: T.tooLate }, held('answer-believed')],
    ['A17', 'a ledger that has run out is handed over beside a good certificate: an answer does not ask it', 'answer', 'verifier1', { ledger: 'L1', at: T.tooLate }, held('answer-believed')],
    ['A18', 'an answer with 1.5 in it (in `answersAsText`): it has no canonical form, so no signature by an answer key can hold', 'answer', 'float', {}, held('answer-refused', { reason: 'verifier-key' })],
    ['A19', 'an answer with 1.0 in it, signed over 1', 'answer', 'wholeAsFloat', {}, held('answer-refused', { reason: 'verifier-key' })],
    ['A20', 'an answer in whose inner object one key stands twice, signed over the last', 'answer', 'keyTwice', {}, held('answer-refused', { reason: 'verifier-key' })],
    ['A21', 'an answer with 2^53 + 1 in it, signed over 2^53, which a floating-point reader makes of it', 'answer', 'bigRounded', {}, held('answer-refused', { reason: 'verifier-key' })],
    ['A22', 'the same number, signed as it stands', 'answer', 'bigExact', {}, held('answer-refused', { reason: 'verifier-key' })],
    ['A23', 'an answer with one byte that is not UTF-8 (in `answersAsBytes`), signed over the text with a replacement character', 'answer', 'badByte', {}, held('answer-refused', { reason: 'verifier-key' })],
    ['A24', 'a good answer behind a byte order mark', 'answer', 'byteOrderMark', {}, held('answer-refused', { reason: 'verifier-key' })],
    ['A26', 'an answer with 64 objects and lists inside one another, itself the first', 'answer', 'levels64', {}, held('answer-believed')],
    ['A27', 'one with 65, truly signed over its text: it has no canonical form', 'answer', 'levels65', {}, held('answer-refused', { reason: 'verifier-key' })],
    ['A28', 'an answer with two keys that look the same, one with the accented letter as one character and one as two: they are two keys', 'answer', 'accentTwice', {}, held('answer-believed')],
    ['A29', 'an answer with a letter written as `\\u` and four full-width digits, signed over the letter', 'answer', 'wideEscape', {}, held('answer-refused', { reason: 'verifier-key' })],
    ['A30', 'an answer with 1 and a full-width 2 after it, signed over 12', 'answer', 'wideNumber', {}, held('answer-refused', { reason: 'verifier-key' })],
    ['A25', 'A23 under a certificate that has run out: the certificate is judged first, and the answer is not opened', 'answer', 'badByte', { at: T.muchTooLate }, verdict('lapsed', { reason: 'certificate' })],
  ].map(([id, title, use, answer, given, want]) => one('answer', id, title, '§4.2', { certificate: 'C1', ledger: null, at: T.later, use, answer, ...given }, want)),
  // documents as bytes
  ...DOCUMENTS.map(([id, title, d, reason]) => {
    const kind = d.certificate ? 'ledger' : 'certificate';
    return one('document', id, title, '§4.2', { document: id, certificate: d.certificate, ledger: null, at: T.after }, reason ? refused(reason) : held(`${kind}-accepted`));
  }),
  // production mode
  { ...sealCase('P1', 'a verifier in production mode refuses the fixture garden by name, before anything else', '§5.2', { s: 'b' }, verdict('fixture-refused')), mode: 'production' },
  one('document', 'P2', 'a certificate of the fixture garden that is itself being checked, in production', '§5.2', { mode: 'production', document: 'D40', certificate: null, ledger: null, at: T.after }, verdict('fixture-refused')),
  { ...sealCase('P3', 'production, under another garden’s certificate and ledger: a set of the fixture garden laid beside a good seal is not asked', '§5.2', { s: 'b', ledger: 'L1_elsewhere', pins: 'otherGarden' }, held('ok')), mode: 'production' },
  one('document', 'P4', 'a ledger of the fixture garden that is itself being checked, in production, under another garden’s certificate', '§5.2', { mode: 'production', pins: 'otherGarden', document: 'D01', certificate: 'C1_elsewhere', ledger: null, at: T.after }, verdict('fixture-refused')),
  one('countersign', 'P5', 'production, under another garden’s certificate and ledger: a counter-sign of the fixture garden', '§5.2', { ...ELSEWHERE, shipped: null, countersign: 'person', artifact: { name: 'starter.zip', sha256: ARTIFACT } }, verdict('fixture-refused')),
  successionCase('P6', 'the same with a succession of the fixture garden', 'planned', ELSEWHERE, verdict('fixture-refused')),
  one('answer', 'P7', 'production: a ledger of the fixture garden beside an answer is not looked at, not even for its garden', '§5.2', { ...ELSEWHERE, ledger: 'L1', use: 'answer', answer: 'verifier1' }, held('answer-believed')),
  one('document', 'P8', 'production: bytes that are not canonical name no garden, whatever stands in them', '§5.2', { mode: 'production', pins: 'otherGarden', document: 'D03', certificate: 'C1_elsewhere', ledger: null, at: T.after }, refused('not-canonical')),
  { ...statementCase('P9', 'production: a signed statement in whose bytes the fixture garden is named. What stands inside it is not asked', 'byPerson', 0, null, held('ok')), ...ELSEWHERE, frozen: null },
  sealCase('P10', 'production: a malformed certificate of another garden is handed over alone, and the held ledger, which stands in for the missing one, is of the fixture garden', '§5.2', { mode: 'production', pins: 'otherGarden', certificate: 'C1_elsewhereNumberless', ledger: null, seen: 'L1', s: 'b', at: T.after }, verdict('fixture-refused')),
  // the counter-sign
  ...[
    ['C1', 'a release counter-signed by the person key is let out', 'person', {}, 'countersigned'],
    ['C2', 'the old derived gardener key does not satisfy the counter-sign', 'gardener1', {}, 'countersign-missing', 'not-the-person-key'],
    ['C3', 'a kin key does not satisfy the counter-sign', 'alpha2', {}, 'countersign-missing', 'not-the-person-key'],
    ['C4', 'no counter-signature at all', 'none', {}, 'countersign-missing', 'no-signature'],
    ['C5', 'an artifact the statement does not name is not let out by it', 'person', { artifact: { name: 'other.zip', sha256: ARTIFACT } }, 'not-in-release'],
    ['C6', 'before the first ledger there is no counter-sign to ask for', 'none', { certificate: null, ledger: null }, 'not-required'],
    ['C7', 'a statement that names another ledger than the one in force is not read under it', 'underOther', {}, 'countersign-missing', 'other-ledger'],
    ['C8', 'an older release, under a newer ledger, with the certificate and ledger it was signed under beside it', 'person', { certificate: 'C2', ledger: 'L4', shipped: { certificate: 'C1', ledger: 'L1' } }, 'countersigned'],
    ['C9', 'the same release without them', 'person', { certificate: 'C2', ledger: 'L4' }, 'countersign-missing', 'other-ledger'],
    ['C10', 'a stranger’s ledger shipped beside a release proves nothing', 'underStranger', { shipped: { certificate: 'stranger', ledger: 'stranger' } }, 'countersign-missing', 'other-ledger'],
    ['C11', 'the named artifact with other bytes is not in the release', 'person', { artifact: { name: 'starter.zip', sha256: L.sha256(Buffer.from('other bytes')) } }, 'not-in-release'],
    ['C12', 'the person key’s name over a signature that does not hold', 'badSig', {}, 'countersign-missing', 'bad-signature'],
    ['C14', 'artifacts sorted by UTF-16 code units', 'sortedByUnits', { artifact: { name: '\ufb33.zip', sha256: ARTIFACT } }, 'countersigned'],
    ['C15', 'the same artifacts sorted by code point, as Swift and Python do unasked', 'sortedByPoints', { artifact: { name: '\ufb33.zip', sha256: ARTIFACT } }, 'countersign-missing', 'malformed'],
    ['C16', 'a statement of another garden, which names the ledger in force', 'otherGarden', {}, 'countersign-missing', 'other-ledger'],
    ['C18', 'a statement that names another ledger and is by a kin’s key: the ledger is asked about first', 'underOtherByKin', {}, 'countersign-missing', 'other-ledger'],
    ['C20', 'a statement that lists no artifact', 'noArtifact', {}, 'countersign-missing', 'malformed'],
    ['C21', 'a statement that lists an artifact with an empty name', 'emptyName', {}, 'countersign-missing', 'malformed'],
    ['C22', 'C8 once the ledger shipped with the release has run out, and the one in force has not: a shipped ledger is judged on its own day', 'person', { certificate: 'C2', ledger: 'L4', shipped: { certificate: 'C1', ledger: 'L1' }, at: T.between }, 'countersigned'],
    ['C24', 'C8 the other way round: the ledger shipped with the release is good, and newer than the one in force', 'underNewer', { shipped: { certificate: 'C2', ledger: 'L4' }, at: T.later }, 'countersign-missing', 'other-ledger'],
    ['C25', 'C8 with a statement dated in the last second there is: the shipped pair had run out by then, and no verifier stops there', 'lastSecond', { certificate: 'C2', ledger: 'L4', shipped: { certificate: 'C1', ledger: 'L1' } }, 'countersign-missing', 'other-ledger'],
    ['C27', 'the good counter-sign, with a newline after it', 'newline', {}, 'countersign-missing', 'malformed'],
    ['C28', 'C4 with a newline after it: bytes that cannot be read do not show whether a signature is missing', 'noneNewline', {}, 'countersign-missing', 'malformed'],
    ['C29', 'a counter-sign’s file that holds only `null`: it is there', 'null', {}, 'countersign-missing', 'malformed'],
    ['C30', 'a counter-sign’s file that holds an object with nothing in it', 'empty', {}, 'countersign-missing', 'no-signature'],
    ['C31', 'the good counter-sign with its `signature` taken out', 'fieldLeftOut', {}, 'countersign-missing', 'no-signature'],
    ['C32', 'the good one with an empty text for its `signature`', 'emptySignature', {}, 'countersign-missing', 'malformed'],
    ['C33', 'a counter-sign’s file that holds an empty list: that is no object, so nothing says a signature is missing', 'list', {}, 'countersign-missing', 'malformed'],
    ['C13', 'the site’s answer key does not satisfy the counter-sign', 'verifier1', {}, 'countersign-missing', 'not-the-person-key'],
  ].map(([id, title, by, given, v, reason = null]) =>
    one('countersign', id, title, '§4.5', { shipped: null, countersign: by, artifact: { name: 'starter.zip', sha256: ARTIFACT }, ...given }, verdict(v, { reason, pin: given.ledger === null ? null : 'release' }))),
  one(
    'countersign', 'C19', 'neither a certificate nor a ledger is handed over, and this verifier holds both: leaving them out does not avoid the counter-sign', '§4.5',
    { certificate: null, ledger: null, seen: 'L1', shipped: null, countersign: 'none', artifact: { name: 'starter.zip', sha256: ARTIFACT } },
    held('countersign-missing', { reason: 'no-signature' }),
  ),
  one(
    'countersign', 'C23', 'a certificate the root has not signed, and no ledger: the certificate is judged first', '§4.5',
    { certificate: 'C1_unsigned', ledger: null, shipped: null, countersign: 'none', artifact: { name: 'starter.zip', sha256: ARTIFACT } },
    refused('garden-root-signature'),
  ),
  one(
    'countersign', 'C26', 'nothing is handed over, and this verifier holds a certificate alone, which has run out: that is the verdict', '§4.5',
    { certificate: null, ledger: null, seen: 'C1', at: C1body.expires, shipped: null, countersign: 'person', artifact: { name: 'starter.zip', sha256: ARTIFACT } },
    verdict('lapsed', { reason: 'certificate' }),
  ),
  one(
    'countersign', 'C17', 'C8 for a verifier with the site’s pin alone, renewed since the statement: a pin is judged by the clock of today', '§4.5',
    { pins: 'siteRenewed', certificate: 'C2', ledger: 'L4', shipped: { certificate: 'C1', ledger: 'L1' }, countersign: 'person', artifact: { name: 'starter.zip', sha256: ARTIFACT } },
    held('countersigned', { pin: 'site' }),
  ),

  // part B. A succession statement: what a garden that holds no ledger of its own for the kin is shown
  ...[
    ['N01', 'a planned succession: the old key signs with the gardener', 'planned', 'alpha2'],
    ['N02', 'after a revoke the gardener certifies alone', 'afterRevoke', 'gamma2'],
    ['N03', 'the gardener’s own key: the garden root certifies', 'person', 'person'],
    ['N04', 'the old key ended in good order and was revoked later: what it signed before that stands', 'planned', 'alpha2', { ledger: 'L4_alphaRevoked' }],
    ['N05', 'the certifying key was revoked since, and the statement is in its set', 'planned', 'alpha2', { ledger: 'R7', frozen: 'F3', proof: 'certifier' }],
    ['N25', 'the person key was revoked, and the garden root certifies the new one alone', 'personRevoked', 'person2', { ledger: 'R7' }],
  ].map(([id, title, name, to, given = {}]) => successionCase(id, title, name, given, held('succession-confirmed', { successor: K[to].fingerprint }))),
  ...[
    ['N06', 'the same with no proof to hand', 'planned', 'certifier-standing', { ledger: 'R7', frozen: 'F3' }],
    ['N07', 'a planned succession the old key did not sign', 'noOld', 'old-key-signature'],
    ['N08', 'another old key signed in its place', 'oldIsAnother', 'old-key-signature'],
    ['N09', 'the old key’s signature does not hold', 'badOldSig', 'bad-signature'],
    ['N10', 'nobody certified it', 'noCertifier', 'certifier-signature'],
    ['N11', 'the kin certified their own succession', 'byKin', 'certifier-signature'],
    ['N12', 'the gardener certified their own succession', 'personByItself', 'certifier-signature'],
    ['N13', 'the certifier’s signature does not hold', 'badCertifierSig', 'bad-signature'],
    ['N14', 'the old derived gardener key certified it', 'byOldGardener', 'certifier-standing'],
    ['N15', 'a statement of another garden', 'otherGarden', 'other-garden'],
    ['N16', 'the old key is in no list', 'notListed', 'not-listed'],
    ['N17', 'it names another successor than the ledger does', 'otherSuccessor', 'ledger-disagrees'],
    ['N18', 'it names another holder', 'otherHolder', 'ledger-disagrees'],
    ['N19', 'it names another role', 'otherRole', 'ledger-disagrees'],
    ['N20', 'it says after a revoke, and the ledger says retired', 'notRevoked', 'ledger-disagrees'],
    ['N21', 'it says planned, and the old key was already revoked when it signed', 'plannedRevoked', 'ledger-disagrees'],
    ['N22', 'a succession of the garden root, which only a release’s pin can say', 'ofRoot', 'malformed'],
    ['N28', 'N01 with a newline after the statement', 'plannedNewline', 'malformed'],
    ['N29', 'a statement’s file that holds only `null`', 'null', 'malformed'],
    ['N23', 'after a revoke, with the revoked key’s signature on it', 'oldAfterRevoke', 'malformed'],
    ['N24', 'the certifying key has ended in good order, and its signature here is marked by the sweep', 'marked', 'certifier-standing', { ledger: 'R7_goodOrder', frozen: 'F3', proof: 'certifierMarked' }],
    ['N26', 'the old derived gardener key certified it, in the set and unmarked', 'byOldGardener', 'certifier-standing', { ledger: 'L1_epoch1Vouches', frozen: 'F4', proof: 'certifierEpoch1' }],
  ].map(([id, title, name, reason, given = {}]) => successionCase(id, title, name, given, held('succession-refused', { reason }))),

  // an owner's re-attestation of a revoked key's seal from the marked window (S17 is the same seal without one)
  attestCase('R01', 'the owner confirms it with their present key', 'owner', {}, confirmedByOwner),
  attestCase('R02', 'the confirming key has since retired, and the re-attestation is in its set', 'owner', { ledger: 'R7' }, confirmedByOwner, { frozen: 'F3', proof: 'attestation' }),
  ...[
    ['R03', 'that re-attestation with no proof to hand', 'owner', { ledger: 'R7' }, { frozen: 'F3', proof: null }],
    ['R04', 'a re-attestation that is itself marked by the sweep', 'marked', { ledger: 'R7' }, { frozen: 'F3', proof: 'attestationMarked' }],
    ['R05', 'the revoked key confirms its own seal', 'byRevoked'],
    ['R06', 'another kin confirms it', 'byAnother'],
    ['R07', 'the owner’s key under another kin’s name', 'underAnotherName'],
    ['R08', 'it lists another seal', 'otherLeaf'],
    ['R09', 'it lists this seal as one outside the window', 'unmarkedLeaf'],
    ['R10', 'it lists nothing', 'noLeaf'],
    ['R11', 'it is another garden’s', 'otherGarden'],
    ['R12', 'its signature does not hold', 'badSig'],
    ['R15', 'another derived key of the same kin confirms it, in the set and unmarked', 'byEpoch1', { ledger: 'L1_epoch1Vouches' }, { frozen: 'F4', proof: 'attestationEpoch1' }],
    ['R16', 'R02, had the confirming key been a companion’s, which speaks only with a bond', 'owner', { ledger: 'R7_bonded' }, { frozen: 'F3', proof: 'attestation' }],
    ['R18', 'R01 with a newline after the re-attestation', 'ownerNewline'],
    ['R19', 'a re-attestation’s file that holds only `null`: it is there', 'null'],
    ['R17', 'R01, had the confirming key been a companion’s: still active, and it confirms nothing', 'owner', { ledger: 'L1_bonded' }],
  ].map(([id, title, name, given = {}, proving]) => attestCase(id, title, name, given, revoked('re-attestation-refused', true), proving)),
  sealCase('R13', 'a re-attestation does not stand in for the set: this seal was never in it', '§4.3', { s: 'f', attest: { attestation: 'owner', frozen: null, proof: null } }, revoked('no-proof')),

  one(
    'statement', 'R14', 'a statement can be re-attested as a seal can', '§4.3',
    { ledger: 'R7', frozen: 'F3', statement: 'byPerson', signature: 0, proof: 'certifierMarked', attest: { attestation: 'ofStatement', frozen: null, proof: null } },
    retired(true, { until: T.recertified, successor: K.person2.fingerprint, 'revoked-since': T.lostSet }),
  ),

  // the garden root is replaced: a release brings the new pin, and the old root is an ended key in the ledger
  ledgerCase('G01', 'the new root’s certificate and the next ledger, to a verifier that remembers the old ones', { ledger: 'L4_newRoot', pins: 'newRoot', seen: 'L3' }, held('ok')),
  sealCase('G02', 'a set the old root signed still counts', '§4.4', { s: 'a', proof: 'a', ledger: 'L4_newRoot', pins: 'newRoot' }, retired(false)),
  sealCase('G03', 'the same when the old root was revoked: the person key signed the set too', '§4.4', { s: 'a', proof: 'a', ledger: 'L4_newRoot_revoked', pins: 'newRoot' }, retired(false)),
  sealCase('G04', 'the old root left out of the ledger: the sets it signed stop counting', '§4.4', { s: 'a', proof: 'a', ledger: 'L4_newRoot_leftOut', pins: 'newRoot' }, unproven('frozen-set-unsigned')),
  ledgerCase('G05', 'a verifier that still pins the old root', { ledger: 'L4_newRoot' }, refused('root-not-pinned')),
  ledgerCase('G06', 'the old root’s certificate, to a verifier that pins the new one', { ledger: 'L3', pins: 'newRoot' }, refused('root-not-pinned')),
  ledgerCase('G07', 'a later certificate by the old root', { ledger: 'L3', certificate: 'C3_oldRoot', pins: 'newRoot', seen: null }, refused('root-not-pinned')),
  ledgerCase('G08', 'a certificate that names the new root and is signed by the old one', { ledger: 'L4_newRoot', certificate: 'C2_newRoot_byOld', pins: 'newRoot' }, refused('garden-root-signature')),
  ledgerCase('G09', 'the release pins the new root while the site still names the old one', { ledger: 'L4_newRoot', pins: 'newRootOldSite' }, refused('root-pin-conflict')),

  // the root key was stolen: what a verifier accepted from the thief must not keep the honest new root out
  ledgerCase('G10', 'a thief with the root key: their certificate and ledger are accepted while the old root is pinned', { ledger: 'X_root' }, held('ok')),
  ledgerCase('G11', 'the release with the new root, to a verifier that accepted them', { ledger: 'L4_newRoot', pins: 'newRoot', seen: 'X_root' }, held('ok')),
  ledgerCase('G12', 'the same, to one that accepted only the thief’s certificate, with a key added to it', { ledger: 'L4_newRoot', pins: 'newRoot', seen: 'X_rootAnswerKey' }, held('ok')),
  ledgerCase('G13', 'a new root that only the site names frees nothing', { ledger: 'L4_newRoot', pins: 'siteNewRoot', seen: 'X_root' }, refused('seq-behind')),
  ledgerCase('G14', 'the release and the site both name the new root, to a verifier that accepted the thief’s documents', { ledger: 'L4_newRoot', pins: 'newRootBoth', seen: 'X_root' }, held('ok')),

  // the anchor record of a frozen set: whether it is this set's. It says nothing of when
  ...[
    ['K01', 'the anchor of this set', 'F1', null],
    ['K02', 'the anchor of another set', 'otherSet', 'other-set'],
    ['K03', 'it names this set, and its Bitcoin proof stamps another digest', 'otherDigest', 'other-digest'],
    ['K04', 'a token from one authority alone', 'oneAuthority', 'malformed'],
    ['K05', 'two tokens from one authority', 'sameAuthority', 'malformed'],
    ['K06', 'a token without its chain', 'noChain', 'malformed'],
    ['K11', 'a token whose authority has an empty name', 'emptyAuthority', 'malformed'],
    ['K07', 'no Bitcoin proof', 'noBitcoin', 'malformed'],
    ['K08', 'bytes that are no OpenTimestamps file', 'notAProof', 'malformed'],
    ['K09', 'an OpenTimestamps file that ends after the digest', 'nothingAfter', 'malformed'],
  ].map(([id, title, name, reason]) => one('anchor', id, title, '§4.4', { certificate: null, ledger: null, anchor: name, frozen: 'F1' }, verdict(reason ? 'anchor-refused' : 'anchor-names-set', { reason }))),
  one('anchor', 'K12', 'a set whose window ends before it begins, and a record that names that set’s own hash: a set that cannot be read has none', '§4.4', { certificate: null, ledger: null, anchor: 'malformedSet', frozen: 'F1_windowBack' }, verdict('anchor-refused', { reason: 'other-set' })),
  one('anchor', 'K13', 'a malformed record beside a malformed set: the record is asked about first', '§4.4', { certificate: null, ledger: null, anchor: 'noBitcoin', frozen: 'F1_windowBack' }, verdict('anchor-refused', { reason: 'malformed' })),
  ...[
    ['K14', 'the anchor of this set, and the set with a newline after it', 'F1', 'F1_newline', 'other-set'],
    ['K15', 'the same beside a set’s file that holds only `null`', 'F1', 'F1_null', 'other-set'],
    ['K16', 'a good record with a newline after it', 'F1_newline', 'F1', 'malformed'],
    ['K17', 'a record’s file that holds only `null`', 'null', 'F1', 'malformed'],
    ['K18', 'a set whose signatures are loosely written, its body the one the record names: the form asked about is the whole file’s', 'F1', 'F1_loose', 'other-set'],
  ].map(([id, title, name, frozen, reason]) => one('anchor', id, title, '§4.4', { certificate: null, ledger: null, anchor: name, frozen }, verdict('anchor-refused', { reason }))),
  one('anchor', 'K10', 'the anchor of a fixture garden’s set, in production', '§4.4', { mode: 'production', certificate: null, ledger: null, anchor: 'F1', frozen: 'F1' }, verdict('fixture-refused')),
];

// What waits for a ruling: not to be built against until there is one.
const OPEN = {
  S55: 'For the gardener (spec §4.7 requires the bond): is a companion’s seal with no valid bond refused, or accepted with a note? The word and the `bond` field are reserved until he answers.',
  S147: 'With S55: does a seal by an ended key that asks for a bond go by its frozen set alone? Until S55 is answered it does (the trust machinist, 27 Dec 2026, R4).',
  R17: 'With S55: may an active key that asks for a bond confirm its holder’s marked seal? Until S55 is answered it confirms nothing (the trust machinist, 27 Dec 2026, R4).',
  R16: 'With S55: may an ended key that asks for a bond confirm its holder’s marked seal? Until S55 is answered it confirms nothing (the trust machinist, 27 Dec 2026, R4).',
};
for (const c of CASES) if (OPEN[c.id]) c.open = OPEN[c.id];

// ── canonical JSON vectors (RFC 8785, the values these formats use) ─────────────────────────────────────────────────
const CANON = [
  {
    id: 'J1',
    title: 'RFC 8785 §3.2.3: keys sorted by UTF-16 code units',
    input: { '\u20ac': 'Euro Sign', '\r': 'Carriage Return', '\ufb33': 'Hebrew Letter Dalet With Dagesh', 1: 'One', '\ud83d\ude00': 'Emoji: Grinning Face', '\u0080': 'Control', '\u00f6': 'Latin Small Letter O With Diaeresis' },
  },
  { id: 'J8', title: '64 objects and lists inside one another, and a value in the innermost one', input: JSON.parse(nested(64)) },
  { id: 'J2', title: 'nesting, arrays kept in order, escapes, null and booleans', input: { b: [3, 1, 2], a: { z: null, y: true, x: false }, s: 'tab\tquote"back\\slash\u0001' } },
].map((c) => ({ ...c, canonical: L.canonical(c.input) }));
/** Rulings R17 and R22: a good certificate, no ledger, and none held. This is outside the format: the verifier stops with a named error and gives
 * no verdict at all, so these are no cases and have no `want`. The error's name is each verifier's own. */
const NO_VERDICT = [
  sealCase('E1', 'a seal, a good certificate and no ledger, and this verifier holds none', '§4.2', { ledger: null, s: 'b' }),
  { ...statementCase('E2', 'a statement, the same', 'consent', 0, 'consent'), ledger: null },
  successionCase('E3', 'a succession, the same', 'planned', { ledger: null }),
  one('countersign', 'E4', 'a counter-sign, the same: a certificate shows that this garden has the new keys, so the ledger is missing, not unneeded', '§4.5', { ledger: null, shipped: null, countersign: 'person', artifact: { name: 'starter.zip', sha256: ARTIFACT } }),
  one('countersign', 'E5', 'a counter-sign, nothing is handed over, and this verifier holds a good certificate alone', '§4.5', { certificate: null, ledger: null, seen: 'C1', shipped: null, countersign: 'person', artifact: { name: 'starter.zip', sha256: ARTIFACT } }),
].map(({ want, ...c }) => c);
const CANON_REFUSED = [
  { id: 'J3', title: 'a float is refused (no number formatting rule is needed)', json: '{"a":1.5}' },
  { id: 'J4', title: 'an integer past 2^53 is refused', json: '{"a":9007199254740993}' },
  { id: 'J5', title: 'a lone surrogate is refused', json: '{"a":"\\ud800"}' },
  { id: 'J6', title: '2^53 itself is refused: the largest integer is 2^53 - 1', json: '{"a":9007199254740992}' },
  { id: 'J9', title: '65 objects and lists inside one another are refused', json: nested(65) },
  { id: 'J7', title: 'the same below zero: the smallest is -(2^53 - 1)', json: '{"a":-9007199254740992}' },
];

export function build() {
  return {
    _what:
      'The shared test vectors of key architecture v2 (core rituals/specs/spec-key-architecture-v2.md §5, item 1). Every key here is a FIXTURE key from the public test seed (skills/bonsai-garden-keys/lib/fixture-keys.mjs): test material only, nothing real is signed with it, and the garden id is the reserved fixture id, refused by name in production. Made by key-v2-vectors.mjs; never edited by hand. The format is described in skills/bonsai-garden-keys/references/key-ledger-format.md. A case with `open` waits for a ruling.',
    format: 'bonsai-garden-key-v2-vectors/1',
    fixture: { garden: FIXTURE_GARDEN_ID, info: FIXTURE_INFO, labels: Object.fromEntries(Object.entries(K).map(([k, v]) => [k, { label: v.label, fp: v.fingerprint, pk: v.publicKeyHex }])) },
    timeline: T,
    files: FILES,
    seals: S,
    statements: ST,
    answers: ANSWERS,
    answersAsText: ANSWERS_AS_TEXT,
    answersAsBytes: ANSWERS_AS_BYTES,
    pins: PINS,
    seen: SEEN,
    certificates: CERTIFICATES,
    ledgers: LEDGERS,
    frozen: FROZEN,
    proofs: PROOFS,
    countersigns: COUNTERSIGNS,
    successions: SUCCESSIONS,
    attestations: ATTESTATIONS,
    anchors: ANCHORS,
    documents: DOCS,
    papersAsBytes: PAPERS_AS_BYTES,
    cases: CASES,
    noVerdict: NO_VERDICT,
    canonical: CANON,
    canonicalRefused: CANON_REFUSED,
  };
}

/** The accented letter and the lone accent stand in the file as escapes, so that no editor can turn one spelling into the other (R40). */
export const render = () => `${JSON.stringify(build(), null, 2).replace(/[\u00e9\u0301]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)}\n`;

if (import.meta.url === `file://${process.argv[1]}`) {
  const text = render();
  const arg = process.argv[2];
  if (arg === '--write') {
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, text);
    console.log(`wrote ${path.relative(process.cwd(), OUT)}: ${build().cases.length} cases, ${text.length} bytes`);
  } else if (arg === '--check') {
    const have = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : null;
    if (have !== text) {
      console.log(`key-v2-vectors: DRIFT, ${path.relative(process.cwd(), OUT)} is ${have === null ? 'missing' : 'not what this script makes'}`);
      process.exit(1);
    }
    console.log(`key-v2-vectors: ok, ${build().cases.length} cases`);
  } else {
    const b = build();
    console.log(`${b.cases.length} cases (${b.cases.filter((c) => c.open).length} open), ${Object.keys(b.ledgers).length} ledgers, ${Object.keys(b.frozen).length} frozen sets, ${b.canonical.length + b.canonicalRefused.length} canonical-JSON vectors`);
  }
}
