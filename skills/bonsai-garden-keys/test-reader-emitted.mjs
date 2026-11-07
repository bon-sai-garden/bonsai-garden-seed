// ---
// id: 01M67M1R48QFAAJTE4WXMHFT3G
// title: The reader's emission watched to differ nowhere: its answers equal core's over the fixtures, and one changed byte fails the gate
// type: script
// tended-by: baisai
// created: 2026-10-31
// updated: 2026-10-31
// ---
//
// test-reader-emitted.mjs — spec-gardeners-keys.md 0.9.4 §10 (*The door*: "the worker's reader ... equal core's over the fixtures,
// and the drift gate fails when one byte of an emitted copy changes", A16) and §11 (`--keys bundle` reads an envelope through the
// emission, bonsai-garden-sign/lib/attestation-reader.mjs). Core's side of A16; the worker's copy is the site's, held by the same
// fixtures (fixtures-attestation.mjs).
//
//   E1 same exports and same answers: every export of the master is in the emission, and the pure ones agree over samples
//   E2 over every fixture (32: five that the reader takes, a fault planted alone in each of the rest), envelopeProblems,
//      bodyProblems and signatureProblems answer the same problems, reason and detail, in the same order
//   E3 the fixtures prove something: the clean ones read clean, every planted one is seen by the master, and the emission
//      sees exactly what the master sees
//   E4 the emission is self-contained: it imports node:crypto and the sign skill's own ulid-rule.mjs and nothing from the keys
//      or mark skills, and reads no file, no network and no clock (the reader reads none, A47)
//   E5 the drift gate, watched to fail: the committed copy is what the master emits now; one changed byte of it, one changed
//      byte of the master, and a missing copy each make `emit-reader.mjs --check` exit 1 (on a scratch copy of the three skills)
//
//   node skills/bonsai-garden-keys/test-reader-emitted.mjs [--only <row>,<row>]

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as M from './lib/attestation.mjs';
import * as E from '../bonsai-garden-sign/lib/attestation-reader.mjs';
import { fixtures, meaningless } from './fixtures-attestation.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILLS = path.dirname(HERE);
const argv = process.argv.slice(2);
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;
const rows = [];
const t = (name, fn) => rows.push({ name, fn });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

t('E1-same-exports-and-the-pure-ones-agree-over-samples', () => {
  const missing = Object.keys(M).filter((k) => !(k in E));
  const extra = Object.keys(E).filter((k) => !(k in M));
  const body = fixtures()[1].envelope.body;
  const samples = [
    ['canonical', [body]],
    ['signedBytes', [body]],
    ['envelopeHash', [body]],
    ['isRealDay', ['2027-02-29']],
    ['isRealDay', ['2028-02-29']],
    ['isRealDay', ['2027-2-1']],
    ['oneYearAfter', ['2026-10-30']],
    ['oneYearAfter', ['2028-02-29']],
    ['endState', ['2027-10-30', '2027-10-01']],
    ['endState', ['2027-10-30', '2027-11-02']],
    ['endState', [undefined, '2027-11-02']],
    ['contentKey', [body]],
    ['fingerprintOf', [body.garden['root-public-key']]],
    ['fingerprintOf', ['not base64']],
    ['shinOrder', [[...body.shin].reverse()]],
    ['keyHolders', [body]],
    ['keyHolders', [fixtures()[2].envelope.body]],
  ];
  const differ = samples.filter(([f, a]) => !same(Buffer.isBuffer(M[f](...a)) ? M[f](...a).toString('hex') : M[f](...a), Buffer.isBuffer(E[f](...a)) ? E[f](...a).toString('hex') : E[f](...a)));
  const consts = ['FORMAT', 'DOMAIN', 'ROLES', 'NEEDS', 'RENEWAL_DAYS', 'FRESH_DAYS', 'HOLDERS', 'R', 'NO_END_DATE_COST', 'END_DATE_LIMIT'].filter((k) => !same(M[k], E[k]));
  return [missing.length === 0 && extra.length === 0 && differ.length === 0 && consts.length === 0, `missing ${missing}; extra ${extra}; functions that differ ${differ.map((d) => d[0])}; constants that differ ${consts}`];
});

t('E2-over-every-fixture-the-emission-answers-what-the-master-answers-in-full', () => {
  const list = fixtures();
  const wrong = [];
  for (const f of list) {
    const o = { parent: f.parent };
    const a = M.envelopeProblems(f.envelope, o);
    const b = E.envelopeProblems(f.envelope, o);
    const ba = M.bodyProblems(f.envelope.body, o);
    const bb = E.bodyProblems(f.envelope.body, o);
    const sa = M.signatureProblems(f.envelope);
    const sb = E.signatureProblems(f.envelope);
    if (!same(a, b) || !same(ba, bb) || !same(sa, sb)) wrong.push(f.name);
  }
  return [wrong.length === 0, `${list.length} fixtures; differing: ${wrong.join(', ') || 'none'}`];
});

t('E3-the-fixtures-prove-something', () => {
  const list = fixtures();
  const empty = meaningless(list);
  const unseen = list.filter((f) => !f.name.startsWith('ok-') && !E.envelopeProblems(f.envelope, { parent: f.parent }).length).map((f) => f.name);
  const reasons = new Set(list.flatMap((f) => f.want));
  const rows_ = Object.values(M.R);
  const uncovered = rows_.filter((r) => !reasons.has(r));
  return [empty.length === 0 && unseen.length === 0 && uncovered.length === 0, `meaningless ${empty}; planted but unseen by the emission ${unseen}; reader rows no fixture plants ${uncovered}`];
});

t('E4-the-emission-is-self-contained-and-reads-no-file-no-network-no-clock', () => {
  const src = fs.readFileSync(path.join(SKILLS, 'bonsai-garden-sign', 'lib', 'attestation-reader.mjs'), 'utf8');
  const imports = [...src.matchAll(/^import .* from '([^']+)';$/gm)].map((m) => m[1]).sort();
  const reads = ['readFileSync', 'readFile(', 'fetch(', 'require(', 'Date.now()', 'new Date()', 'process.env', 'Math.random', 'import('].filter((s) => src.includes(s));
  return [same(imports, ['./ulid-rule.mjs', 'node:crypto']) && reads.length === 0, `imports ${imports}; reads ${reads}`];
});

t('E5-the-drift-gate-fails-on-one-changed-byte-of-either-and-on-a-missing-copy', () => {
  const run = (root) => spawnSync('node', [path.join(root, 'bonsai-garden-keys', 'lib', 'emit-reader.mjs'), '--check'], { encoding: 'utf8' });
  const live = run(SKILLS);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'emit-reader-'));
  const copy = () => {
    const d = fs.mkdtempSync(path.join(tmp, 'skills-'));
    for (const s of ['bonsai-garden-keys', 'bonsai-garden-sign', 'bonsai-garden-mark'])
      fs.cpSync(path.join(SKILLS, s), path.join(d, s), { recursive: true, filter: (p) => !p.includes('node_modules') });
    return d;
  };
  const flip = (file, from, to) => {
    const s = fs.readFileSync(file, 'utf8');
    if (!s.includes(from)) throw new Error(`no ${from} in ${file}`);
    fs.writeFileSync(file, s.replace(from, to));
  };
  const clean = run(copy());
  const a = copy();
  flip(path.join(a, 'bonsai-garden-sign', 'lib', 'attestation-reader.mjs'), "export const RENEWAL_DAYS = 30;", "export const RENEWAL_DAYS = 31;");
  const emittedChanged = run(a);
  const b = copy();
  flip(path.join(b, 'bonsai-garden-keys', 'lib', 'attestation.mjs'), 'export const RENEWAL_DAYS = 30;', 'export const RENEWAL_DAYS = 29;');
  const masterChanged = run(b);
  const c = copy();
  fs.rmSync(path.join(c, 'bonsai-garden-sign', 'lib', 'attestation-reader.mjs'));
  const missing = run(c);
  // 0.9.6, the door's freshness rule: FRESH_DAYS is one constant, and the emission carries it (the site's door reads it from there)
  const d = copy();
  flip(path.join(d, 'bonsai-garden-sign', 'lib', 'attestation-reader.mjs'), 'export const FRESH_DAYS = 30;', 'export const FRESH_DAYS = 14;');
  const freshEmittedChanged = run(d);
  const e = copy();
  flip(path.join(e, 'bonsai-garden-keys', 'lib', 'attestation.mjs'), 'export const FRESH_DAYS = 30;', 'export const FRESH_DAYS = 31;');
  const freshMasterChanged = run(e);
  fs.rmSync(tmp, { recursive: true, force: true });
  return [
    live.status === 0 && clean.status === 0 && emittedChanged.status === 1 && masterChanged.status === 1 && missing.status === 1 && /DRIFT/.test(emittedChanged.stdout) && freshEmittedChanged.status === 1 && freshMasterChanged.status === 1,
    `the live copy ${live.status}, a clean scratch copy ${clean.status}, one byte of the emission ${emittedChanged.status}, one byte of the master ${masterChanged.status}, no copy ${missing.status}, FRESH_DAYS changed in the emission ${freshEmittedChanged.status} and in the master ${freshMasterChanged.status}`,
  ];
});

let failed = 0;
for (const r of rows) {
  if (only && !only.includes(r.name)) continue;
  let res;
  try {
    res = await r.fn();
  } catch (e) {
    res = [false, `threw: ${e.message.split('\n')[0]}`];
  }
  console.log(`${res[0] ? 'PASS' : 'FAIL'}  ${r.name}  — ${res[1]}`);
  if (!res[0]) failed++;
}
console.log(`\n${rows.length - failed}/${rows.length} passed${failed ? ` — ${failed} FAILED` : ''}`);
process.exit(failed ? 1 : 0);
