#!/usr/bin/env node
// ---
// id: 01M69MJQSWN7P2PGFS1P8XNVNJ
// title: What a relayed key says of its holder, watched to fail: core's one closed set, the one function that reads the slot, and the reader that draws a stray as the miss
// type: script
// tended-by: mori-shin
// created: 2026-10-31
// updated: 2026-10-31
// ---
//
// test-relayed-holder.mjs — spec-gardeners-keys.md 0.9.7 §10 (*What a relayed key says of its holder*) and §13: A61's core half
// (his Q13, 2026-10-31: *"Q13) yes, that stands"*), with A26 and A49's reader clause as they now stand (`garden` out of a relayed
// answer, `holder` in) and A60's (a relayed answer carries no `kind`). Two halves:
//
//   the slot       core's master (keys/lib/attestation.mjs) holds `HOLDERS`, the closed set a relayed key can be listed as, and
//                  `keyHolders(body)`, the one function that reads which slot of an accepted body a key is in; the emission in the
//                  sign skill carries both, so the door's store writes `holder` into each `key:` row by calling it and types the
//                  slot rule nowhere. H1 to H6.
//   the reader     published-keys.mjs's `lookupFingerprint` takes `holder` as that closed set and draws a relayed answer whose
//                  `holder` is absent, not a string or outside the three as the miss, with any other key of `relayed`, a `kind`, a
//                  top-level `holder`, a `garden` at the top of an answer (A49: the planting day, in a ULID that is not a day by shape), or a
//                  lapsed answer that carries any of the body: never guessed, never dropped. H7 to H13.
//
//   H1  HOLDERS is gardener, shin, garden: frozen, in that order, the emission's the same
//   H2  keyHolders over every accepted fixture: the gardener's key says gardener, each shin's shin, the guardian's shin, the root's garden, and no
//       other key is named (the emission answers the same)
//   H3  the guardian is a shin to a stranger: never `guardian`, never `root`, never a fourth word
//   H4  the slot is the garden's claim: a key listed as the gardener's says gardener, whoever holds it
//   H5  an ambiguous body is refused and never guessed: a missing slot, a fingerprint that is not 32 lowercase hex, a shin that is not an
//       array, and one fingerprint in two slots each throw; a good body does not
//   H6  pure: the body is not changed, the answer is frozen and the same twice
//   H7  the reader believes each of the three, signed and for the root asked, and hands the holder on as it was
//   H8  a holder that is absent, not a string, or none of the three is the miss
//   H9  any key of `relayed` beyond the five is the miss: `garden` (the planting day), a second word about the holder
//   H10 a relayed answer with a `kind`, or a top-level `holder`, or the holder only in `role`, is the miss
//   H11 a lapsed answer that carries `relayed` or `holder` is the miss, and a plain lapsed answer is still its own
//   H12 the reader's closed set is core's: published-keys.mjs imports HOLDERS and types no holder word itself
//   H13 a `garden` at the top of an answer, relayed or lapsed and whatever its value, is the miss (A49, found by Eisai's differential, 2026-10-31)
//
//   node skills/bonsai-garden-keys/test-relayed-holder.mjs
//   node skills/bonsai-garden-keys/test-relayed-holder.mjs --only H2,H8
//   HOLDER_TEST_SKILLS=<a skills dir> node …   the same rows against another core's skills (red first: main's; the mutants')

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILLS = process.env.HOLDER_TEST_SKILLS ? path.resolve(process.env.HOLDER_TEST_SKILLS) : path.dirname(HERE);
const argv = process.argv.slice(2);
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;

const load = async (rel) => {
  try {
    return await import(pathToFileURL(path.join(SKILLS, rel)).href);
  } catch (e) {
    return { __error: String(e.message).split('\n')[0] };
  }
};
const M = await load('bonsai-garden-keys/lib/attestation.mjs');
const E = await load('bonsai-garden-sign/lib/attestation-reader.mjs');
const PK = await load('bonsai-garden-sign/lib/published-keys.mjs');
const FIX = await load('bonsai-garden-keys/fixtures-attestation.mjs');
const FAKE = await load('bonsai-garden-mark/test-fake-origin.mjs');
const PK_SOURCE = path.join(SKILLS, 'bonsai-garden-sign', 'lib', 'published-keys.mjs');

const rows = [];
const t = (id, name, fn) => rows.push({ id, name, fn });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const clone = (o) => JSON.parse(JSON.stringify(o));
const WANT = ['gardener', 'shin', 'garden'];

// ── the slot ───────────────────────────────────────────────────────────────────────────────────────────────────────

// a statement of the rule by the spec's words, written once more here and not imported: the gardener's slot says gardener, each shin
// entry says shin, the guardian says shin, the root key says garden
const expectedOf = (body) => {
  const o = {};
  o[body.garden['root-fingerprint']] = 'garden';
  o[body.guardian.fingerprint] = 'shin';
  o[body.gardener.fingerprint] = 'gardener';
  for (const s of body.shin) o[s.fingerprint] = 'shin';
  return o;
};
const accepted = () => (FIX.fixtures ? FIX.fixtures().filter((f) => f.name.startsWith('ok-')) : []);
const needs = (what, ok) => (ok ? null : [false, `${what} is not in this core`]);

t('H1', 'HOLDERS-is-gardener-shin-garden-frozen-and-the-emission-carries-the-same', () => {
  const miss = needs('HOLDERS (master and emission)', Array.isArray(M.HOLDERS) && Array.isArray(E.HOLDERS));
  if (miss) return miss;
  return [
    same(M.HOLDERS, WANT) && same(E.HOLDERS, WANT) && Object.isFrozen(M.HOLDERS) && Object.isFrozen(E.HOLDERS),
    `master ${JSON.stringify(M.HOLDERS)} frozen ${Object.isFrozen(M.HOLDERS)}; emission ${JSON.stringify(E.HOLDERS)} frozen ${Object.isFrozen(E.HOLDERS)}`,
  ];
});

t('H2', 'keyHolders-over-every-accepted-fixture-names-each-key-once-by-its-slot', () => {
  const miss = needs('keyHolders (master and emission)', typeof M.keyHolders === 'function' && typeof E.keyHolders === 'function');
  if (miss) return miss;
  const list = accepted();
  if (list.length < 4) return [false, `only ${list.length} accepted fixtures: the row would prove nothing`];
  const wrong = [];
  for (const f of list) {
    const body = f.envelope.body;
    const want = expectedOf(body);
    const got = M.keyHolders(body);
    const gotE = E.keyHolders(body);
    const counts = Object.values(got).reduce((c, v) => ((c[v] = (c[v] || 0) + 1), c), {});
    const n = body.shin.length;
    if (!same(Object.entries(got).sort(), Object.entries(want).sort())) wrong.push(`${f.name}: ${JSON.stringify(got)}`);
    else if (!same(got, gotE)) wrong.push(`${f.name}: the emission differs`);
    else if (Object.keys(got).length !== 3 + n || counts.gardener !== 1 || counts.garden !== 1 || counts.shin !== 1 + n)
      wrong.push(`${f.name}: counts ${JSON.stringify(counts)} for ${n} shin`);
  }
  return [wrong.length === 0, `${list.length} accepted fixtures (${list.map((f) => f.name).join(', ')}); ${wrong.join(' | ') || 'every key named once, by its slot'}`];
});

t('H3', 'the-guardian-is-a-shin-to-a-stranger-and-no-fourth-word-exists', () => {
  const miss = needs('keyHolders (master and emission)', typeof M.keyHolders === 'function' && typeof E.keyHolders === 'function');
  if (miss) return miss;
  const bad = [];
  for (const [which, lib] of [['master', M], ['emission', E]])
    for (const f of accepted()) {
      const body = f.envelope.body;
      const got = lib.keyHolders(body);
      if (got[body.guardian.fingerprint] !== 'shin') bad.push(`${which} ${f.name}: the guardian says ${got[body.guardian.fingerprint]}`);
      if (got[body.garden['root-fingerprint']] !== 'garden') bad.push(`${which} ${f.name}: the root says ${got[body.garden['root-fingerprint']]}`);
      for (const [fp, v] of Object.entries(got)) if (!WANT.includes(v)) bad.push(`${which} ${f.name}: ${fp} says ${v}`);
      // by differential: a shin's and the guardian's answers are the same word
      if (body.shin.length && got[body.shin[0].fingerprint] !== got[body.guardian.fingerprint]) bad.push(`${which} ${f.name}: a shin and the guardian differ`);
    }
  return [bad.length === 0, bad.join(' | ') || 'master and emission: the guardian says shin, the root says garden, nothing says anything else'];
});

t('H4', 'the-slot-is-the-gardens-claim-a-key-listed-as-the-gardeners-says-gardener-whoever-holds-it', () => {
  const miss = needs('keyHolders', typeof M.keyHolders === 'function');
  if (miss) return miss;
  const one = accepted().find((f) => f.name === 'ok-one-shin');
  if (!one) return [false, 'no ok-one-shin fixture'];
  const body = clone(one.envelope.body);
  const was = { gardener: body.gardener, shin: body.shin[0] };
  body.gardener = was.shin;
  body.shin = [was.gardener];
  const got = M.keyHolders(body);
  return [
    got[was.shin.fingerprint] === 'gardener' && got[was.gardener.fingerprint] === 'shin',
    `the key listed as the gardener's says ${got[was.shin.fingerprint]}, the one listed as a shin says ${got[was.gardener.fingerprint]}`,
  ];
});

t('H5', 'an-ambiguous-body-is-refused-never-guessed-and-a-good-one-is-not', () => {
  const miss = needs('keyHolders', typeof M.keyHolders === 'function');
  if (miss) return miss;
  const base = accepted().find((f) => f.name === 'ok-one-shin').envelope.body;
  const plant = (edit) => {
    const b = clone(base);
    edit(b);
    return b;
  };
  const refused = {
    undefined: undefined,
    null: null,
    'an array': [],
    'a string': 'x',
    'no gardener': plant((b) => delete b.gardener),
    'no guardian': plant((b) => delete b.guardian),
    'no garden': plant((b) => delete b.garden),
    'a gardener with no fingerprint': plant((b) => delete b.gardener.fingerprint),
    'an upper-case fingerprint': plant((b) => (b.gardener.fingerprint = b.gardener.fingerprint.toUpperCase())),
    'a short fingerprint': plant((b) => (b.shin[0].fingerprint = b.shin[0].fingerprint.slice(1))),
    'a root fingerprint that is a number': plant((b) => (b.garden['root-fingerprint'] = 7)),
    'shin as an object': plant((b) => (b.shin = { 0: b.shin[0] })),
    'shin as null': plant((b) => (b.shin = null)),
    'a shin entry that is a string': plant((b) => (b.shin = ['x'])),
    'a shin with the guardian\'s key': plant((b) => (b.shin[0].fingerprint = b.guardian.fingerprint)),
    'the gardener with the root\'s key': plant((b) => (b.gardener.fingerprint = b.garden['root-fingerprint'])),
  };
  const bad = [];
  for (const [what, body] of Object.entries(refused)) {
    try {
      const got = M.keyHolders(body);
      bad.push(`${what}: answered ${JSON.stringify(got)}`);
    } catch (e) {
      if (!(e instanceof TypeError)) bad.push(`${what}: threw ${e?.constructor?.name}, not a TypeError`);
    }
  }
  let good = null;
  try {
    good = M.keyHolders(clone(base));
  } catch (e) {
    bad.push(`a good body threw: ${e.message}`);
  }
  return [bad.length === 0 && good && Object.keys(good).length === 4, `${Object.keys(refused).length} refusals; ${bad.join(' | ') || 'each threw a TypeError, and the good body answered 4 keys'}`];
});

t('H6', 'keyHolders-is-pure-the-body-is-not-changed-and-the-answer-is-frozen-and-the-same-twice', () => {
  const miss = needs('keyHolders (master and emission)', typeof M.keyHolders === 'function' && typeof E.keyHolders === 'function');
  if (miss) return miss;
  const deep = (o) => {
    Object.freeze(o);
    for (const v of Object.values(o)) if (v && typeof v === 'object') deep(v);
    return o;
  };
  const out = [];
  let ok = true;
  for (const [which, lib] of [['master', M], ['emission', E]]) {
    const body = clone(accepted().find((f) => f.name === 'ok-three-shin').envelope.body);
    const before = JSON.stringify(body);
    let a;
    let b;
    try {
      deep(body); // a function that writes into its argument throws here
      a = lib.keyHolders(body);
      b = lib.keyHolders(body);
    } catch (e) {
      return [false, `${which} threw on a frozen body: ${e.message}`];
    }
    const good = JSON.stringify(body) === before && Object.isFrozen(a) && same(a, b) && a !== b;
    ok = ok && good;
    out.push(`${which}: body unchanged ${JSON.stringify(body) === before}; frozen ${Object.isFrozen(a)}; twice equal ${same(a, b)}`);
  }
  return [ok, out.join(' | ')];
});

// ── the reader ─────────────────────────────────────────────────────────────────────────────────────────────────────

const VERIFIER = FAKE.keypair ? FAKE.keypair() : null;
const ROOT_FP = 'a'.repeat(32);
const REL = { root: ROOT_FP, namespace: '木水庭', custody: 'software-fallback', 'lab-preview': true, holder: 'garden' };
const answerOf = (rel, top = {}) => ({ ok: true, slug: '', kanji: '', identity: '木水山川', fingerprint: ROOT_FP, relayed: rel, ...top });
const signed = (obj) => ({ ...obj, response_sig: crypto.sign(null, Buffer.from(PK.canonicalAnswer(obj)), VERIFIER.privateKey).toString('base64') });
const ask = (answer) =>
  PK.lookupFingerprint({
    fingerprint: ROOT_FP,
    fetchImpl: async () => new Response(JSON.stringify(signed(answer)), { status: 200 }),
    pinnedKey: VERIFIER.b64,
  });
const reader = (fn) => async () => {
  if (typeof PK.lookupFingerprint !== 'function' || typeof PK.canonicalAnswer !== 'function' || !VERIFIER)
    return [false, `no lookupFingerprint in this core (${PK.__error || FAKE.__error || 'absent'})`];
  return fn();
};
const verdicts = async (cases, want) => {
  const got = {};
  for (const [k, answer] of Object.entries(cases)) got[k] = (await ask(answer)).status;
  const bad = Object.entries(got).filter(([k]) => got[k] !== (typeof want === 'function' ? want(k) : want));
  return [bad.length === 0, bad.length ? bad.map(([k, v]) => `${k}: ${v}`).join(' | ') : `${Object.keys(cases).length} answers`];
};

t('H7', 'the-reader-believes-each-of-the-three-and-hands-the-holder-on-as-it-was', reader(async () => {
  const bad = [];
  for (const h of WANT) {
    const r = await ask(answerOf({ ...REL, holder: h }));
    if (r.status !== 'relayed' || r.answer?.relayed?.holder !== h) bad.push(`${h}: ${r.status} ${r.answer?.relayed?.holder}`);
  }
  // the issue time and the asker's echo stay the two days an answer may hold, as before
  const stamped = await ask(answerOf(REL, { verified_at: '2026-10-31T10:00:00.000Z', timestamp: '2026-10-31T09:59:00Z' }));
  if (stamped.status !== 'relayed') bad.push(`with the issue time and the echo: ${stamped.status}`);
  const closed = Array.isArray(M.HOLDERS) ? M.HOLDERS : WANT;
  return [bad.length === 0 && same(closed, WANT), bad.join(' | ') || `${WANT.join(', ')} believed and handed on; with the issue time and the echo, still relayed`];
}));

t('H8', 'a-holder-that-is-absent-not-a-string-or-none-of-the-three-is-the-miss', reader(async () => {
  const { holder: _h, ...noHolder } = REL;
  const cases = {
    absent: answerOf(noHolder),
    null: answerOf({ ...REL, holder: null }),
    number: answerOf({ ...REL, holder: 1 }),
    true: answerOf({ ...REL, holder: true }),
    object: answerOf({ ...REL, holder: {} }),
    array: answerOf({ ...REL, holder: [] }),
    'an array of one good word': answerOf({ ...REL, holder: ['gardener'] }),
    empty: answerOf({ ...REL, holder: '' }),
    guardian: answerOf({ ...REL, holder: 'guardian' }),
    root: answerOf({ ...REL, holder: 'root' }),
    'upper case': answerOf({ ...REL, holder: 'Gardener' }),
    'a trailing space': answerOf({ ...REL, holder: 'gardener ' }),
    'a leading space': answerOf({ ...REL, holder: ' shin' }),
    kin: answerOf({ ...REL, holder: 'kin' }),
    aruji: answerOf({ ...REL, holder: 'aruji' }),
    sai: answerOf({ ...REL, holder: 'sai' }),
    owner: answerOf({ ...REL, holder: 'owner' }),
    custodian: answerOf({ ...REL, holder: 'custodian' }),
  };
  return verdicts(cases, 'miss');
}));

t('H9', 'any-key-of-relayed-beyond-the-five-is-the-miss-the-planting-day-and-a-second-word-about-the-holder-too', reader(async () => {
  const cases = {
    'garden, the planting day': answerOf({ ...REL, garden: '01M67M1ETWE9PA505AB46WJP5X' }),
    'the old five with garden and no holder': answerOf({ root: ROOT_FP, garden: 'G', namespace: '木水庭', custody: 'software-fallback', 'lab-preview': true }),
    kin: answerOf({ ...REL, kin: 'shin' }),
    office: answerOf({ ...REL, office: 'gardener' }),
    'a count of kin': answerOf({ ...REL, kin_count: 3 }),
    role: answerOf({ ...REL, role: 'gardener' }),
    kind: answerOf({ ...REL, kind: 'shin' }),
    sequence: answerOf({ ...REL, sequence: 1 }),
  };
  return verdicts(cases, 'miss');
}));

t('H10', 'a-relayed-answer-with-a-kind-or-a-top-level-holder-or-the-holder-only-in-role-is-the-miss', reader(async () => {
  const { holder: _h, ...noHolder } = REL;
  const cases = {
    'kind at the top: shin': answerOf(REL, { kind: 'shin' }),
    'kind at the top: aruji': answerOf(REL, { kind: 'aruji' }),
    'kind at the top: sai': answerOf(REL, { kind: 'sai' }),
    'holder at the top as well': answerOf(REL, { holder: 'garden' }),
    'holder only at the top': answerOf(noHolder, { holder: 'gardener' }),
    'the value only in role': answerOf(noHolder, { role: 'gardener' }),
  };
  return verdicts(cases, 'miss');
}));

t('H11', 'a-lapsed-answer-that-carries-relayed-or-holder-is-the-miss-and-a-plain-lapsed-is-still-its-own', reader(async () => {
  const LAPSED = { ok: false, lapsed: true, fingerprint: ROOT_FP };
  const cases = {
    'lapsed with relayed': { ...LAPSED, relayed: REL },
    'lapsed with relayed, no holder': { ...LAPSED, relayed: { root: ROOT_FP } },
    'lapsed with a holder at the top': { ...LAPSED, holder: 'gardener' },
    lapsed: LAPSED,
    'lapsed with the issue time': { ...LAPSED, verified_at: '2026-10-31T10:00:00.000Z' },
  };
  return verdicts(cases, (k) => (k.startsWith('lapsed with relayed') || k === 'lapsed with a holder at the top' ? 'miss' : 'lapsed'));
}));

t('H12', 'the-readers-closed-set-is-cores-published-keys-imports-HOLDERS-and-types-no-holder-word', () => {
  let src = '';
  try {
    src = fs.readFileSync(PK_SOURCE, 'utf8');
  } catch (e) {
    return [false, `cannot read published-keys.mjs: ${e.message}`];
  }
  // the one line that lists the keys no answer about a list may carry (A49: the end date, the day it was made, the planting day) is a list of KEYS,
  // `garden` among them; it is not a holder word and is read past by name, so a `garden` put back in the five (H9) or in the holder's test still shows
  const code = src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/^const DATE_KEYS = \[[^\]]*\];\s*$/m, '');
  const typed = ['gardener', 'shin', 'garden'].filter((w) => new RegExp(`['"\`]${w}['"\`]`).test(code));
  // the old five named `garden`: it must be gone from the set the reader holds, not hidden in a quoted list under another spelling
  const imports = /import\s*\{[^}]*\bHOLDERS\b[^}]*\}\s*from\s*'\.\/attestation-reader\.mjs'/.test(code);
  const uses = /HOLDERS\.includes\(|HOLDERS\.has\(|new Set\(HOLDERS\)/.test(code);
  return [typed.length === 0 && imports && uses, `holder words typed in the code: ${typed.join(', ') || 'none'}; imports HOLDERS from the emission: ${imports}; judges by it: ${uses}`];
});

t('H13', 'a-garden-at-the-top-of-an-answer-is-the-miss-relayed-or-lapsed-whatever-its-value', reader(async () => {
  // A49: no answer carries the garden's ULID, which is the day it was planted. A ULID is not a day by shape, so no day check catches it: the key is
  // named. At the top of an answer it is as much the leak as inside `relayed` (H9), and the page's reader draws it as the miss (Eisai, 2026-10-31).
  const ULID = '01M67M1ETWE9PA505AB46WJP5X';
  const LAPSED = { ok: false, lapsed: true, fingerprint: ROOT_FP };
  const cases = {
    'relayed, garden the ULID': answerOf(REL, { garden: ULID }),
    'relayed, garden empty': answerOf(REL, { garden: '' }),
    'relayed, garden null': answerOf(REL, { garden: null }),
    'relayed, garden a number': answerOf(REL, { garden: 1 }),
    'relayed, garden true': answerOf(REL, { garden: true }),
    'relayed, garden an object': answerOf(REL, { garden: { id: ULID } }),
    'relayed, garden an empty list': answerOf(REL, { garden: [] }),
    'relayed, garden at the top and inside relayed': answerOf({ ...REL, garden: ULID }, { garden: ULID }),
    'lapsed, garden the ULID': { ...LAPSED, garden: ULID },
    'lapsed, garden null': { ...LAPSED, garden: null },
    'lapsed, garden an empty string': { ...LAPSED, garden: '' },
    // the controls: the same answers without it are still believed, so the row is not red for another reason
    'control: the plain relayed answer': answerOf(REL),
    'control: the plain lapsed answer': LAPSED,
  };
  const want = (k) => (k === 'control: the plain relayed answer' ? 'relayed' : k === 'control: the plain lapsed answer' ? 'lapsed' : 'miss');
  return verdicts(cases, want);
}));

// ── run ────────────────────────────────────────────────────────────────────────────────────────────────────────────

let failed = 0;
let ran = 0;
for (const r of rows) {
  if (only && !only.includes(r.id)) continue;
  ran++;
  let ok = false;
  let detail = '';
  try {
    [ok, detail] = await r.fn();
  } catch (e) {
    detail = `threw: ${String(e?.message || e).split('\n')[0]}`;
  }
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.id}-${r.name}  — ${detail}`);
}
console.log(`\n${ran - failed}/${ran} passed`);
process.exit(failed ? 1 : 0);
