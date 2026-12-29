#!/usr/bin/env node
// ---
// id: 01M6YWFC9HZZXQ9RME44W133RX
// title: test-passport-package-mutants: each guard of the package planner watched to fail, one planted fault at a time
// type: script
// tended-by: baisai
// created: 2026-11-09
// updated: 2026-11-09
// ---
//
// test-passport-package-mutants.mjs: "a guard is not trusted until it has been watched to fail" (Mori-shin's build order: "a row no mutant can
// break is not a row"). Each mutant is a scratch copy of the three skills (keys, sign, mark) with ONE fault planted in ONE file (an anchor
// in the real file, replaced); test-passport-package.mjs is run against that copy for the rows the mutant names (`--only`), and every row it
// names must go red. An unbroken copy runs first, on every row, as the control: it must be green on all of them, or a red proves nothing.
// An anchor that is not in its file exactly once is refused by name, so a mutant can never go quietly inert when the code is edited.
// The builder half of batch 5 (package.py's guards) is watched in test_passport_package.py's M rows, on builds of a planted garden.
//
//   node skills/bonsai-garden-keys/test-passport-package-mutants.mjs             the control, then every mutant
//   node skills/bonsai-garden-keys/test-passport-package-mutants.mjs --list      the mutant names
//   node skills/bonsai-garden-keys/test-passport-package-mutants.mjs --anchors   only that every anchor is in its file exactly once (fast)
//   node skills/bonsai-garden-keys/test-passport-package-mutants.mjs --only a,b  just these mutants (the control still runs first)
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
const TESTS = path.join(HERE, 'test-passport-package.mjs');
const PLAN = 'bonsai-garden-keys/lib/passport-package.mjs';

const M = (name, file, from, to, rows) => ({ name, file, from, to, rows });
const MUTANTS = [
  // the ask is a contract (PK5)
  M('no-slug-asked-is-planned-anyway', PLAN, "if (!isObj(opts) || typeof opts.slug !== 'string' || opts.slug === '') throw new TypeError(", "if (false) throw new TypeError(", ['PK5']),
  M('another-kins-passport-is-planned', PLAN, "if (typeof passport?.slug === 'string' && passport.slug !== opts.slug) {", "if (false) {", ['PK1', 'PK5', 'PK10']),
  // §5.1 a passport the reader refuses is refused, with the reader's own problems (PK1, PK2)
  M('the-readers-problems-are-not-kept', PLAN, "const problems = plain(read.problems);", "const problems = [];", ['PK1', 'PK2']),
  M('a-refused-answer-says-nothing-travels', PLAN, "const refused = (problems) => ({ ok: false, problems, travels: null,", "const refused = (problems) => ({ ok: false, problems, travels: false,", ['PK1']),
  // what is open: no entry names it (decision 1) and no valid end note ends it (M1)
  M('a-crossed-exit-is-still-open', PLAN, "const entered = new Set(read.entries.map((e) => e.value?.statement?.exit));", "const entered = new Set();", ['PK1']),
  M('an-ended-exit-is-still-open', PLAN, "const open = exits.filter((x) => !entered.has(x.hash) && !ended.includes(x.hash));", "const open = exits.filter((x) => !entered.has(x.hash));", ['PK1', 'PK9']),
  M('the-host-is-not-asked-which-exits-are-ended', PLAN, "const endedList = endedExits(passport).ended;", "const endedList = [];", ['PK1', 'PK7', 'PK9']),
  M('nothing-open-still-travels', PLAN, "if (!open.length) return nothing;", "if (!open.length) return { ...nothing, travels: true };", ['PK1']),
  M('the-ended-exits-are-not-told', PLAN, "exit: [], ended };\n  if (!open.length)", "exit: [], ended: [] };\n  if (!open.length)", ['PK1', 'PK9']),
  // two homes' words (decision 2), one home (decision 4), the origin form (T16)
  M('two-homes-words-are-merged', PLAN, "if (names.length > 1) {", "if (false) {", ['PK1']),
  M('an-origin-exit-is-not-told-from-a-home-one', PLAN, "const names = uniq(open.map((x) => x.item.statement.vouch ?? null));", "const names = uniq(open.map((x) => x.item.statement.vouch).filter((n) => n));", ['PK1']),
  M('the-vouch-is-the-first-in-the-passport', PLAN, "const found = read.vouches.find((v) => vouchHash(v.value) === names[0]);", "const found = read.vouches[0];", ['PK1', 'PK3']),
  // the vouch's bytes (PK3), a list of one (PK4)
  M('the-vouch-text-is-compact', PLAN, "vouchText: `${JSON.stringify(vouch, null, 2)}\\n`", "vouchText: `${JSON.stringify(vouch)}\\n`", ['PK3']),
  M('the-vouch-text-has-no-final-newline', PLAN, "vouchText: `${JSON.stringify(vouch, null, 2)}\\n`", "vouchText: `${JSON.stringify(vouch, null, 2)}`", ['PK3']),
  M('the-whole-passport-rides-as-the-vouch', PLAN, "const vouch = plain(found.value);", "const vouch = plain(passport);", ['PK1', 'PK3', 'PK4']),
  // purity and the source rule (PK6, PK7)
  M('the-planner-writes-to-the-passport', PLAN, "const read = readPassport(passport);", "const read = (passport.touched = 1, readPassport(passport));", ['PK6']),
  M('the-planner-reads-the-clock', PLAN, "const isObj = (v) =>", "const _t = Date.now();\nconst isObj = (v) =>", ['PK7']),
  M('the-planner-reads-a-file', PLAN, "import { endedExits } from './passport-host.mjs';", "import { endedExits } from './passport-host.mjs';\nimport fs from 'node:fs';", ['PK7']),
  M('the-planner-imports-a-third-module', PLAN, "import { endedExits } from './passport-host.mjs';", "import { endedExits } from './passport-host.mjs';\nimport { keyHolds } from './attestation.mjs';", ['PK7']),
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
  const names = MUTANTS.map((m) => m.name);
  if (new Set(names).size !== names.length) {
    bad++;
    console.log('FAIL  two mutants share a name');
  }
  console.log(bad ? `${bad} anchor(s) not found exactly once` : `all ${MUTANTS.length} anchors found exactly once`);
  process.exit(bad ? 1 : 0);
}

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'passport-package-mutants-'));
const copy = (name) => {
  const dir = path.join(TMP, name);
  for (const s of ['bonsai-garden-keys', 'bonsai-garden-sign', 'bonsai-garden-mark'])
    fs.cpSync(path.join(SKILLS, s), path.join(dir, s), { recursive: true, filter: (p) => !p.includes('node_modules') });
  return dir;
};
const run = (dir, rows) => {
  const args = rows ? [TESTS, '--only', rows.join(',')] : [TESTS];
  const r = spawnSync(process.execPath, args, { encoding: 'utf8', env: { ...process.env, PASSPORT_TEST_SKILLS: dir }, timeout: 600000 });
  const seen = {};
  for (const line of (r.stdout || '').split('\n')) {
    const m = /^(PASS|FAIL)\s+(PK\d+)\b/.exec(line);
    if (m) seen[m[2]] = m[1];
  }
  return { rows: seen, status: r.status, stderr: r.stderr };
};

let failed = 0;
const say = (ok, text) => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${text}`);
};

// the control first: an unbroken copy must be green on every row, or a red below proves nothing
const control = run(copy('control'));
const every = Object.keys(control.rows);
const red = every.filter((k) => control.rows[k] !== 'PASS');
say(control.status === 0 && every.length >= 10 && !red.length, `control: an unbroken copy is green on all ${every.length} rows${red.length ? ` (red: ${red.join(', ')})` : ''}${control.status === 0 ? '' : ` (exit status ${control.status}${control.stderr ? `: ${control.stderr.slice(0, 200)}` : ''})`}`);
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
  const r = run(dir, m.rows);
  const still = m.rows.filter((row) => r.rows[row] !== 'FAIL');
  say(!still.length, `${m.name}: ${m.rows.join(', ')} red${still.length ? `, but ${still.map((x) => `${x} stayed ${r.rows[x] || 'unread'}`).join(', ')}` : ''}`);
  fs.rmSync(dir, { recursive: true, force: true });
}

fs.rmSync(TMP, { recursive: true, force: true });
console.log(`\n${failed ? `${failed} guard(s) NOT watched to fail` : `all ${MUTANTS.length} planted faults caught, the control green`}`);
process.exit(failed ? 1 : 0);
