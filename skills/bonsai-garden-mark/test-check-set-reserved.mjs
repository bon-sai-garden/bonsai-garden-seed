// ---
// id: 01M69S4SKXYP5FTWT7D0X4H31N
// title: check-set.mjs --reserved, the drift gate's delegation, watched to fail before it was written (spec-gardeners-keys §6.5)
// type: script
// tended-by: mori-shin
// created: 2026-10-31
// updated: 2026-10-31
// ---
//
// test-check-set-reserved.mjs — `check-set.mjs --reserved [--registry <path>] [--staged]` is the mark skill's own
// door to the reserved set's drift gate, which `reserved-marks.mjs check` is the one master of (spec §6.5: "delegated to by
// `check-set.mjs --reserved`"). What it must be is a relay and nothing that decides: the same exit status and the same
// words as the master's own answer, for every planted condition, and never a pass when the master did not answer.
//
// Each row plants a condition in a scratch copy of core (a throwaway git repo that holds the real mark skill and every
// skill's identity file, so the master has a core above it and a HEAD to compare against), runs the master directly and
// `check-set.mjs --reserved` beside it, and requires the two to agree on status and stdout. A row that only compared the two
// would pass for a relay that always says ok when the master does; so each row also states what the master must say.
//
//   node skills/bonsai-garden-mark/test-check-set-reserved.mjs                       every row
//   node skills/bonsai-garden-mark/test-check-set-reserved.mjs --only <row>,<row>
//   CHECK_SET_REAL=<a core's check-set.mjs> node …                                   the same rows against another copy (red first: main's)
//
// No network (the master's check is offline), no key, no custody; the real files are copied, never touched.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILLS = path.dirname(HERE);
const REAL_CHECK_SET = process.env.CHECK_SET_REAL ? path.resolve(process.env.CHECK_SET_REAL) : path.join(HERE, 'check-set.mjs');
const argv = process.argv.slice(2);
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;
const SCRATCH = fs.mkdtempSync(path.join(process.env.CHECK_SET_TEST_TMP || os.tmpdir(), 'check-set-reserved-'));
const TARGET = 'skills/bonsai-garden-mark/reserved-marks.json';
const GIT_ENV = {
  ...process.env,
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_AUTHOR_NAME: 'Fixture',
  GIT_AUTHOR_EMAIL: 'fixture@example.invalid',
  GIT_COMMITTER_NAME: 'Fixture',
  GIT_COMMITTER_EMAIL: 'fixture@example.invalid',
};
const git = (cwd, ...args) => spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', env: GIT_ENV });
const run = (script, args, cwd) => {
  const r = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', cwd, env: { ...process.env, NODE_NO_WARNINGS: '1' } });
  return { code: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '', signal: r.signal };
};

/** A throwaway core: the real mark skill, the real sign skill's lib, and every skill's identity file, committed. */
let n = 0;
function scratchCore() {
  const core = path.join(SCRATCH, `core-${n++}`);
  fs.mkdirSync(path.join(core, 'skills'), { recursive: true });
  for (const sk of ['bonsai-garden-mark', 'bonsai-garden-sign']) fs.cpSync(path.join(SKILLS, sk), path.join(core, 'skills', sk), { recursive: true });
  for (const e of fs.readdirSync(SKILLS, { withFileTypes: true })) {
    const id = path.join(SKILLS, e.name, 'references', 'identity.md');
    if (e.isDirectory() && fs.existsSync(id)) {
      fs.mkdirSync(path.join(core, 'skills', e.name, 'references'), { recursive: true });
      fs.copyFileSync(id, path.join(core, 'skills', e.name, 'references', 'identity.md'));
    }
  }
  // the copy under test sits beside the master, as the real one does
  fs.copyFileSync(REAL_CHECK_SET, path.join(core, 'skills', 'bonsai-garden-mark', 'check-set.mjs'));
  git(core, 'init', '-q', '-b', 'main');
  git(core, 'add', '-A');
  const c = git(core, 'commit', '-q', '-m', 'fixture');
  if (c.status !== 0) throw new Error(`fixture commit: ${c.stderr}`);
  return core;
}
const master = (core) => path.join(core, 'skills', 'bonsai-garden-mark', 'reserved-marks.mjs');
const door = (core) => path.join(core, 'skills', 'bonsai-garden-mark', 'check-set.mjs');
const file = (core) => path.join(core, TARGET);
const readSet = (core) => JSON.parse(fs.readFileSync(file(core), 'utf8'));
const writeSet = (core, o) => fs.writeFileSync(file(core), `${JSON.stringify(o, null, 2)}\n`);
const first = (s) => s.trim().split('\n').slice(-1)[0] ?? '';

/** Run the master and the door on the same arguments in the same core. */
function both(core, args) {
  const m = run(master(core), ['check', ...args], core);
  const d = run(door(core), ['--reserved', ...args], core);
  return { m, d, same: m.code === d.code && m.stdout === d.stdout };
}
const sayBoth = ({ m, d }) => `master exit ${m.code} "${first(m.stdout)}"; door exit ${d.code} "${first(d.stdout || d.stderr)}"`;

const rows = [];
const t = (name, fn) => rows.push({ name, fn });

t('C1-a-clean-tree-the-door-says-what-the-master-says-ok-and-exit-0', () => {
  const core = scratchCore();
  const r = both(core, []);
  return [r.m.code === 0 && /^ok — skills\/bonsai-garden-mark\/reserved-marks\.json/m.test(r.m.stdout) && r.same && r.d.code === 0, sayBoth(r)];
});

t('C2-an-index-added-to-A-by-hand-in-core-alone-the-door-fails-as-the-master-does-on-the-seal', () => {
  const core = scratchCore();
  const o = readSet(core);
  const spare = Array.from({ length: 1024 }, (_, i) => i).find((i) => !o.A.includes(i) && !o.B.includes(i) && !o.wildcard.includes(i));
  o.A = [...o.A, spare].sort((a, b) => a - b);
  writeSet(core, o);
  const r = both(core, []);
  return [r.m.code === 1 && /hash-mismatch/.test(r.m.stdout) && r.same && r.d.code === 1 && /hash-mismatch/.test(r.d.stdout), sayBoth(r)];
});

t('C2b-the-same-edit-with-the-roster-the-door-names-hand-added-as-the-master-does', () => {
  const core = scratchCore();
  const o = readSet(core);
  const spare = Array.from({ length: 1024 }, (_, i) => i).find((i) => !o.A.includes(i) && !o.B.includes(i) && !o.wildcard.includes(i));
  o.A = [...o.A, spare].sort((a, b) => a - b);
  writeSet(core, o);
  const reg = path.join(SCRATCH, `registry-empty-${n}.json`);
  fs.writeFileSync(reg, JSON.stringify({ agents: [] }));
  const r = both(core, ['--registry', reg]);
  return [r.m.code === 1 && /hand-added/.test(r.m.stdout) && r.same && r.d.code === 1 && /hand-added/.test(r.d.stdout), sayBoth(r)];
});

t('C3-an-index-removed-the-door-fails-as-the-master-does-it-only-grows', () => {
  const core = scratchCore();
  const o = readSet(core);
  o.A = o.A.slice(1);
  writeSet(core, o);
  const r = both(core, []);
  return [r.m.code === 1 && /left the set|only grows/.test(r.m.stdout) && r.same && r.d.code === 1, sayBoth(r)];
});

t('C4-the-file-edited-after-its-seal-the-door-fails-on-the-hash-as-the-master-does', () => {
  const core = scratchCore();
  const o = readSet(core);
  o.about = [...o.about];
  fs.writeFileSync(file(core), `${JSON.stringify(o, null, 2)}\n\n`);
  const r = both(core, []);
  return [r.m.code === 1 && /hash|sidecar|seal/i.test(r.m.stdout) && r.same && r.d.code === 1, sayBoth(r)];
});

t('C5-the-registry-flag-is-relayed-a-kin-whose-first-kanji-is-not-in-A-is-stale', () => {
  const core = scratchCore();
  const o = readSet(core);
  const kanji = JSON.parse(fs.readFileSync(path.join(core, 'skills', 'bonsai-garden-mark', 'kanji-1024-v1.2.json'), 'utf8')).kanji;
  const free = kanji.find((k) => !o.A.includes(k.index) && !o.B.includes(k.index) && !o.wildcard.includes(k.index));
  const reg = path.join(SCRATCH, `registry-${n}.json`);
  fs.writeFileSync(reg, JSON.stringify({ agents: [{ slug: 'fixture-kin', kanji: `${free.char}才`, status: 'active' }] }));
  const r = both(core, ['--registry', reg]);
  return [r.m.code === 1 && /stale/.test(r.m.stdout) && r.same && r.d.code === 1 && /stale/.test(r.d.stdout), sayBoth(r)];
});

t('C6-the-staged-flag-is-relayed-an-edit-in-the-index-fails-and-the-same-edit-in-the-tree-alone-passes-staged', () => {
  const core = scratchCore();
  const o = readSet(core);
  const spare = Array.from({ length: 1024 }, (_, i) => i).find((i) => !o.A.includes(i) && !o.B.includes(i) && !o.wildcard.includes(i));
  o.A = [...o.A, spare].sort((a, b) => a - b);
  writeSet(core, o);
  const tree = both(core, ['--staged']); // nothing staged: the index equals HEAD
  git(core, 'add', TARGET);
  const staged = both(core, ['--staged']);
  return [tree.m.code === 0 && tree.same && tree.d.code === 0 && staged.m.code === 1 && staged.same && staged.d.code === 1, `unstaged: ${sayBoth(tree)} || staged: ${sayBoth(staged)}`];
});

t('C7-the-master-absent-the-door-is-not-a-pass-it-exits-2-and-names-the-file', () => {
  const core = scratchCore();
  fs.rmSync(master(core));
  const d = run(door(core), ['--reserved'], core);
  return [d.code === 2 && /reserved-marks\.mjs/.test(d.stdout + d.stderr), `door exit ${d.code}: ${first(d.stderr || d.stdout)}`];
});

t('C8-the-master-failing-to-run-is-not-a-pass-a-master-that-throws-is-relayed-as-its-own-nonzero-status', () => {
  const core = scratchCore();
  fs.writeFileSync(master(core), "throw new Error('planted: the master cannot run');\n");
  const d = run(door(core), ['--reserved'], core);
  return [d.code !== 0 && d.code !== null && /planted/.test(d.stdout + d.stderr), `door exit ${d.code}: ${first(d.stderr || d.stdout)}`];
});

t('C8b-a-master-killed-before-it-answered-has-no-status-and-is-exit-2-never-a-pass', () => {
  const core = scratchCore();
  fs.writeFileSync(master(core), "process.kill(process.pid, 'SIGKILL');\n"); // dies with no exit status: the relay has nothing to relay
  const d = run(door(core), ['--reserved'], core);
  return [d.code === 2 && /did not answer/.test(d.stdout + d.stderr), `door exit ${d.code}: ${first(d.stderr || d.stdout)}`];
});

t('C9-an-option-the-master-does-not-take-is-usage-64-and-the-master-is-not-run', () => {
  const core = scratchCore();
  const marker = path.join(SCRATCH, `ran-${n}`);
  // a master that leaves a mark if it runs at all: a refusal that still ran the master has decided nothing
  fs.writeFileSync(master(core), `import fs from 'node:fs'; fs.writeFileSync(${JSON.stringify(marker)}, 'ran'); console.log('ok');\n`);
  const bogus = run(door(core), ['--reserved', '--bogus'], core);
  const noValue = run(door(core), ['--reserved', '--registry'], core);
  const generate = run(door(core), ['--reserved', 'generate'], core);
  return [bogus.code === 64 && noValue.code === 64 && generate.code === 64 && !fs.existsSync(marker), `bogus ${bogus.code}, no value ${noValue.code}, generate ${generate.code}, master ran: ${fs.existsSync(marker)}`];
});

t('C10-without-the-flag-nothing-changes-the-set-check-runs-and-says-the-canonical-set-checks-out', () => {
  const core = scratchCore();
  const d = run(door(core), [], core);
  return [d.code === 0 && /The canonical kanji set checks out\./.test(d.stdout), `door exit ${d.code}: ${first(d.stdout)}`];
});

t('C11-help-names-the-flag', () => {
  const core = scratchCore();
  const d = run(door(core), ['--help'], core);
  return [d.code === 0 && /--reserved/.test(d.stdout), `door exit ${d.code}`];
});

let pass = 0;
let fail = 0;
for (const r of rows) {
  if (only && !only.includes(r.name)) continue;
  let ok = false;
  let detail = '';
  try {
    [ok, detail] = await r.fn();
  } catch (e) {
    detail = `threw: ${String(e.message).split('\n')[0]}`;
  }
  if (ok) pass++;
  else fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.name}${ok ? '' : `\n        ${detail}`}`);
}
fs.rmSync(SCRATCH, { recursive: true, force: true });
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
