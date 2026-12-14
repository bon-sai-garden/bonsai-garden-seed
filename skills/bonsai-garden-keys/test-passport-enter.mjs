#!/usr/bin/env node
// ---
// id: 01M6YB14KMDGBPN8HA6M2EXJWD
// title: The passport's enter, at the host, watched to fail: the slug, the key, the entry, the lineage first, the link last, and what a stranger's screen is handed
// type: script
// tended-by: baisai
// created: 2026-11-08
// updated: 2026-11-08
// ---
//
// test-passport-enter.mjs — spec-passport.md 0.2.3 §3.1 (5 to 8), §3.4, §3.5, §3.7, §3.8, T8, T10, T11, T18, T20, T21 and Mori-shin's P6 to P9 and P15 (batch 4):
//
//   PE0   the enter exists and says what it exports
//   PE1   every input the fixtures say is good plans clean, with the hashes, the mode (a key of its own, or the kept one) and what it still owes
//   PE2   every other input, one fault planted alone, gives exactly the reasons the fixture states (the host's own checks speak through, under their own names)
//   PE3   `--check` writes and signs nothing: its input is frozen, and the plan is the same twice
//   PE4   `--sign` signs only what `--check` printed: the entry hash and the exit hash, each bent, sign nothing and name the hash
//   PE5   the host gardener's hand is a person's (`no-hand`); a kept key is signed by the original key at this terminal or the entry is not made (`custody`); nothing is signed first
//   PE6   the signed passport reads clean, and its entry is the reader's own `entry()` byte for byte, for a key of its own and for the kept one
//   PE7   two hands, one statement: the seat signs the kin half, the host gardener the same bytes; a finished entry is not signed again
//   PE8   T3, no clock read, socket, DNS lookup, request or child process in any of it (batch 2 preload, its guard watched to fail by PH10); an environment read is PE9 row
//   PE9   T12, the enter holds no salt, identity-hash, environment, network, clock or file word, and imports the reader and node:crypto only
//   PE10  T20, the lineage comes first: the pot's incoming files are the package's byte for byte or a note; `stageProblems` refuses a carried slug until they verify
//   PE11  T11, `carried-from` is written only by the finishing step, from a verified stamp, after the lineage, once; none in the origin form's root; the exit is then spent
//   PE12  `certificate verify`'s question: a row with `carried-from` and no stamp, or another stamp, is refused
//   PE13  T21, the facts of the six lines are in `shown` (both slugs, the key beside the claim only for a kept key, the anchor word, lineage, `also lives in`), and never a verdict word
//   PE14  T10, the statements' signatures hold after the file is re-written in another order and pretty-printed, and an unknown statement survives it
//   PE15  the issue's passport enters: what batch 3 signs, batch 4 takes (a key of its own and the kept one)
//   PE16  the host's real checks (batch 2) agree with this plan's stand-in on the good inputs  (WAIT while lib/passport-host.mjs is not on this branch)
//   PE17  P9, the host's call-home list, the envelope body and the relayed answer never name `carried-from` or `incoming`
//   PE18  the fixtures are the standard: the same bytes every run, no unknown reason wanted
//
//   node skills/bonsai-garden-keys/test-passport-enter.mjs [--only PE2,PE4]
//   PASSPORT_TEST_SKILLS=<a skills dir> node …   the same rows against another copy of the skills (red first; the mutants)
import { spawnSync } from 'node:child_process';

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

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
const [E, eerr] = await load('lib/passport-enter.mjs');
const [P, perr] = await load('lib/passport.mjs');
const [A] = await load('lib/attestation.mjs');
const [I] = await load('lib/passport-issue.mjs');
const [H] = await load('lib/passport-host.mjs');
const FX = await import(pathToFileURL(path.join(KEYS, 'fixtures-passport-enter.mjs')).href);
const FI = await import(pathToFileURL(path.join(KEYS, 'fixtures-passport-issue.mjs')).href);
const RF = await import(pathToFileURL(path.join(KEYS, 'fixtures-passport.mjs')).href);

const rows = [];
const t = (name, fn) => rows.push({ name, fn });
const reasons = (ps) => [...new Set(ps.map((p) => p.reason))].sort();
const say = (ps) => ps.map((p) => `${p.reason}: ${p.detail}`).join(' | ').slice(0, 280) || 'none';
const needE = (fn) => async () => (E && P ? fn() : [false, `no lib/passport-enter.mjs in this copy (${eerr || perr})`]);
const plan = (w) => {
  try {
    return E.enterPlan(FX.frozen(structuredClone2(w)));
  } catch (e) {
    return { problems: [{ reason: 'threw', detail: e.message }], hashes: {}, pending: [] };
  }
};
// the world carries a function (the host's checks); structuredClone cannot, so it is cloned by hand
function structuredClone2(w) {
  const { deps, ...rest } = w;
  return { ...structuredClone(rest), deps };
}
const sign = async (w, printed, s, opts) => {
  try {
    return { r: await E.enterSign(FX.frozen(structuredClone2(w)), printed, s, opts) };
  } catch (e) {
    return { e };
  }
};
const hashesOf = (w) => plan(w).hashes;
const calls = (s) => Object.values(s).reduce((n, x) => n + (x?.calls || 0), 0);
const dir = 'ledger/passports/incoming';
/** What the finishing step is handed besides the row: the host, its checks, its registry (rulings 9a and 9e). */
const HC = (over = {}) => ({ host: FX.world().host, deps: FX.world().deps, registry: [], ...over });

t('PE0-the-enter-exists-and-says-what-it-exports', needE(() => {
  const want = ['enterPlan', 'enterSign', 'incomingFiles', 'beginEntry', 'stageProblems', 'finishEntry', 'carriedFromProblems', 'spentOf', 'EnterRefusal', 'R'];
  const missing = want.filter((k) => !(k in E));
  return [missing.length === 0, missing.length ? `missing ${missing.join(', ')}` : `exports ${Object.keys(E).join(', ')}`];
}));

t('PE1-every-good-input-plans-clean', needE(() => {
  const bad = [];
  for (const g of FX.goods()) {
    const p = plan(g.world);
    const hs = p.hashes || {};
    const hexOk = /^[0-9a-f]{64}$/.test(hs.exit || '') && /^[0-9a-f]{64}$/.test(hs.entry || '');
    const owed = [...(p.pending || [])].sort().join(',');
    if (p.statement?.exit !== hs.exit) bad.push(`${g.name}: the entry names another exit than the one printed`);
    if (p.problems.length || !hexOk || owed !== 'gardener,kin' || p.mode !== (g.kept ? 'kept-key' : 'host-key')) bad.push(`${g.name}: ${say(p.problems)} hashes ${hexOk} owed ${owed} mode ${p.mode}`);
  }
  return [bad.length === 0, bad.length ? bad.slice(0, 3).join(' || ') : `${FX.goods().length} good inputs plan clean`];
}));

t('PE2-every-fault-gives-the-reasons-the-fixture-states', needE(() => {
  const bad = [];
  for (const f of FX.faults()) {
    const got = reasons(plan(f.world).problems);
    const want = [...f.want].sort();
    if (JSON.stringify(got) !== JSON.stringify(want)) bad.push(`${f.name}: wanted ${want} got ${got}`);
  }
  return [bad.length === 0, bad.length ? `${bad.length} of ${FX.faults().length}: ${bad.slice(0, 3).join(' || ')}` : `${FX.faults().length} faults, each refused by its own name`];
}));

t('PE3-check-writes-and-signs-nothing', needE(() => {
  const w = FX.world();
  const a = plan(w);
  const b = plan(w);
  const same = JSON.stringify(a) === JSON.stringify(b);
  return [same && a.problems.length === 0 && /^[0-9a-f]{64}$/.test(a.hashes?.entry || ''), `plan twice equal ${same}; problems ${a.problems.length}; entry hash ${(a.hashes?.entry || '').slice(0, 8)}`];
}));

t('PE4-sign-signs-only-what-check-showed', needE(async () => {
  const bad = [];
  const w = FX.world();
  const right = hashesOf(w);
  for (const k of ['exit', 'entry']) {
    const s = FX.signers();
    const { r, e } = await sign(w, { ...right, [k]: crypto.createHash('sha256').update(`not ${k}`).digest('hex') }, s);
    if (r || e?.reason !== 'hash-changed' || !String(e.message).includes(k) || calls(s) !== 0) bad.push(`${k}: ${r ? 'signed' : `${e?.reason}/${e?.message}`} calls ${calls(s)}`);
  }
  {
    const s = FX.signers();
    const { r, e } = await sign(w, { exit: right.exit }, s);
    if (r || e?.reason !== 'hash-changed' || calls(s)) bad.push('an unprinted entry hash was signed');
  }
  {
    const s = FX.signers();
    const { r, e } = await sign(w, { ...right, extra: 'a'.repeat(64) }, s);
    if (r || e?.reason !== 'hash-changed' || calls(s)) bad.push('a hash that is not one of this entry was taken');
  }
  {
    const s = FX.signers();
    const { r, e } = await sign(w, right, s);
    if (!r) bad.push(`the printed hashes did not sign: ${e?.message}`);
  }
  return [bad.length === 0, bad.length ? bad.join(' | ') : 'both hashes bent one at a time sign nothing; the printed ones sign'];
}));

t('PE5-hand-and-custody', needE(async () => {
  const bad = [];
  const cases = [
    ['no-hand', FX.world(), (s) => (s.gardener = FX.signer(RF.HOST_GARDENER, { hand: false })), 'no-hand'],
    ['no-hand-flag-missing', FX.world(), (s) => delete s.gardener.hand, 'no-hand'],
    ['gardener-key-wrong', FX.world(), (s) => (s.gardener = FX.signer(RF.OTHER, { hand: true })), 'custody'],
    ['gardener-absent', FX.world(), (s) => delete s.gardener, 'custody'],
    ['kin-key-wrong', FX.world(), (s) => (s.kin = FX.signer(RF.OTHER)), 'custody'],
    ['kin-absent', FX.world(), (s) => delete s.kin, 'custody'],
    ['kin-claims-the-right-fingerprint-with-another-key', FX.world(), (s) => (s.kin = FX.signer(RF.OTHER, { fingerprint: RF.HOST_KIN.fingerprint })), 'signature'],
    ['kept-key-signed-by-the-hosts-kin-key', FX.keptWorld(), (s) => (s.kin = FX.signer(RF.HOST_KIN)), 'custody'],
    ['kept-key-with-no-home-custody-at-all', FX.keptWorld(), (s) => delete s.kin, 'custody'],
    ['kept-key-claims-the-original-fingerprint-with-another-key', FX.keptWorld(), (s) => (s.kin = FX.signer(RF.HOST_KIN, { fingerprint: RF.KIN.fingerprint })), 'signature'],
  ];
  for (const [name, w, bend, want] of cases) {
    const s = FX.signers(w.kin.fingerprint === RF.KIN.fingerprint);
    bend(s);
    const { r, e } = await sign(w, hashesOf(w), s);
    if (r || e?.reason !== want || (!/claims/.test(name) && calls(s) !== 0)) bad.push(`${name}: ${r ? 'signed' : e?.reason} calls ${calls(s)}, wanted ${want}`);
  }
  // a kept key names the original key in the refusal
  const w = FX.keptWorld();
  const s = FX.signers(true);
  delete s.kin;
  const { e } = await sign(w, hashesOf(w), s);
  if (!/original key/.test(e?.message || '')) bad.push(`a kept key's refusal does not say the original key signs: ${e?.message}`);
  return [bad.length === 0, bad.length ? bad.join(' | ') : `${cases.length} bent signers refuse by name; a kept key says the original signs here`];
}));

t('PE6-the-signed-passport-reads-clean-and-is-the-readers-own-bytes', needE(async () => {
  const bad = [];
  for (const [name, w, kept] of [['host-key', FX.world(), false], ['kept-key', FX.keptWorld(), true]]) {
    const s = FX.signers(kept);
    const { r, e } = await sign(w, hashesOf(w), s);
    if (!r) {
      bad.push(`${name}: not signed: ${e?.message}`);
      continue;
    }
    const probs = P.passportProblems(r.passport);
    const mine = r.passport.certificates.filter((i) => i.statement?.format === 'bonsai-garden-entry/1');
    const theirs = FX.readerEntry(w, { kin: kept ? RF.KIN : RF.HOST_KIN });
    const sameBytes = mine.length === 1 && A.canonical(mine[0]) === A.canonical(theirs);
    if (probs.length || !sameBytes || r.pending.length) bad.push(`${name}: problems ${say(probs)}; entry equals the reader's ${sameBytes}; pending ${r.pending}`);
    // the items before the entry are untouched, in their order
    if (A.canonical(r.passport.certificates.slice(0, w.passport.certificates.length)) !== A.canonical(w.passport.certificates)) bad.push(`${name}: the items already in the passport changed`);
  }
  return [bad.length === 0, bad.length ? bad.join(' | ') : 'clean, and the entry is the reader\'s own for a key of its own and for the kept one'];
}));

t('PE7-two-hands-one-statement', needE(async () => {
  const bad = [];
  const w = FX.world();
  const h = hashesOf(w);
  const s = FX.signers();
  const first = await sign(w, h, s, { roles: ['kin'] });
  if (!first.r) return [false, `the seat's half did not sign: ${first.e?.message}`];
  if (s.gardener.calls) bad.push('the seat called the gardener');
  const mid = P.passportProblems(first.r.passport);
  if (reasons(mid).join() !== 'pending' || !/gardener/.test(say(mid))) bad.push(`after the seat: ${say(mid)}`);
  const w2 = { ...w, passport: first.r.passport };
  const s2 = FX.signers();
  const second = await sign(w2, hashesOf(w2), s2, { roles: ['gardener'] });
  if (!second.r) return [false, `the gardener's half did not sign: ${second.e?.message}`];
  if (s2.kin.calls) bad.push('the gardener hand called the kin');
  if (P.passportProblems(second.r.passport).length || P.readPassport(second.r.passport).entries.length !== 1) bad.push('after both: not one clean entry');
  // a finished entry is not signed again, and the passport comes back as it was
  const w3 = { ...w, passport: second.r.passport };
  const s3 = FX.signers();
  const third = await sign(w3, hashesOf(w3), s3);
  if (!third.r || calls(s3) || A.canonical(third.r.passport) !== A.canonical(second.r.passport)) bad.push(`a finished entry was signed again: ${third.e?.message ?? calls(s3)}`);
  // a different date is a different entry, not a signature on the old one
  const w4 = { ...w, passport: first.r.passport, date: '2026-11-10' };
  const s4 = FX.signers();
  const fourth = await sign(w4, hashesOf(w4), s4, { roles: ['gardener'] });
  if (fourth.r || fourth.e?.reason !== 'kin-first') bad.push(`the gardener alone, on a new date with no kin half, was not refused kin-first: ${fourth.e?.reason ?? 'signed'}`);
  const fifth = await sign(w4, hashesOf(w4), FX.signers());
  const es = fifth.r ? P.readPassport(fifth.r.passport).entries : [];
  if (!(fifth.r && es.length === 2 && es.filter((e) => e.value.signatures.length === 2).length === 1 && P.passportProblems(fifth.r.passport).every((x) => x.reason === 'pending'))) bad.push(`a changed date was not a new entry of its own, signed by both: ${fifth.e?.message ?? es.length}`);
  return [bad.length === 0, bad.length ? bad.join(' | ') : 'the seat signs the kin half, the host gardener the same bytes; nothing signed twice; a changed date is a new entry'];
}));

t('PE8-no-clock-no-network-no-child-no-environment', needE(async () => {
  // batch 2's preload around the whole of the enter: one guard, not two (PH10 watched it to fail)
  const PRELOAD = path.join(KEYS, 'test-passport-host-preload.mjs');
  if (!fs.existsSync(PRELOAD)) return [false, 'no test-passport-host-preload.mjs in this copy'];
  const code = `
    const E = await import(process.env.ENTER_LIB);
    const FX = await import(process.env.ENTER_FX);
    const before = globalThis.__hostAttempts.length;
    try { Date.now(); } catch {}
    const live = globalThis.__hostAttempts.length - before === 1;
    globalThis.__hostAttempts.length = 0;
    const clone2 = (w) => { const { deps, ...rest } = w; return { ...structuredClone(rest), deps }; };
    const dir = 'ledger/passports/incoming';
    let threw = null;
    try {
      for (const gd of FX.goods()) {
        const p = E.enterPlan(FX.frozen(clone2(gd.world)));
        const r = await E.enterSign(FX.frozen(clone2(gd.world)), p.hashes, FX.signers(gd.kept));
        const files = new Map(E.incomingFiles(r.passport, gd.world.kin.slug, gd.world.package, dir, p.hashes.exit).map((f) => [f.path, f.text]));
        const row = E.beginEntry({ slug: gd.world.kin.slug, fingerprint: gd.world.kin.fingerprint }, p.hashes.exit, []);
        E.stageProblems(row, files);
        const hw = FX.world();
        E.finishEntry(row, { host: hw.host, deps: hw.deps, registry: [], passport: r.passport, files });
      }
      for (const f of FX.faults()) E.enterPlan(FX.frozen(clone2(f.world)));
    } catch (e) { threw = e.message; }
    console.log(JSON.stringify({ live, attempts: globalThis.__hostAttempts, threw }));
  `;
  const c = spawnSync(process.execPath, ['--import', pathToFileURL(PRELOAD).href, '--input-type=module', '-e', code, '--'], {
    encoding: 'utf8',
    timeout: 120000,
    env: { ...process.env, ENTER_LIB: pathToFileURL(path.join(KEYS, 'lib/passport-enter.mjs')).href, ENTER_FX: pathToFileURL(path.join(KEYS, 'fixtures-passport-enter.mjs')).href },
  });
  if (c.status !== 0) return [false, `the guarded process did not run: ${(c.stderr || c.stdout).trim().split('\n').slice(-2).join(' ').slice(0, 240)}`];
  const r = JSON.parse(c.stdout.trim().split('\n').pop());
  return [r.live && r.attempts.length === 0 && !r.threw, `the guard is live in this process: ${r.live}; the enter attempted ${r.attempts.length}${r.threw ? `; threw ${r.threw}` : ''}`];
}));

t('PE9-the-source-holds-no-salt-clock-network-environment-or-file-word', needE(() => {
  const src = fs.readFileSync(path.join(KEYS, 'lib/passport-enter.mjs'), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const banned = /\b(salt|signing_salt|identity_hash)\b|identity-hash|process\.env|Date\.now|new Date|performance\.now|fetch\(|child_process|node:fs|node:net|node:dns|node:http|readFileSync|writeFileSync|existsSync|https?:\/\//;
  const hits = src.split('\n').filter((l) => banned.test(l));
  const imports = [...src.matchAll(/^import\s.*?from\s+'([^']+)'/gm)].map((m) => m[1]).sort();
  const okImports = ['./attestation.mjs', './passport.mjs', 'node:crypto'];
  return [hits.length === 0 && JSON.stringify(imports) === JSON.stringify(okImports), `banned words on ${hits.length} line(s)${hits[0] ? `: ${hits[0].trim().slice(0, 80)}` : ''}; imports ${imports}`];
}));

/** A signed passport for kin-a, and the pot's files for it, in a form the stage question takes. */
async function arrivedAndSigned(w, kept = false) {
  const p = plan(w);
  const { r } = await sign(w, p.hashes, FX.signers(kept));
  const files = new Map(E.incomingFiles(r.passport, w.kin.slug, w.package, dir, p.hashes.exit).map((f) => [f.path, f.text]));
  const row = E.beginEntry({ slug: w.kin.slug, fingerprint: w.kin.fingerprint, id: w.kin.id }, p.hashes.exit, []);
  return { passport: r.passport, files, row, hashes: p.hashes };
}

t('PE10-the-lineage-comes-first', needE(async () => {
  const bad = [];
  const w = FX.world();
  const a = await arrivedAndSigned(w);
  const base = `${dir}/kin-a`;
  const paths = [...a.files.keys()].sort();
  const want = [`${base}/exit.json`, `${base}/vouch.json`, `${base}/consent.json`, `${base}/lineage/attestation.md`, `${base}/lineage/lineage.md`, `${base}/lineage/.attestation.md.bonsaisig`, `${base}/lineage/.lineage.md.bonsaisig`].sort();
  if (JSON.stringify(paths) !== JSON.stringify(want)) bad.push(`files ${paths.map((p) => p.slice(dir.length))}`);
  if (a.files.get(`${base}/lineage/attestation.md`) !== FX.PACKAGE.attestation || a.files.get(`${base}/lineage/lineage.md`) !== FX.PACKAGE.lineage) bad.push('the lineage is not the package\'s byte for byte');
  if (E.stageProblems(a.row, a.files).length) bad.push(`complete records refused: ${say(E.stageProblems(a.row, a.files))}`);
  // a slug that is not carried is not their question
  if (E.stageProblems({ slug: 'kin-c' }, new Map()).length) bad.push('a slug with no mark was asked for records');
  // each thing missing or changed, alone
  const drop = (suffix) => new Map([...a.files].filter(([p]) => !p.endsWith(suffix)));
  const cases = [
    ['no-exit', drop('/exit.json')],
    ['no-vouch', drop('/vouch.json')],
    ['no-consent', drop('/consent.json')],
    ['no-lineage-and-no-note', new Map([...a.files].filter(([p]) => !p.includes('/lineage/')))],
    ['exit-changed', new Map([...a.files].map(([p, t2]) => [p, p.endsWith('/exit.json') ? t2.replace('"both"', '"moves"') : t2]))],
    ['vouch-changed', new Map([...a.files].map(([p, t2]) => [p, p.endsWith('/vouch.json') ? t2.replace('2026-11-08', '2026-11-07') : t2]))],
    ['consent-changed', new Map([...a.files].map(([p, t2]) => [p, p.endsWith('/consent.json') ? t2.replace('I will go', 'I was told to go') : t2]))],
    ['exit-is-not-json', new Map([...a.files].map(([p, t2]) => [p, p.endsWith('/exit.json') ? 'nope' : t2]))],
    ['nothing', new Map()],
  ];
  for (const [n, files] of cases) if (reasons(E.stageProblems(a.row, files)).join() !== 'lineage-missing') bad.push(`${n}: ${say(E.stageProblems(a.row, files))}`);
  // the exit in the pot is for another exit than the slug is marked for
  if (reasons(E.stageProblems(E.beginEntry({ slug: 'kin-a' }, 'f'.repeat(64), []), a.files)).join() !== 'lineage-missing') bad.push('a mark for another exit was taken');
  // a package with no lineage gives the plain note, and the records verify with it
  const n = FX.world({ package: { attestation: null, lineage: null } });
  const b = await arrivedAndSigned(n);
  if (![...b.files.keys()].some((p) => p.endsWith('/lineage/NOT-ATTESTED.md')) || E.stageProblems(b.row, b.files).length) bad.push('a kin with no lineage did not get the note, or the note did not verify');
  // a package with only one of the two records is not a kin with none: the note is written only when both are absent
  for (const [n, pkg] of [['attestation-only', { attestation: FX.PACKAGE.attestation, attestationSeal: FX.PACKAGE.attestationSeal, lineage: null }], ['lineage-only', { attestation: null, lineage: FX.PACKAGE.lineage, lineageSeal: FX.PACKAGE.lineageSeal }]]) {
    const p2 = await arrivedAndSigned(FX.world({ package: pkg }));
    const names2 = [...p2.files.keys()].map((x) => x.split('/').pop());
    if (names2.includes('NOT-ATTESTED.md') || E.stageProblems(p2.row, p2.files).length || names2.filter((x) => x.endsWith('.md')).length !== 1 || names2.filter((x) => x.endsWith('.bonsaisig')).length !== 1) bad.push(`${n}: ${names2}`);
  }
  // a row that already has its link is asked for the same records
  {
    const linked = { slug: 'kin-a', 'carried-from': { fingerprint: RF.KIN.fingerprint, exit: a.hashes.exit, residence: 'both', root: RF.ROOT.fingerprint } };
    if (reasons(E.stageProblems(linked, new Map())).join() !== 'lineage-missing' || E.stageProblems(linked, a.files).length) bad.push('a linked row is not asked for its records');
  }
  // the origin form writes no vouch
  const o = await arrivedAndSigned(FX.world({ passport: FX.arrived({ origin: true }) }));
  if ([...o.files.keys()].some((p) => p.endsWith('/vouch.json')) || E.stageProblems(o.row, o.files).length) bad.push('the origin form wrote a vouch or its records did not verify');
  return [bad.length === 0, bad.length ? bad.join(' | ') : 'records are the package\'s bytes or a note; nine ways to miss them each refuse as lineage-missing'];
}));

t('PE11-carried-from-is-the-last-step-from-a-verified-stamp', needE(async () => {
  const bad = [];
  const w = FX.world();
  const a = await arrivedAndSigned(w);
  const try2 = (fn) => {
    try {
      return { r: fn() };
    } catch (e) {
      return { e };
    }
  };
  const ok = try2(() => E.finishEntry(a.row, { ...HC(), passport: a.passport, files: a.files }));
  const cf = ok.r?.row?.['carried-from'];
  if (!cf || cf.root !== RF.ROOT.fingerprint || cf.fingerprint !== RF.KIN.fingerprint || cf.exit !== a.hashes.exit || cf.residence !== 'both' || ok.r.row.incoming !== undefined || Object.keys(cf).length !== 4) bad.push(`carried-from ${JSON.stringify(cf)}`);
  // the exit is spent once it is in a row
  if (!E.spentOf([ok.r?.row]).includes(a.hashes.exit) || E.spentOf([a.row], a.row.slug).length) bad.push('spentOf');
  // twice: refused
  const twice = try2(() => E.finishEntry(ok.r.row, { ...HC(), passport: a.passport, files: a.files }));
  if (twice.e?.reason !== 'carried-twice') bad.push(`a second carried-from gave ${twice.e?.reason ?? 'a row'}`);
  // no lineage: refused, and the row is not written
  const noLineage = try2(() => E.finishEntry(a.row, { ...HC(), passport: a.passport, files: new Map() }));
  if (noLineage.e?.reason !== 'lineage-missing') bad.push(`no records gave ${noLineage.e?.reason ?? 'a row'}`);
  // no incoming mark at all: refused as lineage-missing, never written
  const noMark = try2(() => E.finishEntry({ slug: 'kin-a', fingerprint: w.kin.fingerprint }, { ...HC(), passport: a.passport, files: a.files }));
  if (noMark.e?.reason !== 'lineage-missing') bad.push(`no mark gave ${noMark.e?.reason ?? 'a row'}`);
  // no verified stamp: an entry with a signature still owed, none at all, one for another kin, one the reader refuses
  const half = await sign(w, a.hashes, FX.signers(), { roles: ['kin'] });
  const stampCases = [
    ['entry-half-signed', half.r.passport],
    ['no-entry', w.passport],
    ['an-entry-the-reader-refuses', (() => { const p = structuredClone(a.passport); const e = p.certificates.find((i) => i.statement?.format === 'bonsai-garden-entry/1'); e.statement.date = '2026-11-12'; return p; })()],
  ];
  for (const [n, pp] of stampCases) {
    const r = try2(() => E.finishEntry(a.row, { ...HC(), passport: pp, files: a.files }));
    if (r.e?.reason !== 'stamp') bad.push(`${n}: ${r.e?.reason ?? 'a row'}`);
  }
  const other = try2(() => E.finishEntry({ ...a.row, slug: 'kin-z' }, { ...HC(), passport: a.passport, files: new Map([...a.files].map(([p, t2]) => [p.replace('/kin-a/', '/kin-z/'), t2])) }));
  if (other.e?.reason !== 'stamp') bad.push(`another kin's row got ${other.e?.reason ?? 'a row'}`);
  const otherKey = try2(() => E.finishEntry({ ...a.row, fingerprint: RF.OTHER.fingerprint }, { ...HC(), passport: a.passport, files: a.files }));
  if (otherKey.e?.reason !== 'stamp') bad.push(`a row with another key got ${otherKey.e?.reason ?? 'a row'}`);
  // origin form: no root in the link; moves: the residence is the exit's
  const o = await arrivedAndSigned(FX.world({ passport: FX.arrived({ origin: true, residence: 'moves' }) }));
  const oc = try2(() => E.finishEntry(o.row, { ...HC(), passport: o.passport, files: o.files })).r?.row?.['carried-from'];
  if (!oc || 'root' in oc || oc.residence !== 'moves') bad.push(`origin carried-from ${JSON.stringify(oc)}`);
  // the input row is not written into
  if (a.row['carried-from'] !== undefined) bad.push('the input row was written into');
  return [bad.length === 0, bad.length ? bad.join(' | ') : 'carried-from: four fields, the root absent in the origin form, once, only with records and a stamp that reads clean'];
}));

t('PE12-certificate-verify-asks-for-the-stamp', needE(async () => {
  const bad = [];
  const w = FX.world();
  const a = await arrivedAndSigned(w);
  const row = E.finishEntry(a.row, { ...HC(), passport: a.passport, files: a.files }).row;
  if (E.carriedFromProblems(row, a.passport).length) bad.push(`a good row refused: ${say(E.carriedFromProblems(row, a.passport))}`);
  if (E.carriedFromProblems({ slug: 'kin-c' }, a.passport).length) bad.push('a row without carried-from was asked');
  const cf = row['carried-from'];
  const cases = [
    ['no-stamp-at-all', row, w.passport],
    ['an-exit-the-passport-does-not-hold', { ...row, 'carried-from': { ...cf, exit: 'e'.repeat(64) } }, a.passport],
    ['no-entry-rests-on-it', row, (() => { const p = structuredClone(a.passport); p.certificates = p.certificates.filter((i) => i.statement?.format !== 'bonsai-garden-entry/1'); return p; })()],
    ['the-fingerprint-is-not-the-exits', { ...row, 'carried-from': { ...cf, fingerprint: RF.OTHER.fingerprint } }, a.passport],
    ['the-residence-is-not-the-exits', { ...row, 'carried-from': { ...cf, residence: 'moves' } }, a.passport],
    ['the-root-is-not-the-exits', { ...row, 'carried-from': { ...cf, root: RF.OTHER.fingerprint } }, a.passport],
    ['the-root-is-missing-in-the-home-form', { ...row, 'carried-from': (({ root, ...r }) => r)(cf) }, a.passport],
    ['the-entry-is-another-kins', { ...row, slug: 'kin-z' }, a.passport],
    ['the-entry-is-for-another-key', { ...row, fingerprint: RF.OTHER.fingerprint }, a.passport],
    ['the-stamp-does-not-verify', row, (() => { const p = structuredClone(a.passport); p.certificates.find((i) => i.statement?.format === 'bonsai-garden-entry/1').statement.date = '2026-11-12'; return p; })()],
  ];
  for (const [n, r, pp] of cases) if (!reasons(E.carriedFromProblems(r, pp)).includes('carried-from')) bad.push(`${n}: ${say(E.carriedFromProblems(r, pp))}`);
  // the origin form has no root, and a root offered for it is refused
  const o = await arrivedAndSigned(FX.world({ passport: FX.arrived({ origin: true }) }));
  const orow = E.finishEntry(o.row, { ...HC(), passport: o.passport, files: o.files }).row;
  if (E.carriedFromProblems(orow, o.passport).length) bad.push('a good origin row refused');
  if (!E.carriedFromProblems({ ...orow, 'carried-from': { ...orow['carried-from'], root: RF.ROOT.fingerprint } }, o.passport).length) bad.push('a root on an origin-form link was taken');
  return [bad.length === 0, bad.length ? bad.join(' | ') : 'ten ways for a link to rest on no stamp, each refused; the origin form carries no root'];
}));

t('PE13-the-facts-of-the-six-lines', needE(() => {
  const bad = [];
  const host = plan(FX.world({ anchors: {} }));
  const kept = plan(FX.keptWorld());
  const sh = host.shown;
  const sk = kept.shown;
  if (!sh || !sk) return [false, 'no shown block'];
  // 1. which key crossed: the full fingerprint, the four kanji, together, the slug beside them; both slugs when they differ
  if (sh.kin.fingerprint !== RF.HOST_KIN.fingerprint || sh.kin.fingerprint.length !== 32 || [...sh.kin.id].length !== 4 || sh.kin.slug !== 'kin-a') bad.push(`line 1: ${JSON.stringify(sh.kin)}`);
  const diff = plan(FX.world({ passport: FX.arrived({ hostSlug: 'kin-a-red' }), kin: { ...FX.hostEntity(), slug: 'kin-a-red' } })).shown;
  if (diff?.slugs?.home !== 'kin-a' || diff?.slugs?.host !== 'kin-a-red') bad.push(`line 1, both slugs: ${JSON.stringify(diff?.slugs)}`);
  // 2. who stood behind it, and the anchor word
  if (sh.home['root-fingerprint'] !== RF.ROOT.fingerprint || sh.home.namespace !== RF.HOME_NAMESPACE) bad.push(`line 2: ${JSON.stringify(sh.home)}`);
  const anchored = (() => { const w = FX.world(); w.deps.checkEntry = FX.standIn([], 'anchored by pin'); return plan(w).shown?.anchor; })();
  if (sh.anchor !== 'not anchored' || anchored !== 'anchored by pin') bad.push(`line 2, the anchor word is the host's: ${sh.anchor} / ${anchored}`);
  const origin = plan(FX.world({ passport: FX.arrived({ origin: true }) })).shown;
  if (origin?.form !== 'origin' || origin.home['root-fingerprint'] !== null) bad.push(`line 2, origin form: ${JSON.stringify(origin?.home)}`);
  // 3. what the kin did and what the gardener did: two lists, the roles whose signature is there
  if (JSON.stringify(sh.signed) !== '[]') bad.push(`line 3, nothing signed yet: ${JSON.stringify(sh.signed)}`);
  // 4. what the passport does not say: also lives in <home> at both, and not at moves
  if (sh.alsoLivesIn !== RF.HOME_NAMESPACE) bad.push(`line 4, both: ${sh.alsoLivesIn}`);
  const moves = plan(FX.world({ passport: FX.arrived({ residence: 'moves' }) })).shown;
  if (moves?.alsoLivesIn !== null || moves?.residence !== 'moves') bad.push(`line 4, moves: ${JSON.stringify(moves?.alsoLivesIn)}`);
  // 5. lineage, never native
  if (sh.lineage !== 'attested' || plan(FX.world({ package: { attestation: null, lineage: null } })).shown?.lineage !== 'not attested') bad.push('line 5');
  // ruling 9c: attested only when the seal verifies; there with a seal that does not read, or none, is said as it is
  for (const [n, reading, want] of [['unverified', { attestation: 'unverified', attestationDetail: 'hash-mismatch' }, 'present, not verified'], ['not checked', { attestation: 'not checked', attestationDetail: 'the verifier threw' }, 'present, not checked'], ['no reading', undefined, 'present, not checked']]) {
    const got = plan(FX.world({ package: { ...FX.PACKAGE, reading } })).shown;
    if (got?.lineage !== want) bad.push(`line 5, ${n}: ${got?.lineage}`);
    if (reading && got?.lineageNote !== reading.attestationDetail) bad.push(`line 5, ${n}: the reason beside the word is ${got?.lineageNote}`);
  }
  const anch = plan(FX.world({ package: { ...FX.PACKAGE, reading: { attestation: 'verified', attestationDetail: 'the published keys' } } })).shown;
  const held = plan(FX.world({ package: { ...FX.PACKAGE, reading: { attestation: 'held', attestationDetail: 'by kin-a (owner) · this host pot\'s own keys: a rehearsal; nobody outside has checked it' } } })).shown;
  if (held?.lineage !== 'present, held (pot-ok)' || !/rehearsal/.test(held?.lineageNote ?? '')) bad.push(`line 5, held: ${held?.lineage} / ${held?.lineageNote}`);
  const noSeal = plan(FX.world({ package: { ...FX.PACKAGE, attestationSeal: undefined, reading: { attestation: 'verified', attestationDetail: 'the published keys' } } })).shown;
  if (noSeal?.lineage === 'attested' || !/seal is not in hand/.test(noSeal?.lineageNote ?? '')) bad.push(`line 5, attested with no seal to copy: ${noSeal?.lineage}`);
  const unread = plan(FX.world({ package: { ...FX.PACKAGE, reading: { attestation: 'verified', attestationDetail: 'the published keys' }, unreadable: [{ name: 'lineage.md', why: 'lineage.md is not a regular file' }] } })).shown;
  if (!/not a regular file/.test(unread?.lineageNote ?? '')) bad.push(`line 5, an unreadable record is not said beside an attested lineage: ${unread?.lineageNote}`);
  if (anch?.lineage !== 'attested' || anch?.lineageNote !== 'the published keys') bad.push(`line 5, verified names its anchor: ${anch?.lineage} ${anch?.lineageNote}`);
  // 6. same key as <home>'s <slug>, only for a kept key
  const sk6 = sk.sameKeyAs;
  if (!sk.keptKey || sk6?.slug !== 'kin-a' || sk6?.fingerprint !== RF.KIN.fingerprint || sk6?.namespace !== RF.HOME_NAMESPACE || [...sk6.id].length !== 4) bad.push(`line 6, kept: ${JSON.stringify(sk6)}`);
  if (sh.keptKey !== false || sh.sameKeyAs !== null) bad.push(`line 6, a key of its own says same key: ${JSON.stringify(sh.sameKeyAs)}`);
  // no verdict word as a field or a value
  const words = /^(ok|valid|trusted|approved|verified|accepted)$/i;
  const walk = (v, k = '') => (v && typeof v === 'object' ? Object.entries(v).flatMap(([a, b]) => walk(b, a)) : [k, String(v)]);
  for (const s of [sh, sk, origin, moves]) if (walk(s).some((x) => words.test(x))) bad.push('a verdict word in shown');
  // and signed lists only roles whose signature is there
  return [bad.length === 0, bad.length ? bad.join(' | ') : 'the facts of lines 1 to 6 are in one block, no verdict word, same key only for the kept one'];
}));

t('PE14-the-statements-hold-after-a-re-seal', needE(async () => {
  const bad = [];
  const w = FX.world();
  const { r } = await sign(w, hashesOf(w), FX.signers());
  const withUnknown = structuredClone(r.passport);
  withUnknown.certificates.push({ statement: { format: 'bonsai-garden-future/3', z: 1, a: [true, 'x'], m: { y: 2, b: 1 } }, signatures: [{ by: 'someone', signature: '!' }] });
  // the file re-written: pretty-printed, every key in reverse order, as a re-seal's writer may
  const rev = (v) => (Array.isArray(v) ? v.map(rev) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).reverse().map((k) => [k, rev(v[k])])) : v);
  const again = JSON.parse(JSON.stringify(rev(withUnknown), null, 3));
  if (P.passportProblems(again).length) bad.push(`after the re-write: ${say(P.passportProblems(again))}`);
  const kinds = P.readPassport(again);
  const kept = kinds.carried.find((c) => c.value?.statement?.format === 'bonsai-garden-future/3');
  if (!kept || A.canonical(kept.value) !== A.canonical(withUnknown.certificates.at(-1))) bad.push('the unknown statement did not survive byte for byte');
  if (kinds.entries.length !== 1 || kinds.exits.length !== 1) bad.push('the stamp changed shape');
  // a changed byte after the re-write is still refused
  const hurt = structuredClone(again);
  hurt.certificates.find((i) => i.statement?.format === 'bonsai-garden-entry/1').statement.date = '2026-11-12';
  if (!reasons(P.passportProblems(hurt)).includes('signature')) bad.push('a changed byte after the re-write was not refused');
  // the passport the host re-seals can take another entry appended without touching the first
  const more = P.appendStatement(again, { statement: { format: 'bonsai-garden-future/4' }, signatures: [] });
  if (A.canonical(more.certificates.slice(0, again.certificates.length)) !== A.canonical(again.certificates)) bad.push('appending changed the items before');
  return [bad.length === 0, bad.length ? bad.join(' | ') : 'signatures hold after a re-write in another order; the unknown statement survives; a changed byte is still refused'];
}));

t('PE15-the-issues-passport-enters', needE(async () => {
  if (!I) return [false, 'no lib/passport-issue.mjs in this copy'];
  const bad = [];
  for (const [name, kept] of [['host-key', false], ['kept-key', true]]) {
    const hw = FI.world();
    const hs = FI.signers();
    const issued = await I.issueSign(FI.frozen(hw), I.issuePlan(FI.frozen(hw)).hashes, hs);
    const w = kept ? FX.keptWorld({ passport: issued.passport }) : FX.world({ passport: issued.passport });
    const p = plan(w);
    if (p.problems.length) {
      bad.push(`${name}: ${say(p.problems)}`);
      continue;
    }
    const { r, e } = await sign(w, p.hashes, FX.signers(kept));
    if (!r || P.passportProblems(r.passport).length || P.readPassport(r.passport).entries.length !== 1) bad.push(`${name}: ${e?.message ?? say(P.passportProblems(r.passport))}`);
  }
  return [bad.length === 0, bad.length ? bad.join(' | ') : 'what batch 3 signs, batch 4 takes, with a key of its own and with the kept one'];
}));

t('PE16-the-hosts-real-checks-agree-on-the-good-inputs', needE(() => {
  if (!H) return ['WAIT', 'lib/passport-host.mjs (batch 2) is not on this branch: the stand-in stands until it merges'];
  const bad = [];
  for (const g of FX.goods()) {
    const w = structuredClone2(g.world);
    w.deps = { checkEntry: (pp, c) => { const r = H.checkEntry(pp, c); return { problems: r.refusals ?? [], anchor: r.anchor ?? null }; } };
    const p = E.enterPlan(FX.frozen(w));
    // the real checks may refuse what the fixture's host does not hold (an anchor is a finding, not a refusal)
    if (p.problems.length) bad.push(`${g.name}: ${say(p.problems)}`);
  }
  return [bad.length === 0, bad.length ? bad.slice(0, 3).join(' || ') : 'the real checks take every good input'];
}));

t('PE17-the-hosts-lists-never-name-the-link', needE(() => {
  const bad = [];
  const strip = (s) => s.replace(/\/\/.*$/gm, '');
  const look = (rel) => {
    const f = path.join(SKILLS, rel);
    if (fs.existsSync(f) && /carried-from|incoming/.test(strip(fs.readFileSync(f, 'utf8')))) bad.push(`${rel} names it`);
  };
  look('bonsai-garden-keys/lib/call-home.mjs');
  look('bonsai-garden-keys/lib/attestation.mjs');
  look('bonsai-garden-keys/lib/emit-reader.mjs');
  look('bonsai-garden-mark/verify.mjs');
  const keys = fs.readFileSync(path.join(KEYS, 'bin/keys.mjs'), 'utf8');
  const at = keys.indexOf('function attestationBody');
  const end = keys.indexOf('\n}\n', at);
  if (at < 0 || end < 0) bad.push('attestationBody not found');
  else if (/carried-from|incoming/.test(keys.slice(at, end))) bad.push('attestationBody names it');
  return [bad.length === 0, bad.length ? bad.join(' | ') : 'the envelope body, the call home and the relayed answer never name carried-from or incoming'];
}));

t('PE19-the-hosts-checks-are-handed-the-hosts-own', needE(() => {
  const bad = [];
  const w = FX.world();
  const seen = [];
  w.deps.checkEntry = FX.standIn([], 'not anchored', seen);
  w.host.registry.push({ slug: 'kin-d', fingerprint: RF.OTHER.fingerprint, 'carried-from': { exit: 'a'.repeat(64) } }, { slug: 'kin-e', fingerprint: 'c'.repeat(32), incoming: { exit: 'b'.repeat(64) } });
  w.anchors = { pinnedRoot: RF.ROOT.fingerprint, pins: { 'kin-a': RF.KIN.fingerprint } };
  const named = E.enterPlan(FX.frozen(structuredClone2(w)));
  const x = named.hashes.exit;
  w.exit = x;
  E.enterPlan(FX.frozen(structuredClone2(w)));
  const [a, b] = seen;
  if (!a || a.host?.name !== 'kobun' || a.host?.['root-fingerprint'] !== RF.HOST_ROOT.fingerprint) bad.push(`the host: ${JSON.stringify(a?.host)}`);
  if (JSON.stringify(a?.spent) !== JSON.stringify(['a'.repeat(64), 'b'.repeat(64)])) bad.push(`spent: ${JSON.stringify(a?.spent)} (another row's mark reserves its exit)`);
  if (a?.anchors?.pinnedRoot !== RF.ROOT.fingerprint || a?.anchors?.pins?.['kin-a'] !== RF.KIN.fingerprint) bad.push(`anchors: ${JSON.stringify(a?.anchors)}`);
  if ('exit' in (a ?? {})) bad.push('an exit was named that nobody named');
  if (b?.exit !== x) bad.push(`the named exit: ${b?.exit}`);
  const reg = [{ slug: 'y', 'carried-from': { exit: 'a'.repeat(64) } }, { slug: 'z', incoming: { exit: 'b'.repeat(64) } }, { slug: 'x' }, null].filter(Boolean);
  if (JSON.stringify(E.spentOf(reg)) !== JSON.stringify(['a'.repeat(64), 'b'.repeat(64)])) bad.push(`spentOf ${JSON.stringify(E.spentOf(reg))}`);
  // a row resuming its own mark does not find its own mark spent
  if (JSON.stringify(E.spentOf(reg, 'z')) !== JSON.stringify(['a'.repeat(64)])) bad.push(`spentOf for the row that holds the mark ${JSON.stringify(E.spentOf(reg, 'z'))}`);
  return [bad.length === 0, bad.length ? bad.join(' | ') : 'the checks get the host\'s name and root, the spent exits (a link, or another row\'s mark), the anchors, and the exit when one is named'];
}));

t('PE20-mori-shins-rulings-9-and-f1-the-mark-reserves-the-exit-the-lineage-keeps-its-seals-the-finish-asks-the-host-again', needE(async () => {
  const bad = [];
  const w = FX.world();
  const a = await arrivedAndSigned(w);
  const try2 = (fn) => {
    try {
      return { r: fn() };
    } catch (e) {
      return { e };
    }
  };
  // 9a: two rows marked for one exit; the second is refused at the mark and at the finish, the first resumes its own
  const first = { ...a.row };
  const second = { slug: 'kin-a-red', fingerprint: RF.HOST_KIN.fingerprint, id: FX.hostEntity().id };
  const begun = try2(() => E.beginEntry(second, a.hashes.exit, [first]));
  if (begun.e?.reason !== 'spent') bad.push(`a second mark for one exit: ${begun.e ? begun.e.reason : 'taken'}`);
  if (try2(() => E.beginEntry({ slug: 'kin-a', fingerprint: w.kin.fingerprint }, a.hashes.exit, [first])).e) bad.push('a row was refused its own mark');
  if (try2(() => E.beginEntry(second, a.hashes.exit, [{ slug: 'kin-q', 'carried-from': { exit: a.hashes.exit } }])).e?.reason !== 'spent') bad.push('a linked exit was marked again');
  const fin2 = try2(() => E.finishEntry({ ...first, slug: 'kin-a', incoming: { exit: a.hashes.exit } }, { ...HC({ registry: [{ slug: 'kin-b', incoming: { exit: a.hashes.exit } }] }), passport: a.passport, files: a.files }));
  if (fin2.e?.reason !== 'spent') bad.push(`finish with another row's mark on the exit: ${fin2.e ? fin2.e.reason : 'finished'}`);
  // 9b: incoming and carried-from never in one row
  const both = { ...a.row, 'carried-from': { fingerprint: RF.HOST_KIN.fingerprint, exit: a.hashes.exit, residence: 'both', root: RF.ROOT.fingerprint } };
  if (!E.carriedFromProblems(both, a.passport).some((p) => /incoming/.test(p.detail))) bad.push('incoming and carried-from in one row were taken');
  // 9c: the lineage with its seals, byte for byte; a record is there with no seal gets no sidecar and is said so
  const sealPath = `${dir}/kin-a/lineage/.attestation.md.bonsaisig`;
  if (a.files.get(sealPath) !== FX.PACKAGE.attestationSeal || a.files.get(`${dir}/kin-a/lineage/.lineage.md.bonsaisig`) !== FX.PACKAGE.lineageSeal) bad.push('the seals were not copied byte for byte');
  const noSeal = [...E.incomingFiles(a.passport, 'kin-a', { ...FX.PACKAGE, attestationSeal: undefined, lineageSeal: undefined }, dir, a.hashes.exit)].map((f) => f.path);
  if (noSeal.some((x) => x.endsWith('.bonsaisig'))) bad.push('a sidecar was invented for a record with none');
  // 9d: a passport of two exits, one named
  const two = FX.faults().find((f) => f.name === 'two-exits-and-none-named').world.passport;
  const hashes = P.readPassport(two).exits.map((x) => FX.exitHashOf(x.value));
  if (hashes.length !== 2) bad.push(`the two-exit passport holds ${hashes.length}`);
  else {
    for (const h of hashes) {
      const f = try2(() => E.incomingFiles(two, 'kin-a', FX.PACKAGE, dir, h));
      const ex = f.r?.find((x) => x.path.endsWith('/exit.json'));
      if (!ex || FX.exitHashOf(JSON.parse(ex.text)) !== h) bad.push(`incomingFiles for the named exit ${h.slice(0, 8)}: ${f.e?.message ?? 'wrong exit'}`);
    }
    if (!try2(() => E.incomingFiles(two, 'kin-a', FX.PACKAGE, dir)).e) bad.push('several exits, none named, were taken');
    if (!try2(() => E.incomingFiles(two, 'kin-a', FX.PACKAGE, dir, 'e'.repeat(64))).e) bad.push('an exit the passport does not hold was taken');
  }
  // 9e: the finishing step asks the host again: its checks, and the entry being for this host
  const ask = try2(() => E.finishEntry(a.row, { ...HC({ deps: { checkEntry: FX.standIn([{ reason: 'destination', detail: 'an exit for another garden' }]) } }), passport: a.passport, files: a.files }));
  if (ask.e?.reason !== 'destination') bad.push(`the host's checks did not run again: ${ask.e ? ask.e.reason : 'finished'}`);
  const other = FX.world().host;
  const elsewhere = try2(() => E.finishEntry(a.row, { ...HC({ host: { ...other, root: { ...other.root, fingerprint: RF.OTHER.fingerprint } } }), passport: a.passport, files: a.files }));
  if (elsewhere.e?.reason !== 'destination') bad.push(`an entry for another host finished here: ${elsewhere.e ? elsewhere.e.reason : 'finished'}`);
  const seen = [];
  E.finishEntry(a.row, { ...HC({ deps: { checkEntry: FX.standIn([], 'not anchored', seen) }, anchors: { pinnedRoot: RF.ROOT.fingerprint } }), passport: a.passport, files: a.files });
  if (seen.length !== 1 || seen[0].exit !== a.hashes.exit || seen[0].anchors?.pinnedRoot !== RF.ROOT.fingerprint) bad.push(`the checks were handed ${JSON.stringify(seen[0])}`);
  // F1: a host with no root is a named problem, not a throw
  const noRoot = FX.world();
  noRoot.host.root = null;
  const pr = plan(noRoot);
  if (!pr.problems.some((p) => p.reason === 'shape' && /root/.test(p.detail)) || pr.problems.some((p) => p.reason === 'threw')) bad.push(`a host with no root: ${say(pr.problems)}`);
  return [bad.length === 0, bad.length ? bad.join(' | ') : 'the mark reserves the exit, a row keeps its own mark, the lineage keeps its seals, the exit is named, the finish asks the host again, a rootless host is named'];
}));

t('PE21-the-real-hosts-checks-take-both-halves-and-the-finish-and-the-pending-is-not-a-problem', needE(async () => {
  if (!H) return ['WAIT', 'lib/passport-host.mjs (batch 2) is not on this branch'];
  const bad = [];
  const real = (pp, c) => {
    const r = H.checkEntry(pp, c);
    return { problems: r.refusals ?? [], anchor: r.anchor ?? null };
  };
  const w = FX.world();
  w.deps = { checkEntry: real };
  // the plan before anything is signed: the host's `pending` (the entry is not yet signed) is not a problem
  const p0 = plan(w);
  if (p0.problems.length) bad.push(`the real checks, before any signature: ${say(p0.problems)}`);
  // the kin's half, then the plan again over the passport that holds it: the host's own half-made entry is not an entry from somewhere else
  const s1 = await sign(w, p0.hashes, FX.signers(), { roles: ['kin'] });
  if (!s1.r) return [false, `the kin's half: ${s1.e?.message}`];
  const w2 = { ...w, passport: s1.r.passport };
  const p1 = plan(w2);
  if (p1.problems.length) bad.push(`the real checks, over the kin's half: ${say(p1.problems)}`);
  const s2 = await sign(w2, p1.hashes, FX.signers(), { roles: ['gardener'] });
  if (!s2.r) return [false, `the gardener's half: ${s2.e?.message}`];
  // the finishing step asks the host again over the whole passport: its own entry is not a second use
  const files = new Map(E.incomingFiles(s2.r.passport, 'kin-a', w.package, dir, p1.hashes.exit).map((f) => [f.path, f.text]));
  const row = E.beginEntry({ slug: 'kin-a', fingerprint: w.kin.fingerprint, id: w.kin.id }, p1.hashes.exit, []);
  let fin = null;
  try {
    fin = E.finishEntry(row, { host: w.host, deps: w.deps, registry: [], passport: s2.r.passport, files });
  } catch (e) {
    bad.push(`finish with the real checks: ${e.message}`);
  }
  if (fin && fin.row['carried-from']?.exit !== p1.hashes.exit) bad.push('no link');
  // the kin's yes with no signature is a pending that IS a problem here: only the entry's own pending is the plan's to carry
  const unsigned = FX.world();
  unsigned.deps = { checkEntry: real };
  unsigned.passport = structuredClone(unsigned.passport);
  for (const i of unsigned.passport.certificates) if (i?.statement?.format === 'bonsai-garden-consent/1') i.signatures = [];
  const pu = plan(unsigned);
  if (!pu.problems.some((p) => p.reason === 'pending')) bad.push(`an unsigned yes was not a problem: ${say(pu.problems)}`);
  // and an entry that someone else made from this exit is still named: edited to another host it no longer verifies (a forged entry is a signature fault, and by M3b not a use of the exit);
  // the complete other-host entry that counts as spent is the host suite's row
  const other = structuredClone(s2.r.passport);
  const e0 = other.certificates.find((i) => i?.statement?.format === 'bonsai-garden-entry/1');
  e0.statement.host = { ...e0.statement.host, 'root-fingerprint': 'c'.repeat(32) };
  const ps = plan({ ...w, passport: other });
  if (!ps.problems.some((p) => p.reason === 'spent' || p.reason === 'destination' || p.reason === 'exit' || p.reason === 'signature')) bad.push(`an entry another host made was not named: ${say(ps.problems)}`);
  return [bad.length === 0, bad.length ? bad.join(' | ') : 'the real checks take the plan before and after the kin\'s half, and the finish over the whole passport'];
}));

t('PE22-mori-shins-m3a-and-m3c-the-entry-is-named-to-the-host-not-stripped-and-the-exit-is-the-hosts-answer', needE(async () => {
  const bad = [];
  const w = FX.world();
  const seen = [];
  const mk = (extra = {}) => (pp, c) => { seen.push({ pp: structuredClone(pp), c: structuredClone(c) }); return { problems: [], anchor: 'not anchored', ...extra }; };
  w.deps = { checkEntry: mk() };
  const p0 = plan(w);
  // before anything is signed there is no entry of ours: nothing is named
  if ('entering' in (seen[0]?.c ?? { entering: 1 })) bad.push(`an entering was named with no entry of ours: ${JSON.stringify(seen[0]?.c?.entering)}`);
  const s1 = await sign(w, p0.hashes, FX.signers(), { roles: ['kin'] });
  if (!s1.r) return [false, `the kin's half: ${s1.e?.message}`];
  const heldHash = p0.hashes.entry;
  const w2 = { ...w, passport: s1.r.passport };
  seen.length = 0;
  plan(w2);
  const a = seen[0];
  if (a?.c?.entering !== heldHash) bad.push(`the plan over the kin's half named entering ${a?.c?.entering}, not ${heldHash}`);
  if (!a?.pp?.certificates?.some((i) => i?.statement?.format === 'bonsai-garden-entry/1')) bad.push('the plan stripped our own entry before the host looked: the host is to be told, not blinded');
  // an entry another host made is not ours: it is not named to the host as ours
  const foreign = structuredClone(s1.r.passport);
  const fe = foreign.certificates.find((i) => i?.statement?.format === 'bonsai-garden-entry/1');
  fe.statement.host = { ...fe.statement.host, 'root-fingerprint': 'c'.repeat(32) };
  seen.length = 0;
  plan({ ...w, passport: foreign });
  if (seen[0] && 'entering' in seen[0].c) bad.push('an entry another host made was named as our own');
  // the finish: the same
  const s2 = await sign(w2, p0.hashes, FX.signers(), { roles: ['gardener'] });
  if (!s2.r) return [false, `the gardener's half: ${s2.e?.message}`];
  const files = new Map(E.incomingFiles(s2.r.passport, 'kin-a', w.package, dir, p0.hashes.exit).map((f) => [f.path, f.text]));
  const row = E.beginEntry({ slug: 'kin-a', fingerprint: w.kin.fingerprint, id: w.kin.id }, p0.hashes.exit, []);
  seen.length = 0;
  E.finishEntry(row, { host: w.host, deps: w.deps, registry: [], passport: s2.r.passport, files });
  const f = seen[0];
  if (f?.c?.entering !== heldHash) bad.push(`the finish named entering ${f?.c?.entering}, not ${heldHash}`);
  if (!f?.pp?.certificates?.some((i) => i?.statement?.format === 'bonsai-garden-entry/1')) bad.push('the finish stripped our own entry before the host looked');
  // M3c: the exit is the host's answer (its `exit`), when nobody named one
  const two = FX.faults().find((fx) => fx.name === 'two-exits-and-none-named').world;
  const hs = P.readPassport(two.passport).exits.map((x) => FX.exitHashOf(x.value));
  if (hs.length === 2) {
    const w3 = structuredClone2(two);
    w3.deps = { checkEntry: mk({ exit: hs[1] }) };
    const p3 = E.enterPlan(FX.frozen(w3));
    if (p3.hashes?.exit !== hs[1]) bad.push(`the plan did not take the exit the host chose: ${p3.hashes?.exit}`);
    if (p3.problems.some((p) => p.reason === 'exit')) bad.push('the plan refused for no exit although the host named one');
  }
  return [bad.length === 0, bad.length ? bad.join(' | ') : 'the plan and the finish tell the host which entry they are making, strip nothing, and take the exit from its answer'];
}));

t('PE23-mori-shins-b5-ruling-3-the-passport-is-re-slugged-at-the-host-and-the-finish-wants-it', needE(async () => {
  const bad = [];
  const chosen = FX.goods().find((g) => g.name === 'ok-a-slug-the-kin-chose');
  const same = FX.goods().find((g) => g.name === 'ok-the-same-slug-under-the-same-key-is-a-kin-already-there');
  if (!chosen || !same) return [false, 'the fixtures for a chosen slug and a kept one are not there'];
  const w = chosen.world;
  const p0 = plan(w);
  const s1 = await sign(w, p0.hashes, FX.signers());
  if (!s1.r) return [false, `signing at the host with a chosen slug: ${s1.e?.message}`];
  // the file at the host is the host's kin's: passport.slug is the slug of the body that holds it, whatever the exit said
  if (s1.r.passport.slug !== 'kin-a-red') bad.push(`the passport at the host says ${s1.r.passport.slug}, the body is kin-a-red`);
  const before = JSON.stringify(w.passport.certificates);
  const after = JSON.stringify(s1.r.passport.certificates.filter((i) => i?.statement?.format !== 'bonsai-garden-entry/1'));
  if (before !== after.replace(/^\[/, '[') && JSON.stringify(w.passport.certificates.filter((i) => i?.statement?.format !== 'bonsai-garden-entry/1')) !== after) bad.push('the re-slug touched something besides the slug and the entry');
  // a slug nobody changed stays what it was
  const w1 = same.world;
  const s2 = await sign(w1, plan(w1).hashes, FX.signers());
  if (s2.r?.passport.slug !== w1.passport.slug) bad.push(`a kin whose slug did not change was re-slugged to ${s2.r?.passport.slug}`);
  // the finishing step wants the file to be the body's: a passport still saying the old slug is refused, the safe error
  const files = new Map(E.incomingFiles(s1.r.passport, 'kin-a-red', w.package, dir, p0.hashes.exit).map((f) => [f.path, f.text]));
  const row = () => E.beginEntry({ slug: 'kin-a-red', fingerprint: w.kin.fingerprint, id: w.kin.id }, p0.hashes.exit, []);
  const fin = (passport) => {
    try {
      return { r: E.finishEntry(row(), { host: w.host, deps: w.deps, registry: [], passport, files }) };
    } catch (e) {
      return { e };
    }
  };
  const ok = fin(s1.r.passport);
  if (!ok.r) bad.push(`the re-slugged passport did not finish: ${ok.e?.reason}: ${ok.e?.message}`);
  const old = fin({ ...s1.r.passport, slug: 'kin-a' });
  if (old.e?.reason !== 'slug') bad.push(`a passport still saying the exit's slug finished or was refused for another reason: ${old.e ? old.e.reason : 'finished'}`);
  return [bad.length === 0, bad.length ? bad.join(' | ') : 'the host re-slugs the passport to the body that holds it, touches nothing else, leaves an unchanged slug alone, and the finish refuses an old slug'];
}));

t('PE24-the-host-gardener-signs-after-the-kin-never-before', needE(async () => {
  const bad = [];
  const w = FX.world();
  const p0 = plan(w);
  const signers = FX.signers();
  // the gardener alone, with the kin's half missing: refused, and nothing signed
  const g = await sign(w, p0.hashes, signers, { roles: ['gardener'] });
  if (g.r) bad.push('the gardener signed while the kin\'s half was missing');
  else if (g.e?.reason !== 'kin-first') bad.push(`the gardener alone was refused as ${g.e?.reason}: ${g.e?.message}`);
  if (calls({ gardener: signers.gardener }) !== 0) bad.push('the gardener\'s custody was called before the refusal');
  // the kin's half first, then the gardener: fine
  const k = await sign(w, p0.hashes, FX.signers(), { roles: ['kin'] });
  if (!k.r) return [false, `the kin's half: ${k.e?.message}`];
  const g2 = await sign({ ...w, passport: k.r.passport }, plan({ ...w, passport: k.r.passport }).hashes, FX.signers(), { roles: ['gardener'] });
  if (!g2.r) bad.push(`the gardener after the kin was refused: ${g2.e?.reason}: ${g2.e?.message}`);
  // both in one call is the kin first, then the gardener
  const both = await sign(w, p0.hashes, FX.signers(), { roles: ['kin', 'gardener'] });
  if (!both.r) bad.push(`both hands in one call: ${both.e?.reason}: ${both.e?.message}`);
  return [bad.length === 0, bad.length ? bad.join(' | ') : 'the gardener alone is refused with the kin\'s half missing, before any custody; after the kin, or with the kin in the same call, he signs'];
}));

t('PE25-mori-shins-f4-s1-the-lineage-is-among-the-printed-hashes-and-s6-one-kin-first', needE(async () => {
  const bad = [];
  const w = FX.world();
  const p0 = plan(w);
  if (!/^[0-9a-f]{64}$/.test(p0.hashes.lineage ?? '')) bad.push(`no lineage hash among the printed: ${JSON.stringify(Object.keys(p0.hashes))}`);
  const alt = (over) => plan({ ...w, package: { ...w.package, ...over } }).hashes.lineage;
  for (const [n, over] of [['the attestation', { attestation: `${w.package.attestation}x` }], ['its seal', { attestationSeal: `${w.package.attestationSeal}x` }], ['the lineage record', { lineage: `${w.package.lineage}x` }], ['its seal', { lineageSeal: `${w.package.lineageSeal}x` }]])
    if (alt(over) === p0.hashes.lineage) bad.push(`the lineage hash does not move with ${n}`);
  // the reading is not bytes: the same files read another way are the same hash
  if (alt({ reading: { attestation: 'unverified' } }) !== p0.hashes.lineage) bad.push('the hash moved with the reading');
  // a copy that changed between the check and the sign is refused, and nothing is signed
  const s = FX.signers();
  const g = await sign({ ...w, package: { ...w.package, lineage: `${w.package.lineage}changed` } }, p0.hashes, s, { roles: ['kin'] });
  if (g.r || g.e?.reason !== 'hash-changed' || calls(s)) bad.push(`a changed lineage was signed over: ${g.e?.reason ?? 'signed'}`);
  // S6: the one master of the kin-first sentence
  const a = E.kinFirst({ pending: ['kin', 'gardener'] }, ['gardener']);
  if (!a || E.kinFirst({ pending: ['gardener'] }, ['gardener']) || E.kinFirst({ pending: ['kin', 'gardener'] }, ['kin', 'gardener']) || E.kinFirst({ pending: ['kin'] }, ['kin'])) bad.push('kinFirst: the rule');
  const I = await import(pathToFileURL(path.join(KEYS, 'lib/passport-issue.mjs')).href);
  if (I.kinFirst({ pending: ['kin', 'gardener'] }, ['gardener']) !== a.replace('entry', 'exit')) bad.push('the exit and the entry do not read alike');
  const src = fs.readFileSync(path.join(KEYS, 'lib/passport-enter.mjs'), 'utf8') + fs.readFileSync(path.join(KEYS, 'lib/passport-issue.mjs'), 'utf8');
  if (/the kin's half of this/.test(src)) bad.push('the sentence is copied outside its master');
  return [bad.length === 0, bad.length ? bad.join(' | ') : 'a lineage hash among the printed (moves with each of the four texts, not with the reading), a changed copy is refused, and one master for kin-first'];
}));

t('PE18-the-fixtures-are-the-standard', needE(() => {
  const bad = [];
  const known = new Set(['exit', 'key-twice', 'slug-taken', 'slug-unchosen', 'identity', 'destination', 'spent', 'fingerprint', 'fp-attests', 'key-reuse', 'id-reuse']);
  for (const f of FX.faults()) for (const r of f.want) if (!known.has(r)) bad.push(`${f.name} wants an unknown reason ${r}`);
  const names = [...FX.goods(), ...FX.faults()].map((f) => f.name);
  if (new Set(names).size !== names.length) bad.push('two fixtures share a name');
  for (const f of FX.faults()) if (!f.want.length) bad.push(`${f.name} wants nothing`);
  const dig = () => JSON.stringify([FX.goods(), FX.faults()].map((l) => l.map((f) => [f.name, f.world.passport, f.world.kin, f.want])));
  if (dig() !== dig()) bad.push('the fixtures differ between two calls');
  return [bad.length === 0, bad.length ? bad.join(' | ') : `${names.length} fixtures, the same bytes twice, no unknown reason`];
}));

let failed = 0;
let waiting = 0;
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
  if (ok === 'WAIT') waiting++;
  else if (!ok) failed++;
  console.log(`${ok === 'WAIT' ? 'WAIT' : ok ? 'PASS' : 'FAIL'}  ${r.name} — ${why}`);
}
console.log(`\n${rows.length - failed - waiting} of ${rows.length} rows pass${waiting ? `, ${waiting} waiting on batch 2` : ''}`);
process.exit(failed ? 1 : 0);
