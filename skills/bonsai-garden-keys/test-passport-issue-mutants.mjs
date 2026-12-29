#!/usr/bin/env node
// ---
// id: 01M6YAF2S7YSDS83CPKHV06X4Z
// title: test-passport-issue-mutants: each guard of the passport's issue watched to fail, one planted fault at a time
// type: script
// tended-by: baisai
// created: 2026-11-08
// updated: 2026-11-08
// ---
//
// test-passport-issue-mutants.mjs: "a row no mutant can break is not a row" (Mori-shin's build order). The same method as test-passport-mutants.mjs: a scratch
// copy of the three skills with ONE fault planted in ONE file (an anchor in the real file, replaced), test-passport-issue.mjs run against it, and every row the
// mutant names must go red. The control (an unbroken copy) runs first and must be green on every row. An anchor not in its file exactly once is refused by name.
//
//   node skills/bonsai-garden-keys/test-passport-issue-mutants.mjs [--list | --anchors | --only a,b]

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
const TESTS = path.join(HERE, 'test-passport-issue.mjs');
const ISSUE = 'bonsai-garden-keys/lib/passport-issue.mjs';
const KEYS = 'bonsai-garden-keys/bin/keys.mjs';

const M = (name, file, from, to, rows) => ({ name, file, edits: Array.isArray(from) ? from.map((f, i) => [f, to[i]]) : [[from, to]], rows });
const MUTANTS = [
  // the destination is another garden
  M('the-issue-gardener-may-sign-first', ISSUE, 'if (early) throw new IssueRefusal(R.KIN_FIRST, early);', '', ['PI7', 'PI8']),
  M('the-issue-kin-first-is-too-wide', ISSUE, "export const kinFirst = (plan, roles) => kinFirstWords(plan.pending, roles, 'exit');", "export const kinFirst = (plan, roles) => kinFirstWords(plan.pending, ['kin'], 'exit');", ['PI7', 'PI8']),
  M('self-by-root-is-not-checked', ISSUE, "if (home.root && to?.['root-fingerprint'] === home.root.fingerprint) no(", 'if (false) no(', ['PI2']),
  M('self-by-root-refuses-a-shared-name-again', ISSUE, "if (home.root && to?.['root-fingerprint'] === home.root.fingerprint) no(R.SELF", "if (home.root && (to?.['root-fingerprint'] === home.root.fingerprint || to?.name === home.name)) no(R.SELF", ['PI1', 'PI16']),
  M('the-shared-name-is-not-shown', ISSUE, "sameNameAsHome: typeof to?.name", "sameNameAsHome: false && typeof to?.name", ['PI16']),
  M('moves-is-planned-clean', ISSUE, "if (residence === 'moves') no(R.MOVES_LATER", "if (false) no(R.MOVES_LATER", ['PI2', 'PI16']),
  M('a-kin-off-the-list-may-leave', ISSUE, 'if (!kin) {', 'if (false) {', ['PI2']),
  // the suitcase
  M('suitcase-slug-is-not-read', ISSUE, "if (word(e.slug)) no(", 'if (false) no(', ['PI2', 'PI14']),
  M('suitcase-slug-is-a-substring', ISSUE, '(?<![a-z0-9-])${escapeRe(fold(w))}(?![a-z0-9-])', '${escapeRe(fold(w))}', ['PI14']),
  M('suitcase-id-is-not-read', ISSUE, 'if (e.id && text.includes(e.id)) no(', 'if (false) no(', ['PI2']),
  M('suitcase-fingerprint-is-not-read', ISSUE, ["if (e.fingerprint && lower.includes(fold(e.fingerprint))) no(", "lower.includes(fold(e.fingerprint).slice(0, 8))) no("], ['if (false) no(', 'false) no('], ['PI2']),
  M('suitcase-fingerprint-is-case-sensitive', ISSUE, ['lower.includes(fold(e.fingerprint))', 'lower.includes(fold(e.fingerprint).slice(0, 8))) no('], ['text.includes(String(e.fingerprint))', 'false) no('], ['PI2']),
  M('suitcase-8-hex-is-not-read', ISSUE, "lower.includes(fold(e.fingerprint).slice(0, 8))) no(", 'false) no(', ['PI2']),
  M('suitcase-other-names-are-not-read', ISSUE, "word(e[k])) no(", 'false) no(', ['PI2']),
  M('suitcase-is-not-folded-to-nfkc', ISSUE, ".normalize('NFKC')", '', ['PI2']),
  M('suitcase-format-characters-stay', ISSUE, ".replace(/\\p{Cf}/gu, '')", '', ['PI2']),
  M('suitcase-public-key-is-not-read', ISSUE, "if (e['public-key'] && text.includes(e['public-key'])) no(", 'if (false) no(', ['PI2']),
  M('suitcase-garden-name-is-not-read', ISSUE, "if (home?.name && lower.includes(fold(home.name))) no(", 'if (false) no(', ['PI2']),
  M('suitcase-garden-name-is-case-sensitive', ISSUE, 'lower.includes(fold(home.name))', 'text.includes(String(home.name))', ['PI2']),
  M('suitcase-ulid-is-not-read', ISSUE, "if (home?.ulid && lower.includes(fold(home.ulid))) no(", 'if (false) no(', ['PI2']),
  M('the-kins-own-name-is-refused', ISSUE, 'if (e.slug === kin) continue;', '', ['PI14']),
  M('the-suitcase-hash-is-not-the-bytes', ISSUE, "export const suitcaseHash = (text) => sha256(Buffer.from(text, 'utf8'));", "export const suitcaseHash = (text) => sha256(Buffer.from(text.trim(), 'utf8'));", ['PI14']),
  M('the-suitcase-is-not-hashed-into-the-exit', ISSUE, "if (suitcase) statement.suitcase = suitcase;", '', ['PI1']),
  // the certificate
  M('a-certificate-of-another-garden-rides', ISSUE, 'if (s.garden !== home.ulid) no(', 'if (false) no(', ['PI2']),
  M('another-kins-certificate-rides', ISSUE, "if (s['agentic-teammate']?.slug !== kin.slug || s['agentic-teammate']?.fingerprint !== kin.fingerprint) no(", 'if (false) no(', ['PI2']),
  M('a-sponsor-signature-that-does-not-hold-rides', ISSUE, "if (!keyHolds(home.gardener?.['public-key'], bytes, cert.signatures.sponsor)) no(", 'if (false) no(', ['PI2']),
  M('a-teammate-signature-that-does-not-hold-rides', ISSUE, "if (!keyHolds(kin['public-key'], bytes, cert.signatures['agentic-teammate'])) no(", 'if (false) no(', ['PI2']),
  M('a-certificate-signed-by-one-rides', ISSUE, ["typeof cert.signatures.sponsor !== 'string' ||", "if (!keyHolds(home.gardener?.['public-key'], bytes, cert.signatures.sponsor)) no("], ['', 'if (false) no('], ['PI2']),
  M('the-certificate-hash-is-not-in-the-exit', ISSUE, "if (homeCertificate) statement['home-certificate'] = homeCertificate;", '', ['PI1']),
  // the kin's yes
  M('an-exit-is-hashed-without-a-consent', ISSUE, '!RESIDENCES.includes(residence) || !c || typeof to?.name', '!RESIDENCES.includes(residence) || typeof to?.name', ['PI2', 'PI8']),
  M('the-yes-is-not-judged-against-the-exit', ISSUE, 'if (!shape.length) out.push(...consentJudgement(c, statement));', '', ['PI2']),
  M('the-yes-shape-is-not-asked', ISSUE, 'const shape = consentShape(c, ', 'const shape = [] || consentShape(c, ', ['PI2']),
  M('a-yes-that-is-not-a-statement-passes', ISSUE, "if (!isObj(c) || !isObj(c.statement)) return out.push(", "if (false) return out.push(", ['PI2']),
  // the hands
  M('sign-ignores-the-printed-hashes', ISSUE, 'if (printed?.[k] !== plan.hashes[k]) throw', 'if (false) throw', ['PI4']),
  M('sign-takes-an-unprinted-hash', ISSUE, 'for (const k of new Set([...Object.keys(plan.hashes), ...Object.keys(printed ?? {})]))', 'for (const k of Object.keys(printed ?? {}))', ['PI4']),
  M('a-seats-shell-may-sign-as-the-gardener', ISSUE, "if (r === 'gardener' && s && s.hand !== true) throw", 'if (false) throw', ['PI5']),
  M('the-hand-is-any-truthy-thing', ISSUE, "s.hand !== true) throw", 's.hand) throw', ['PI5']),
  M('a-signer-of-another-key-is-taken', ISSUE, '|| s.fingerprint !== fp)', ')', ['PI5']),
  M('a-signature-is-not-held-to-its-key', ISSUE, ["if (!keyHolds(plan.statement[r]['public-key'], bytes, sig)) throw", "const after = passportProblems(passport).filter((p) => p.reason !== R.PENDING);"], ['if (false) throw', 'const after = [];'], ['PI5']),
  M('the-roots-signature-is-not-held-to-its-key', ISSUE, ["if (!keyHolds(input.home.root['public-key'], vb, sig)) throw", "const after = passportProblems(passport).filter((p) => p.reason !== R.PENDING);"], ['if (false) throw', 'const after = [];'], ['PI5']),
  M('roles-are-ignored-and-both-hands-sign', ISSUE, 'const wantRoles = ROLE_ORDER.filter((r) => roles.includes(r));', 'const wantRoles = ROLE_ORDER;', ['PI7']),
  M('the-root-signs-again-for-the-gardeners-hand', ISSUE, "const rootNeeded = plan.vouch && wantRoles.includes('kin') && !hasSigned(input, plan);", 'const rootNeeded = plan.vouch;', ['PI7']),
  M('a-role-already-signed-signs-again', ISSUE, 'if (!plan.pending.includes(r)) continue;', '', ['PI7']),
  M('a-changed-residence-is-added-to-the-old-exit', ISSUE, 'const existing = items.findIndex((i) => exitHashOf(i) === plan.hashes.exit);', 'const existing = items.findIndex((i) => i?.statement?.format === FORMATS.exit);', ['PI7']),
  // the home's side
  M('moves-is-taken-at-home', ISSUE, "if (s.residence === 'moves') throw", 'if (false) throw', ['PI11']),
  M('another-kins-row-takes-the-exit', ISSUE, 'if (row?.slug !== plan.kin) throw', 'if (false) throw', ['PI11']),
  M('a-second-call-adds-the-residence-again', ISSUE, 'const next = have.some((x) => x.exit === entry.exit) ? have : [...have, entry];', 'const next = [...have, entry];', ['PI11']),
  M('the-record-is-named-by-the-kin-not-the-exit', ISSUE, 'path: `${dir}/${plan.hashes.exit}.json`', 'path: `${dir}/${s.kin.slug}.json`', ['PI11']),
  M('the-residence-entry-names-the-wrong-root', ISSUE, "const entry = { root: s.to['root-fingerprint'],", "const entry = { root: s.from.namespace,", ['PI11']),
  M('the-home-field-reaches-the-envelope', KEYS, "    rite: 'bunshin',", "    rite: 'bunshin',\n    residences: reg.agents.map((a) => a.residences),", ['PI12']),
  M('the-home-field-reaches-the-call-home', 'bonsai-garden-keys/lib/call-home.mjs', 'export const TIMEOUT_MS = 20000;', 'export const TIMEOUT_MS = 20000;\nexport const HOME_FIELD = "residences";', ['PI12']),
  // the origin form
  M('the-origin-form-names-the-root-after-all', ISSUE, "from: origin ? { namespace: home.namespace } : {", "from: origin && false ? { namespace: home.namespace } : {", ['PI13']),
  M('a-rooted-home-gives-the-origin-form', ISSUE, 'const origin = !home.root;', 'const origin = !home.root || home.root.fingerprint.startsWith(String(home.root.fingerprint[0]));', ['PI13']),
  M('the-origin-form-carries-a-vouch', ISSUE, 'const vouch = origin\n    ? null', 'const vouch = false\n    ? null', ['PI13']),
  // no clock, no environment, no salt
  M('the-plan-reads-the-clock', ISSUE, 'const problems = [];\n  const no = (reason, detail) => problems.push({ reason, detail });\n  const out = {', 'const problems = [];\n  Date.now();\n  const no = (reason, detail) => problems.push({ reason, detail });\n  const out = {', ['PI9', 'PI10']),
  M('the-plan-reads-the-environment', ISSUE, 'const home = input?.home;', 'const home = input?.home;\n  void process.env.HOME;', ['PI10']),
  M('the-plan-asks-for-a-salt', ISSUE, "import crypto from 'node:crypto';", "import crypto from 'node:crypto';\nimport { rootSalt } from './garden.mjs';", ['PI10']),
  M('the-plan-writes-into-its-input', ISSUE, 'const home = input?.home;', 'const home = input?.home;\n  if (input) input.touched = 1;', ['PI3']),
  M('the-plan-differs-twice', ISSUE, "const out = { problems, hashes: {}, pending: [...ROLE_ORDER],", "const out = { n: (globalThis.__n = (globalThis.__n || 0) + 1), problems, hashes: {}, pending: [...ROLE_ORDER],", ['PI3']),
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
    const n = m.edits.map(([f]) => occurrences(fs.readFileSync(path.join(SKILLS, m.file), 'utf8'), f)).find((k) => k !== 1) ?? 1;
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
    const m = /^(PASS|FAIL)\s+(PI\d+)\b/.exec(line);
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
  const n = m.edits.map(([f]) => occurrences(source, f)).find((k) => k !== 1) ?? 1;
  if (n !== 1) {
    say(false, `${m.name}: its anchor is in ${m.file} ${n} times, not once: the mutant would be inert or wrong, so it is refused`);
    continue;
  }
  const dir = copy(m.name);
  fs.writeFileSync(path.join(dir, m.file), m.edits.reduce((t, [f, to]) => t.replace(f, () => to), source));
  const r = run(dir);
  if (!m.rows.length) {
    say(false, `${m.name}: names no row it must turn red`);
    fs.rmSync(dir, { recursive: true, force: true });
    continue;
  }
  const still = m.rows.filter((row) => r.rows[row] !== 'FAIL');
  say(!still.length, `${m.name}: ${m.rows.join(', ')} red${still.length ? `, but ${still.map((x) => `${x} stayed ${r.rows[x] || 'unread'}`).join(', ')}` : ''}`);
  fs.rmSync(dir, { recursive: true, force: true });
}

fs.rmSync(TMP, { recursive: true, force: true });
console.log(`\n${failed ? `${failed} guard(s) NOT watched to fail` : `all ${MUTANTS.length} planted faults caught, the control green`}`);
process.exit(failed ? 1 : 0);
