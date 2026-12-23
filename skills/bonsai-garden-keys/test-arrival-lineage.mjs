// ---
// id: 01MAF4D1NGE0Y9QT52N7TGYTPT
// title: An arrival's lineage, as the builder packs it: the enter reads the attestation where the package keeps it, and the notes it leaves carry an id the pot can seal (arrival rehearsal F8, F9)
// type: script
// tended-by: baisai
// created: 2026-12-22
// ---
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { packageOf, noteText, ATTESTATION_AT } from './lib/passport-verbs.mjs';
import { readId, whyBad } from '../bonsai-garden-sign/lib/ulid-rule.mjs';

const rows = [];
const row = (name, ok, detail) => rows.push({ name, ok: !!ok, detail });
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'arrival-lineage-'));
const put = (dir, rel, text) => {
  fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  fs.writeFileSync(path.join(dir, rel), text);
};

// AL1 the builder's place: identity/bunshin-attestation.md and its seal beside it
{
  const d = tmp();
  put(d, 'identity/bunshin-attestation.md', 'the parent says so\n');
  put(d, 'identity/.bunshin-attestation.md.bonsaisig', '{"seal":"of the parent"}\n');
  const p = packageOf(d);
  row('AL1-the-builders-place-is-read', p.attestation === 'the parent says so\n' && p.attestationSeal === '{"seal":"of the parent"}\n', `attestation ${JSON.stringify(p.attestation)}, seal ${JSON.stringify(p.attestationSeal)}`);
}
// AL2 both places: the builder's wins, since the move-in check compares the pot's copy with it
{
  const d = tmp();
  put(d, 'identity/bunshin-attestation.md', 'the built one\n');
  put(d, 'attestation.md', 'a hand-made one\n');
  const p = packageOf(d);
  row('AL2-the-builders-place-wins', p.attestation === 'the built one\n' && ATTESTATION_AT[0] === 'identity/bunshin-attestation.md', `read ${JSON.stringify(p.attestation)}`);
}
// AL3 a link at the builder's place is not read through, and the reader does not fall back to the root's copy
{
  const d = tmp();
  put(d, 'attestation.md', 'a hand-made one\n');
  put(d, 'elsewhere.md', 'not this\n');
  fs.mkdirSync(path.join(d, 'identity'));
  fs.symlinkSync(path.join(d, 'elsewhere.md'), path.join(d, 'identity/bunshin-attestation.md'));
  const p = packageOf(d);
  row('AL3-a-link-is-not-read-and-no-fallback', p.attestation === null && (p.unreadable ?? []).some((u) => /not a regular file/.test(u.why)), `attestation ${JSON.stringify(p.attestation)}, unreadable ${JSON.stringify(p.unreadable)}`);
}
// AL4 a hand-made package with only the root's copy still reads
{
  const d = tmp();
  put(d, 'attestation.md', 'a hand-made one\n');
  put(d, '.attestation.md.bonsaisig', '{"s":1}\n');
  const p = packageOf(d);
  row('AL4-the-roots-copy-still-reads', p.attestation === 'a hand-made one\n' && p.attestationSeal === '{"s":1}\n', `read ${JSON.stringify(p.attestation)}`);
}
// AL5 a note carries a generated id in its header, one the id rule takes, and two notes never share one
{
  const a = noteText('k: lineage not attested', 'k', 'body\n');
  const b = noteText('k: lineage not attested', 'k', 'body\n');
  const ia = readId(a, 'NOT-ATTESTED.md');
  const ib = readId(b, 'NOT-ATTESTED.md');
  const idA = ia[0] ? ia[1] : null; // readId: [carries, id, problem]
  const idB = ib[0] ? ib[1] : null;
  row('AL5-a-note-carries-a-generated-id', idA && !whyBad(idA) && idA !== idB && a.endsWith('body\n'), `ids ${idA} ${idB}; whyBad ${idA ? whyBad(idA) : 'no id'}`);
}

let bad = 0;
for (const r of rows) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name} — ${r.detail}`);
  if (!r.ok) bad++;
}
console.log(`\n${rows.length - bad} of ${rows.length} rows pass`);
process.exit(bad ? 1 : 0);
