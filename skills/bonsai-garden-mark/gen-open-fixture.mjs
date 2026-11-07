// ---
// id: 01M699ZQWESG3M4RNMK61G8EBC
// title: Records what the open mark searches gave before a garden's own secret, as the fixture the keyed build is held to
// type: script
// tended-by: baisai
// created: 2026-10-31
// updated: 2026-10-31
// ---
//
// Records what main's (open) namespace.mjs gives, as the fixture K2, K3, K8 and K12 hold the new code to. Run against a
// checkout of main BEFORE the change: node gen-open-fixture.mjs <core checkout> > fixtures-open-marks.json
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
const core = path.resolve(process.argv[2]);
const M = await import(pathToFileURL(path.join(core, 'skills/bonsai-garden-mark/namespace.mjs')).href);
const A = new Set(Array.from({ length: 33 }, (_, i) => 900 + i));
const B = new Set([1, 3, 5, 10, 322, 582]);
const rule = { size: 72, reserved: (idx) => (idx.some((i) => i === 0) ? 'wildcard' : A.has(idx[0]) && B.has(idx[1]) ? 'A x B' : null) };
const ns = M.searchNamespace({ name: 'marta', exclude: rule });
const five = M.attempts({ slug: 'bonsai-shin', garden: 'marta', exclude: rule, count: 5, taken: [], nsFirstTwo: ns.indices.slice(0, 2) });
// a gardener's pair that is cheap to find: the first two kanji of the mark of ana@marta-id#5 (open), so the first hit is within n <= 5
let n0 = 5, pair;
for (;; n0++) { pair = M.indicesOf(`ana@marta-id#${n0}`).slice(0, 2); if (!rule.reserved(pair) && !M.bonFirst(pair)) break; }
const idr = M.searchIdentity({ slug: 'ana', garden: 'marta', pair, exclude: rule });
const ana = M.attempts({ slug: 'ana', garden: 'marta', pair, exclude: rule, count: 1 });
const locks = {
  schema_version: 2,
  schema_label: "a garden pot's locks (spec-gardeners-keys §6, §7)",
  set_file: 'kanji-1024-v1.2.json',
  agents: {},
  _garden: { name: 'marta', garden: '01FIXTUREOPENGARDEN00000000', salt: ns.salt, indices: ns.indices, kanji: ns.kanji, locked_at: '2026-10-01T00:00:00.000Z' },
};
const entry = (slug, id, pair2) => ({ identity_salt: id.salt, identity_locked_at: '2026-10-01T00:00:01.000Z', identity_pair: pair2, identity_kanji: M.chars(pair2), identity_kanji_full: id.kanji, picked: 'default', identity_tier: 'plain', signing_salt: `${slug}@marta-sign#1`, signing_locked_at: '2026-10-01T00:00:02.000Z', fp_attests: 2, namespace: ns.kanji });
locks.agents.ana = entry('ana', ana[0], pair);
locks.agents['bonsai-shin'] = entry('bonsai-shin', five[0], five[0].pair);
const problems = M.checkLocks(locks);
const cli = spawnSync(process.execPath, [path.join(core, 'skills/bonsai-garden-mark/namespace.mjs'), 'check-locks', '/dev/stdin'], { input: JSON.stringify(locks), encoding: 'utf8' });
const vectors = [];
for (const s of ['bonsai-id#1099329241688', 'bonsai-garden-strategic-context#2788', 'bonsai-garden-tokens#920001', 'marta#0', 'ana@marta-id#17', 'bonsai-shin@marta-id#123456', 'hana-no-niwa#99']) vectors.push({ salt: s, indices: M.indicesOf(s), indices4: M.indices4(s) });
const slim = (x) => ({ n: x.n, salt: x.salt, nonce: x.nonce, indices: x.indices, pair: x.pair, kanji: x.kanji });
process.stdout.write(`${JSON.stringify({
  about: 'What the open (SHA-256) mark searches gave before the garden-secret form of spec-gardeners-keys 6.7: recorded from the code as it stood, with gen-open-fixture.mjs, over the suites planted rule (A 900 to 932, B 1 3 5 10 322 582, wildcard 0). K2, K3, K8 and K12 hold the keyed build to it: a garden planted before 6.7 must come out byte for byte. Names and slugs are throwaway.',
  namespace: { name: 'marta', salt: ns.salt, indices: ns.indices, kanji: ns.kanji, nonce: ns.nonce },
  guardian_draw: { slug: 'bonsai-shin', garden: 'marta', nsFirstTwo: ns.indices.slice(0, 2), five: five.map(slim) },
  identity: { slug: 'ana', garden: 'marta', pair, search_salt: idr.salt, search_nonce: idr.nonce, attempt_one: slim(ana[0]) },
  vectors,
  locks,
  check_locks: { problems, stdout: cli.stdout, status: cli.status },
}, null, 2)}\n`);
