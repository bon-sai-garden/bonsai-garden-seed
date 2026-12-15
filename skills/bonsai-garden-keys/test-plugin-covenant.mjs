// ---
// id: 01M9BWNS2GBD9VP32PHPMXACZN
// title: covenant write runs from an unpacked core plugin, with the texts the plugin itself carries
// type: script
// tended-by: baisai
// created: 2026-12-08
// updated: 2026-12-08
// ---
// Found at the first outside planting (2026-12-08): the core plugin's list carried neither template `covenant write` reads,
// so stage 4 failed from an install alone. The plugin is laid out here from the list itself (assets/core-plugin.json: its
// `files` and `skills`, no seals), and the verb is run FROM that folder against a pot seeded with throwaway keys. No network.
//
//   node skills/bonsai-garden-keys/test-plugin-covenant.mjs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeWorld } from './test-support.mjs';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const W = await makeWorld({ label: 'plugin-covenant' });
const list = JSON.parse(fs.readFileSync(path.join(SRC, 'skills/bonsai-garden-core-plugin/assets/core-plugin.json'), 'utf8'));
const plugin = path.join(W.dir, 'unpacked-plugin');
const from = (ref) => path.join(SRC, ref.replace(/^core:/, ''));
for (const [dest, ref] of Object.entries(list.files)) {
  fs.mkdirSync(path.dirname(path.join(plugin, dest)), { recursive: true });
  fs.copyFileSync(from(ref), path.join(plugin, dest));
}
for (const s of list.skills) {
  const src = from(typeof s === 'string' ? s : s.skill);
  fs.cpSync(src, path.join(plugin, 'skills', path.basename(src)), { recursive: true });
}

const results = [];
function check(name, ok, note = '') {
  results.push(!!ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  — ${note}`}`);
}
const pot = W.newPot();
const { shin } = await W.seedPot(pot, { attest: false });
for (const s of [shin, 'bonsai-shin']) {
  fs.mkdirSync(path.join(pot, 'agents', s), { recursive: true });
  fs.writeFileSync(path.join(pot, 'agents', s, 'SKILL.md'), `---\nname: ${s}\nversion: '1.0.0'\n---\n# ${s}\n`);
}
const keys = path.join(plugin, 'skills/bonsai-garden-keys/bin/keys.mjs');
const r = W.sh(process.execPath, [keys, 'covenant', 'write', '--pot', pot, '--name', 'Ana']);
const said = `${r.stdout}${r.stderr}`.trim().split('\n').slice(-3).join(' | ').slice(0, 400);
check('covenant write from the unpacked plugin: exit 0', r.code === 0, said);
const body = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '');
check(
  "the garden's covenant and codex are written",
  body(path.join(pot, 'lore/covenant.md')).length > 200 && body(path.join(pot, 'lore/codex.md')).length > 200,
  said,
);
check(
  'no agents/ folder at the plugin root: a harness reads one as subagent definitions',
  !fs.existsSync(path.join(plugin, 'agents')),
);

console.log(`\n${results.filter(Boolean).length}/${results.length} pass`);
process.exit(results.every(Boolean) ? 0 : 1);
