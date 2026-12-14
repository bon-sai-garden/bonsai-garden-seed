// ---
// id: 01M6TMC15WA5QRK7GCXTM5QYKQ
// title: A throwaway lab garden for another repo's suites and for a rehearsal: planted by the real arc, its salt in a keychain, one JSON line out
// type: script
// tended-by: baisai
// created: 2026-11-07
// updated: 2026-11-07
// ---
//
// test-lab-garden.mjs — TEST SUPPORT, never imported by anything a gardener runs, and not a verb. It plants one garden in a scratch
// world (test-support.mjs: a fake bon-sai.garden, BONSAI_GARDEN pointing at nothing, THROWAWAY salts) by the real keys arc, with
// the garden's salt in a keychain, so a suite or a rehearsal in another repo (runtime's garden-MCP tests, the lab rehearsal of a
// planted garden's service) has a pot whose custody is os-protected and which is not a rehearsal. It prints ONE line of JSON
// naming what it made, and nothing secret: no salt, no passphrase.
//
//   node test-lab-garden.mjs --out <dir> [--src <core>] [--kin kiko] [--gardener ana] [--name marta]
//                            [--keychain-file <a scratch keychain file>]
//
// Default custody is the stub `security` of test-support.mjs (no real keychain, no prompt possible): `env.PATH` in the answer puts
// it first. With --keychain-file the salt goes into THAT keychain file through the real `security` (the rehearsal's: a scratch
// keychain the caller made, unlocked, never on the search list; test-keys.mjs's opt-in case shows how). Never the login keychain:
// a path that is the login keychain, or under ~/Library/Keychains, is refused.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeWorld, fakeKeychain } from './test-support.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (k, d = null) => {
  const i = argv.indexOf(`--${k}`);
  return i < 0 ? d : argv[i + 1];
};
const out = opt('out');
if (!out) {
  console.error('usage: test-lab-garden.mjs --out <dir> [--src <core>] [--kin <slug>] [--gardener <slug>] [--name <romaji>] [--keychain-file <file>]');
  process.exit(64);
}
const real = opt('keychain-file');
if (real) {
  const r = path.resolve(real);
  if (path.basename(r).startsWith('login.keychain') || r.startsWith(path.join(os.homedir(), 'Library', 'Keychains'))) {
    console.error('refused: a lab garden never uses the login keychain; name a scratch keychain file');
    process.exit(2);
  }
}
fs.mkdirSync(out, { recursive: true });
const W = await makeWorld({
  srcCore: path.resolve(opt('src', path.resolve(HERE, '..', '..'))),
  policy: 'refuse',
  tmp: path.resolve(out),
  label: 'lab-garden',
});
const kc = real ? null : fakeKeychain(W.dir);
const keychain = real ? path.resolve(real) : kc.keychain;
const env = kc ? kc.env(W.env.PATH) : {};
const kin = opt('kin', 'kiko');
const gardener = opt('gardener', 'ana');
const name = opt('name', 'marta');
const pot = W.newPot('pot');
await W.seedPot(pot, { name, gardener, shin: kin, attest: false, keychain, env });
const g = JSON.parse(fs.readFileSync(path.join(pot, 'garden.json'), 'utf8'));
const reg = JSON.parse(fs.readFileSync(path.join(pot, 'agents', 'registry.json'), 'utf8'));
console.log(
  JSON.stringify({
    pot,
    world: W.dir,
    garden: g.garden,
    name,
    gardener,
    kin,
    keychain,
    custodyTier: g['custody-tier'],
    labPreview: g['lab-preview'],
    pathPrefix: kc ? kc.dir : null,
    fingerprints: Object.fromEntries(reg.agents.map((a) => [a.slug, a.fingerprint])),
    types: Object.fromEntries(reg.agents.map((a) => [a.slug, a.type])),
  }),
);
