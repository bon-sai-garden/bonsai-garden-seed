// ---
// id: 01MAW2KJVJQXDSSZKBT9XNTH62
// title: test-ledger-verdict — the Node verifier's verdicts held to the shared vectors, and every guard in them watched to fail
// type: script
// tended-by: baisai
// created: 2026-12-27
// updated: 2026-12-28
// ---
//
// test-ledger-verdict.mjs — lib/ledger-verdict.mjs against skills/bonsai-garden-keys/fixtures/key-v2-vectors.json, which it was
// not written from: it was written from references/key-ledger-format.md. Fixture keys only: the vectors' documents, and for the
// crafted cases (X) new ones signed here with lib/fixture-keys.mjs, whose seed is public. No key store is asked and no gate is started.
//
//   node skills/bonsai-garden-sign/test-ledger-verdict.mjs [--no-mutants | --mutants <words>] [--vectors <file>]
//
// G1 the reader is what the keys skill's emitter makes from lib/key-ledger.mjs now, and imports node:crypto alone; an emitter
//    whose master gained an import refuses
// G2 the module is pure: its one import is that reader, and it names no file, clock, network or environment
// V1 every case gives its `want`, all nine fields. A case marked `open` is not built and must throw, never answer
// V1b the other two shared lists: `noVerdict` (ruling R17), where any verdict at all is wrong and the named error must come, and
//    `canonical` with `canonicalRefused`. A runner that reads `cases` alone passes without them.
// X  the guards no shared vector reaches, each by a case made here
// Y  every ruling R1 to R32, R34, R36, R37 and R39 has a case made for it, by number: the shared count once passed while R17 was not built
// V2 every case with `shown` gives that sentence, and every case with `window` true a sentence about the marked period
// V3 the eight that must be watched to fail, by name
// V4 what is one master elsewhere is the same here: the fixture garden's id, the seal's payload, the site's answer bytes
// P1 production is the default, and refuses the fixture garden in every place a document can name it
// P2 a signed document given as an object, or a memory that cannot be read, throws; with no ledger there is no verdict
// M  each guard broken in a copy, and watched to turn its own cases red (only those cases are run: two seconds, not two minutes)

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as F from './lib/key-ledger-reader.mjs';
import * as V from './lib/ledger-verdict.mjs';
import { v2Payload } from './lib/seal-v2.mjs';
import { canonicalAnswer } from './lib/published-keys.mjs';
import { FIXTURE_GARDEN_ID, fixtureKey } from '../bonsai-garden-keys/lib/fixture-keys.mjs';
import { emitLedger, LEDGER_EMITTED, LEDGER_MASTER } from '../bonsai-garden-keys/lib/emit-reader.mjs';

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
const MODULE = path.join(HERE, 'lib', 'ledger-verdict.mjs');
const at = process.argv.indexOf('--vectors');
const VECTORS =
  at > 0
    ? path.resolve(process.argv[at + 1])
    : path.join(HERE, '..', 'bonsai-garden-keys', 'fixtures', 'key-v2-vectors.json');
const vectors = JSON.parse(fs.readFileSync(VECTORS, 'utf8'));

let failed = 0;
const row = (id, bad, text) => {
  if (bad.length) failed++;
  console.log(`${bad.length ? 'FAIL' : 'PASS'}  ${id} ${text}${bad.length ? `\n      ${bad.join('\n      ')}` : ''}`);
};
const throws = (fn) => {
  try {
    fn();
    return null;
  } catch (e) {
    return e;
  }
};

/** S55 alone: its word is reserved. The other `open` cases (R16, R17) have an answer that binds until the bond is ruled on (R4). */
const unbuilt = (c) => c.want.verdict === 'bond-unproven';
const byId = (id) => {
  const c = vectors.cases.find((x) => x.id === id);
  if (!c) throw new Error(`no case ${id}`);
  return c;
};

/**
 * What this test reads of the vectors. A field it does not know may be the one a case is about, so it fails: passed over, the case would
 * be asked another question and still look checked.
 */
const TABLES =
  '_what format fixture timeline files seals statements answers answersAsText answersAsBytes pins seen certificates ledgers frozen proofs countersigns successions attestations anchors documents papersAsBytes cases noVerdict canonical canonicalRefused';
const IN_EVERY_CASE = 'id kind title spec mode pins at seen certificate ledger want open shown';
const IN_CASES_OF = {
  seal: 'frozen seal file proof attest',
  statement: 'frozen statement signature proof attest',
  succession: 'frozen succession proof',
  answer: 'use answer',
  document: 'document',
  countersign: 'shipped countersign artifact',
  anchor: 'anchor frozen',
};
function unknownFields(v) {
  const beyond = (o, known) => Object.keys(o).filter((k) => !known.split(' ').includes(k));
  const bad = beyond(v, TABLES).map((k) => `the vectors have a field this test does not know: ${k}`);
  for (const c of [...v.cases, ...(v.noVerdict ?? [])])
    bad.push(...beyond(c, `${IN_EVERY_CASE} ${IN_CASES_OF[c.kind] ?? ''}`).map((k) => `${c.id}: a field this test does not know: ${k}`));
  return bad;
}

// ── a vector as a question ────────────────────────────────────────────────────────────────────────────────────────────

/** A document as its exact bytes: every vector but the `document` ones shows it parsed. */
const bytes = (doc) => (doc ? Buffer.from(F.canonical(doc), 'utf8') : null);
const from = (table, name) => {
  if (name === null || name === undefined) return null;
  if (!Object.hasOwn(table, name)) throw new Error(`the vectors have no ${name}`);
  return table[name];
};
/** A paper as its file's bytes: those the vectors give, or the canonical form of one they show parsed. */
const file = (table, name) => {
  const given = vectors.papersAsBytes[table][name ?? ''];
  return given === undefined ? bytes(from(vectors[table], name)) : Buffer.from(given, 'base64');
};
/** A proof: its file's bytes where the vectors give them, else parsed. One has a size of 2^53, which no file can hold. */
const proof = (name) => (vectors.papersAsBytes.proofs[name ?? ''] ? file('proofs', name) : from(vectors.proofs, name));
const pairOf = (p) =>
  p && {
    certificate: bytes(from(vectors.certificates, p.certificate)),
    ledger: bytes(from(vectors.ledgers, p.ledger)),
  };

function question(c) {
  const pins = from(vectors.pins, c.pins);
  const q = {
    kind: c.kind,
    mode: c.mode,
    at: c.at,
    pins: { ...pins, site: Object.hasOwn(vectors.papersAsBytes.pins, c.pins) ? file('pins', c.pins) : bytes(pins.site) },
    seen: pairOf(c.seen && from(vectors.seen, c.seen)),
    ...pairOf(c),
    frozen: file('frozen', c.frozen),
    proof: proof(c.proof),
    attest: c.attest
      ? {
          attestation: file('attestations', c.attest.attestation),
          frozen: file('frozen', c.attest.frozen),
          proof: proof(c.attest.proof),
        }
      : null,
  };
  if (c.kind === 'seal')
    return {
      ...q,
      seal: from(vectors.seals, c.seal),
      fileHash: F.fileHash(Buffer.from(from(vectors.files, c.file), 'utf8')),
    };
  if (c.kind === 'statement') {
    const s = from(vectors.statements, c.statement);
    return { ...q, statement: Buffer.from(s.bytes, 'utf8'), signature: s.signatures[c.signature] };
  }
  if (c.kind === 'answer') {
    // one with a number that has no canonical form is carried as text, so that a strict reader can still read the file; one that is no text, as bytes
    const raw = vectors.answersAsBytes?.[c.answer];
    const text = vectors.answersAsText?.[c.answer];
    return { ...q, answer: raw !== undefined ? Buffer.from(raw, 'hex') : (text ?? from(vectors.answers, c.answer)), use: c.use };
  }
  if (c.kind === 'countersign')
    return {
      ...q,
      countersign: file('countersigns', c.countersign),
      artifact: c.artifact,
      shipped: pairOf(c.shipped),
    };
  if (c.kind === 'succession') return { ...q, succession: file('successions', c.succession) };
  if (c.kind === 'anchor') return { ...q, anchor: file('anchors', c.anchor) };
  if (c.kind === 'document') {
    const d = from(vectors.documents, c.document);
    return { ...q, kind: d.kind, [d.kind]: Buffer.from(d.bytes, 'base64') };
  }
  throw new Error(`${c.id}: a kind this test does not know, ${c.kind}`);
}

// ── cases no shared vector holds ──────────────────────────────────────────────────────────────────────────────────────

const key = (name) => fixtureKey(vectors.fixture.labels[name]?.label ?? name);
const sigBy = (name, format, body) => F.signWith(key(name).privateKey, F.signedBytes(format, body));
const signed = (name, format, body) => ({ fp: key(name).fingerprint, sig: sigBy(name, format, body) });
const copy = (v) => structuredClone(v);
const fpOf = (name) => key(name).fingerprint;
const byFp = (a, b) => (a.fp < b.fp ? -1 : 1);

/** A ledger or certificate made from a vector's by `edit`, signed again by the keys in office. */
function ledgerFrom(name, edit, person = 'person') {
  const ledger = copy(vectors.ledgers[name].ledger);
  edit(ledger);
  ledger.keys.sort(byFp);
  return {
    ledger,
    signatures: [
      { role: 'garden-root', ...signed('root2', F.LEDGER_FORMAT, ledger) },
      { role: 'person', ...signed(person, F.LEDGER_FORMAT, ledger) },
    ],
  };
}
const cert2 = copy(vectors.certificates.C1.certificate);
Object.assign(cert2, {
  seq: 2,
  previous: F.certificateHash(vectors.certificates.C1),
  keys: cert2.keys.filter((e) => e.fp !== fpOf('verifier1')),
});
const droppedAnswerKey = {
  certificate: cert2,
  signatures: [{ role: 'garden-root', ...signed('root2', F.CERTIFICATE_FORMAT, cert2) }],
};

const based = (id, over) => () => ({ ...question(byId(id)), ...over() });
const reSigned = (doc, role, sig) => ({
  ...copy(doc),
  signatures: doc.signatures.map((s) => (s.role === role ? { ...s, ...sig } : s)),
});
/** An answer signed by a site key over exactly `text`, whatever order the answer itself arrives in. */
const answerOver = (body, text) => ({
  ...body,
  response_sig: F.signWith(key('verifier2').privateKey, Buffer.from(text, 'utf8')),
});
/** An answer's text, signed over what an ordinary JSON reader takes from it: the signature holds for whoever reads loosely. */
const sortedAll = (v) =>
  Array.isArray(v) ? v.map(sortedAll) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortedAll(v[k])])) : v;
const looselySigned = (text) =>
  `${text.slice(0, -1)},"response_sig":"${answerOver({}, JSON.stringify(sortedAll(JSON.parse(text)))).response_sig}"}`;
const badByte = () => {
  const good = Buffer.from(looselySigned('{"n":"\ufffd","ok":true}'));
  const at = good.indexOf(Buffer.from('\ufffd'));
  return Buffer.concat([good.subarray(0, at), Buffer.from([0xff]), good.subarray(at + 3)]);
};
const NESTED = { ok: true, relayed: { b: 1, a: { d: 2, c: 3 } } };
const statementOf = (over) => ({ ...copy(vectors.countersigns.person.statement), ...over });
const countersignOf = (over) =>
  bytes({ statement: statementOf(over), signature: signed('person', F.COUNTERSIGN_FORMAT, statementOf(over)) });
const L = vectors.ledgers;

// for the rulings of 27 Dec 2026: the same documents under another garden's id, and pins signed here
const OTHER = 'another-garden';
const byBoth = (format, body) => [
  { role: 'garden-root', ...signed('root2', format, body) },
  { role: 'person', ...signed('person', format, body) },
];
const otherSet = { ...copy(vectors.frozen.F1.set), garden: OTHER };
const F1_other = { set: otherSet, signatures: byBoth(F.FROZEN_FORMAT, otherSet) };
const certOther = { ...copy(vectors.certificates.C1.certificate), garden: OTHER };
const C1_other = {
  certificate: certOther,
  signatures: [{ role: 'garden-root', ...signed('root2', F.CERTIFICATE_FORMAT, certOther) }],
};
const L1_other = ledgerFrom('L1', (l) => Object.assign(l, { garden: OTHER, certificate: F.certificateHash(C1_other) }));
const sitePin = (over) => {
  const pin = { ...vectors.pins.site.site.pin, ...over };
  return bytes({ pin, signature: signed('verifier1', F.ROOT_PIN_FORMAT, pin) });
};
const inGarden = (garden) => ({ ...vectors.pins.release, release: { ...vectors.pins.release.release, garden } });
/** A question about another garden, asked in production: every fixture document beside it is a stray one. */
const real = (over = {}) => ({
  mode: 'production',
  pins: inGarden(OTHER),
  certificate: bytes(C1_other),
  ledger: bytes(L1_other),
  frozen: null,
  ...over,
});
const certFrom = (name, edit) => {
  const certificate = copy(vectors.certificates[name].certificate);
  edit(certificate);
  return { certificate, signatures: [{ role: 'garden-root', ...signed('root2', F.CERTIFICATE_FORMAT, certificate) }] };
};
/** L1 with its key in F1 sealed again over another set, so that the set is the named one. */
const underSet = (edit) => {
  const set = copy(vectors.frozen.F1.set);
  edit(set);
  const doc = { set, signatures: byBoth(F.FROZEN_FORMAT, set) };
  const rename = (l) => {
    for (const e of l.keys) if (e.frozen !== null) e.frozen = F.frozenHash(doc);
  };
  return { frozen: bytes(doc), ledger: bytes(ledgerFrom('L1', rename)) };
};
const countersignOver = (artifacts) => {
  const statement = statementOf({ artifacts });
  return bytes({ statement, signature: signed('person', F.COUNTERSIGN_FORMAT, statement) });
};
const held = (name) => pairOf(from(vectors.seen, name));

const CRAFTED = [
  [
    'X1',
    'a site pin of another garden, by a true answer key, is no pin',
    based('S35', () => {
      const pin = { ...vectors.pins.site.site.pin, garden: 'another-garden' };
      return {
        pins: { ...vectors.pins.site, site: bytes({ pin, signature: signed('verifier1', F.ROOT_PIN_FORMAT, pin) }) },
      };
    }),
    { verdict: 'ledger-refused', reason: 'no-root-pin' },
  ],
  [
    'X2',
    'the person key named over another key’s signature on a ledger',
    based('S10', () => ({
      ledger: bytes(reSigned(L.L1, 'person', { sig: sigBy('alpha2', F.LEDGER_FORMAT, L.L1.ledger) })),
    })),
    { verdict: 'ledger-refused', reason: 'bad-signature' },
  ],
  [
    'X3',
    'the next certificate leaves out an answer key that the last accepted one listed',
    based('S42', () => ({
      certificate: bytes(droppedAnswerKey),
      ledger: bytes(
        ledgerFrom('L1', (l) =>
          Object.assign(l, { seq: 2, previous: F.ledgerHash(L.L1), certificate: F.certificateHash(droppedAnswerKey) }),
        ),
      ),
    })),
    { verdict: 'ledger-refused', reason: 'key-dropped' },
  ],
  [
    'X4',
    'a kin’s key signs a set in the person’s place',
    based('S11', () => ({
      frozen: bytes(reSigned(vectors.frozen.F1, 'person', signed('alpha2', F.FROZEN_FORMAT, vectors.frozen.F1.set))),
    })),
    { verdict: 'retired-unproven', reason: 'frozen-set-unsigned' },
  ],
  [
    'X5',
    'the person key named over another key’s signature on a set',
    based('S11', () => ({
      frozen: bytes(
        reSigned(vectors.frozen.F1, 'person', { sig: sigBy('alpha2', F.FROZEN_FORMAT, vectors.frozen.F1.set) }),
      ),
    })),
    { verdict: 'retired-unproven', reason: 'frozen-set-unsigned' },
  ],
  [
    'X6',
    'an owner’s key that speaks only with a bond confirms nothing',
    based('R01', () => ({
      ledger: bytes(
        ledgerFrom('L1', (l) => {
          l.keys.find((e) => e.fp === fpOf('gamma2')).bond = true;
        }),
      ),
    })),
    { verdict: 'revoked', reason: 're-attestation-refused' },
  ],
  [
    'X7',
    'a principal’s key confirms nothing, though it has the owner’s name',
    based('R01', () => {
      const k = key('principal:gamma@test');
      const entry = {
        ...vectors.ledgers.L1.ledger.keys.find((e) => e.role === 'principal'),
        fp: k.fingerprint,
        pk: k.publicKeyHex,
        holder: 'gamma',
      };
      const { attestation } = vectors.attestations.owner;
      return {
        ledger: bytes(ledgerFrom('L1', (l) => l.keys.push(entry))),
        attest: {
          attestation: bytes({
            attestation,
            signature: signed('principal:gamma@test', F.REATTESTATION_FORMAT, attestation),
          }),
          frozen: null,
          proof: null,
        },
      };
    }),
    { verdict: 'revoked', reason: 're-attestation-refused' },
  ],
  [
    'X8',
    'the site’s answer key signs no statement',
    based('T07', () => ({
      signature: {
        fp: fpOf('verifier1'),
        sig: F.signWith(key('verifier1').privateKey, Buffer.from(vectors.statements.current.bytes, 'utf8')),
      },
    })),
    { verdict: 'rejected', reason: 'role' },
  ],
  [
    'X9',
    'a good ledger shipped beside a counter-sign that names a third one',
    based('C8', () => ({ countersign: countersignOf({ ledger: 'ab'.repeat(32) }) })),
    { verdict: 'countersign-missing', reason: 'other-ledger' },
  ],
  [
    'X10',
    'a shipped ledger that is newer than the one in force',
    based('C1', () => ({
      at: '2030-09-15T00:00:00Z',
      shipped: pairOf({ certificate: 'C1', ledger: 'L2' }),
      countersign: countersignOf({ ledger: F.ledgerHash(L.L2), issued: '2030-08-15T00:00:00Z' }),
    })),
    { verdict: 'countersign-missing', reason: 'other-ledger' },
  ],
  // the rulings after the freeze, 27 Dec 2026
  [
    'X13',
    'R1: a ledger of another garden, with the right certificate hash',
    based('S10', () => ({ ledger: bytes(ledgerFrom('L1', (l) => Object.assign(l, { garden: OTHER }))) })),
    { verdict: 'ledger-refused', reason: 'certificate-mismatch' },
  ],
  [
    'X14',
    'R1: a well-signed set of another garden, named by the entry',
    based('S11', () => ({
      frozen: bytes(F1_other),
      ledger: bytes(
        ledgerFrom('L1', (l) => {
          for (const e of l.keys) if (e.frozen !== null) e.frozen = F.frozenHash(F1_other);
        }),
      ),
    })),
    { verdict: 'retired-unproven', reason: 'frozen-set-not-named' },
  ],
  [
    'X15',
    'R1: a counter-sign of another garden over the ledger in force',
    based('C1', () => ({ countersign: countersignOf({ garden: OTHER }) })),
    { verdict: 'countersign-missing', reason: 'other-ledger' },
  ],
  [
    'X16',
    'R1: a counter-sign of this garden over another garden’s ledger, shipped and pinned by the site',
    based('C1', () => ({
      pins: { ...vectors.pins.release, site: sitePin({ garden: OTHER }) },
      shipped: { certificate: bytes(C1_other), ledger: bytes(L1_other) },
      countersign: countersignOf({ ledger: F.ledgerHash(L1_other) }),
    })),
    { verdict: 'countersign-missing', reason: 'other-ledger' },
  ],
  [
    'X17',
    'R2: an older release under a site pin renewed after its counter-sign',
    based('C8', () => ({
      pins: {
        ...vectors.pins.site,
        site: sitePin({ issued: '2030-09-01T00:00:00Z', expires: '2031-01-01T00:00:00Z' }),
      },
    })),
    { verdict: 'countersigned', reason: null },
  ],
  [
    'X18',
    'R3: a site pin at the exact second it ends',
    based('S35', () => ({ at: vectors.pins.site.site.pin.expires })),
    { verdict: 'ledger-refused', reason: 'no-root-pin' },
  ],
  [
    'X19',
    'R4: an ended key that spoke only with a bond confirms nothing, though its statement is proved',
    based('R02', () => ({
      ledger: bytes(
        ledgerFrom(
          'R7',
          (l) => {
            l.keys.find((e) => e.fp === fpOf('gamma2')).bond = true;
          },
          'person2',
        ),
      ),
    })),
    { verdict: 'revoked', reason: 're-attestation-refused' },
  ],
  [
    'X20',
    'B7: a certificate with a valid person signature beside the root’s',
    based('S10', () => ({
      certificate: bytes({
        certificate: vectors.certificates.C1.certificate,
        signatures: byBoth(F.CERTIFICATE_FORMAT, vectors.certificates.C1.certificate),
      }),
    })),
    { verdict: 'ledger-refused', reason: 'malformed' },
  ],
  [
    'X21',
    'B10: one key changed and a later one dropped: the row says dropped, not the order of the keys',
    based('S44', () => ({
      seen: held('L3'),
      ledger: bytes(
        ledgerFrom('L3', (l) => {
          Object.assign(l, { seq: 4, previous: F.ledgerHash(L.L3) });
          l.keys.sort(byFp)[0].from = '2029-01-02T03:04:05Z';
          l.keys = l.keys.filter((e) => e.role !== 'principal');
        }),
      ),
    })),
    { verdict: 'ledger-refused', reason: 'key-dropped' },
  ],
  [
    'X22',
    'A11: one that holds a ledger asks for the counter-sign, though no document was handed over',
    based('C1', () => ({ certificate: null, ledger: null, countersign: null, seen: held('L1') })),
    { verdict: 'countersign-missing', reason: 'no-signature' },
  ],
  [
    'X23',
    'A11: and with only a good certificate handed over',
    based('C1', () => ({ ledger: null, countersign: null, seen: held('L1') })),
    { verdict: 'countersign-missing', reason: 'no-signature' },
  ],
  [
    'X24',
    'A11: a seal under the ledger held, when none was handed over',
    based('S11', () => ({ certificate: null, ledger: null, seen: held('L1') })),
    { verdict: 'retired', reason: null },
  ],
  [
    'X25',
    'A11: a held ledger that has run out is not passed over',
    based('S10', () => ({ at: '2031-06-01T00:00:00Z', certificate: null, ledger: null, seen: held('L1') })),
    { verdict: 'lapsed', reason: 'ledger' },
  ],
  [
    'X26',
    'B10: a counter-sign for another ledger and by the wrong key names the ledger first',
    based('C1', () => {
      const statement = statementOf({ ledger: 'ab'.repeat(32) });
      return { countersign: bytes({ statement, signature: signed('alpha2', F.COUNTERSIGN_FORMAT, statement) }) };
    }),
    { verdict: 'countersign-missing', reason: 'other-ledger' },
  ],
  // R5 to R17
  [
    'X27',
    'R5: a number of 2^53 in a ledger',
    based('S10', () => ({
      ledger: Buffer.from(F.canonical(L.L1).replace('"seq":1}', '"seq":9007199254740992}'), 'utf8'),
    })),
    { verdict: 'ledger-refused', reason: 'not-canonical' },
  ],
  ['X28', 'R6: a real garden’s seal in production', based('S10', () => real()), { verdict: 'ok', reason: null }],
  [
    'X29',
    'R6: a fixture set, re-attestation and shipped pair beside it change nothing',
    based('S10', () =>
      real({
        frozen: bytes(vectors.frozen.F1),
        attest: { attestation: bytes(vectors.attestations.owner), frozen: null, proof: null },
        shipped: pairOf({ certificate: 'C1', ledger: 'L1' }),
      }),
    ),
    { verdict: 'ok', reason: null },
  ],
  [
    'X30',
    'R6: a fixture counter-sign is itself what is checked',
    based('C1', () => real()),
    { verdict: 'fixture-refused', reason: null },
  ],
  [
    'X31',
    'R6: a fixture succession is itself what is checked',
    based('S10', () => real({ kind: 'succession', succession: bytes(vectors.successions.planned) })),
    { verdict: 'fixture-refused', reason: null },
  ],
  [
    'X32',
    'R23: a statement that names the fixture garden inside is not asked',
    based('S10', () => {
      const statement = Buffer.from(`a-statement/1\n${F.canonical({ garden: FIXTURE_GARDEN_ID })}`, 'utf8');
      const signature = { fp: fpOf('alpha2'), sig: F.signWith(key('alpha2').privateKey, statement) };
      return real({ kind: 'statement', statement, signature });
    }),
    { verdict: 'ok', reason: null },
  ],
  [
    'X33',
    'R6: a held fixture ledger that would be used',
    based('S10', () => real({ certificate: null, ledger: null, seen: held('L1') })),
    { verdict: 'fixture-refused', reason: null },
  ],
  [
    'X51',
    'R6: a held fixture ledger, with only a real certificate handed over',
    based('S10', () => real({ ledger: null, seen: held('L1') })),
    { verdict: 'fixture-refused', reason: null },
  ],
  [
    'X52',
    'R6: a held fixture certificate that an answer would be judged by',
    based('A04', () => real({ certificate: null, ledger: null, seen: { ...held('L1'), ledger: null } })),
    { verdict: 'fixture-refused', reason: null },
  ],
  [
    'X34',
    'R8: a ledger key that is its own successor',
    based('S10', () => ({
      ledger: bytes(
        ledgerFrom('L1', (l) => {
          const e = l.keys.find((k) => k.status === 'retired' && k.role === 'kin');
          e.successor = e.fp;
        }),
      ),
    })),
    { verdict: 'ledger-refused', reason: 'malformed' },
  ],
  [
    'X35',
    'R8: a certificate key that is its own successor, with no ledger beside it',
    based('A05', () => ({
      certificate: bytes(
        certFrom('C2', (c) => {
          const e = c.keys.find((k) => k.role === 'verifier' && k.status === 'retired');
          e.successor = e.fp;
        }),
      ),
    })),
    { verdict: 'ledger-refused', reason: 'malformed' },
  ],
  [
    'X36',
    'R9: a set whose window ends before it begins',
    based('S11', () =>
      underSet((s) => {
        s.window = { from: '2030-02-01T00:00:00Z', until: '2030-01-01T00:00:00Z' };
      }),
    ),
    { verdict: 'retired-unproven', reason: 'frozen-set-malformed' },
  ],
  [
    'X37',
    'R9: a set with no signer',
    based('S11', () =>
      underSet((s) => {
        s.signers = [];
      }),
    ),
    { verdict: 'retired-unproven', reason: 'frozen-set-malformed' },
  ],
  [
    'X38',
    'R10: a counter-sign with no artifact',
    based('C1', () => ({ countersign: countersignOver([]) })),
    { verdict: 'countersign-missing', reason: 'malformed' },
  ],
  [
    'X39',
    'R10: a counter-sign with an empty name',
    based('C1', () => ({ countersign: countersignOver([{ name: '', sha256: 'ab'.repeat(32) }]) })),
    { verdict: 'countersign-missing', reason: 'malformed' },
  ],
  [
    'X40',
    'R11: a site pin that ends before it starts, asked a few minutes before both',
    based('S35', () => ({
      at: '2030-06-30T23:55:00Z',
      pins: {
        ...vectors.pins.site,
        site: sitePin({ issued: '2030-07-01T00:00:00Z', expires: '2030-06-30T23:59:00Z' }),
      },
    })),
    { verdict: 'ledger-refused', reason: 'no-root-pin' },
  ],
  [
    'X41',
    'R12: an anchor with an empty authority',
    based('K01', () => {
      const anchor = copy(vectors.anchors[byId('K01').anchor]);
      anchor.rfc3161[0].authority = '';
      return { anchor: bytes(anchor) };
    }),
    { verdict: 'anchor-refused', reason: 'malformed' },
  ],
  [
    'X42',
    'R13: a proof whose index is its size, before its leaf is compared',
    based('S14', () => {
      const { size } = vectors.proofs[byId('S14').proof];
      return { proof: { ...vectors.proofs[byId('S14').proof], index: size } };
    }),
    { verdict: 'retired-unproven', reason: 'proof-malformed' },
  ],
  [
    'X43',
    'R13: a proof whose leaf has a field of a wrong form',
    based('S11', () => {
      const proof = copy(vectors.proofs[byId('S11').proof]);
      proof.leaf.file = proof.leaf.file.toUpperCase();
      return { proof };
    }),
    { verdict: 'retired-unproven', reason: 'proof-malformed' },
  ],
  [
    'X44',
    'R14: a bad root signature and no person signature: the root’s is judged first',
    based('S10', () => ({
      ledger: bytes({
        ledger: L.L1.ledger,
        signatures: [{ role: 'garden-root', fp: fpOf('root2'), sig: sigBy('alpha2', F.LEDGER_FORMAT, L.L1.ledger) }],
      }),
    })),
    { verdict: 'ledger-refused', reason: 'bad-signature' },
  ],
  [
    'X45',
    'R15: a site’s answer under an unsigned certificate: no built-in key steps in',
    based('A04', () => ({ certificate: bytes({ ...vectors.certificates.C1, signatures: [] }) })),
    { verdict: 'ledger-refused', reason: 'garden-root-signature' },
  ],
  [
    'X46',
    'R15: and under one that has lapsed',
    based('A04', () => ({ at: '2036-01-01T00:00:00Z' })),
    { verdict: 'lapsed', reason: 'certificate' },
  ],
  [
    'X47',
    'R16: an answer by a revoked key, with no certificate handed over: the one held says so',
    based('A07', () => ({ certificate: null, seen: { certificate: question(byId('A07')).certificate, ledger: null } })),
    { verdict: 'answer-refused', reason: 'verifier-key' },
  ],
  [
    'X48',
    'R16: the same answer to one that holds nothing: this is what the certificate held is for',
    based('A07', () => ({ certificate: null })),
    { verdict: 'answer-believed', reason: null },
  ],
  [
    'X49',
    'R16: an answer needs the certificate alone: a held ledger that has run out is not asked',
    based('A04', () => ({ at: '2031-06-01T00:00:00Z', certificate: null, seen: held('L1') })),
    { verdict: 'answer-believed', reason: null },
  ],
  [
    'X53',
    'R18: the certificate held has run out, and no other is handed over',
    based('A04', () => ({ at: '2036-01-01T00:00:00Z', certificate: null, seen: held('L1') })),
    { verdict: 'lapsed', reason: 'certificate' },
  ],
  [
    'X54',
    'R19: an answer with an object inside, its keys in any order, signed over the sorted form',
    based('A01', () => ({ answer: answerOver(NESTED, F.canonical(NESTED)) })),
    { verdict: 'answer-believed', reason: null },
  ],
  [
    'X55',
    'R19: the same answer, signed with the inner keys as they came',
    based('A01', () => ({ answer: answerOver(NESTED, JSON.stringify(NESTED)) })),
    { verdict: 'answer-refused', reason: 'verifier-key' },
  ],
  [
    'X56',
    'R19: an answer with a number that has no canonical form is refused, not thrown',
    based('A01', () => ({ answer: answerOver({ ok: true, n: 1.5 }, '{"n":1.5,"ok":true}') })),
    { verdict: 'answer-refused', reason: 'verifier-key' },
  ],
  [
    'X50',
    'R16: a question about a ledger, with none handed over',
    based('S10', () => ({ kind: 'ledger', certificate: null, ledger: null, seen: held('L1') })),
    { verdict: 'ledger-accepted', reason: null },
  ],
  [
    'X57',
    'ruling R17: a seal with a certificate and no ledger',
    based('S10', () => ({ ledger: null })),
    { threw: 'LEDGER_MISSING' },
  ],
  [
    'X58',
    'ruling R17: a statement with a certificate and no ledger',
    based('S10', () => ({
      kind: 'statement',
      statement: Buffer.from('a-statement/1\n{}', 'utf8'),
      signature: { fp: fpOf('alpha2'), sig: '' },
      ledger: null,
    })),
    { threw: 'LEDGER_MISSING' },
  ],
  [
    'X59',
    'ruling R17: a succession with a certificate and no ledger',
    based('S10', () => ({ kind: 'succession', succession: bytes(vectors.successions.planned), ledger: null })),
    { threw: 'LEDGER_MISSING' },
  ],
  [
    'X60',
    'ruling R17: a seal with only a held certificate',
    based('S10', () => ({ certificate: null, ledger: null, seen: { ...held('L1'), ledger: null } })),
    { threw: 'LEDGER_MISSING' },
  ],
  [
    'X61',
    'ruling R17: a statement with only a held certificate',
    based('S10', () => ({
      kind: 'statement',
      statement: Buffer.from('a-statement/1\n{}', 'utf8'),
      signature: { fp: fpOf('alpha2'), sig: '' },
      certificate: null,
      ledger: null,
      seen: { ...held('L1'), ledger: null },
    })),
    { threw: 'LEDGER_MISSING' },
  ],
  [
    'X62',
    'ruling R17: a succession with only a held certificate',
    based('S10', () => ({
      kind: 'succession',
      succession: bytes(vectors.successions.planned),
      certificate: null,
      ledger: null,
      seen: { ...held('L1'), ledger: null },
    })),
    { threw: 'LEDGER_MISSING' },
  ],
  [
    'X63',
    'ruling R20: a newer certificate alone, with an older pair held: a seal',
    based('S82', () => ({ ledger: null })),
    { verdict: 'ledger-refused', reason: 'certificate-mismatch' },
  ],
  [
    'X64',
    'ruling R20: the same, for a counter-sign',
    based('C1', () => ({
      at: '2030-09-15T00:00:00Z',
      certificate: bytes(vectors.certificates.C2),
      ledger: null,
      seen: held('L2'),
    })),
    { verdict: 'ledger-refused', reason: 'certificate-mismatch' },
  ],
  [
    'X65',
    'ruling R20: the certificate handed over is the one the held ledger names',
    based('S82', () => ({ ledger: null, seen: held('L4') })),
    { verdict: 'ok', reason: null },
  ],
  // the same documents, good: what X3, X6, X7 and X10 change is what is refused, not how they were made
  [
    'X11',
    'a ledger made again here is as good as the vector’s',
    based('R01', () => ({ ledger: bytes(ledgerFrom('L1', () => {})) })),
    { verdict: 'retired', reason: null },
  ],
  [
    'X12',
    'the same newer ledger, shipped to one that holds it',
    based('C1', () => ({
      at: '2030-09-15T00:00:00Z',
      ledger: bytes(L.L2),
      countersign: countersignOf({ ledger: F.ledgerHash(L.L2), issued: '2030-08-15T00:00:00Z' }),
    })),
    { verdict: 'countersigned', reason: null },
  ],
];

// ── one more for every ruling, by the second L3 seat ──────────────────────────────────────────────────────────────────
// Written from the rulings' text (pot, Mori-shin, format-rulings-after-the-freeze.md 1.4.1, R21 to R25 from 1.5.1, R26 from 1.6.0 and R27 from 1.7.0), before looking at what the X cases
// reach, and on another kind of question than theirs wherever the ruling allows it. The number in the id is the ruling's.

const second = (n, letter, title, ask, verdict, reason = null) => [
  `Y${n}${letter}`,
  `ruling R${n}: ${title}`,
  ask,
  verdict === 'threw' ? { threw: reason } : { verdict, reason },
];
const alone = (id, over = {}) => based(id, () => ({ certificate: null, ledger: null, seen: held('L1'), ...over }));
const newer = (id) => based(id, () => ({ at: '2030-09-15T00:00:00Z', certificate: bytes(vectors.certificates.C2), ledger: null, seen: held('L2') }));
const firstLedgerBy = (...signatures) => bytes({ ledger: L.L1.ledger, signatures });
const FOREIGN_ROOT = { ...vectors.pins.release, release: { ...vectors.pins.release.release, root: fpOf('stranger') } };
/** R29: a set in a wrong form, and an anchor that names that set's own hash, in the record and in the proof. */
const overBroken = () => {
  const frozen = { ...F1_other, set: { ...F1_other.set, size: -1 } };
  const anchor = copy(vectors.anchors.F1);
  const ots = Buffer.from(anchor.opentimestamps, 'base64');
  Buffer.from(F.frozenHash(frozen), 'hex').copy(ots, ots.indexOf(Buffer.from(anchor.set, 'hex')));
  anchor.set = F.frozenHash(frozen);
  return { frozen: bytes(frozen), anchor: bytes(anchor) };
};
const DEEP = { ok: true, relayed: [{ 名: '培才', a: [{ z: 1, y: null }] }] };
CRAFTED.push(
  second(1, 'a', 'a statement’s set is another garden’s', based('T01', () => ({
    frozen: bytes(F1_other),
    ledger: bytes(ledgerFrom('L1', (l) => {
      for (const e of l.keys) if (e.frozen !== null) e.frozen = F.frozenHash(F1_other);
    })),
  })), 'retired-unproven', 'frozen-set-not-named'),
  second(1, 'b', 'a question about a ledger that another garden signed', based('S10', () => ({
    kind: 'ledger',
    ledger: bytes(ledgerFrom('L1', (l) => Object.assign(l, { garden: OTHER }))),
  })), 'ledger-refused', 'certificate-mismatch'),
  second(2, 'a', 'a shipped ledger is judged on the statement’s day: one made later was not there yet', based('C8', () => ({
    countersign: countersignOf({ issued: '2030-05-20T00:00:00Z' }),
  })), 'countersign-missing', 'other-ledger'),
  second(3, 'a', 'a certificate at the second it ends', based('S10', () => ({
    kind: 'certificate', ledger: null, at: '2035-05-01T00:00:00Z',
  })), 'lapsed', 'certificate'),
  second(3, 'b', 'and one second before', based('S10', () => ({
    kind: 'certificate', ledger: null, at: '2035-04-30T23:59:59Z',
  })), 'certificate-accepted'),
  second(4, 'a', 'a statement by an active key that needs a bond', based('T07', () => ({
    ledger: bytes(ledgerFrom('L1', (l) => {
      l.keys.find((e) => e.fp === fpOf('alpha2')).bond = true;
    })),
  })), 'threw', 'BOND_NOT_BUILT'),
  second(5, 'a', 'a certificate numbered 2^53', based('A04', () => ({
    certificate: Buffer.from(F.canonical(vectors.certificates.C1).replace(/"seq":1(?=[,}])/, '"seq":9007199254740992'), 'utf8'),
  })), 'ledger-refused', 'not-canonical'),
  second(6, 'a', 'a real garden’s seal, the fixture garden’s site pin beside it', based('S10', () =>
    real({ pins: { ...inGarden(OTHER), site: bytes(vectors.pins.site.site), verifiers: vectors.pins.site.verifiers } }),
  ), 'ok'),
  second(6, 'b', 'an anchor is decided by its set', based('K01', () => ({ mode: 'production' })), 'fixture-refused'),
  second(7, 'a', 'an open seal over changed bytes, for the format', based('S10', () => {
    const { signature: _, ...seal } = { ...vectors.seals.b, open: { reason: 'edits', closer: 'alpha', 'open-hash': 'ab'.repeat(64) } };
    return {
      seal: { ...seal, signature: F.signWith(key('alpha2').privateKey, F.sealPayload(seal)) },
      fileHash: 'ab'.repeat(64),
    };
  }), 'rejected', 'file-hash'),
  second(8, 'a', 'a revoked key that is its own successor', based('S10', () => ({
    kind: 'ledger',
    ledger: bytes(ledgerFrom('L1', (l) => {
      const e = l.keys.find((k) => k.status === 'revoked');
      e.successor = e.fp;
    })),
  })), 'ledger-refused', 'malformed'),
  second(9, 'a', 'a window that ends the second it begins is still a window', based('S11', () =>
    underSet((s) => {
      s.window = { from: '2030-01-01T00:00:00Z', until: '2030-01-01T00:00:00Z' };
    }),
  ), 'retired'),
  second(9, 'b', 'a statement’s set with no signer', based('T01', () =>
    underSet((s) => {
      s.signers = [];
    }),
  ), 'retired-unproven', 'frozen-set-malformed'),
  second(10, 'a', 'a good artifact, and after it one with no name', based('C1', () => ({
    countersign: countersignOver([...vectors.countersigns.person.statement.artifacts, { name: '', sha256: 'ab'.repeat(32) }]),
  })), 'countersign-missing', 'malformed'),
  second(11, 'a', 'a site pin that ends as it begins, asked half a day before', based('S35', () => ({
    pins: { ...vectors.pins.site, site: sitePin({ issued: '2030-07-01T12:00:00Z', expires: '2030-07-01T12:00:00Z' }) },
  })), 'ledger-refused', 'no-root-pin'),
  second(12, 'a', 'the second of two authorities has no name', based('K01', () => {
    const anchor = copy(vectors.anchors.F1);
    anchor.rfc3161[1].authority = '';
    return { anchor: bytes(anchor) };
  }), 'anchor-refused', 'malformed'),
  second(13, 'a', 'a statement’s proof with its index at its size, over another signer’s leaf', based('T04', () => ({
    proof: { ...vectors.proofs.exitKin, index: vectors.proofs.exitKin.size },
  })), 'retired-unproven', 'proof-malformed'),
  second(14, 'a', 'a first ledger with no root signature and a bad person’s', based('S10', () => ({
    ledger: firstLedgerBy({ role: 'person', fp: fpOf('person'), sig: sigBy('alpha2', F.LEDGER_FORMAT, L.L1.ledger) }),
  })), 'ledger-refused', 'bad-signature'),
  second(14, 'b', 'and with neither', based('S10', () => ({ ledger: firstLedgerBy() })), 'ledger-refused', 'person-signature'),
  second(14, 'c', 'and with a good person’s', based('S10', () => ({
    ledger: firstLedgerBy({ role: 'person', ...signed('person', F.LEDGER_FORMAT, L.L1.ledger) }),
  })), 'ledger-refused', 'garden-root-signature'),
  second(15, 'a', 'an answer by a built-in key, under a certificate whose root is not the pinned one', based('A04', () => ({
    pins: FOREIGN_ROOT,
  })), 'ledger-refused', 'root-not-pinned'),
  second(16, 'a', 'a succession, nothing handed over and a pair held', alone('N01'), 'succession-confirmed'),
  second(16, 'b', 'a statement, the same', alone('T07'), 'ok'),
  second(17, 'a', 'a question about a ledger, with a certificate and none', based('S10', () => ({ kind: 'ledger', ledger: null })), 'threw', 'LEDGER_MISSING'),
  second(18, 'a', 'an answer beside a ledger that is no document at all', based('A04', () => ({ ledger: Buffer.from('{') })), 'answer-believed'),
  second(18, 'b', 'a receipt beside a ledger that has run out', based('A04', () => ({
    use: 'receipt', ledger: bytes(L.L1), at: '2031-06-01T00:00:00Z',
  })), 'answer-believed'),
  second(18, 'c', 'an answer beside a ledger that has run out, no certificate and nothing held', based('A04', () => ({
    certificate: null, ledger: bytes(L.L1), at: '2031-06-01T00:00:00Z',
  })), 'answer-believed'),
  second(19, 'a', 'objects inside a list, and kanji for a name', based('A01', () => ({ answer: answerOver(DEEP, F.canonical(DEEP)) })), 'answer-believed'),
  second(19, 'b', 'the kanji signed as an escape', based('A01', () => ({
    answer: answerOver(DEEP, F.canonical(DEEP).replace(/[^\x20-\x7e]/g, (c) => `\\u${c.charCodeAt(0).toString(16)}`)),
  })), 'answer-refused', 'verifier-key'),
  second(20, 'a', 'a newer certificate alone, an older pair held: a statement', newer('T07'), 'ledger-refused', 'certificate-mismatch'),
  second(20, 'b', 'the same, for a succession', newer('N01'), 'ledger-refused', 'certificate-mismatch'),
  second(21, 'a', 'a seal with a ledger handed over alone, and a pair held', based('S10', () => ({ certificate: null, seen: held('L1') })), 'ledger-refused', 'no-certificate'),
  second(21, 'b', 'a counter-sign, the same', based('C1', () => ({ certificate: null, seen: held('L1') })), 'ledger-refused', 'no-certificate'),
  second(22, 'a', 'a counter-sign with a good certificate and no ledger', based('C1', () => ({ ledger: null })), 'threw', 'LEDGER_MISSING'),
  second(22, 'b', 'with an unsigned one', based('C1', () => ({
    ledger: null, certificate: bytes({ ...vectors.certificates.C1, signatures: [] }),
  })), 'ledger-refused', 'garden-root-signature'),
  second(22, 'c', 'with one that has run out', based('C1', () => ({ ledger: null, at: '2035-06-01T00:00:00Z' })), 'lapsed', 'certificate'),
  second(22, 'd', 'with only a held certificate', alone('C1', { seen: { ...held('L1'), ledger: null } }), 'threw', 'LEDGER_MISSING'),
  second(22, 'e', 'and that one has run out', alone('C1', { seen: { ...held('L1'), ledger: null }, at: '2035-06-01T00:00:00Z' }), 'lapsed', 'certificate'),
  second(22, 'f', 'with neither document', alone('C1', { seen: null }), 'not-required'),
  second(23, 'a', 'in production, a fixture counter-sign with a byte too many is no document', based('C1', () => real({
    countersign: Buffer.concat([bytes(vectors.countersigns.person), Buffer.from('\n')]),
  })), 'countersign-missing', 'malformed'),
  second(23, 'b', 'a fixture certificate, the same', based('S10', () => ({
    mode: 'production', kind: 'certificate', ledger: null,
    certificate: Buffer.concat([bytes(vectors.certificates.C1), Buffer.from('\n')]),
  })), 'ledger-refused', 'not-canonical'),
  second(24, 'a', 'in production, a fixture ledger beside an answer', based('A04', () => real({ ledger: bytes(L.L1) })), 'answer-believed'),
  second(24, 'b', 'and a fixture ledger held', based('A04', () => real({ ledger: null, seen: { certificate: bytes(C1_other), ledger: bytes(L.L1) } })), 'answer-believed'),
  second(25, 'a', 'a held fixture certificate does not stand in beside a ledger', based('S10', () => real({ certificate: null, seen: held('L1') })), 'ledger-refused', 'no-certificate'),
  second(25, 'b', 'a held fixture pair that is only compared with', based('S10', () => real({ seen: held('L1') })), 'ledger-refused', 'seq-fork'),
  second(25, 'c', 'an anchor is not judged by a fixture pair beside it', based('K01', () => {
    const anchor = copy(vectors.anchors.F1);
    const pair = pairOf({ certificate: 'C1', ledger: 'L1' });
    return { mode: 'production', ...pair, frozen: bytes(F1_other), anchor: bytes(anchor) };
  }), 'anchor-refused', 'other-set'),
  second(29, 'a', 'an anchor that names a malformed set’s own hash, in the record and in the proof', based('K01', () => overBroken()), 'anchor-refused', 'other-set'),
  second(29, 'b', 'a malformed record beside it', based('K01', () => {
    const q = overBroken();
    return { ...q, anchor: bytes({ ...F.readDocument(q.anchor), more: 1 }) };
  }), 'anchor-refused', 'malformed'),
  second(29, 'c', 'and beside no set at all', based('K01', () => ({ frozen: null })), 'anchor-refused', 'other-set'),
  second(36, 'a', 'an answer with 20,000 lists inside one another: a verdict, and no stop', based('A04', () => ({
    answer: Buffer.from(`{"a":${'['.repeat(20000)}${']'.repeat(20000)}}`),
  })), 'answer-refused', 'verifier-key'),
  second(36, 'b', 'an answer whose one text is longer than its reader can hold', based('A04', () => ({
    answer: Buffer.from(`{"a":"${'x'.repeat(2e7)}"}`),
  })), 'answer-refused', 'verifier-key'),
  second(36, 'c', 'a ledger with 20,000 lists inside one another', based('S10', () => ({ ledger: Buffer.from('['.repeat(20000) + ']'.repeat(20000)) })), 'ledger-refused', 'not-canonical'),
  second(37, 'a', 'a proof parsed by its caller, as before', based('S11', () => ({ proof: vectors.proofs.a })), 'retired'),
  second(37, 'b', 'a proof’s file that is empty', based('S11', () => ({ proof: Buffer.alloc(0) })), 'retired-unproven', 'proof-malformed'),
  second(37, 'c', 'a certificate whose file holds `null` and a newline', based('S10', () => ({ certificate: Buffer.from('null\n') })), 'ledger-refused', 'not-canonical'),
  second(39, 'a', 'a format line that ends in `/0`', based('T07', () => {
    const statement = Buffer.from('bonsai-garden-consent/0\n{}');
    return { statement, signature: { fp: fpOf('alpha2'), sig: F.signWith(key('alpha2').privateKey, statement) } };
  }), 'ok'),
  second(39, 'b', 'a carriage return at its end', based('T07', () => {
    const statement = Buffer.from('bonsai-garden-consent/1\r\n{}');
    return { statement, signature: { fp: fpOf('alpha2'), sig: F.signWith(key('alpha2').privateKey, statement) } };
  }), 'rejected', 'format-line'),
  second(28, 'a', 'a ledger issued in the year 0000', based('S10', () => ({
    kind: 'ledger', ledger: bytes(ledgerFrom('L1', (l) => Object.assign(l, { issued: '0000-01-01T00:00:00Z' }))),
  })), 'ledger-refused', 'malformed'),
  second(28, 'b', 'and in the first second of the year 0001', based('S10', () => ({
    kind: 'ledger', ledger: bytes(ledgerFrom('L1', (l) => Object.assign(l, { issued: '0001-01-01T00:00:00Z' }))),
  })), 'ledger-refused', 'malformed'),
  second(30, 'a', 'a shipped ledger one number newer, under the same certificate', based('C24', () => ({
    shipped: pairOf({ certificate: 'C1', ledger: 'L2' }),
    countersign: countersignOf({ ledger: F.ledgerHash(L.L2), issued: '2030-08-15T00:00:00Z' }),
  })), 'countersign-missing', 'other-ledger'),
  second(34, 'a', 'the certificate held and no ledger: a repair that leaves the stolen key out is no fault (S122)', based('S122', () => ({
    seen: { ...held('X_adds'), ledger: null },
  })), 'retired-unproven', 'frozen-set-unsigned'),
  second(34, 'b', 'its number is compared all the same', based('S122', () => ({
    seen: { certificate: bytes(vectors.certificates.C2), ledger: null },
  })), 'ledger-refused', 'seq-fork'),
  second(34, 'c', 'and with the ledger held, a key that leaves the certificate is missed', based('S10', () => ({
    certificate: bytes(droppedAnswerKey), seen: held('L1'),
    ledger: bytes(ledgerFrom('L1', (l) => Object.assign(l, { seq: 2, previous: F.ledgerHash(L.L1), certificate: F.certificateHash(droppedAnswerKey) }))),
  })), 'ledger-refused', 'key-dropped'),
  second(31, 'a', 'a counter-sign made in the last second there is, with the pair of its release', based('C8', () => ({
    countersign: countersignOf({ issued: '9999-12-31T23:59:59Z' }),
  })), 'countersign-missing', 'other-ledger'),
  second(31, 'b', 'and a clock that stands there', based('S10', () => ({ at: '9999-12-31T23:59:59Z' })), 'lapsed', 'certificate'),
  second(32, 'a', 'a proof whose size is 2^53', based('S11', () => ({ proof: { ...vectors.proofs.a, size: 2 ** 53 } })), 'retired-unproven', 'proof-malformed'),
  second(32, 'b', 'a proof whose index is no whole number', based('S11', () => ({ proof: { ...vectors.proofs.a, index: 0.5 } })), 'retired-unproven', 'proof-malformed'),
  ...[
    ['a', 'a number written 1.0', '{"n":1.0,"ok":true}'],
    ['b', 'written 1e0', '{"n":1e0,"ok":true}'],
    ['c', 'written -0', '{"n":-0,"ok":true}'],
    ['d', 'above 2^53', '{"n":9007199254740993,"ok":true}'],
    ['e', 'exactly 2^53', '{"n":9007199254740992,"ok":true}'],
    ['f', 'a key twice', '{"ok":false,"ok":true}'],
    ['g', 'a key twice, in an object in a list in an object', '{"ok":true,"z":[{"a":{"b":1,"b":2}}]}'],
    ['h', 'the second time as an escape', '{"n":1,"\\u006e":2,"ok":true}'],
    ['i', 'a lone surrogate', '{"n":"\\ud800","ok":true}'],
  ].map(([part, what, text]) => second(26, part, `an answer’s text with ${what}`, based('A01', () => ({ answer: looselySigned(text) })), 'answer-refused', 'verifier-key')),
  ...[
    ['j', 'spaces, line ends and its keys in no order', '{ "z" : [ { "b" : 1 , "a" : -5 } ] ,\n "ok" : true , "a" : { "ok" : 9007199254740991 } }'],
    ['k', 'strings that look like all of it', '{"a":"1.0","b":"{\\"a\\":1,\\"a\\":1e0}","c":["a","a","\\\\"],"ok":true}'],
    ['l', 'a pair of surrogates', '{"n":"\\ud83c\\udf33","ok":true}'],
  ].map(([part, what, text]) => second(26, part, `and it holds with ${what}`, based('A01', () => ({ answer: looselySigned(text) })), 'answer-believed')),
  // no ruling: the format's own order of reasons, found by Fuji-shin (M2, M3)
  ['Z1', 'a counter-sign with no signature and a broken statement', based('C1', () => ({
    countersign: bytes({ statement: statementOf({ issued: 'today' }), signature: null }),
  })), { verdict: 'countersign-missing', reason: 'no-signature' }],
  ['Z2', 'one without the field for a signature', based('C1', () => ({
    countersign: bytes({ statement: statementOf({}) }),
  })), { verdict: 'countersign-missing', reason: 'no-signature' }],
  // R42: only a field that is not there, or holds null, is no signature. The vectors show an empty text; these are the other two
  ...[['a', false], ['b', 0]].map(([part, signature]) => [`Z42${part}`, `one whose signature is ${signature}`, based('C1', () => ({
    countersign: bytes({ statement: statementOf({}), signature }),
  })), { verdict: 'countersign-missing', reason: 'malformed' }]),
  ['Z3', 'a broken statement that is signed', based('C1', () => ({ countersign: countersignOf({ issued: 'today' }) })), { verdict: 'countersign-missing', reason: 'malformed' }],
  ['Z4', 'a counter-sign that is a number', based('C1', () => ({ countersign: bytes(5) })), { verdict: 'countersign-missing', reason: 'malformed' }],
  ['Z5', 'a key that is its own successor, in a ledger that names another certificate', based('S10', () => ({
    kind: 'ledger',
    ledger: bytes(ledgerFrom('L1', (l) => {
      l.certificate = 'ab'.repeat(32);
      const e = l.keys.find((k) => k.status === 'revoked');
      e.successor = e.fp;
    })),
  })), { verdict: 'ledger-refused', reason: 'malformed' }],
  second(27, 'a', 'a byte that is no UTF-8, signed over the character put in its place', based('A01', () => ({ answer: badByte() })), 'answer-refused', 'verifier-key'),
  second(27, 'b', 'a byte order mark before a good answer', based('A01', () => ({
    answer: Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(looselySigned('{"ok":true}'))]),
  })), 'answer-refused', 'verifier-key'),
  second(27, 'c', 'good bytes, kanji and that same character among them', based('A01', () => ({
    answer: Buffer.from(looselySigned('{"n":"盆栽 \ufffd","ok":true}')),
  })), 'answer-believed'),
  second(27, 'd', 'the certificate comes first: bad bytes under one that has lapsed', based('A04', () => ({ answer: badByte(), at: '2036-01-01T00:00:00Z' })), 'lapsed', 'certificate'),
  second(27, 'e', 'and under one that is refused', based('A04', () => ({ certificate: bytes({ ...vectors.certificates.C1, signatures: [] }), answer: badByte() })), 'ledger-refused', 'garden-root-signature'),
  second(26, 'm', 'a text that is no JSON', based('A01', () => ({ answer: '<html>' })), 'answer-refused', 'verifier-key'),
  second(26, 'n', 'a text that is JSON and no object', based('A01', () => ({ answer: 'null' })), 'answer-refused', 'verifier-key'),
);
/** The rulings that have a case of the second seat's here. R7's other half, and R6's on real paths, are in test-ledger-paths.mjs. */
const RULED = new Set(CRAFTED.map(([id]) => /^Y(\d+)/.exec(id)?.[1]).filter(Boolean).map(Number));

// ── running them ──────────────────────────────────────────────────────────────────────────────────────────────────────

const OTHERS = vectors.cases.filter((c) => c.kind !== 'countersign');
/** Another question with a counter-sign laid beside it, or the lack of one: neither may change a word of its answer. */
const LAID_BESIDE = {
  none: () => ({ countersign: null, artifact: vectors.cases.find((c) => c.kind === 'countersign').artifact, shipped: null }),
  good: () => ({ ...LAID_BESIDE.none(), countersign: bytes(vectors.countersigns.person) }),
};
const CASES = new Map([
  ...vectors.cases.map((c) => [
    c.id,
    {
      ask: () => question(c),
      right: (v) => (unbuilt(c) ? v?.threw === 'BOND_NOT_BUILT' : F.canonical(v ?? null) === F.canonical(c.want)),
      want: c.want,
    },
  ]),
  ...OTHERS.flatMap((c) =>
    Object.keys(LAID_BESIDE).map((which) => [
      `${c.id}-${which}`,
      {
        ask: () => ({ ...question(c), ...LAID_BESIDE[which]() }),
        right: (v) => (unbuilt(c) ? v?.threw === 'BOND_NOT_BUILT' : F.canonical(v ?? null) === F.canonical(c.want)),
        want: c.want,
      },
    ]),
  ),
  ...CRAFTED.map(([id, , ask, want]) => [
    id,
    {
      ask,
      right: (v) => (want.threw ? v?.threw === want.threw : v?.verdict === want.verdict && v.reason === want.reason),
      want,
    },
  ]),
]);

/** Of these ids, the ones whose answer from `module` is not the one wanted, with what came instead. */
function wrongIn(module, ids) {
  const wrong = new Map();
  for (const id of ids) {
    const c = CASES.get(id);
    if (!c) throw new Error(`no case ${id}`);
    const q = c.ask();
    let got;
    try {
      got = module.ledgerVerdict(q);
    } catch (e) {
      got = { threw: e.code ?? e.message };
    }
    if (!c.right(got)) wrong.set(id, `${id}: got ${JSON.stringify(got)}, want ${JSON.stringify(c.want)}`);
  }
  return wrong;
}

// ── G. what it is made of ─────────────────────────────────────────────────────────────────────────────────────────────
{
  const bad = [];
  const emitted = fs.readFileSync(LEDGER_EMITTED, 'utf8');
  const master = fs.readFileSync(LEDGER_MASTER, 'utf8');
  if (emitted !== emitLedger()) bad.push('key-ledger-reader.mjs is not what the emitter makes now');
  const imports = [...emitted.matchAll(/^import .* from '([^']+)'/gm)].map((m) => m[1]);
  if (imports.join() !== 'node:crypto') bad.push(`the reader imports ${imports}`);
  for (const line of [
    "import fs from 'node:fs';",
    "export * from './custody.mjs';",
    "const x = await import('node:fs');",
  ])
    if (!/ride into every package/.test(throws(() => emitLedger(`${master}\n${line}\n`))?.message))
      bad.push(`the emitter took: ${line}`);
  row('G1', bad, 'the reader is the emission of key-ledger.mjs, and the emitter refuses a master that imports more');
}
{
  const code = fs
    .readFileSync(MODULE, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|\s)\/\/.*$/gm, '');
  const bad = [];
  const imports = [...code.matchAll(/\bimport\b[^;]*?'([^']+)'/g)].map((m) => m[1]);
  if (imports.join() !== './key-ledger-reader.mjs') bad.push(`it imports ${imports}`);
  for (const word of ['process.', 'fetch(', 'Date.now', 'new Date', 'require(', 'import(', 'globalThis', 'Math.random'])
    if (code.includes(word)) bad.push(`it names ${word}`);
  row('G2', bad, 'the module is pure: one import, no file, clock, network or environment');
}

// ── V. the vectors ────────────────────────────────────────────────────────────────────────────────────────────────────
const open = vectors.cases.filter(unbuilt).map((c) => c.id);
row(
  'V1',
  [
    ...wrongIn(
      V,
      vectors.cases.map((c) => c.id),
    ).values(),
  ],
  `${vectors.cases.length - open.length} of ${vectors.cases.length} cases give their verdict, all nine fields; open and not built, so it throws: ${open.join(', ')}`,
);
row(
  'V5',
  [...wrongIn(V, OTHERS.flatMap((c) => Object.keys(LAID_BESIDE).map((which) => `${c.id}-${which}`))).values()],
  `the counter-sign is off: ${OTHERS.length} other questions, each without one and with a good one beside it, keep their verdict`,
);
{
  const bad = unknownFields(vectors);
  const more = { ...vectors, answersAsRunes: {}, cases: [{ ...byId('S10'), mood: 'x' }], noVerdict: [{ ...byId('A01'), seal: 'b' }] };
  if (unknownFields(more).length !== 3) bad.push(`of three unknown fields it named ${unknownFields(more).length}`);
  row('V0', bad, 'this test knows every field the vectors have, and an unknown one fails');
}
{
  const bad = [];
  const silent = vectors.noVerdict ?? [];
  for (const c of silent) {
    const e = throws(() => bad.push(`${c.id}: answered ${JSON.stringify(V.ledgerVerdict(question(c)))}`));
    if (e && e.code !== 'LEDGER_MISSING') bad.push(`${c.id}: threw ${e.code ?? e.message}`);
  }
  for (const c of vectors.canonical) {
    const e = throws(() => {
      if (F.canonical(c.input) !== c.canonical) bad.push(`${c.id}: other bytes`);
    });
    if (e) bad.push(`${c.id}: threw ${e.message}`);
  }
  for (const c of vectors.canonicalRefused) {
    if (!(throws(() => F.canonical(JSON.parse(c.json))) instanceof F.CanonicalError)) bad.push(`${c.id}: was written`);
    if (F.readDocument(Buffer.from(c.json, 'utf8')) !== null) bad.push(`${c.id}: was read as a signed document`);
  }
  const n = silent.length ? `${silent.length} in noVerdict` : 'this file of vectors has no noVerdict list';
  row(
    'V1b',
    bad,
    `the other shared lists: ${n}, ${vectors.canonical.length} canonical, ${vectors.canonicalRefused.length} in canonicalRefused`,
  );
}
row(
  'X',
  [
    ...wrongIn(
      V,
      CRAFTED.map(([id]) => id),
    ).values(),
  ],
  `${CRAFTED.length} cases made here with fixture keys`,
);
{
  const missing = [...Array.from({ length: 27 }, (_, i) => i + 1), 28, 29, 30, 31, 32, 34, 36, 37, 39].filter((n) => !RULED.has(n));
  row('Y', missing.map((n) => `ruling R${n} has no case`), 'every ruling, R1 to R32, R34, R36, R37 and R39, has a case of the second seat’s');
}
{
  const bad = [];
  const shown = vectors.cases.filter((c) => c.shown);
  for (const c of shown)
    if (V.ledgerWords(V.ledgerVerdict(question(c))) !== c.shown)
      bad.push(`${c.id}: ${V.ledgerWords(V.ledgerVerdict(question(c)))}`);
  const marked = vectors.cases.filter((c) => c.want.window === true);
  // R16 and R17 came with format 0.12: they are asked for as soon as the vectors have them
  const expected = 'S17 S50 R01 R02 R03 R04 R05 R06 R07 R08 R09 R10 R11 R12 R15 R14 R16 R17 R18 R19'
    .split(' ')
    .filter((id) => id < 'R16' || id[0] === 'S' || vectors.cases.some((c) => c.id === id))
    .join(' ');
  if (
    marked
      .map((c) => c.id)
      .sort()
      .join(' ') !== expected.split(' ').sort().join(' ')
  )
    bad.push(`the marked cases are ${marked.map((c) => c.id)}`);
  for (const c of marked)
    if (
      !/period .*to read with care|period .*as one to read with care/.test(
        V.ledgerWords(V.ledgerVerdict(question(c))) ?? '',
      )
    )
      bad.push(`${c.id}: no word of the marked period`);
  const unmarked = vectors.cases.filter(
    (c) =>
      !unbuilt(c) && c.want.window !== true && /to read with care/.test(V.ledgerWords(V.ledgerVerdict(question(c))) ?? ''),
  );
  bad.push(...unmarked.map((c) => `${c.id}: speaks of a marked period that is not there`));
  row(
    'V2',
    bad,
    `the words: ${shown.length} sentences as written, and all ${marked.length} marked cases warn of the period, no other does`,
  );
}
{
  const eight = {
    'a forged old-key seal after the flip': ['S12', 'S13'],
    'a stranger’s self-consistent ledger': ['S24'],
    'a replayed older ledger': ['S41', 'S116'],
    'an expired ledger': ['S40'],
    'a proof for another path': ['S14'],
    'a proof claiming a larger tree': ['S23'],
    'an old key signing a counter-sign': ['C2'],
    'a kin key signing one': ['C3'],
  };
  const accepts = ['ok', 'retired', 'countersigned', 'ledger-accepted'];
  const bad = Object.entries(eight).flatMap(([what, ids]) =>
    ids
      .filter((id) => accepts.includes(V.ledgerVerdict(question(byId(id))).verdict))
      .map((id) => `${what} (${id}) was accepted`),
  );
  row('V3', bad, 'the eight attacks of the brief are each refused or unconfirmed');
}
{
  const bad = [];
  if (V.FIXTURE_GARDEN !== FIXTURE_GARDEN_ID) bad.push('the fixture garden has two ids');
  for (const [k, seal] of Object.entries(vectors.seals))
    if (!v2Payload(seal).equals(F.sealPayload(seal))) bad.push(`seal ${k}: two payloads`);
  for (const [k, a] of Object.entries(vectors.answers))
    if (Object.values(a).every((v) => typeof v !== 'object') && V.answerBytes(a).toString('utf8') !== canonicalAnswer(a))
      bad.push(`answer ${k}: two forms`);
  row('V4', bad, 'the fixture id, every seal’s payload and every flat answer’s bytes equal their other master’s');
}

// ── P. production, and what is no question ────────────────────────────────────────────────────────────────────────────
{
  const bad = [];
  for (const mode of ['production', undefined, 'Test', ''])
    for (const c of vectors.cases.filter((x) => x.mode === 'test' && (x.certificate || x.ledger))) {
      const v = V.ledgerVerdict({ ...question(c), mode });
      if (v?.verdict !== 'fixture-refused') bad.push(`${c.id} in mode ${JSON.stringify(mode)}: ${v?.verdict}`);
    }
  const none = { kind: 'seal', at: '2030-07-01T00:00:00Z', pins: {}, seal: vectors.seals.b, fileHash: 'x' };
  const places = {
    certificate: { certificate: bytes(vectors.certificates.C1) },
    ledger: { ledger: bytes(vectors.ledgers.L1) },
    'the ledger held': { seen: { certificate: null, ledger: bytes(vectors.ledgers.L1) } },
    'a counter-sign': { kind: 'countersign', countersign: bytes(vectors.countersigns.person) },
    'a succession': { kind: 'succession', succession: bytes(vectors.successions.planned) },
    'an id spelled another way': {
      certificate: bytes(certFrom('C1', (c) => Object.assign(c, { garden: `${'O'.repeat(25)}o` }))),
    },
  };
  for (const [where, q] of Object.entries(places))
    if (V.ledgerVerdict({ ...none, ...q })?.verdict !== 'fixture-refused')
      bad.push(`the fixture garden in ${where} was read`);
  row(
    'P1',
    bad.slice(0, 8),
    'production is the default and refuses the fixture garden wherever a document that is used or checked names it',
  );
}
{
  const bad = [];
  const q = question(byId('S10'));
  for (const k of ['certificate', 'ledger'])
    if (!(throws(() => V.ledgerVerdict({ ...q, [k]: JSON.parse(q[k]) })) instanceof TypeError))
      bad.push(`${k} as an object was read`);
  const torn = { certificate: q.certificate, ledger: q.ledger.subarray(1) };
  if (!/cannot be read/.test(throws(() => V.ledgerVerdict({ ...q, seen: torn }))?.message))
    bad.push('a torn memory was taken for none');
  if (!(throws(() => V.ledgerVerdict({ ...q, at: 'now' })) instanceof TypeError))
    bad.push('a time in another form was read');
  if (!(throws(() => V.ledgerVerdict({ ...q, kind: 'constructor' })) instanceof TypeError))
    bad.push('an unknown question was answered');
  if (V.ledgerVerdict({ ...q, certificate: null, ledger: null }) !== null) bad.push('with no ledger it said something');
  if (V.ledgerVerdict({ ...q, seal: { ...q.seal, extra: 1.5 } }).reason !== 'bad-signature')
    bad.push('a seal with no canonical form');
  row('P2', bad, 'an object for bytes, a torn memory and a bad time throw; with neither document there is no verdict');
}

// ── M. every guard, broken ────────────────────────────────────────────────────────────────────────────────────────────

/** [what is broken, the text, what replaces it, the cases that must turn red] */
const MUTANTS = [
  ['a good seal asks for no counter-sign', "    return say('ok', { pin });", "    if (q.countersign === null) return say('countersign-missing', { reason: 'no-signature', pin });\n    return say('ok', { pin });", ['S10-none']],
  ['nor does a good one let anything out', "    return say('ok', { pin });", "    return say(given(q.countersign) ? 'countersigned' : 'ok', { pin });", ['S10-good']],
  ['R37: `null` in a certificate or ledger is a wrong shape', "Buffer.from(v).equals(NULL) ? 'malformed' : 'not-canonical'", "'not-canonical'", ['D78', 'D79']],
  ['R37: a proof’s file is read strictly', 'proof = F.readDocument(proof);', "proof = JSON.parse(Buffer.from(proof).toString('utf8'));", ['S153']],
  ['R36: an answer too long to read is refused', "    return null; // a text too long for the tokens below ends here too: R36 asks for a verdict on every answer\n", "    if (came.length > 1e7) throw new Error('stopped');\n    return null;\n", ['Y36b']],
  ['production reads the fixture garden', "q.mode !== 'test' && namesFixture(q)", 'false', 'K10'.split(' ')],
  ['a site pin of another garden', '!doc || doc.pin.garden !== garden', '!doc', 'X1'.split(' ')],
  [
    "a site pin's signature",
    '|| !F.holds(pk, F.signedBytes(F.ROOT_PIN_FORMAT, doc.pin), doc.signature.sig)',
    '',
    'S32'.split(' '),
  ],
  ["a site pin's date ahead", 'F.notYetValid(doc.pin.issued, at) || ', '', 'S126'.split(' ')],
  ["a site pin's end", ' || at >= doc.pin.expires', '', 'S34'.split(' ')],
  [
    'a release pin of another garden',
    'pins.release?.garden === garden && F.isFp',
    'pins.release && F.isFp',
    'S36'.split(' '),
  ],
  [
    'the release and the site disagree',
    "if (release && site && release !== site) return { problem: 'root-pin-conflict' };",
    '',
    'S30 G09'.split(' '),
  ],
  [
    "no pin at all: the certificate's own word",
    "{ problem: 'no-root-pin' };\n}",
    "{ root: null, pin: 'site' };\n}",
    'S31'.split(' '),
  ],
  ['the root is the pinned one', 'if (root.fp !== pinned.root)', 'if (false)', 'S24 G05 G06'.split(' ')],
  [
    "the release's pin comes first",
    "if (release) return { root: release, pin: 'release' };",
    "if (release && !site) return { root: release, pin: 'release' };",
    'S37'.split(' '),
  ],
  ['the certificate is signed by the root', 'if (signed?.fp !== root.fp)', 'if (!signed)', 'S26 G08'.split(' ')],
  [
    "the certificate's signature holds",
    'if (!heldBy(root, F.CERTIFICATE_FORMAT, certificate, signed.sig))',
    'if (false)',
    'S27'.split(' '),
  ],
  ['a certificate dated ahead', 'if (F.notYetValid(certificate.issued, at))', 'if (false)', 'S102'.split(' ')],
  ['a certificate past its end', 'if (at >= certificate.expires)', 'if (at > certificate.expires)', 'S48'.split(' ')],
  [
    'the certificate is held to the last one',
    'seen !== null && !(pinned.pin',
    'false && !(pinned.pin',
    'S47 S49'.split(' '),
  ],
  [
    'a new root from a release is not held to the old',
    "!(pinned.pin === 'release' && inOffice(seen.certificate, 'garden-root').fp !== root.fp)",
    'true',
    'G11 G12 G14'.split(' '),
  ],
  [
    "the site's word for a new root frees nothing",
    "pinned.pin === 'release' && inOffice(seen",
    'inOffice(seen',
    'G13'.split(' '),
  ],
  ['a lower number', "if (body.seq < was.seq) return 'seq-behind';", '', 'S41'.split(' ')],
  ['one number, two documents', "return hash === wasHash ? null : 'seq-fork';", 'return null;', 'S43 S47'.split(' ')],
  [
    'the first again, to one who has seen another',
    "if (body.previous === null) return 'chain-broken';",
    '',
    'S99'.split(' '),
  ],
  [
    'the next names the last',
    "return body.seq === was.seq + 1 && body.previous !== wasHash ? 'chain-broken' : null;",
    'return null;',
    'S45 S49'.split(' '),
  ],
  ["the ledger's certificate", 'if (ledger.certificate !== opened.hash)', 'if (false)', 'S72'.split(' ')],
  ['the two documents together', 'if (F.pairProblem(certificate, ledger))', 'if (false)', 'D30 D37'.split(' ')],
  [
    'a site pin past epoch 2',
    "if (opened.pin === 'site' && ledger.epoch > F.SITE_PIN_MAX_EPOCH)",
    'if (false)',
    'S94'.split(' '),
  ],
  ['a root signature by another root', 'if (byRoot && byRoot.fp !== root.fp)', 'if (false)', 'S29'.split(' ')],
  [
    "the root's signature on a ledger holds",
    'if (byRoot && !heldBy(root, F.LEDGER_FORMAT, ledger, byRoot.sig))',
    'if (false)',
    'D12'.split(' '),
  ],
  ['the ledger is signed by the person key', 'if (byPerson?.fp !== person.fp)', 'if (!byPerson)', 'S21 S25'.split(' ')],
  [
    "the person's signature holds",
    'if (!heldBy(person, F.LEDGER_FORMAT, ledger, byPerson.sig))',
    'if (false)',
    'X2'.split(' '),
  ],
  ['the first ledger needs the root', 'if (ledger.previous === null && !byRoot)', 'if (false)', 'S91 S98'.split(' ')],
  ['a ledger dated ahead', 'if (F.notYetValid(ledger.issued, at))', 'if (false)', 'S100'.split(' ')],
  ['a ledger past its end', 'if (at >= ledger.expires)', 'if (at > ledger.expires)', 'S40'.split(' ')],
  [
    'the repair is not compared',
    'if (was !== null && seen.ledgerSigner !== person.fp) {',
    'if (false) {',
    'S111 S113 S114 S127'.split(' '),
  ],
  [
    "the repair is judged by the ledger's signer, not the accepted certificate's person",
    'seen.ledgerSigner !== person.fp',
    "inOffice(seen.certificate, 'person').fp !== person.fp",
    'S120'.split(' '),
  ],
  [
    "a new person key's first ledger needs the root",
    'if (next && !byRoot) return',
    'if (false) return',
    'S129'.split(' '),
  ],
  [
    "the ledger is held to the last one's number",
    'const p = sequenceProblem(ledger, hash, was, seen.ledgerHash);',
    'const p = null;',
    'S41 S43 S45'.split(' '),
  ],
  [
    'an earlier epoch',
    "if (ledger.epoch < was.epoch) return { verdict: refused('epoch-behind') };",
    '',
    'S85'.split(' '),
  ],
  [
    'an epoch opened without the root',
    '(ledger.epoch > was.epoch || namesNewSet(ledger, was))',
    'namesNewSet(ledger, was)',
    'S84'.split(' '),
  ],
  [
    'a set first named without the root',
    '(ledger.epoch > was.epoch || namesNewSet(ledger, was))',
    '(ledger.epoch > was.epoch)',
    'S81 S96'.split(' '),
  ],
  ["the last ledger's keys stay", '[...was.keys, ', '[', 'S86 S88 S90 S103'.split(' ')],
  ["the last certificate's keys stay", '...(opened.comparable ? seen.certificate.keys : [])', '', 'X3'.split(' ')],
  [
    "a skipped certificate's keys are not held against the ledger",
    '(opened.comparable ? seen.certificate.keys : [])',
    '(seen ? seen.certificate.keys : [])',
    'G12'.split(' '),
  ],
  [
    'a ledger with no certificate',
    "given(ledger) ? { verdict: refused('no-certificate') } : { none: true }",
    '{ none: true }',
    'S71'.split(' '),
  ],
  [
    'both signatures on a set',
    'return !!by && by.role === role && by.epoch !== 1 && heldBy',
    'return !s || !!by && by.role === role && by.epoch !== 1 && heldBy',
    'S15 S67'.split(' '),
  ],
  ['a set signed by the right roles', '!!by && by.role === role && by.epoch', '!!by && by.epoch', 'X4'.split(' ')],
  [
    'a set signed by a derived key',
    'by.role === role && by.epoch !== 1 && heldBy(by, F.FROZEN',
    'by.role === role && heldBy(by, F.FROZEN',
    'S62'.split(' '),
  ],
  ["a set's signatures hold", ' && heldBy(by, F.FROZEN_FORMAT, doc.set, s.sig)', '', 'X5'.split(' ')],
  ['the entry names the set', "if (entry.frozen === null) return { problem: 'no-set-named' };", '', 'S68'.split(' ')],
  ['the set is the named one', ' || F.frozenHash(doc) !== entry.frozen', '', 'S60'.split(' ')],
  ['the set is signed', 'if (!setSigned(doc, keys))', 'if (false)', 'S15 S62 S67 S122'.split(' ')],
  ['the set covers the signer', 'if (!doc.set.signers.includes(entry.fp))', 'if (false)', 'S61'.split(' ')],
  ["the proof's shape", 'if (F.proofProblem(proof))', 'if (false)', 'S64 S65'.split(' ')],
  [
    "the proof's leaf is this one",
    'if (F.canonical(proof.leaf) !== F.canonical(leafWith(proof.leaf.window)))',
    'if (false)',
    'S14 T04 T06'.split(' '),
  ],
  ["the proof's size is the set's", 'if (proof.size !== doc.set.size)', 'if (false)', 'S23'.split(' ')],
  ['the proof walks', 'F.proofHolds(proof, doc.set.root, doc.set.size) ?', 'true ?', 'S13 S19 S51'.split(' ')],
  ['a derived key confirms nothing', 'if (entry.epoch === 1) return false;', '', 'N26 R15'.split(' ')],
  ["a companion's key confirms nothing yet", 'if (entry.bond === true) return false;', '', 'X6 X19'.split(' ')],
  [
    'an ended one neither',
    'if (entry.bond === true) return false;',
    "if (entry.bond === true && entry.status === 'active') return false;",
    ['X19'],
  ],
  ["a ledger's garden", 'if (ledger.garden !== certificate.garden)', 'if (false)', ['X13']],
  ["a set's garden", 'doc.set.garden !== garden || ', '', ['X14']],
  ["a counter-sign's garden", 'if (statement.garden !== pair.garden)', 'if (false)', ['X15']],
  ["a shipped ledger's garden", 'then.garden === pair.garden && ', '', ['X16']],
  [
    "the pin is judged by the verifier's clock",
    'pinnedRoot(pins, certificate.garden, now)',
    'pinnedRoot(pins, certificate.garden, at)',
    ['X17'],
  ],
  ['a site pin ends at its last second', 'at >= doc.pin.expires', 'at > doc.pin.expires', ['X18']],
  [
    'the ledger held is used',
    'if (pair.none) return openPair({ ...q, ...q.seen });\n  return pair.ledger || !given(q.seen.ledger) ? pair : openPair({ ...q, ledger: q.seen.ledger });',
    'return pair;',
    'X22 X23 X24 X25 X50'.split(' '),
  ],
  [
    'a newer certificate is not ignored',
    'pair : openPair({ ...q, ledger: q.seen.ledger })',
    'pair : openPair({ ...q, ...q.seen })',
    'X63 X64'.split(' '),
  ],
  [
    'what was handed over is judged first',
    'pair.verdict || !given(q.seen)',
    '!given(q.seen)',
    'S41 S43 S45'.split(' '),
  ],
  ['the certificate held is used for an answer', 'pair.none ? openPair(', 'false ? openPair(', ['X47']],
  [
    'the inner keys of an answer are sorted',
    "Buffer.from(F.canonical(signed), 'utf8')",
    "Buffer.from(JSON.stringify(Object.fromEntries(Object.entries(signed).sort())), 'utf8')",
    ['X54', 'X55', 'X56'],
  ],
  ['R29: a set in a wrong form is no set', "F.frozenProblem).doc : null;", '() => null).doc : null;', ['Y29a']],
  ['R30: a shipped ledger is no newer, by one number', ' && then.ledger.seq <= pair.ledger.seq', ' && then.ledger.seq <= pair.ledger.seq + 1', ['Y30a']],
  ['R34: with no ledger held, no list of keys is compared', 'const earlier = was ? [...was.keys, ...(opened.comparable ? seen.certificate.keys : [])] : [];', 'const earlier = [...(was?.keys ?? []), ...(opened.comparable ? seen.certificate.keys : [])];', ['Y34a']],
  ['R34: with one held, the certificate’s keys are', '...(opened.comparable ? seen.certificate.keys : [])', '', ['Y34c']],
  ['a counter-sign’s signature is asked for before its form', "if (isRecord(raw) && (raw.signature ?? null) === null) return missing('no-signature');", '', ['C4', 'Z1', 'Z2']],
  ['R42: false and 0 are no missing signature', '(raw.signature ?? null) === null', '!raw.signature', ['Z42a', 'Z42b']],
  ['only of a record', 'if (isRecord(raw) && (raw', 'if (given(raw) && (raw', ['Z4']],
  ['its own successor is a ledger’s form, before its certificate', "doc.ledger.keys.some((e) => e.successor === e.fp) ? 'entry-successor' : null", 'null', ['Z5']],
  ['R31: the last day there is stops nothing', 'if (F.notYetValid(certificate.issued, at))', "if (new Date(Date.parse(at) + 864e5).toISOString().startsWith('+')) throw new RangeError(at);\n  if (F.notYetValid(certificate.issued, at))", ['Y31a', 'Y31b']],
  ['R32: a proof has one form', "if (F.proofProblem(proof)) return { problem: 'proof-malformed' };", '', ['Y32a', 'Y32b']],
  ['R27: a bad byte is not replaced', 'fatal: true', 'fatal: false', ['Y27a']],
  ['R27: a byte order mark is not dropped', 'ignoreBOM: true', 'ignoreBOM: false', ['Y27b']],
  ['R26: a number has one form', "!/^-?\\d+$/.test(token)", 'false', ['Y26a', 'Y26b']],
  ['R26: a key stands once', 'if (open.at(-1).has(name)) return false;', '', ['Y26f', 'Y26g', 'Y26h']],
  ['R26: a key is read, not its spelling', 'const name = JSON.parse(last);', 'const name = last;', ['Y26h']],
  ['an answer with no form is refused', 'if (e instanceof F.CanonicalError) return null;', '', ['X56', 'Y26c', 'Y26d', 'Y26e', 'Y26i']],
  [
    'an answer passes over a ledger handed to it',
    "asked.kind === 'answer' ? { ...asked, ledger: null } : asked",
    'asked',
    ['Y18a', 'Y18b', 'Y18c'],
  ],
  [
    'whether the first ledger needs the root is asked last',
    "const byPerson = signatureOf(doc, 'person');",
    "if (ledger.previous === null && !byRoot) return { verdict: refused('garden-root-signature') }; const byPerson = signatureOf(doc, 'person');",
    ['Y14a', 'Y14b'],
  ],
  [
    'a pin laid beside is not asked for its garden',
    'judgedBy(q).some(',
    '[...judgedBy(q), q.pins?.site].some(',
    ['Y6a'],
  ],
  [
    'an answer is signed',
    'keys.some((pk) => F.holds(pk, signed, answer.response_sig))',
    'keys.length > 0',
    ['X55', 'Y19b'],
  ],
  ['an answer asks no ledger', "q.kind === 'answer' || q.kind === 'certificate'", "q.kind === 'certificate'", ['X49']],
  [
    'a certificate key its own successor',
    "doc.certificate.keys.some((e) => e.successor === e.fp) ? 'entry-successor' : null",
    'null',
    ['X35'],
  ],
  ['the fixture held, if it would be used', '[certificate, ledger ?? heldLedger, ', '[certificate, ledger, ', ['X51']],
  ['and when nothing is handed over', 'return [seen?.certificate, heldLedger, ...itself];', 'return itself;', ['X33']],
  ['the fixture certificate held, for an answer', '[certificate ?? seen?.certificate]', '[certificate]', ['X52']],
  ['no ledger is asked beside an answer', '[certificate ?? seen?.certificate]', '[certificate ?? seen?.certificate, ledger ?? seen?.ledger]', ['Y24a', 'Y24b']],
  ['a held certificate does not stand in beside a ledger', 'return [ledger, ...itself];', 'return [ledger, seen?.certificate, ...itself];', ['Y25a']],
  ['a held pair only compared with is not asked', '[certificate, ledger ?? heldLedger, ', '[certificate, ledger, heldLedger, ', ['Y25b']],
  ['an anchor asks its set alone', 'return [q.frozen];', 'return [q.frozen, certificate, ledger];', ['Y25c']],
  ['bytes that are no document name no garden', 'F.readDocument(bytes) ?? {}', "JSON.parse(Buffer.from(bytes).toString('utf8'))", ['Y23a', 'Y23b']],
  ['a counter-sign asks for a ledger', 'judge: judgeCountersign, ledger: true', 'judge: judgeCountersign', ['Y22a', 'Y22d', 'Y22f']],
  ['a held certificate alone is judged first', 'if (pair.none) return openPair({ ...q, ...q.seen });', "if (pair.none) return given(q.seen.ledger) ? openPair({ ...q, ...q.seen }) : { ledger: null };", ['Y22e']],
  [
    'a stray fixture paper is not asked',
    'judgedBy(q).some(',
    '[...judgedBy(q), q.frozen, q.attest?.attestation, q.shipped?.ledger].some(',
    ['X29'],
  ],
  ['what is checked is asked', "['countersign', 'succession'].includes(kind) ? [q[kind]] : []", '[]', ['X30', 'X31']],
  ['a statement is not', "['countersign', 'succession'].includes(kind) ? [q[kind]] : []", "['countersign', 'succession'].includes(kind) ? [q[kind]] : kind === 'statement' ? [Buffer.from(Buffer.from(q.statement).toString('utf8').split('\\n')[1].replace(/^/, '{\"s\":').concat('}'))] : []", ['X32']],
  [
    'a re-attestation names this leaf',
    "if (!said.leaves.includes(F.leafHash(leaf).toString('hex'))) return false;",
    '',
    'R08 R09 R10'.split(' '),
  ],
  ['a re-attestation is by the same holder', '!by || by.holder !== entry.holder || ', '!by || ', 'R06'.split(' ')],
  [
    'a re-attestation is by a key that may sign',
    ' || !F.SEALING_ROLES.includes(by.role)) return false;',
    ') return false;',
    'X7'.split(' '),
  ],
  [
    "a re-attestation's signature",
    'if (!heldBy(by, F.REATTESTATION_FORMAT, said, signature.sig)) return false;',
    '',
    'R12'.split(' '),
  ],
  [
    'a certificate alone is no silence',
    "if (pair.none) return q.kind === 'countersign' ? say('not-required') : null;",
    'return null;',
    'X57 X58 X59 X60 X61 X62'.split(' '),
  ],
  ['nor is a held one', 'if (pair.none) return openPair({ ...q, ...q.seen });', 'if (pair.none) return given(q.seen.ledger) ? openPair({ ...q, ...q.seen }) : pair;', 'X60 X61 X62 Y22d'.split(' ')],
  ['a bond is not read', 'if (entry.bond === true) throw new BondNotBuilt(entry.fp);', '', 'S55'.split(' ')],
  [
    'no proof to hand is not called refused',
    "notToHand ? 'proof-unavailable' : 'retired-unproven'",
    "'retired-unproven'",
    'S12 S63 T05'.split(' '),
  ],
  [
    'a failed proof is refused',
    "notToHand ? 'proof-unavailable' : 'retired-unproven'",
    "'proof-unavailable'",
    'S13 S60'.split(' '),
  ],
  [
    'a revocation is not hidden by a missing proof',
    "if (entry.status === 'retired') {",
    "if (entry.status === 'retired' || !given(q.proof)) {",
    'S16'.split(' '),
  ],
  [
    "a revoked key's proved seal says when trust failed",
    "'revoked-since': since, successor, window: leaf.window",
    'successor, window: leaf.window',
    'S18 R01'.split(' '),
  ],
  [
    'a marked seal of a revoked key needs its owner',
    'if (!leaf.window) return stood;',
    'return stood;',
    'S17 R05'.split(' '),
  ],
  [
    "the owner's word is weighed",
    'given(q.attest) && reattested(q.attest, entry, leaf, pair)',
    'given(q.attest)',
    'R05 R12'.split(' '),
  ],
  [
    'a refused re-attestation says so',
    "given(q.attest) ? 're-attestation-refused' : 'needs-re-attestation'",
    "'needs-re-attestation'",
    'R03 R12'.split(' '),
  ],
  [
    "the file's hash",
    "if (typeof q.fileHash !== 'string' || seal['file-hash'] !== q.fileHash)",
    'if (false)',
    'S04'.split(' '),
  ],
  ["a seal's signature holds", 'if (!F.holds(entry.pk, payload, seal.signature))', 'if (false)', 'S03'.split(' ')],
  [
    'a seal is by a key that may seal',
    "if (!F.SEALING_ROLES.includes(entry.role)) return rejected('role');\n  if (seal",
    'if (seal',
    'S53 S54 S57'.split(' '),
  ],
  ["a seal is in its key's own name", 'if (seal.signer !== entry.holder)', 'if (false)', 'S52'.split(' ')],
  ['a statement has a format line', 'if (F.statementFormat(bytes) === null)', 'if (false)', 'T08 T10'.split(' ')],
  ["a statement's signature holds", 'if (!F.holds(entry.pk, bytes, q.signature.sig))', 'if (false)', 'T09'.split(' ')],
  [
    'a statement is by a key that may sign one',
    "if (!F.SEALING_ROLES.includes(entry.role)) return rejected('role');\n  return underEntry",
    'return underEntry',
    'X8'.split(' '),
  ],
  [
    "a site pin's certificate adds no answer key",
    "pair.pin === 'release' ? pair",
    'pair.certificate ? pair',
    'A09'.split(' '),
  ],
  [
    'the listed answer keys replace the built-in ones',
    'if (!listed.length) return builtIn;',
    'if (!listed.length) return builtIn; else return [...builtIn, ...listed.map((e) => e.pk)];',
    'A05 A07'.split(' '),
  ],
  [
    'a certificate with no answer key leaves the built-in ones',
    'if (!listed.length) return builtIn;',
    'if (!pair.certificate) return builtIn;',
    'A10'.split(' '),
  ],
  [
    "a retired answer key's receipts only",
    "use === 'receipt' ? ['active', 'retired'] : ['active']",
    "['active', 'retired']",
    'A05'.split(' '),
  ],
  [
    "a retired answer key's receipts stand",
    "use === 'receipt' ? ['active', 'retired'] : ['active']",
    "['active']",
    'A06'.split(' '),
  ],
  [
    'an answer key is an answer key',
    "filter((e) => e.role === 'verifier')",
    "filter((e) => e.role !== 'x')",
    'A08'.split(' '),
  ],
  [
    'the counter-sign names the ledger',
    'if (!ledgerCounts(statement.ledger, statement.issued, q, pair))',
    'if (false)',
    'C7 C9 C10'.split(' '),
  ],
  [
    'a shipped ledger is judged as of its day',
    'pins: q.pins, at: issued',
    "pins: q.pins, at: '2034-01-01T00:00:00Z'",
    'C8'.split(' '),
  ],
  ['a shipped ledger is the one named', 'then.ledgerHash === named && ', '!!then.ledger && ', 'X9'.split(' ')],
  [
    'a shipped ledger is no newer than the one in force',
    ' && then.ledger.seq <= pair.ledger.seq',
    '',
    'X10'.split(' '),
  ],
  ["the counter-sign is the person key's", 'if (signature.fp !== person.fp)', 'if (false)', 'C2 C3 C13'.split(' ')],
  [
    'the counter-sign holds',
    'if (!heldBy(person, F.COUNTERSIGN_FORMAT, statement, signature.sig))',
    'if (false)',
    'C12'.split(' '),
  ],
  ['the artifact is in the release by name', 'a.name === q.artifact.name && ', '', 'C5'.split(' ')],
  ['the artifact is in the release by its bytes', ' && a.sha256 === q.artifact.sha256', '', 'C11'.split(' ')],
  ['a planned succession ends in good order', 'entry.since > issued', 'true', 'N21'.split(' ')],
  [
    'a planned succession outlives a later revoke',
    "entry.status === 'retired' || (entry.status === 'revoked' && entry.since > issued)",
    "entry.status === 'retired'",
    'N04'.split(' '),
  ],
  [
    'after a revoke means revoked',
    "'after-revoke': (entry) => entry.status === 'revoked'",
    "'after-revoke': () => true",
    'N20'.split(' '),
  ],
  ["a succession's garden", "if (s.garden !== garden) return no('other-garden');", '', 'N15'.split(' ')],
  ["a succession's holder", 'from.holder !== s.holder || ', '', 'N18'.split(' ')],
  ["a succession's role", 'from.role !== s.role || ', '', 'N19'.split(' ')],
  ["a succession's successor", 'from.successor !== s.to || ', '', 'N17'.split(' ')],
  ['the old key signs a planned one', 'if (old?.fp !== from.fp)', 'if (!old)', 'N08'.split(' ')],
  [
    "the old key's signature holds",
    'if (!heldBy(from, F.SUCCESSION_FORMAT, s, old.sig))',
    'if (false)',
    'N09'.split(' '),
  ],
  ["the certifier's role", 'certifier.role !== F.CERTIFIER_OF[s.role]', 'false', 'N11 N12'.split(' ')],
  [
    "the certifier's signature holds",
    'if (!heldBy(certifier, F.SUCCESSION_FORMAT, s, signed.sig))',
    'if (false)',
    'N13'.split(' '),
  ],
  [
    "the certifier's standing",
    'if (!stands(certifier, pair, F.SUCCESSION_FORMAT, s, q))',
    'if (false)',
    'N06 N14 N24'.split(' '),
  ],
  ['the anchor names this set', 'if (!set || doc.set !== F.frozenHash(set))', 'if (!set)', 'K02'.split(' ')],
  [
    'the Bitcoin proof stamps this set',
    "if (F.otsDigest(Buffer.from(doc.opentimestamps, 'base64')) !== doc.set)",
    'if (false)',
    'K03'.split(' '),
  ],
  [
    "a document's exact bytes",
    "if (doc === null) return { problem: Buffer.from(v).equals(NULL) ? 'malformed' : 'not-canonical' };",
    "if (doc === null) return { doc: JSON.parse(Buffer.from(v).toString('utf8').trim()) };",
    'D03 D06 D41'.split(' '),
  ],
  [
    "a document's shape",
    "return shapeProblem(doc) ? { problem: 'malformed' } : { doc };",
    'return { doc };',
    'D13 D22 D50 D71'.split(' '),
  ],
];

if (!process.argv.includes('--no-mutants')) {
  const source = fs.readFileSync(MODULE, 'utf8');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ledger-verdict-'));
  const bad = [];
  try {
    fs.copyFileSync(LEDGER_EMITTED, path.join(tmp, 'key-ledger-reader.mjs'));
    for (const [i, [what, text, other, ids]] of chosen(MUTANTS).entries()) {
      if (source.split(text).length !== 2) {
        bad.push(`${what}: its text is there ${source.split(text).length - 1} times`);
        continue;
      }
      const file = path.join(tmp, `mutant-${i}.mjs`);
      fs.writeFileSync(
        file,
        source.replace(text, () => other),
      );
      const wrong = wrongIn(await import(pathToFileURL(file).href), ids);
      const alive = ids.filter((id) => !wrong.has(id));
      if (alive.length || !ids.length) bad.push(`${what}: ${alive.join(', ') || 'no case named'} stayed green`);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  if (!chosen(MUTANTS).length) bad.push(`no guard is named ${WHICH}`);
  row('M', bad, `${chosen(MUTANTS).length} guards, each broken alone and seen by its own cases`);
}

console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
