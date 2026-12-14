// ---
// id: 01M843XTW4JQFK8TE3D2ZSEB02
// title: resolve.mjs acceptance — the same case table resolve.py is held to, and the CLI
// type: script
// tended-by: baisai
// created: 2026-11-23
// updated: 2026-11-23
// copyright: © 2026 Bonsai Garden · bon-sai.garden
// ---
//
// test-resolve.mjs — drives scripts/resolve.mjs through resolve-cases.json, the one table both
// resolvers answer to, so a renderer in the browser and the publisher in Python cannot disagree on
// a name, an icon or a colour. Exit 0 = all passed.
//
//   node skills/bonsai-garden-gesture/scripts/test-resolve.mjs

import { readFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const HERE = dirname(fileURLToPath(import.meta.url));
const CASES = JSON.parse(readFileSync(join(HERE, 'resolve-cases.json'), 'utf8'));
const R = await import('./resolve.mjs');

const failures = [];
const show = (v) => JSON.stringify(v);
const check = (label, got, want) => {
  if (!isDeepStrictEqual(got, want)) failures.push(`${label}: got ${show(got)}, want ${show(want)}`);
};
const guard = (label, fn, ...args) => {
  try {
    return fn(...args);
  } catch (e) {
    failures.push(`${label}: threw ${e?.name}: ${e?.message}`);
    return undefined;
  }
};

for (const [name, want] of CASES.well_formed)
  check(`well_formed(${show(name)})`, guard('well_formed', R.wellFormed, name), want);
for (const [name, want] of CASES.normalise)
  check(`normalise(${show(name)})`, guard('normalise', R.normalise, name), want);
for (const [own, name, want, why] of CASES.allowed)
  check(`allowed(${show(own)}, ${show(name)}) [${why}]`, guard('allowed', R.allowed, name, own), want);
for (const [name, kinMap, icon, via] of CASES.icon_for)
  check(`icon_for(${show(name)}, ${show(kinMap)})`, guard('icon_for', R.iconFor, name, kinMap), { icon, via });
for (const [colour, want] of CASES.swarm_colour)
  check(`swarm_colour(${show(colour)})`, guard('swarm_colour', R.swarmColour, colour), want);

const voc = guard('vocabulary', R.vocabulary) || {};
check('vocabulary format', voc.format, 'bonsai-gesture-vocabulary/1');

// The CLI from a foreign directory: the vocabulary is found by marker, never by cwd.
const tmp = mkdtempSync(join(tmpdir(), 'gesture-resolve-'));
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o?.[k]]));
try {
  writeFileSync(join(tmp, 'bad.json'), '{not json');
  writeFileSync(join(tmp, 'wrong.json'), '{"format": "other"}');
  const copy = JSON.parse(readFileSync(join(HERE, '..', 'default', 'vocabulary.json'), 'utf8'));
  copy.map.aye = 'flag';
  writeFileSync(join(tmp, 'copy.json'), JSON.stringify(copy));
  writeFileSync(join(tmp, 'nomap.json'), '{"format": "bonsai-gesture-vocabulary/1"}');
  const { colour: _dropped, ...noColour } = copy;
  writeFileSync(join(tmp, 'nocolour.json'), JSON.stringify(noColour));
  writeFileSync(join(tmp, 'array.json'), '[["aye", "flag"]]');
  const files = {
    '@MISSING': join(tmp, 'none.json'),
    '@BADJSON': join(tmp, 'bad.json'),
    '@WRONGFORMAT': join(tmp, 'wrong.json'),
    '@COPY': join(tmp, 'copy.json'),
    '@NOMAP': join(tmp, 'nomap.json'),
    '@NOCOLOUR': join(tmp, 'nocolour.json'),
    '@ARRAY': join(tmp, 'array.json'),
  };
  for (const [args, wantRc, want] of CASES.cli) {
    const p = spawnSync(process.execPath, [join(HERE, 'resolve.mjs'), ...args.map((a) => files[a] ?? a)], {
      cwd: tmp,
      encoding: 'utf8',
      timeout: 30000,
    });
    check(`cli ${show(args)} exit`, p.status, wantRc);
    if (want !== null) {
      let out = null;
      try {
        out = JSON.parse(p.stdout);
      } catch {
        failures.push(`cli ${show(args)}: not JSON: ${show(p.stdout)} ${show(p.stderr)}`);
      }
      if (out) check(`cli ${show(args)}`, pick(out, Object.keys(want)), want);
    }
    if (wantRc === 2 && /\n\s+at /.test(p.stderr)) failures.push(`cli ${show(args)}: misuse answered with a stack`);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

const total =
  CASES.well_formed.length +
  CASES.normalise.length +
  CASES.allowed.length +
  CASES.icon_for.length +
  CASES.swarm_colour.length +
  CASES.cli.length;
if (failures.length) {
  console.log(`FAIL  ${failures.length} finding(s) over ${total} table cases and the CLI`);
  for (const f of failures) console.log('  -', f);
  process.exit(1);
}
console.log(`ok    ${total} table cases, CLI`);
