// ---
// id: 01M9BVXFMJRNXPPCJ8JBSP3HKP
// title: A garden with no guardian reaches a registry, and says plainly what is not yet possible
// type: script
// tended-by: baisai
// created: 2026-12-08
// updated: 2026-12-08
// ---
// Found at the first outside planting (2026-12-08): the planting runbook (6.1) says a garden may have no guardian, with no ID
// drawn for the slot, and `seed` built the slot's entry unconditionally, so such a garden never got a registry.
// `seed --no-guardian` says so on purpose: a forgotten `identity` is still refused, since a registry is written once.
// Throwaway keys, a fake site, no network.
//
//   node skills/bonsai-garden-keys/test-no-guardian.mjs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeWorld, pp, PASS } from './test-support.mjs';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const W = await makeWorld({ label: 'no-guardian' });
for (const rel of ['lore/human-covenant.md', 'agents/shared/codex.md']) {
  fs.mkdirSync(path.dirname(path.join(W.core, rel)), { recursive: true });
  fs.copyFileSync(path.join(SRC, rel), path.join(W.core, rel));
}
const results = [];
const out = (r) => `exit ${r.code}: ${(r.stdout + r.stderr).trim().split('\n').slice(-2).join(' | ')}`.slice(0, 300);
function check(name, ok, note = '') {
  results.push(!!ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  — ${note}`}`);
}
const B = W.B;
const SET = JSON.parse(
  fs.readFileSync(path.join(W.core, 'skills', 'bonsai-garden-mark', 'kanji-1024-v1.2.json'), 'utf8'),
).kanji;

/** The arc up to seed with one companion; the guardian's slot gets only what `slot` names. */
async function upToSeed(name, slot = []) {
  const pot = W.newPot(name);
  const step = (args, input = pp(PASS)) => {
    const r = W.run(args, { input });
    if (r.code !== 0) throw new Error(`${args.slice(0, 2).join(' ')}: ${out(r)}`);
  };
  step(['id', '--pot', pot, '--name', name, '--gardener', 'ana', '--shin', 'kiko'], '');
  step(['mint', '--pot', pot, '--lab-preview', ...B], pp(PASS, PASS));
  const exp = path.join(W.dir, `${name}.sealed`);
  step(['recover', 'export', '--pot', pot, '--out', exp, ...B], pp(PASS, `${PASS}-export`, `${PASS}-export`));
  step(['recover', 'drill', '--pot', pot, '--file', exp, '--passphrase-stdin'], pp(`${PASS}-export`));
  step(['namespace', '--pot', pot, ...B]);
  for (const [slug, a] of [['ana', 21], ['kiko', 26]])
    step(['identity', slug, '--pot', pot, '--pair', SET[a].char + SET[a + 1].char, '--fp-attests', '1', ...B]);
  if (slot.includes('identity')) step(['identity', 'bonsai-shin', '--pot', pot, '--fp-attests', '1', ...B]);
  for (const slug of [name, 'ana', 'kiko']) step(['derive', slug, '--pot', pot, ...B]);
  return pot;
}
const seed = async (pot, ...more) =>
  W.run(['seed', '--pot', pot, '--bonsai-entry', await W.bonsaiEntry(), ...more, ...B], { input: pp(PASS) });
const registry = (pot) => {
  const f = path.join(pot, 'agents', 'registry.json');
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).agents.map((a) => a.slug) : null;
};

const pot = await upToSeed('marta');
let r = await seed(pot);
check(
  'without the flag a missing guardian is still refused, and the refusal names the flag',
  r.code !== 0 && /--no-guardian/.test(r.stderr + r.stdout) && registry(pot) === null,
  out(r),
);
r = await seed(pot, '--no-guardian');
check(
  'seed --no-guardian writes the registry without the slot',
  r.code === 0 && String(registry(pot)) === 'marta,ana,bonsai,kiko',
  `${out(r)} · ${registry(pot)}`,
);
check('and plants no home for the guardian', !fs.existsSync(path.join(pot, 'home', 'bonsai-shin')));
r = await seed(pot, '--no-guardian');
check('a second seed --no-guardian accepts the same registry', r.code === 0, out(r));
r = W.run(['status', '--pot', pot]);
check(
  'status reads identity and derive as done: there is no guardian to wait for',
  /✓ identity/.test(r.stdout) && /✓ derive/.test(r.stdout) && /✓ seed/.test(r.stdout),
  r.stdout,
);
r = W.run(['attest', '--pot', pot, '--no-end-date', ...B], { input: pp(PASS) });
check(
  'attest refuses in plain words: the list is signed by a guardian, and this garden has none; nothing written',
  r.code !== 0 &&
    /has no guardian/.test(r.stderr + r.stdout) &&
    !/run identity/.test(r.stderr + r.stdout) &&
    !fs.existsSync(path.join(pot, 'garden-attestation.json')),
  out(r),
);
fs.mkdirSync(path.join(pot, 'agents', 'kiko'), { recursive: true }); // the companion's body (planting 7b, in one line)
fs.writeFileSync(path.join(pot, 'agents', 'kiko', 'SKILL.md'), "---\nname: kiko\nversion: '1.0.0'\n---\n# kiko\n");
r = W.run(['covenant', 'write', '--pot', pot, '--name', 'Ana']);
check('covenant write works in a garden with no guardian', r.code === 0, out(r));

const half = await upToSeed('nils', ['identity']);
r = await seed(half, '--no-guardian');
check(
  'a slot that has an ID is not "no guardian": refused, nothing written',
  r.code !== 0 && /bonsai-shin/.test(r.stderr + r.stdout) && registry(half) === null,
  out(r),
);

console.log(`\n${results.filter(Boolean).length}/${results.length} pass`);
process.exit(results.every(Boolean) ? 0 : 1);
