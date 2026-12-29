// ---
// id: 01MAP8D8SJQPH2260KSNJ7H3WC
// title: test-fixture-keys — the key-v2 fixture keys are public, deterministic, apart from production, and refused in production
// type: script
// tended-by: baisai
// created: 2026-12-25
// updated: 2026-12-25
// ---
//
// test-fixture-keys.mjs — lib/fixture-keys.mjs held to spec-key-architecture-v2 §5.2, then each guard broken in a copy and
// watched to fail.
//
//   node skills/bonsai-garden-keys/test-fixture-keys.mjs
//
// F1 the seed is the SHA-256 of the printed phrase, and the file holds no 64-hex string of its own
// F2 deterministic: one label, one key, in two processes
// F3 labels apart: two labels, two keys
// F4 the fixture info is not production's, and the same seed and label under production's info give another key
// F5 the key signs and verifies (Ed25519), and its fp32 is sha256(public key)[:32] as the garden's
// F6 production (no mode, 'production', a typo) refuses the reserved garden id by name, either case
// F7 production refuses the fixture info string by name
// F8 'test' mode lets both through; a real garden id and production's info pass in production
// F9 the private key never leaves as bytes: the returned object holds a KeyObject, no hex or Buffer seed
// Then each of five guards is broken in a copy of the library and the rows that hold it must go red.

import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const LIB = process.env.FIXTURE_KEYS_LIB || path.join(HERE, 'lib', 'fixture-keys.mjs');
const F = await import(pathToFileURL(LIB).href);

let failed = 0;
const row = (id, ok, text) => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id} ${text}`);
};
const throwsFixture = (fn, marker) => {
  try {
    fn();
    return false;
  } catch (e) {
    return e.code === 'FIXTURE_REFUSED' && e.marker === marker && e.message.includes('FIXTURE_REFUSED');
  }
};

// F1
const src = fs.readFileSync(LIB, 'utf8');
row(
  'F1',
  F.FIXTURE_SEED.equals(crypto.createHash('sha256').update(F.FIXTURE_SEED_PHRASE, 'utf8').digest()) &&
    !/(^|[^0-9a-fA-F])[0-9a-fA-F]{64}([^0-9a-fA-F]|$)/m.test(src),
  'the seed is sha256 of the printed phrase; the library holds no 64-hex string',
);

// F2
const a = F.fixtureKey('kin:baisai');
const again = spawnSync(process.execPath, ['--input-type=module', '-e', `import {fixtureKey} from ${JSON.stringify(pathToFileURL(LIB).href)}; console.log(fixtureKey('kin:baisai').publicKeyHex)`], { encoding: 'utf8' });
row('F2', again.status === 0 && again.stdout.trim() === a.publicKeyHex && F.fixtureKey('kin:baisai').fingerprint === a.fingerprint, 'one label, one key, in another process too');

// F3
row('F3', F.fixtureKey('kin:tasai').publicKeyHex !== a.publicKeyHex && F.fixtureKey('gardener').publicKeyHex !== F.fixtureKey('garden-root').publicKeyHex, 'two labels, two keys');

// F4
const prod = F.productionFormOfFixture('kin:baisai');
row('F4', F.FIXTURE_INFO !== F.PRODUCTION_INFO && F.PRODUCTION_INFO === 'ed25519-agent-key' && prod.publicKeyHex !== a.publicKeyHex, "the fixture info is not production's, and gives another key");

// F5
const msg = Buffer.from('the fixture signs');
const sig = crypto.sign(null, msg, a.privateKey);
const pub = crypto.createPublicKey({ key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), Buffer.from(a.publicKeyHex, 'hex')]), format: 'der', type: 'spki' });
row(
  'F5',
  crypto.verify(null, msg, pub, sig) &&
    !crypto.verify(null, Buffer.from('another'), pub, sig) &&
    a.fingerprint === crypto.createHash('sha256').update(Buffer.from(a.publicKeyHex, 'hex')).digest('hex').slice(0, 32),
  'signs and verifies; fp32 is sha256(public key)[:32]',
);

// F6
row(
  'F6',
  throwsFixture(() => F.refuseFixture({ gardenId: F.FIXTURE_GARDEN_ID }), 'garden id') &&
    throwsFixture(() => F.refuseFixture({ gardenId: F.FIXTURE_GARDEN_ID, mode: 'production' }), 'garden id') &&
    throwsFixture(() => F.refuseFixture({ gardenId: F.FIXTURE_GARDEN_ID, mode: 'Test' }), 'garden id') &&
    throwsFixture(() => F.refuseFixture({ gardenId: 'o'.repeat(26) }), 'garden id') &&
    throwsFixture(() => F.refuseFixture({ gardenId: 'O'.repeat(13) + '0'.repeat(13) }), 'garden id'),
  'production refuses the reserved garden id by name (no mode, production, a typo, its Crockford spellings)',
);

// F7
row('F7', throwsFixture(() => F.refuseFixture({ info: F.FIXTURE_INFO }), 'derivation info'), 'production refuses the fixture info by name');

// F8
let through = true;
try {
  F.refuseFixture({ gardenId: F.FIXTURE_GARDEN_ID, info: F.FIXTURE_INFO, mode: 'test' });
  F.refuseFixture({ gardenId: '01MAP8D8V77W1EKTR16T2281HD', info: 'ed25519-agent-key' });
} catch {
  through = false;
}
row('F8', through, "test mode lets the fixture through; a real id and production's info pass in production");

// F9
const leaks = Object.values(a).some((v) => Buffer.isBuffer(v) || (typeof v === 'string' && v.length === 64 && v !== a.publicKeyHex));
row('F9', a.privateKey instanceof crypto.KeyObject && a.privateKey.type === 'private' && !leaks, 'the private key leaves only as a KeyObject');

// The guards broken in a copy, each watched to fail (skipped inside a mutant's own run).
if (!process.env.FIXTURE_KEYS_LIB) {
  const MUTANTS = [
    ['the info is production’s', "export const FIXTURE_INFO = 'bonsai-garden-fixture-key/v2';", "export const FIXTURE_INFO = 'ed25519-agent-key';", ['F4', 'F8']],
    ['the test mode is any truthy word', "  if (mode === 'test') return;", '  if (mode) return;', ['F6']],
    ['the id is compared as typed, not as Crockford reads it', '  if (gardenId !== undefined && crockford(gardenId) === FIXTURE_GARDEN_ID)', '  if (gardenId !== undefined && String(gardenId) === FIXTURE_GARDEN_ID)', ['F6']],
    ['the info is not refused', "  if (info !== undefined && String(info) === FIXTURE_INFO) throw new FixtureRefused('derivation info', info);", '', ['F7']],
    ['the seed is a typed hex', "export const FIXTURE_SEED = crypto.createHash('sha256').update(FIXTURE_SEED_PHRASE, 'utf8').digest();", `export const FIXTURE_SEED = Buffer.from('${'ab'.repeat(32)}', 'hex');`, ['F1']],
  ];
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fixture-keys-mutants-'));
  for (const [name, find, repl, rows] of MUTANTS) {
    const n = src.split(find).length - 1;
    if (n !== 1) {
      row('M', false, `${name}: its anchor is in the library ${n} times, not once`);
      continue;
    }
    const copy = path.join(tmp, `${rows.join('-')}-${MUTANTS.findIndex((m) => m[0] === name)}.mjs`);
    fs.writeFileSync(copy, src.replace(find, () => repl));
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], { encoding: 'utf8', env: { ...process.env, FIXTURE_KEYS_LIB: copy } });
    const red = rows.filter((x) => new RegExp(`^FAIL  ${x} `, 'm').test(r.stdout));
    row('M', r.status !== 0 && red.length === rows.length, `${name}: ${rows.join(', ')} red${red.length < rows.length ? ` (only ${red.join(', ') || 'none'})` : ''} (watched to fail)`);
  }
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
