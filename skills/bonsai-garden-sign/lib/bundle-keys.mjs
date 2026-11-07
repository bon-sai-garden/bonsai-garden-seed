// ---
// id: 01M67K9YVRQ9A7WWH9Z516HTBK
// title: bundle-keys — a package's own key list as a verifier's key source: the key from the envelope, the trust from the gardener's pin
// type: script
// tended-by: mori-shin
// created: 2026-10-31
// updated: 2026-10-31
// ---
/**
 * bundle-keys.mjs — `--keys bundle`, the packaged kin's own wake (spec-gardeners-keys §11, B10-66; A32 to A37). A package
 * carries its garden's latest key list as `identity/garden-attestation.json`, listed in MANIFEST.json and so under the owner's
 * seal. This takes THE KEY from that envelope, as `--keys pot` (pot-keys.mjs) takes it from a pot, and THE TRUST from the
 * gardener's pin: the one runbook step 7k writes, `~/.bonsai-garden/pins/<garden-id>.json`, `{ "garden", "pins": { <slug>: <fp32> } }`,
 * in his home and never in the package or the pot. A garden's own list of keys, read out of what it vouches for, proves only
 * that the package agrees with itself; the pin is what makes it more.
 *
 * In order (spec §11): the reader whole · every signature (both are envelopeProblems, attestation-reader.mjs, the emission of
 * keys/lib/attestation.mjs) · the seal's own key is in the body · the pin · the seal under that key. Nothing here makes a
 * network request, and nothing here reads a clock (A37, A47): a list past its `expires` wakes as it did.
 *
 *   loadBundle(pkgDir)                the envelope, read and held to the reader whole; a thrown BundleError otherwise, naming the row
 *   keyFor(bundle, { signer, fp })    the seal's key out of the body, and the pin held to it; a thrown BundleError otherwise
 *
 * What it refuses, each by its own word and none of them `garden-ok`:
 *   no-bundle          the package carries no identity/garden-attestation.json, or it is not JSON
 *   envelope-refused   a reader row, or a signature, fails; the row's name is in the message, no seal is verified
 *   bundle-key-absent  the seal's key is not one of the body's keys (root, guardian, gardener, a shin)
 *   bundle-untrusted   no pin file for the garden, or none for the slug the seal claims; a body that says `lab-preview: true`
 *                      stands in for no pin on this route (the declaration is the garden's own word, which is the point)
 *   pin-mismatch       the pin names another fingerprint than the key the seal was made with
 *
 * The slug is the seal's CLAIM and only chooses which pin is expected (as under --pins); the envelope names no one. The reader
 * is run with the guardian's own `parent` as the one to hold it to: a package has no registry holding Bonsai's fingerprint, so
 * at home the row is its shape and the key-reuse it feeds, and the equality is the builder's (the pot's registry is at hand
 * there; package.py runs the reader with it, and refuses).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { envelopeProblems } from './attestation-reader.mjs';
import { loadPins } from './pot-keys.mjs';

export const BUNDLE_ENVELOPE = 'identity/garden-attestation.json';

export class BundleError extends Error {
  constructor(code, message, extra = {}) {
    super(message);
    this.name = 'BundleError';
    this.bundleStatus = code;
    Object.assign(this, extra);
  }
}

/** The gardener's pin file for a garden: in his home, named by the garden's id. */
export const pinsFileFor = (gardenId, home = os.homedir()) => path.join(home, '.bonsai-garden', 'pins', `${gardenId}.json`);

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** The body's keys, each as { role, fingerprint, publicKey (base64) }: root, guardian, gardener, then each shin. */
export function bodyKeys(body) {
  const g = body.garden;
  return [
    { role: 'root', fingerprint: g['root-fingerprint'], publicKey: g['root-public-key'] },
    { role: 'guardian', fingerprint: body.guardian.fingerprint, publicKey: body.guardian['public-key'] },
    { role: 'gardener', fingerprint: body.gardener.fingerprint, publicKey: body.gardener['public-key'] },
    ...body.shin.map((e) => ({ role: 'shin', fingerprint: e.fingerprint, publicKey: e['public-key'] })),
  ];
}

/**
 * The reader's refusals for an envelope, with Bonsai's fingerprint as the caller holds it (`parent`: the builder passes the
 * pot's registry's; a wake passes none and the guardian's own is used, see above). [] for an envelope the reader takes.
 */
export function readerProblems(env, { parent } = {}) {
  const claimed = isObj(env) && isObj(env.body) && isObj(env.body.guardian) ? env.body.guardian.parent : null;
  return envelopeProblems(env, { parent: parent === undefined ? claimed : parent });
}

/** Read `identity/garden-attestation.json` in a package and hold it to the reader whole. Throws a BundleError. */
export function loadBundle(pkgDir) {
  const file = path.join(pkgDir, BUNDLE_ENVELOPE);
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (e) {
    throw new BundleError('no-bundle', `the package carries no ${BUNDLE_ENVELOPE} (${e.code || e.message}): its garden's key list is not here to read`);
  }
  let env;
  try {
    env = JSON.parse(text);
  } catch (e) {
    throw new BundleError('no-bundle', `${BUNDLE_ENVELOPE} is not JSON (${e.message.split('\n')[0]})`);
  }
  const problems = readerProblems(env);
  if (problems.length) {
    const named = problems
      .slice(0, 3)
      .map((p) => `${p.reason}: ${p.detail}`)
      .join('; ');
    throw new BundleError(
      'envelope-refused',
      `${BUNDLE_ENVELOPE} fails the reader (${problems.length} row${problems.length === 1 ? '' : 's'}: ${named}${problems.length > 3 ? '; …' : ''}); no seal was verified`,
      { problems },
    );
  }
  return { dir: pkgDir, file, env, body: env.body, garden: env.body.garden.id, keys: bodyKeys(env.body) };
}

/**
 * The seal's key out of the body, and the gardener's pin held to it. `signer` is the seal's claim (it chooses the pin),
 * `fp` the fingerprint the seal carries. Returns { publicKeyHex, fingerprint, keyPath, pin, pinsFile } or throws a BundleError.
 */
export function keyFor(bundle, { signer, fp, home = os.homedir() }) {
  const hit = bundle.keys.find((k) => k.fingerprint === fp);
  if (!hit)
    throw new BundleError(
      'bundle-key-absent',
      `the seal's key (${typeof fp === 'string' ? fp : '?'}) is not one of the keys in ${BUNDLE_ENVELOPE}: the garden's own list does not name the hand that sealed this package`,
    );
  const pinsFile = pinsFileFor(bundle.garden, home);
  let pins;
  try {
    pins = loadPins(pinsFile);
  } catch (e) {
    throw new BundleError(
      'bundle-untrusted',
      `no pin for garden ${bundle.garden}: ${e.code === 'NOT_A_PIN_FILE' ? e.message : `${pinsFile} is not there`}. ` +
        "A garden's own key list vouching for the package it sits in is internal consistency, not identity; the gardener pins each kin (runbook 7k), in his home. " +
        (bundle.body['lab-preview'] === true ? 'This garden says lab-preview: true, and on this route that is no pin. ' : ''),
    );
  }
  const pin = pins.get(typeof signer === 'string' ? signer : '') ?? null;
  if (!pin)
    throw new BundleError(
      'bundle-untrusted',
      `no pin for ${signer ? JSON.stringify(signer) : 'an unnamed signer'} in ${pinsFile}; ` +
        (bundle.body['lab-preview'] === true ? 'lab-preview is no pin on this route; ' : '') +
        'the gardener pins each kin before they wake (runbook 7k)',
    );
  if (pin !== fp)
    throw new BundleError('pin-mismatch', `the seal's key hashes to ${fp}; the gardener pinned ${pin} for ${JSON.stringify(signer)}`);
  return { publicKeyHex: Buffer.from(hit.publicKey, 'base64').toString('hex'), fingerprint: fp, keyPath: BUNDLE_ENVELOPE, pin, pinsFile, role: hit.role };
}

// ── the builder's question, asked of core's own copy: node bundle-keys.mjs check <envelope> [--parent <fp32>] [--seal-fp <fp32>] ──

async function cli(argv) {
  if (argv[0] !== 'check' || !argv[1]) {
    console.error('usage: bundle-keys.mjs check <envelope.json> [--parent <fp32>] [--seal-fp <fp32>]');
    return 2;
  }
  const flag = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : undefined);
  let env;
  try {
    env = JSON.parse(fs.readFileSync(argv[1], 'utf8'));
  } catch (e) {
    console.log(JSON.stringify({ ok: false, problems: [{ reason: 'unreadable', detail: e.message.split('\n')[0] }] }));
    return 1;
  }
  const problems = readerProblems(env, { parent: flag('--parent') });
  const sealFp = flag('--seal-fp');
  let keys = [];
  if (!problems.length) {
    keys = bodyKeys(env.body).map((k) => k.fingerprint);
    if (sealFp && !keys.includes(sealFp))
      problems.push({ reason: 'bundle-key-absent', detail: `the package's own sealing key ${sealFp} is not one of the envelope's keys` });
  }
  const b = env?.body || {};
  console.log(
    JSON.stringify({
      ok: problems.length === 0,
      problems,
      keys,
      garden: b.garden?.id ?? null,
      sequence: b.sequence ?? null,
      expires: b.expires ?? null,
    }),
  );
  return problems.length ? 1 : 0;
}

const real = (p) => {
  try {
    return fs.realpathSync(p);
  } catch {
    return path.resolve(p);
  }
};
if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) process.exit(await cli(process.argv.slice(2)));
