// ---
// id: 01M3BS43FYRVJ1MYSN8GJVB3GB
// ---
// check-set.mjs — the mark skill's self-check, on the CANONICAL set (kanji-1024-v1.2.json).
//
//   node skills/bonsai-garden-mark/check-set.mjs
//   node skills/bonsai-garden-mark/check-set.mjs --locks <pot>/locked-salts.json
//   node skills/bonsai-garden-mark/check-set.mjs --reserved [--registry <the origin's agents/registry.json>] [--staged]
//
// verify.mjs checks identicon.html, an archived lab page that embeds the retired v1.0 set, so
// its "passed" says nothing about the marks the garden uses today. This checks the set those
// marks come from: its shape, and known salts that must render the marks already published.
// Found 2026-09-24, when setup-core.py was reporting verify.mjs as "the kanji-mark check".
// No dependencies beyond Node. Exit 1 on any failure.
//
// --locks <file> (spec-gardeners-keys 6.7): the mark skill's own answer to its own check-locks, relayed and never decided
// here, so there is one master of what a lock is. A keyed lock is re-derived with the garden's secret, which is in custody
// and not in this file: the answer is "not checked here", exit 3, and never a pass (keys check-locks --pot <dir> checks it).
// --reserved (spec-gardeners-keys 6.5): the shipped reserved set's drift gate, `reserved-marks.mjs check`, relayed and never decided
// here, so that there is one master of what drift is. The same arguments (--registry <path>, --staged), the same words and the same
// exit status as the master's own answer; an argument the master's check does not take is usage (64) and the master is not run; a
// master that is absent, or that did not answer (killed, or no status), is exit 2 and never a pass.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { identicon } from './engine.js';

const here = dirname(fileURLToPath(import.meta.url));
if (['--help', '-h'].includes(process.argv[2])) {
  console.log(
    'usage: node skills/bonsai-garden-mark/check-set.mjs [set.json]\n' +
      "  the mark skill's self-check on the canonical set (kanji-1024-v1.2.json): its shape, and the known salts that\n" +
      '  must render the marks already published. Exit 1 on any failure. The optional set path is for tests.\n' +
      'usage: node skills/bonsai-garden-mark/check-set.mjs --locks <pot>/locked-salts.json\n' +
      "  the mark skill's check-locks on a lock file: every lock re-derives from its salt (an open file), or \"not checked here\"\n" +
      '  and exit 3 (a keyed file: its secret is the garden\'s, in custody; keys check-locks --pot <dir> re-derives it).\n' +
      "usage: node skills/bonsai-garden-mark/check-set.mjs --reserved [--registry <the origin's agents/registry.json>] [--staged]\n" +
      "  the shipped reserved set's drift gate (reserved-marks.mjs check), relayed: the same words and the same exit status.\n" +
      '  In core alone it checks everything that needs no roster; with --registry it adds the roster. Exit 2 when the master did not answer.',
  );
  process.exit(0);
}
if (process.argv[2] === '--locks') {
  if (!process.argv[3]) {
    console.error('usage: check-set.mjs --locks <pot>/locked-salts.json');
    process.exit(64);
  }
  const r = spawnSync(process.execPath, [resolve(here, 'namespace.mjs'), 'check-locks', process.argv[3]], { encoding: 'utf8' });
  process.stdout.write(r.stdout ?? '');
  process.stderr.write(r.stderr ?? '');
  if (r.status === 3) console.log("not checked here: a keyed lock is re-derived with the garden's secret (keys check-locks --pot <dir>)");
  process.exit(r.status ?? 2); // a child that did not answer is not a pass
}
if (process.argv[2] === '--reserved') {
  const rest = process.argv.slice(3);
  const args = [];
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--staged') args.push('--staged');
    else if (rest[i] === '--registry' && rest[i + 1] !== undefined && !rest[i + 1].startsWith('--')) args.push('--registry', rest[++i]);
    else {
      console.error(
        `usage: check-set.mjs --reserved [--registry <the origin's agents/registry.json>] [--staged]; not ${JSON.stringify(rest[i])}${rest[i] === '--registry' ? ' (it needs a path)' : ''}`,
      );
      process.exit(64);
    }
  }
  const master = resolve(here, 'reserved-marks.mjs');
  if (!existsSync(master)) {
    console.error(`refused: ${master} is not there; the drift gate has no master to ask, and an unasked gate is not a pass`);
    process.exit(2);
  }
  const r = spawnSync(process.execPath, [master, 'check', ...args], { encoding: 'utf8' });
  process.stdout.write(r.stdout ?? '');
  process.stderr.write(r.stderr ?? '');
  if (r.status === null) {
    console.error(`refused: the drift gate did not answer (${r.signal ? `killed by ${r.signal}` : (r.error?.code ?? 'no status')}); not a pass`);
    process.exit(2);
  }
  process.exit(r.status);
}
const file = process.argv[2] || resolve(here, 'kanji-1024-v1.2.json'); // 2nd arg: tests only
const set = JSON.parse(readFileSync(file, 'utf8'));
let bad = 0;
const check = (ok, what) => {
  console.log(`  ${ok ? '✓' : '✗'} ${what}`);
  if (!ok) bad++;
};

const k = set.kanji;
check(Array.isArray(k) && k.length === 1024, 'the set holds 1,024 kanji');
check(
  k.every((x, i) => x.index === i),
  'every index matches its position',
);
check(new Set(k.map((x) => x.char)).size === 1024, 'no kanji appears twice');
check(
  k.every((x) => Array.isArray(x.meanings) && x.meanings.length > 0),
  'every kanji carries KANJIDIC2 meanings',
);
check(
  k.every((x) => !x.garden || (Array.isArray(x.garden.meanings) && x.garden.meanings.length && x.garden.source)),
  'every garden reading has meanings and a source',
);

// Known salts → the marks already published. If the set drifts, these are the first to say so.
const VECTORS = [
  ['bonsai-id#1099329241688', '盆才守神', 4], // Bonsai's identity mark
  ['bonsai-garden-strategic-context#2788', '志技', 2], // skill mark, 2026-09-24
  ['bonsai-garden-tokens#920001', '節技', 2], // skill mark, 2026-09-24
];
for (const [salt, want, n] of VECTORS) {
  const r = await identicon(salt, k);
  // identicon() returns three positions; a fourth, where a mark carries one, is bits 30-39
  let got = r.kanji.map((x) => x.char).join('');
  if (n === 4) got += k[parseInt(r.hashHex.slice(0, 10), 16) & 0x3ff].char;
  check(got.slice(0, n) === want, `${salt} renders ${want} (got ${got.slice(0, n)})`);
}
console.log(bad ? `\nFAIL — ${bad} check(s)` : '\nThe canonical kanji set checks out.');
process.exit(bad ? 1 : 0);
