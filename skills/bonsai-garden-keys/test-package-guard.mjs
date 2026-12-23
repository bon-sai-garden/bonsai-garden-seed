// ---
// id: 01MAFD4A17P6VPSV3TWD1R8BA4
// title: The one package rule (lib/package-guard.mjs) and its command (bin/package-of.mjs), each case watched to fail
// type: script
// tended-by: baisai
// created: 2026-12-22
// updated: 2026-12-22
// ---
//
// test-package-guard.mjs — sealedPackageOf and package-of.mjs (arrival rehearsal F12 and F16; the security ruling of 22 Dec 2026).
//
//   PG1  a file of a package (MANIFEST.json at its root) is inside      PG9   a link outside the package, pointing in, is inside
//   PG2  a file deep in it, not yet written, is inside                  PG10  a link inside the package, pointing out, is inside
//   PG3  MANIFEST.json itself is inside                                 PG11  a case variant of the package's path is inside (where the disk folds case)
//   PG4  its seal alone marks a package (the manifest removed)          PG12  a home file is not inside
//   PG5  an arrival's row marks it with both removed                    PG13  a path outside the garden, or the garden itself: an error
//   PG6  .. that climbs back into the package is inside                 PG14  the command answers one JSON line a path, exit 0
//   PG7  .. that climbs from home into the package is inside            PG15  the command, a roster it cannot read: exit 2, an error line, no answer
//   PG16 the command, a repo with no roster: no arrival rows, the manifest marks still decide
//   PG8  a folder of the garden that is not a package is not inside     PG13b a link that leads outside the garden: an error
//   M    each mark and each walk taken out of a copy: its row goes red (the written path's outside check is held twice, by the resolved one too)
//
//   node skills/bonsai-garden-keys/test-package-guard.mjs [--lib <a package-guard.mjs>]

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const LIB = path.join(HERE, 'lib', 'package-guard.mjs');
const CMD = path.join(HERE, 'bin', 'package-of.mjs');
const at = process.argv.indexOf('--lib');

function garden() {
  const g = fs.mkdtempSync(path.join(os.tmpdir(), 'package-guard-'));
  const w = (rel, s = 'x') => {
    fs.mkdirSync(path.dirname(path.join(g, rel)), { recursive: true });
    fs.writeFileSync(path.join(g, rel), s);
  };
  w('agents/registry.json', JSON.stringify({ agents: [
    { slug: 'kiko', path: 'agents/kiko' },
    { slug: 'pkg', path: 'agents/pkg' },
    { slug: 'gone', path: 'agents/gone', 'carried-from': { fingerprint: 'ab' } },
    { slug: 'sealonly', path: 'agents/sealonly' },
  ] }));
  w('agents/pkg/MANIFEST.json', '{}');
  w('agents/pkg/references/about-me.md');
  w('agents/sealonly/.MANIFEST.json.bonsaisig', '{}');
  w('agents/sealonly/SKILL.md');
  w('agents/gone/SKILL.md');
  w('agents/kiko/SKILL.md');
  w('home/pkg/memory/working-state.md');
  fs.symlinkSync(path.join(g, 'agents/pkg/references'), path.join(g, 'home/pkg/into'));
  fs.symlinkSync(path.join(g, 'home/pkg/memory'), path.join(g, 'agents/pkg/out'));
  fs.symlinkSync(os.tmpdir(), path.join(g, 'home/pkg/away'));
  return g;
}

async function rows(lib) {
  const { sealedPackageOf } = await import(pathToFileURL(lib).href + `?${Math.random()}`);
  const g = garden();
  const reg = JSON.parse(fs.readFileSync(path.join(g, 'agents/registry.json'), 'utf8'));
  const pk = (rel) => {
    try {
      return sealedPackageOf(g, rel, reg).package;
    } catch (e) {
      return `error: ${e.message}`;
    }
  };
  const folds = fs.existsSync(path.join(g, 'AGENTS/PKG/MANIFEST.json'));
  const out = {
    PG1: pk('agents/pkg/references/about-me.md') === 'agents/pkg',
    PG2: pk('agents/pkg/assets/new/deep.md') === 'agents/pkg',
    PG3: pk('agents/pkg/MANIFEST.json') === 'agents/pkg',
    PG4: pk('agents/sealonly/SKILL.md') === 'agents/sealonly',
    PG5: pk('agents/gone/SKILL.md') === 'agents/gone',
    PG6: pk('agents/pkg/../pkg/patterns.md') === 'agents/pkg',
    PG7: pk('home/pkg/../../agents/pkg/patterns.md') === 'agents/pkg',
    PG8: pk('agents/kiko/SKILL.md') === null,
    PG9: pk('home/pkg/into/about-me.md') === 'agents/pkg',
    PG10: pk('agents/pkg/out/working-state.md') === 'agents/pkg',
    PG11: !folds || pk('Agents/Pkg/patterns.md') === 'agents/pkg',
    PG12: pk('home/pkg/memory/working-state.md') === null,
    PG13: String(pk('../elsewhere.md')).startsWith('error:') && String(pk('.')).startsWith('error:') && String(pk('/etc/hosts')).startsWith('error:'),
    PG13b: String(pk('home/pkg/away/x.md')).startsWith('error:'),
  };
  return { out, g };
}

const results = [];
const check = (name, ok, detail = '') => {
  results.push(!!ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
};
const WORDS = {
  PG1: 'a file of a package is inside', PG2: 'a file not yet written, deep in it, is inside', PG3: 'MANIFEST.json itself is inside',
  PG4: 'its seal alone marks a package', PG5: "an arrival's row marks it with both removed", PG6: '.. back into the package is inside',
  PG7: '.. from home into the package is inside', PG8: 'a body that is no package is not inside', PG9: 'a link from home pointing in is inside',
  PG10: 'a link in the package pointing out is inside', PG11: 'a case variant is inside (where the disk folds case)', PG12: 'a home file is not inside',
  PG13: 'outside the garden, or the garden itself: an error',
  PG13b: 'a link that leads outside the garden: an error',
};
const lib = at >= 0 ? path.resolve(process.argv[at + 1]) : LIB;
const { out, g } = await rows(lib);
for (const [k, w] of Object.entries(WORDS)) check(`${k} ${w}`, out[k]);
if (at < 0) {
  let r = spawnSync(process.execPath, [CMD, '--pot', g, '--', 'agents/pkg/patterns.md', 'home/pkg/x.md'], { encoding: 'utf8' });
  const lines = r.stdout.trim().split('\n').map((l) => JSON.parse(l));
  check('PG14 the command answers one line a path, exit 0', r.status === 0 && lines.length === 2 && lines[0].inside === true && lines[0].package === 'agents/pkg' && lines[1].inside === false, r.stdout.trim());
  fs.rmSync(path.join(g, 'agents/registry.json'));
  r = spawnSync(process.execPath, [CMD, '--pot', g, '--', 'agents/pkg/patterns.md', 'agents/gone/SKILL.md'], { encoding: 'utf8' });
  const nr = r.stdout.trim().split('\n').map((l) => JSON.parse(l));
  check('PG16 a repo with no roster: no arrival rows, the manifest still marks', r.status === 0 && nr[0].inside === true && nr[1].inside === false, r.stdout.trim());
  fs.writeFileSync(path.join(g, 'agents/registry.json'), '{ not json');
  r = spawnSync(process.execPath, [CMD, '--pot', g, '--', 'home/pkg/x.md'], { encoding: 'utf8' });
  check('PG15 a roster it cannot read: exit 2, an error line, no answer', r.status === 2 && /"error"/.test(r.stdout) && !/"inside"/.test(r.stdout), `exit ${r.status}: ${r.stdout.trim()}`);
  console.log('M: each mark and each walk taken out of a copy');
  const src = fs.readFileSync(LIB, 'utf8');
  const MUT = [
    ['the-manifest-does-not-mark', "lexists(path.join(d, 'MANIFEST.json')) || ", '', 'PG1'],
    ['its-seal-does-not-mark', "lexists(path.join(d, '.MANIFEST.json.bonsaisig')) || ", '', 'PG4'],
    ['the-roster-does-not-mark', ' || arrived.has(d)', '', 'PG5'],
    ['only-the-resolved-path-is-walked', "walk(isDir(written) ? written : path.dirname(written), lexRoot) ?? ", '', 'PG10'],
    ['only-the-written-path-is-walked', " ?? walk(isDir(real) ? real : path.dirname(real), realRoot)", '', 'PG9'],
    ['a-path-resolving-outside-is-not-an-error', "if (!inside(realRoot, real) || real === realRoot) throw", 'if (false) throw', 'PG13b'],
  ];
  for (const [name, from, to, row] of MUT) {
    if (src.split(from).length !== 2) {
      check(`M ${name}`, false, 'its anchor is not in the library exactly once');
      continue;
    }
    const copy = path.join(HERE, 'lib', `.mutant-package-guard-${name}.mjs`);
    try {
      fs.writeFileSync(copy, src.replace(from, to));
      const m = await rows(copy);
      check(`M ${name}: ${row} goes red`, m.out[row] === false);
    } finally {
      fs.rmSync(copy, { force: true });
    }
  }
}
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed} of ${results.length} rows pass`);
process.exit(failed ? 1 : 0);
