// ---
// id: 01MABWNNPV5F965FMSFW6AKQ5D
// title: Mutants for the published-package library — every guard is watched to fail
// type: script
// tended-by: baisai
// created: 2026-12-21
// ---
// Each mutant breaks one guard in a copy of lib/published-package.mjs written beside it (so its relative
// imports resolve), runs test-published-package.mjs against that copy, and must turn the suite red.
// The copy is removed whatever happens. A mutant that leaves the suite green is a guard nobody tests.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const LIB = path.join(HERE, 'lib', 'published-package.mjs');
const SRC = fs.readFileSync(LIB, 'utf8');

const MUTANTS = [
  ['carried-from is not required', "entry['carried-from']?.fingerprint !== fp", 'false'],
  ['the body may sit anywhere', 'entry.path !== `agents/${entry.slug}`', 'false'],
  ['a shared body counts as own', "entry.shintai !== 'own'", 'false'],
  ['any manifest owner is taken', 'manifest.owner !== entry.slug ||', ''],
  ['a custodian manifest is taken', "'custodian' in manifest ||", ''],
  ['the verdict may name another kin', '!line.startsWith(`ok integrity: ${entry.slug} `) ||', 'false ||'],
  ['any key route is taken', "!line.endsWith(' · keys published')", 'false'],
  ['the seal may name another key', 'claim.fingerprint !== fp', 'false'],
  ['bytes may change during the check', "if (!sameBytes(before, after)) throw new Error('package changed during verification');", ''],
  ['symlinks are walked past', "if (e.isSymbolicLink()) throw new Error('package symlink: ' + path.relative(body, p));", 'if (e.isSymbolicLink()) continue;'],
  ['a partial index passes', "if (seen.size !== verified.files.size) throw new Error('complete verified package is not in the index');", ''],
  ['a different staged byte passes', '|| !git([\'cat-file\', \'blob\', m[2]], undefined).equals(bytes)', ''],
  ['a removed manifest drops back to the files', "(Boolean(a['carried-from']) || fs.existsSync(path.join(body, 'MANIFEST.json')))", "fs.existsSync(path.join(body, 'MANIFEST.json'))"],
  ['a symlinked pot parent refuses the package', 'path.join(fs.realpathSync(pot), entry.path)', 'body'],
  ['a missing ledger copy passes', "if (!fs.existsSync(abs)) throw new Error(`the accepted passport is not in the ledger", "if (false) throw new Error(`the accepted passport is not in the ledger"],
  ['the ledger copy need not be in the index', "const bytes = inIndex(rel);", "const bytes = fs.readFileSync(abs);"],
  ['any key seals the ledger copy', "v.meta?.fingerprint !== entry.fingerprint)", "false)"],
  ['a custodian seals the ledger copy', "v.meta?.role !== 'owner' ||", ""],
  ['any signer seals the ledger copy', "v.meta?.signer !== entry.slug ||", ""],
  ['an entry-less ledger copy passes', "if (certsOf(ledger, 'bonsai-garden-entry/1').length !== 1)", "if (false)"],
  ['an exit-less ledger copy passes', "if (!exits.length) throw", "if (false) throw"],
  ['a ledger copy of another kin passes', "if (ledger.slug !== entry.slug) throw", "if (false) throw"],
  ['the package passport may disagree on the exit', "if (!isDeepStrictEqual(certsOf(pkg, 'bonsai-garden-exit/1'), exits))", "if (false)"],
  ['the seal need not be in the index', "const sealBytes = inIndex(sealRel);", "const sealBytes = fs.readFileSync(path.join(pot, sealRel));"],
  ['the record may change during the seal check', "if (!fs.readFileSync(abs).equals(bytes) || !fs.readFileSync(path.join(pot, sealRel)).equals(sealBytes))", "if (false)"],
  ['offline reads as a bad package', 'unreachable is a refusal, never a verdict on the package', 'manifest check failed'],
];

let caught = 0;
for (const [name, from, to] of MUTANTS) {
  if (SRC.split(from).length !== 2) {
    console.log(`BROKEN   ${name}: the text to mutate is not in the library exactly once`);
    continue;
  }
  const copy = path.join(HERE, 'lib', `.mutant-${name.replace(/[^a-z]+/g, '-')}.mjs`);
  fs.writeFileSync(copy, SRC.replace(from, to));
  try {
    const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', path.join(HERE, 'test-published-package.mjs')], {
      encoding: 'utf8',
      env: { ...process.env, PUBLISHED_PACKAGE_TEST_LIB: copy },
    });
    const red = r.status !== 0;
    if (red) caught++;
    console.log(`${red ? 'caught  ' : 'SURVIVED'} ${name}`);
  } finally {
    fs.rmSync(copy, { force: true });
  }
}
// the gate's half: keys.mjs without the deletion pass, as a copy beside it
{
  const KEYS = path.join(HERE, 'bin', 'keys.mjs');
  const src = fs.readFileSync(KEYS, 'utf8');
  const from = "for (const rel of stagedIn(pot, 'D')) {";
  const name = 'a deletion inside a package is never a target';
  if (src.split(from).length !== 2) console.log(`BROKEN   ${name}`);
  else {
    const copy = path.join(HERE, 'bin', '.mutant-deletions.mjs');
    fs.writeFileSync(copy, src.replace(from, "for (const rel of []) {"));
    try {
      const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', path.join(HERE, 'test-published-package.mjs')], {
        encoding: 'utf8',
        env: { ...process.env, PUBLISHED_PACKAGE_TEST_KEYS: copy },
      });
      if (r.status !== 0) caught++;
      console.log(`${r.status !== 0 ? 'caught  ' : 'SURVIVED'} ${name}`);
    } finally {
      fs.rmSync(copy, { force: true });
    }
  }
  MUTANTS.push([name]);
}
console.log(`${caught} of ${MUTANTS.length} mutants caught`);
process.exitCode = caught === MUTANTS.length ? 0 : 1;
