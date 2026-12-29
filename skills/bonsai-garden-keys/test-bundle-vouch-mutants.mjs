#!/usr/bin/env node
// ---
// id: 01M6ZG26DF6A8Z95EVQAX709VN
// title: test-bundle-vouch-mutants: each guard of `--keys bundle` reading a vouch watched to fail, one planted fault at a time
// type: script
// tended-by: baisai
// created: 2026-11-09
// updated: 2026-11-09
// ---
//
// test-bundle-vouch-mutants.mjs: "a guard is not trusted until it has been watched to fail" (Mori-shin's build order: "a row no mutant can break is not a row"). Each mutant is a scratch copy of
// the three skills (keys, sign, mark) with ONE fault planted in ONE file (an anchor in the real file, replaced); test-bundle-vouch.mjs is run against that copy (PASSPORT_TEST_SKILLS), and every
// row the mutant names must go red. An unbroken copy runs first as the control: it must be green on every row, or a red proves nothing. An anchor that is not in its file exactly once is refused
// by name, so a mutant can never go quietly inert when the code is edited. The builder's side (the sealing key, S2) is test_passport_wake.py's, with its own mutants.
//
//   node skills/bonsai-garden-keys/test-bundle-vouch-mutants.mjs             every mutant, then the control
//   node skills/bonsai-garden-keys/test-bundle-vouch-mutants.mjs --list      the mutant names
//   node skills/bonsai-garden-keys/test-bundle-vouch-mutants.mjs --anchors   only that every anchor is in its file exactly once
//
// Nothing here touches the real tree: the copies live in a scratch directory made by this run, and are removed at the end.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// An argument this script does not read would start the whole suite: refused, before any work (27 Dec).
{
const a = process.argv.slice(2);
if (!(a.length === 0 || (a.length === 1 && ['--list', '--anchors'].includes(a[0])) || (a.length === 2 && a[0] === '--only' && !a[1].startsWith('--')))) {
  console.error(`unknown argument or missing value: ${a.join(' ')}; known: --list | --anchors | --only a,b`);
  process.exit(2);
}
}

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILLS = path.dirname(HERE);
const TESTS = path.join(HERE, 'test-bundle-vouch.mjs');
const BUNDLE = 'bonsai-garden-sign/lib/bundle-keys.mjs';
const READER = 'bonsai-garden-sign/lib/passport-reader.mjs';
const FIXTURES = 'bonsai-garden-keys/fixtures-passport.mjs';

const M = (name, file, from, to, rows) => ({ name, file, from, to, rows });
const MUTANTS = [
  // the package's own statement: which file is read, and whether the reader is run
  M('the-vouch-is-not-looked-for', BUNDLE, 'if (hasVouch) return loadVouch(pkgDir, vouchFile);', '', ['BV1', 'BV2', 'BV3', 'BV4', 'BV6']),
  M('the-vouch-reader-is-not-run', BUNDLE, 'const problems = vouchProblems(v);', 'const problems = [];', ['BV4', 'BV6']),
  M('both-files-are-not-ambiguous', BUNDLE, 'if (hasList && hasVouch)', 'if (false)', ['BV5']),
  M('a-vouch-that-is-not-json-is-no-bundle', BUNDLE, "throw new BundleError('vouch-refused', `${BUNDLE_VOUCH} is not JSON", "throw new BundleError('no-bundle', `${BUNDLE_VOUCH} is not JSON", ['BV6']),
  M(
    'the-emitted-vouch-reader-throws-on-a-non-object',
    READER,
    "  if (!isObj(v)) return [{ reason: R.SHAPE, detail: `${where} is not an object` }];\n  if (tooDeep(v)) return [{ reason: R.SHAPE, detail: `${where}: ${TOO_DEEP}` }];\n  const out = [];\n  const no = (reason, detail) => out.push({ reason, detail });\n  out.push(...exactProblems(v, ['body', 'format']",
    "  if (tooDeep(v)) return [{ reason: R.SHAPE, detail: `${where}: ${TOO_DEEP}` }];\n  const out = [];\n  const no = (reason, detail) => out.push({ reason, detail });\n  out.push(...exactProblems(v, ['body', 'format']",
    ['BV6'],
  ),
  // the seal's key: the kin's alone
  M(
    'the-roots-key-wakes-a-vouch-package',
    BUNDLE,
    "keys: [{ role: 'kin', fingerprint: b.kin.fingerprint, publicKey: b.kin['public-key'] }],",
    "keys: [{ role: 'kin', fingerprint: b.kin.fingerprint, publicKey: b.kin['public-key'] }, { role: 'root', fingerprint: b.garden['root-fingerprint'], publicKey: b.garden['root-public-key'] }],",
    ['BV3'],
  ),
  M(
    'the-gardeners-key-wakes-a-vouch-package',
    BUNDLE,
    "keys: [{ role: 'kin', fingerprint: b.kin.fingerprint, publicKey: b.kin['public-key'] }],",
    "keys: [{ role: 'kin', fingerprint: b.kin.fingerprint, publicKey: b.kin['public-key'] }, { role: 'gardener', fingerprint: b.gardener.fingerprint, publicKey: b.gardener['public-key'] }],",
    ['BV3'],
  ),
  // the pin
  M('the-pin-is-not-held-to-the-key', BUNDLE, 'if (pin !== fp)', 'if (false)', ['BV2']),
  M('a-pin-files-body-is-not-compared-to-its-name', BUNDLE, 'if (doc.root !== rootFp) throw bad(', 'if (false) throw bad(', ['BV7']),
  M('the-garden-id-shape-is-taken-as-a-roots-pin', BUNDLE, "if ('garden' in doc) throw bad('it is shaped for a garden id (`garden`), not for a root');", '', ['BV7']),
  M('the-vouch-is-pinned-by-the-garden-id-file', BUNDLE, 'pins = vouch ? loadRootPins(pinsFile, bundle.root) : loadPins(pinsFile);', 'pins = loadPins(pinsFile);', ['BV7']),
  // the fixture hook (5b, Mori-shin's R-red 5)
  M('the-fixture-hook-falls-back-silently-on-one-variable', FIXTURES, 'if (!salt && !master) return key(\'kin-home\');', 'if (!salt || !master) return key(\'kin-home\');', ['BV8']),
  M('the-hook-is-named-by-a-shipped-file', BUNDLE, 'export const BUNDLE_VOUCH = ', '// BONSAI_FIXTURE_KIN_SALT\nexport const BUNDLE_VOUCH = ', ['BV9']),
  M('the-master-var-is-read-by-the-lib', BUNDLE, 'const isObj = (v) =>', 'const testMaster = () => process.env.BONSAI_GATE_TEST_MASTER_SALT;\nconst isObj = (v) =>', ['BV9']),
];

if (process.argv[2] === '--list') {
  for (const m of MUTANTS) console.log(m.name);
  process.exit(0);
}
const onlyNames = process.argv[2] === '--only' ? process.argv[3].split(',') : null;
if (onlyNames) {
  const known = new Set(MUTANTS.map((m) => m.name));
  const unknown = onlyNames.filter((n) => !known.has(n));
  if (unknown.length) {
    console.log(`FAIL  no such mutant: ${unknown.join(', ')}`);
    process.exit(1);
  }
}

const occurrences = (text, piece) => text.split(piece).length - 1;

if (process.argv[2] === '--anchors') {
  let bad = 0;
  for (const m of MUTANTS) {
    const n = occurrences(fs.readFileSync(path.join(SKILLS, m.file), 'utf8'), m.from);
    if (n !== 1) {
      bad++;
      console.log(`FAIL  ${m.name}: its anchor is in ${m.file} ${n} times`);
    }
  }
  console.log(bad ? `${bad} anchor(s) not found exactly once` : `all ${MUTANTS.length} anchors found exactly once`);
  process.exit(bad ? 1 : 0);
}

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'bundle-vouch-mutants-'));
const copy = (name) => {
  const dir = path.join(TMP, name);
  for (const s of ['bonsai-garden-keys', 'bonsai-garden-sign', 'bonsai-garden-mark'])
    fs.cpSync(path.join(SKILLS, s), path.join(dir, s), { recursive: true, filter: (p) => !p.includes('node_modules') });
  return dir;
};
const run = (dir) => {
  const r = spawnSync(process.execPath, [TESTS], { encoding: 'utf8', env: { ...process.env, PASSPORT_TEST_SKILLS: dir } });
  const rows = {};
  for (const line of r.stdout.split('\n')) {
    const m = /^(PASS|FAIL)\s+(BV\d+)\b/.exec(line);
    if (m) rows[m[2]] = m[1];
  }
  return { rows, status: r.status, stderr: r.stderr };
};

let failed = 0;
const say = (ok, text) => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${text}`);
};

// the control first: an unbroken copy must be green on every row, or a red below proves nothing
const control = run(copy('control'));
const every = Object.keys(control.rows);
say(control.status === 0 && every.length >= 10 && every.every((k) => control.rows[k] === 'PASS'), `control: an unbroken copy is green on all ${every.length} rows`);
fs.rmSync(path.join(TMP, 'control'), { recursive: true, force: true });

for (const m of onlyNames ? MUTANTS.filter((x) => onlyNames.includes(x.name)) : MUTANTS) {
  const real = path.join(SKILLS, m.file);
  const source = fs.readFileSync(real, 'utf8');
  const n = occurrences(source, m.from);
  if (n !== 1) {
    say(false, `${m.name}: its anchor is in ${m.file} ${n} times, not once: the mutant would be inert or wrong, so it is refused`);
    continue;
  }
  const dir = copy(m.name);
  fs.writeFileSync(path.join(dir, m.file), source.replace(m.from, () => m.to));
  const r = run(dir);
  const still = m.rows.filter((row) => r.rows[row] !== 'FAIL');
  say(!still.length, `${m.name}: ${m.rows.join(', ')} red${still.length ? `, but ${still.map((x) => `${x} stayed ${r.rows[x] || 'unread'}`).join(', ')}` : ''}`);
  fs.rmSync(dir, { recursive: true, force: true });
}

fs.rmSync(TMP, { recursive: true, force: true });
console.log(`\n${failed ? `${failed} guard(s) NOT watched to fail` : `all ${MUTANTS.length} planted faults caught, the control green`}`);
process.exit(failed ? 1 : 0);
