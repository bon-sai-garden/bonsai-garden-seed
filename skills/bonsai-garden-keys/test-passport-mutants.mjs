#!/usr/bin/env node
// ---
// id: 01M6XP2N12ZWK8Q0GPJAGA3XMX
// title: test-passport-mutants: each guard of the passport's reader watched to fail, one planted fault at a time
// type: script
// tended-by: baisai
// created: 2026-11-08
// updated: 2026-11-08
// ---
//
// test-passport-mutants.mjs: "a guard is not trusted until it has been watched to fail" (Mori-shin's build order: "a row no mutant can
// break is not a row"). Each mutant is a scratch copy of the three skills (keys, sign, mark) with ONE fault planted in ONE file (an anchor
// in the real file, replaced); test-passport.mjs is run against that copy, and every row the mutant names must go red. An unbroken copy
// runs first as the control: it must be green on every row, or a red proves nothing. An anchor that is not in its file exactly once is
// refused by name, so a mutant can never go quietly inert when the code is edited.
//
//   node skills/bonsai-garden-keys/test-passport-mutants.mjs             every mutant, then the control
//   node skills/bonsai-garden-keys/test-passport-mutants.mjs --list      the mutant names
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
const TESTS = path.join(HERE, 'test-passport.mjs');
const READER = 'bonsai-garden-keys/lib/passport.mjs';
const MASTER = 'bonsai-garden-keys/lib/attestation.mjs';

const M = (name, file, from, to, rows) => ({ name, file, from, to, rows });
const MUTANTS = [
  // the container
  M('the-passport-version-is-not-checked', READER, 'if (passport.format !== FORMATS.passport) {', 'if (false) {', ['PP2', 'PP8']),
  M('a-passport-of-another-version-is-read-on', READER, 'and the kin wakes without the link`);\n    return r;', 'and the kin wakes without the link`);', ['PP8']),
  M('a-slug-of-any-kind-is-taken', READER, 'const SLUG = /^[a-z0-9][a-z0-9-]{0,62}$/;', 'const SLUG = /./;', ['PP2']),
  // unknown things
  M('an-unknown-statement-is-a-shape-fault', READER, "if (kind === 'unknown') return r.carried.push({ index, value });", "if (kind === 'unknown') return no(R.SHAPE, 'unknown');", ['PP1', 'PP7']),
  M('an-exit-of-another-version-counts-as-an-exit', READER, "return f === FORMATS.exit ? 'exit'", "return f.startsWith('bonsai-garden-exit/') ? 'exit'", ['PP7']),
  M('append-writes-into-its-input', READER, 'const next = structuredClone(passport);', 'const next = passport;', ['PP7']),
  M('append-puts-the-new-statement-first', READER, 'next.certificates.push(structuredClone(item));', 'next.certificates.unshift(structuredClone(item));', ['PP7']),
  // the vouch
  M('a-name-in-a-vouch-passes', READER, 'for (const p of namesIn(b, `${where}.body`, [])) no(R.NAMES,', 'for (const p of []) no(R.NAMES,', ['PP2', 'PP6']),
  M('a-ulid-in-a-vouch-passes', READER, 'for (const p of ulidsIn(b, `${where}.body`, [])) no(R.ULID,', 'for (const p of []) no(R.ULID,', ['PP2', 'PP6']),
  M('a-vouch-needs-no-signature', READER, "if (s === undefined) no(R.PENDING, `${where}: no signature by the root yet on this vouch`);", 'if (s === undefined) { /* taken */ }', ['PP2', 'PP3']),
  M('the-custody-tier-is-not-read', READER, "if (!isTier(b['custody-tier']))", 'if (false)', ['PP2']),
  // the exit
  M('residence-is-not-read', READER, 'if (!RESIDENCES.includes(s.residence)) no(', 'if (false) no(', ['PP2', 'PP5']),
  M('residence-has-one-value', READER, "export const RESIDENCES = Object.freeze(['both', 'moves']);", "export const RESIDENCES = Object.freeze(['both']);", ['PP1', 'PP2', 'PP5']),
  M('the-destination-name-may-be-empty', READER, 's.to.name.length < 1 ||', 'false ||', ['PP2']),
  M('a-hash-of-any-length-is-taken', READER, 'const HEX64 = /^[0-9a-f]{64}$/;', 'const HEX64 = /^[0-9a-f]+$/;', ['PP2']),
  M('a-name-in-an-exit-entity-is-taken', READER, "if ('name' in e) out.push(", 'if (false) out.push(', ['PP2']),
  M('an-exit-need-not-name-a-vouch-it-holds', READER, 'if (!v) no(R.VOUCH,', 'if (false) no(R.VOUCH,', ['PP2']),
  M('the-exits-people-need-not-be-the-vouchs', READER, 'if (isObj(a) && isObj(b) && ENTITY_KEYS.some((k) => a[k] !== b[k])) no(', 'if (false) no(', ['PP2']),
  M('the-exits-root-need-not-be-the-vouchs', READER, "if (hasRoot && g && s.from['root-fingerprint'] !== g['root-fingerprint']) no(", 'if (false) no(', ['PP2']),
  // the entry
  M('an-entry-may-carry-a-residence', READER, "[], where, 'entry', (s, out)", "['residence'], where, 'entry', (s, out)", ['PP2']),
  // the signatures
  M('the-kins-signature-is-not-checked', READER, "if (bytes && keyIsKey(who['public-key'])) {", "if (bytes && s.by !== 'kin' && keyIsKey(who['public-key'])) {", ['PP2', 'PP4', 'PP5']),
  M('the-gardeners-signature-is-not-checked', READER, "if (bytes && keyIsKey(who['public-key'])) {", "if (bytes && s.by !== 'gardener' && keyIsKey(who['public-key'])) {", ['PP2', 'PP4', 'PP5']),
  M('the-fingerprint-a-signature-names-is-not-compared', READER, 'if (s.fingerprint !== who.fingerprint) return no(', 'if (false) return no(', ['PP2', 'PP4']),
  M('a-role-may-sign-twice', READER, 'if (seen.has(s.by)) {', 'if (false) {', ['PP2']),
  M('a-signer-outside-the-roles-is-taken', READER, 'if (!roles.includes(s.by)) return no(', 'if (false) return no(', ['PP2']),
  M('a-signature-not-yet-made-is-silent', READER, 'for (const r of roles) if (!seen.has(r)) no(R.PENDING,', 'for (const r of roles) if (false) no(R.PENDING,', ['PP2', 'PP3']),
  M('pending-names-the-kin-whoever-is-owed', READER, 'no(R.PENDING, `${where}: no signature by the ${r} yet on ${what}`)', 'no(R.PENDING, `${where}: no signature by the kin yet on ${what}`)', ['PP3']),
  M('a-failed-signature-names-both-custodies', READER, "does not hold over ${what} under the ${s.by}'s key`", 'does not hold over ${what} under the kin and the gardener`', ['PP4']),
  // the origin form (spec 0.2.3)
  M('half-form-is-no-refusal', READER, 'if (isObj(s.from) && hasVouch !== hasRoot)', 'if (false)', ['PP2', 'PP16']),
  M('a-vouch-without-the-root-is-not-half-form', READER, 'if (isObj(s.from) && hasVouch !== hasRoot)', 'if (isObj(s.from) && !hasVouch && hasRoot)', ['PP2', 'PP16']),
  M('the-root-without-a-vouch-is-not-half-form', READER, 'if (isObj(s.from) && hasVouch !== hasRoot)', 'if (isObj(s.from) && hasVouch && !hasRoot)', ['PP2', 'PP16']),
  M('an-origin-form-exit-needs-a-vouch-after-all', READER, "['from', 'gardener', 'kin', 'residence', 'to', 'date'], ['consent', 'home-certificate', 'suitcase', 'vouch']", "['from', 'gardener', 'kin', 'residence', 'to', 'date', 'vouch'], ['consent', 'home-certificate', 'suitcase']", ['PP1', 'PP16']),
  // spec 0.2.3: the consent hash is optional for the reader (the host requires it) and, when there, is 64 lowercase hex
  M('the-consent-hash-is-not-checked', READER, "for (const k of ['consent', 'home-certificate', 'suitcase'])\n", "for (const k of ['home-certificate', 'suitcase'])\n", ['PP2']),
  M('a-consent-hash-is-refused-as-an-extra-field', READER, "['consent', 'home-certificate', 'suitcase', 'vouch'], where, 'exit'", "['home-certificate', 'suitcase', 'vouch'], where, 'exit'", ['PP1']),
  M('an-origin-form-exit-needs-the-root-after-all', READER, "`${where}.statement.from`, 'an exit', true)", "`${where}.statement.from`, 'an exit', false)", ['PP1', 'PP16']),
  // a signature row that is no row, and a key that is no key
  M('a-signature-by-a-number-is-a-role-fault', READER, "if (typeof s.by !== 'string') return no(R.SHAPE, `${at}.by is not a string`);", '', ['PP2']),
  M('a-vouch-signature-by-a-number-is-a-role-fault', READER, "else if (typeof s.by !== 'string') {", "else if (false) {", ['PP2']),
  M('a-key-that-is-no-key-is-judged-for-its-signature', READER, "if (bytes && keyIsKey(who['public-key'])) {", 'if (bytes) {', ['PP2']),
  M('a-root-key-that-is-no-key-is-judged-for-its-signature', READER, "else if (bytes && keyIsKey(g?.['root-public-key'])) {", 'else if (bytes) {', ['PP2']),
  M('the-master-takes-an-upper-case-fingerprint', MASTER, "const fpOk = typeof fingerprint === 'string' && HEX32.test(fingerprint);", "const fpOk = typeof fingerprint === 'string' && /^[0-9a-fA-F]{32}$/.test(fingerprint);", ['PP2', 'PP13']),
  // the three hashes, and the file's order
  M('the-entry-hash-takes-the-format-into-the-body', READER, 'export const entryHash = (entry) => sha256(statementBytes(FORMATS.entry, rest(entry.statement)));', 'export const entryHash = (entry) => sha256(statementBytes(FORMATS.entry, entry.statement));', ['PP9']),
  M('the-exit-hash-takes-the-signatures-too', READER, 'export const exitHash = (exit) => sha256(statementBytes(FORMATS.exit, rest(exit.statement)));', 'export const exitHash = (exit) => sha256(statementBytes(FORMATS.exit, exit));', ['PP9']),
  M('the-vouch-hash-takes-the-signature-too', READER, 'export const vouchHash = (vouch) => sha256(statementBytes(FORMATS.vouch, vouch.body));', 'export const vouchHash = (vouch) => sha256(statementBytes(FORMATS.vouch, vouch));', ['PP1', 'PP9']),
  M('the-format-is-taken-out-by-its-place', READER, 'const { format: _f, ...body } = statement;\n  return body;', 'return Object.fromEntries(Object.entries(statement).slice(1));', ['PP9', 'PP14']),
  // the reader says accepted
  M('the-reader-says-ok', READER, 'keep(index, h);\n  });\n  return r;', 'keep(index, h);\n  });\n  r.ok = r.problems.length === 0;\n  return r;', ['PP15']),
  // S1 (Mori-shin, 09.11.26): `held`, the signatures that verified, and only those
  M('a-signature-problem-names-no-role', READER, "const no = (reason, detail) => out.push(by ? { reason, detail, by } : { reason, detail });", "const no = (reason, detail) => out.push({ reason, detail });", ['PP17']),
  M('held-lists-a-signature-that-failed', READER, "if (keyHolds(who['public-key'], bytes, s.signature)) heldBy.push(s.by);\n      else no(R.SIGNATURE,", "heldBy.push(s.by);\n      if (!keyHolds(who['public-key'], bytes, s.signature)) no(R.SIGNATURE,", ['PP17']),
  M('held-lists-a-role-whose-key-is-no-key', READER, "    if (bytes && keyIsKey(who['public-key'])) {\n      if (keyHolds(", "    if (!(bytes && keyIsKey(who['public-key']))) heldBy.push(s.by);\n    if (bytes && keyIsKey(who['public-key'])) {\n      if (keyHolds(", ['PP17']),
  M('held-lists-a-role-that-signed-twice', READER, 'for (const b of heldBy) if (!twice.has(b)) held.push(b);', 'for (const b of heldBy) held.push(b);', ['PP17']),
  M('held-lists-the-root-though-its-signature-failed', READER, "if (keyHolds(g?.['root-public-key'], bytes, s.signature)) held.push('root');\n      else no(", "held.push('root');\n      if (!keyHolds(g?.['root-public-key'], bytes, s.signature)) no(", ['PP17']),
  M('held-never-lists-the-root', READER, "if (keyHolds(g?.['root-public-key'], bytes, s.signature)) held.push('root');", "if (keyHolds(g?.['root-public-key'], bytes, s.signature)) void 0;", ['PP17']),
  M('held-never-lists-the-exits', READER, 'const h = [];\n      r.problems.push(...tag(exitProblems(value, where, vouches, h)));\n      return keep(index, h);', 'r.problems.push(...tag(exitProblems(value, where, vouches)));\n      return;', ['PP17']),
  M('held-names-the-item-one-too-far', READER, 'for (const by of roles) r.held.push({ item: index, by });', 'for (const by of roles) r.held.push({ item: index + 1, by });', ['PP17']),
  M('held-carries-a-verdict-field', READER, 'for (const by of roles) r.held.push({ item: index, by });', 'for (const by of roles) r.held.push({ item: index, by, ok: true });', ['PP15', 'PP17']),
  M('the-reader-exports-an-isvalid', READER, 'export function passportProblems(passport) {', 'export const isValid = (passport) => readPassport(passport).problems.length === 0;\nexport function passportProblems(passport) {', ['PP15']),
  // T12
  M('the-reader-reaches-for-a-salt', READER, "import crypto from 'node:crypto';", "import crypto from 'node:crypto';\nimport { rootSalt } from './garden.mjs';", ['PP11']),
  M('the-reader-reads-the-environment', READER, 'return readPassport(passport).problems;', 'return readPassport(passport, process.env.HOME).problems;', ['PP11']),
  M('the-verdict-depends-on-a-second-argument', READER, 'export function passportProblems(passport) {\n  return readPassport(passport).problems;', 'export function passportProblems(passport, home) {\n  return home ? [] : readPassport(passport).problems;', ['PP11']),
  // one reader of the rows
  M('a-row-of-the-master-is-copied', READER, "'the passport.slug is not a slug (lower case, digits and hyphens)'", "'the passport.slug is not four kanji (lower case, digits and hyphens)'", ['PP12']),
  // the rows in the master
  M('the-master-takes-a-field-it-does-not-have', MASTER, 'if (!want.includes(k) && !optional.includes(k) && !NAME_KEYS.has(k))', 'if (false)', ['PP2', 'PP13']),
  M('the-master-never-flags-a-key-twice', MASTER, 'if (seen.has(v)) out.push({ reason, detail:', 'if (false) out.push({ reason, detail:', ['PP2', 'PP13']),
  M('the-master-takes-any-signature', MASTER, 'export function keyHolds(b64, bytes, sig) {', 'export function keyHolds(b64, bytes, sig) {\n  return true;', ['PP2', 'PP4', 'PP5', 'PP9', 'PP13']),
  M('the-master-takes-any-namespace', MASTER, "export const isNamespace = (ns) => typeof ns === 'string' && [...ns].length === 3 && ns.endsWith(NIWA) && [...ns].every(isKanji);", "export const isNamespace = (ns) => typeof ns === 'string';", ['PP2', 'PP13']),
  M('the-master-ignores-a-fingerprint-that-is-not-its-key', MASTER, "else if (fp && fp !== fingerprint) out.push({ reason: R.FINGERPRINT,", "else if (false) out.push({ reason: R.FINGERPRINT,", ['PP2', 'PP13']),
];

if (process.argv[2] === '--list') {
  for (const m of MUTANTS) console.log(m.name);
  process.exit(0);
}
// --only a,b: just these mutants (the control still runs first)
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

// --anchors: no suite is run; only that every anchor is in its file exactly once (fast, for after an edit)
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

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'passport-mutants-'));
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
    const m = /^(PASS|FAIL)\s+(PP\d+)\b/.exec(line);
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
say(control.status === 0 && every.length >= 14 && every.every((k) => control.rows[k] === 'PASS'), `control: an unbroken copy is green on all ${every.length} rows`);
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
