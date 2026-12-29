// ---
// id: 01MAW4HTHWYGKNZA6GD3WE6EP5
// title: test-ledger-paths — the verifier's real paths under a key ledger: every shared seal case, through the file and its sidecar
// type: script
// tended-by: baisai
// created: 2026-12-27
// updated: 2026-12-28
// ---
// lib/ledger-verdict.mjs decides and test-ledger-verdict.mjs holds it to the shared vectors. This holds the PATHS to it: a real file,
// a real sidecar, and what lib/verify.mjs answers when a caller hands over the ledger. Fixture keys only; the site is a stub in
// this process, so there is no network, no Keychain and no garden.
//
//   node test-ledger-paths.mjs [--no-mutants | --mutants <words>] [--vectors <file>]      exit 0 all hold
//
// The vectors' seals carry ids typed for the format, over files that carry none, and the verifier's own id rule refuses both, rightly.
// So the shared cases run in a copy of lib/ with that one rule off; the cases made here carry a generated id and run in lib/ as it is.
//
// A  the published path: every seal case of the shared vectors, and what is refused by the ledger is never sent to the site
// Q  the two questions to the site that ask nothing of a seal: a receipt, and one fingerprint. Under a ledger the certificate's keys decide
// B  the published path, cases made here: both must say yes, a second answer key, open seals (ruling R7), custody, v1, no ledger
// C  the garden's own path (`{ root }`), every shared seal case, in a garden whose key file still holds the key before the change
// D  the garden's path, cases made here: the key file is not asked, and as today without a ledger; then a pot and a bundle, where the
//    pot's or the package's own check and the ledger must both say yes
// E  the lines bin/sign.mjs prints, the same as the Python tool's: with no ledger not one byte differs from before key v2, and under one
//    each shared seal case has its first line, its stream, its exit code and the format's sentence
// F  the three programs from end to end, each run as it is over a verifier that is handed the ledger: bin/sign.mjs, tools/verify-many.mjs
//    and a package's own verify-manifest.mjs
// M  each guard broken in a copy, and watched to turn its own cases red

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as F from './lib/key-ledger-reader.mjs';
import { v2Payload } from './lib/seal-v2.mjs';
import { blake2b512Hex, canonicalMdBody } from './lib/embedded-format.mjs';
import { OPEN_FIELDS, openPayload } from './lib/verify.mjs';
import { ledgerWords } from './lib/ledger-verdict.mjs';
import { fixtureKey } from '../bonsai-garden-keys/lib/fixture-keys.mjs';

// An argument this test does not read would start every guard: refused, before any work.
const FLAGS = { '--no-mutants': 0, '--mutants': 1, '--vectors': 1 }; // how many values each takes
for (let i = 2; i < process.argv.length; i += 1 + FLAGS[process.argv[i]]) {
  const a = process.argv[i];
  if (!Object.hasOwn(FLAGS, a) || (FLAGS[a] && (process.argv[i + 1] ?? '--').startsWith('--'))) {
    console.error(`unknown argument or missing value: ${a}; known: --no-mutants | --mutants <words in a guard's name> | --vectors <file>`);
    process.exit(2);
  }
}
const WHICH = process.argv.includes('--mutants') ? process.argv[process.argv.indexOf('--mutants') + 1] : '';
const chosen = (list) => list.filter(([what]) => what.includes(WHICH));

const HERE = path.dirname(fileURLToPath(import.meta.url));
const vat = process.argv.indexOf('--vectors');
const VECTORS =
  vat > 0
    ? path.resolve(process.argv[vat + 1])
    : path.join(HERE, '..', 'bonsai-garden-keys', 'fixtures', 'key-v2-vectors.json');
const vectors = JSON.parse(fs.readFileSync(VECTORS, 'utf8'));
const TMP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ledger-paths-')));
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));

let failed = 0;
const row = (id, bad, text) => {
  if (bad.length) failed++;
  console.log(`${bad.length ? 'FAIL' : 'PASS'}  ${id} ${text}${bad.length ? `\n      ${bad.join('\n      ')}` : ''}`);
};
const key = (name) => fixtureKey(vectors.fixture.labels[name]?.label ?? name);
const bytes = (doc) => (doc ? Buffer.from(F.canonical(doc), 'utf8') : null);
const from = (table, name) => {
  if (name === null || name === undefined) return null;
  if (!Object.hasOwn(table, name)) throw new Error(`the vectors have no ${name}`);
  return table[name];
};
/** A paper as its file: the bytes the vectors give, or else its canonical form. */
const paper = (table, name) => {
  const given = vectors.papersAsBytes[table]?.[name];
  return given === undefined ? bytes(from(vectors[table], name)) : Buffer.from(given, 'base64');
};
const siteOf = (name) => (vectors.papersAsBytes.pins[name] === undefined ? bytes(from(vectors.pins, name).site) : paper('pins', name));
const proofOf = (name) => (vectors.papersAsBytes.proofs[name] === undefined ? from(vectors.proofs, name) : paper('proofs', name));
const pairOf = (p) =>
  p && {
    certificate: bytes(from(vectors.certificates, p.certificate)),
    ledger: bytes(from(vectors.ledgers, p.ledger)),
  };
const byId = (id) => vectors.cases.find((c) => c.id === id);

/** What a caller hands over for a vector's case. */
function trustOf(c) {
  const pins = from(vectors.pins, c.pins);
  return {
    mode: c.mode,
    at: c.at,
    pins: { release: pins.release, site: siteOf(c.pins) },
    seen: pairOf(c.seen && from(vectors.seen, c.seen)),
    ...pairOf(c),
    frozen: paper('frozen', c.frozen),
    proof: proofOf(c.proof),
    attest: c.attest && {
      attestation: paper('attestations', c.attest.attestation),
      frozen: paper('frozen', c.attest.frozen),
      proof: proofOf(c.attest.proof),
    },
  };
}

let places = 0;
/** A file and its sidecar in a folder of their own. */
function place(text, seal, name = 'note.txt') {
  const dir = path.join(TMP, `p${places++}`);
  fs.mkdirSync(dir);
  const file = path.join(dir, name);
  fs.writeFileSync(file, text);
  if (seal) fs.writeFileSync(path.join(dir, `.${name}.bonsaisig`), JSON.stringify(seal));
  return file;
}

/** A site that vouches for any seal whose signature holds under any fixture key, as the site will for old and new keys alike. */
const PKS = Object.fromEntries(
  Object.keys(vectors.fixture.labels).map((n) => [key(n).fingerprint, key(n).publicKeyHex]),
);
function site({ by = 'verifier2', down = false, shape = (text) => text } = {}) {
  const asked = [];
  const fetchImpl = async (_url, { body }) => {
    asked.push(body);
    if (down) throw new Error('no route');
    const q = JSON.parse(body);
    const fields = JSON.parse(q.payload.slice(q.payload.indexOf('\n') + 1));
    const pk = PKS[fields.fingerprint];
    const ok = !!pk && F.holds(pk, Buffer.from(q.payload, 'utf8'), q.signature);
    const answer = ok
      ? {
          ok,
          format: q.format,
          signer: q.signer,
          fingerprint: fields.fingerprint,
          role: fields.role,
          payload_sha256: createHash('sha256').update(q.payload).digest('hex'),
        }
      : { ok };
    if (ok) answer.response_sig = F.signWith(key(by).privateKey, Buffer.from(F.canonical(answer), 'utf8'));
    return new Response(shape(JSON.stringify(answer)), { status: 200 });
  };
  return { asked, fetchImpl };
}
/** One key twice: whoever reads loosely takes the second, over which the signature holds (ruling R26). */
const twice = (text) => text.replace('{', '{"ok":"",');
/** A byte order mark in front (ruling R27). */
const marked = (text) => Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(text)]);
const b64 = (name) => Buffer.from(key(name).publicKeyHex, 'hex').toString('base64');
const BUILT_IN = [b64('verifier1'), b64('verifier2')];
const POLICY = { v1: 'warn', 'sidecar-name': 'refuse', 'custody-fallback': 'refuse' };
const RETRY = { attempts: 1 };

const run = async (V, file, { trust, server = site(), pinnedKey = BUILT_IN, embedded = false } = {}) => {
  const opts = { trust, fetchImpl: server.fetchImpl, pinnedKey, policy: POLICY, retry: RETRY };
  const v = await (embedded ? V.verifyEmbeddedFilePublished : V.verifySidecarFilePublished)(file, opts);
  return { status: v.status, accepted: v.accepted, ended: v.ended, reason: v.reason, ledger: v.ledger, asked: server.asked.length };
};

// ── what is wanted ────────────────────────────────────────────────────────────────────────────────────────────────────

const SEALS = vectors.cases.filter((c) => c.kind === 'seal');
const NO_SLUG = 'bad-sidecar (signer is not a slug)';
/** The tool's word for a vector's verdict. The bytes are the tool's own to judge, so `file-hash` reads hash-mismatch, as today. */
const wanted = (c) => {
  // R33: a seal's shape is the program's to check, and it does so first. Ours takes a slug as signer; the format takes any name
  if (/[^a-z0-9-]/.test(from(vectors.seals, c.seal).signer ?? '')) return { status: NO_SLUG, asked: 0 };
  if (c.want.verdict === 'bond-unproven') return { status: 'bond-not-built', asked: 0 };
  const { verdict, reason } = c.want;
  // R7: of an open seal the tool says its own word. S136's was opened in 2030, which is ahead of the clock the tool reads
  if (from(vectors.seals, c.seal).open) return { status: 'open-malformed', asked: 1 };
  if (verdict === 'rejected' && reason === 'file-hash') return { status: 'hash-mismatch', asked: 1 };
  return { status: verdict, asked: verdict === 'ok' || verdict === 'retired' ? 1 : 0 };
};
/** Words that are not the vector's: the tool judges the bytes itself, and the bond is not built. */
const BY_BYTES = ['bond-not-built', 'hash-mismatch', 'open-malformed', NO_SLUG];
const CASES = new Map(
  SEALS.map((c) => {
    const want = wanted(c);
    return [
      c.id,
      async (V) => {
        const file = place(from(vectors.files, c.file), from(vectors.seals, c.seal));
        const v = await run(V, file, { trust: trustOf(c) });
        const accepted = v.status === 'ok' || v.accepted === true;
        const right =
          v.status === want.status &&
          v.asked === want.asked &&
          accepted === (want.status === 'ok') &&
          (v.ended === true) === (want.status === 'retired') &&
          (BY_BYTES.includes(want.status) || F.canonical(v.ledger) === F.canonical(c.want));
        return right
          ? null
          : `${c.id}: got ${v.status}, asked ${v.asked}, ${JSON.stringify(v.ledger)}; want ${JSON.stringify(want)}`;
      },
    ];
  }),
);

// ── cases made here ───────────────────────────────────────────────────────────────────────────────────────────────────

/** A seal over `text` by a fixture key; `over` adds or replaces fields before it is signed. */
function sealBy(name, text, over = {}) {
  const seal = {
    ...vectors.seals[name === 'alpha1' ? 'a' : 'b'],
    id: '01MAW4J858YM2GSGCAWBX1KCD5',
    target: 'notes/own.txt',
    'file-hash': F.fileHash(Buffer.from(text, 'utf8')),
    fingerprint: key(name).fingerprint,
    ...over,
  };
  delete seal.signature;
  return { ...seal, signature: F.signWith(key(name).privateKey, v2Payload(seal)) };
}
/** The trust of S11 with this one seal in the set, its ledger naming that set. */
function trustHolding(seal, { window = false, revoked = false } = {}) {
  const set = { ...vectors.frozen.F1.set, size: 1 };
  const leaves = F.sortLeaves([F.leafOf(seal, window)]);
  set.root = F.merkleRoot(leaves);
  const by = (names, format, body) =>
    names.map(([role, name]) => ({
      role,
      fp: key(name).fingerprint,
      sig: F.signWith(key(name).privateKey, F.signedBytes(format, body)),
    }));
  const names = [
    ['garden-root', 'root2'],
    ['person', 'person'],
  ];
  const frozen = { set, signatures: by(names, F.FROZEN_FORMAT, set) };
  const ledger = structuredClone(vectors.ledgers.L1.ledger);
  for (const e of ledger.keys) {
    if (e.frozen !== null) e.frozen = F.frozenHash(frozen);
    if (revoked && e.fp === seal.fingerprint) Object.assign(e, { status: 'revoked', since: e.until });
  }
  return {
    ...trustOf(byId('S11')),
    ledger: bytes({ ledger, signatures: by(names, F.LEDGER_FORMAT, ledger) }),
    frozen: bytes(frozen),
    proof: F.inclusionProof(leaves, 0),
  };
}
const TEXT = 'a line of its own\n';
/** Only a document can be open, and a document carries its id. */
const DOC = `---\nid: 01MAW4J858YM2GSGCAWBX1KCD5\n---\n${TEXT}`;
const CHANGED = `${DOC}changed\n`;
const openOver = (text) => ({
  target: 'notes/own.md',
  open: {
    reason: 'edits',
    closer: 'alpha',
    'ruled-by': 'alpha',
    'opened-at': new Date(Date.now() - 3600e3).toISOString().replace(/\.\d+/, ''),
    expires: new Date(Date.now() + 3600e3).toISOString().replace(/\.\d+/, ''),
    'open-hash': F.fileHash(Buffer.from(text, 'utf8')),
  },
});
const s10 = () => trustOf(byId('S10'));
const V1 = {
  signer: 'alpha',
  'body-hash': 'ab'.repeat(64),
  signature: 'AA==',
  timestamp: '2026-01-01T00:00:00Z',
};
const EMBEDDED = `---\ntitle: x\nsign:\n  signer: alpha\n  fingerprint: ${'a'.repeat(32)}\n  body-hash: ${'ab'.repeat(64)}\n  signature: AA==\n---\nbody\n`;
const good = () => place(TEXT, sealBy('alpha2', TEXT));
const old = () => place(TEXT, sealBy('alpha1', TEXT));
/** Certificate C2: verifier1 has ended, verifier3 is new. */
const second = (by) => () => [good(), { trust: trustOf(byId('S82')), server: site({ by }) }];

/** The format's own seal, as the vectors have it: only its id is wrong, and only for a tool that seals (ruling of 27 Dec 2026). */
const typedId = () => [place(vectors.files.b, vectors.seals.b), { trust: s10() }];

const MADE = [
  ['P1', 'no ledger at all: as today', () => [good(), { pinnedKey: b64('verifier2') }], 'ok', 1],
  ['P2', 'no ledger: an old key’s seal, as today', () => [old(), { pinnedKey: b64('verifier2') }], 'ok', 1],
  ['P3', 'an empty hand is no ledger', () => [old(), { pinnedKey: b64('verifier2'), trust: { pins: {} } }], 'ok', 1],
  [
    'P4',
    'the same old key under the ledger: a forgery made after the change',
    () => [old(), { trust: s10() }],
    'proof-unavailable',
    0,
  ],
  [
    'P5',
    'the ledger says yes and the site does not answer',
    () => [good(), { trust: s10(), server: site({ down: true }) }],
    'keys-unreachable',
    1,
  ],
  [
    'P6',
    'the ledger says yes and the site’s answer is by no key of its own',
    () => [good(), { trust: s10(), server: site({ by: 'stranger' }) }],
    'answer-forged',
    1,
  ],
  ['P7', 'an answer by a later key that the certificate lists', second('verifier3'), 'ok', 1],
  [
    'P8',
    'the same answer with no certificate',
    () => [good(), { pinnedKey: b64('verifier2'), server: site({ by: 'verifier3' }) }],
    'answer-forged',
    1,
  ],
  ['P9', 'a live answer by a built-in key that the certificate has retired', second('verifier1'), 'answer-forged', 1],
  [
    'P10',
    'production is the default: the fixture garden is refused',
    () => [good(), { trust: { ...s10(), mode: undefined } }],
    'fixture-refused',
    0,
  ],
  ['P11', 'a certificate and no ledger', () => [good(), { trust: { ...s10(), ledger: null } }], 'ledger-missing', 0],
  [
    'P12',
    'a ledger held and none handed over',
    () => [
      old(),
      { trust: { ...s10(), certificate: null, ledger: null, seen: pairOf({ certificate: 'C1', ledger: 'L1' }) } },
    ],
    'proof-unavailable',
    0,
  ],
  [
    'P13',
    'R7: an open document under an active key',
    () => [place(CHANGED, sealBy('alpha2', DOC, openOver(CHANGED)), 'note.md'), { trust: s10() }],
    'open',
    1,
  ],
  [
    'P14',
    'R7: an open document under an ended key, in the set',
    () => {
      const seal = sealBy('alpha1', DOC, openOver(CHANGED));
      return [place(CHANGED, seal, 'note.md'), { trust: trustHolding(seal) }];
    },
    'rejected',
    1,
  ],
  [
    'P15',
    'an ended key’s seal in the set',
    () => {
      const seal = sealBy('alpha1', TEXT);
      return [place(TEXT, seal), { trust: trustHolding(seal) }];
    },
    'retired',
    1,
  ],
  [
    'P16',
    'the same over other bytes',
    () => {
      const seal = sealBy('alpha1', TEXT);
      return [place('other\n', seal), { trust: trustHolding(seal) }];
    },
    'hash-mismatch',
    1,
  ],
  [
    'P17',
    'an ended key’s seal on the refused custody tier',
    () => {
      const seal = sealBy('alpha1', TEXT, { custody: 'software-fallback' });
      return [place(TEXT, seal), { trust: trustHolding(seal) }];
    },
    'custody-refused',
    1,
  ],
  ['P20', 'R26: an answer that can be read in two ways', () => [good(), { trust: s10(), server: site({ shape: twice }) }], 'answer-forged', 1],
  ['P21', 'R26: and with no ledger, as today', () => [good(), { pinnedKey: b64('verifier2'), server: site({ shape: twice }) }], 'ok', 1],
  ['P22', 'R27: an answer behind a byte order mark', () => [good(), { trust: s10(), server: site({ shape: marked }) }], 'answer-forged', 1],
  ['P23', 'R27: and with no ledger, as today', () => [good(), { pinnedKey: b64('verifier2'), server: site({ shape: marked }) }], 'ok', 1],
  ['P18', 'a v1 sidecar with a ledger in force', () => [place(TEXT, V1), { trust: s10() }], 'retired-v1', 0],
  [
    'P19',
    'a v1 seal inside the file, likewise',
    () => [place(EMBEDDED, null, 'note.md'), { trust: s10(), embedded: true }],
    'retired-v1',
    0,
  ],
  ['P20', 'a typed id: this program’s own id rule refuses the vectors’ seals', typedId, 'bad-sidecar: looks typed', 0],
];
/** `retired` is no yes: a program that asks for `accepted` stops at it, and `ended` alone says what it is. */
const ACCEPTED = ['ok'];
const short = (status) => (/^bad-sidecar .*looks typed/.test(status) ? 'bad-sidecar: looks typed' : status);
for (const [id, , make, status, asked] of MADE)
  CASES.set(id, async (V) => {
    const [file, opts] = make();
    const v = await run(V, file, opts);
    v.status = short(v.status);
    const accepted = v.status === 'ok' || v.accepted === true;
    const right = v.status === status && v.asked === asked && accepted === ACCEPTED.includes(status) && (v.ended === true) === (status === 'retired');
    return right
      ? null
      : `${id}: got ${v.status} accepted ${v.accepted} asked ${v.asked} (${v.reason}); want ${status}, asked ${asked}`;
  });

// ── the garden's own path ─────────────────────────────────────────────────────────────────────────────────────────────

/** A garden on the day of the change: its roster and key file still name alpha's key of before. No one else is in it. */
function gardenWith(name, says = null, as = name) {
  const root = path.join(TMP, `garden-${as}`);
  const dir = path.join(root, 'agents', 'alpha', 'identity');
  fs.mkdirSync(dir, { recursive: true });
  const { publicKeyHex, fingerprint } = key(name);
  fs.writeFileSync(path.join(dir, 'alpha-public-key.bin'), Buffer.from(publicKeyHex, 'hex'));
  fs.writeFileSync(path.join(dir, 'alpha-fingerprint.txt'), `${fingerprint}\n`);
  fs.writeFileSync(path.join(root, 'agents', 'registry.json'), JSON.stringify({ agents: [{ slug: 'alpha', fingerprint }] }));
  if (says) fs.writeFileSync(path.join(root, 'garden.json'), JSON.stringify(says));
  return root;
}
const GARDEN = gardenWith('alpha1');
/** `opts` are the verifier's own, so a case can leave the root out or name a pot. An error is a refusal, by its code. */
function runLocal(V, file, { embedded = false, ...opts } = {}) {
  try {
    const all = { root: GARDEN, policy: POLICY, pinnedKey: BUILT_IN, ...opts };
    return (embedded ? V.verifyEmbeddedFile : V.verifySidecarFile)(file, all);
  } catch (e) {
    return { status: `threw ${e.code ?? e.message}` };
  }
}
for (const c of SEALS) {
  const { status } = wanted(c);
  CASES.set(`g.${c.id}`, async (V) => {
    const v = runLocal(V, place(from(vectors.files, c.file), from(vectors.seals, c.seal)), { trust: trustOf(c) });
    const accepted = v.status === 'ok' || v.accepted === true;
    const right =
      v.status === status &&
      accepted === ACCEPTED.includes(status) &&
      (v.ended === true) === (status === 'retired') &&
      (BY_BYTES.includes(status) || F.canonical(v.ledger) === F.canonical(c.want));
    return right ? null : `garden ${c.id}: got ${v.status}, ${JSON.stringify(v.ledger)}; want ${status}`;
  });
}
const inSet = (text, over, at, name) => {
  const seal = sealBy('alpha1', text, over);
  return [place(at, seal, name), { trust: trustHolding(seal) }];
};
const fpOf = (name) => key(name).fingerprint;
const openNow = () => place(CHANGED, sealBy('alpha2', DOC, openOver(CHANGED)), 'note.md');
/** A pot that holds this key for alpha, a declared rehearsal unless the caller pins. */
const potOf = (name, pin = null) => ({ dir: name === 'alpha1' ? GARDEN : gardenWith(name, { 'lab-preview': true }), lab: !pin, pin });
const inPot = (name, [file, opts], pin) => [file, { ...opts, pot: potOf(name, pin) }];
/** What bundle-keys.mjs's keyFor gives: a key out of the package's own list, the pin already held to it. */
const inBundle = (name, [file, opts]) => [
  file,
  { ...opts, bundle: { signer: 'alpha', key: { publicKeyHex: key(name).publicKeyHex, fingerprint: fpOf(name), keyPath: 'list' } } },
];
// W7: a pot, a bundle and a vouch that say which garden they are of
const ELSEWHERE = '01MAWEY49J8F86MBKZACFX1QEQ';
const OURS = '0'.repeat(26);
const ROOT = F.readDocument(s10().certificate).certificate.keys.find((e) => e.role === 'garden-root' && e.status === 'active').fp;
const STOPPED = { stop: { status: 'ledger-refused', reason: 'damaged', ledger: null }, notes: [] };
const theirs = () => place(TEXT, sealBy('stranger', TEXT));
const potOfGarden = (garden, name, file, trust = s10()) => [
  file,
  { trust, pot: { dir: gardenWith(name, { 'lab-preview': true, ...(garden ? { garden } : {}) }, `${name}-pot-${places++}`), lab: true, pin: null } },
];
/** That pot with half a ledger of its own, and a caller that says nothing of a ledger. */
const potWithHalf = () => {
  const [file, { pot }] = potOfGarden(ELSEWHERE, 'stranger', theirs());
  fs.mkdirSync(path.join(pot.dir, 'key-ledger'));
  fs.writeFileSync(path.join(pot.dir, 'key-ledger', 'ledger.json'), '{');
  return [file, { pot }];
};
/** W14: the garden's own path, in a root that says it is of this garden. */
const rootOf = (garden, name) => gardenWith(name, garden ? { garden } : null, `${name}-root-${places++}`);
const rootWithHalf = (garden) => {
  const root = rootOf(garden, 'stranger');
  fs.mkdirSync(path.join(root, 'key-ledger'));
  fs.writeFileSync(path.join(root, 'key-ledger', 'ledger.json'), '{');
  return [theirs(), { root }];
};
/** W15: what verify-manifest.mjs hands over with a key home: the key, and the root whose roster is used, here with half a ledger. */
const fromHome = (garden) => {
  const [file, { root: roster }] = rootWithHalf(garden);
  const [, { bundle }] = inBundle('stranger', [file, {}]);
  return [file, { bundle: { ...bundle, roster } }];
};
const bundleOfGarden = (garden, name, file, trust = s10()) => {
  const [f, opts] = inBundle(name, [file, { trust }]);
  return [f, { ...opts, bundle: { ...opts.bundle, garden } }];
};
/** W19: a vouch by another garden's root, and what was found by that root. */
const vouchBy = (name, file, more) => bundleOfGarden(fpOf('stranger-root'), name, file, { ...s10(), of: fpOf('stranger-root'), ...more });
/** A pair that calls alpha1 active, in the place of the key after it. */
function trustInAlpha1() {
  const ledger = structuredClone(vectors.ledgers.L1.ledger);
  ledger.keys = ledger.keys
    .filter((e) => e.fp !== fpOf('alpha1'))
    .map((e) => (e.fp === fpOf('alpha2') ? { ...e, fp: fpOf('alpha1'), pk: key('alpha1').publicKeyHex } : e))
    .sort((a, b) => (a.fp < b.fp ? -1 : 1));
  const signatures = [['garden-root', 'root2'], ['person', 'person']].map(([role, name]) => ({
    role, fp: fpOf(name), sig: F.signWith(key(name).privateKey, F.signedBytes(F.LEDGER_FORMAT, ledger)),
  }));
  return { ...s10(), ledger: bytes({ ledger, signatures }) };
}
function twoWords(endedFirst) {
  const seal = sealBy('alpha1', TEXT);
  const [first, second] = endedFirst ? [trustHolding(seal), trustInAlpha1()] : [trustInAlpha1(), trustHolding(seal)];
  return bundleOfGarden(fpOf('stranger-root'), 'alpha1', place(TEXT, seal), { ...first, of: fpOf('stranger-root'), also: [second] });
}
const OWN = [
  ['G1', 'no ledger: the key in the garden’s file, as today', () => [old(), {}], 'ok'],
  ['G2', 'no ledger: the key after it is not known yet, as today', () => [good(), {}], 'bad-signature'],
  ['G3', 'an empty hand is no ledger', () => [old(), { trust: { pins: {} } }], 'ok'],
  ['G4', 'under the ledger the new key counts, though the file holds the old one', () => [good(), { trust: s10() }], 'ok'],
  ['G5', 'and the old key’s seal, made after the change, does not', () => [old(), { trust: s10() }], 'proof-unavailable'],
  ['G6', 'an ended key’s seal in the set', () => inSet(TEXT, {}, TEXT), 'retired'],
  ['G7', 'the same over other bytes', () => inSet(TEXT, {}, 'other\n'), 'hash-mismatch'],
  [
    'G8',
    'R7: an open document under an active key',
    () => [place(CHANGED, sealBy('alpha2', DOC, openOver(CHANGED)), 'note.md'), { trust: s10() }],
    'open',
  ],
  ['G9', 'R7: an open document under an ended key', () => inSet(DOC, openOver(CHANGED), CHANGED, 'note.md'), 'rejected'],
  [
    'G10',
    'an ended key’s seal on the refused custody tier',
    () => inSet(TEXT, { custody: 'software-fallback' }, TEXT),
    'custody-refused',
  ],
  ['G11', 'a v1 sidecar with a ledger in force', () => [place(TEXT, V1), { trust: s10() }], 'retired-v1'],
  [
    'G12',
    'a v1 seal inside the file, likewise',
    () => [place(EMBEDDED, null, 'note.md'), { trust: s10(), embedded: true }],
    'retired-v1',
  ],
  ['G13', 'production is the default', () => [good(), { trust: { ...s10(), mode: undefined } }], 'fixture-refused'],
  ['G14', 'a certificate and no ledger', () => [good(), { trust: { ...s10(), ledger: null } }], 'ledger-missing'],
  [
    'G15',
    'a ledger held and none handed over',
    () => [
      old(),
      { trust: { ...s10(), certificate: null, ledger: null, seen: pairOf({ certificate: 'C1', ledger: 'L1' }) } },
    ],
    'proof-unavailable',
  ],
  ['G16', 'a garden with no key file at all', () => [good(), { trust: s10(), root: path.join(TMP, 'none') }], 'ok'],
  [
    'G17',
    'a file that says another id than its seal',
    () => [place(DOC.replace('5\n---', '6\n---'), sealBy('alpha2', DOC.replace('5\n---', '6\n---')), 'note.md'), { trust: s10() }],
    'id-mismatch',
  ],
  [
    'G18',
    'the document verdict asks the ledger for its sidecar too',
    () => [place(DOC, sealBy('alpha1', DOC, { target: 'notes/own.md' }), 'note.md'), { trust: s10(), embedded: true }],
    'proof-unavailable',
  ],
  // a pot and a bundle: their own check and the ledger's, and both must say yes
  ['G19', 'a pot: the key it holds has ended and the seal is in the set', () => inPot('alpha1', inSet(TEXT, {}, TEXT)), 'retired'],
  ['G20', 'a pot: the same seal, made after the change', () => inPot('alpha1', [old(), { trust: s10() }]), 'proof-unavailable'],
  ['G22', 'a pot: the key it holds is the ledger’s', () => inPot('alpha2', [good(), { trust: s10() }]), 'ok'],
  ['G23', 'a pot that does not hold the ledger’s key', () => inPot('alpha1', [good(), { trust: s10() }]), 'bad-signature'],
  ['G24', 'a pot under the gardener’s pin for another key', () => inPot('alpha2', [good(), { trust: s10() }], fpOf('alpha1')), 'pin-mismatch'],
  ['G25', 'a pot, no ledger: as today', () => inPot('alpha1', [old(), {}]), 'ok'],
  [
    'G26',
    'R7: a pot’s open document under an ended key',
    () => inPot('alpha1', inSet(DOC, openOver(CHANGED), CHANGED, 'note.md')),
    'rejected',
  ],
  ['G27', 'R7: a pot’s open document under an active key', () => inPot('alpha2', [openNow(), { trust: s10() }]), 'open'],
  ['G28', 'a v1 seal in a pot', () => inPot('alpha1', [place(TEXT, V1), { trust: s10() }]), 'retired-v1'],
  ['G31', 'a bundle: an ended key’s seal in the set', () => inBundle('alpha1', inSet(TEXT, {}, TEXT)), 'retired'],
  ['G32', 'a bundle: the same key, after the change', () => inBundle('alpha1', [old(), { trust: s10() }]), 'proof-unavailable'],
  ['G33', 'a bundle: the ledger’s key', () => inBundle('alpha2', [good(), { trust: s10() }]), 'ok'],
  ['G34', 'a bundle whose list and pin gave another key', () => inBundle('alpha1', [good(), { trust: s10() }]), 'bad-signature'],
  ['G35', 'a bundle, no ledger: as today', () => inBundle('alpha1', [old(), {}]), 'ok'],
  [
    'G36',
    'R7: a bundle’s open document under an ended key',
    () => inBundle('alpha1', inSet(DOC, openOver(CHANGED), CHANGED, 'note.md')),
    'rejected',
  ],
  ['G37', 'R7: a bundle’s open document under an active key', () => inBundle('alpha2', [openNow(), { trust: s10() }]), 'open'],
  ['G21', 'a typed id is refused here too', typedId, 'bad-sidecar: looks typed'],
  ['G40', 'W6: a pot with another key says so', () => inPot('alpha1', [good(), { trust: s10() }]), 'bad-signature', /ledger lists the key.*the pot holds another/],
  ['G41', 'W6: and a bundle', () => inBundle('alpha1', [good(), { trust: s10() }]), 'bad-signature', /ledger lists the key.*own list holds another/],
  ['G42', 'W7: another garden’s pot beside our ledger', () => potOfGarden(ELSEWHERE, 'stranger', theirs()), 'ok'],
  ['G43', 'W7: another garden’s bundle', () => bundleOfGarden(ELSEWHERE, 'stranger', theirs()), 'ok'],
  ['G44', 'W7: another garden’s vouch, by its root', () => bundleOfGarden(fpOf('stranger-root'), 'stranger', theirs()), 'ok'],
  ['G65', 'W19: a pair found by that vouch’s root is asked, though it does not list it', () => vouchBy('stranger', theirs(), {}), 'unknown-signer'],
  ['G66', 'W19: two pairs, and the second says no', () => vouchBy('alpha2', good(), { also: [{ ...s10(), at: '2031-06-01T00:00:00Z' }] }), 'lapsed'],
  ['G67', 'W19: two pairs, and both say yes', () => vouchBy('alpha2', good(), { also: [s10()] }), 'ok'],
  ['G68', 'W19: a second one that may not be believed', () => vouchBy('alpha2', good(), { also: [{ ...s10(), ledger: null }] }), 'ledger-missing'],
  ['G69', 'W19: two pairs, one says yes and the other that the key has ended', () => twoWords(false), 'retired'],
  ['G70', 'W19: the same, the other way round', () => twoWords(true), 'retired'],
  ['G45', 'W7: that pot, with one of our ended keys', () => potOfGarden(ELSEWHERE, 'alpha1', old()), 'proof-unavailable'],
  ['G46', 'W7: that bundle, likewise', () => bundleOfGarden(ELSEWHERE, 'alpha1', old()), 'proof-unavailable'],
  ['G47', 'W7: a pot that names no garden', () => potOfGarden(null, 'stranger', theirs()), 'unknown-signer'],
  ['G48', 'W7: a pot of our garden', () => potOfGarden(OURS, 'stranger', theirs()), 'unknown-signer'],
  ['G49', 'W7: a vouch by our root', () => bundleOfGarden(ROOT, 'stranger', theirs()), 'unknown-signer'],
  ['G50', 'W7: a garden’s id not written as one', () => potOfGarden(ELSEWHERE.toLowerCase(), 'stranger', theirs()), 'unknown-signer'],
  [
    'G51',
    'W7: beside a ledger that cannot be read',
    () => potOfGarden(ELSEWHERE, 'stranger', theirs(), { ...s10(), ledger: Buffer.from('{') }),
    'ledger-refused',
  ],
  ['G52', 'W1: a stop refuses', () => [good(), { trust: STOPPED }], 'ledger-refused', /^damaged$/],
  ['G53', 'W1: in another garden’s pot too', () => potOfGarden(ELSEWHERE, 'stranger', theirs(), STOPPED), 'ledger-refused', /^damaged$/],
  ['G54', 'W1: and a v1 seal', () => [place(TEXT, V1), { trust: STOPPED }], 'retired-v1'],
  ['G55', 'W12: a pot’s own ledger is asked, and does not give way to its registry', potWithHalf, 'ledger-refused'],
  ['G56', 'W14: a planted garden’s own path, beside our ledger', () => [theirs(), { trust: s10(), root: rootOf(ELSEWHERE, 'stranger') }], 'ok'],
  ['G57', 'W14: the same with one of our ended keys', () => [old(), { trust: s10(), root: rootOf(ELSEWHERE, 'alpha1') }], 'proof-unavailable'],
  ['G58', 'W14: a root without garden.json', () => [theirs(), { trust: s10(), root: rootOf(null, 'stranger') }], 'unknown-signer'],
  ['G61', 'W14: a planted garden’s own ledger is asked on its own path', () => rootWithHalf(ELSEWHERE), 'ledger-refused'],
  ['G71', 'W28: a pot whose garden.json holds a fingerprint names no garden', () => potOfGarden(fpOf('stranger-root'), 'stranger', theirs()), 'unknown-signer'],
  ['G72', 'W28: and a root', () => [theirs(), { trust: s10(), root: rootOf(fpOf('stranger-root'), 'stranger') }], 'unknown-signer'],
  ['G62', 'W13: one beside no garden.json is not read', () => rootWithHalf(null), 'ok'],
  ['G63', 'W15: a key home’s key, and the roster garden’s own ledger', () => fromHome(ELSEWHERE), 'ledger-refused'],
  ['G64', 'W15 and W13: one beside no garden.json is not read', () => fromHome(null), 'ok'],
];
for (const [id, , make, status, says = /^/] of OWN)
  CASES.set(id, async (V) => {
    const v = runLocal(V, ...make());
    v.status = short(v.status);
    const accepted = v.status === 'ok' || v.accepted === true;
    return v.status === status && accepted === ACCEPTED.includes(status) && (v.ended === true) === (status === 'retired') && says.test(v.reason ?? '')
      ? null
      : `${id}: got ${v.status} accepted ${v.accepted} (${v.reason}); want ${status}`;
  });

// W14 and v1: a planted garden's old seals read as they do today, and one that names a key of ours does not
for (const [id, name, accepted] of [['G59', 'stranger', true], ['G60', 'alpha1', false]])
  CASES.set(id, async (V) => {
    const v = runLocal(V, place(TEXT, v1By(name, TEXT)), { trust: s10(), root: rootOf(ELSEWHERE, name) });
    return v.status === 'retired-v1' && v.accepted === accepted ? null : `${id}: got ${v.status} accepted ${v.accepted} (${v.reason}); want accepted ${accepted}`;
  });

// ── R. a v1 seal and the registry ─────────────────────────────────────────────────────────────────────────────────────
// It counts only if the registry lists its signer by exactly that name, with the key on disk. No ledger here: this is today's path.

/** A garden with a key file for each name in `files`, and a registry of these bytes, or none. */
function listing(files, registry) {
  const root = path.join(TMP, `listing-${places++}`);
  for (const [slug, name] of Object.entries(files)) {
    const dir = path.join(root, 'agents', slug, 'identity');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `${slug}-public-key.bin`), Buffer.from(key(name).publicKeyHex, 'hex'));
  }
  if (registry !== null) fs.writeFileSync(path.join(root, 'agents', 'registry.json'), typeof registry === 'string' ? registry : JSON.stringify(registry));
  return root;
}
const v1Raw = (by, hash) => F.signWith(key(by).privateKey, Buffer.from(hash, 'hex'));
/** The forms a v1 seal has here. Each gives [file, options]; a picture's embedded seal is sign.py's alone. */
const V1_FORMS = {
  sidecar: (signer, by) => [place(TEXT, { ...v1By(by, TEXT), signer })],
  'a picture’s sidecar': (signer, by) => [place(TEXT, { ...v1By(by, TEXT), signer }, 'picture.png')],
  document: (signer, by) => [place(v1Document(signer, by, 'body\n', 'body\n'), null, 'note.md'), { embedded: true }],
  'an open document': (signer, by) => [place(v1Document(signer, by, 'body\n', 'changed\n'), null, 'note.md'), { embedded: true }],
};
/** A document sealed over `sealed` that now reads `now`; it carries an open block when the two differ. */
function v1Document(signer, by, sealed, now) {
  const hashOf = (body) => blake2b512Hex(canonicalMdBody(`---\ntitle: x\n---\n${body}`));
  const hash = hashOf(sealed);
  const lines = (name, fields) => [`${name}:`, ...Object.entries(fields).map(([k, v]) => `  ${k}: ${JSON.stringify(v)}`)];
  const sign = lines('sign', { signer, fingerprint: fpOf(by), 'body-hash': hash, signature: v1Raw(by, hash) });
  const { open } = openOver(now);
  const fields = { ...open, 'sealed-hash': hash, 'open-hash': hashOf(now) };
  const block = Object.fromEntries(OPEN_FIELDS.map((k) => [k, fields[k]]));
  const opened = sealed === now ? [] : lines('open', { ...block, signature: F.signWith(key(by).privateKey, openPayload(block)) });
  return ['---', 'title: x', ...sign, ...opened, '---', now].join('\n');
}
const listed = (...rows) => ({ agents: rows.map(([slug, name]) => (name ? { slug, fingerprint: fpOf(name) } : { slug })) });
/** [id, what, the signer's name in the seal, the key that made it, the garden, what is wanted; null: as today] */
const V1_ROWS = [
  ['v1.1', 'listed with this key', 'alpha', 'alpha1', () => listing({ alpha: 'alpha1' }, listed(['alpha', 'alpha1'])), null],
  ['v1.2', 'listed with another key', 'alpha', 'alpha2', () => listing({ alpha: 'alpha2' }, listed(['alpha', 'alpha1'])), 'bad-signature'],
  ['v1.3', 'the name with ./ before it', './alpha', 'alpha2', () => listing({ alpha: 'alpha2' }, listed(['alpha', 'alpha1'])), 'unknown-signer'],
  ['v1.4', 'the name in capitals', 'ALPHA', 'alpha2', () => listing({ alpha: 'alpha2' }, listed(['alpha', 'alpha1'])), 'unknown-signer'],
  ['v1.5', 'a name nobody listed', 'omega', 'alpha2', () => listing({ alpha: 'alpha1', omega: 'alpha2' }, listed(['alpha', 'alpha1'])), 'unknown-signer'],
  ['v1.6', 'listed without a fingerprint', 'alpha', 'alpha1', () => listing({ alpha: 'alpha1' }, listed(['alpha', null])), 'unknown-signer'],
  ['v1.7', 'a registry that cannot be read', 'alpha', 'alpha1', () => listing({ alpha: 'alpha1' }, '{'), 'unknown-signer'],
  ['v1.8', 'no registry', 'alpha', 'alpha1', () => listing({ alpha: 'alpha1' }, null), 'unknown-signer'],
  ['v1.9', 'a registry in another shape', 'alpha', 'alpha1', () => listing({ alpha: 'alpha1' }, { agents: { alpha: fpOf('alpha1') } }), 'unknown-signer'],
  ['v1.10', 'a registry that is null', 'alpha', 'alpha1', () => listing({ alpha: 'alpha1' }, 'null'), 'unknown-signer'],
  ['v1.11', 'listed twice, with two keys', 'alpha', 'alpha1', () => listing({ alpha: 'alpha1' }, listed(['alpha', 'alpha1'], ['alpha', 'alpha2'])), 'bad-signature'],
  ['v1.12', 'no name, and a row without one', '', 'alpha1', () => listing({ '': 'alpha1' }, listed(['', 'alpha1'])), 'unknown-signer'],
  ...[7, true, [fpOf('alpha1')]].map((fingerprint, i) => [
    `v1.${13 + i}`,
    `the fingerprint listed is no text: ${JSON.stringify(fingerprint)}`,
    'alpha',
    'alpha1',
    () => listing({ alpha: 'alpha1' }, { agents: [{ slug: 'alpha', fingerprint }] }),
    'unknown-signer',
  ]),
];
for (const [id, what, signer, by, garden, want] of V1_ROWS)
  CASES.set(id, async (V) => {
    const wrong = [];
    for (const [form, make] of Object.entries(V1_FORMS)) {
      const [file, opts] = make(signer, by);
      const v = runLocal(V, file, { trust: null, root: garden(), ...opts });
      const right = want ?? (form === 'an open document' ? 'open' : 'retired-v1');
      if (v.status !== right || v.accepted !== (right === 'retired-v1')) wrong.push(`${form}: got ${v.status} accepted ${v.accepted}; want ${right}`);
    }
    return wrong.length ? `${id} ${what}: ${wrong.join('; ')}` : null;
  });

// ── Q. a receipt, and the question about one fingerprint ──────────────────────────────────────────────────────────────

const ENVELOPE = { envelopeSha256: 'ab'.repeat(32), rootFingerprint: 'cd'.repeat(16), sequence: 1 };
const signedBy = (by, body, shape = (text) => text) =>
  shape(JSON.stringify({ ...body, response_sig: F.signWith(key(by).privateKey, Buffer.from(F.canonical(body), 'utf8')) }));
const receiptBy = (by, shape) =>
  signedBy(
    by,
    { format: 'test-receipt/1', ok: true, envelope_sha256: ENVELOPE.envelopeSha256, root_fingerprint: ENVELOPE.rootFingerprint, sequence: 1, received_at: '2030-07-01T00:00:00Z' },
    shape,
  );
/** The built-in key is verifier1: retired under C2, revoked under C2_revoked. */
const retiredKey = () => trustOf(byId('A05'));
const revokedKey = () => trustOf(byId('A07'));
const receipt = (by, trust, shape) => async (V) => {
  const r = await V.published.adjudicateReceipt({ text: receiptBy(by, shape), expect: ENVELOPE, format: 'test-receipt/1', pinnedKey: b64('verifier1'), trust });
  return r.ok ? 'believed' : r.status;
};
const lookup = (by, trust, shape) => async (V) => {
  let asked = 0;
  const fetchImpl = async () => {
    asked++;
    return new Response(signedBy(by, { ok: false, lapsed: true, fingerprint: ENVELOPE.rootFingerprint }, shape), { status: 200 });
  };
  const r = await V.published.lookupFingerprint({ fingerprint: ENVELOPE.rootFingerprint, fetchImpl, pinnedKey: b64('verifier1'), trust, retry: RETRY });
  return `${r.status} ${asked}`;
};
/** An answer nobody signed, with `n` lists or objects inside one another and `inside` in the innermost: its status, and never a stop. */
const deepLookup = (n, open, close, inside) => async (V) => {
  const text = `{"ok":true,"response_sig":"AAAA","x":${open.repeat(n)}${inside}${close.repeat(n)}}`;
  const fetchImpl = async () => new Response(text, { status: 200 });
  const r = await V.published.lookupFingerprint({ fingerprint: ENVELOPE.rootFingerprint, fetchImpl, pinnedKey: b64('verifier1'), trust: null, retry: RETRY });
  return r.status;
};
const ASKED = [
  ['Q31', 'R36: 20,000 lists inside one another', deepLookup(20000, '[', ']', '1'), 'answer-forged'],
  ['Q32', 'R36: and 20,000 objects', deepLookup(20000, '{"a":', '}', '1'), 'answer-forged'],
  ['Q33', 'a day under 20,000 lists is still the miss', deepLookup(20000, '[', ']', '"2030-06-01"'), 'miss'],
  ['Q34', 'and under 20,000 objects', deepLookup(20000, '{"a":', '}', '1900000000'), 'miss'],
  ['Q1', 'no ledger: a receipt by the built-in key, as today', receipt('verifier1', null), 'believed'],
  ['Q2', 'a receipt by the built-in key, since retired', receipt('verifier1', retiredKey()), 'believed'],
  ['Q3', 'a receipt by the built-in key, since revoked', receipt('verifier1', revokedKey()), 'receipt-forged'],
  ['Q4', 'a receipt by a later key', receipt('verifier3', retiredKey()), 'believed'],
  ['Q5', 'a receipt, and no ledger that may be believed', receipt('verifier1', STOPPED), 'receipt-unchecked'],
  ['Q6', 'R26: a receipt that can be read in two ways', receipt('verifier3', retiredKey(), twice), 'receipt-forged'],
  ['Q7', 'R26: and with no ledger, as today', receipt('verifier1', null, twice), 'believed'],
  ['Q8', 'no ledger: a fingerprint, answered by the built-in key', lookup('verifier1', null), 'lapsed 1'],
  ['Q9', 'answered by the built-in key, since retired', lookup('verifier1', retiredKey()), 'answer-forged 1'],
  ['Q10', 'and since revoked', lookup('verifier1', revokedKey()), 'answer-forged 1'],
  ['Q11', 'answered by a later key', lookup('verifier3', retiredKey()), 'lapsed 1'],
  ['Q12', 'no ledger that may be believed: nothing is sent', lookup('verifier1', STOPPED), 'answer-unchecked 0'],
  ['Q13', 'R26: an answer that can be read in two ways', lookup('verifier3', retiredKey(), twice), 'answer-forged 1'],
  ['Q14', 'R27: a receipt’s bytes behind a byte order mark', receipt('verifier3', retiredKey(), marked), 'receipt-forged'],
  ['Q15', 'R27: and with no ledger, as today', receipt('verifier1', null, marked), 'believed'],
  ['Q16', 'R27: a fingerprint’s answer, the same', lookup('verifier3', retiredKey(), marked), 'answer-forged 1'],
];
for (const [id, what, ask, want] of ASKED)
  CASES.set(id, async (V) => {
    const got = await ask(V);
    return got === want ? null : `${id} ${what}: got ${got}; want ${want}`;
  });

const wrongIn = async (V, ids) => {
  const wrong = new Map();
  for (const id of ids) {
    const said = await CASES.get(id)(V).catch((e) => `${id}: threw ${e.message}`);
    if (said) wrong.set(id, said);
  }
  return wrong;
};

/** What a lib/ exports: verify.mjs, and beside it `published`, its published-keys.mjs. */
const libAt = async (lib) => {
  const from = (name) => import(pathToFileURL(path.join(lib, name)).href);
  return { ...(await from('verify.mjs')), published: await from('published-keys.mjs') };
};
/** A copy of lib/ whose id rule is off, with `file` as given: what it exports. */
let copies = 0;
async function copyOf(source, file = 'verify.mjs') {
  const dir = path.join(TMP, `copy-${copies++}`);
  fs.cpSync(path.join(HERE, 'lib'), path.join(dir, 'lib'), { recursive: true });
  fs.copyFileSync(path.join(HERE, 'seal-policy.json'), path.join(dir, 'seal-policy.json'));
  const rule = path.join(dir, 'lib', 'ulid-rule.mjs');
  let text = fs.readFileSync(rule, 'utf8');
  for (const [is, off] of [
    ['  const rnd = value.slice(10);\n', '  return null;\n'],
    ['  if (!carriesId(p)) return', '  if (p) return'],
  ]) {
    if (text.split(is).length !== 2) throw new Error('the id rule is written another way now');
    text = text.replace(is, () => off);
  }
  fs.writeFileSync(rule, text);
  fs.writeFileSync(path.join(dir, 'lib', file), source);
  return libAt(path.join(dir, 'lib'));
}
const SOURCE = fs.readFileSync(path.join(HERE, 'lib', 'verify.mjs'), 'utf8');
const V = await libAt(path.join(HERE, 'lib'));
const shared = await copyOf(SOURCE);
row(
  'A',
  [
    ...(
      await wrongIn(
        shared,
        SEALS.map((c) => c.id),
      )
    ).values(),
  ].slice(0, 8),
  `published: ${SEALS.length} shared seal cases, and what the ledger refuses is not sent`,
);
row(
  'B',
  [
    ...(
      await wrongIn(
        V,
        MADE.map(([id]) => id),
      )
    ).values(),
  ],
  `published: ${MADE.length} cases made here`,
);

row(
  'C',
  [
    ...(
      await wrongIn(
        shared,
        SEALS.map((c) => `g.${c.id}`),
      )
    ).values(),
  ].slice(0, 8),
  `garden: ${SEALS.length} shared seal cases, in a garden that still holds the old key`,
);
row(
  'D',
  [
    ...(
      await wrongIn(
        V,
        OWN.map(([id]) => id),
      )
    ).values(),
  ],
  `garden: ${OWN.length} cases made here`,
);

row('Q', [...(await wrongIn(V, ASKED.map(([id]) => id))).values()], `${ASKED.length} receipts and questions about a fingerprint`);

// ── E. the lines printed ──────────────────────────────────────────────────────────────────────────────────────────────

/** A v1 sidecar whose signature holds: accepted with a warning while the policy says so. */
const v1By = (name, text) => {
  const hash = F.fileHash(Buffer.from(text, 'utf8'));
  const { fingerprint, privateKey } = key(name);
  return { ...V1, fingerprint, 'body-hash': hash, signature: F.signWith(privateKey, Buffer.from(hash, 'hex')) };
};
row('R', [...(await wrongIn(V, V1_ROWS.map(([id]) => id))).values()], `a v1 seal and the registry: ${V1_ROWS.length} rows, each as ${Object.keys(V1_FORMS).join(', ')}`);
const runOut = () => {
  const at = (h) => new Date(Date.now() - h * 3600e3).toISOString().replace(/\.\d+/, '');
  return { open: { ...openOver(CHANGED).open, 'opened-at': at(2), expires: at(1) } };
};
const oldOpen = (at, over = {}) => place(at, sealBy('alpha1', DOC, { ...openOver(CHANGED), ...over }), 'note.md');
/** [what, file, exit code, stdout, stderr], word for word as before this tool knew a ledger. */
const BEFORE = [
  ['ok', () => old(), 0, `ok       DIR/note.txt  sealed at notes/own.txt
  sidecar:     DIR/.note.txt.bonsaisig
  signer:      alpha
  sealed as:   owner: alpha
  id:          01MAW4J858YM2GSGCAWBX1KCD5
  sealed at:   notes/own.txt  (found at no seal root)
  key:         agents/alpha/identity/alpha-public-key.bin
  fingerprint: fb74e496f6e9cc2dc85ab4608c988a1d
  timestamp:   2030-02-01T10:00:00Z
`, ''],
  ['a seal by a key the garden does not know', () => good(), 1, '', `FAIL     DIR/note.txt  [bad-signature]
  why:       the fingerprint is not the signer's key
  signer:    alpha
  sealed as: owner: alpha
  timestamp: 2030-06-05T10:00:00Z
`],
  ['other bytes', () => place('other\n', sealBy('alpha1', TEXT)), 1, '', `FAIL     DIR/note.txt  [hash-mismatch]
  signer:    alpha
  sealed as: owner: alpha
  timestamp: 2030-02-01T10:00:00Z
`],
  ['no sidecar', () => place(TEXT, null), 1, `no-sidecar DIR/note.txt
  expected: DIR/note.txt.bonsaisig
`, ''],
  ['open', () => oldOpen(CHANGED), 3, `OPEN     DIR/note.md
  reason:   edits
  closer:   alpha  (their act closes it)
  ruled by: alpha
  expires:  WHEN
`, ''],
  ['open, and changed again', () => oldOpen(`${CHANGED}more\n`), 1, '', `FAIL     DIR/note.md  [open-drift]
  signer:    alpha
  sealed as: owner: alpha
  timestamp: 2030-02-01T10:00:00Z
`],
  ['open, and run out', () => oldOpen(CHANGED, runOut()), 1, '', `FAIL     DIR/note.md  [open-expired]
  expired WHEN; the closer is alpha
`],
  ['the refused custody tier', () => place(TEXT, sealBy('alpha1', TEXT, { custody: 'software-fallback' })), 1, '', `FAIL     DIR/note.txt  [custody-refused]
  why:       the seal rests on the software-fallback custody tier, which the policy refuses outside the lab preview
  signer:    alpha
  sealed as: owner: alpha
  timestamp: 2030-02-01T10:00:00Z
`],
  ['v1, accepted', () => place(TEXT, v1By('alpha1', TEXT)), 0, `ok       DIR/note.txt  [retired-v1]
  sidecar:     DIR/.note.txt.bonsaisig
  signer:      alpha
  key:         agents/alpha/identity/alpha-public-key.bin
  fingerprint: fb74e496f6e9cc2dc85ab4608c988a1d
  timestamp:   2026-01-01T00:00:00Z
`, `WARN     DIR/note.txt  [retired-v1] a v1 seal signs the body (embedded) or the bytes (sidecar) but none of its own metadata: frontmatter, timestamp and target are unsigned. Re-seal as v2: sign.py sign <file> --as <slug>
`],
  ['v1, over other bytes', () => place('other\n', v1By('alpha1', TEXT)), 1, '', `FAIL     DIR/note.txt  [hash-mismatch]
  signer:    alpha
  timestamp: 2026-01-01T00:00:00Z
`],
];
const plain = (text, file) =>
  text.replaceAll(path.dirname(file), 'DIR').replace(/(expires:  |expired )\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ/g, '$1WHEN');
{
  const bad = [];
  for (const [what, make, code, out, err] of BEFORE) {
    const file = make();
    const args = [path.join(HERE, 'bin', 'sign.mjs'), 'verify-sidecar', '--file', file, '--keys', 'garden'];
    const p = spawnSync(process.execPath, args, { encoding: 'utf8', env: { ...process.env, BONSAI_GARDEN: GARDEN } });
    const got = [p.status, plain(p.stdout, file), plain(p.stderr, file)];
    if (JSON.stringify(got) !== JSON.stringify([code, out, err])) bad.push(`${what}: ${JSON.stringify(got)}`);
  }
  row('E1', bad, `with no ledger, ${BEFORE.length} verdicts print the same stdout, stderr and exit code as before`);
}

/** bin/sign.mjs's reportVerdict from this source, as a function: { code, out, err }. */
async function reporterOf(source) {
  const tail = 'main().catch(';
  if (source.split(tail).length !== 2) throw new Error('sign.mjs ends another way now');
  const file = path.join(HERE, 'bin', 'sign.mjs');
  const lib = (s) => s.replace(/from '(\.[^']+)'/g, (_, p) => `from '${pathToFileURL(path.resolve(path.dirname(file), p)).href}'`);
  const copy = path.join(TMP, `sign-${copies++}.mjs`);
  fs.writeFileSync(copy, `${lib(source.slice(0, source.indexOf(tail)))}\nexport { reportVerdict };\n`);
  const { reportVerdict } = await import(pathToFileURL(copy).href);
  return (result, file) => {
    const said = { out: [], err: [] };
    const { log, error } = console;
    console.log = (s) => said.out.push(s);
    console.error = (s) => said.err.push(s);
    try {
      return { code: reportVerdict(result, file, result.sidecarPath), ...said };
    } finally {
      Object.assign(console, { log, error });
    }
  };
}
/** What is wrong with these lines, or null: the form the lead set for both tools, 27 Dec 2026. */
function wrongLines({ code, out, err }, file, status, { reason = null, sentence = null }) {
  const [exit, first, lines, other] =
    status === 'ok'
      ? [0, `ok       ${file}`, out, err]
      : status === 'retired'
        ? [4, `retired  ${file}`, out, err]
        : [1, `FAIL     ${file}  [${status}${reason ? `: ${reason}` : ''}]`, err, out];
  if (code !== exit) return `exit ${code}, not ${exit}`;
  // an ok line may go on to say where the file was sealed, as it does today
  if (status === 'ok' ? !lines[0]?.startsWith(first) : lines[0] !== first) return `first line ${lines[0]}`;
  if (other.length) return `on the other stream: ${other[0]}`;
  const says = lines.filter((l) => l.startsWith('  says:')).map((l) => l.slice(7).trim());
  return says.join('|') === (sentence ?? '') ? null : `says ${says.join('|') || 'nothing'}`;
}
const LINES = new Map([
  ...SEALS.map((c) => {
    const { status } = wanted(c);
    // over changed bytes, or with no bond reader, the word printed is this tool's own, and the ledger's sentence is not for it
    const word = BY_BYTES.includes(status) ? {} : { reason: c.want.reason, sentence: c.shown ?? ledgerWords(c.want) };
    const make = () => [place(from(vectors.files, c.file), from(vectors.seals, c.seal)), { trust: trustOf(c) }];
    return [c.id, { lib: shared, make, status, word }];
  }),
  ['the bytes changed under an ended key', { lib: V, make: () => inSet(TEXT, {}, 'other\n'), status: 'hash-mismatch', word: {} }],
  ['an open document under an ended key', { lib: V, make: () => inSet(DOC, openOver(CHANGED), CHANGED, 'note.md'), status: 'rejected', word: {} }],
  ['a v1 seal, refused under a ledger', { lib: V, make: () => [place(TEXT, v1By('alpha1', TEXT)), { trust: s10() }], status: 'retired-v1', word: {} }],
  ['a certificate and no ledger', { lib: V, make: () => [good(), { trust: { ...s10(), ledger: null } }], status: 'ledger-missing', word: {} }],
]);
const wrongPrinted = (report, ids) => {
  const wrong = new Map();
  for (const id of ids) {
    const { lib, make, status, word } = LINES.get(id);
    const [file, opts] = make();
    const said = wrongLines(report(runLocal(lib, file, opts), file), file, status, word);
    if (said) wrong.set(id, `${id}: ${said}`);
  }
  // words no path gives today: none of them may ever pass
  const odd = { 'a word it does not know': { status: 'new-word', ledger: { verdict: 'new-word', reason: 'why' } }, 'retired, and not ended': { status: 'retired', accepted: true, ledger: { verdict: 'retired' } }, 'retired by no ledger': { status: 'retired', ended: true } };
  for (const [what, result] of Object.entries(odd)) {
    const { code, out, err } = report(result, 'x');
    if (code !== 1 || out.length || !err[0].startsWith(`FAIL     x  [${result.status}`)) wrong.set(what, `${what}: exit ${code}, ${[...out, ...err][0]}`);
  }
  return wrong;
};
const SIGN = fs.readFileSync(path.join(HERE, 'bin', 'sign.mjs'), 'utf8');
{
  const report = await reporterOf(SIGN);
  const bad = [...wrongPrinted(report, LINES.keys()).values()].slice(0, 8);
  const open = report(runLocal(V, ...MADE.find(([id]) => id === 'P13')[2]()), 'x');
  if (open.code !== 3 || open.out[0] !== 'OPEN     x' || open.err.length) bad.push(`open under the ledger: exit ${open.code}, ${open.out[0]}`);
  row('E2', bad, `under a ledger, ${LINES.size} verdicts print the form agreed with sign.py, and a word not known is a FAIL`);
}

// ── F. the programs ───────────────────────────────────────────────────────────────────────────────────────────────────

const CORE = path.join(HERE, '..', '..');
const MANY = 'tools/verify-many.mjs';
const MANIFEST = 'skills/bonsai-garden-core-plugin/scripts/verify-manifest.mjs';
const CLI = 'skills/bonsai-garden-sign/bin/sign.mjs';
const VERIFY = 'skills/bonsai-garden-sign/lib/verify.mjs';
/**
 * The programs and the sign skill, laid out as in core, with two things of the test's own: verify.mjs hands every call the trust in
 * $TEST_TRUST (no program loads a ledger yet), and bundle-keys.mjs gives the key named in $TEST_BUNDLE. `edits` breaks a program.
 */
function programs(edits = {}) {
  const root = path.join(TMP, `core-${copies++}`);
  const sign = path.join(root, 'skills', 'bonsai-garden-sign');
  for (const p of ['lib', 'bin', 'custody', 'sign-service.mjs', 'seal-policy.json'])
    fs.cpSync(path.join(HERE, p), path.join(sign, p), { recursive: true });
  for (const p of [MANY, MANIFEST]) {
    fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true });
    fs.copyFileSync(path.join(CORE, p), path.join(root, p));
  }
  for (const [p, edit] of Object.entries(edits)) {
    const file = path.join(root, p);
    fs.writeFileSync(file, edit(fs.readFileSync(file, 'utf8')));
  }
  const lib = path.join(sign, 'lib');
  fs.renameSync(path.join(lib, 'verify.mjs'), path.join(lib, 'verify-real.mjs'));
  fs.writeFileSync(
    path.join(lib, 'verify.mjs'),
    `import fs from 'node:fs';
import * as R from './verify-real.mjs';
export * from './verify-real.mjs';
const t = process.env.TEST_TRUST;
const own = t ? JSON.parse(fs.readFileSync(t, 'utf8'), (_k, v) => (v?.type === 'Buffer' ? Buffer.from(v.data) : v)) : {};
export const verifySidecarFile = (f, o = {}) => R.verifySidecarFile(f, { ...o, ...own });
export const verifyEmbeddedFile = (f, o = {}) => R.verifyEmbeddedFile(f, { ...o, ...own });
`,
  );
  fs.writeFileSync(
    path.join(lib, 'bundle-keys.mjs'),
    `export const loadBundle = () => ({ garden: process.env.TEST_GARDEN, body: {} });
export const keyFor = () => JSON.parse(process.env.TEST_BUNDLE);
`,
  );
  return root;
}
/** Run a program over what a case made: { code, out, err }. */
function runs(root, program, args, trust, { input, garden = GARDEN, holds = 'alpha1', of = 'test', keyHome = null } = {}) {
  const env = { ...process.env, BONSAI_GARDEN: garden, TEST_TRUST: '', TEST_GARDEN: of };
  env.TEST_BUNDLE = JSON.stringify({ publicKeyHex: key(holds).publicKeyHex, fingerprint: fpOf(holds), keyPath: 'list' });
  delete env.BONSAI_KEY_HOME;
  if (keyHome) env.BONSAI_KEY_HOME = keyHome;
  if (trust) {
    env.TEST_TRUST = path.join(TMP, `trust-${places++}.json`);
    fs.writeFileSync(env.TEST_TRUST, JSON.stringify({ trust, pinnedKey: BUILT_IN }));
  }
  const p = spawnSync(process.execPath, [path.join(root, program), ...args], { encoding: 'utf8', env, input });
  return { code: p.status, out: p.stdout, err: p.stderr };
}
/** A package of one file whose manifest `by` sealed; the manifest's own trust comes with it when `held` is asked for. */
function packageBy(by, { held = null, over = {}, fields = {} } = {}) {
  const skill = '---\nname: alpha\n---\nbody\n';
  const files = { 'alpha/SKILL.md': createHash('sha256').update(skill).digest('hex') };
  const text = JSON.stringify({ slug: 'alpha', owner: 'alpha', version: '1', build: 'b1', algorithm: 'sha256', files, ...fields });
  const seal = sealBy(by, text, { target: 'MANIFEST.json', ...over });
  const file = place(text, seal, 'MANIFEST.json');
  fs.writeFileSync(path.join(path.dirname(file), 'SKILL.md'), skill);
  return { dir: path.dirname(file), trust: held ? trustHolding(seal, held) : s10() };
}
/** The keys skill beside the sign skill, for the two runs that need it. */
const KEYS = 'skills/bonsai-garden-keys/bin/keys.mjs';
const withKeys = (root) => {
  for (const skill of ['bonsai-garden-keys', 'bonsai-garden-mark'])
    if (!fs.existsSync(path.join(root, 'skills', skill)))
      fs.cpSync(path.join(CORE, 'skills', skill), path.join(root, 'skills', skill), { recursive: true });
  return root;
};
/** A roster root that says it is of `garden`, and the key of `name` in a key home that says nothing. */
const withHome = (name, garden) => ({ garden: rootOf(garden, name), keyHome: rootOf(null, name) });
const PROGRAMS = {
  // bin/sign.mjs under a pot and a bundle
  'sign: a pot, retired': (r) => {
    const [file, { trust }] = inSet(TEXT, {}, TEXT);
    const pot = gardenWith('alpha1', { 'lab-preview': true });
    const p = runs(r, CLI, ['verify-sidecar', '--file', file, '--keys', 'pot', '--pot', pot], trust);
    return p.code === 4 && p.out.startsWith(`retired  ${file}\n  says:`) && !/pot-ok/.test(p.out) && !p.err;
  },
  'sign: a pot, ok': (r) => {
    const file = good();
    const pot = gardenWith('alpha2', { 'lab-preview': true });
    const p = runs(r, CLI, ['verify-sidecar', '--file', file, '--keys', 'pot', '--pot', pot], s10());
    return p.code === 0 && p.out.startsWith(`pot-ok  ${file}`);
  },
  // the keys skill knows nothing of a ledger and reads `accepted`, here and in its commit check
  'keys: a pot, retired is no ok': (r) => {
    const [file, { trust }] = inSet(TEXT, {}, TEXT);
    const pot = gardenWith('alpha1', { 'lab-preview': true });
    const p = runs(withKeys(r), KEYS, ['verify', '--keys', 'pot', '--pot', pot, '--file', file], trust);
    return p.code !== 0 && !/^ok/m.test(p.out) && /retired/.test(p.out + p.err);
  },
  'keys: a pot, ok': (r) => {
    const pot = gardenWith('alpha2', { 'lab-preview': true });
    const p = runs(withKeys(r), KEYS, ['verify', '--keys', 'pot', '--pot', pot, '--file', good()], s10());
    return p.code === 0 && /^ok /m.test(p.out);
  },
  // W14: a planted garden beside our ledger, by its own path; the keys skill's commit check goes through the same function as its verify
  'keys: a planted garden, ok': (r) => {
    const p = runs(withKeys(r), KEYS, ['verify', '--keys', 'pot', '--pot', rootOf(ELSEWHERE, 'stranger'), '--file', theirs()], s10());
    return p.code === 0 && /^ok /m.test(p.out);
  },
  'keys: a planted garden, our ended key': (r) => {
    const p = runs(withKeys(r), KEYS, ['verify', '--keys', 'pot', '--pot', rootOf(ELSEWHERE, 'alpha1'), '--file', old()], s10());
    return p.code !== 0 && !/^ok/m.test(p.out) && /proof-unavailable/.test(p.out + p.err);
  },
  'sign: a planted garden, by --keys garden': (r) => {
    const p = runs(r, CLI, ['verify-sidecar', '--file', theirs(), '--keys', 'garden'], s10(), { garden: rootOf(ELSEWHERE, 'stranger') });
    return p.code === 0 && p.out.startsWith('ok ');
  },
  'sign: a bundle, retired': (r) => {
    const [file, { trust }] = inSet(TEXT, {}, TEXT);
    const p = runs(r, CLI, ['verify-sidecar', '--file', file, '--keys', 'bundle', '--bundle', TMP], trust);
    return p.code === 4 && p.out.startsWith(`retired  ${file}\n  says:`) && !/garden-ok/.test(p.out);
  },
  'sign: a bundle, after the change': (r) => {
    const file = old();
    const p = runs(r, CLI, ['verify-sidecar', '--file', file, '--keys', 'bundle', '--bundle', TMP], s10());
    return p.code === 1 && p.err.startsWith(`FAIL     ${file}  [proof-unavailable: no-`) && !p.out;
  },
  // tools/verify-many.mjs
  ...Object.fromEntries(
    [
      ['garden', []],
      ['pot', ['--keys', 'pot', '--pot', 'POT']],
    ].flatMap(([where, flags]) => {
      const ask = (r, file, trust) => {
        const args = flags.map((f) => (f === 'POT' ? gardenWith('alpha1', { 'lab-preview': true }) : f));
        return JSON.parse(runs(r, MANY, args, trust, { input: `${JSON.stringify({ verb: 'verify-sidecar', file })}\n` }).out);
      };
      return [
        [
          `many: ${where}, retired is no ok`,
          (r) => {
            const [file, { trust }] = inSet(TEXT, {}, TEXT);
            const v = ask(r, file, trust);
            return !v.ok && !v.retired && v.ended === true && v.first === `retired  ${file}` && /^retired: /.test(v.says) && !v.claims;
          },
        ],
        [
          `many: ${where}, refused with its reason`,
          (r) => {
            const file = old();
            const v = ask(r, file, s10());
            return !v.ok && !v.ended && /\[proof-unavailable: no-[a-z-]+\]$/.test(v.first) && /^not confirmed: /.test(v.says);
          },
        ],
        [
          `many: ${where}, no ledger, as before`,
          (r) => {
            const v = ask(r, old(), null);
            return v.ok && !('ended' in v) && !('says' in v);
          },
        ],
      ];
    }),
  ),
  // a package's own check: ruling W3
  'manifest: ok': (r) => {
    const { dir, trust } = packageBy('alpha2');
    const p = runs(r, MANIFEST, ['--dir', dir, '--keys', 'garden'], trust);
    return p.code === 0 && p.out.startsWith('ok       integrity: alpha');
  },
  'manifest: retired stops a body': (r) => {
    const { dir, trust } = packageBy('alpha1', { held: {} });
    const p = runs(r, MANIFEST, ['--dir', dir, '--keys', 'garden'], trust);
    return p.code === 1 && /^FAIL .*manifest seal: retired — /.test(p.out);
  },
  'manifest: in a bundle too': (r) => {
    const { dir, trust } = packageBy('alpha1', { held: {} });
    const p = runs(r, MANIFEST, ['--dir', dir, '--keys', 'bundle'], trust);
    return p.code === 1 && /^FAIL .*manifest seal: retired — /.test(p.out) && !/^garden-ok/m.test(p.out);
  },
  'manifest: from the marked period it stops': (r) => {
    const { dir, trust } = packageBy('alpha1', { held: { window: true } });
    const p = runs(r, MANIFEST, ['--dir', dir, '--keys', 'garden'], trust);
    return p.code === 1 && /^FAIL .*retired — .*read with care/.test(p.out);
  },
  'manifest: a key revoked later stops': (r) => {
    const { dir, trust } = packageBy('alpha1', { held: { revoked: true } });
    const p = runs(r, MANIFEST, ['--dir', dir, '--keys', 'garden'], trust);
    return p.code === 1 && /^FAIL .*retired — .*revoked later/.test(p.out);
  },
  'manifest: W8, a custodian’s stops': (r) => {
    const { dir, trust } = packageBy('alpha1', { held: {}, over: { role: 'custodian' }, fields: { owner: 'newborn', custodian: 'alpha' } });
    const p = runs(r, MANIFEST, ['--dir', dir, '--keys', 'garden'], trust);
    return p.code === 1 && /^FAIL .*manifest seal: retired — /.test(p.out);
  },
  'manifest: after the change it stops': (r) => {
    const { dir, trust } = packageBy('alpha1');
    const p = runs(r, MANIFEST, ['--dir', dir, '--keys', 'garden'], trust);
    return p.code === 1 && /^FAIL .*manifest seal: proof-unavailable/.test(p.out);
  },
  'manifest: a changed file is still found': (r) => {
    const { dir, trust } = packageBy('alpha2');
    fs.appendFileSync(path.join(dir, 'SKILL.md'), 'x');
    const p = runs(r, MANIFEST, ['--dir', dir, '--keys', 'garden'], trust);
    return p.code === 1 && /^FAIL .*changed: SKILL.md/.test(p.out);
  },
  // W7: a planted garden's kin are in no ledger of ours, and they wake as they did
  'manifest: a planted garden’s body, by its own list': (r) => {
    const { dir, trust } = packageBy('stranger');
    const p = runs(r, MANIFEST, ['--dir', dir, '--keys', 'bundle'], trust, { holds: 'stranger', of: ELSEWHERE });
    return p.code === 0 && /^garden-ok/.test(p.out) && !/unknown-signer/.test(p.out + p.err);
  },
  'manifest: a planted garden’s body, by its pot': (r) => {
    const { dir, trust } = packageBy('stranger');
    const pot = gardenWith('stranger', { 'lab-preview': true, garden: ELSEWHERE }, `planted-${places++}`);
    const p = runs(r, MANIFEST, ['--dir', dir, '--keys', 'pot', '--pot', pot], trust);
    return p.code === 0 && /^pot-ok/.test(p.out);
  },
  'manifest: the same body, said to be of our garden': (r) => {
    const { dir, trust } = packageBy('stranger');
    const p = runs(r, MANIFEST, ['--dir', dir, '--keys', 'bundle'], trust, { holds: 'stranger', of: OURS });
    return p.code === 1 && /^FAIL .*manifest seal: unknown-signer/.test(p.out);
  },
  'manifest: our ended key under a planted garden’s name': (r) => {
    const { dir, trust } = packageBy('alpha1');
    const p = runs(r, MANIFEST, ['--dir', dir, '--keys', 'bundle'], trust, { holds: 'alpha1', of: ELSEWHERE });
    return p.code === 1 && /^FAIL .*manifest seal: proof-unavailable/.test(p.out);
  },
  // W15: the key comes from a key home, and the roster's root says which garden it is
  'manifest: a planted garden with a key home': (r) => {
    const { dir, trust } = packageBy('stranger');
    const p = runs(r, MANIFEST, ['--dir', dir, '--keys', 'garden'], trust, withHome('stranger', ELSEWHERE));
    return p.code === 0 && p.out.startsWith('ok       integrity: alpha');
  },
  'manifest: with a key home, our ended key': (r) => {
    const { dir, trust } = packageBy('alpha1');
    const p = runs(r, MANIFEST, ['--dir', dir, '--keys', 'garden'], trust, withHome('alpha1', ELSEWHERE));
    return p.code === 1 && /^FAIL .*manifest seal: proof-unavailable/.test(p.out);
  },
  'manifest: with a key home, a roster root without garden.json': (r) => {
    const { dir, trust } = packageBy('stranger');
    const p = runs(r, MANIFEST, ['--dir', dir, '--keys', 'garden'], trust, withHome('stranger', null));
    return p.code === 1 && /^FAIL .*manifest seal: unknown-signer/.test(p.out);
  },
  'manifest: with a key home that holds another key': (r) => {
    const { dir, trust } = packageBy('alpha2');
    const p = runs(r, MANIFEST, ['--dir', dir, '--keys', 'garden'], trust, withHome('alpha1', OURS));
    return p.code === 1 && /^FAIL .*bad-signature — .*the key home holds another key/.test(p.out);
  },
  'manifest: no ledger, as before': (r) => {
    const { dir } = packageBy('alpha1');
    const p = runs(r, MANIFEST, ['--dir', dir, '--keys', 'garden'], null);
    return p.code === 0 && p.out.startsWith('ok       integrity: alpha');
  },
};
const failing = (root, names) => names.filter((n) => !PROGRAMS[n](root));
row('F', failing(programs(), Object.keys(PROGRAMS)), `${Object.keys(PROGRAMS).length} runs of the three programs themselves, under a pot, a bundle and a garden`);

// ── M. the guards ─────────────────────────────────────────────────────────────────────────────────────────────────────

const MUTANTS = [
  ['W6: the other key is named', "if (word && (verdict ? verdict.status === 'bad-signature' : data.fingerprint !== key.fingerprint))", 'if (false)', ['G40', 'G41']],
  ['W7: a ledger speaks for its own garden', 'held && speaksFor(held, named, fp) ? held : null', 'held', ['G42', 'G43', 'G44', 'G56', 'G59']],
  ['W7: and for its own keys anywhere', 'held && speaksFor(held, named, fp) ? held : null', 'null', ['G45', 'G46', 'G47', 'G48', 'G49', 'G50', 'G51', 'G57', 'G58', 'G60']],
  ['W19: a pair found for this vouch is asked', 'if (held?.of && held.of === named) return held;', '', ['G65']],
  ['W19: every pair found is asked', '[trust, ...(trust.also ?? [])]', '[trust]', ['G66', 'G68', 'G69']],
  ['W19: of two words, that the key has ended', "words.find((w) => w.verdict === 'retired') ?? words[0]", 'words[0]', ['G69']],
  ['W12: a named pot’s own folder is looked at', 'trust === undefined ? trustFor({ dir, named, fp }) : trust', 'trust', ['G55', 'G61']],
  ['W28: a garden.json holds an id or names none', 'return isId(garden) ? garden : null;', 'return garden ?? null;', ['G71', 'G72']],
  ['R36: an answer’s lists are walked, not called into', 'if (Array.isArray(v)) for (const x of v) left.push(x);', 'if (Array.isArray(v)) { if (v.some(hasDay)) return true; }', ['Q31', 'Q33'], 'published-keys.mjs'],
  ['R36: and its objects', 'if (!NOT_ABOUT_THE_LIST.has(k)) left.push(x);', '{ if (!NOT_ABOUT_THE_LIST.has(k) && hasDay(x)) return true; }', ['Q32', 'Q34'], 'published-keys.mjs'],
  ['R36: a day deep down is found', 'if (Array.isArray(v)) for (const x of v) left.push(x);', 'if (Array.isArray(v)) continue;', ['Q33'], 'published-keys.mjs'],
  ['W13: a root’s folder only beside its garden.json', "at && isFile(path.join(at, 'garden.json')) ?", 'at ?', ['G62']],
  ['W15: the roster’s folder is the own copy', 'const at = bundle ? bundle.roster : root;', 'const at = bundle ? null : root;', ['G63']],
  ['W1: a stop is heard', 'if (trust?.stop) return trust;', '', ['G52', 'G53', 'G54'], 'ledger-sources.mjs'],
  [
    'the ledger’s no is a no',
    "if (refusal) return { ...refusal, generation: 'v2', sidecarPath };",
    'if (refusal) return { ...v2Tail(filePath, { ...data }), sidecarPath };',
    ['P4', 'S12', 'S24'],
  ],
  ['a signer is a slug', "if (!SLUG_RE.test(data.signer)) return 'signer is not a slug';", '', ['S157', 'S158'], 'seal-v2.mjs'],
  [
    'the ledger is asked before the site',
    '    const { word, refusal } = await askLedgerPublished(filePath, data, trust, opts);',
    'await opts.fetchImpl("", { body: JSON.stringify({ payload: "\\n{}" }) }).catch(() => {}); const { word, refusal } = await askLedgerPublished(filePath, data, trust, opts);',
    ['P4'],
  ],
  [
    'the site’s yes is needed too',
    "if (v.status !== 'signature-vouched') return { ...v, generation: 'v2', sidecarPath };\n    return { ...withLedger(",
    'return { ...withLedger(',
    ['P5', 'P6', 'P9'],
  ],
  [
    'the certificate’s answer keys',
    'adjudicatePublishedV2({ ...opts, data, believes })',
    'adjudicatePublishedV2({ ...opts, pinnedKey: [opts.pinnedKey].flat()[0], data })',
    ['P7', 'P9'],
  ],
  [
    'an ended key says then',
    "if (v.status === 'ok') return { ...v, status: 'retired',",
    "if (v.status === 'ok') return { ...v, status: 'ok',",
    ['P15', 'S11'],
  ],
  ['an ended key keeps nothing open', "if (v.status === 'open')", 'if (false)', ['P14']],
  ['the custody floor holds for an ended key', 'v.ended === true ||', '', ['P17']],
  ['a v1 sidecar', "if (gen === 'v1' && trust) return { ...v1UnderLedger(data), sidecarPath };", '', ['P18']],
  ['a v1 seal in the file', 'if (openTrust(opts.trust === undefined ? await trustPublished() : opts.trust)) return v1UnderLedger(meta);', '', ['P19']],
  [
    'the garden’s path asks the ledger',
    "if (ledger && !pot && !bundle) return { ...underLedgerLocal(filePath, data, ledger), generation: 'v2' };",
    '',
    ['G4', 'G16', 'g.S10'],
  ],
  ['the ledger’s no is a no in the garden', 'return refusal ?? withLedger(', 'return withLedger(', ['G5', 'G13', 'g.S24']],
  [
    'the garden’s ended key says then',
    'return refusal ?? withLedger(v2Tail(filePath, { ...data }), word);',
    'return refusal ?? v2Tail(filePath, { ...data });',
    ['G6', 'G9'],
  ],
  [
    'a pot and a bundle ask the ledger too',
    'const { word, refusal } = ledger ? askLedger(filePath, data, ledger) : {};',
    'const { word, refusal } = {};',
    ['G19', 'G20', 'G26', 'G31', 'G32', 'G36'],
  ],
  ['and its no is a no there', "if (refusal) return { ...refusal, generation: 'v2' };", '', ['G20', 'G32']],
  [
    'and the pot’s own check still counts',
    'if (ledger && !pot && !bundle) return',
    'if (ledger) return',
    ['G23', 'G24', 'G34'],
  ],
  ['an ended key in a pot or a bundle says then', '(word ? withLedger(v, word) : v)', 'v', ['G19', 'G26', 'G31', 'G36']],
  ['v1: a name the registry does not list', 'if (!listed.length)\n', 'if (false)\n', ['v1.3', 'v1.4', 'v1.5', 'v1.6', 'v1.7', 'v1.8', 'v1.9', 'v1.10', 'v1.12']],
  ['v1: by exactly that name', 'r?.slug === name &&', "r?.slug === path.basename(name).toLowerCase() &&", ['v1.3', 'v1.4']],
  ['v1: a row without a name', "typeof name !== 'string' || !name", "typeof name !== 'string'", ['v1.12']],
  ['v1: only text is a fingerprint', "typeof r.fingerprint === 'string' && ", '', ['v1.13', 'v1.14', 'v1.15']],
  ['v1: another key than the one listed', 'if (listed.some((fp) => fp !== key.fingerprint))', 'if (false)', ['v1.2', 'v1.11']],
  ['v1: one of two keys is not enough', 'listed.some((fp) => fp !== key.fingerprint)', '!listed.includes(key.fingerprint)', ['v1.11']],
  ['v1: an open document asks too', 'const { key, verdict: no } = v1Key(root, meta);', 'const { key, verdict: no } = localKey(root, meta);', ['v1.2', 'v1.3', 'v1.5', 'v1.7']],
  [
    'a v1 sidecar in the garden',
    "if (gen === 'v1' && ledgerHere({ root, trust, pinnedKey }, data.fingerprint)) return { ...v1UnderLedger(data), sidecarPath };",
    '',
    ['G11'],
  ],
  [
    'a v1 seal in a garden’s file',
    'if (ledgerHere({ root, trust, pinnedKey }, v1.meta?.fingerprint)) return v1UnderLedger(v1.meta);',
    '',
    ['G12'],
  ],
  [
    'the document verdict hands the ledger on',
    'return verifySidecarFile(filePath, { root, policy, trust, pinnedKey });',
    'return verifySidecarFile(filePath, { root, policy });',
    ['G18'],
  ],
  [
    'the built-in answer keys reach the garden’s path',
    'trustFor({ dir, named, fp }) : trust, pinnedKey);',
    'trustFor({ dir, named, fp }) : trust);',
    ['g.S35'],
  ],
  ['a held ledger counts', 'trust.seen?.certificate, trust.seen?.ledger', '', ['P12'], 'ledger-sources.mjs'],
  ['a receipt asks the certificate', "siteKeys('receipt', { trust, pinnedKey })", 'null', ['Q3', 'Q4', 'Q5'], 'published-keys.mjs'],
  ['so does a fingerprint', "siteKeys('answer', { trust, pinnedKey })", 'null', ['Q9', 'Q10', 'Q11', 'Q12'], 'published-keys.mjs'],
  ['a retired key gives no live answer', "siteKeys('answer', {", "siteKeys('receipt', {", ['Q9'], 'published-keys.mjs'],
  ['and its receipts stand', "siteKeys('receipt', {", "siteKeys('answer', {", ['Q2'], 'published-keys.mjs'],
  ['with no good ledger nothing is sent', "if (listed?.stop) return { status: 'answer-unchecked'", "if (false) return { status: 'answer-unchecked'", ['Q12'], 'published-keys.mjs'],
  ['R26 and R27: a seal’s answer is judged by its bytes', '() => believes(got.bytes)', '() => believes(got.json)', ['P20', 'P22'], 'published-keys.mjs'],
  ['R26: a receipt too', 'listed.believes(text)', 'listed.believes(r)', ['Q6', 'Q14'], 'published-keys.mjs'],
  ['R26: and a fingerprint’s', 'listed.believes(got.bytes)', 'listed.believes(got.json)', ['Q13', 'Q16'], 'published-keys.mjs'],
  [
    'an error is a refusal',
    'if (LEDGER_ERRORS[err.code]) return no(data, LEDGER_ERRORS[err.code], err.message);',
    '',
    ['P11', 'S55'],
  ],
];
if (!process.argv.includes('--no-mutants')) {
  const bad = [];
  for (const [what, text, other, ids, file = 'verify.mjs'] of chosen(MUTANTS)) {
    const source = fs.readFileSync(path.join(HERE, 'lib', file), 'utf8');
    if (source.split(text).length !== 2) {
      bad.push(`${what}: its text is there ${source.split(text).length - 1} times`);
      continue;
    }
    const M = await copyOf(source.replace(text, () => other), file);
    const wrong = await wrongIn(M, ids);
    const alive = ids.filter((id) => !wrong.has(id));
    if (alive.length) bad.push(`${what}: ${alive.join(', ')} stayed green`);
  }
  const PRINTED = [
    ['retired has its own exit code', 'return 4;', 'return 0;', ['S11']],
    ['retired stands alone', 'console.log(`retired  ${file}`);', 'console.log(`ok       ${file}  [retired]`);', ['S11']],
    ['retired is said by a ledger only', "if (word && status === 'retired' && ended)", "if (status === 'retired' && ended)", ['retired by no ledger']],
    ['and only when it is ended', "if (word && status === 'retired' && ended)", "if (word && status === 'retired')", ['retired, and not ended']],
    ['the reason in the brackets', "word?.reason ? `: ${word.reason}` : ''", "''", ['S12', 'S24']],
    ['a refusal says the sentence', 'if (says) console.error(`  says:      ${says}`);\n  else if', 'if', ['S12', 'S40']],
    ['retired says the sentence', 'if (says) console.log(`  says:      ${says}`);', '', ['S11', 'S50']],
    ['the sentence is for the word printed', 'ledger?.verdict === status ? ledger : null', 'ledger', ['the bytes changed under an ended key', 'an open document under an ended key']],
  ];
  for (const [what, text, other, ids] of chosen(PRINTED)) {
    if (SIGN.split(text).length !== 2) {
      bad.push(`${what}: its text is there ${SIGN.split(text).length - 1} times`);
      continue;
    }
    const wrong = wrongPrinted(await reporterOf(SIGN.replace(text, () => other)), ids.filter((id) => LINES.has(id)));
    const alive = ids.filter((id) => !wrong.has(id));
    if (alive.length) bad.push(`${what}: ${alive.join(', ')} stayed green`);
  }
  const RUN = [
    ['retired is no yes for a program that asks for one', VERIFY, 'accepted: false, ended: true', 'accepted: true, ended: true', ['keys: a pot, retired is no ok']],
    ['retired is no ok for a gate', MANY, 'return { ok: false, retired: false, ended: true', 'return { ok: true, retired: false, ended: true', ['many: garden, retired is no ok', 'many: pot, retired is no ok']],
    ['the gate hears the reason', MANY, 'word?.reason ? `: ${word.reason}` : \'\'', "''", ['many: garden, refused with its reason']],
    ['retired is no word to wake on', MANIFEST, "if (verdict.status !== 'ok' && !retired && !retiredName) {", "if (!['ok', 'retired'].includes(verdict.status) && !retired && !retiredName) {", ['manifest: retired stops a body', 'manifest: in a bundle too']],
    ['W7: a planted garden’s body wakes', VERIFY, 'held && speaksFor(held, named, fp) ? held : null', 'held', ['manifest: a planted garden’s body, by its own list', 'manifest: a planted garden’s body, by its pot', 'keys: a planted garden, ok', 'sign: a planted garden, by --keys garden']],
    ['W15: the roster’s root goes along with the key', MANIFEST, 'lab: false, roster: root }', 'lab: false }', ['manifest: a planted garden with a key home']],
    ['W15: its garden.json names the garden', VERIFY, 'if (bundle && !bundle.roster) return', 'if (bundle) return', ['manifest: a planted garden with a key home']],
    ['W7: and our own keys stay ours', VERIFY, 'held && speaksFor(held, named, fp) ? held : null', 'null', ['manifest: the same body, said to be of our garden', 'manifest: our ended key under a planted garden’s name', 'keys: a planted garden, our ended key']],
  ];
  for (const [what, program, text, other, ids] of chosen(RUN)) {
    if (fs.readFileSync(path.join(CORE, program), 'utf8').split(text).length !== 2) {
      bad.push(`${what}: its text is not there once`);
      continue;
    }
    const red = failing(programs({ [program]: (s) => s.replace(text, () => other) }), ids);
    if (red.length !== ids.length) bad.push(`${what}: ${ids.filter((i) => !red.includes(i)).join(', ')} stayed green`);
  }
  const count = chosen([...MUTANTS, ...PRINTED, ...RUN]).length;
  if (!count) bad.push(`no guard is named ${WHICH}`);
  row('M', bad, `${count} guards, each broken alone and seen by its own cases`);
}

console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
