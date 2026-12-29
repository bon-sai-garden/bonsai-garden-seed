// ---
// id: 01MAP8D8QWB2QDM0GH8YWH5MM6
// title: Fixture keys for key architecture v2 — one public test seed, its own info string, a reserved garden id, refused by name in production
// type: script
// tended-by: baisai
// created: 2026-12-25
// updated: 2026-12-25
// ---
//
// fixture-keys.mjs — the only keys the key-v2 work may use before the cutover sitting (core
// rituals/specs/spec-key-architecture-v2.md §5.2): "Fixture keys come from one fixed public test seed, a separate derivation
// info string and a reserved garden id; a real verifier in production mode refuses that id and string by name, a test pins the
// refusal, and it is watched to fail."
//
// - The seed is PUBLIC on purpose: the SHA-256 of one sentence, printed below. Anyone may derive every fixture key. That is
//   the property: a fixture key can never be mistaken for a secret one, because it is not secret to anybody. No 64-hex string
//   appears in this file (the build-tree gate, tools/check-no-key-material.py, would refuse it outside a listed file).
// - The derivation is the production form (lib/derive-key.mjs deriveKey: HMAC-SHA256 extract keyed by the seed, expand with
//   an info string), with a DIFFERENT info string, so the same seed and label under the production info give another key.
// - The reserved garden id is the zero ULID: time 0, randomness 0, a value no generator ever gives.
//
// A verifier in production mode calls refuseFixture() on every garden id and every derivation info it is handed (a ledger's
// garden, a key's stated derivation). It throws FIXTURE_REFUSED and names which marker it saw. Test tooling passes
// {mode: 'test'} and is let through. The default is production: a caller that names no mode is refused.
//
//   node skills/bonsai-garden-keys/lib/fixture-keys.mjs <label>...   each label's fixture fingerprint (fp32), public key (hex)
//
// THROWAWAY keys: test material only. Nothing real is ever signed with them.

import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';

/** The sentence whose SHA-256 is the fixture seed. Changing a byte changes every fixture key and every vector. */
export const FIXTURE_SEED_PHRASE =
  'bonsai-garden key architecture v2: the public test seed. Anyone may know it; nothing real is ever signed with it.';

/** 32 bytes, public: SHA-256 of FIXTURE_SEED_PHRASE. */
export const FIXTURE_SEED = crypto.createHash('sha256').update(FIXTURE_SEED_PHRASE, 'utf8').digest();

/** The fixture derivation's info string. Production's is 'ed25519-agent-key' (lib/derive-key.mjs). */
export const FIXTURE_INFO = 'bonsai-garden-fixture-key/v2';

/** The production derivation's info string, named here only so a test can show the two give different keys. */
export const PRODUCTION_INFO = 'ed25519-agent-key';

/** The reserved garden id: the zero ULID (26 characters of Crockford base32 '0'). */
export const FIXTURE_GARDEN_ID = '0'.repeat(26);

const PKCS8_PREFIX = Buffer.from('302e020100300506032b657004220420', 'hex');

/** HKDF-SHA256 in the two-step form deriveKey() uses: extract keyed by `ikm`, expand `info || 0x01`. One block, 32 bytes. */
function twoStep(ikm, label, info) {
  const prk = crypto.createHmac('sha256', ikm).update(Buffer.from(label, 'utf8')).digest();
  return crypto
    .createHmac('sha256', prk)
    .update(Buffer.concat([Buffer.from(info, 'utf8'), Buffer.from([0x01])]))
    .digest();
}

function keyFromSeed(seed) {
  const priv = crypto.createPrivateKey({ key: Buffer.concat([PKCS8_PREFIX, seed]), format: 'der', type: 'pkcs8' });
  const pub = crypto.createPublicKey(priv).export({ format: 'der', type: 'spki' }).subarray(-32);
  return {
    privateKey: priv,
    publicKeyHex: pub.toString('hex'),
    fingerprint: crypto.createHash('sha256').update(pub).digest('hex').slice(0, 32),
  };
}

/**
 * A fixture key for one label (a principal: 'garden-root', 'gardener', 'kin:<slug>', 'kin:<slug>#<n>' for a successor).
 * Deterministic: the same label gives the same key on every machine. Returns the private key as a KeyObject (never as hex or
 * bytes: nothing written from it can carry a seed), the public key as hex and the fp32.
 */
export function fixtureKey(label) {
  if (typeof label !== 'string' || !label) throw new TypeError('fixtureKey: a label is a non-empty string');
  return { label, ...keyFromSeed(twoStep(FIXTURE_SEED, label, FIXTURE_INFO)) };
}

/** The same seed and label under the PRODUCTION info string: for the one test that shows the two derivations differ. */
export function productionFormOfFixture(label) {
  return { label, ...keyFromSeed(twoStep(FIXTURE_SEED, label, PRODUCTION_INFO)) };
}

export class FixtureRefused extends Error {
  constructor(marker, value) {
    super(
      `FIXTURE_REFUSED: ${marker} ${JSON.stringify(value)} is the key-v2 fixture's (spec-key-architecture-v2 §5.2); ` +
        'a verifier in production mode refuses it by name',
    );
    this.code = 'FIXTURE_REFUSED';
    this.marker = marker;
  }
}

/** A ULID as Crockford base32 reads it: case-blind, O read as 0, I and L read as 1. 'OOOO…' is the zero ULID. */
const crockford = (id) => String(id).toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1');

/**
 * Refuse the fixture's markers unless the caller says it is a test. `mode` must be exactly 'test' to be let through; anything
 * else (none, 'production', a typo) is production. Checks the garden id, as Crockford base32 reads it (so 'oooo…' is refused
 * too), and the derivation info.
 */
export function refuseFixture({ gardenId, info, mode } = {}) {
  if (mode === 'test') return;
  if (gardenId !== undefined && crockford(gardenId) === FIXTURE_GARDEN_ID)
    throw new FixtureRefused('garden id', gardenId);
  if (info !== undefined && String(info) === FIXTURE_INFO) throw new FixtureRefused('derivation info', info);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const labels = process.argv.slice(2);
  if (!labels.length) {
    console.log(`fixture seed: sha256(${JSON.stringify(FIXTURE_SEED_PHRASE)})`);
    console.log(`fixture info: ${FIXTURE_INFO} · reserved garden id: ${FIXTURE_GARDEN_ID}`);
  }
  for (const l of labels) {
    const k = fixtureKey(l);
    console.log(`${l}\t${k.fingerprint}\t${k.publicKeyHex}`);
  }
}
