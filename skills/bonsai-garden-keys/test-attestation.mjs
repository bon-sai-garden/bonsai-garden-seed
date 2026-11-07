// ---
// id: 01M5FYBHRF8X4K9WWNYGWHRRAG
// title: The call home's envelope, watched to fail: every refusal of its reader planted, and attest and attest consent through the real binary
// type: script
// tended-by: baisai
// created: 2026-10-21
// updated: 2026-11-02
// ---
//
// test-attestation.mjs — spec-gardeners-keys.md 0.9.4 §10 and §13, the envelope's rows (A1 to A7, A38 to A40, A42, the
// reader's share of A47, the words of A48 as the tool prints them and the master's, held to the spec's own sentence, read
// from the spec and never typed here, and the custody touch count per shin key). Two halves:
//
//   the reader, in process     a valid envelope built from THROWAWAY keys (none, one and three shin), then each row of
//                              §10's table planted on its own and read by lib/attestation.mjs, failing by its name:
//                              shape · names-in-body · fingerprint · fp-attests · shin-order · key-reuse · id-reuse ·
//                              signature-role, and parent and signature; each of the three signatures removed, altered
//                              or made by the wrong key fails alone; a body changed after signing fails every key's;
//                              sequence, release, previous, expires, and every shin's signature, each planted alone
//   the binary, as a gardener  a scratch world (test-support.mjs, a fake bon-sai.garden, a lab-preview pot) planted with
//                              names that cannot occur by chance in base64, hex or kanji; attest writes the envelope
//                              signed by the root, the guardian and every shin, never the gardener, and sends nothing;
//                              the end date is a choice; a renewal is the next envelope; `already` writes nothing; no
//                              planted name is in its bytes; consent refuses without a terminal and on a wrong pair,
//                              signs on the right one and sends nothing; none and three shin; both garden.json fields
//                              refused; attest refuses what the reader refuses; status says the end date from files alone
//
//   node skills/bonsai-garden-keys/test-attestation.mjs
//   node skills/bonsai-garden-keys/test-attestation.mjs --only <row>,<row>   (the binary half is built only when named)
//   ATTEST_TEST_SRC_CORE=<a core> node …   the same rows against another core's skills (red first: HEAD's; mutants)

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeWorld, pp, PASS } from './test-support.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = process.env.ATTEST_TEST_SRC_CORE
  ? path.resolve(process.env.ATTEST_TEST_SRC_CORE)
  : path.resolve(HERE, '..', '..');
const argv = process.argv.slice(2);
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;
const FAKE = await import(path.join(SRC, 'skills', 'bonsai-garden-mark', 'test-fake-origin.mjs'));
let A = null; // lib/attestation.mjs of the core under test; absent before 0.9.2, which is a red row, not a crash
let libErr = null;
try {
  A = await import(path.join(SRC, 'skills', 'bonsai-garden-keys', 'lib', 'attestation.mjs'));
} catch (e) {
  libErr = e.message.split('\n')[0];
}
const { companionsOf, fpIndices } = await import(path.join(SRC, 'skills', 'bonsai-garden-keys', 'lib', 'garden.mjs'));
const { chars } = await import(path.join(SRC, 'skills', 'bonsai-garden-mark', 'namespace.mjs'));
const { newUlid } = await import(path.join(SRC, 'skills', 'bonsai-garden-sign', 'lib', 'ulid-rule.mjs'));

const rows = [];
const t = (name, fn, kind = 'reader') => rows.push({ name, fn, kind });
const reasons = (ps) => [...new Set(ps.map((p) => p.reason))];
const has = (ps, r) => ps.some((p) => p.reason === r);
const say = (ps) =>
  ps
    .map((p) => `${p.reason}: ${p.detail}`)
    .join(' | ')
    .slice(0, 200) || 'none';
const clone = (o) => JSON.parse(JSON.stringify(o));

// ── the reader, in process ─────────────────────────────────────────────────────────────────────────────────────────

const TAIL = ['木石', '水火', '花月', '海木', '石水']; // the two kanji after a pair: any of the 1,024 (0.10.3: the reader checks that), the fingerprint attests the first two only
let tails = 0;
/** A THROWAWAY key and its entity: an id whose first two kanji its fingerprint renders, as identity locks it. */
function entity() {
  const k = FAKE.keypair();
  const id = chars(fpIndices(k.fingerprint, 2)) + TAIL[tails++ % TAIL.length];
  return { k, e: { id, fingerprint: k.fingerprint, 'public-key': k.b64, 'fp-attests': 2 } };
}
const ROOT = FAKE.keypair();
const BONSAI = FAKE.keypair(); // stands in for the origin's Bonsai key, as the pot's registry would hold it
const G = entity();
const ME = entity();
const SHIN = [entity(), entity(), entity()];

function bodyWith(shin) {
  return {
    garden: { id: newUlid(), namespace: '木水庭', 'root-fingerprint': ROOT.fingerprint, 'root-public-key': ROOT.b64 },
    guardian: { ...G.e, parent: BONSAI.fingerprint, picked: 'default' },
    gardener: { ...ME.e },
    shin: A ? A.shinOrder(shin.map((s) => ({ ...s.e }))) : shin.map((s) => ({ ...s.e })), // copies: a planting edits one body only
    'custody-tier': 'software-fallback',
    'lab-preview': true,
    rite: 'bunshin',
    created: '2026-10-30',
    sequence: 1,
    release: '0.9.4-rc',
  };
}
const sign = (body, key) => crypto.sign(null, A.signedBytes(body), key.privateKey).toString('base64');
const KEYOF = new Map([ROOT, G.k, ME.k, ...SHIN.map((s) => s.k)].map((k) => [k.fingerprint, k]));
/** An envelope as 0.9.4 makes it: the root, the guardian, the gardener, then one shin signature per entry in its order. */
function signed(body, { by = { root: ROOT, guardian: G.k, gardener: ME.k }, shin = true } = {}) {
  return {
    format: 'bonsai-garden-attestation/1',
    body,
    signatures: [
      ...Object.entries(by).map(([role, key]) => ({
        by: role,
        fingerprint: role === 'root' ? body.garden['root-fingerprint'] : body[role].fingerprint,
        signature: sign(body, key),
      })),
      ...(shin && Array.isArray(body.shin)
        ? body.shin
            .filter((e) => e && typeof e === 'object')
            .map((e) => ({ by: 'shin', fingerprint: e.fingerprint, signature: sign(body, KEYOF.get(e.fingerprint) ?? FAKE.keypair()) }))
        : []),
    ],
  };
}
const read = (env, need) => A.envelopeProblems(env, { parent: BONSAI.fingerprint, ...(need ? { need } : {}) });
/** Plant a fault in a fresh valid body, sign it as the three would, read it. */
function planted(edit, { shin = SHIN } = {}) {
  const body = bodyWith(shin);
  edit(body);
  try {
    return read(signed(body));
  } catch (e) {
    return [{ reason: 'threw', detail: e.message }];
  }
}
/** A valid envelope with a fault put in AFTER signing: every other row of the reader stays quiet, signatures aside. */
function afterSigning(edit, { shin = SHIN } = {}) {
  const env = signed(bodyWith(shin));
  edit(env.body);
  return read(env);
}
/** The reasons of a reading but the signatures' (a body edited after signing breaks them too): exactly `want`. */
const justReason = (ps, want) => {
  const r = reasons(ps).filter((x) => x !== 'signature');
  return r.length === 1 && r[0] === want;
};
const libRow = (name, fn) =>
  t(name, () => {
    if (!A) return [false, `no lib/attestation.mjs in this core (${libErr})`];
    return fn();
  });

libRow('a-valid-envelope-with-none-one-or-three-shin-is-read-clean', () => {
  const got = [[], SHIN.slice(0, 1), SHIN].map((s) => read(signed(bodyWith(s))));
  return [got.every((ps) => ps.length === 0), got.map(say).join(' · ')];
});

libRow('the-reader-checks-four-kanji-not-four-characters-in-an-id-and-three-in-a-namespace', () => {
  // Mori-shin's P7 should 2: an id of four characters that are no kanji, and a namespace of three, were taken and would be drawn
  const pairOf = (id) => [...id].slice(0, 2).join('');
  const faults = {
    'a guardian id tail of ab': (b) => (b.guardian.id = `${pairOf(b.guardian.id)}ab`),
    'a gardener id tail of <>': (b) => (b.gardener.id = `${pairOf(b.gardener.id)}<>`),
    'an RTL override in an id': (b) => (b.guardian.id = `${pairOf(b.guardian.id)}\u202e山`),
    'two zero-width characters in an id': (b) => (b.guardian.id = `${pairOf(b.guardian.id)}\u200b\u200b`),
    'two blanks in an id': (b) => (b.gardener.id = `${pairOf(b.gardener.id)}  `),
    'a circle in a shin id': (b) => (b.shin[0].id = `${pairOf(b.shin[0].id)}○山`),
    'a namespace of <b庭': (b) => (b.garden.namespace = '<b庭'),
    'a namespace of ○○庭': (b) => (b.garden.namespace = '○○庭'),
    'a namespace with a zero-width character': (b) => (b.garden.namespace = '木\u200b庭'),
    'a namespace of two blanks and 庭': (b) => (b.garden.namespace = '  庭'),
  };
  const bad = [];
  for (const [what, edit] of Object.entries(faults)) {
    const ps = planted(edit);
    if (!has(ps, 'shape')) bad.push(`${what}: ${say(ps)}`);
  }
  return [bad.length === 0, bad.join(' | ') || `${Object.keys(faults).length} faults, each drawn as a shape fault`];
});

libRow('the-same-three-shin-in-another-order-make-the-same-bytes', () => {
  const a = bodyWith(SHIN);
  const b = { ...a, shin: A.shinOrder([...SHIN].reverse().map((s) => s.e)) };
  const c = { ...a, shin: A.shinOrder([SHIN[1], SHIN[2], SHIN[0]].map((s) => s.e)) };
  // and one body written with its keys in another order: canonical sorts an object's keys, at every depth
  const d = Object.fromEntries(
    Object.entries(a)
      .reverse()
      .map(([k, v]) => [
        k,
        v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).reverse()) : v,
      ]),
  );
  return [
    A.signedBytes(a).equals(A.signedBytes(b)) &&
      A.signedBytes(a).equals(A.signedBytes(c)) &&
      A.signedBytes(a).equals(A.signedBytes(d)),
    `bytes ${A.signedBytes(a).length}`,
  ];
});

libRow('a-name-or-a-slug-on-any-entity-is-names-in-body', () => {
  const got = {
    'garden.name': planted((b) => (b.garden.name = 'marta')),
    'gardener.slug': planted((b) => (b.gardener.slug = 'ana')),
    'guardian.name': planted((b) => (b.guardian.name = 'bonsai-shin')),
    'shin[0].slug': planted((b) => (b.shin[0].slug = 'kiko')),
    'body.name': planted((b) => (b.name = 'marta')),
  };
  return [
    Object.values(got).every((ps) => has(ps, 'names-in-body')),
    JSON.stringify(Object.fromEntries(Object.entries(got).map(([k, v]) => [k, reasons(v)]))),
  ];
});

libRow('an-entity-without-its-public-key-is-shape', () => {
  const ps = planted((b) => delete b.gardener['public-key']);
  const qs = planted((b) => delete b.shin[1]['public-key']);
  return [has(ps, 'shape') && has(qs, 'shape'), `${say(ps)} · ${say(qs)}`];
});

libRow('a-fingerprint-that-is-not-its-keys-is-fingerprint', () => {
  const other = FAKE.keypair();
  const a = planted((b) => (b.gardener.fingerprint = other.fingerprint));
  const r = planted((b) => (b.garden['root-fingerprint'] = other.fingerprint));
  const s = planted((b) => (b.shin[2].fingerprint = other.fingerprint));
  return [
    has(a, 'fingerprint') && has(r, 'fingerprint') && has(s, 'fingerprint'),
    `${reasons(a)} · ${reasons(r)} · ${reasons(s)}`,
  ];
});

libRow('a-fingerprint-whose-first-two-kanji-are-not-its-ids-is-fp-attests', () => {
  const swap = (id) => [...TAIL[0], ...[...id].slice(2)].join('');
  const g = planted((b) => (b.guardian.id = swap(b.guardian.id)));
  const m = planted((b) => (b.gardener.id = swap(b.gardener.id)));
  const s = planted((b) => (b.shin[0].id = swap(b.shin[0].id)));
  const z = planted((b) => (b.gardener['fp-attests'] = 0));
  return [[g, m, s, z].every((ps) => has(ps, 'fp-attests')), [g, m, s, z].map((x) => reasons(x).join('+')).join(' · ')];
});

libRow('parent-that-is-not-the-registrys-fingerprint-for-bonsai-is-parent', () => {
  const ps = planted((b) => (b.guardian.parent = FAKE.keypair().fingerprint));
  const none = A.envelopeProblems(signed(bodyWith(SHIN)), {}); // a reader that holds no Bonsai fingerprint cannot pass it
  return [has(ps, 'parent') && has(none, 'parent'), `${say(ps)} · without one: ${reasons(none)}`];
});

libRow('the-shin-table-each-row-fails-by-its-name', () => {
  const G2 = entity();
  const got = {
    'shin absent': [planted((b) => delete b.shin), 'shape'],
    'shin an object': [planted((b) => (b.shin = { ...b.shin[0] })), 'shape'],
    'an entry with a fifth key': [planted((b) => (b.shin[0].note = 'x')), 'shape'],
    'an entry with a parent': [planted((b) => (b.shin[0].parent = BONSAI.fingerprint)), 'shape'],
    'an entry not an object': [planted((b) => (b.shin[1] = 'kiko')), 'shape'],
    'two entries out of order': [planted((b) => b.shin.reverse()), 'shin-order'],
    'one key in two entries': [
      planted((b) => (b.shin = A.shinOrder([SHIN[0].e, { ...SHIN[0].e, id: G2.e.id }]))),
      'key-reuse',
    ],
    "a shin key equal to the guardian's": [planted((b) => (b.shin = [{ ...G.e, id: SHIN[0].e.id }])), 'key-reuse'],
    "the gardener's key equal to the root's": [
      planted((b) => Object.assign(b.gardener, { 'public-key': ROOT.b64, fingerprint: ROOT.fingerprint })),
      'key-reuse',
    ],
    'two entities with one id': [planted((b) => (b.shin[0].id = b.gardener.id)), 'id-reuse'],
  };
  const bad = Object.entries(got).filter(([, [ps, want]]) => !has(ps, want));
  return [
    bad.length === 0,
    bad.length
      ? bad.map(([k, [ps, w]]) => `${k}: wanted ${w}, read ${reasons(ps)}`).join(' | ')
      : `${Object.keys(got).length} rows by name`,
  ];
});

libRow('a-signature-by-another-role-or-a-role-twice-or-missing-is-signature-role', () => {
  const body = bodyWith(SHIN);
  const env = signed(body);
  const stranger = clone(env);
  stranger.signatures.push({ by: 'bonsai', fingerprint: ROOT.fingerprint, signature: sign(body, ROOT) });
  const twice = clone(env);
  twice.signatures.push(clone(env.signatures[0]));
  const missing = clone(env);
  missing.signatures = missing.signatures.filter((s) => s.by !== 'gardener');
  return [
    [stranger, twice, missing].every((e) => has(read(e), 'signature-role')),
    [stranger, twice, missing].map((e) => reasons(read(e))).join(' · '),
  ];
});

libRow('each-signature-removed-altered-or-by-the-wrong-key-fails-alone', () => {
  const body = bodyWith(SHIN);
  const out = [];
  for (const role of ['root', 'guardian', 'gardener']) {
    const i = ['root', 'guardian', 'gardener'].indexOf(role);
    const removed = signed(body);
    removed.signatures.splice(i, 1);
    const altered = signed(body);
    const s = Buffer.from(altered.signatures[i].signature, 'base64');
    s[7] ^= 1;
    altered.signatures[i].signature = s.toString('base64');
    const wrong = signed(body);
    wrong.signatures[i].signature = sign(body, FAKE.keypair());
    const misnamed = signed(body); // a signature whose fingerprint is not its role's
    misnamed.signatures[i].fingerprint = FAKE.keypair().fingerprint;
    for (const [what, env, want] of [
      ['removed', removed, 'signature-role'],
      ['altered', altered, 'signature'],
      ['wrong key', wrong, 'signature'],
      ['not its fingerprint', misnamed, 'signature'],
    ]) {
      const ps = read(env);
      out.push([`${role} ${what}`, ps.length === 1 && ps[0].reason === want, say(ps)]);
    }
  }
  const bad = out.filter(([, ok]) => !ok);
  return [
    bad.length === 0,
    bad.length ? bad.map(([w, , s]) => `${w}: ${s}`).join(' | ') : `${out.length} cases, each one problem`,
  ];
});

libRow('a-body-changed-after-signing-fails-every-key', () => {
  const env = signed(bodyWith(SHIN));
  env.body.created = '2026-10-29';
  const ps = read(env);
  return [ps.length === 3 + SHIN.length && ps.every((p) => p.reason === 'signature'), say(ps)];
});

// ── 0.9.4: the four fields, every shin's signature, the end date (A1 to A5, A38; the reader reads no clock, A47) ─────────

libRow('A1-sequence-absent-zero-fractional-or-a-string-is-sequence', () => {
  const got = {
    absent: afterSigning((b) => delete b.sequence),
    zero: afterSigning((b) => (b.sequence = 0)),
    '1.5': afterSigning((b) => (b.sequence = 1.5)),
    string: afterSigning((b) => (b.sequence = '1')),
    negative: afterSigning((b) => (b.sequence = -2)),
    unsafe: afterSigning((b) => (b.sequence = 2 ** 53)),
  };
  const bad = Object.entries(got).filter(([, ps]) => !has(ps, 'sequence'));
  return [bad.length === 0, bad.length ? `not read as sequence: ${bad.map(([k]) => k)}` : `${Object.keys(got).length} cases`];
});

libRow('A2-release-absent-empty-spaced-or-65-characters-is-release', () => {
  const got = {
    absent: afterSigning((b) => delete b.release),
    empty: afterSigning((b) => (b.release = '')),
    space: afterSigning((b) => (b.release = '0.9.4 rc')),
    tab: afterSigning((b) => (b.release = '0.9.4\trc')),
    '65': afterSigning((b) => (b.release = 'r'.repeat(65))),
    number: afterSigning((b) => (b.release = 9)),
  };
  const ok64 = afterSigning((b) => (b.release = 'r'.repeat(64)));
  const bad = Object.entries(got).filter(([, ps]) => !justReason(ps, 'release'));
  return [
    bad.length === 0 && !has(ok64, 'release'),
    bad.length ? `not just release: ${bad.map(([k, v]) => `${k}=${reasons(v)}`)}` : `${Object.keys(got).length} cases; 64 is taken`,
  ];
});

libRow('A3-previous-present-at-1-absent-at-2-63-hex-or-upper-case-is-previous', () => {
  const h = 'a'.repeat(64);
  const got = {
    'present at 1': afterSigning((b) => (b.previous = h)),
    'absent at 2': afterSigning((b) => (b.sequence = 2)),
    '63 hex': afterSigning((b) => Object.assign(b, { sequence: 2, previous: 'a'.repeat(63) })),
    'upper case': afterSigning((b) => Object.assign(b, { sequence: 2, previous: 'A'.repeat(64) })),
    null: afterSigning((b) => Object.assign(b, { sequence: 2, previous: null })),
  };
  const fine = afterSigning((b) => Object.assign(b, { sequence: 2, previous: h }));
  const bad = Object.entries(got).filter(([, ps]) => !justReason(ps, 'previous'));
  return [
    bad.length === 0 && !has(fine, 'previous') && !has(fine, 'sequence'),
    bad.length ? `not just previous: ${bad.map(([k, v]) => `${k}=${reasons(v)}`)}` : `${Object.keys(got).length} cases; sequence 2 with 64 hex is taken`,
  ];
});

libRow('A4-a-shin-entry-without-its-signature-a-signature-without-its-entry-a-key-twice-or-out-of-order-is-signature-role', () => {
  const body = bodyWith(SHIN);
  const env = signed(body);
  const iShin = env.signatures.findIndex((s) => s.by === 'shin');
  const without = clone(env);
  without.signatures.splice(iShin + 1, 1); // the second shin's signature
  const lastEntry = clone(env);
  lastEntry.signatures.pop(); // the last shin's
  const extra = clone(env);
  extra.signatures.push({ by: 'shin', fingerprint: FAKE.keypair().fingerprint, signature: sign(body, FAKE.keypair()) });
  const twice = clone(env);
  twice.signatures[iShin + 1] = clone(twice.signatures[iShin]); // shin[0] signs where shin[1] belongs
  const swapped = clone(env);
  [swapped.signatures[iShin], swapped.signatures[iShin + 1]] = [swapped.signatures[iShin + 1], swapped.signatures[iShin]];
  const noEntries = signed(bodyWith([]));
  noEntries.signatures.push({ by: 'shin', fingerprint: SHIN[0].e.fingerprint, signature: sign(noEntries.body, SHIN[0].k) });
  const cases = { without, lastEntry, extra, twice, swapped, noEntries };
  const bad = Object.entries(cases).filter(([, e]) => !has(read(e), 'signature-role'));
  return [bad.length === 0, bad.length ? `not signature-role: ${bad.map(([k]) => k)}` : `${Object.keys(cases).length} cases: ${Object.entries(cases).map(([k, e]) => `${k}=${reasons(read(e))}`).join(' ')}`];
});

libRow('A5-a-shin-signature-made-under-another-key-is-signature', () => {
  const body = bodyWith(SHIN);
  const env = signed(body);
  const i = env.signatures.findIndex((s) => s.by === 'shin');
  const wrong = clone(env);
  // the first shin slot belongs to the entry the body lists first (entries are ordered by fingerprint, and these keys are
  // random), so the key made use of is another shin's, found by fingerprint and never by its place in SHIN (a flake: 2 of 6 runs)
  wrong.signatures[i].signature = sign(body, SHIN.find((s) => s.e.fingerprint !== body.shin[0].fingerprint).k);
  const stranger = clone(env);
  stranger.signatures[i].signature = sign(body, FAKE.keypair());
  const altered = clone(env);
  const raw = Buffer.from(altered.signatures[i].signature, 'base64');
  raw[3] ^= 1;
  altered.signatures[i].signature = raw.toString('base64');
  const named = clone(env);
  named.signatures[i].fingerprint = FAKE.keypair().fingerprint; // names a key that is not in the body
  const cases = { 'another shin\'s key': wrong, stranger, altered, 'a fingerprint not in the body': named };
  const bad = Object.entries(cases).filter(([, e]) => {
    const ps = read(e);
    return !(ps.length === 1 && ps[0].reason === 'signature');
  });
  return [bad.length === 0, bad.length ? `not one signature: ${bad.map(([k, e]) => `${k}=${say(read(e))}`)}` : '4 cases, each one signature problem'];
});

libRow('A38-expires-not-a-real-day-or-not-after-created-is-expires-absent-is-no-row-and-no-maximum', () => {
  const bad = {
    null: afterSigning((b) => (b.expires = null)),
    number: afterSigning((b) => (b.expires = 20271030)),
    empty: afterSigning((b) => (b.expires = '')),
    'unpadded': afterSigning((b) => (b.expires = '2027-1-1')),
    'a 30th of February': afterSigning((b) => (b.expires = '2027-02-30')),
    timestamp: afterSigning((b) => (b.expires = '2027-01-01T00:00:00Z')),
    'the day created': afterSigning((b) => (b.expires = b.created)),
    'before created': afterSigning((b) => (b.expires = '2026-10-29')),
  };
  const fine = {
    absent: afterSigning(() => {}),
    'a day': afterSigning((b) => (b.expires = '2027-10-30')),
    'the next day': afterSigning((b) => (b.expires = '2026-10-31')),
    '600 days on': afterSigning((b) => (b.expires = '2028-06-22')),
    '4,000 days on': afterSigning((b) => (b.expires = '2037-10-14')),
  };
  const missed = Object.entries(bad).filter(([, ps]) => !has(ps, 'expires'));
  const refused = Object.entries(fine).filter(([, ps]) => has(ps, 'expires'));
  const signedAbsent = read(signed(bodyWith(SHIN)));
  return [
    missed.length === 0 && refused.length === 0 && signedAbsent.length === 0,
    `not read as expires: ${missed.map(([k]) => k)}; wrongly refused: ${refused.map(([k]) => k)}; absent reads clean: ${signedAbsent.length === 0}`,
  ];
});

libRow('A47-the-reader-reads-no-clock', () => {
  // a trap on the clock: `new Date()` and `Date.now()` fire; it is watched to fire first, then run over every reading
  const RealDate = globalThis.Date;
  let fired = 0;
  class Trap extends RealDate {
    constructor(...a) {
      if (a.length === 0) {
        fired++;
        throw new Error('the clock was read');
      }
      super(...a);
    }
    static now() {
      fired++;
      throw new Error('the clock was read');
    }
  }
  const body = bodyWith(SHIN);
  body.expires = '2027-10-30';
  const lapsed = clone(body);
  lapsed.expires = '2026-10-31'; // ended long before any day this runs on, and still a body the reader takes
  const notADay = signed(bodyWith(SHIN));
  notADay.body.expires = 'not a day';
  const envs = [signed(body), signed(lapsed), signed(bodyWith(SHIN)), notADay]; // all made before the trap: a ULID asks the clock too
  const runs = [];
  let control = 'not thrown';
  globalThis.Date = Trap;
  try {
    try {
      new Date();
    } catch {
      control = 'thrown';
    }
    for (const e of envs) runs.push(read(e));
  } finally {
    globalThis.Date = RealDate;
  }
  return [
    control === 'thrown' && fired === 1 && runs.slice(0, 3).every((ps) => ps.length === 0) && has(runs[3], 'expires'),
    `trap ${control}; fired ${fired}; readings ${runs.map((r) => r.length)}`,
  ];
});

libRow('the-envelope-itself-is-shape-checked', () => {
  const env = signed(bodyWith(SHIN));
  const extra = { ...clone(env), note: 'x' };
  const fmt = { ...clone(env), format: 'bonsai-garden-attestation/2' };
  return [has(read(extra), 'shape') && has(read(fmt), 'shape'), `${reasons(read(extra))} · ${reasons(read(fmt))}`];
});

t('garden-json-shins-one-field-for-one-fact', () => {
  const both = (() => {
    try {
      companionsOf({ shin: 'kiko', shins: ['kiko', 'riku'] });
      return 'taken';
    } catch (e) {
      return /both/.test(e.message) ? 'refused' : `threw: ${e.message}`;
    }
  })();
  const ok =
    JSON.stringify(companionsOf({ shins: [] })) === '[]' &&
    JSON.stringify(companionsOf({ shins: ['kiko', 'riku'] })) === '["kiko","riku"]' &&
    JSON.stringify(companionsOf({ shin: 'kiko' })) === '["kiko"]' &&
    JSON.stringify(companionsOf({ shin: null })) === '[]' &&
    JSON.stringify(companionsOf({})) === '[]' &&
    both === 'refused';
  return [ok, `both: ${both}; shin string: ${JSON.stringify(companionsOf({ shin: 'kiko' }))}`];
});

// ── the binary, as a gardener runs it ──────────────────────────────────────────────────────────────────────────────

// Names that cannot occur by chance in the envelope's bytes: a hyphen is in neither base64 nor hex, and these words
// are not in the format's own vocabulary. The guardian's slug is planted too, as every garden has it.
const NAME = 'quilla-wood';
const GARDENER = 'tova-ana';
const SHIN1 = 'kiko-ren';
const NAMES = [NAME, GARDENER, SHIN1, 'bonsai-shin'];
// The day, planted: the clock is never the machine's (§13). Every run below is told this day, and the world's seeding too.
const TODAY = '2026-10-30';
const DAYS = { until: '2027-10-30', recommended: '2027-10-30' };
// The spec's own sentence (§10, *What none leaves*, A48) is READ from the spec of the core under test and never typed here. A
// copy typed in this test stayed green while the spec changed (2 Nov, the lost-secret sentence), so the test could not see the
// tool and the spec part; read from the spec, it is red the day they do. The other sentence, LIMIT, the spec holds only in
// paraphrase, so it stays typed.
const SPEC = path.join(SRC, 'rituals', 'specs', 'spec-gardeners-keys.md');
/** The italic sentence of §10's `What none leaves` line, or the reason there is none. */
function costOf(text) {
  const line = text.split('\n').find((l) => l.startsWith('- **What none leaves'));
  if (!line) return { err: "§10 has no 'What none leaves' line" };
  const m = line.match(/\*(This list never ends by itself\.[^*]*)\*/);
  return m ? { text: m[1] } : { err: "the 'What none leaves' line holds no italic sentence that begins 'This list never ends by itself.'" };
}
let SPEC_TEXT = '';
let specCost;
try {
  SPEC_TEXT = fs.readFileSync(SPEC, 'utf8');
  specCost = costOf(SPEC_TEXT);
} catch (e) {
  specCost = { err: `the spec is not readable: ${e.message.split('\n')[0]}` };
}
// no sentence found: a string no output holds, so every row that holds the tool to it is red, and the row below says why
const COST = specCost.text ?? '\u0000no sentence in the spec';
const LIMIT = 'An end date does not stop a thief, who can renew it; it stops a list nobody is tending.';

t('A48-the-masters-words-are-the-specs-sentence-read-from-the-spec-byte-for-byte', () => {
  if (specCost.err) return [false, specCost.err];
  if (!A) return [false, libErr];
  return [A.NO_END_DATE_COST === COST, `spec: ${COST} | master: ${A.NO_END_DATE_COST}`];
});

t('A48-the-comparison-follows-the-spec-a-spec-that-parts-from-the-master-is-red', () => {
  if (specCost.err) return [false, specCost.err];
  if (!A) return [false, libErr];
  const parted = costOf(SPEC_TEXT.replace(COST, COST.replace('lose', 'misplace')));
  return [
    parted.text?.includes('misplace') === true && parted.text !== A.NO_END_DATE_COST,
    `a spec that says misplace reads as: ${parted.text ?? parted.err}`,
  ];
});
let W = null;
let worldErr = null;
const pots = {};
async function world() {
  if (W || worldErr) return;
  try {
    W = await makeWorld({ srcCore: SRC, label: 'attestation' });
    pots.one = W.newPot('one');
    await W.seedPot(pots.one, { name: NAME, gardener: GARDENER, shin: SHIN1, attest: false, env: { KEYS_TEST_TODAY: TODAY } });
  } catch (e) {
    worldErr = e.message;
  }
}
const ENV = (pot) => path.join(pot, 'garden-attestation.json');
const PREV = (pot) => path.join(pot, 'garden-attestation.previous.json');
const envOf = (pot) => (fs.existsSync(ENV(pot)) ? JSON.parse(fs.readFileSync(ENV(pot), 'utf8')) : null);
const bonsaiFp = (pot) =>
  JSON.parse(fs.readFileSync(path.join(pot, 'agents', 'registry.json'), 'utf8')).agents.find((a) => a.slug === 'bonsai')
    .fingerprint;
const out = (r) => `exit ${r.code}: ${(r.stdout + r.stderr).trim().split('\n').slice(-2).join(' | ')}`.slice(0, 220);
/** A copy of a seeded pot: the same garden, so the same custody item under the world's HOME. */
const copyPot = (from, name) => {
  const to = path.join(W.dir, name);
  fs.cpSync(from, to, { recursive: true });
  return to;
};
/** The hash of an envelope's body, computed here from the spec's own words: the domain, a newline, the canonical body. */
const hashOf = (body) => crypto.createHash('sha256').update(A.signedBytes(body)).digest('hex');
const attest = (pot, flags = ['--no-end-date'], { env = {}, input = pp(PASS) } = {}) =>
  W.run(['attest', '--pot', pot, ...flags, ...W.B], { input, env: { KEYS_TEST_TODAY: TODAY, ...env } });
/** The envelope on the seeded pot, made by attest when no row before this one made it: each row stands alone. */
const ensureAttested = () => {
  if (!fs.existsSync(ENV(pots.one))) attest(pots.one);
};
function consent(pot, lines, { terminal = true, env = {} } = {}) {
  const e = { KEYS_TEST_TODAY: TODAY, ...env };
  if (terminal) {
    const f = path.join(W.dir, `terminal-${crypto.randomUUID()}.txt`);
    fs.writeFileSync(f, lines.map((l) => `${l}\n`).join(''));
    e.KEYS_TEST_TERMINAL = f;
  }
  return W.run(['attest', 'consent', '--pot', pot, ...W.B], { input: pp(PASS), env: e });
}
const pairOf = (pot) => [...envOf(pot).body.guardian.id].slice(0, 2).join('');
const status = (pot, day = TODAY, env = {}) => W.run(['status', '--pot', pot], { env: { KEYS_TEST_TODAY: day, ...env } });
const bin = (name, fn) =>
  t(
    name,
    async () => {
      await world();
      if (worldErr) return [false, `the world could not be planted: ${worldErr}`];
      return fn();
    },
    'binary',
  );

bin('A6-A7-attest-writes-sequence-1-signs-the-root-the-guardian-and-every-shin-never-the-gardener-and-sends-nothing', () => {
  const r = attest(pots.one);
  const env = envOf(pots.one);
  const ps =
    env && A
      ? A.envelopeProblems(env, { parent: bonsaiFp(pots.one), need: ['root', 'guardian', 'shin'] })
      : [{ reason: 'none' }];
  const text = fs.existsSync(ENV(pots.one)) ? fs.readFileSync(ENV(pots.one), 'utf8') : '';
  return [
    r.code === 0 &&
      !!env &&
      ps.length === 0 &&
      JSON.stringify(env.signatures.map((s) => s.by)) === '["root","guardian","shin"]' &&
      env.body.sequence === 1 &&
      !('previous' in env.body) &&
      env.body.release === 'unreleased' &&
      env.body.created === TODAY &&
      !/"expires"|null/.test(text) &&
      Array.isArray(env.body.shin) &&
      env.body.shin.length === 1 &&
      /awaiting the gardener/.test(r.stdout) &&
      W.doorRequests().length === 0,
    `${out(r)}; envelope ${env ? env.signatures.map((s) => s.by).join('+') : 'absent'} sequence ${env?.body.sequence} release ${env?.body.release}; read ${say(ps)}; door ${W.doorRequests().length}`,
  ];
});

bin('A6-attest-over-an-unchanged-body-is-already-and-writes-nothing-and-asks-custody-nothing', () => {
  ensureAttested();
  const before = fs.readFileSync(ENV(pots.one));
  const again = attest(pots.one, ['--no-end-date'], { input: '' }); // no passphrase line at all: a touch would fail it
  const later = attest(pots.one, ['--no-end-date'], { input: '', env: { KEYS_TEST_TODAY: '2026-11-15' } });
  return [
    again.code === 0 &&
      /already/.test(again.stdout) &&
      later.code === 0 &&
      /already/.test(later.stdout) &&
      fs.readFileSync(ENV(pots.one)).equals(before) &&
      !fs.existsSync(PREV(pots.one)),
    `again ${out(again)}; a later day ${out(later)}`,
  ];
});

bin('no-planted-name-is-anywhere-in-the-envelopes-bytes', () => {
  ensureAttested();
  const bytes = fs.existsSync(ENV(pots.one)) ? fs.readFileSync(ENV(pots.one)) : Buffer.alloc(0);
  const found = NAMES.filter((n) => bytes.includes(Buffer.from(n)));
  return [bytes.length > 0 && found.length === 0, `${bytes.length} bytes; found ${JSON.stringify(found)}`];
});

bin('A39-the-end-date-is-a-choice-neither-both-or-a-past-day-is-refused', () => {
  const p = copyPot(pots.one, 'choice');
  fs.rmSync(ENV(p), { force: true });
  const cases = {
    neither: attest(p, []),
    both: attest(p, ['--until', DAYS.until, '--no-end-date']),
    today: attest(p, ['--until', TODAY]),
    yesterday: attest(p, ['--until', '2026-10-29']),
    'a 30th of February': attest(p, ['--until', '2027-02-30']),
    'not a day': attest(p, ['--until', 'next year']),
  };
  const refused = Object.entries(cases).filter(([, r]) => !(r.code === 2 && !fs.existsSync(ENV(p))));
  const names = [cases.neither, cases.both].every(
    (r) => /--until/.test(r.stderr) && /--no-end-date/.test(r.stderr) && r.stderr.includes(DAYS.recommended),
  );
  // a day not after today is refused by the choice itself, which names the day to take; the reader's own row says none of that
  const pastNamesTheDay = [cases.today, cases.yesterday].every((r) => /not after today/.test(r.stderr) && r.stderr.includes(DAYS.recommended));
  // the choice made: no end date writes no `expires` key at all, and says the cost aloud; a day says the limit and not the cost
  const none = attest(p);
  const textNone = fs.readFileSync(ENV(p), 'utf8');
  const q = copyPot(pots.one, 'choice-day');
  fs.rmSync(ENV(q), { force: true });
  const day = attest(q, ['--until', DAYS.until]);
  const envDay = envOf(q);
  return [
    refused.length === 0 &&
      names &&
      pastNamesTheDay &&
      none.code === 0 &&
      !/expires|null/.test(textNone) &&
      none.stdout.includes(COST) &&
      none.stdout.includes(LIMIT) &&
      day.code === 0 &&
      envDay?.body.expires === DAYS.until &&
      !day.stdout.includes(COST) &&
      day.stdout.includes(LIMIT),
    `not refused: ${refused.map(([k]) => k)}; names both and the day: ${names}; none ${out(none)}; day ${out(day)}`,
  ];
});

bin('A40-a-renewal-is-the-next-envelope-and-the-same-choice-again-is-already', () => {
  const p = copyPot(pots.one, 'renewal');
  fs.rmSync(ENV(p), { force: true });
  attest(p, ['--until', '2026-12-29']);
  const e1 = envOf(p);
  const h1 = hashOf(e1.body);
  const same = attest(p, ['--until', '2026-12-29'], { input: '' });
  const renew = attest(p, ['--until', DAYS.until], { env: { KEYS_TEST_TODAY: '2026-12-10' } });
  const e2 = envOf(p);
  const h2 = e2 ? hashOf(e2.body) : '';
  const prev = fs.existsSync(PREV(p)) ? JSON.parse(fs.readFileSync(PREV(p), 'utf8')) : null;
  const none = attest(p, ['--no-end-date'], { env: { KEYS_TEST_TODAY: '2026-12-11' } });
  const e3 = envOf(p);
  const back = attest(p, ['--until', DAYS.until], { env: { KEYS_TEST_TODAY: '2026-12-12' } });
  const e4 = envOf(p);
  const ps = A.envelopeProblems(e4, { parent: bonsaiFp(p), need: ['root', 'guardian', 'shin'] });
  return [
    /already/.test(same.stdout) &&
      renew.code === 0 &&
      e2.body.sequence === 2 &&
      e2.body.previous === h1 &&
      e2.body.created === '2026-12-10' &&
      e2.body.expires === DAYS.until &&
      /renewed: now ends 2027-10-30/.test(renew.stdout) &&
      prev && hashOf(prev.body) === h1 &&
      e3.body.sequence === 3 &&
      e3.body.previous === h2 &&
      !('expires' in e3.body) &&
      e4.body.sequence === 4 &&
      e4.body.previous === hashOf(e3.body) &&
      e4.body.expires === DAYS.until &&
      ps.length === 0,
    `same ${out(same)}; renew ${out(renew)}; sequences ${[e1, e2, e3, e4].map((e) => e?.body.sequence)}; read ${say(ps)}`,
  ];
});

bin('A40-consent-shows-the-old-end-date-and-the-new-and-which-way-it-moved', () => {
  const p = copyPot(pots.one, 'consent-moved');
  fs.rmSync(ENV(p), { force: true });
  attest(p, ['--no-end-date']);
  attest(p, ['--until', DAYS.until], { env: { KEYS_TEST_TODAY: '2026-11-02' } });
  const r = consent(p, [pairOf(p)], { env: { KEYS_TEST_TODAY: '2026-11-02' } });
  const first = copyPot(pots.one, 'consent-first');
  fs.rmSync(ENV(first), { force: true });
  attest(first, ['--no-end-date']);
  const r1 = consent(first, [pairOf(first)]);
  return [
    r.code === 0 &&
      /renewal\s+was no end date; now ends 2027-10-30: from no end date to a day/.test(r.stdout) &&
      /end date\s+the list stands until 2027-10-30/.test(r.stdout) &&
      r.stdout.includes(LIMIT) &&
      r1.code === 0 &&
      r1.stdout.includes(COST) &&
      r1.stdout.includes(LIMIT) &&
      /end date\s+none: this list never ends by itself/.test(r1.stdout),
    `renewal ${out(r)}; first ${out(r1)}`,
  ];
});

bin('A42-status-says-the-end-date-from-files-alone-ends-due-lapsed-or-none', () => {
  const p = copyPot(pots.one, 'status-days');
  fs.rmSync(ENV(p), { force: true });
  attest(p, ['--until', '2026-12-29']);
  const at = (day) => status(p, day).stdout.split('\n').find((l) => /attest/.test(l)) || '';
  const rows = {
    31: [at('2026-11-28'), /ends 2026-12-29(?! ·)/, /renewal due/],
    30: [at('2026-11-29'), /ends 2026-12-29 · renewal due/],
    1: [at('2026-12-28'), /ends 2026-12-29 · renewal due/],
    0: [at('2026-12-29'), /ends 2026-12-29 · renewal due/],
    'the day after': [at('2026-12-30'), /lapsed 2026-12-29/],
  };
  const bad = Object.entries(rows).filter(([k, [line, re, not]]) => !re.test(line) || (k === '31' && not.test(line)) || (k === 'the day after' && /ends 2026/.test(line)));
  const q = copyPot(pots.one, 'status-none');
  fs.rmSync(ENV(q), { force: true });
  attest(q, ['--no-end-date']);
  const none = status(q).stdout.split('\n').find((l) => /attest/.test(l)) || '';
  const src = fs.readFileSync(path.join(SRC, 'skills', 'bonsai-garden-keys', 'lib', 'attestation.mjs'), 'utf8');
  const elsewhere = ['bin/keys.mjs', 'lib/call-home.mjs', 'lib/garden.mjs'].filter((f) =>
    /RENEWAL_DAYS/.test(fs.readFileSync(path.join(SRC, 'skills', 'bonsai-garden-keys', f), 'utf8')),
  );
  return [
    bad.length === 0 &&
      /no end date/.test(none) &&
      W.doorRequests().length === 0 &&
      (src.match(/RENEWAL_DAYS/g) || []).length >= 2 &&
      elsewhere.length === 0,
    `wrong: ${bad.map(([k, [l]]) => `${k}: ${l.trim()}`).join(' | ')}; none: ${none.trim()}; door ${W.doorRequests().length}; RENEWAL_DAYS read elsewhere: ${elsewhere}`,
  ];
});

bin('consent-refuses-without-a-terminal', () => {
  ensureAttested();
  const before = fs.readFileSync(ENV(pots.one));
  const r = consent(pots.one, [], { terminal: false });
  return [
    r.code === 2 && /terminal/.test(r.stderr) && fs.readFileSync(ENV(pots.one)).equals(before) && W.doorRequests().length === 0,
    out(r),
  ];
});

bin('consent-refuses-a-pair-that-is-not-the-guardians', () => {
  ensureAttested();
  const before = fs.readFileSync(ENV(pots.one));
  const r = consent(pots.one, ['木水']);
  return [
    r.code === 2 && /pair/.test(r.stderr) && fs.readFileSync(ENV(pots.one)).equals(before) && W.doorRequests().length === 0,
    out(r),
  ];
});

bin('A7-consent-signs-on-the-guardians-pair-in-the-files-order-and-sends-nothing', () => {
  ensureAttested();
  const r = consent(pots.one, [pairOf(pots.one)]);
  const env = envOf(pots.one);
  const ps = env && A ? A.envelopeProblems(env, { parent: bonsaiFp(pots.one) }) : [{ reason: 'none' }];
  const again = consent(pots.one, []); // signed already: nothing to ask, nothing to sign, still nothing sent
  return [
    r.code === 0 &&
      ps.length === 0 &&
      JSON.stringify(env.signatures.map((s) => s.by)) === '["root","guardian","gardener","shin"]' &&
      /plain words/.test(r.stdout) &&
      /sends nothing/.test(r.stdout) &&
      W.doorRequests().length === 0 &&
      again.code === 0,
    `${out(r)}; read ${say(ps)}; door ${W.doorRequests().length}`,
  ];
});

bin('a-garden-with-no-shin-writes-an-empty-array-and-is-read-clean', async () => {
  const pot = W.newPot('lone');
  let err = null;
  try {
    await W.seedPot(pot, { name: 'eremo-wood', gardener: GARDENER, shin: null, attest: true, env: { KEYS_TEST_TODAY: TODAY } });
  } catch (e) {
    err = e.message;
  }
  const env = envOf(pot);
  const g = JSON.parse(fs.readFileSync(path.join(pot, 'garden.json'), 'utf8'));
  const ps =
    env && A ? A.envelopeProblems(env, { parent: bonsaiFp(pot), need: ['root', 'guardian', 'shin'] }) : [{ reason: 'none' }];
  const touch = (() => {
    fs.rmSync(ENV(pot), { force: true });
    return attest(pot, ['--no-end-date']);
  })();
  return [
    !err &&
      env &&
      JSON.stringify(env.body.shin) === '[]' &&
      JSON.stringify(env.signatures.map((s) => s.by)) === '["root","guardian"]' &&
      ps.length === 0 &&
      JSON.stringify(g.shins) === '[]' &&
      !('shin' in g) &&
      touch.code === 0,
    err ||
      `shin ${JSON.stringify(env?.body.shin)}; garden.json ${JSON.stringify({ shin: g.shin, shins: g.shins })}; read ${say(ps)}; one touch ${out(touch)}`,
  ];
});

bin('three-shin-in-another-garden-json-order-make-the-same-envelope', async () => {
  const pot = W.newPot('three');
  let err = null;
  try {
    await W.seedPot(pot, {
      name: 'tri-wood',
      gardener: GARDENER,
      shin: ['kiko-ren', 'riku-sen', 'mio-ten'],
      attest: true,
      env: { KEYS_TEST_TODAY: TODAY },
    });
  } catch (e) {
    err = e.message;
  }
  if (err) return [false, err];
  const first = fs.readFileSync(ENV(pot));
  const gf = path.join(pot, 'garden.json');
  const g = JSON.parse(fs.readFileSync(gf, 'utf8'));
  fs.writeFileSync(gf, `${JSON.stringify({ ...g, shins: [...g.shins].reverse() }, null, 2)}\n`);
  fs.rmSync(ENV(pot));
  const r = attest(pot);
  const env = envOf(pot);
  const ps = A.envelopeProblems(env, { parent: bonsaiFp(pot), need: ['root', 'guardian', 'shin'] });
  return [
    r.code === 0 &&
      fs.readFileSync(ENV(pot)).equals(first) &&
      env.body.shin.length === 3 &&
      env.signatures.filter((s) => s.by === 'shin').length === 3 &&
      ps.length === 0,
    `${out(r)}; same bytes ${fs.existsSync(ENV(pot)) && fs.readFileSync(ENV(pot)).equals(first)}; garden.json ${JSON.stringify(g.shins)}; read ${say(ps)}`,
  ];
});

bin('attest-asks-custody-once-whatever-the-shin-count-and-consent-once', async () => {
  // The gate's touch count per shin key (Mori-shin's first question of P1). A touch is one read of the master from custody;
  // the world's entry counts them (deps.custodyTap), and the file fallback's cached passphrase would hide a second read from
  // a count of passphrases. For 0, 1, 3 and 12 shin: `attest` reads custody once and signs the root, the guardian and every
  // shin from it in memory; `consent` reads it once more; neither asks again for each key.
  const many = Array.from({ length: 12 }, (_, i) => `shin-${String.fromCharCode(97 + i)}`);
  const kinds = { 0: null, 1: SHIN1, 3: ['kiko-ren', 'riku-sen', 'mio-ten'], 12: many };
  const reads = (log) => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).length : 0);
  const got = {};
  for (const [n, shin] of Object.entries(kinds)) {
    const pot = n === '1' ? copyPot(pots.one, 'touch-1') : W.newPot(`touch-${n}`);
    if (n !== '1') await W.seedPot(pot, { name: `touch-wood-${n}`, gardener: GARDENER, shin, attest: false, env: { KEYS_TEST_TODAY: TODAY } });
    fs.rmSync(ENV(pot), { force: true });
    const logA = path.join(W.dir, `gets-attest-${n}.log`);
    const logC = path.join(W.dir, `gets-consent-${n}.log`);
    const a = attest(pot, ['--no-end-date'], { env: { KEYS_TEST_GET_LOG: logA } });
    const env = envOf(pot);
    const c = consent(pot, [pairOf(pot)], { env: { KEYS_TEST_GET_LOG: logC } });
    got[n] = { attest: reads(logA), consent: reads(logC), exits: [a.code, c.code], signs: env ? env.signatures.length : 0, total: envOf(pot)?.signatures.length };
  }
  const ok = Object.entries(got).every(
    ([n, x]) => x.attest === 1 && x.consent === 1 && x.exits.every((c) => c === 0) && x.signs === 2 + Number(n) && x.total === 3 + Number(n),
  );
  return [ok, `custody reads by shin count (attest / consent / exits / signatures after attest / after consent): ${JSON.stringify(got)}`];
});

bin('a-garden-json-with-both-shin-and-shins-is-refused', () => {
  ensureAttested();
  const p = copyPot(pots.one, 'both-fields');
  const gf = path.join(p, 'garden.json');
  const g = JSON.parse(fs.readFileSync(gf, 'utf8'));
  fs.writeFileSync(gf, `${JSON.stringify({ ...g, shin: SHIN1, shins: [SHIN1] }, null, 2)}\n`);
  fs.rmSync(ENV(p), { force: true });
  const r = attest(p);
  const st = W.run(['status', '--pot', p]);
  return [
    r.code === 2 && /both/.test(r.stderr) && !fs.existsSync(ENV(p)) && st.code === 2,
    `attest ${out(r)}; status ${out(st)}`,
  ];
});

bin('attest-refuses-what-the-reader-refuses', () => {
  ensureAttested();
  const plant = (name, edit) => {
    const p = copyPot(pots.one, name);
    const lf = path.join(p, 'locked-salts.json');
    const locks = JSON.parse(fs.readFileSync(lf, 'utf8'));
    edit(locks);
    fs.writeFileSync(lf, `${JSON.stringify(locks, null, 2)}\n`);
    fs.rmSync(ENV(p), { force: true });
    const r = attest(p);
    return [r, fs.existsSync(ENV(p))];
  };
  const [reuse, w1] = plant(
    'id-reuse',
    (l) => (l.agents[SHIN1].identity_kanji_full = l.agents[GARDENER].identity_kanji_full),
  );
  const [fpa, w2] = plant(
    'fp-attests',
    (l) =>
      (l.agents[GARDENER].identity_kanji_full = `石石${[...l.agents[GARDENER].identity_kanji_full].slice(2).join('')}`),
  );
  return [
    reuse.code === 2 && /id-reuse/.test(reuse.stderr) && !w1 && fpa.code === 2 && /fp-attests/.test(fpa.stderr) && !w2,
    `id-reuse ${out(reuse)} · fp-attests ${out(fpa)}`,
  ];
});

bin('an-envelope-on-file-that-does-not-read-is-not-followed-and-one-from-before-0-9-4-is-made-afresh', () => {
  ensureAttested();
  // tampered: a body changed after signing is no list to follow by its hash
  const p = copyPot(pots.one, 'tampered');
  const env = envOf(p);
  env.body['lab-preview'] = !env.body['lab-preview'];
  fs.writeFileSync(ENV(p), `${JSON.stringify(env, null, 2)}\n`);
  const bytes = fs.readFileSync(ENV(p));
  const r = attest(p, ['--until', DAYS.until]);
  // the form before 0.9.4: no sequence, no release, three signatures; nothing could ever have sent it
  const q = copyPot(pots.one, 'legacy');
  const old = envOf(q);
  delete old.body.sequence;
  delete old.body.release;
  fs.writeFileSync(ENV(q), `${JSON.stringify(old, null, 2)}\n`);
  const s = status(q);
  const r2 = attest(q);
  const made = envOf(q);
  return [
    r.code === 2 && /signature/.test(r.stderr) && fs.readFileSync(ENV(p)).equals(bytes) && !fs.existsSync(PREV(p)) &&
      /before 0\.9\.4/.test(s.stdout) && r2.code === 0 && made.body.sequence === 1 && !('previous' in made.body),
    `tampered ${out(r)}; legacy status ${out(s)}; made afresh ${out(r2)} sequence ${made?.body.sequence}`,
  ];
});

bin('A6-release-is-the-running-cores-sealed-version', async () => {
  const p = copyPot(pots.one, 'release-pot');
  fs.rmSync(ENV(p), { force: true });
  await W.resealManifest(); // the world's core is now a release: version 0.9.2-rc, sealed by a writer the fake site holds
  const r = attest(p);
  const env = envOf(p);
  return [r.code === 0 && env?.body.release === '0.9.2-rc', `${out(r)}; release ${env?.body.release}`];
});

// ── run ────────────────────────────────────────────────────────────────────────────────────────────────────────────

let failed = 0,
  ran = 0;
for (const r of rows) {
  if (only && !only.includes(r.name)) continue;
  ran++;
  let ok = false,
    why = '';
  try {
    [ok, why] = await r.fn();
  } catch (e) {
    why = `threw: ${e.message.split('\n')[0]}`;
  }
  console.log(`${ok === true ? 'PASS' : 'FAIL'}  ${r.name}  — ${why}`);
  if (ok !== true) failed++;
}
console.log(
  `\n${ran - failed}/${ran} passed${failed ? ` — ${failed} FAILED` : ''}${W ? `   (scratch: ${W.dir})` : ''}`,
);
process.exit(failed ? 1 : 0);
