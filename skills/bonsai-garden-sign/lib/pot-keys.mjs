// ---
// id: 01M4NQCZTVQASDM7GRSNABN27V
// title: pot-keys — a pot's own registry and keys, as a verifier's key source: explicit, never inferred, never read as ok
// type: script
// tended-by: mori-shin
// created: 2026-10-11
// updated: 2026-12-28
// ---
/**
 * pot-keys.mjs — `verify-sidecar <file> --keys pot --pot <dir> [--expect-fp <fp32>]`, the Node half (Mori-shin's ruling of 2026-10-11;
 * the Python half is tools/sign.py `_load_pot_key`, in the origin garden). A pot's registry vouching for the pot's own files is internal
 * consistency, not identity, so:
 *
 *   * the pot is NAMED (`--pot`), never inferred from where the file sits: a forged file planted beside its own registry and key
 *     verifies nothing unless a caller points at that pot on purpose;
 *   * the registry's fingerprint must be the key file's SHA-256[:32] (else `key-mismatch`);
 *   * the pot is trusted only if its garden.json says `"lab-preview": true` (a declared rehearsal) or the caller pins the signer
 *     (`--expect-fp`; a wrong pin is `pin-mismatch`); a pot that is neither is `pot-untrusted`;
 *   * the registry's `path` is followed as in our own garden (followedPath), else the folder is agents/<slug>/; and it is not believed past
 *     the pot: a key file that resolves outside it is no key.
 *
 * The verdict word for a good seal is `pot-ok`, never `ok` (the CLI prints it): our scripts match ^ok.
 *
 * `--pins <file>` (2026-10-27, Mori-shin's read of 2026-10-26, A3): the gardener's pin file in place of --expect-fp, for a body
 * sealed by more than one hand (a custodian's, a sibling's); one --expect-fp pins one of them. loadPins reads it, potTrustPinned
 * holds ONE signer to their own pin from it; verify-many.mjs, sign.mjs verify-sidecar and the packaged verify-manifest.mjs read
 * the file through these two and nowhere else (one definition).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { followedPath } from './garden-root.mjs';

/** The pot's trust: { dir, lab, pin } or a thrown { code: 'NOT_A_POT' | 'POT_UNTRUSTED' }. */
export function potTrust(potDir, pin = null) {
  let dir;
  try {
    dir = fs.realpathSync(potDir);
  } catch {
    dir = path.resolve(potDir);
  }
  if (!fs.existsSync(path.join(dir, 'agents', 'registry.json'))) {
    const e = new Error(`${dir} is not a pot: no agents/registry.json`);
    e.code = 'NOT_A_POT';
    throw e;
  }
  let lab = false;
  try {
    lab = JSON.parse(fs.readFileSync(path.join(dir, 'garden.json'), 'utf8'))['lab-preview'] === true;
  } catch {
    /* not declared */
  }
  if (!lab && !pin) {
    const e = new Error(
      "a pot's registry vouching for the pot's own files is internal consistency, not identity: this pot is neither a declared rehearsal nor " +
        'pinned. Two ways out: declare it ("lab-preview": true in the pot\'s garden.json), or pin the signer you expect (--expect-fp <fp32>).',
    );
    e.code = 'POT_UNTRUSTED';
    throw e;
  }
  return { dir, lab, pin: pin || null };
}

function fail(status, why) {
  const e = new Error(why);
  e.potStatus = status;
  return e;
}

/** The signer's public key from the pot. Throws NO_PUBLIC_KEY (→ unknown-signer) or an error carrying .potStatus (key-mismatch | pin-mismatch). */
export function loadPotKey(pot, slug) {
  const noKey = (why) => {
    const e = new Error(why);
    e.code = 'NO_PUBLIC_KEY';
    return e;
  };
  let reg;
  try {
    reg = JSON.parse(fs.readFileSync(path.join(pot.dir, 'agents', 'registry.json'), 'utf8'));
  } catch (err) {
    throw noKey(`the pot has no readable agents/registry.json (${err.message})`);
  }
  const entry = (reg && Array.isArray(reg.agents) ? reg.agents : []).find(
    (a) => a && typeof a === 'object' && a.slug === slug,
  );
  if (!entry) throw noKey(`${JSON.stringify(slug)} is not in the pot's registry`);
  const rel = followedPath(entry) ?? `agents/${slug}`;
  const keyFile = path.resolve(pot.dir, rel, 'identity', `${slug}-public-key.bin`);
  let real;
  try {
    real = fs.realpathSync(keyFile);
  } catch {
    throw noKey(`no identity key for ${JSON.stringify(slug)} inside the pot at ${keyFile}`);
  }
  const inside = path.relative(pot.dir, real);
  if (inside === '..' || inside.startsWith(`..${path.sep}`) || path.isAbsolute(inside) || !fs.statSync(real).isFile()) {
    throw noKey(`no identity key for ${JSON.stringify(slug)} inside the pot at ${keyFile}`);
  }
  const raw = fs.readFileSync(real);
  if (raw.length !== 32) throw fail('key-mismatch', `the key at ${real} is ${raw.length} bytes; expected 32`);
  const fingerprint = createHash('sha256').update(raw).digest('hex').slice(0, 32);
  if (entry.fingerprint !== fingerprint) {
    throw fail(
      'key-mismatch',
      `the pot's registry says ${JSON.stringify(entry.fingerprint)} for ${JSON.stringify(slug)}; the key file hashes to ${fingerprint}`,
    );
  }
  if (pot.pin && fingerprint !== pot.pin)
    throw fail('pin-mismatch', `the signer's key hashes to ${fingerprint}; the caller pinned ${pot.pin}`);
  return { publicKeyHex: raw.toString('hex'), fingerprint, keyPath: real };
}

/**
 * The gardener's pin file, as the runtime writes it by his hand and keeps it in his home, never in the pot:
 * `~/.bonsai-garden/pins/<garden-id>.json = {"garden": <id>, "pins": {"<slug>": "<fp32>"}}`. One reader for every verifier that
 * takes `--pins`: a Map slug → fp32, or a thrown { code: 'NOT_A_PIN_FILE' } naming why. A file that is not this shape pins nothing.
 */
export function loadPins(file) {
  const bad = (why) => {
    const e = new Error(`${file}: not a pin file (${why})`);
    e.code = 'NOT_A_PIN_FILE';
    return e;
  };
  let doc;
  try {
    doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    throw bad(err.message);
  }
  const p = doc && typeof doc.pins === 'object' && doc.pins !== null && !Array.isArray(doc.pins) ? doc.pins : null;
  if (!p || !Object.values(p).every((v) => typeof v === 'string' && /^[0-9a-f]{32}$/.test(v)))
    throw bad('no {"pins": {slug: fp32}}');
  return new Map(Object.entries(p));
}

/**
 * A pot's trust for ONE signer under a pin file: the signer's own pin from the file, and nothing else. The slug is the seal's own
 * claim; it chooses which pin is expected, and loadPotKey then holds that signer's key to it. A lab-preview declaration stands in
 * for a pin only when no pin file was given: a caller who gave one did, so a signer the file does not name is refused in a lab pot
 * as in any other (the 0.8.2 acceptance run, 2026-10-17). potTrust's { dir, lab, pin }, or a thrown POT_UNTRUSTED / NOT_A_POT
 * (its own word kept), the refusal naming the signer and the file.
 */
export function potTrustPinned(potDir, pins, signer, pinsFile = '') {
  const key = typeof signer === 'string' ? signer : '';
  const who = `no pin for ${key ? JSON.stringify(key) : 'an unnamed signer'} in ${pinsFile || 'the pin file'}`;
  const pin = pins.get(key) ?? null;
  let pot;
  try {
    pot = potTrust(potDir, pin);
  } catch (err) {
    if (err.code === 'POT_UNTRUSTED') err.message = `${who}; ${err.message}`;
    throw err;
  }
  if (!pin) {
    const e = new Error(`${who}; lab-preview is no pin once a pin file is given`);
    e.code = 'POT_UNTRUSTED';
    throw e;
  }
  return pot;
}
