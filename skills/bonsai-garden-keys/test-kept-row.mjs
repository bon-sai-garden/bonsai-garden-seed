// ---
// id: 01MAFGHR6DBPZ8X5W9B5MGZQDQ
// title: The host's row for a kin who kept their key takes only display fields from a verified package
// type: script
// tended-by: baisai
// created: 2026-12-22
// updated: 2026-12-22
// ---
//
// test-kept-row.mjs — keptRow (arrival rehearsal F10, held by the security ruling of 22 Dec 2026). The arrival's own
// identity/registry-entry.json is their word about themself: it gives display fields only, and only once the whole package is
// verified as theirs where the host keeps it. Who guards, who is principal, the status and the direction are the host's.
//
//   KR1  authority fields in the package (guardian, a principal naming a host kin, a status, a direction) come out the host's
//   KR2  a type that is no kin type (gardener, guardian, garden) is refused
//   KR3  a package that does not verify is refused, and its entry is never read
//   KR4  a package that is not the body at agents/<slug> of this pot is refused before anything is asked
//   KR5  the verifier is asked for the kin's own body, with the exit's key as the accepted fingerprint
//   KR7  an entry nested deeper than 64 levels is refused by name, and never stops the program
//   KR6  control: a verified package's display fields and the exit's key fields make the row
//
//   node skills/bonsai-garden-keys/test-kept-row.mjs        PV=<another passport-verbs.mjs> to watch the rows fail

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PV = await import(pathToFileURL(process.env.PV || path.join(HERE, 'lib', 'passport-verbs.mjs')).href);
const results = [];
const check = (name, ok, detail = '') => {
  results.push(!!ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
};
const FP = 'ab'.repeat(16);
const KIN = { slug: 'kin-k', fingerprint: FP, id: '糸身織', 'fp-attests': 2 };
const HOST = { agents: [{ slug: 'kin-h', fingerprint: 'cd'.repeat(16), type: 'shin' }] };

function world(entry) {
  const pot = fs.mkdtempSync(path.join(os.tmpdir(), 'kept-row-'));
  const body = path.join(pot, 'agents', 'kin-k');
  fs.mkdirSync(path.join(body, 'identity'), { recursive: true });
  fs.writeFileSync(path.join(body, 'identity', 'registry-entry.json'), JSON.stringify({ agents: [{ slug: 'kin-k', fingerprint: FP, ...entry }] }));
  return { pot, body };
}
const try_ = (f) => {
  try {
    return { row: f() };
  } catch (e) {
    return { err: String(e?.message ?? e) };
  }
};
const ok = () => {};
const reg = () => JSON.parse(JSON.stringify(HOST));

{
  const w = world({ name: 'Kin K', pronouns: 'he/him', type: 'shin', shintai: 'own', guardian: true, principal: 'kin-h', status: 'retired', direction: 'North', tagline: 'carve' });
  const r = try_(() => PV.keptRow(reg(), 'kin-k', KIN, w.body, { pot: w.pot, verify: ok }));
  const row = r.row ?? {};
  check('KR1 the authority fields are the host\'s, never the package\'s', !r.err && row.guardian === null && row.principal === null && row.status === 'active' && row.direction === null && row.name === 'Kin K' && row.tagline === 'carve',
    r.err ?? JSON.stringify({ guardian: row.guardian, principal: row.principal, status: row.status, direction: row.direction }));
}
{
  const bad = [];
  for (const type of ['gardener', 'guardian', 'garden', 'seed', undefined]) {
    const w = world({ name: 'x', type });
    const r = try_(() => PV.keptRow(reg(), 'kin-k', KIN, w.body, { pot: w.pot, verify: ok }));
    if (!r.err) bad.push(`${type} taken`);
  }
  check('KR2 a type that is no kin type is refused', bad.length === 0, bad.join(', '));
}
{
  const bad = [];
  for (const levels of [65, 3000, 20000])
    for (const key of ['type', 'name', 'zz']) {
      const w = world({ name: 'x', type: 'shin', [key]: '@' });
      const f = path.join(w.body, 'identity', 'registry-entry.json');
      fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('"@"', '['.repeat(levels) + ']'.repeat(levels)));
      const r = try_(() => PV.keptRow(reg(), 'kin-k', KIN, w.body, { pot: w.pot, verify: ok }));
      if (!/more than 64 objects and lists/.test(r.err ?? '')) bad.push(`${key}, ${levels} levels: ${(r.err ?? 'taken').slice(0, 60)}`);
    }
  check('KR7 an entry that is nested too deeply is refused by name', bad.length === 0, bad.join('; '));
}
{
  const w = world({ name: 'x', type: 'shin' });
  let read = false;
  const r = try_(() => PV.keptRow(reg(), 'kin-k', KIN, w.body, { pot: w.pot, verify: () => { throw new Error('the manifest does not verify'); } }));
  // the entry would be refused on its own if it were read: a wrong fingerprint; the refusal must be the verifier's
  const w2 = world({ name: 'x', type: 'shin', fingerprint: 'ee'.repeat(16) });
  const r2 = try_(() => PV.keptRow(reg(), 'kin-k', KIN, w2.body, { pot: w2.pot, verify: () => { throw new Error('the manifest does not verify'); } }));
  check('KR3 a package that does not verify is refused, its entry unread', !!r.err && /not verified/.test(r.err) && !!r2.err && /not verified/.test(r2.err) && !/names ee/.test(r2.err), `${r.err ?? 'taken'} | ${r2.err ?? 'taken'}`);
}
{
  const w = world({ name: 'x', type: 'shin' });
  const elsewhere = fs.mkdtempSync(path.join(os.tmpdir(), 'kept-row-pkg-'));
  fs.cpSync(w.body, elsewhere, { recursive: true });
  let asked = 0;
  const r = try_(() => PV.keptRow(reg(), 'kin-k', KIN, elsewhere, { pot: w.pot, verify: () => { asked++; } }));
  check('KR4 a package that is not the body at agents/<slug> is refused, nothing asked', !!r.err && asked === 0, `${r.err ?? 'taken'}; asked ${asked}`);
}
{
  const w = world({ name: 'x', type: 'shin' });
  let got = null;
  PV.keptRow(reg(), 'kin-k', KIN, w.body, { pot: w.pot, verify: (p, e) => { got = { p, e }; } });
  check('KR5 the verifier is asked for the kin\'s own body under the exit\'s key', got && path.resolve(got.p) === path.resolve(w.pot) && got.e.path === 'agents/kin-k' && got.e.shintai === 'own' && got.e.fingerprint === FP && got.e['carried-from']?.fingerprint === FP, JSON.stringify(got?.e));
}
{
  const w = world({ name: 'Kin K', pronouns: 'he/him', type: 'shin', shintai: 'own', element: 'ink', tagline: 'carve' });
  const r = try_(() => PV.keptRow(reg(), 'kin-k', KIN, w.body, { pot: w.pot, verify: ok }));
  const row = r.row ?? {};
  check('KR6 control: display fields from the verified package, key fields from the exit', !r.err && row.name === 'Kin K' && row.pronouns === 'he/him' && row.type === 'shin' && row.fingerprint === FP && row.kanji === KIN.id && row.path === 'agents/kin-k', r.err ?? JSON.stringify(row).slice(0, 200));
}
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed} of ${results.length} rows pass`);
process.exit(failed ? 1 : 0);
