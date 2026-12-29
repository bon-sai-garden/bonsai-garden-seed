// ---
// id: 01M699ZGDXG1YNPBPANBJHQZSS
// title: Each guard of the keyed marks watched to fail: test-keyed-marks.mjs against copies of core with one guard broken
// type: script
// tended-by: baisai
// created: 2026-10-31
// updated: 2026-10-31
// ---
//
// test-keyed-marks-mutants.mjs — "a guard is not trusted until it has been watched to fail". Each mutant is a scratch copy of the three
// skills with ONE guard of spec-gardeners-keys §6.7 taken out (an anchor in namespace.mjs or keys.mjs, replaced); the rows of
// test-keyed-marks.mjs that name that guard are run against it and every one of them must go red. An unbroken copy runs the same
// rows beside them as the control: they must be green, or a red proves nothing.
//
//   node skills/bonsai-garden-keys/test-keyed-marks-mutants.mjs              every mutant, then the control
//   node skills/bonsai-garden-keys/test-keyed-marks-mutants.mjs --only a,b   the named mutants (the control always runs)
//   node skills/bonsai-garden-keys/test-keyed-marks-mutants.mjs --list
//
// K1 is not mutated here: it is the derivation, and the derivation is Mori-shin's (derive-key.mjs is hers). K9's own planted leaks
// (a build that prints Σ, a build that writes it into garden.json) are rows of test-keyed-marks.mjs and are caught there.
// Nothing here touches the real tree: the copies live in a scratch directory made by this run.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// An argument this script does not read would start the whole suite: refused, before any work (27 Dec).
const FLAGS = { '--only': 1, '--list': 0 }; // how many values each takes
for (let i = 2; i < process.argv.length; i += 1 + FLAGS[process.argv[i]]) {
  const a = process.argv[i];
  if (!Object.hasOwn(FLAGS, a) || (FLAGS[a] && (process.argv[i + 1] ?? '--').startsWith('--'))) {
    console.error(`unknown argument or missing value: ${a}; known: --only <value> --list`);
    process.exit(2);
  }
}

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, '..', '..');
const TMP = fs.mkdtempSync(path.join(process.env.KEYS_TEST_TMP || os.tmpdir(), 'keyed-mutants-'));
const argv = process.argv.slice(2);
const NS = 'skills/bonsai-garden-mark/namespace.mjs';
const KEYS = 'skills/bonsai-garden-keys/bin/keys.mjs';

const MUTANTS = [
  { name: 'open-digest-changed', file: NS, from: "    : createHash('sha256').update(str, 'utf8').digest();", to: "    : createHash('sha256').update(`${str} `, 'utf8').digest();", rows: ['K2', 'K12'] },
  { name: 'open-draw-changed', file: NS, from: "    const h0 = createHash('sha256').update(prefix, 'utf8');", to: "    const h0 = createHash('sha256').update(`${prefix} `, 'utf8');", rows: ['K3'] },
  { name: 'attempts-ignore-the-secret', file: NS, from: "  const digest = digesterFor(`${base}#`, secret);\n  const takenS", to: "  const digest = digesterFor(`${base}#`, null);\n  const takenS", rows: ['K3', 'K4', 'K7'] },
  { name: 'namespace-search-ignores-the-secret', file: NS, from: '  for (const [n, idx] of nonces(name, max, secret)) {', to: '  for (const [n, idx] of nonces(name, max, null)) {', rows: ['K3'] },
  { name: 'keyed-check-without-a-secret', file: NS, from: "  if (form === 'keyed' && !secret)", to: '  if (false)', rows: ['K8'] },
  { name: 'an-unknown-form-is-taken', file: NS, from: '  if (top.mark_digest !== MARK_DIGEST_KEYED)', to: '  if (false)', rows: ['K5'] },
  { name: 'a-mixed-file-is-taken', file: NS, from: "    if (own(e, 'mark_digest')) throw", to: '    if (false) throw', rows: ['K5'] },
  { name: 'a-secret-key-is-taken', file: NS, from: "      if (SECRET_KEYS.includes(k.toLowerCase())) throw", to: '      if (false) throw', rows: ['K5'] },
  { name: 'the-argv-secret-flag', file: NS, from: "['name', 'slug', 'garden', 'pair'].includes(k)", to: "['name', 'slug', 'garden', 'pair', 'secret'].includes(k)", rows: ['K13'] },
  { name: 'a-short-secret-on-stdin', file: NS, from: '  if (!/^[0-9a-fA-F]{64}$/.test(t))', to: '  if (!/^[0-9a-fA-F]{2,64}$/.test(t))', rows: ['K13'] },
  {
    name: 'namespace-reads-custody-after-asking-the-origin',
    file: KEYS,
    from: "  let master = null;\n  if (keyed) {\n    master = await readMaster(ctx, g);\n    held.sigma = sigmaOf(ctx, g, master.hex);\n  }\n  const ex = await reservedRule(ctx);\n  const r = searchNamespace",
    to: "  let master = null;\n  const ex = await reservedRule(ctx);\n  if (keyed) {\n    master = await readMaster(ctx, g);\n    held.sigma = sigmaOf(ctx, g, master.hex);\n  }\n  const r = searchNamespace",
    rows: ['K6'],
  },
  { name: 'candidates-draw-open', file: KEYS, from: "  const keyed = potForm(locks) === 'keyed';", to: "  const keyed = potForm(locks) === 'keyed' && !ctx.f.candidates;", rows: ['K6', 'K7'] },
  { name: 'identity-reads-custody-twice', file: KEYS, from: '  const { hex } = master || (await readMaster(ctx, g));\n  // point 5 (i)', to: '  const { hex } = await readMaster(ctx, g);\n  // point 5 (i)', rows: ['K6'] },
  { name: 'namespace-writes-an-open-lock', file: KEYS, from: '  const locks = keyed ? { mark_digest: MARK_DIGEST_KEYED, ...read } : read;', to: '  const locks = read;', rows: ['K5b', 'K6'] },
  { name: 'an-open-garden-turns-keyed', file: KEYS, from: "  return locks._garden || Object.keys(locks.agents || {}).length ? 'open' : 'new';", to: "  return 'keyed';", rows: ['K6'] },
  { name: 'no-draw-estimate', file: KEYS, from: '  if (held.sigma && pair) {', to: '  if (false) {', rows: ['K14b'] },
];

const sh = (cmd, args, opts = {}) => spawnSync(cmd, args, { encoding: 'utf8', timeout: 3_000_000, ...opts });

function stage(label, mutant) {
  const dir = fs.mkdtempSync(path.join(TMP, `${label}-`));
  for (const sk of ['bonsai-garden-keys', 'bonsai-garden-sign', 'bonsai-garden-mark']) fs.cpSync(path.join(SRC, 'skills', sk), path.join(dir, 'skills', sk), { recursive: true });
  fs.mkdirSync(path.join(dir, 'tools'), { recursive: true });
  fs.copyFileSync(path.join(SRC, 'tools', 'ulid.py'), path.join(dir, 'tools', 'ulid.py'));
  if (mutant) {
    const f = path.join(dir, mutant.file);
    const s = fs.readFileSync(f, 'utf8');
    if (s.split(mutant.from).length !== 2) throw new Error(`${mutant.name}: the anchor is not there exactly once: ${JSON.stringify(mutant.from.slice(0, 70))}`);
    fs.writeFileSync(f, s.replace(mutant.from, () => mutant.to));
  }
  return dir;
}
function rows(dir, only) {
  const r = sh(process.execPath, [path.join(dir, 'skills', 'bonsai-garden-keys', 'test-keyed-marks.mjs'), '--only', only.join(',')], { cwd: dir });
  const out = {};
  for (const l of r.stdout.split('\n')) {
    const m = l.match(/^(PASS|FAIL)\s+(K\d+[bd]?)\s/);
    if (m) out[m[2]] = m[1];
  }
  return out;
}

if (argv.includes('--list')) {
  for (const m of MUTANTS) console.log(`${m.name.padEnd(48)}${m.rows.join(', ')}`);
  process.exit(0);
}
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;
const allRows = [...new Set(MUTANTS.flatMap((m) => m.rows))];
let bad = 0;
const control = rows(stage('control', null), only ? [...new Set(MUTANTS.filter((m) => only.includes(m.name)).flatMap((m) => m.rows))] : allRows);
for (const [k, v] of Object.entries(control)) if (v !== 'PASS') bad++;
console.log(`control (no mutation)${' '.repeat(27)}${Object.entries(control).map(([k, v]) => `${k} ${v}`).join(', ')}`);
for (const m of MUTANTS) {
  if (only && !only.includes(m.name)) continue;
  const res = rows(stage(m.name, m), m.rows);
  const killed = m.rows.every((k) => res[k] === 'FAIL');
  if (!killed) bad++;
  console.log(`${m.name.padEnd(48)}${killed ? 'KILLED' : 'SURVIVED'}   ${m.rows.map((k) => `${k} ${res[k] || '?'}`).join(', ')}`);
}
console.log(`\n${bad ? `${bad} mutant(s) not killed, or control not green` : 'every mutant killed, the control green'}`);
fs.rmSync(TMP, { recursive: true, force: true });
process.exit(bad ? 1 : 0);
