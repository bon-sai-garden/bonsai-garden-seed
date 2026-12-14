// ---
// id: 01M6Z6NZVYKEHPJNGFGZPKD93A
// title: `--keys bundle` reading a vouch, red first: the vouch's reader whole, the pin by root fingerprint, the seal's key the vouch's kin
// type: script
// tended-by: baisai
// created: 2026-11-09
// updated: 2026-11-09
// ---
//
// test-bundle-vouch.mjs — spec-passport.md 0.2.3 §5.2 (the third bullet), batch 5b of Mori-shin's build order: the VERIFIER half. A package of a kin whose passport holds an open exit carries
// `identity/garden-vouch.json` and no key list (batch 5). A host that wakes it under `--keys bundle` must be able to read it: today `loadBundle` knows one file, the envelope, and answers
// `no-bundle` to a package that carries the vouch. These rows are the lib's boundary (`loadBundle`, `keyFor` of bonsai-garden-sign/lib/bundle-keys.mjs), called with a vouch and a home that
// holds (or lacks) a pin; no gate, no seal, no network, no clock. The builder's half, and the whole wake (`verify-manifest.mjs --keys bundle` on a built package), are test_passport_package.py's BP20.
//
//   BV0  control: a package with neither file is `no-bundle`, as before
//   BV1  a vouch the reader takes, and the pin by ROOT fingerprint (`~/.bonsai-garden/pins/<root-fp32>.json`, `{ root, pins: { <slug>: <fp32> } }`): the key is the kin's, the pin file is named by the root
//   BV2  the pin: none, none for the slug, another fingerprint, a file named by a garden ULID (P5's way: the vouch carries no ULID, and a 26-character name is never a 32-character one) are refused,
//        by the words `bundle-untrusted` / `pin-mismatch`; a vouch that says lab-preview is no pin
//   BV3  the seal's key must be the vouch's KIN (§5.2): the gardener's key and the root's are in the vouch and are not the kin, a stranger's is not in it: each `bundle-key-absent`, even under a pin that names it
//   BV4  the vouch's reader whole (§2.1, "the same function and no copy of it"): every vouch in batch 1's fixtures is taken exactly when `vouchProblems` takes it, and a refused one is `vouch-refused`
//        with the reader's own row in the message, before any pin is asked
//   BV5  a package that carries BOTH an envelope and a vouch is `bundle-ambiguous`: the builder never writes both (`list-travels`), and a verifier does not choose
//   BV6  (M1, Mori-shin's R-red) the vouch reader must not throw: a vouch FILE of `null`, `"x"`, `0` or `[]` is `vouch-refused`, naming the reader's `shape` row, and a file that is there and is not JSON is
//        `vouch-refused` too (it is not `no-bundle`: the file is present). A crash in the wake is an unnamed refusal and a stack trace where a word belongs
//   BV8  (5b, the fixture hook, Mori-shin's R-red 5) BONSAI_FIXTURE_KIN_SALT and BONSAI_GATE_TEST_MASTER_SALT: BOTH or NEITHER. Exactly one set throws at import, naming the other; neither is the
//        throwaway kin every existing row has; both is the kin the gate's test master derives
//   BV9  test support only: no file of the keys or sign skill's lib or bin names either variable, and the kin's salt is named by no file outside the tests and fixtures (a grep over the skill folders)
//   BV7  (M2) the pin file's NAME and BODY agree: a file named `<root-fp>.json` whose `root` says another root, has none, or is shaped the other way (`garden`, P5's) is `bundle-untrusted`, never a pin for this root
//
// The refusal words `vouch-refused` and `bundle-ambiguous` are this batch's to propose (the existing five are bundle-keys.mjs's own); Mori-shin: wrong, or red ok.
//
//   node skills/bonsai-garden-keys/test-bundle-vouch.mjs [--only BV1,BV3]
//   PASSPORT_TEST_SKILLS=<a skills dir> node …   the same rows against another copy of the skills (red first; the mutants)

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILLS = process.env.PASSPORT_TEST_SKILLS ? path.resolve(process.env.PASSPORT_TEST_SKILLS) : path.dirname(HERE);
const argv = process.argv.slice(2);
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;
const at = (skill, rel) => pathToFileURL(path.join(SKILLS, skill, rel)).href;
const B = await import(at('bonsai-garden-sign', 'lib/bundle-keys.mjs'));
const P = await import(at('bonsai-garden-keys', 'lib/passport.mjs'));
const F = await import(at('bonsai-garden-keys', 'fixtures-passport.mjs'));

const VOUCH_FILE = 'identity/garden-vouch.json';
const ENVELOPE_FILE = 'identity/garden-attestation.json';
const SLUG = 'kin-a';
const rows = [];
const t = (name, fn) => rows.push({ name, fn });
const hex = (b64) => Buffer.from(b64, 'base64').toString('hex');

/** A package folder holding the named files (path → text), and a home holding the pin files (path under ~/.bonsai-garden/pins → JSON). Throwaway. */
function seat(files, pins = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bv-'));
  const pkg = path.join(dir, 'pkg');
  const home = path.join(dir, 'home');
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(pkg, rel)), { recursive: true });
    fs.writeFileSync(path.join(pkg, rel), text);
  }
  fs.mkdirSync(path.join(home, '.bonsai-garden', 'pins'), { recursive: true });
  for (const [name, obj] of Object.entries(pins)) fs.writeFileSync(path.join(home, '.bonsai-garden', 'pins', name), JSON.stringify(obj));
  return { pkg, home, dir };
}
const vouchText = (v) => `${JSON.stringify(v, null, 2)}\n`;
/** The call under test, as the verifier makes it: load, then ask for the seal's key. Returns { ok, status, message, key, bundle }. */
function wake(seatObj, { signer = SLUG, fp = F.KIN.fingerprint } = {}) {
  let bundle;
  try {
    bundle = B.loadBundle(seatObj.pkg);
  } catch (e) {
    return { ok: false, status: e.bundleStatus ?? `threw:${e.name}`, message: e.message, stage: 'load' };
  }
  try {
    const key = B.keyFor(bundle, { signer, fp, home: seatObj.home });
    return { ok: true, key, bundle };
  } catch (e) {
    return { ok: false, status: e.bundleStatus ?? `threw:${e.name}`, message: e.message, stage: 'key', bundle };
  }
}
const pinFile = (rootFp) => `${rootFp}.json`;
const pinBody = (rootFp, slug, fp) => ({ root: rootFp, pins: { [slug]: fp } });
const V = F.vouch();
const ROOT_FP = F.ROOT.fingerprint;

// BV0 is also the ORIGIN form's answer (M6, Mori-shin): a package of the origin form carries neither file (the exit rides inside passport.json, the origin's own garden holds the list), so
// `--keys bundle` says `no-bundle`; such a package is woken under the published keys or the host gardener's pin of the key, never under the bundle route.
t('BV0 control: a package with neither a vouch nor an envelope is `no-bundle`', () => {
  const s = seat({ 'README.md': 'x\n' });
  const r = wake(s);
  return [r.ok === false && r.status === 'no-bundle', `${r.status}: ${r.message ?? ''}`.slice(0, 200)];
});

t('BV1 a vouch the reader takes, under the pin by root fingerprint: the key is the kin\'s, and the pin file is the root\'s', () => {
  const s = seat({ [VOUCH_FILE]: vouchText(V) }, { [pinFile(ROOT_FP)]: pinBody(ROOT_FP, SLUG, F.KIN.fingerprint) });
  const r = wake(s);
  if (!r.ok) return [false, `${r.stage}: ${r.status}: ${(r.message ?? '').slice(0, 220)}`];
  const k = r.key;
  const named = typeof k.pinsFile === 'string' && k.pinsFile.endsWith(path.join('pins', pinFile(ROOT_FP)));
  return [k.publicKeyHex === hex(F.KIN.b64) && k.fingerprint === F.KIN.fingerprint && named && /^[0-9a-f]{32}$/.test(ROOT_FP), `key ${k.publicKeyHex?.slice(0, 12)}…, fingerprint ${k.fingerprint?.slice(0, 12)}…, pins file ${k.pinsFile}`];
});

t('BV2 the pin: none for the root, none for the slug, another fingerprint, a file named by a ULID, and lab-preview as a pin: each refused by its own word', () => {
  const bad = [];
  const ulid = '01M6Z6P00MVNZAGCZFF999MDXX'; // a garden id as P5's pin file is named by (made with core's generator; a 26-character name)
  const cases = [
    ['no pin file for the root', {}, 'bundle-untrusted'],
    ['a pin file for the root that names another slug', { [pinFile(ROOT_FP)]: pinBody(ROOT_FP, 'someone-else', F.KIN.fingerprint) }, 'bundle-untrusted'],
    ['a pin that names another fingerprint', { [pinFile(ROOT_FP)]: pinBody(ROOT_FP, SLUG, F.OTHER.fingerprint) }, 'pin-mismatch'],
    ['the pin in a file named by a garden ULID (P5\'s way)', { [`${ulid}.json`]: { garden: ulid, pins: { [SLUG]: F.KIN.fingerprint } } }, 'bundle-untrusted'],
  ];
  for (const [label, pins, want] of cases) {
    const r = wake(seat({ [VOUCH_FILE]: vouchText(V) }, pins));
    if (r.ok || r.status !== want) bad.push(`${label}: ${r.ok ? 'taken' : r.status}, want ${want}`);
  }
  // the fixtures' vouch says lab-preview: true; on this route that is no pin, and the answer says so
  const r = wake(seat({ [VOUCH_FILE]: vouchText(V) }));
  if (r.ok || r.status !== 'bundle-untrusted' || !/lab-preview/.test(r.message ?? '')) bad.push(`lab-preview: ${r.ok ? 'taken' : r.status} ${(r.message ?? '').slice(0, 120)}`);
  return [bad.length === 0, bad.join(' | ') || '5 refusals, each by its own word'];
});

t('BV3 the seal\'s key must be the vouch\'s KIN: the gardener\'s, the root\'s and a stranger\'s are each `bundle-key-absent`, even under a pin that names them', () => {
  const bad = [];
  for (const [label, k] of [['the gardener', F.GARDENER], ['the root', F.ROOT], ['a stranger', F.OTHER]]) {
    const s = seat({ [VOUCH_FILE]: vouchText(V) }, { [pinFile(ROOT_FP)]: pinBody(ROOT_FP, SLUG, k.fingerprint) });
    const r = wake(s, { fp: k.fingerprint });
    if (r.ok || r.status !== 'bundle-key-absent') bad.push(`${label}: ${r.ok ? 'taken as the kin' : r.status}`);
  }
  return [bad.length === 0, bad.join(' | ') || 'the three refused'];
});

t('BV4 the vouch\'s reader whole: every vouch of batch 1\'s fixtures is taken exactly when `vouchProblems` takes it; a refused one is `vouch-refused`, naming the reader\'s row', () => {
  const bad = [];
  let taken = 0;
  let refused = 0;
  let examined = 0;
  for (const f of F.fixtures()) {
    const items = Array.isArray(f.passport?.certificates) ? f.passport.certificates : []; // some fixtures break the passport's own shape
    for (const c of items) {
      if (c?.format !== F.VOUCH) continue;
      examined++;
      const problems = P.vouchProblems(c);
      const kinFp = c?.body?.kin?.fingerprint;
      const rootFp = c?.body?.garden?.['root-fingerprint'];
      const pins = typeof rootFp === 'string' && /^[0-9a-f]{32}$/.test(rootFp) ? { [pinFile(rootFp)]: pinBody(rootFp, SLUG, kinFp) } : {};
      const r = wake(seat({ [VOUCH_FILE]: vouchText(c) }, pins), { fp: kinFp });
      if (problems.length === 0) {
        taken++;
        if (!r.ok) bad.push(`${f.name}: the reader takes it; the wake says ${r.status}`);
      } else {
        refused++;
        const reasons = [...new Set(problems.map((p) => p.reason))];
        if (r.ok || r.status !== 'vouch-refused' || !reasons.some((x) => (r.message ?? '').includes(x))) bad.push(`${f.name}: the reader refuses it (${reasons.join(',')}); the wake says ${r.ok ? 'taken' : `${r.status}: ${(r.message ?? '').slice(0, 80)}`}`);
      }
    }
  }
  return [bad.length === 0 && taken > 0 && refused > 0 && examined >= 20, bad.slice(0, 4).join(' | ').slice(0, 900) || `${examined} vouches examined, ${taken} taken and ${refused} refused, as the reader says`];
});

t('BV5 a package that carries BOTH an envelope and a vouch is `bundle-ambiguous`: a verifier does not choose', () => {
  const s = seat({ [VOUCH_FILE]: vouchText(V), [ENVELOPE_FILE]: '{"format":"bonsai-garden-attestation/1"}\n' }, { [pinFile(ROOT_FP)]: pinBody(ROOT_FP, SLUG, F.KIN.fingerprint) });
  const r = wake(s);
  return [r.ok === false && r.status === 'bundle-ambiguous', `${r.ok ? 'taken' : `${r.status}: ${(r.message ?? '').slice(0, 160)}`}`];
});

t('BV6 the vouch reader does not throw: `null`, a string, a number and an array are `vouch-refused` naming `shape`; a file that is there and is not JSON is `vouch-refused`, not `no-bundle`', () => {
  const bad = [];
  for (const [label, text] of [['null', 'null\n'], ['a string', '"x"\n'], ['a number', '0\n'], ['an array', '[]\n'], ['an empty object', '{}\n']]) {
    const r = wake(seat({ [VOUCH_FILE]: text }, { [pinFile(ROOT_FP)]: pinBody(ROOT_FP, SLUG, F.KIN.fingerprint) }));
    if (r.ok || r.status !== 'vouch-refused' || !/shape/.test(r.message ?? '')) bad.push(`${label}: ${r.ok ? 'taken' : r.status}${/shape/.test(r.message ?? '') ? '' : ' (no shape row)'} ${(r.message ?? '').slice(0, 80)}`);
  }
  const notJson = wake(seat({ [VOUCH_FILE]: '{ not json' }));
  if (notJson.ok || notJson.status !== 'vouch-refused') bad.push(`not JSON: ${notJson.ok ? 'taken' : notJson.status}`);
  // the master itself, called straight: the same first line (the emitted copy is held equal by test-reader-emitted.mjs)
  for (const v of [null, 'x', 0, []]) {
    let rows_;
    try {
      rows_ = P.vouchProblems(v);
    } catch (e) {
      bad.push(`the master threw on ${JSON.stringify(v)}: ${e.message.split('\n')[0]}`);
      continue;
    }
    if (!(rows_.length === 1 && rows_[0].reason === 'shape')) bad.push(`the master on ${JSON.stringify(v)}: ${JSON.stringify(rows_.map((x) => x.reason))}`);
  }
  return [bad.length === 0, bad.join(' | ') || 'null, a string, a number, an array and {} are vouch-refused (shape); not JSON is vouch-refused; the master answers a shape row'];
});

t('BV7 the pin file\'s name and body agree: another root in the body, no root, the garden-id shape, and both together are each `bundle-untrusted`; the right file is taken', () => {
  const bad = [];
  const other = F.OTHER.fingerprint; // 32 hex that is not this root
  const cases = [
    ['a file named for this root whose `root` is another root', { root: other, pins: { [SLUG]: F.KIN.fingerprint } }],
    ['a file named for this root with no `root`', { pins: { [SLUG]: F.KIN.fingerprint } }],
    ['a file named for this root shaped the P5 way (`garden`)', { garden: '01M6Z6P00MVNZAGCZFF999MDXX', pins: { [SLUG]: F.KIN.fingerprint } }],
    ['a file named for this root with both `root` and `garden`', { root: ROOT_FP, garden: '01M6Z6P00MVNZAGCZFF999MDXX', pins: { [SLUG]: F.KIN.fingerprint } }],
    ['a file named for this root whose `root` is not a string', { root: 7, pins: { [SLUG]: F.KIN.fingerprint } }],
  ];
  for (const [label, body] of cases) {
    const r = wake(seat({ [VOUCH_FILE]: vouchText(V) }, { [pinFile(ROOT_FP)]: body }));
    if (r.ok || r.status !== 'bundle-untrusted') bad.push(`${label}: ${r.ok ? 'taken as a pin' : r.status}`);
  }
  const good = wake(seat({ [VOUCH_FILE]: vouchText(V) }, { [pinFile(ROOT_FP)]: pinBody(ROOT_FP, SLUG, F.KIN.fingerprint) }));
  if (!good.ok) bad.push(`the control, the right file, is ${good.status}`);
  return [bad.length === 0, bad.join(' | ') || '5 pin files whose name and body disagree refused; the right one taken'];
});


t('BV8 the fixture hook is both-or-neither: one variable alone throws at import, naming the other; neither is the throwaway kin; both is the kin the gate\'s test master derives', () => {
  const bad = [];
  const url = at('bonsai-garden-keys', 'fixtures-passport.mjs');
  const probe = (vars) => {
    const env = { PATH: process.env.PATH, HOME: os.tmpdir(), ...vars };
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', `import(${JSON.stringify(url)}).then((m) => console.log(m.KIN.fingerprint))`], { encoding: 'utf8', env });
    return { status: r.status, out: (r.stdout || '').trim(), err: r.stderr || '' };
  };
  const master = 'ab'.repeat(32);
  const none = probe({});
  const kinOnly = probe({ BONSAI_FIXTURE_KIN_SALT: 'fixkin-sign#1' });
  const masterOnly = probe({ BONSAI_GATE_TEST_MASTER_SALT: master });
  const both = probe({ BONSAI_FIXTURE_KIN_SALT: 'fixkin-sign#1', BONSAI_GATE_TEST_MASTER_SALT: master });
  if (none.status !== 0 || !/^[0-9a-f]{32}$/.test(none.out)) bad.push(`neither: exit ${none.status} ${none.out.slice(0, 40)}`);
  if (kinOnly.status === 0 || !/BONSAI_GATE_TEST_MASTER_SALT/.test(kinOnly.err)) bad.push(`the kin's salt alone: exit ${kinOnly.status}, and it does not name the master (${kinOnly.err.split('\n').find((l) => /Error/.test(l)) ?? kinOnly.out.slice(0, 40)})`);
  if (masterOnly.status === 0 || !/BONSAI_FIXTURE_KIN_SALT/.test(masterOnly.err)) bad.push(`the master alone: exit ${masterOnly.status}, and it does not name the kin's salt (${masterOnly.err.split('\n').find((l) => /Error/.test(l)) ?? masterOnly.out.slice(0, 40)})`);
  if (both.status !== 0 || !/^[0-9a-f]{32}$/.test(both.out) || both.out === none.out) bad.push(`both: exit ${both.status}, ${both.out.slice(0, 40)} (the kin must differ from the throwaway ${none.out.slice(0, 12)})`);
  return [bad.length === 0, bad.join(' | ') || 'neither: the throwaway kin; one alone: a throw naming the other; both: the derived kin'];
});

t('BV9 the hook is test support only: no lib or bin of the keys and sign skills names either variable, and the kin\'s salt is named by no file outside the tests and fixtures', () => {
  const bad = [];
  const walk = (dir, out = []) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name === 'node_modules' || e.name === '.git') continue;
      const f = path.join(dir, e.name);
      if (e.isDirectory()) walk(f, out);
      else if (e.isFile()) out.push(f);
    }
    return out;
  };
  const names = (f, word) => {
    if (fs.statSync(f).size > 4_000_000) return false;
    const buf = fs.readFileSync(f);
    return buf.includes(Buffer.from(word));
  };
  let scanned = 0;
  for (const rel of ['bonsai-garden-keys/lib', 'bonsai-garden-sign/lib', 'bonsai-garden-sign/bin']) {
    for (const f of walk(path.join(SKILLS, rel))) {
      scanned++;
      for (const word of ['BONSAI_FIXTURE_KIN_SALT', 'BONSAI_GATE_TEST_MASTER_SALT']) if (names(f, word)) bad.push(`${path.relative(SKILLS, f)} names ${word}`);
    }
  }
  for (const f of walk(SKILLS)) {
    scanned++;
    const base = path.basename(f);
    if (/^(test[-_]|fixtures-)/.test(base) || base.startsWith('.')) continue; // the tests and fixtures, and the seals (hidden files)
    if (names(f, 'BONSAI_FIXTURE_KIN_SALT')) bad.push(`${path.relative(SKILLS, f)} names BONSAI_FIXTURE_KIN_SALT and is no test or fixture`);
  }
  return [bad.length === 0 && scanned > 100, bad.slice(0, 4).join(' | ') || `${scanned} files read; the kin's salt is named only by tests and fixtures, and neither variable by any lib or bin`];
});

let failed = 0;
let ran = 0;
for (const r of rows) {
  if (only && !only.some((o) => r.name.startsWith(o))) continue;
  ran++;
  let ok = false;
  let why = '';
  try {
    [ok, why] = await r.fn();
  } catch (e) {
    why = `threw: ${e.message.split('\n')[0]}`;
  }
  console.log(`${ok === true ? 'PASS' : 'FAIL'}  ${r.name}  — ${why}`);
  if (ok !== true) failed++;
}
console.log(`\n${ran - failed}/${ran} passed${failed ? ` — ${failed} FAILED` : ''}`);
process.exit(failed ? 1 : 0);
