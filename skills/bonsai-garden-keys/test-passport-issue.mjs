#!/usr/bin/env node
// ---
// id: 01M6YAF2M1Q841KF1RTD4R3YQB
// title: The passport's issue, at home, watched to fail: the refusals of P3, the kin's yes (T17), the hands, the hashes, the home side (P4) and what never leaves (P5)
// type: script
// tended-by: baisai
// created: 2026-11-08
// updated: 2026-11-08
// ---
//
// test-passport-issue.mjs — spec-passport.md 0.2.3 §3.1, §3.2a, §3.8, T3, T9, T12, T17 and Mori-shin's P3 to P5 (batch 3 of her build order):
//
//   PI0   the issue exists and says what it exports
//   PI1   every input the fixtures say is good gives a plan with no problem, the hashes, and the signatures it still owes; it is read by the reader
//   PI2   every other input, one fault planted alone, is refused under exactly the reasons the fixture states
//   PI3   `--check` writes and signs nothing: its input is frozen, no signer is called, and the plan is the same twice
//   PI4   `--sign` signs only what `--check` showed: one byte changed between the two (each of the five hashes) signs nothing, and names the hash
//   PI5   a seat's shell is not the gardener's hand (`no-hand`), and the kin's half is signed by no one else (`custody`); nothing is signed if either fails
//   PI6   the whole passport reads clean after the signing, in the order consent, vouch, exit, and the statements are the reader's own `good()` byte for byte
//   PI7   two hands, one statement: the seat signs the kin half, the gardener signs the same bytes later; a changed residence between them is not added to the old exit
//   PI8   no flag, option or tool makes an exit without a consent (T17), and a gardener alone makes an exit that reads `pending`, naming the kin
//   PI9   T3, no clock read, socket, DNS lookup, request or child process, and no environment read, in any of it (a guard watched to fail first)
//   PI10  T12, the issue holds no salt, identity hash, environment, network or clock word, and imports the reader, the host checks (the consent rows, one set), the covenant byte rule, the attestation key check and node:crypto only
//   PI11  P4 (`both`), the home's row gains `residences` and the ledger gets its record; idempotent; `moves` is refused by name until batch 6
//   PI12  P5, `residences` and `carried-to` appear in no relayed answer, no call-home code, no envelope body and no package builder (grepped)
//   PI13  the origin form by construction: no root, no vouch, no `from.root-fingerprint`; a home with a root never gives it
//   PI14  T9, the suitcase guard is a function of the registry and the text alone, and its hash is the file's bytes
//   PI15  the fixtures are the standard: the same bytes every run, no unknown reason wanted
//
//   node skills/bonsai-garden-keys/test-passport-issue.mjs [--only PI2,PI4]
//   PASSPORT_TEST_SKILLS=<a skills dir> node …   the same rows against another copy of the skills (red first; the mutants)

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILLS = process.env.PASSPORT_TEST_SKILLS ? path.resolve(process.env.PASSPORT_TEST_SKILLS) : path.dirname(HERE);
const KEYS = path.join(SKILLS, 'bonsai-garden-keys');
const argv = process.argv.slice(2);
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;
const load = async (rel) => {
  try {
    return [await import(pathToFileURL(path.join(KEYS, rel)).href), null];
  } catch (e) {
    return [null, e.message.split('\n')[0]];
  }
};
const [I, ierr] = await load('lib/passport-issue.mjs');
const [P, perr] = await load('lib/passport.mjs');
const [A] = await load('lib/attestation.mjs');
const FX = await import(pathToFileURL(path.join(KEYS, 'fixtures-passport-issue.mjs')).href);
const RF = await import(pathToFileURL(path.join(KEYS, 'fixtures-passport.mjs')).href);

const rows = [];
const t = (name, fn) => rows.push({ name, fn });
const reasons = (ps) => [...new Set(ps.map((p) => p.reason))].sort();
const say = (ps) => ps.map((p) => `${p.reason}: ${p.detail}`).join(' | ').slice(0, 280) || 'none';
const needI = (fn) => async () => (I && P ? fn() : [false, `no lib/passport-issue.mjs in this copy (${ierr || perr})`]);
const plan = (w) => {
  try {
    return I.issuePlan(FX.frozen(w));
  } catch (e) {
    return { problems: [{ reason: 'threw', detail: e.message }], hashes: {}, pending: [] };
  }
};
const sign = async (w, printed, s, opts) => {
  try {
    return { r: await I.issueSign(FX.frozen(w), printed, s, opts) };
  } catch (e) {
    return { e };
  }
};
const hashesOf = (w) => plan(w).hashes;

t('PI0-the-issue-exists-and-says-what-it-exports', needI(() => {
  const want = ['issuePlan', 'issueSign', 'homeEffects', 'suitcaseProblems', 'suitcaseHash', 'consentHash', 'IssueRefusal', 'R'];
  const missing = want.filter((k) => !(k in I));
  return [missing.length === 0, missing.length ? `missing ${missing.join(', ')}` : `exports ${Object.keys(I).join(', ')}`];
}));

t('PI1-every-good-input-gives-a-plan-with-no-problem', needI(() => {
  const bad = [];
  for (const g of FX.goods()) {
    const p = plan(g.world);
    const hs = p.hashes || {};
    const wantHashes = ['consent', 'exit', ...(g.world.home.root ? ['vouch'] : []), ...(g.world.suitcase ? ['suitcase'] : []), ...(g.world.certificate ? ['home-certificate'] : [])];
    const miss = wantHashes.filter((k) => !/^[0-9a-f]{64}$/.test(hs[k] || ''));
    const extra = Object.keys(hs).filter((k) => !wantHashes.includes(k));
    // the owed signatures of the exit: the kin's and the gardener's; the vouch's root is made with them, so nothing else is owed
    const owed = [...(p.pending || [])].sort().join(',');
    const st = p.statement || {};
    const carried = (st.suitcase ?? null) === (hs.suitcase ?? null) && (st['home-certificate'] ?? null) === (hs['home-certificate'] ?? null) && st.consent === hs.consent && (st.vouch ?? null) === (hs.vouch ?? null);
    if (!carried) bad.push(`${g.name}: the exit does not carry the hashes the check printed`);
    if (p.problems.length || miss.length || extra.length || owed !== 'gardener,kin') bad.push(`${g.name}: ${say(p.problems)} missing ${miss} extra ${extra} owed ${owed}`);
  }
  return [bad.length === 0, bad.length ? bad.slice(0, 3).join(' || ') : `${FX.goods().length} good inputs plan clean`];
}));

t('PI2-every-fault-is-refused-under-the-reasons-the-fixture-states', needI(() => {
  const bad = [];
  for (const f of FX.faults()) {
    const got = reasons(plan(f.world).problems);
    const want = [...f.want].sort();
    if (JSON.stringify(got) !== JSON.stringify(want)) bad.push(`${f.name}: wanted ${want} got ${got}`);
  }
  return [bad.length === 0, bad.length ? `${bad.length} of ${FX.faults().length}: ${bad.slice(0, 3).join(' || ')}` : `${FX.faults().length} faults, each refused by its own name`];
}));

t('PI3-check-writes-and-signs-nothing', needI(async () => {
  const w = FX.world();
  const s = FX.signers();
  const a = I.issuePlan(FX.frozen(w));
  const b = I.issuePlan(FX.frozen(w));
  const touched = Object.values(s).reduce((n, x) => n + x.calls, 0);
  const same = JSON.stringify(a) === JSON.stringify(b);
  // a plan is made from a frozen input: a write into it would throw, so the plan above ran clean on frozen data
  return [same && touched === 0 && a.problems.length === 0 && /^[0-9a-f]{64}$/.test(a.hashes?.exit || ''), `plan twice equal ${same}; signer calls ${touched}`];
}));

t('PI4-sign-signs-only-what-check-showed', needI(async () => {
  const bad = [];
  const w = FX.world({ suitcase: FX.CLEAN_SUITCASE, certificate: FX.certificate() });
  w.consent = FX.consent(w);
  const right = hashesOf(w);
  for (const k of ['consent', 'exit', 'vouch', 'suitcase', 'home-certificate']) {
    const s = FX.signers();
    const printed = { ...right, [k]: crypto.createHash('sha256').update(`not ${k}`).digest('hex') };
    const { r, e } = await sign(w, printed, s);
    const touched = Object.values(s).reduce((n, x) => n + x.calls, 0);
    if (r || !e || e.reason !== 'hash-changed' || !String(e.message).includes(k) || touched !== 0) bad.push(`${k}: ${r ? 'signed' : e ? `${e.reason}/${e.message}` : 'no throw'} calls ${touched}`);
  }
  // and a hash that is missing from what was printed is a hash that was not shown
  {
    const s = FX.signers();
    const printed = { ...right };
    delete printed.exit;
    const { r, e } = await sign(w, printed, s);
    if (r || e?.reason !== 'hash-changed' || Object.values(s).some((x) => x.calls)) bad.push('an unprinted exit hash was signed');
  }
  // the right hashes sign
  {
    const s = FX.signers();
    const { r, e } = await sign(w, right, s);
    if (!r) bad.push(`the printed hashes did not sign: ${e?.message}`);
  }
  return [bad.length === 0, bad.length ? bad.join(' | ') : 'five hashes bent one at a time sign nothing; the printed ones sign'];
}));

t('PI5-no-hand-and-custody-sign-nothing', needI(async () => {
  const bad = [];
  const w = FX.world();
  const h = hashesOf(w);
  const cases = [
    ['no-hand', (s) => (s.gardener = FX.signer(RF.GARDENER, { hand: false })), 'no-hand'],
    ['no-hand-flag-missing', (s) => delete s.gardener.hand, 'no-hand'],
    ['gardener-key-wrong', (s) => (s.gardener = FX.signer(RF.OTHER, { hand: true })), 'custody'],
    ['gardener-absent', (s) => delete s.gardener, 'custody'],
    ['kin-key-wrong', (s) => (s.kin = FX.signer(RF.OTHER)), 'custody'],
    ['kin-absent', (s) => delete s.kin, 'custody'],
    ['kin-claims-the-right-fingerprint-with-another-key', (s) => (s.kin = FX.signer(RF.OTHER, { fingerprint: RF.KIN.fingerprint })), 'signature'],
    ['root-claims-the-right-fingerprint-with-another-key', (s) => (s.root = FX.signer(RF.OTHER, { fingerprint: RF.ROOT.fingerprint })), 'signature'],
    ['root-absent', (s) => delete s.root, 'custody'],
    ['root-key-wrong', (s) => (s.root = FX.signer(RF.OTHER)), 'custody'],
  ];
  for (const [name, bend, want] of cases) {
    const s = FX.signers();
    bend(s);
    const { r, e } = await sign(w, h, s);
    const touched = Object.values(s).reduce((n, x) => n + (x?.calls || 0), 0);
    // a signer that holds another key and says it holds the right one is caught after the sign, by the reader; nothing is returned
    if (r || e?.reason !== want || (!/claims/.test(name) && touched !== 0)) bad.push(`${name}: ${r ? 'signed' : `${e?.reason}`} calls ${touched}, wanted ${want}`);
  }
  return [bad.length === 0, bad.length ? bad.join(' | ') : `${cases.length} bent signers refuse by name; nothing signed before the refusal`];
}));

t('PI6-the-passport-reads-clean-and-is-the-readers-own-bytes', needI(async () => {
  const w = FX.world();
  const s = FX.signers();
  const { r, e } = await sign(w, hashesOf(w), s);
  if (!r) return [false, `not signed: ${e?.message}`];
  const probs = P.passportProblems(r.passport);
  const rd = P.readPassport(r.passport);
  // the reader's own fixture: the same vouch, the same exit with the consent's hash, signed by the same deterministic keys → the same bytes
  const v = RF.vouch();
  const x = RF.exit(v, (st) => {
    st.consent = FX.consentHashOf(w.consent);
    st.kin = RF.entity(RF.KIN, 0, 'kin-a');
  });
  const mine = r.passport.certificates;
  const kinds = mine.map((i) => i.format || i.statement?.format);
  const sameVouch = A.canonical(mine.find((i) => i.format === 'bonsai-garden-vouch/1')) === A.canonical(v);
  const sameExit = A.canonical(mine.find((i) => i.statement?.format === 'bonsai-garden-exit/1')) === A.canonical(x);
  return [
    probs.length === 0 && rd.exits.length === 1 && rd.vouches.length === 1 && sameVouch && sameExit && kinds.join() === 'bonsai-garden-vouch/1,bonsai-garden-consent/1,bonsai-garden-exit/1',
    `problems ${say(probs)}; items ${kinds}; vouch equals the reader's ${sameVouch}; exit equals the reader's ${sameExit}`,
  ];
}));

t('PI7-two-hands-one-statement', needI(async () => {
  const bad = [];
  const w = FX.world();
  const h = hashesOf(w);
  const s = FX.signers();
  const first = await sign(w, h, s, { roles: ['kin'] });
  if (!first.r) return [false, `the seat's half did not sign: ${first.e?.message}`];
  if (s.gardener.calls !== 0) bad.push('the seat called the gardener');
  const mid = P.passportProblems(first.r.passport);
  if (JSON.stringify(reasons(mid)) !== '["pending"]' || !/gardener/.test(say(mid))) bad.push(`after the seat: ${say(mid)}`);
  // the gardener's later hand, on the passport as it now stands
  const w2 = { ...w, passport: first.r.passport };
  const s2 = FX.signers();
  const second = await sign(w2, hashesOf(w2), s2, { roles: ['gardener'] });
  if (!second.r) return [false, `the gardener's half did not sign: ${second.e?.message}`];
  if (s2.kin.calls !== 0 || s2.root.calls !== 0) bad.push('the gardener hand called the kin or the root');
  const done = P.passportProblems(second.r.passport);
  const exits = P.readPassport(second.r.passport).exits;
  if (done.length || exits.length !== 1) bad.push(`after both: ${say(done)}, exits ${exits.length}`);
  // a changed destination between the two hands is a NEW exit, not a signature on the old one: the old one stays pending
  const w3 = { ...w, to: { ...w.to, name: 'kobun-two' }, passport: first.r.passport };
  w3.consent = FX.consent(w3);
  const s3 = FX.signers();
  const alone = await sign(w3, hashesOf(w3), s3, { roles: ['gardener'] });
  if (alone.r || alone.e?.reason !== 'kin-first') bad.push(`the gardener alone on a new exit was not refused kin-first: ${alone.e?.reason ?? 'signed'}`);
  const third = await sign(w3, hashesOf(w3), FX.signers(), { roles: ['kin', 'gardener'] });
  const x3 = third.r ? P.readPassport(third.r.passport).exits : [];
  const pend = third.r ? reasons(P.passportProblems(third.r.passport)) : [];
  if (!(third.r && x3.length === 2 && pend.includes('pending'))) bad.push(`a changed residence was added to the old exit: ${third.e ? third.e.message : `exits ${x3.length} ${pend}`}`);
  // a third call on a finished passport signs nothing: every role is already there, and the passport comes back as it was
  const w4 = { ...w, passport: second.r.passport };
  const s4 = FX.signers();
  const fourth = await sign(w4, hashesOf(w4), s4);
  if (!fourth.r || Object.values(s4).some((x) => x.calls) || A.canonical(fourth.r.passport) !== A.canonical(second.r.passport)) bad.push(`a finished passport was signed again: ${fourth.e?.message ?? Object.values(s4).map((x) => x.calls)}`);
  return [bad.length === 0, bad.length ? bad.join(' | ') : 'the seat signs the kin half, the gardener the same bytes; a changed residence is a new exit'];
}));

t('PI8-no-override-and-a-gardener-alone-is-pending', needI(async () => {
  const bad = [];
  const w = FX.world({ consent: null });
  for (const opts of [{}, { force: true }, { noConsent: true }, { skipConsent: true }, { consent: false }, { override: true }, { roles: ['gardener'], force: true }]) {
    const p = I.issuePlan(FX.frozen(w), opts);
    const s = FX.signers();
    const { r } = await sign(w, p.hashes || {}, s, opts);
    if (reasons(p.problems).join() !== 'consent' || r || Object.values(s).some((x) => x.calls)) bad.push(`${JSON.stringify(opts)}: ${say(p.problems)} signed ${!!r}`);
  }
  // the exit signed by the gardener's key alone, in whatever way it got there, reads pending and names the kin
  const good = FX.world();
  const s = FX.signers();
  const { r, e } = await sign(good, hashesOf(good), s, { roles: ['gardener'] });
  if (r) bad.push('the gardener alone signed an exit the kin had not signed');
  else if (e?.reason !== 'kin-first') bad.push(`the gardener alone was refused as ${e?.reason}`);
  if (Object.values(s).some((x) => x.calls)) bad.push('a custody was called before the kin-first refusal');
  return [bad.length === 0, bad.length ? bad.join(' | ') : 'seven ways to ask for no consent all refuse; the gardener alone is refused kin-first before any custody (the same rule, the same words as the entry)'];
}));

t('PI9-no-clock-no-network-no-child-no-environment', needI(async () => {
  // batch 2's preload (test-passport-host-preload.mjs, its guard watched to fail by PH10) around the whole of the issue: one guard, not two
  const PRELOAD = path.join(KEYS, 'test-passport-host-preload.mjs');
  if (!fs.existsSync(PRELOAD)) return [false, 'no test-passport-host-preload.mjs in this copy'];
  const code = `
    const { pathToFileURL } = await import('node:url');
    const I = await import(process.env.ISSUE_LIB);
    const FX = await import(process.env.ISSUE_FX);
    const before = globalThis.__hostAttempts.length;
    try { Date.now(); } catch {}
    const live = globalThis.__hostAttempts.length - before === 1;
    globalThis.__hostAttempts.length = 0;
    let threw = null;
    try {
      for (const gd of FX.goods()) {
        const p = I.issuePlan(FX.frozen(gd.world));
        await I.issueSign(FX.frozen(gd.world), p.hashes, FX.signers());
      }
      for (const f of FX.faults()) I.issuePlan(FX.frozen(f.world));
      I.homeEffects({ slug: 'kin-a' }, I.issuePlan(FX.frozen(FX.world())), '/x');
    } catch (e) { threw = e.message; }
    console.log(JSON.stringify({ live, attempts: globalThis.__hostAttempts, threw }));
  `;
  const c = spawnSync(process.execPath, ['--import', pathToFileURL(PRELOAD).href, '--input-type=module', '-e', code, '--'], {
    encoding: 'utf8',
    timeout: 120000,
    env: { ...process.env, ISSUE_LIB: pathToFileURL(path.join(KEYS, 'lib/passport-issue.mjs')).href, ISSUE_FX: pathToFileURL(path.join(KEYS, 'fixtures-passport-issue.mjs')).href },
  });
  if (c.status !== 0) return [false, `the guarded process did not run: ${(c.stderr || c.stdout).trim().split('\n').slice(-2).join(' ').slice(0, 240)}`];
  const r = JSON.parse(c.stdout.trim().split('\n').pop());
  return [r.live && r.attempts.length === 0 && !r.threw, `the guard is live in this process: ${r.live}; the issue attempted ${r.attempts.length}${r.threw ? `; threw ${r.threw}` : ''}`];
}));

t('PI10-the-source-holds-no-salt-clock-network-or-environment-word', needI(() => {
  const src = fs.readFileSync(path.join(KEYS, 'lib/passport-issue.mjs'), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const banned = /\b(salt|signing_salt|identity_hash)\b|identity-hash|process\.env|Date\.now|new Date|performance\.now|fetch\(|child_process|node:fs|node:net|node:dns|node:http|readFileSync|writeFileSync|existsSync|https?:\/\//;
  const hits = src.split('\n').filter((l) => banned.test(l));
  const imports = [...src.matchAll(/^import\s.*?from\s+'([^']+)'/gm)].map((m) => m[1]).sort();
  const okImports = ['./attestation.mjs', './covenant.mjs', './passport-host.mjs', './passport.mjs', 'node:crypto'];
  return [hits.length === 0 && JSON.stringify(imports) === JSON.stringify(okImports), `banned words on ${hits.length} line(s)${hits[0] ? `: ${hits[0].trim().slice(0, 80)}` : ''}; imports ${imports}`];
}));

t('PI11-the-home-side-of-both', needI(() => {
  const bad = [];
  const w = FX.world();
  const p = I.issuePlan(FX.frozen(w));
  const row = { slug: 'kin-a', fingerprint: RF.KIN.fingerprint, status: 'active' };
  const r1 = I.homeEffects(FX.frozen(row), p, 'ledger/passports/issued');
  const r = r1.row;
  const res = r?.residences;
  if (!Array.isArray(res) || res.length !== 1) bad.push(`no residences: ${JSON.stringify(res)}`);
  else {
    const want = { root: RF.HOST_ROOT.fingerprint, exit: p.hashes.exit, residence: 'both', date: FX.DATE };
    if (JSON.stringify(Object.entries(res[0]).sort()) !== JSON.stringify(Object.entries(want).sort())) bad.push(`residence entry ${JSON.stringify(res[0])}`);
  }
  if (r?.status !== 'active' || r?.slug !== 'kin-a' || r?.fingerprint !== RF.KIN.fingerprint) bad.push(`the row changed beyond residences: ${JSON.stringify(r)}`);
  if (r1.record?.path !== `ledger/passports/issued/${p.hashes.exit}.json`) bad.push(`record path ${r1.record?.path}`);
  const rec = r1.record?.json;
  if (!rec || rec.exit !== p.hashes.exit || rec.consent !== p.hashes.consent || rec.kin !== 'kin-a' || rec.to?.name !== 'kobun' || rec.residence !== 'both') bad.push(`record ${JSON.stringify(rec)}`);
  // idempotent: the same exit twice is the same row
  const again = I.homeEffects(FX.frozen(r), p, 'ledger/passports/issued');
  if (JSON.stringify(again.row) !== JSON.stringify(r)) bad.push('a second call changed the row');
  // a row that is not the kin's is refused, and the input is not written into
  let wrongRow = null;
  try {
    I.homeEffects(FX.frozen({ slug: 'kin-b' }), p, 'ledger/passports/issued');
  } catch (e) {
    wrongRow = e.reason;
  }
  if (wrongRow !== 'not-listed') bad.push(`another kin's row was taken (${wrongRow})`);
  // moves: refused by name until batch 6, the row unchanged
  const wm = FX.world({ residence: 'moves', consent: undefined });
  const pm = I.issuePlan(FX.frozen(wm));
  let moves = null;
  try {
    I.homeEffects(FX.frozen(row), pm, 'ledger/passports/issued');
  } catch (e) {
    moves = e.reason;
  }
  if (moves !== 'moves-later') bad.push(`moves gave ${moves}`);
  return [bad.length === 0, bad.length ? bad.join(' | ') : 'both: a residence entry and a record, idempotent; moves refused by name'];
}));

t('PI12-the-homes-field-never-leaves', needI(() => {
  const bad = [];
  const strip = (s) => s.replace(/\/\/.*$/gm, '');
  const look = (rel, needle = /residences|carried-to/) => {
    const f = path.join(SKILLS, rel);
    if (!fs.existsSync(f)) return;
    if (needle.test(strip(fs.readFileSync(f, 'utf8')))) bad.push(`${rel} names it`);
  };
  look('bonsai-garden-keys/lib/call-home.mjs');
  look('bonsai-garden-keys/lib/attestation.mjs');
  look('bonsai-garden-keys/lib/emit-reader.mjs');
  // the envelope's body is built from named fields: the function's own text holds neither word
  const keys = fs.readFileSync(path.join(KEYS, 'bin/keys.mjs'), 'utf8');
  const at = keys.indexOf('function attestationBody');
  const end = keys.indexOf('\n}\n', at);
  if (at < 0 || end < 0) bad.push('attestationBody not found');
  else if (/residences|carried-to/.test(keys.slice(at, end))) bad.push('attestationBody names it');
  // the package builder's walk of a body
  const core = path.join(SKILLS, 'bonsai-garden-core-plugin');
  if (fs.existsSync(core)) for (const f of fs.readdirSync(core, { recursive: true })) if (/\.(mjs|js)$/.test(String(f)) && !/test-/.test(String(f)) && /residences|carried-to/.test(strip(fs.readFileSync(path.join(core, String(f)), 'utf8')))) bad.push(`${f} names it`);
  // and the one function that writes it names it nowhere a verifier reads
  look('bonsai-garden-mark/verify.mjs');
  return [bad.length === 0, bad.length ? bad.join(' | ') : 'the relayed answer, the call home, the envelope body and the package builder never name the home field'];
}));

t('PI13-the-origin-form-by-construction', needI(async () => {
  const bad = [];
  const o = FX.originWorld();
  const s = FX.signers();
  delete s.root;
  const { r, e } = await sign(o, hashesOf(o), s);
  if (!r) return [false, `origin did not sign without a root signer: ${e?.message}`];
  const rd = P.readPassport(r.passport);
  const ex = rd.exits[0]?.value.statement;
  if (rd.vouches.length || ex?.vouch !== undefined || (ex?.from && 'root-fingerprint' in ex.from) || ex?.from?.namespace !== RF.HOME_NAMESPACE) bad.push(`origin exit ${JSON.stringify(ex?.from)} vouches ${rd.vouches.length}`);
  if (P.passportProblems(r.passport).length) bad.push(`origin passport: ${say(P.passportProblems(r.passport))}`);
  // a home with a root never gives the origin form, even if the root signer is missing: it refuses by custody
  const h = FX.world();
  const sh = FX.signers();
  delete sh.root;
  const rh = await sign(h, hashesOf(h), sh);
  if (rh.r || rh.e?.reason !== 'custody') bad.push(`a home with a root signed without its root: ${rh.e?.reason}`);
  return [bad.length === 0, bad.length ? bad.join(' | ') : 'no root, no vouch, no root fingerprint; a rooted home gives no origin form'];
}));

t('PI14-the-suitcase-guard-is-a-function-of-the-registry-and-the-text', needI(() => {
  const bad = [];
  const w = FX.world();
  const clean = I.suitcaseProblems(FX.CLEAN_SUITCASE.text, w.home, w.kin);
  if (clean.length) bad.push(`a clean suitcase refused: ${say(clean)}`);
  // her own slug, id and fingerprint are hers
  const own = `I am kin-a, ${RF.entity(RF.KIN, 0).id}, ${RF.KIN.fingerprint}.`;
  if (I.suitcaseProblems(own, w.home, w.kin).length) bad.push('the kin was refused for naming herself');
  // the hash is the file's bytes
  const h = I.suitcaseHash(FX.CLEAN_SUITCASE.text);
  if (h !== crypto.createHash('sha256').update(FX.CLEAN_SUITCASE.text, 'utf8').digest('hex')) bad.push('the hash is not the bytes');
  // each refusal names the string it found
  const named = I.suitcaseProblems('learned from kin-b', w.home, w.kin);
  if (!named.length || !/kin-b/.test(named[0].detail)) bad.push(`the refusal does not name the string: ${say(named)}`);
  // a slug is a word: kin-bar is not kin-b
  if (I.suitcaseProblems('I met kin-bar once', w.home, w.kin).length) bad.push('kin-bar was read as kin-b');
  return [bad.length === 0, bad.length ? bad.join(' | ') : 'clean passes, her own passes, each leak names its string, a slug is a word'];
}));

t('PI16-mori-shins-rulings-2-4-and-13-a-shared-name-is-a-fact-moves-signs-nothing-the-screen-takes-the-hosts-keys', needI(async () => {
  const bad = [];
  // 2: the same name with another root: no refusal, and the screen says it
  const w = FX.world();
  w.to.name = FX.HOME_NAME;
  w.consent = FX.consent(w);
  const p = plan(w);
  if (p.problems.length) bad.push(`a shared name was refused: ${say(p.problems)}`);
  if (p.shown?.to?.sameNameAsHome !== true) bad.push('the screen does not say the destination has the home\'s own name');
  if (plan(FX.world()).shown?.to?.sameNameAsHome !== false) bad.push('an ordinary destination does not say sameNameAsHome: false');
  // the root rule stays
  const r = FX.world();
  r.to['root-fingerprint'] = RF.ROOT.fingerprint;
  r.consent = FX.consent(r);
  if (!reasons(plan(r).problems).includes('self')) bad.push('the home\'s own root is not refused as self');
  // 4: moves is refused at --check and signs nothing at --sign
  const m = FX.world({ residence: 'moves', consent: undefined });
  const pm = plan(m);
  if (!reasons(pm.problems).includes('moves-later')) bad.push(`--check on moves gave ${say(pm.problems)}`);
  const sg = FX.signers();
  const res = await sign(m, pm.hashes, sg);
  if (res.e?.reason !== 'moves-later') bad.push(`--sign on moves gave ${res.e ? res.e.reason : 'a signature'}`);
  if (sg.kin.calls + sg.gardener.calls + sg.root.calls) bad.push('moves signed something');
  // 13: the host's keys where they apply
  const sh = plan(FX.world({ residence: 'both' })).shown;
  if (!sh || !('consent' in sh) || sh.consent?.date !== FX.DATE || !/^[0-9a-f]{64}$/.test(sh.consent?.account ?? '') || !('hostSlug' in sh.consent)) bad.push(`shown.consent is ${JSON.stringify(sh?.consent)}`);
  if (!sh || sh.sameKeyAs !== null) bad.push('shown.sameKeyAs is not null');
  return [bad.length === 0, bad.length ? bad.join(' | ') : 'a shared name is a fact, the root rule stays, moves refused at both verbs, the screen carries the consent and the host keys'];
}));

t('PI15-the-fixtures-are-the-standard', needI(() => {
  const bad = [];
  const known = new Set(['self', 'not-listed', 'no-hand', 'suitcase', 'consent', 'consent-mismatch', 'custody', 'hash-changed', 'certificate', 'moves-later', 'shape', 'key-reuse', 'id-reuse', 'signature', 'signature-role', 'pending', 'fingerprint', 'fp-attests']);
  for (const f of FX.faults()) for (const r of f.want) if (!known.has(r)) bad.push(`${f.name} wants an unknown reason ${r}`);
  const names = [...FX.goods(), ...FX.faults()].map((f) => f.name);
  if (new Set(names).size !== names.length) bad.push('two fixtures share a name');
  for (const f of FX.faults()) if (!f.want.length) bad.push(`${f.name} wants nothing: a fault that is not one`);
  const a = JSON.stringify([FX.goods(), FX.faults()]);
  const b = JSON.stringify([FX.goods(), FX.faults()]);
  if (a !== b) bad.push('the fixtures differ between two calls');
  return [bad.length === 0, bad.length ? bad.join(' | ') : `${names.length} fixtures, the same bytes twice, no unknown reason`];
}));

let failed = 0;
for (const r of rows) {
  if (only && !only.some((o) => r.name.startsWith(`${o}-`))) continue;
  let ok;
  let why;
  try {
    [ok, why] = await r.fn();
  } catch (e) {
    ok = false;
    why = `threw: ${e.message}`;
  }
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.name} — ${why}`);
}
console.log(`\n${rows.length - failed} of ${rows.length} rows pass`);
process.exit(failed ? 1 : 0);
