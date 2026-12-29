#!/usr/bin/env node
/**
 * ---
 * id: 01M39MJ8MSSEWZHGPR0ZYQDJ1M
 * title: verify-manifest — a package checks itself before anything in it is used
 * type: script
 * tended-by: baisai
 * created: 2026-09-24
 * updated: 2026-11-08
 * ---
 *
 * The wake-time half of the one builder (package.py, beside this file). Every
 * package the builder makes carries this script at scripts/integrity/, next to a
 * copy of core's verifier (scripts/integrity/bonsai-garden-sign/), and the first
 * body line of every packaged SKILL.md says to run it before anything else.
 *
 * The gardener, 2026-09-24: "if that file is tampered with, we're not executing
 * it. End stop."
 *
 * WHAT IT CHECKS, IN ORDER
 *   1. MANIFEST.json is present and is the builder's shape.
 *   2. Its seal (.MANIFEST.json.bonsaisig, found by the one Node finder; at the old name it reads
 *      retired-sidecar-name, the dot-prefixed sidecar change phase 3) verifies — seal v2, whose target is
 *      MANIFEST.json at the package root and whose role is owner — and the signer
 *      is the owner the manifest names. By default the PUBLISHED keys decide
 *      (bonsai-garden-sign/references/trust-anchor.md): the site answers, signed,
 *      or the check fails. No key is ever taken from inside the package. The ok
 *      line prints the signer's FULL fingerprint and the kanji the site answered
 *      with, so the greeting compares all 32 hex with the registry, not the first
 *      eight (the gardener, 2026-10-24: "we need a strict check that is binding to
 *      all kin in a common place that all kin uses at startup").
 *   3. The package's SKILL.md `name:` is the manifest's slug (a manifest lifted
 *      from another package does not vouch for this one).
 *   4. Every file under the package is listed with its exact sha256, and every
 *      listed file is present. An extra file is a finding, not a pass. SKILL.md
 *      too, byte for byte, its frontmatter and description included. The fallback
 *      that read only the body below the frontmatter (2026-10-02, for an
 *      installer's rewrite) is gone: the builder writes the version as the app
 *      writes it back (2026-10-18), and the gardener, 2026-10-26: "remove the
 *      fallback. We no longer require it." A `skill_body` in an older manifest
 *      is read past, never used.
 *      One exception, named: `memory` at the package root as a symlink that
 *      resolves to a directory is a LIVE STORE (W's SKILL.md §Memory: a live store
 *      was linked over the shipped seed, and that is normal operation). It is not
 *      walked and its seed entries are not reported missing; the ok line says
 *      `memory: live store`, a second line names the target and how many seed files
 *      went unchecked. A `memory` link that dangles or lands on a file is BROKEN and
 *      fails; a symlink anywhere else still fails; a real memory/ directory is exact.
 *      (W, 2026-10-16: a gate that fails on the correct state teaches everyone to
 *      wave it through.)
 *
 *   One more answer, named: UNSEALED. A manifest that says `unsealed` (package.py's
 *      core-alone build with no owner's key named) skips step 2 and must carry no seal;
 *      steps 3 and 4 run in full, and the answer is `UNSEALED … files match`, exit 1.
 *      It is never ok: the integrity line stops on it, and only the sealed release
 *      replaces it (the gardener, 2026-10-17: the core-alone build, restored).
 *
 *   And one more, named: GUARDIAN-OK (the gardener, 2026-10-25: one plain line until the owner
 *      re-seal; Mori-shin's read of 2026-10-26, B). A newborn's first package is sealed by the
 *      garden's guardian as custodian, never in the kin's name (AGENTS.md, Every kin, the second
 *      named exception), and its manifest names the `custodian`. Where the guardianship was CHECKED
 *      (the roster at hand, --keys garden: the owner forming, the custodian the row typed guardian)
 *      the answer is `guardian-ok … sealed by <guardian> as custodian for <kin> …`, exit 0: the kin
 *      wakes, and the word carries the debt, so nothing that wants `ok` takes it (every matcher reads
 *      the word by name, never a prefix). Under the published keys the site does not yet say who is a
 *      guardian, so a custodian manifest is REFUSED there before any key is asked, naming the way:
 *      the roster at hand, or the site's answer naming the signer's kind, once it does.
 *
 *   And one more, named: POT-OK (Mori-shin's ruling of 2026-10-11; her read of 2026-10-26, A). A package that wakes
 *      from a pot on this host is checked against that pot's own registry and keys, `--keys pot --pot <dir>`: the pot
 *      is NAMED, never inferred from where the package sits, and it is trusted only as a declared rehearsal (its
 *      garden.json says `"lab-preview": true`) or under the GARDENER'S PIN, from his home and never from the pot or
 *      the package: `--expect-fp <fp32>` for one signer, or `--pins <file>` (`{"pins": {slug: fp32}}`, the runtime's
 *      ~/.bonsai-garden/pins/<garden-id>.json, written by his hand) for a body sealed by more than one hand, each seal
 *      pinned by its own signer. The pot is read through the one lib this package already ships
 *      (bonsai-garden-sign/lib/pot-keys.mjs), never reimplemented here. A pot that is neither declared nor pinned is
 *      [pot-untrusted], naming both ways out; a wrong pin is pin-mismatch; a registry fingerprint that is not the key
 *      file's is key-mismatch; a pot that contains this package, or sits inside it, is refused before any key is
 *      asked. The answer is `pot-ok   … · keys pot <dir> (pinned)` (or `(lab-preview)`), exit 0, NEVER `ok`: every
 *      matcher that wants `ok` refuses it by name. No kanji: the site did not answer, and the registry's is a claim
 *      this check did not make. A custodian manifest under a pot is held to the pot's registry exactly as
 *      --keys garden holds it to the roster, and its word is then `guardian-ok … keys pot <dir> (pinned)`.
 *
 *   And one more, named: GARDEN-OK (spec-gardeners-keys §11, B10-66; Mori-shin's build order of 2026-10-29, P5). A package of a
 *      planted garden carries its garden's latest key list, `identity/garden-attestation.json`, in MANIFEST.json and so under the
 *      owner's seal; `--keys bundle` takes THE KEY from that envelope and THE TRUST from the gardener's pin, the one runbook step 7k
 *      writes (`~/.bonsai-garden/pins/<garden-id>.json`, in his home and never in the package or the pot). In order: the reader whole
 *      and every signature (bonsai-garden-sign/lib/bundle-keys.mjs, through the emission of core's one reader), the seal's key in the
 *      body, the pin, the seal under that key. No pin for the slug the seal claims is [bundle-untrusted] (and a body that says
 *      `lab-preview: true` stands in for no pin here); a pin for another key is [pin-mismatch]; a custodian manifest is REFUSED here
 *      naming the pot route (a newborn wakes at home, from a pot). Nothing makes a network request and nothing reads a clock: a list
 *      past its `expires` wakes as it did. The answer is `garden-ok … keys bundle <garden id> (pinned)`, exit 0, NEVER `ok`, never
 *      `pot-ok`: every matcher that wants either refuses it by name. No kanji: nobody outside has checked this list.
 *
 * Anything but `ok` (or `guardian-ok`, for a newborn's package held by its guardian; or `pot-ok`, for a package
 * checked against a named pot; or `garden-ok`, for a package checked against its own garden's list under the gardener's pin)
 * exits 1, and the SKILL.md line says: stop, tell the gardener.
 *
 *   node scripts/integrity/verify-manifest.mjs [--dir <package>] [--keys published|garden]
 *   node scripts/integrity/verify-manifest.mjs [--dir <package>] --keys pot --pot <dir> [--expect-fp <fp32> | --pins <file>]
 *   node scripts/integrity/verify-manifest.mjs [--dir <package>] --keys bundle
 *
 * $BONSAI_KEY_HOME (2.24.8, --keys garden only): the garden root whose identity bundle holds the signer's key, when that is
 * not the roster's repository (a newborn in one repository, the newborn's guardian in another). Named by the host tool; never searched for.
 * --keys garden is for host tooling only, and it needs $BONSAI_GARDEN pointing at a
 * garden OUTSIDE the package: the package's own marker (agents/registry.json, an
 * empty roster) must never become the key source. --keys pot names its pot by flag and reads $BONSAI_GARDEN not
 * at all: a pot named by the environment, with its own registry as the pin, is the same refusal one folder up.
 */

import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// Source checkout and emitted package are explicit layouts of the same verifier.
// Host tooling uses the source copy, so no code from the package is executed.
const SOURCE = path.basename(HERE) === 'scripts' && path.basename(path.dirname(HERE)) === 'bonsai-garden-core-plugin';
const SIGN_HOME = SOURCE ? path.resolve(HERE, '../../bonsai-garden-sign') : path.join(HERE, 'bonsai-garden-sign');
// the manifest's own seal, under either name: the Node finder in bonsai-garden-sign/lib/sidecar-format.mjs
// is the one rule, asked in main() for both of its names; this set only keeps the seal out of
// "every byte", and builds no sidecar name of its own
const OWN = new Set(['MANIFEST.json']);

function fail(msg) {
  console.log(`FAIL     integrity: ${msg}`);
  console.log('  stop: use nothing in this package, and tell the gardener exactly this line.');
  process.exit(1);
}

function args(argv) {
  const out = { keys: 'published' };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--dir') out.dir = argv[++i];
    else if (argv[i] === '--keys') out.keys = argv[++i];
    else if (argv[i] === '--pot') out.pot = argv[++i];
    else if (argv[i] === '--expect-fp') out.expectFp = argv[++i];
    else if (argv[i] === '--pins') out.pins = argv[++i];
    else fail(`unknown argument ${argv[i]}`);
  }
  return out;
}

/** The package root: the nearest directory above this script holding MANIFEST.json. */
function findPackage(start) {
  let d = path.resolve(start);
  for (;;) {
    if (fs.existsSync(path.join(d, 'MANIFEST.json'))) return d;
    const up = path.dirname(d);
    if (up === d) return null;
    d = up;
  }
}

function walk(dir, base = dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isSymbolicLink()) out.push({ rel: path.relative(base, p), link: true });
    else if (e.isDirectory()) walk(p, base, out);
    else if (e.isFile()) out.push({ rel: path.relative(base, p) });
  }
  return out;
}

async function main() {
  const a = args(process.argv.slice(2));
  if (a.keys !== 'published' && a.keys !== 'garden' && a.keys !== 'pot' && a.keys !== 'bundle')
    fail(`--keys takes published, garden, pot or bundle, not ${a.keys}`);
  // the bundle route's pin is the gardener's, read from his home: nothing on the command line names it, and the pot's flags are not its
  if (a.keys === 'bundle' && (a.pot !== undefined || a.expectFp !== undefined || a.pins !== undefined))
    fail(
      '--keys bundle takes no --pot, --expect-fp or --pins: the key is the package\'s own list, and the pin is the gardener\'s, ' +
        'read from ~/.bonsai-garden/pins/<garden-id>.json (runbook 7k)',
    );
  // the pot route's refusals, in sign.mjs's words (one rule across the verifiers), before any file is read
  if (a.keys === 'pot' && !a.pot) fail('--keys pot needs --pot <dir>: the pot is named, never inferred from where the package sits');
  if (a.pot !== undefined && a.keys !== 'pot')
    fail('--pot <dir> needs --keys pot: verifying against a pot is a switch you throw on purpose');
  if (a.expectFp !== undefined && a.keys !== 'pot')
    fail('--expect-fp pins a signer inside a pot: it needs --keys pot --pot <dir>');
  if (a.expectFp !== undefined && !/^[0-9a-f]{32}$/.test(a.expectFp)) fail("--expect-fp is the signer's 32-hex fingerprint");
  if (a.pins !== undefined && (a.keys !== 'pot' || a.expectFp !== undefined))
    fail('--pins needs --keys pot --pot <dir>, and takes the place of --expect-fp (not both)');
  const pkg = a.dir ? path.resolve(a.dir) : findPackage(HERE);
  if (!pkg || !fs.existsSync(path.join(pkg, 'MANIFEST.json'))) fail('no MANIFEST.json — this is not a sealed package');

  const libVerify = path.join(SIGN_HOME, 'lib', 'verify.mjs');
  if (!fs.existsSync(libVerify)) fail(`no verifier at ${path.relative(pkg, libVerify) || libVerify}`);
  const verify = await import(pathToFileURL(libVerify).href);
  (await import(pathToFileURL(path.join(SIGN_HOME, 'lib', 'ledger-sources.mjs')).href)).showNotesAtExit();
  const finder = await import(pathToFileURL(path.join(SIGN_HOME, 'lib', 'sidecar-format.mjs')).href);
  const manifestFile = path.join(pkg, 'MANIFEST.json');
  for (const p of [finder.sidecarPathFor(manifestFile), finder.legacySidecarPathFor(manifestFile)])
    OWN.add(path.basename(p));

  let m;
  try {
    m = JSON.parse(fs.readFileSync(path.join(pkg, 'MANIFEST.json'), 'utf8'));
  } catch (e) {
    fail(`MANIFEST.json does not parse (${e.message})`);
  }
  // a manifest names what was built, never where from: `source` left the builder's manifests on 2026-10-21 (a shipped
  // file says nothing of where it was made); an older package carries it, and its own copy of this script asks for it
  for (const k of ['slug', 'owner', 'version', 'build', 'algorithm', 'files']) {
    if (!(k in m)) fail(`MANIFEST.json has no ${k}`);
  }
  if (m.algorithm !== 'sha256') fail(`MANIFEST.json algorithm is ${m.algorithm}, not sha256`);

  // 2a. an unsealed local build (package.py core alone, no key named) says so in its manifest. Its seal step does
  //     not run; every byte is still checked below, and the answer is UNSEALED, exit 1, never ok: the integrity
  //     line stops on it. A manifest that says unsealed while a seal sits beside it is a contradiction, and fails.
  if ('unsealed' in m && (typeof m.unsealed !== 'string' || !m.unsealed.trim()))
    fail('MANIFEST.json names `unsealed` without a reason');
  const unsealed = typeof m.unsealed === 'string' ? m.unsealed.trim() : null;
  if (unsealed) {
    const seals = [finder.sidecarPathFor(manifestFile), finder.legacySidecarPathFor(manifestFile)].filter((p) =>
      fs.existsSync(p),
    );
    if (seals.length)
      fail(
        `MANIFEST.json says it is unsealed, and a seal sits beside it (${seals.map((p) => path.basename(p)).join(', ')}): one of the two is false`,
      );
  }
  // 2b. a newborn's first package names its guardian as `custodian` (AGENTS.md, Every kin, the second named exception;
  //     the gardener, 2026-10-24): the shape is held before anything is asked, and the word for it is guardian-ok
  const custodian = 'custodian' in m;
  if (custodian && (typeof m.custodian !== 'string' || !m.custodian || m.custodian === m.owner))
    fail(`MANIFEST.json names a custodian that cannot stand ('${m.custodian}')`);
  if (custodian && unsealed) fail('MANIFEST.json says it is unsealed and names a custodian: one of the two is false');
  // a newborn wakes at home, from a pot: a custodian manifest claims a checked guardian, which only a roster (--keys garden) or a named pot
  // (--keys pot) holds it to, and a package's own list cannot (A34)
  if (custodian && a.keys === 'bundle')
    fail(
      'a custodian manifest is a newborn\'s first package, held by its guardian until the kin re-seals as owner: it is checked against ' +
        'the pot it wakes from (--keys pot --pot <dir>), and the garden\'s own list in a package is not that check',
    );

  // the named pot (--keys pot): its trust is decided once, before the seal is asked, through the one lib the package
  // ships (pot-keys.mjs); a pot that contains this package, or sits inside it, is no key source at all
  let pot = null;
  if (a.keys === 'pot' && !unsealed) {
    const potLib = await import(pathToFileURL(path.join(SIGN_HOME, 'lib', 'pot-keys.mjs')).href);
    const real = (p) => {
      try {
        return fs.realpathSync(p);
      } catch {
        return path.resolve(p);
      }
    };
    const potDir = real(a.pot);
    const pkgDir = real(pkg);
    const relIn = path.relative(potDir, pkgDir);
    const relOut = path.relative(pkgDir, potDir);
    const potHoldsPkg = !relIn.startsWith('..') && !path.isAbsolute(relIn);
    const pkgHoldsPot = !relOut.startsWith('..') && !path.isAbsolute(relOut);
    if (potHoldsPkg || pkgHoldsPot)
      fail(
        potHoldsPkg
          ? `the pot (${potDir}) contains this package; its keys would be the package's own`
          : `the pot (${potDir}) sits inside this package: a registry inside the thing it vouches for is no key source`,
      );
    let pins = null;
    let signer = null; // with --pins: the seal's own claim, which chooses the pin; the key is then held to it
    if (a.pins !== undefined) {
      try {
        pins = potLib.loadPins(a.pins);
      } catch (e) {
        fail(`--pins ${e.message}`);
      }
      const sc = finder.findSidecar(manifestFile);
      if (sc.status === 'ok') {
        try {
          signer = JSON.parse(fs.readFileSync(sc.path, 'utf8')).signer ?? null;
        } catch {
          signer = null;
        }
      }
    }
    try {
      pot = pins ? potLib.potTrustPinned(potDir, pins, signer, a.pins) : potLib.potTrust(potDir, a.expectFp ?? null);
    } catch (e) {
      if (e.code === 'POT_UNTRUSTED' || e.code === 'NOT_A_POT')
        fail(`[${e.code === 'NOT_A_POT' ? 'not-a-pot' : 'pot-untrusted'}] ${e.message}`);
      throw e;
    }
  }

  // the package's own key list (--keys bundle): the reader whole and every signature, then the seal's key in the body and the
  // gardener's pin, all before the seal is asked and by the one lib the package ships (bonsai-garden-sign/lib/bundle-keys.mjs)
  let bundle = null;
  if (a.keys === 'bundle' && !unsealed) {
    const bundleLib = await import(pathToFileURL(path.join(SIGN_HOME, 'lib', 'bundle-keys.mjs')).href);
    const sc = finder.findSidecar(manifestFile);
    if (sc.status !== 'ok') fail(`manifest seal: ${sc.status}`);
    let claim = {};
    try {
      claim = JSON.parse(fs.readFileSync(sc.path, 'utf8'));
    } catch {
      claim = {};
    }
    try {
      const b = bundleLib.loadBundle(pkg);
      const k = bundleLib.keyFor(b, { signer: claim.signer, fp: claim.fingerprint });
      bundle = { key: k, signer: claim.signer, lab: b.body['lab-preview'] === true, garden: b.garden, pinsFile: k.pinsFile };
    } catch (e) {
      if (e.bundleStatus) fail(`[${e.bundleStatus}] ${e.message}`);
      throw e;
    }
  }

  // 2. the seal, by the named key source
  let verdict = null;
  let retired = false;
  let rosterRoot = null; // --keys garden: the garden outside this package; --keys pot: the pot. Its roster is at hand
  if (!unsealed) {
    const manifestPath = path.join(pkg, 'MANIFEST.json');
    // a custodian manifest claims a checked guardian, and the word below says so: under the published keys nothing
    // yet says who is a guardian (the site's answer carries no `kind`), so it is refused here, before any key is asked,
    // naming the way (Mori-shin's should 7 of 2026-10-26, a must because the word claims it). When the site's answer
    // names the signer's kind, this is where it is read; nothing here guesses the field.
    if (custodian && a.keys === 'published')
      fail(
        'a custodian manifest claims a checked guardian, and the published keys do not yet say who is one: ' +
          "verify where the roster is at hand (--keys garden), or wait for the site's answer to name the signer's kind",
      );
    if (a.keys === 'garden') {
      const g = process.env.BONSAI_GARDEN;
      if (!g) fail('--keys garden needs $BONSAI_GARDEN naming a garden outside this package');
      const root = path.resolve(g.replace(/^~(?=$|\/)/, process.env.HOME || '~'));
      const rel = path.relative(root, pkg);
      if (!rel.startsWith('..') && !path.isAbsolute(rel))
        fail(`$BONSAI_GARDEN (${root}) contains this package; its keys would be the package's own`);
      const { resolveGardenRoot } = await import(
        pathToFileURL(path.join(SIGN_HOME, 'lib', 'garden-root.mjs')).href
      );
      const r = resolveGardenRoot(null);
      if (path.resolve(r) !== root) fail(`garden root resolved to ${r}, not $BONSAI_GARDEN`);
      rosterRoot = root;
      // core-plugin 2.24.8: the roster and the signer's key can sit in two repositories. $BONSAI_KEY_HOME names the
      // garden root whose identity bundle holds the signer's key, put there by the host tool from the registry that
      // places the bundle; the roster above still decides who is forming and who is the guardian. Named, never
      // searched for: unset, the key is $BONSAI_GARDEN's, as before.
      const kh = process.env.BONSAI_KEY_HOME;
      if (kh) {
        const keyHome = path.resolve(kh.replace(/^~(?=$|\/)/, process.env.HOME || '~'));
        const want = custodian ? m.custodian : m.owner;
        const gr = await import(pathToFileURL(path.join(SIGN_HOME, 'lib', 'garden-root.mjs')).href);
        let key;
        try {
          key = gr.loadPublicKey(keyHome, want);
        } catch (e) {
          fail(`manifest seal: unknown-signer — no key for '${want}' at the key home ${keyHome}: ${e.message}`);
        }
        // the registries that name the signer must name this key: the roster's and the key home's
        for (const r of [root, keyHome]) {
          const canon = gr.registryFingerprint(r, want);
          if (canon && canon !== key.fingerprint)
            fail(`manifest seal: bad-signature — the key at ${keyHome} is not the one ${r}'s registry records for '${want}'`);
        }
        // the key home names no garden: the roster's garden.json does, and with it which key ledger answers (Mori-shin, W15)
        verdict = verify.verifySidecarFile(manifestPath, { bundle: { key, signer: want, lab: false, roster: root } });
      } else {
        verdict = verify.verifySidecarFile(manifestPath, { root });
      }
    } else if (a.keys === 'pot') {
      // the pot's registry is the roster a custodian manifest is held to (Mori-shin's 5, 2026-10-26); the seal's key is
      // the pot's, under his pin or its declaration (pot-keys.mjs through verify.mjs); a lab pot may soften custody
      rosterRoot = pot.dir;
      verdict = verify.verifySidecarFile(manifestPath, { pot });
    } else if (a.keys === 'bundle') {
      // the package's own list gave the key and the pin held it (above); the seal is checked under that key and no other
      verdict = verify.verifySidecarFile(manifestPath, { bundle });
    } else {
      verdict = await verify.verifySidecarFilePublished(manifestPath);
    }
    // Seal v2: a v1 manifest seal reads retired-v1 — accepted, with a warning, only
    // while the verifier's own seal-policy.json says warn; refused after the cutover.
    retired = verdict.status === 'retired-v1' && verdict.accepted === true;
    // the dot-prefixed sidecar change phase 3: a manifest seal at the old name, accepted while "sidecar-name" is warn
    const retiredName = verdict.status === 'retired-sidecar-name' && verdict.accepted === true;
    if (verdict.status !== 'ok' && !retired && !retiredName) {
      fail(`manifest seal: ${verdict.status}${verdict.reason ? ` — ${verdict.reason}` : ''}`);
    }
    if (retired)
      console.error(
        `WARN     integrity: the manifest carries a retired v1 seal — accepted until the cutover; repackage`,
      );
    if (retiredName)
      console.error(
        `WARN     integrity: the manifest's seal sits at the old name MANIFEST.json.bonsaisig — accepted until the flip; repackage`,
      );
    const signer = verdict.meta?.signer;
    if (custodian) {
      // a newborn's first package (AGENTS.md, Every kin, the second named exception; the gardener, 2026-10-24): sealed by
      // the guardian the manifest names, as custodian, never as owner and never in the kin's name, until the kin re-seals
      // as owner at their first waking. Exactly that, and nothing looser: the named custodian, in the custodian role.
      if (signer !== m.custodian) fail(`manifest sealed by '${signer}', but its custodian is '${m.custodian}'`);
      if (verdict.meta.role !== 'custodian')
        fail(`manifest sealed by '${signer}' as ${verdict.meta.role}, not as custodian`);
      // where the roster is at hand it decides (Mori-shin's 5, 2026-10-26): the owner is forming, and the custodian is the
      // roster's guardian. That check is what the word guardian-ok claims; the published keys are refused above
      if (rosterRoot) {
        let rows;
        try {
          rows = JSON.parse(fs.readFileSync(path.join(rosterRoot, 'agents', 'registry.json'), 'utf8')).agents;
        } catch (e) {
          fail(`a custodian manifest is held to the garden's roster, and it cannot be read: ${e.message}`);
        }
        const row = (slug) => (Array.isArray(rows) && rows.find((x) => x && x.slug === slug)) || {};
        if (row(m.owner).status !== 'forming')
          fail(
            `manifest sealed by '${signer}' as custodian for '${m.owner}', but the roster says '${m.owner}' is ` +
              `${JSON.stringify(row(m.owner).status ?? null)}, not forming: a kin who has woken seals their own body`,
          );
        if (row(m.custodian).type !== 'guardian')
          fail(
            `manifest sealed by '${signer}' as custodian, but only the roster's guardian (the row typed guardian) ` +
              `seals a newborn's first body, and '${m.custodian}' is ${JSON.stringify(row(m.custodian).type ?? null)}`,
          );
      }
    } else {
      if (signer !== m.owner) fail(`manifest sealed by '${signer}', but its owner is '${m.owner}'`);
      // a custodian seal is never authorship: the manifest must be the owner's, as owner
      if (!retired && verdict.meta.role !== 'owner')
        fail(`manifest sealed by '${signer}' as ${verdict.meta.role}, not as owner`);
    }
  }

  // 3. this package's own name
  const skill = path.join(pkg, 'SKILL.md');
  if (m.kind !== 'plugin') {
    if (!fs.existsSync(skill)) fail('no SKILL.md beside the manifest');
    const nm = /^name:\s*["']?([^"'\n]+?)["']?\s*$/m.exec(fs.readFileSync(skill, 'utf8'));
    if (!nm || nm[1] !== m.slug) fail(`SKILL.md name '${nm ? nm[1] : ''}' is not the manifest's '${m.slug}'`);
  }

  // 4. every byte
  const prefix = `${m.slug}/`;
  const listed = new Map();
  for (const [k, v] of Object.entries(m.files)) {
    if (!k.startsWith(prefix)) fail(`manifest entry outside the package: ${k}`);
    listed.set(k.slice(prefix.length), v);
  }
  const problems = [];
  const seen = new Set();
  let liveStore = null; // the directory a LIVE install's `memory` link resolves to
  for (const f of walk(pkg)) {
    const rel = f.rel.split(path.sep).join('/');
    if (OWN.has(rel)) continue;
    if (f.link) {
      if (rel === 'memory') {
        // LIVE (W's SKILL.md §Memory): a symlink that resolves to a directory. The seed under it is
        // the state this install started from, superseded by what the link points at; checking the
        // live store against the seed would fail every correct install. BROKEN (dangles, or a file)
        // is a stop: the store is gone or moved, and the seed must not be read in its place.
        let target = null;
        try {
          target = fs.realpathSync(path.join(pkg, 'memory'));
          if (!fs.statSync(target).isDirectory()) target = null;
        } catch {
          target = null;
        }
        if (target) {
          liveStore = target;
          continue;
        }
        let link = '?';
        try {
          link = fs.readlinkSync(path.join(pkg, 'memory'));
        } catch {}
        problems.push(
          `memory is a BROKEN link (${link}): the live store is gone or moved, and the seed is not read in its place`,
        );
        continue;
      }
      problems.push(`symlink: ${rel}`);
      continue;
    }
    seen.add(rel);
    const want = listed.get(rel);
    if (want === undefined) {
      problems.push(`not in the manifest: ${rel}`);
      continue;
    }
    const got = createHash('sha256')
      .update(fs.readFileSync(path.join(pkg, rel)))
      .digest('hex');
    if (got !== want) problems.push(`changed: ${rel}`);
  }
  // the seed: the manifest's memory/ entries, unchecked only behind a live store
  const seed = [...listed.keys()].filter((rel) => rel === 'memory' || rel.startsWith('memory/'));
  for (const rel of listed.keys()) {
    if (seen.has(rel)) continue;
    if (liveStore && seed.includes(rel)) continue;
    problems.push(`missing: ${rel}`);
  }
  if (problems.length) {
    fail(
      `${problems.length} file(s) differ from the sealed manifest — ${problems.slice(0, 8).join('; ')}` +
        (problems.length > 8 ? `; … ${problems.length - 8} more` : ''),
    );
  }

  const checked = liveStore ? listed.size - seed.length : listed.size;
  if (unsealed) {
    console.log(`UNSEALED integrity: ${m.slug} ${m.build} · ${checked} files match · no seal: ${unsealed}`);
    console.log(
      '  stop: nothing here wakes a kin; install the sealed release, and tell the gardener exactly this line.',
    );
    process.exit(1);
  }
  // the first word, by what was sealed and where the key came from: a newborn's package is held by its guardian, and the
  // word says so (the gardener, 2026-10-25); a pot's yes is pot-ok, never ok (Mori-shin, 2026-10-11); every matcher
  // reads the word by name, never `^ok`, so the debt is visible to each of them
  const word = custodian ? 'guardian-ok' : a.keys === 'pot' ? 'pot-ok  ' : a.keys === 'bundle' ? 'garden-ok' : 'ok      ';
  const source =
    a.keys === 'pot'
      ? `pot ${pot.dir} (${pot.pin ? 'pinned' : 'lab-preview'})`
      : a.keys === 'bundle'
        ? `bundle ${bundle.garden} (pinned)`
        : a.keys;
  console.log(
    `${word} integrity: ${m.slug} ${m.build} · ${checked} files match · ` +
      `sealed by ${custodian ? `${m.custodian} as custodian for ${m.owner}` : m.owner} ${verdict.meta.fingerprint || '?'}${verdict.meta._kanji ? ` ${verdict.meta._kanji}` : ''} · keys ${source}` +
      (retired ? ' · [retired-v1]' : '') +
      (liveStore ? ' · memory: live store' : ''),
  );
  if (verdict.labSoftened)
    console.log(`${a.keys === 'bundle' ? 'garden-ok' : 'pot-ok'} (lab-preview: custody software-fallback accepted)`);
  if (liveStore) {
    console.log(
      `         live store: memory → ${liveStore} · the manifest's ${seed.length} memory/ file(s) are the seed ` +
        `this install started from, not checked (the store is lived, not issued)`,
    );
  }
}

main().catch((e) => fail(e.message));
