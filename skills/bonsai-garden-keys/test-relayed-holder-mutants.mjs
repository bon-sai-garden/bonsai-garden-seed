#!/usr/bin/env node
// ---
// id: 01M69MJQYBZATC5W7THNCBRR2P
// title: test-relayed-holder-mutants: each guard of the holder's slot and reader watched to fail, one planted fault at a time
// type: script
// tended-by: mori-shin
// created: 2026-10-31
// updated: 2026-10-31
// ---
//
// test-relayed-holder-mutants.mjs: "a guard is not trusted until it has been watched to fail". Each mutant is a scratch copy of the
// three skills (keys, sign, mark) with ONE fault planted in ONE file (an anchor in the real file, replaced); test-relayed-holder.mjs is
// run against that copy, and every row the mutant names must go red. An unbroken copy runs first as the control: it must be green on
// every row, or a red proves nothing. An anchor that is not in its file exactly once is refused by name, so a mutant can never go
// quietly inert when the code is edited.
//
// Three guards are not here, on purpose, and said: the explicit refusals of a missing slot, a shin that is not an array and a shin entry
// that is not an object. Without them the next line throws a TypeError of its own, and H5 asks for a TypeError, so no plant could turn
// the row red: they give a message, not a refusal that would otherwise be a silence.
//
//   node skills/bonsai-garden-keys/test-relayed-holder-mutants.mjs             every mutant, then the control
//   node skills/bonsai-garden-keys/test-relayed-holder-mutants.mjs --list      the mutant names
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
if (!(a.length === 0 || (a.length === 1 && ['--list'].includes(a[0])))) {
  console.error(`unknown argument or missing value: ${a.join(' ')}; known: --list`);
  process.exit(2);
}
}

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILLS = path.dirname(HERE);
const TESTS = path.join(HERE, 'test-relayed-holder.mjs');
const MASTER = 'bonsai-garden-keys/lib/attestation.mjs';
const EMISSION = 'bonsai-garden-sign/lib/attestation-reader.mjs';
const READER = 'bonsai-garden-sign/lib/published-keys.mjs';

const GUARDIAN = "['guardian.fingerprint', guardian.fingerprint, HOLDER.shin],";
const GARDENER = "['gardener.fingerprint', gardener.fingerprint, HOLDER.gardener],";
const SHIN = 'return [`shin[${i}].fingerprint`, e.fingerprint, HOLDER.shin];';
const ROOT = "['garden.root-fingerprint', garden['root-fingerprint'], HOLDER.garden],";
const SET = "const HOLDER = Object.freeze({ gardener: 'gardener', shin: 'shin', garden: 'garden' });";
const FROZEN_SET = 'export const HOLDERS = Object.freeze(Object.values(HOLDER));';
const FROZEN_OUT = 'return Object.freeze(out);';
const TWICE = 'if (where.has(fp)) throw new TypeError(';
const SHAPE = "if (typeof fp !== 'string' || !HEX32.test(fp)) throw new TypeError(`keyHolders:";
const BODY = 'const { garden, guardian, gardener, shin } = body;';

const FIVE = "const RELAYED_KEYS = new Set(['root', 'namespace', 'custody', 'lab-preview', 'holder']);";
const BAD = "const holderBad = rel && typeof rel === 'object' && !HOLDERS.includes(rel.holder);";
const STRAY = "const strayAbout = 'holder' in a || (a.relayed !== undefined && 'kind' in a) || (a.lapsed === true && 'relayed' in a);";
const MISS = "if (dated(a) || dated(rel) || extra || hasDay(a) || ('lapsed' in a && a.lapsed !== true)) return { status: 'miss' };";
const THEN = "if (holderBad || strayAbout) return { status: 'miss' };";
const DATED = "const dated = (o) => o && typeof o === 'object' && DATE_KEYS.some((k) => k in o);";
const DATES = "const DATE_KEYS = ['until', 'expires', 'created', 'garden'];";

const MUTANTS = [
  // the slot, in the master
  { name: 'the-guardian-says-guardian', file: MASTER, from: GUARDIAN, to: "['guardian.fingerprint', guardian.fingerprint, 'guardian'],", rows: ['H2', 'H3'] },
  { name: 'the-guardian-says-gardener', file: MASTER, from: GUARDIAN, to: "['guardian.fingerprint', guardian.fingerprint, HOLDER.gardener],", rows: ['H2', 'H3'] },
  { name: 'a-shin-says-gardener', file: MASTER, from: SHIN, to: 'return [`shin[${i}].fingerprint`, e.fingerprint, HOLDER.gardener];', rows: ['H2', 'H3'] },
  { name: 'the-gardeners-slot-says-shin', file: MASTER, from: GARDENER, to: "['gardener.fingerprint', gardener.fingerprint, HOLDER.shin],", rows: ['H2', 'H4'] },
  { name: 'the-root-says-shin', file: MASTER, from: ROOT, to: "['garden.root-fingerprint', garden['root-fingerprint'], HOLDER.shin],", rows: ['H2', 'H3'] },
  { name: 'the-root-is-left-out', file: MASTER, from: `    ${ROOT}\n`, to: '', rows: ['H2'] },
  { name: 'a-fourth-word', file: MASTER, from: SET, to: "const HOLDER = Object.freeze({ gardener: 'gardener', shin: 'shin', garden: 'garden', guardian: 'guardian' });", rows: ['H1', 'H7'] },
  { name: 'the-set-reordered', file: MASTER, from: SET, to: "const HOLDER = Object.freeze({ garden: 'garden', gardener: 'gardener', shin: 'shin' });", rows: ['H1', 'H7'] },
  { name: 'the-set-not-frozen', file: MASTER, from: FROZEN_SET, to: 'export const HOLDERS = Object.values(HOLDER);', rows: ['H1'] },
  { name: 'the-answer-not-frozen', file: MASTER, from: FROZEN_OUT, to: 'return out;', rows: ['H6'] },
  { name: 'the-body-is-written-into', file: MASTER, from: BODY, to: `body.touched = true;\n  ${BODY}`, rows: ['H6'] },
  { name: 'one-fingerprint-in-two-slots-takes-the-last', file: MASTER, from: TWICE, to: 'if (false) throw new TypeError(', rows: ['H5'] },
  { name: 'a-fingerprint-of-any-shape-is-taken', file: MASTER, from: SHAPE, to: "if (typeof fp !== 'string') throw new TypeError(`keyHolders:", rows: ['H5'] },
  // the same faults in the emission, which the door carries
  { name: 'the-emission-guardian-says-guardian', file: EMISSION, from: GUARDIAN, to: "['guardian.fingerprint', guardian.fingerprint, 'guardian'],", rows: ['H2', 'H3'] },
  { name: 'the-emission-says-a-fourth-word', file: EMISSION, from: SET, to: "const HOLDER = Object.freeze({ gardener: 'gardener', shin: 'shin', garden: 'garden', guardian: 'guardian' });", rows: ['H1'] },
  { name: 'the-emission-answer-not-frozen', file: EMISSION, from: FROZEN_OUT, to: 'return out;', rows: ['H6'] },
  // the reader
  // `garden` inside `relayed` has two guards since 1.5.4 (the five, and DATE_KEYS read inside `relayed`): the fault takes both away, so that the five is watched alone
  { name: 'garden-back-in-the-five', file: READER, from: FIVE, to: "const RELAYED_KEYS = new Set(['root', 'garden', 'namespace', 'custody', 'lab-preview', 'holder']);", also: [{ from: DATES, to: "const DATE_KEYS = ['until', 'expires', 'created'];" }], rows: ['H9'] },
  { name: 'holder-not-in-the-five', file: READER, from: FIVE, to: "const RELAYED_KEYS = new Set(['root', 'namespace', 'custody', 'lab-preview']);", rows: ['H7'] },
  { name: 'a-stray-key-is-dropped-not-missed', file: READER, from: MISS, to: "if (dated(a) || dated(rel) || false || hasDay(a) || ('lapsed' in a && a.lapsed !== true)) return { status: 'miss' };", rows: ['H9'] },
  { name: 'holder-unchecked', file: READER, from: BAD, to: 'const holderBad = false;', rows: ['H8'] },
  { name: 'holder-typed-in-the-reader', file: READER, from: BAD, to: "const holderBad = rel && typeof rel === 'object' && !['gardener', 'shin', 'garden'].includes(rel.holder);", rows: ['H12'] },
  { name: 'holder-case-folded', file: READER, from: BAD, to: "const holderBad = rel && typeof rel === 'object' && !HOLDERS.includes(String(rel.holder).toLowerCase());", rows: ['H8'] },
  { name: 'a-guardian-word-allowed', file: READER, from: BAD, to: "const holderBad = rel && typeof rel === 'object' && !HOLDERS.includes(rel.holder) && rel.holder !== 'guardian';", rows: ['H8'] },
  { name: 'holder-read-from-the-top', file: READER, from: BAD, to: "const holderBad = rel && typeof rel === 'object' && !HOLDERS.includes(a.holder);", rows: ['H7'] },
  { name: 'a-kind-is-allowed', file: READER, from: STRAY, to: "const strayAbout = 'holder' in a || (a.lapsed === true && 'relayed' in a);", rows: ['H10'] },
  { name: 'a-holder-at-the-top-is-allowed', file: READER, from: STRAY, to: "const strayAbout = (a.relayed !== undefined && 'kind' in a) || (a.lapsed === true && 'relayed' in a);", rows: ['H10', 'H11'] },
  { name: 'a-lapsed-answer-may-carry-relayed', file: READER, from: STRAY, to: "const strayAbout = 'holder' in a || (a.relayed !== undefined && 'kind' in a);", rows: ['H11'] },
  // 1.5.4: a `garden` at the top of an answer (Eisai's differential, 2026-10-31); inside `relayed` it was already the miss, by the five
  { name: 'garden-at-the-top-is-not-read', file: READER, from: DATES, to: "const DATE_KEYS = ['until', 'expires', 'created'];", rows: ['H13'] },
  { name: 'garden-read-only-when-a-string', file: READER, from: DATED, to: "const dated = (o) => o && typeof o === 'object' && DATE_KEYS.some((k) => k in o && (k !== 'garden' || typeof o[k] === 'string'));", rows: ['H13'] },
  { name: 'the-readers-second-miss-line-is-gone', file: READER, from: THEN, to: 'if (false) return { status: \'miss\' };', rows: ['H8', 'H10', 'H11'] },
];

if (process.argv.includes('--list')) {
  for (const m of MUTANTS) console.log(m.name);
  process.exit(0);
}

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'relayed-holder-mutants-'));
const occurrences = (text, piece) => text.split(piece).length - 1;
const copy = (name) => {
  const dir = path.join(TMP, name);
  for (const s of ['bonsai-garden-keys', 'bonsai-garden-sign', 'bonsai-garden-mark'])
    fs.cpSync(path.join(SKILLS, s), path.join(dir, s), { recursive: true, filter: (p) => !p.includes('node_modules') });
  return dir;
};
const run = (dir) => {
  const r = spawnSync(process.execPath, [TESTS], { encoding: 'utf8', env: { ...process.env, HOLDER_TEST_SKILLS: dir } });
  const rows = {};
  for (const line of r.stdout.split('\n')) {
    const m = /^(PASS|FAIL)\s+(H\d+)\b/.exec(line);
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
say(control.status === 0 && every.length >= 13 && every.every((k) => control.rows[k] === 'PASS'), `control: an unbroken copy is green on all ${every.length} rows`);

for (const m of MUTANTS) {
  const real = path.join(SKILLS, m.file);
  const source = fs.readFileSync(real, 'utf8');
  const pieces = [{ from: m.from, to: m.to }, ...(m.also || [])];
  const bad = pieces.find((x) => occurrences(source, x.from) !== 1);
  if (bad) {
    say(false, `${m.name}: its anchor is in ${m.file} ${occurrences(source, bad.from)} times, not once: the mutant would be inert or wrong, so it is refused`);
    continue;
  }
  const dir = copy(m.name);
  fs.writeFileSync(path.join(dir, m.file), pieces.reduce((text, x) => text.replace(x.from, () => x.to), source));
  const r = run(dir);
  const still = m.rows.filter((row) => r.rows[row] !== 'FAIL');
  say(!still.length, `${m.name}: ${m.rows.join(', ')} red${still.length ? `, but ${still.map((x) => `${x} stayed ${r.rows[x] || 'unread'}`).join(', ')}` : ''}`);
  fs.rmSync(dir, { recursive: true, force: true });
}

fs.rmSync(TMP, { recursive: true, force: true });
console.log(`\n${failed ? `${failed} guard(s) NOT watched to fail` : `all ${MUTANTS.length} planted faults caught, the control green`}`);
process.exit(failed ? 1 : 0);
