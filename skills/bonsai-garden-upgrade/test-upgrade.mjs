#!/usr/bin/env node
// ---
// id: 01MB36TW6ER6R0XHZ23069DJY7
// title: test-upgrade — a garden upgraded, refused, broken, cut off and taken back, with nothing half replaced
// type: script
// tended-by: baisai
// created: 2026-12-30
// updated: 2026-12-30
// ---
//
//   node skills/bonsai-garden-upgrade/test-upgrade.mjs                 every part, four side by side
//   … --part good|look|refuse|packages|fail|cut-back|cut-finish|two    one part
//   … --only <words>                                                   the cases whose name holds these words
//   … --script <file>                                                  another upgrade.mjs, to watch a case fail on it
//   … --mutants                                                        break each guard in turn: its case has to fail
//   … --real --plugin <file> --clone <dir> --rt-old <dir> --rt-new <dir>   the published pair to a new one (test-world.mjs)
//   … --width <n>                                                      parts side by side (four)
//   … --keep                                                           leave the scratch folders
//
// Everything runs in throwaway homes (test-world.mjs). "Byte for byte" is every file of the garden, its git settings, the
// server's record and definition, the registration, and which server runs. Each part has a time limit; one that reaches it fails.

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { differs, makeWorld, NEW, OLD, reading } from './test-world.mjs';

const SELF = fileURLToPath(import.meta.url);
const SCRIPT = path.join(path.dirname(SELF), 'scripts', 'upgrade.mjs');
const argv = process.argv.slice(2);
const has = (n) => argv.includes(n);
const val = (n) => (has(n) ? argv[argv.indexOf(n) + 1] : null);
const PARTS = ['good', 'look', 'refuse', 'packages', 'fail', 'cut-back', 'cut-finish', 'two'];
const LIMIT = has('--real') ? 15 * 60 : 6 * 60; // seconds, for each part
const only = val('--only');
const real = has('--real')
  ? { plugin: val('--plugin'), clone: val('--clone'), rtOld: val('--rt-old'), rtNew: val('--rt-new') }
  : null;

/** Run this file again for one part: { code, out }. */
const again = (args, limit = LIMIT) =>
  new Promise((resolve) => {
    const c = spawn(process.execPath, [SELF, ...args], { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    let out = '';
    for (const s of [c.stdout, c.stderr]) s.setEncoding('utf8').on('data', (d) => (out += d));
    const t = setTimeout(() => {
      out += `\nFAIL  the time limit of ${limit} s\n`;
      try {
        process.kill(-c.pid, 'SIGKILL'); // the group this suite started, and nothing else
      } catch {
        /* it has ended */
      }
    }, limit * 1000);
    c.once('close', (code) => {
      clearTimeout(t);
      resolve({ code, out });
    });
  });
async function sideBySide(jobs, width = Number(val('--width') ?? 4)) {
  const left = [...jobs];
  await Promise.all(
    Array.from({ length: width }, async () => {
      for (let j = left.shift(); j; j = left.shift()) await j();
    }),
  );
}

// ── the guards, each broken in turn ──────────────────────────────────────────────────────────────────────────────────
const MUTANTS = [
  [
    'the new seed is taken whatever the check says',
    "if (!ok.ok) throw because('The new seed does not",
    "if (false) throw because('The new seed does not",
    'packages',
    'changed-after',
  ],
  [
    'any key will do',
    "const ok = check(old, dir);\n  if (!ok.ok) throw because('The new seed",
    "const ok = { ok: exists(path.join(dir, 'MANIFEST.json')) };\n  if (!ok.ok) throw because('The new seed",
    'packages',
    'sealed-by-someone-else',
  ],
  [
    'the runtime is not asked of the published keys',
    "if (a.status !== 'signature-vouched')\n",
    'if (false)\n',
    'packages',
    'runtime-sealed-by-someone-else',
  ],
  [
    'uncommitted changes are no matter',
    'const dirty = uncommitted(g);',
    'const dirty = [];',
    'refuse',
    'not-committed',
  ],
  ['an older version is fine', 'if (newerSeed < 0 || newerRuntime < 0) throw', 'if (false) throw', 'refuse', 'older'],
  [
    'a runtime edited by hand is fine',
    'if (!v.ok)\n    throw refuse(\n      `The runtime in',
    'if (false)\n    throw refuse(\n      `The runtime in',
    'refuse',
    'runtime-edited',
  ],
  [
    'the garden is not checked first',
    'const ill = health(g, old.runtime.dir);',
    'const ill = [];',
    'refuse',
    'already-fails',
  ],
  ['any yes will do', 'if (o.yes === yesFor(p)) return true;', 'return true;', 'refuse', 'yes-for-other'],
  [
    'a folder with something else in it is used',
    "if (sha256(readOr(path.join(dir, manifest), '')) !== sha)",
    'if (false)',
    'refuse',
    'folder-is-taken',
  ],
  [
    'names in a package may point outside',
    "parts.some((p) => !p || p === '.' || p === '..')",
    'false',
    'packages',
    'points-outside',
  ],
  [
    'the doctor is not asked after the switch',
    'const ill = health(g, rec.to.runtime, written(rec));',
    'const ill = [];',
    'fail',
    'doctor-finds',
  ],
  [
    'any seal that does not hold is let pass',
    'named.length === Number(m[1]) && named.every(',
    'true || named.every(',
    'fail',
    'another-file',
  ],
  [
    'the way back is not walked',
    'await goBack(g, rec);\n    throw new Stop(',
    'throw new Stop(',
    'fail',
    'service-refuses',
  ],
  ['the settings are not put back', 'if (setting(g.pot, k) === want) continue;', 'continue;', 'fail', 'git-stops'],
  [
    'the old server is not started again',
    'if (rec.server && rec.serverTouched) {',
    'if (false) {',
    'fail',
    'never-answers',
  ],
  [
    "the server's record is not put back",
    'if (core(JSON.parse(String(was))) === core(own(g.service)))',
    'if (false)',
    'fail',
    'service-refuses',
  ],
  ['links made on the way stay', 'fs.unlinkSync(l);', 'l;', 'fail', 'never-answers'],
  ['a cut-off upgrade is not noticed', 'if (!read) return null;', 'return null;', 'cut-back', 'cut-off-after-write-3'],
  [
    'the last step of a cut-off upgrade may still run',
    'if (rec.child && alive(',
    'if (false && alive(',
    'cut-back',
    'still-runs',
  ],
  [
    'the record comes after the switch',
    "save(rec, { status: 'switching', started: 'runtime', done: [], pid: process.pid });",
    '',
    'cut-back',
    'record-is-there-first',
  ],
  [
    "the app's folder is named again later",
    'rec.later && f.keptSeed ? [f.keptSeed] : [f.seed, f.keptSeed]',
    '[f.seed, f.keptSeed]',
    'good',
    'claude-app',
  ],
  ['a garden that moved on is taken back all the same', 'if (moved.length)', 'if (false)', 'good', 'moved-on'],
  [
    'a commit check of another kind is written over',
    'SETTINGS.filter((k) => g.settings[k] !== left[k])',
    'SETTINGS.slice(1).filter((k) => g.settings[k] !== left[k])',
    'good',
    'moved-on',
  ],
  ['another server is not noticed', 'knownServer(g, rec, rec.serverAfter);', '', 'good', '-since-is-not-overrun'],
  [
    'another server is not noticed in a cut-off upgrade',
    'if (resume && !over) knownServer(',
    'if (false) knownServer(',
    'cut-back',
    'another-one-stops',
  ],
  [
    'a server on the other runtime passes',
    'else if (!startsFrom(g, rt))',
    'else if (false)',
    'fail',
    'still-on-the-new-runtime',
  ],
  [
    "finish names the app's folder",
    'rec.from.keptSeed ?? seed ?? rec.to.seed',
    "rec.settings['bonsai.core']",
    'cut-finish',
    'never-names-the-app-folder',
  ],
  ['a cut-off upgrade is not claimed', 'if (over || resume) claim(g, read);', '', 'two', 'back-and-finish'],
  [
    'a claim that is held counts for nothing',
    "if (alive(Number(readOr(claimFile(g, n))), 'upgrade.mjs'))",
    'if (false)',
    'two',
    'back-and-finish',
  ],
  [
    'the claim of a killed run blocks for ever',
    "if (alive(Number(readOr(claimFile(g, n))), 'upgrade.mjs'))",
    'if (true)',
    'cut-back',
    'cut-off-too',
  ],
  [
    'the record is not read again after the claim',
    'if (readOr(unfinishedFile(g))?.equals(read)) return;',
    'return;',
    'two',
    'moved-on-is-not-taken-up',
  ],
  [
    'the garden is not read again after the record',
    'if (SETTINGS.every((k) => setting(g.pot, k) === g.settings[k])) return;',
    'return;',
    'two',
    'between-reading',
  ],
  [
    'a server the record does not know is left running',
    'if (s) writeWhole(g.service, textOf({ ...s, hash: null }));',
    '',
    'fail',
    'not-on-record',
  ],
  [
    'the same when finishing',
    'if (s) writeWhole(g.service, textOf({ ...s, hash: null }));',
    '',
    'cut-finish',
    'not-on-record',
  ],
  ['windows is let through', "process.platform === 'win32'", 'false', 'refuse', 'windows'],
  ['two upgrades at once', 'if (first) fs.linkSync(tmp, file);\n    else fs', 'fs', 'two', 'at-the-same-time'],
  [
    'a running upgrade is not noticed',
    "if (alive(rec.pid, 'upgrade.mjs')) throw refuse(RUNNING);",
    '',
    'two',
    'while-one-runs',
  ],
];

async function mutants() {
  const text = fs.readFileSync(SCRIPT, 'utf8');
  const dir = fs.mkdtempSync(path.join(process.env.KEYS_TEST_TMP || os.tmpdir(), 'upgrade-mutants-'));
  const rows = [];
  await sideBySide(
    MUTANTS.filter((m) => !only || m[0].includes(only)).map(([name, from, to, part, words], i) => async () => {
      if (text.split(from).length !== 2)
        return rows.push([false, name, `the line to break is there ${text.split(from).length - 1} times`]);
      const f = path.join(dir, String(i), 'upgrade.mjs');
      fs.mkdirSync(path.dirname(f));
      fs.writeFileSync(
        f,
        text.replace(from, () => to),
      );
      const r = await again(['--part', part, '--only', words, '--script', f]);
      const ran = /(\d+)\/(\d+) passed/.exec(r.out);
      const fell = ran && Number(ran[2]) > 0 && Number(ran[1]) < Number(ran[2]);
      rows.push([
        !!fell,
        name,
        fell
          ? `${part}: ${/^FAIL {2}(.*)$/m.exec(r.out)[1].slice(0, 200)}`
          : `nothing failed: ${r.out.trim().split('\n').slice(-2).join(' | ')}`,
      ]);
    }),
  );
  fs.rmSync(dir, { recursive: true, force: true });
  for (const [ok, name, d] of rows) console.log(`${ok ? 'CAUGHT' : 'MISSED'}  ${name}: ${d}`);
  const n = rows.filter((r) => r[0]).length;
  console.log(`\n${n}/${rows.length} caught`);
  return n === rows.length ? 0 : 1;
}

async function everything() {
  const pass = argv.filter((a) => a !== '--part');
  const t0 = Date.now();
  let [good, all, bad] = [0, 0, 0];
  await sideBySide(
    PARTS.map((p) => async () => {
      const r = await again(['--part', p, ...pass]);
      const m = /(\d+)\/(\d+) passed/.exec(r.out);
      if (m) {
        good += Number(m[1]);
        all += Number(m[2]);
      }
      if (r.code !== 0) bad++;
      console.log(`── ${p}\n${r.out.trim()}\n`);
    }),
  );
  console.log(
    `${good}/${all} passed in ${PARTS.length} parts, ${bad} part(s) with a failure, ${Math.round((Date.now() - t0) / 1000)} s`,
  );
  return bad || !all ? 1 : 0;
}

// ── the cases ────────────────────────────────────────────────────────────────────────────────────────────────────────
const cases = [];
const t = (part, name, fn) => cases.push({ part, name, fn });
let W;
const last = (r) => r.out.trim().split('\n').slice(-1)[0]?.slice(0, 160) ?? '';
const none = (d) => (d.length ? `CHANGED ${d.slice(0, 6).join(', ')}` : 'unchanged');
const onNew = (g) =>
  W.setting(g, 'bonsai.core') === W.folder(`seed-${NEW.seed}`) &&
  W.setting(g, 'bonsai.rt') === W.folder(`runtime-${NEW.rt}`) &&
  W.setting(g, 'core.hooksPath') === path.join(W.folder(`runtime-${NEW.rt}`), 'tools', 'hooks', 'garden') &&
  JSON.parse(fs.readFileSync(path.join(g.pot, 'runtime.json'), 'utf8')).version === NEW.rt &&
  (!g.server || W.serverRuns(g) === NEW.rt);
/** What an upgrade may change in a garden; every other name in a picture has to be as it was. */
const MAY = new Set([
  'runtime.json',
  'git config',
  'server record',
  'server definition',
  'server runs',
  '.claude/skills/lumen',
]);

for (const kind of ['package', 'clone'])
  t('good', `from-a-${kind}-to-the-new-pair-and-back-later-byte-for-byte`, async () => {
    const g = await W.garden({ seed: kind });
    const [before, seed, rt] = [W.picture(g), reading(g.core), reading(g.rt)];
    const u = W.up(g, 'upgrade', W.YES);
    const other = differs(before, W.picture(g)).filter((x) => !MAY.has(x));
    const there = onNew(g);
    await W.commit(g); // sealed and committed, as the last lines ask
    const doctor = W.healthy(g).code;
    const idle = W.up(g, 'look');
    const b = W.up(g, 'back');
    const after = differs(before, W.picture(g));
    const same = !differs(seed, reading(g.core)).length && !differs(rt, reading(g.rt)).length;
    const said = kind !== 'clone' || /git pull there will not change the garden/.test(u.out);
    const rec = W.records(g);
    return [
      u.code === 0 &&
        !other.length &&
        there &&
        doctor === 0 &&
        /nothing to do/.test(idle.out) &&
        b.code === 0 &&
        !after.length &&
        same &&
        said &&
        rec.length === 1 &&
        rec[0].status === 'went-back' &&
        /restart Claude Code/.test(u.out),
      `upgrade ${u.code}, others ${none(other)}, on the new pair ${there}, its doctor ${doctor}, back ${b.code}, after it ${none(after)}, old folders as they were ${same}`,
    ];
  });

t('good', 'from-the-claude-app-folder-the-garden-never-points-there-again', async () => {
  const g = await W.garden({ seed: 'app' });
  const before = W.picture(g);
  const u = W.up(g, 'upgrade', W.YES);
  const kept = W.folder(`seed-${OLD.seed}`);
  const whole = fs.existsSync(kept) && !differs(reading(g.core), reading(kept)).length;
  const b = W.up(g, 'back');
  const points = W.setting(g, 'bonsai.core');
  const after = differs(before, W.picture(g));
  // the app then puts its own update over its folder: the garden does not notice
  fs.rmSync(g.core, { recursive: true });
  const doctor = W.healthy(g).code;
  return [
    u.code === 0 && whole && b.code === 0 && points === kept && after.join() === 'git config' && doctor === 0,
    `upgrade ${u.code}, a whole copy kept ${whole}, back ${b.code} to ${path.basename(points)}, other changes ${none(after.filter((x) => x !== 'git config'))}, doctor with the app's folder gone ${doctor}`,
  ];
});

t('good', 'from-the-claude-app-folder-a-failure-puts-the-first-folder-back', async () => {
  const g = await W.garden({ seed: 'app' });
  const before = W.picture(g);
  W.plant({ what: 'server-refuses', on: NEW.rt });
  const u = W.up(g, 'upgrade', W.YES);
  const after = differs(before, W.picture(g));
  return [u.code === 1 && !after.length, `exit ${u.code}, ${none(after)}`];
});

t('good', 'a-garden-with-no-server-gets-none', async () => {
  const g = await W.garden({ server: false });
  const before = W.picture(g);
  const u = W.up(g, 'upgrade', W.YES);
  const noServer = W.picture(g)['server record'] === 'none' && !/server restarts/.test(u.out);
  const b = W.up(g, 'back');
  return [
    u.code === 0 && onNew(g) === false && noServer && b.code === 0 && !differs(before, W.picture(g)).length,
    `upgrade ${u.code}, no server ${noServer}, back ${b.code} ${none(differs(before, W.picture(g)))}`,
  ];
});

// with stand-ins only: the fake codex of a real run keeps no settings
if (!real)
  t('good', 'a-garden-in-codex-keeps-codex', async () => {
    const g = await W.garden({ client: 'codex' });
    const before = W.picture(g);
    const u = W.up(g, 'upgrade', W.YES);
    const client = JSON.parse(W.picture(g)['server record']).client;
    const b = W.up(g, 'back');
    return [
      u.code === 0 &&
        client === 'codex' &&
        /restart Codex/.test(u.out) &&
        b.code === 0 &&
        !differs(before, W.picture(g)).length,
      `upgrade ${u.code}, client ${client}, back ${b.code}`,
    ];
  });

// with stand-ins only: a garden meets this from a seed that has this skill, and the published 1.0.0 has not
if (!real)
  t('good', 'only-the-seed-is-new-and-only-the-runtime-is-new', async () => {
    const [a, c] = [await W.garden(), await W.garden()];
    const [pa, pc] = [W.picture(a), W.picture(c)];
    W.publish({ bytes: W.newBytes, runtime: W.runtimes.old });
    const ua = W.up(a, 'upgrade', ['--yes', `${NEW.seed}+${OLD.rt}`]);
    const kept = W.setting(a, 'bonsai.rt') === a.rt && W.setting(a, 'bonsai.core') === W.folder(`seed-${NEW.seed}`);
    const ba = W.up(a, 'back');
    W.publish({ tag: OLD.tag, version: OLD.seed, seed: W.seeds.old, runtime: W.runtimes.new });
    const uc = W.up(c, 'upgrade', ['--yes', `${OLD.seed}+${NEW.rt}`]);
    const moved = W.setting(c, 'bonsai.rt') === W.folder(`runtime-${NEW.rt}`);
    const bc = W.up(c, 'back');
    return [
      ua.code === 0 &&
        kept &&
        ba.code === 0 &&
        !differs(pa, W.picture(a)).length &&
        uc.code === 0 &&
        moved &&
        bc.code === 0 &&
        !differs(pc, W.picture(c)).length,
      `seed only ${ua.code} (its runtime folder kept ${kept}) back ${ba.code}; runtime only ${uc.code} back ${bc.code}${uc.code ? `: ${last(uc)}` : ''}`,
    ];
  });

t('good', 'copies-brought-by-hand-are-checked-and-used', async () => {
  const g = await W.garden();
  const file = path.join(W.dir, 'brought.plugin');
  fs.writeFileSync(file, W.newBytes);
  const u = W.up(g, 'upgrade', [...W.YES, '--seed', file, '--runtime', W.runtimes.new]);
  return [u.code === 0 && onNew(g), `exit ${u.code}: ${last(u)}`];
});

t('good', 'the-new-seeds-own-copy-goes-back-and-the-upgrade-can-be-done-again', async () => {
  const g = await W.garden();
  const before = W.picture(g);
  const u = W.up(g, 'upgrade', W.YES);
  const script = path.join(W.folder(`seed-${NEW.seed}`), 'skills', 'bonsai-garden-upgrade', 'scripts', 'upgrade.mjs');
  const named = u.out.includes(`${script} back --pot`);
  const b = W.up(g, 'back', [], { script });
  const same = differs(before, W.picture(g));
  const again = W.up(g, 'upgrade', W.YES);
  const twice = W.up(g, 'back');
  const third = W.up(g, 'back');
  return [
    named &&
      b.code === 0 &&
      !same.length &&
      again.code === 0 &&
      twice.code === 0 &&
      !differs(before, W.picture(g)).length &&
      third.code === 2,
    `the line names it ${named}, back ${b.code}, again ${again.code}, back ${twice.code}, a third back is refused ${third.code}`,
  ];
});

t('good', 'a-garden-that-has-moved-on-is-not-taken-back', async () => {
  const g = await W.garden();
  W.up(g, 'upgrade', W.YES);
  const json = path.join(g.pot, 'runtime.json');
  const wrote = fs.readFileSync(json);
  const said = [];
  for (const what of ['core.hooksPath', 'bonsai.core', 'bonsai.rt', 'runtime.json']) {
    const was = W.setting(g, what);
    if (what === 'runtime.json') fs.appendFileSync(json, '\n');
    else W.must('git', ['-C', g.pot, 'config', what, path.join(g.base, 'my-own')]);
    const before = W.whole();
    const b = W.up(g, 'back');
    const left = differs(before, W.whole());
    const names = b.out.includes(`${what} is`) && !/did not work/.test(b.out);
    said.push(`${what}: ${b.code}${names ? '' : ' NOT NAMED'} ${none(left)}`);
    if (what === 'runtime.json') fs.writeFileSync(json, wrote);
    else W.must('git', ['-C', g.pot, 'config', what, was]);
  }
  const b = W.up(g, 'back'); // and with everything where the upgrade left it, the way back is open
  return [said.every((x) => x.endsWith(': 2 unchanged')) && b.code === 0, `${said.join('; ')}; then back ${b.code}`];
});

// ── the server is another one since the upgrade ──
const service = (g, verb, ...args) =>
  W.must(process.execPath, [
    path.join(W.setting(g, 'bonsai.rt'), 'tools', 'rt', 'host-service.mjs'),
    verb,
    '--pot',
    g.pot,
    ...args,
  ]);
const SINCE = {
  'taken-out': [{}, (g) => service(g, 'uninstall')],
  renamed: [
    {},
    (g) => {
      service(g, 'uninstall');
      service(g, 'install', '--name', `${g.name}-two`);
    },
  ],
  'first-installed': [{ server: false }, (g) => service(g, 'install', '--name', g.name)],
};
// with stand-ins only: the fake codex of a real run keeps no settings
if (!real)
  SINCE['moved-to-codex'] = [
    {},
    (g) => {
      service(g, 'uninstall');
      service(g, 'install', '--name', g.name, '--client', 'codex');
    },
  ];
for (const [how, [opts, change]] of Object.entries(SINCE))
  t('good', `a-server-${how}-since-is-not-overrun-and-the-lines-shown-help`, async () => {
    const g = await W.garden(opts);
    W.up(g, 'upgrade', W.YES);
    change(g);
    const before = W.whole();
    const r = W.up(g, 'back');
    const left = differs(before, W.whole());
    const lines = r.out
      .split('\n')
      .filter((l) => /^ {2}node /.test(l))
      .map((l) => W.sh('/bin/sh', ['-c', l.trim()]).code);
    const b = W.up(g, 'back');
    const runs = W.serverRuns(g);
    const right = opts.server === false ? null : OLD.rt;
    return [
      r.code === 2 &&
        /server is not the one this upgrade knows/.test(r.out) &&
        !left.length &&
        lines.length > 0 &&
        lines.every((c) => c === 0) &&
        b.code === 0 &&
        runs === right,
      `exit ${r.code}, ${none(left)}; its lines ended ${lines}, then back ${b.code}, the server runs ${runs}`,
    ];
  });

// with stand-ins only: the real host-service has no such fault to plant
if (!real)
  t('fail', 'a-server-still-on-the-new-runtime-is-not-called-back', async () => {
    const g = await W.garden();
    W.plant({ what: 'doctor-fails', on: NEW.rt }, { what: 'leaves-the-other-running', on: OLD.rt });
    const r = W.up(g, 'upgrade', W.YES);
    W.plant();
    const b = W.up(g, 'back');
    return [
      r.code === 3 && /answers, but it is not the one in/.test(r.out) && b.code === 0 && W.serverRuns(g) === OLD.rt,
      `exit ${r.code}; once the fault is gone, back ${b.code}, the server runs ${W.serverRuns(g)}`,
    ];
  });

t('good', 'the-record-holds-the-way-back-and-no-secret', async () => {
  const g = await W.garden();
  fs.writeFileSync(path.join(g.pot, '.mcp.json'), '{"mcpServers":{"mine":{"env":{"TOKEN":"hush-hush"}}}}');
  const mcp = fs.readFileSync(path.join(g.pot, '.mcp.json'));
  const u = W.up(g, 'upgrade', W.YES);
  const d = path.join(W.home, '.bonsai-garden', 'upgrades', g.id);
  const all = Object.keys(reading(d))
    .filter((x) => !x.endsWith('/'))
    .map((x) => fs.readFileSync(path.join(d, x), 'utf8'))
    .join('\n');
  const [r] = W.records(g);
  const open = Object.values(reading(d)).some((x) => /^\d+ /.test(x) && !x.startsWith('600 '));
  return [
    u.code === 0 &&
      !all.includes('hush-hush') &&
      mcp.equals(fs.readFileSync(path.join(g.pot, '.mcp.json'))) &&
      r.status === 'done' &&
      r.from.seed === g.core &&
      r.from.runtime === g.rt &&
      r.settings['bonsai.rt'] === g.rt &&
      r.done.join() === 'runtime,server,check' &&
      !open,
    `exit ${u.code}, status ${r?.status}, steps ${r?.done}, readable by others ${open}`,
  ];
});

// ── look ──
t('look', 'look-says-what-is-new-and-writes-nothing', async () => {
  const g = await W.garden();
  const before = W.whole();
  const r = W.up(g, 'look');
  const says = [
    OLD.seed,
    NEW.seed,
    OLD.rt,
    NEW.rt,
    'The garden can upgrade itself',
    'What changes',
    'What stays the same',
    'server restarts',
    `--yes ${NEW.seed}+${NEW.rt}`,
  ].filter((x) => !r.out.includes(x));
  return [
    r.code === 0 && !says.length && !/first public one/.test(r.out) && !differs(before, W.whole()).length,
    `exit ${r.code}, not said: ${says.join(', ') || 'nothing'}, ${none(differs(before, W.whole()))}`,
  ];
});
t('look', 'without-an-answer-nothing-happens-and-the-line-for-the-yes-is-shown', async () => {
  const g = await W.garden();
  const before = W.whole();
  const r = W.up(g, 'upgrade');
  return [
    r.code === 2 &&
      r.out.includes(`--yes ${NEW.seed}+${NEW.rt}`) &&
      /Ask the gardener/.test(r.out) &&
      !differs(before, W.whole()).length,
    `exit ${r.code}, ${none(differs(before, W.whole()))}`,
  ];
});
/** The question, asked at a real terminal and answered there. */
const terminal = (g, answer) =>
  W.sh('python3', [
    '-c',
    `import os, pty, sys
answer, argv, seen, sent = sys.argv[1], sys.argv[2:], b"", False
pid, fd = pty.fork()
if pid == 0:
    os.execvp(argv[0], argv)
while True:
    try:
        b = os.read(fd, 4096)
    except OSError:
        break
    if not b:
        break
    seen += b
    if not sent and b"to leave it: " in seen:
        os.write(fd, answer.encode() + b"\\n")
        sent = True
sys.stdout.buffer.write(seen)
sys.exit(os.waitstatus_to_exitcode(os.waitpid(pid, 0)[1]) if hasattr(os, "waitstatus_to_exitcode") else os.waitpid(pid, 0)[1] >> 8)`,
    answer,
    process.execPath,
    W.runCopy,
    'upgrade',
    '--pot',
    g.pot,
  ]);
t('look', 'one-question-at-a-terminal-no-leaves-it-and-yes-upgrades', async () => {
  const g = await W.garden();
  const before = W.whole();
  const no = terminal(g, 'no');
  const left = differs(before, W.whole());
  const yes = terminal(g, 'yes');
  const asked = yes.out.split('Upgrade now?').length - 1;
  return [
    no.code === 0 && !left.length && yes.code === 0 && onNew(g) && asked === 1,
    `no: exit ${no.code} ${none(left)}; yes: exit ${yes.code}, asked ${asked} time(s)`,
  ];
});
t('look', 'an-older-body-in-the-garden-is-named-and-left-alone', async () => {
  const g = await W.garden();
  const seed = await W.packageAt(path.join(W.dir, 'with-kiko'), NEW.seed, {
    edit: (d) => {
      fs.mkdirSync(path.join(d, 'skills', 'kiko'));
      fs.writeFileSync(path.join(d, 'skills', 'kiko', 'SKILL.md'), "---\nname: kiko\nversion: '1.2.0'\n---\n");
    },
  });
  W.publish({ seed, runtime: W.runtimes.new });
  const r = W.up(g, 'look');
  return [
    r.code === 0 && /kiko: 1\.0\.0 here, 1\.2\.0 published/.test(r.out) && !/lumen:/.test(r.out),
    `exit ${r.code}`,
  ];
});
t('look', 'a-wrong-command-is-said-and-does-nothing', async () => {
  const g = await W.garden();
  const before = W.whole();
  const codes = [
    ['upgrade', ['--yes']],
    ['look', ['--force', 'x']],
    ['remove', []],
    ['back', ['--yes', 'x']],
  ].map(([v, a]) => W.up(g, v, a).code);
  return [codes.every((c) => c === 64) && !differs(before, W.whole()).length, `exits ${codes}`];
});

t('refuse', 'the-published-page-does-not-answer', async () => {
  const g = await W.garden();
  for (const f of fs.readdirSync(path.join(W.dir, 'net'))) fs.rmSync(path.join(W.dir, 'net', f));
  const before = W.whole();
  const r = W.up(g, 'upgrade', W.YES);
  return [
    r.code === 2 && /could not read https:\/\/api\.github\.com/.test(r.out) && !differs(before, W.whole()).length,
    `exit ${r.code}: ${r.out.split('\n')[0]}`,
  ];
});
// ── refusals: each leaves the whole home as it was ──
const refusal = (part, name, words, arrange, { verb = 'upgrade', args = null, garden = {} } = {}) =>
  t(part, name, async () => {
    const g = await W.garden(garden);
    const how = (await arrange(g)) || {};
    const before = W.whole();
    const r = W.up(how.g ?? g, verb, how.args ?? args ?? W.YES);
    const changed = differs(before, W.whole());
    return [
      r.code === 2 && words.test(r.out) && !changed.length,
      `exit ${r.code}, ${none(changed)}: ${last({ out: r.out.replace(/\nNothing was changed\.\s*$/, '') })}`,
    ];
  });
refusal('refuse', 'changes-that-are-not-committed', /not committed: notes\/mine\.txt/, (g) =>
  fs.appendFileSync(path.join(g.pot, 'notes', 'mine.txt'), 'more\n'),
);
refusal(
  'refuse',
  'what-is-published-is-older',
  /never goes to an older version/,
  () =>
    W.publish({ tag: 'v0.9.9-rc', version: '0.9.9-rc', runtime: W.runtimes.new, extra: [] }) ??
    fs.writeFileSync(
      path.join(
        W.dir,
        'net',
        encodeURIComponent('https://api.github.com/repos/bon-sai-garden/bonsai-garden-seed/releases?per_page=30'),
      ),
      JSON.stringify([{ tag_name: 'v0.9.9-rc', draft: false, body: '' }]),
    ),
);
refusal('refuse', 'only-the-runtime-is-older', /never goes to an older version/, async () =>
  W.publish({ bytes: W.newBytes, runtime: await W.runtimeAt(path.join(W.dir, 'rt-0.9.1'), '0.9.1') }),
);
refusal(
  'refuse',
  'the-runtime-is-too-old-for-the-new-seed',
  /too old for the new seed, which needs 1\.0\.0/,
  async () => {
    const seed = await W.packageAt(path.join(W.dir, 'needs-more'), NEW.seed, {
      edit: (d) => {
        const f = path.join(d, 'skills', 'bonsai-garden-keys', 'rt-minimum.json');
        fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f, 'utf8')), 'min-version': '1.0.0' }));
      },
    });
    W.publish({ seed, runtime: W.runtimes.old });
    return { args: ['--yes', `${NEW.seed}+${OLD.rt}`] };
  },
);
refusal('refuse', 'the-runtime-edited-by-hand', /not as it was installed/, (g) =>
  fs.appendFileSync(path.join(g.rt, 'tools', 'hooks', 'garden', 'pre-commit'), '# mine\n'),
);
refusal('refuse', 'the-installed-seed-edited-by-hand', /does not pass its check, so it cannot judge/, (g) =>
  fs.appendFileSync(path.join(g.core, 'tools', 'ulid.py'), '# mine\n'),
);
refusal(
  'refuse',
  'a-cloned-seed-edited-by-hand',
  /changed since it was published: tools\/ulid\.py/,
  (g) => fs.appendFileSync(path.join(g.core, 'tools', 'ulid.py'), '# mine\n'),
  { garden: { seed: 'clone' } },
);
refusal('refuse', 'another-commit-check', /commit check is .*not the runtime's/, (g) =>
  W.must('git', ['-C', g.pot, 'config', 'core.hooksPath', path.join(g.base, 'own-hooks')]),
);
refusal('refuse', 'no-runtime-yet', /no runtime installed/, (g) =>
  W.must('git', ['-C', g.pot, 'config', '--unset', 'bonsai.rt']),
);
refusal('refuse', 'the-garden-stands-on-a-working-copy-of-a-seed', /find no published seed there/, (g) =>
  fs.rmSync(path.join(g.core, 'MANIFEST.json')),
);
refusal('refuse', 'not-a-garden', /is not a garden/, (g) => ({ g: { ...g, pot: g.base } }));
refusal('refuse', 'the-gardens-own-check-already-fails', /already finds something today/, (g) => {
  fs.appendFileSync(path.join(g.pot, 'notes', 'mine.txt'), 'committed without a seal\n');
  W.must('git', ['-C', g.pot, '-c', 'core.hooksPath=/dev/null', 'commit', '-qam', 'unsealed']);
});
refusal('refuse', 'the-gardens-server-is-already-down', /already finds something today/, (g) => {
  if (W.real) W.must(path.join(W.dir, 'bin', 'pm2'), ['delete', `${g.name}-mcp`]);
  else fs.rmSync(path.join(W.home, `running-${g.id}.json`));
});
refusal('refuse', 'no-internet', /could not reach the published keys.*internet connection/, () =>
  W.plant({ what: 'offline' }),
);
refusal('refuse', 'published-keys-that-do-not-answer', /could not reach the published keys.*internet connection/, () =>
  W.plant({ what: 'keys', mode: 'http-500' }),
);
refusal('refuse', 'published-keys-answered-by-someone-else', /cannot judge a new one[\s\S]*answer-forged/, () =>
  W.plant({ what: 'keys', mode: 'forged' }),
);
refusal('refuse', 'a-yes-for-other-versions', /The yes was for 1\.2\.0/, () => ({ args: ['--yes', '1.2.0+1.2.0'] }));
refusal(
  'refuse',
  'the-new-folder-is-taken-by-something-else',
  /is there already and does not hold this version/,
  () => {
    const d = W.folder(`runtime-${NEW.rt}`);
    fs.rmSync(path.dirname(d), { recursive: true, force: true });
    fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, 'mine.txt'), 'mine\n');
  },
);
refusal('refuse', 'nothing-to-go-back-to', /nothing to go back to/, () => {}, { verb: 'back', args: [] });
refusal('refuse', 'nothing-to-finish', /nothing to finish/, () => {}, { verb: 'finish', args: [] });

t('refuse', 'windows-is-refused-at-once-in-one-line', async () => {
  const g = await W.garden();
  const before = W.whole();
  const rs = ['look', 'upgrade', 'back', 'finish'].map((v) => W.up(g, v, [], { env: { UP_PLATFORM: 'win32' } }));
  const left = differs(before, W.whole());
  return [
    rs.every((r) => r.code === 2 && /^[^\n]*Windows[^\n]*\n$/.test(r.out)) && !left.length,
    `exits ${rs.map((r) => r.code)}, ${none(left)}: ${rs[0].out.split('\n')[0]}`,
  ];
});
if (!real)
  t('refuse', 'linux-is-let-through', async () => {
    const r = W.up(await W.garden(), 'look', [], { env: { UP_PLATFORM: 'linux' } });
    return [r.code === 0 && /There is a new version/.test(r.out), `exit ${r.code}`];
  });

const lying = (name, words, make) =>
  refusal('packages', name, words, async () => W.publish({ bytes: await make(), runtime: W.runtimes.new }));
let n = 0;
const packed = async (how, after = () => {}, more = []) => {
  const d = await W.packageAt(path.join(W.dir, `lying-${++n}`), how.version ?? NEW.seed, how);
  await after(d);
  return W.pack(d, more);
};
lying('a-package-changed-after-its-seal', /does not pass the check[\s\S]*changed: tools\/ulid\.py/, () =>
  packed({}, (d) => fs.appendFileSync(path.join(d, 'tools', 'ulid.py'), '#\n')),
);
lying('a-package-with-a-file-added', /does not pass the check[\s\S]*not in the manifest: tools\/extra\.py/, () =>
  packed({}, () => {}, [['tools/extra.py', '#\n', 0o100644]]),
);
lying('a-package-sealed-by-someone-else', /does not pass the check[\s\S]*rejected/, () => packed({ who: W.stranger }));
lying('a-package-with-no-seal', /does not pass the check/, () => packed({ who: null }));
lying('a-package-of-another-name', /does not pass the check|not a published seed/, () =>
  packed({ edit: () => {} }, async (d) => {
    const f = path.join(d, 'MANIFEST.json');
    const m = JSON.parse(fs.readFileSync(f, 'utf8'));
    fs.writeFileSync(
      f,
      JSON.stringify({
        ...m,
        slug: 'another',
        files: Object.fromEntries(Object.entries(m.files).map(([k, v]) => [`another${k.slice(k.indexOf('/'))}`, v])),
      }),
    );
    await W.seal(f, W.publisher);
  }),
);
lying(
  'a-package-that-is-not-the-version-on-the-page',
  /The page says v1\.1\.0-rc, and the package in it is 1\.0\.5/,
  () => packed({ version: '1.0.5' }),
);
lying('a-package-with-a-name-that-points-outside', /points outside/, () =>
  packed({}, () => {}, [['../../escaped.txt', 'out\n', 0o100644]]),
);
lying('a-package-with-a-link', /is a link, not a file/, () =>
  packed({}, () => {}, [['tools/link', '/etc/hosts', 0o120777]]),
);
lying('a-package-with-one-name-twice', /in it twice/, () => packed({}, () => {}, [['tools/ulid.py', '#\n', 0o100644]]));
lying('a-package-cut-short', /arrived cut off/, async () => W.newBytes.subarray(0, W.newBytes.length >> 1));
lying('a-page-that-is-not-a-package', /not a package/, async () => Buffer.from('<html>hello</html>'));
refusal('packages', 'published-keys-that-fall-silent-for-the-runtime', /could not reach the published keys/, () =>
  W.plant({ what: 'keys', mode: 'unreachable', during: 'upgrade' }),
);
const badRuntime = (name, words, how) =>
  refusal('packages', name, words, async () =>
    W.publish({ bytes: W.newBytes, runtime: await W.runtimeAt(path.join(W.dir, `lying-rt-${++n}`), NEW.rt, how()) }),
  );
badRuntime('a-runtime-sealed-by-someone-else', /new runtime's seal is not confirmed/, () => ({ who: W.stranger }));
badRuntime('a-runtime-with-no-seal', /new runtime does not pass its check/, () => ({ who: null }));
badRuntime('a-runtime-changed-after-its-seal', /new runtime does not pass its check/, () => ({
  after: (d) => fs.appendFileSync(path.join(d, 'tools', 'rt', 'doctor.mjs'), '//\n'),
}));

// ── a failure at each point: the garden is byte for byte what it was ──
const failure = (name, words, plants, { env = () => ({}), runtime = null } = {}) =>
  t('fail', name, async () => {
    const g = await W.garden();
    const before = W.picture(g);
    if (runtime)
      W.publish({
        bytes: W.newBytes,
        runtime: await W.runtimeAt(path.join(W.dir, `rt-${name}`), '1.1.1-rc', { from: real?.rtNew, edit: runtime }),
      });
    W.plant(...plants);
    const r = W.up(g, 'upgrade', runtime ? ['--yes', `${NEW.seed}+1.1.1-rc`] : W.YES, { env: env() });
    W.plant();
    const after = differs(before, W.picture(g));
    const doctor = W.healthy(g).code;
    const [rec] = W.records(g);
    return [
      r.code === 1 &&
        words.test(r.out) &&
        /is on seed 1\.0\.0\.1-rc and runtime 0\.9\.15\.1-rc again/.test(r.out) &&
        !after.length &&
        doctor === 0 &&
        rec?.status === 'went-back',
      `exit ${r.code}, ${none(after)}, doctor ${doctor}, record ${rec?.status}: ${last(r)}`,
    ];
  });
const gitFirst = () => ({ PATH: `${W.gitDir}:${W.env.PATH}` });
failure('the-published-keys-fall-silent-in-the-middle', /runtime could not be installed/, [
  { what: 'keys', mode: 'unreachable', during: 'install-runtime' },
]);
for (const [key, on] of [
  ['core.hooksPath', `runtime-${NEW.rt}`],
  ['bonsai.core', `seed-${NEW.seed}`],
  ['bonsai.rt', `runtime-${NEW.rt}`],
])
  failure(`git-stops-at-${key}`, /runtime could not be installed/, [{ what: 'git-fails', key, on }], { env: gitFirst });
failure('the-service-refuses', /new server did not start/, [{ what: 'server-refuses', on: NEW.rt }]);
failure('the-service-does-not-start', /new server did not start/, [{ what: 'start-fails', on: NEW.rt }]);
failure('the-new-server-runs-but-is-not-on-record', /new server did not start/, [{ what: 'save-fails', on: NEW.rt }]);
failure('the-registration-fails', /new server did not start/, [{ what: 'registration-fails', on: NEW.rt }]);
failure('the-server-never-answers', /new server did not start/, [{ what: 'never-answers', on: NEW.rt }]);
failure('the-probe-says-stop', /the check after the upgrade found/, [{ what: 'probe-stops', on: NEW.rt }]);
const doctorSays = (row) => (d) => {
  const f = path.join(d, 'tools', 'rt', 'doctor.mjs');
  const text = fs.readFileSync(f, 'utf8');
  fs.writeFileSync(
    f,
    text.replace(
      /^(#!.*\n)?/,
      (x) => `${x}if (process.argv.includes('--pot')) { console.log(${JSON.stringify(row)}); process.exit(1); }\n`,
    ),
  );
};
failure('the-doctor-finds-something', /the check after the upgrade found:\s+FAIL {2}planted/, [], {
  runtime: doctorSays('FAIL  planted        the doctor finds something'),
});
failure('the-doctor-names-another-file-beside-runtime-json', /the check after the upgrade found/, [], {
  runtime: doctorSays(
    'FAIL  seals          2 of 12 committed file(s) do not verify: runtime.json hash-mismatch, agents/kiko/SKILL.md hash-mismatch',
  ),
});
t('fail', 'going-back-fails-too-and-the-lines-to-run-are-shown-and-help', async () => {
  const g = await W.garden();
  const before = W.picture(g);
  // the old server runs today and does not come up again: a fault the check before the upgrade cannot see
  W.plant({ what: 'never-answers', on: NEW.rt }, { what: 'never-answers', on: OLD.rt });
  const r = W.up(g, 'upgrade', W.YES);
  const lines = r.out
    .split('\n')
    .filter((l) => /^ {2}(git|cp|node) /.test(l))
    .map((l) => l.trim());
  const look = W.up(g, 'look');
  W.plant();
  const back = lines.shift(); // the first line is this script's own `back`; here the others are run, one by one
  const ran = lines.map((l) => W.sh('/bin/sh', ['-c', l]).code);
  const healthy = W.healthy(g).code;
  const b = W.up(g, 'back');
  const after = differs(before, W.picture(g));
  return [
    r.code === 3 &&
      / back --pot /.test(back) &&
      lines.length === 6 &&
      ran.every((c) => c === 0) &&
      healthy === 0 &&
      /cut off/.test(look.out) &&
      b.code === 0 &&
      !after.length,
    `exit ${r.code}, ${lines.length} lines ended ${ran}, doctor ${healthy}, then back ${b.code} ${none(after)}`,
  ];
});
t('fail', 'the-old-seed-is-gone-so-it-stops-and-does-not-guess', async () => {
  const g = await W.garden();
  W.up(g, 'upgrade', W.YES);
  fs.appendFileSync(path.join(g.core, 'tools', 'ulid.py'), '# changed\n');
  const before = W.whole();
  const b = W.up(g, 'back');
  return [
    b.code === 2 && /no longer whole/.test(b.out) && !differs(before, W.whole()).length,
    `exit ${b.code}: ${b.out.split('\n')[0]}`,
  ];
});

// ── cut off: the record is written 12 times in a good upgrade; the script is killed after each ──
const settled = async (g) => {
  for (let i = 0; i < 200; i++) {
    const [r] = W.records(g).filter((x) => x.name === 'unfinished.json');
    if (!r?.child || W.sh('ps', ['-p', String(r.child.pid)]).code !== 0) return;
    await new Promise((s) => setTimeout(s, 100));
  }
};
const WRITES = 12;
const killAt = async (g, k) => {
  fs.rmSync(path.join(W.dir, 'killed'), { force: true });
  const r = W.up(g, 'upgrade', W.YES, { env: { UP_KILL: String(k) } });
  await settled(g);
  return r.signal === 'SIGKILL' && fs.existsSync(path.join(W.dir, 'killed'));
};
for (let k = 1; k <= WRITES; k++)
  for (const how of ['back', 'finish'])
    t(`cut-${how}`, `cut-off-after-write-${k}-then-${how}`, async () => {
      const g = await W.garden({ seed: k % 2 ? 'package' : 'app' });
      const before = W.picture(g);
      const cut = await killAt(g, k);
      const [state, mid] = [W.records(g)[0]?.status, W.picture(g)];
      const look = W.up(g, 'look');
      const twice = W.up(g, 'upgrade', W.YES);
      const quiet = !differs(mid, W.picture(g)).length;
      const over = k === WRITES; // the last write says the upgrade is over: nothing is left to finish
      const r = W.up(g, how);
      const now = differs(before, W.picture(g));
      const right =
        how === 'back'
          ? over && k % 2 === 0
            ? now.join() === 'git config'
            : !now.length
          : onNew(g) && !now.some((x) => !MAY.has(x));
      const told = over
        ? /nothing to do/.test(look.out)
        : /was cut off/.test(look.out) &&
          look.out.includes(' back --pot') &&
          look.out.includes(' finish --pot') &&
          twice.code === 2;
      return [
        cut &&
          quiet &&
          told &&
          right &&
          (over && how === 'finish' ? r.code === 2 : r.code === 0) &&
          !W.records(g).some((x) => x.name === 'unfinished.json'),
        `killed ${cut} (${state}), look tells ${told}, ${how} ${r.code}, ${how === 'back' ? none(now) : `on the new pair ${right}`}${r.code ? `: ${last(r)}` : ''}`,
      ];
    });
t('cut-back', 'the-record-is-there-first', async () => {
  const g = await W.garden();
  W.plant({ what: 'cut-after', key: 'core.hooksPath', on: `runtime-${NEW.rt}` });
  W.up(g, 'upgrade', W.YES, { env: gitFirst() });
  W.plant();
  const [r] = W.records(g);
  return [
    r?.name === 'unfinished.json' && r.started === 'runtime' && r.settings['core.hooksPath'].startsWith(g.rt),
    `at the first setting the record said: ${r?.started}`,
  ];
});
for (const [key, on] of [
  ['core.hooksPath', `runtime-${NEW.rt}`],
  ['bonsai.core', `seed-${NEW.seed}`],
  ['bonsai.rt', `runtime-${NEW.rt}`],
])
  for (const how of ['back', 'finish'])
    t(`cut-${how}`, `cut-off-right-after-git-config-${key}-then-${how}`, async () => {
      const g = await W.garden();
      const before = W.picture(g);
      W.plant({ what: 'cut-after', key, on });
      const u = W.up(g, 'upgrade', W.YES, { env: gitFirst() });
      W.plant();
      const half = W.setting(g, key).includes(on);
      const r = W.up(g, how);
      const now = differs(before, W.picture(g));
      const right = how === 'back' ? !now.length : onNew(g) && !now.some((x) => !MAY.has(x));
      return [
        u.signal === 'SIGKILL' && half && r.code === 0 && right,
        `cut with ${key} new ${half}, ${how} ${r.code}, ${how === 'back' ? none(now) : `on the new pair ${right}`}${r.code ? `: ${last(r)}` : ''}`,
      ];
    });
t('cut-back', 'going-back-is-cut-off-too-and-goes-on', async () => {
  const g = await W.garden();
  const before = W.picture(g);
  await killAt(g, 6);
  const cut = [];
  for (const k of [1, 2, 3]) {
    cut.push(W.up(g, 'back', [], { env: { UP_KILL: String(k) } }).signal);
    await settled(g);
  }
  const b = W.up(g, 'back');
  const after = differs(before, W.picture(g));
  return [
    cut.every((s) => s === 'SIGKILL') && b.code === 0 && !after.length,
    `cut ${cut.length} times, then back ${b.code}, ${none(after)}`,
  ];
});
t('cut-finish', 'a-later-going-back-is-cut-off-and-can-be-finished-either-way', async () => {
  const [a, c] = [await W.garden(), await W.garden()];
  const before = W.picture(a);
  for (const g of [a, c]) {
    W.up(g, 'upgrade', W.YES);
    W.up(g, 'back', [], { env: { UP_KILL: '3' } });
    await settled(g);
  }
  const look = W.up(a, 'look');
  const [b, f] = [W.up(a, 'back'), W.up(c, 'finish')];
  return [
    /Going back to the old version was cut off/.test(look.out) &&
      b.code === 0 &&
      !differs(before, W.picture(a)).length &&
      f.code === 0 &&
      onNew(c),
    `back ${b.code} ${none(differs(before, W.picture(a)))}, finish ${f.code} ${onNew(c)}`,
  ];
});
t('cut-finish', 'the-old-server-runs-but-is-not-on-record-and-finishing-starts-the-new-one', async () => {
  const g = await W.garden();
  W.up(g, 'upgrade', W.YES);
  W.plant({ what: 'save-fails', on: OLD.rt });
  const b = W.up(g, 'back');
  const then = W.serverRuns(g);
  W.plant();
  const f = W.up(g, 'finish');
  return [
    b.code === 3 && then === OLD.rt && f.code === 0 && onNew(g) && W.serverRuns(g) === NEW.rt,
    `back ${b.code} with the server on ${then}, then finish ${f.code}, the server runs ${W.serverRuns(g)}`,
  ];
});
t('cut-finish', 'finishing-a-later-going-back-never-names-the-app-folder', async () => {
  const g = await W.garden({ seed: 'app' });
  W.up(g, 'upgrade', W.YES);
  W.up(g, 'back', [], { env: { UP_KILL: '3' } });
  await settled(g);
  const seen = [];
  for (const k of [2, 3, 4]) {
    W.up(g, 'finish', [], { env: { UP_KILL: String(k) } });
    await settled(g);
    seen.push(W.setting(g, 'bonsai.core'));
  }
  const f = W.up(g, 'finish');
  return [
    !seen.includes(g.core) && f.code === 0 && onNew(g),
    `cut 3 times on ${seen.map((x) => (x === g.core ? 'THE APP FOLDER' : path.basename(x)))}, then finish ${f.code}`,
  ];
});
t('cut-back', 'a-server-that-is-another-one-stops-a-cut-off-upgrade-too', async () => {
  const g = await W.garden({ server: false });
  await killAt(g, 6);
  service(g, 'install', '--name', g.name);
  const before = W.whole();
  const rs = [W.up(g, 'back'), W.up(g, 'finish')];
  const left = differs(before, W.whole());
  service(g, 'uninstall');
  const b = W.up(g, 'back');
  return [
    rs.every((r) => r.code === 2 && /not the one this upgrade knows/.test(r.out)) && !left.length && b.code === 0,
    `back and finish ${rs.map((r) => r.code)}, ${none(left)}; once it is out, back ${b.code}`,
  ];
});
t('cut-back', 'the-last-step-still-runs-so-it-waits', async () => {
  const g = await W.garden();
  await killAt(g, 1);
  const f = path.join(W.home, '.bonsai-garden', 'upgrades', g.id, 'unfinished.json');
  const rec = JSON.parse(fs.readFileSync(f, 'utf8'));
  const c = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)', 'keys.mjs'], { stdio: 'ignore' });
  fs.writeFileSync(f, JSON.stringify({ ...rec, child: { pid: c.pid, runs: 'keys.mjs' } }));
  const before = W.whole();
  const b = W.up(g, 'back');
  const left = differs(before, W.whole());
  c.kill();
  await new Promise((s) => c.once('exit', s));
  const then = W.up(g, 'back');
  return [
    b.code === 2 && /still running/.test(b.out) && !left.length && then.code === 0,
    `while it runs ${b.code}, ${none(left)}; afterwards ${then.code}`,
  ];
});

// ── two gardens ──
t('two', 'two-gardens-on-one-pair-one-upgrades-and-the-other-notices-nothing', async () => {
  const a = await W.garden();
  const b = await W.garden({ shared: { core: a.core, rt: a.rt } });
  const [pa, pb, seed, rt] = [W.picture(a), W.picture(b), reading(a.core), reading(a.rt)];
  const ua = W.up(a, 'upgrade', W.YES);
  const still = differs(pb, W.picture(b));
  const doctor = W.healthy(b).code;
  const folders = reading(path.join(W.home, '.bonsai-garden', 'versions'));
  const ub = W.up(b, 'upgrade', W.YES); // the second uses the folders the first made
  const reused = !differs(folders, reading(path.join(W.home, '.bonsai-garden', 'versions'))).length;
  const na = W.picture(a);
  const bb = W.up(b, 'back');
  const aStill = differs(na, W.picture(a));
  const ba = W.up(a, 'back');
  const same = !differs(seed, reading(a.core)).length && !differs(rt, reading(a.rt)).length;
  return [
    ua.code === 0 &&
      !still.length &&
      doctor === 0 &&
      ub.code === 0 &&
      reused &&
      bb.code === 0 &&
      !aStill.length &&
      ba.code === 0 &&
      !differs(pa, W.picture(a)).length &&
      !differs(pb, W.picture(b)).length &&
      same,
    `first ${ua.code}, the second ${none(still)} and its doctor ${doctor}; second ${ub.code}, folders used again ${reused}; back ${bb.code}/${ba.code}; the shared pair as it was ${same}`,
  ];
});
t('two', 'one-garden-fails-and-the-other-on-the-new-pair-stays', async () => {
  const a = await W.garden();
  const b = await W.garden({ shared: { core: a.core, rt: a.rt } });
  W.up(a, 'upgrade', W.YES);
  const [pa, pb] = [W.picture(a), W.picture(b)];
  W.plant({ what: 'start-fails', on: NEW.rt });
  const ub = W.up(b, 'upgrade', W.YES);
  W.plant();
  return [
    ub.code === 1 && !differs(pa, W.picture(a)).length && !differs(pb, W.picture(b)).length,
    `second ${ub.code}, first ${none(differs(pa, W.picture(a)))}, second ${none(differs(pb, W.picture(b)))}`,
  ];
});
const start = (g, args) =>
  new Promise((resolve) => {
    const c = spawn(process.execPath, [W.runCopy, ...args, '--pot', g.pot], {
      env: W.env,
      cwd: W.dir,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    for (const s of [c.stdout, c.stderr]) s.setEncoding('utf8').on('data', (d) => (out += d));
    c.once('close', (code) => resolve({ code, out }));
  });
t('two', 'two-upgrades-of-one-garden-at-the-same-time-only-one-goes-on', async () => {
  const g = await W.garden();
  const before = W.picture(g);
  // both stand right before the first write of the record when the other's is made: the later one must not write over it
  const d = path.join(W.home, '.bonsai-garden', 'upgrades', g.id);
  const two = await Promise.all([
    start(g, ['upgrade', ...W.YES]),
    start(g, ['upgrade', ...W.YES]),
    start(g, ['upgrade', ...W.YES]),
  ]);
  const codes = two.map((x) => x.code).sort();
  const began = two.filter((x) => /Pointing the garden/.test(x.out)).length;
  const b = W.up(g, 'back');
  return [
    began === 1 &&
      codes[0] === 0 &&
      codes[1] === 2 &&
      codes[2] === 2 &&
      fs.readdirSync(d).filter((x) => x.endsWith('.json')).length === 1 &&
      b.code === 0 &&
      !differs(before, W.picture(g)).length,
    `ended ${codes}, ${began} began, back ${b.code} ${none(differs(before, W.picture(g)))}`,
  ];
});
t('two', 'back-and-finish-at-the-same-time-only-one-goes-on', async () => {
  const g = await W.garden();
  const before = W.picture(g);
  await killAt(g, 6);
  const verbs = ['back', 'finish', 'back', 'finish'];
  const rs = await Promise.all(verbs.map((v) => start(g, [v])));
  const won = verbs.filter((_, i) => rs[i].code === 0);
  const now = differs(before, W.picture(g));
  const right = won[0] === 'back' ? !now.length : onNew(g) && !now.some((x) => !MAY.has(x));
  const left = fs
    .readdirSync(path.join(W.home, '.bonsai-garden', 'upgrades', g.id))
    .filter((x) => /unfinished/.test(x));
  return [
    won.length === 1 && rs.filter((r) => r.code === 2).length === 3 && right && !left.length,
    `${verbs} ended ${rs.map((r) => r.code)}, the garden is where the one that went on put it ${right}, left over ${left.length}`,
  ];
});
t('two', 'a-record-another-run-has-moved-on-is-not-taken-up', async () => {
  const g = await W.garden();
  await killAt(g, 6);
  const f = path.join(W.home, '.bonsai-garden', 'upgrades', g.id, 'unfinished.json');
  const other = `${f}.other`; // the record as another run leaves it, between this one's reading and its claim
  fs.writeFileSync(other, JSON.stringify({ ...JSON.parse(fs.readFileSync(f, 'utf8')), started: 'check' }));
  const pic = W.picture(g);
  const r = W.up(g, 'finish', [], { env: { UP_BEFORE: 'unfinished.json.0', UP_DO: `cp '${other}' '${f}'` } });
  const kept = fs.readFileSync(f, 'utf8') === fs.readFileSync(other, 'utf8') && !fs.existsSync(`${f}.0`);
  const b = W.up(g, 'back');
  return [
    r.code === 2 && kept && b.code === 0,
    `finish ${r.code}, the other's record kept ${kept}, ${none(differs(pic, W.picture(g)).filter(() => r.code !== 2))}; then back ${b.code}`,
  ];
});
t('two', 'a-garden-changed-between-reading-and-the-record-is-left-alone', async () => {
  const g = await W.garden();
  const before = W.picture(g);
  const env = { UP_BEFORE: 'unfinished.json', UP_DO: `git -C '${g.pot}' config bonsai.core /elsewhere` };
  const r = W.up(g, 'upgrade', W.YES, { env });
  const now = differs(before, W.picture(g));
  return [
    r.code === 2 && now.join() === 'git config' && W.setting(g, 'bonsai.core') === '/elsewhere' && !W.records(g).length,
    `exit ${r.code}, changed by the other only: ${now}, records ${W.records(g).length}`,
  ];
});
t('two', 'while-one-runs-nothing-else-touches-the-garden', async () => {
  const g = await W.garden();
  await killAt(g, 1);
  const f = path.join(W.home, '.bonsai-garden', 'upgrades', g.id, 'unfinished.json');
  const c = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)', 'upgrade.mjs'], { stdio: 'ignore' });
  fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f, 'utf8')), pid: c.pid }));
  const before = W.whole();
  const codes = [W.up(g, 'look'), W.up(g, 'upgrade', W.YES), W.up(g, 'back'), W.up(g, 'finish')].map((r) =>
    /running right now/.test(r.out) ? r.code : 'let through',
  );
  c.kill();
  return [codes.every((x) => x === 2) && !differs(before, W.whole()).length, `look, upgrade, back, finish: ${codes}`];
});

async function part(name) {
  const list = cases.filter((c) => c.part === name && (!only || c.name.includes(only)));
  let good = 0;
  for (const c of list) {
    // a world for each case: what one leaves (folders of a version, a record) never helps or hinders the next
    W = await makeWorld({ label: `upgrade-${name}`, real, script: val('--script') });
    let r;
    const t0 = Date.now();
    try {
      r = await c.fn();
    } catch (e) {
      r = [false, `threw ${e.message.slice(0, 600)}`];
    }
    if (r[0]) good++;
    console.log(`${r[0] ? 'PASS' : 'FAIL'}  ${c.name}  (${((Date.now() - t0) / 1000).toFixed(1)} s) ${r[1]}`);
    W.close(has('--keep'));
  }
  console.log(`${good}/${list.length} passed`);
  return good === list.length ? 0 : 1;
}

process.exitCode = has('--mutants') ? await mutants() : has('--part') ? await part(val('--part')) : await everything();
