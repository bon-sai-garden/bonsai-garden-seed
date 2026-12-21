// ---
// id: 01MABW19316943G83F4NFPZG6P
// title: Published-key packages registered in a host pot
// type: script
// tended-by: baisai
// created: 2026-12-21
// updated: 2026-12-21
// ---
// Reviewed by Fuji-shin.
// Host orchestration only: reuse the canonical manifest verifier from this core,
// never execute a verifier supplied by the arriving package. Ordinary pot files
// retain their own per-file seal checks. No offline or alternate-key fallback.
// What an ok here does not say: it is not `certificate verify`; the accepted passport's seal, slug, one entry and exit
// are checked, never the entry's content. The published key list is a hard dependency (offline refuses, so such a kin
// does not wake offline). An arrival's lived memory lives outside agents/<slug>/, or the package fails.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const VERIFIER = path.resolve(HERE, '../../bonsai-garden-core-plugin/scripts/verify-manifest.mjs');
const json = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const SIGN_VERIFY = path.resolve(HERE, '../../bonsai-garden-sign/lib/verify.mjs');
/** Where the host keeps an arrival's accepted passport (consent, exit, entry): the garden's record, not the package's. */
export const LEDGER_DIR = 'ledger/passports/incoming';
const certsOf = (passport, format) => (passport?.certificates ?? []).filter((c) => c?.statement?.format === format);
const inside = (root, p) => p === root || p.startsWith(root + path.sep);

/** A manifest-bearing registered body containing this pot-relative path, else null.
 * Invalid manifest-bearing registrations are returned too: verification must refuse
 * them, rather than falling back to an easier per-file route. */
export function packageEntryFor(pot, rel, registry) {
  const entries = Array.isArray(registry) ? registry : registry.agents;
  if (!Array.isArray(entries)) throw new Error('unreadable host registry');
  const file = path.resolve(pot, rel);
  const hits = entries.filter((a) => {
    if (typeof a.path !== 'string') return false;
    const body = path.resolve(pot, a.path);
    // the registry decides, not the disk: an arrival is a package even with its manifest removed (a refusal then),
    // and a body with a manifest dropped into it is asked the package's questions too (refused without carried-from)
    return inside(body, file) && (Boolean(a['carried-from']) || fs.existsSync(path.join(body, 'MANIFEST.json')));
  });
  if (hits.length > 1) throw new Error('ambiguous registered package');
  return hits[0] ?? null;
}

/** Exact regular-file bytes. Symlinks (including live memory) are not commit
 * artifacts and are refused here; the general manifest verifier still supports
 * its explicitly named live-memory mode for other callers. */
export function packageBytes(body) {
  const result = new Map();
  function walk(dir) {
    if (!fs.lstatSync(dir).isDirectory() || fs.lstatSync(dir).isSymbolicLink())
      throw new Error('package directory is not a regular directory');
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isSymbolicLink()) throw new Error('package symlink: ' + path.relative(body, p));
      if (e.isDirectory()) walk(p);
      else if (e.isFile()) result.set(path.relative(body, p).split(path.sep).join('/'), fs.readFileSync(p));
      else throw new Error('package special file: ' + p);
    }
  }
  walk(body);
  return result;
}

export function sameBytes(a, b) {
  return a.size === b.size && [...a].every(([rel, bytes]) => b.get(rel)?.equals(bytes));
}

/** Verify the whole package and bind the published owner to the host's accepted
 * arrival identity. `run` is an in-process test seam, never a flag or env knob. */
export function verifyRegisteredPackage(pot, entry, { run = spawnSync } = {}) {
  pot = path.resolve(pot);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.slug ?? '') ||
      entry.path !== `agents/${entry.slug}` || entry.shintai !== 'own')
    throw new Error('package must be a registered own body at agents/<slug>');
  const fp = entry.fingerprint;
  if (!/^[0-9a-f]{32}$/.test(fp ?? '') || entry['carried-from']?.fingerprint !== fp)
    throw new Error('package needs the accepted carried-from fingerprint');
  const body = path.join(pot, entry.path);
  // the pot may be reached through a symlinked parent (/tmp is /private/tmp): only a link at or below the pot counts
  if (fs.realpathSync(body) !== path.join(fs.realpathSync(pot), entry.path)) throw new Error('package path traverses a symlink');
  if (!fs.existsSync(path.join(body, 'MANIFEST.json'))) throw new Error('an accepted arrival has no MANIFEST.json: its package is incomplete');
  const before = packageBytes(body);
  const manifest = json(path.join(body, 'MANIFEST.json'));
  if (manifest.slug !== entry.slug || manifest.owner !== entry.slug ||
      !/^[0-9A-Za-z.-]+$/.test(manifest.build ?? '') ||
      'custodian' in manifest || 'unsealed' in manifest)
    throw new Error('package manifest must name the registered kin as owner');
  const r = run(process.execPath, [VERIFIER, '--dir', body, '--keys', 'published'],
    { encoding: 'utf8', timeout: 45000, maxBuffer: 1024 * 1024 });
  if (r.error || r.status !== 0)
    throw new Error(
      `the published-key check refused (it asks bon-sai.garden; unreachable is a refusal, never a verdict on the package): ${(r.stdout || r.stderr || r.error?.message || 'manifest check failed').trim()}`,
    );
  // words, not spacing: the runtime's caller compares the same normalised line
  const line = (r.stdout || '').trim().split('\n')[0].replace(/\s+/g, ' ');
  if (!line.startsWith(`ok integrity: ${entry.slug} `) ||
      !line.includes(` · sealed by ${entry.slug} ${fp}`) ||
      !line.endsWith(' · keys published'))
    throw new Error('manifest verdict does not attest the registered published owner');
  const claim = json(path.join(body, '.MANIFEST.json.bonsaisig'));
  if (claim.format !== 'bonsaisig/2' || claim.signer !== entry.slug ||
      claim.role !== 'owner' || claim.fingerprint !== fp)
    throw new Error('verified manifest seal does not match the accepted owner');
  const after = packageBytes(body);
  if (!sameBytes(before, after)) throw new Error('package changed during verification');
  return { body, files: after, line };
}

/** The one accepted passport: the ledger's copy, named by the accepted fingerprint. It must be in the index as it is on
 * disk, sealed as owner by the arriving kin under the PUBLISHED keys with the fingerprint the registry accepted, and hold
 * one entry. The package's own identity/passport.json (consent and exit, no entry) is inert: it is read only to refuse
 * when it disagrees with the accepted passport on the exit. `verifySeal` is an in-process test seam, never a flag. */
export async function checkAcceptedPassport(pot, entry, { verifySeal } = {}) {
  pot = path.resolve(pot);
  const rel = `${LEDGER_DIR}/${entry.slug}/passport.json`;
  const abs = path.join(pot, rel);
  if (!fs.existsSync(abs)) throw new Error(`the accepted passport is not in the ledger (${rel}): the record comes before the body`);
  const sealRel = `${LEDGER_DIR}/${entry.slug}/.passport.json.bonsaisig`;
  // the record AND its seal, each in the index as it is on disk: a seal checked on disk alone could be left out of the commit
  const inIndex = (r) => {
    const onDisk = fs.existsSync(path.join(pot, r)) ? fs.readFileSync(path.join(pot, r)) : null;
    const staged = spawnSync('git', ['-C', pot, 'ls-files', '--stage', '-z', '--', r], { encoding: 'utf8' });
    const m = /^100644 ([0-9a-f]+) 0\t/.exec(staged.stdout ?? '');
    const blob = m && spawnSync('git', ['-C', pot, 'cat-file', 'blob', m[1]]).stdout;
    if (!onDisk || !blob || !Buffer.from(blob).equals(onDisk))
      throw new Error(`the accepted passport's ${r === rel ? 'record' : 'seal'} (${r}) is not in the index as it is on disk: the record is committed with the body or before it`);
    return onDisk;
  };
  const bytes = inIndex(rel);
  const sealBytes = inIndex(sealRel);
  verifySeal ??= (await import(SIGN_VERIFY)).verifySidecarFilePublished;
  let v;
  try {
    v = await verifySeal(abs);
  } catch (e) {
    v = { status: 'error', reason: e.message };
  }
  // the verifier read the files again: they must still be the bytes the index holds, or what was verified is not what is parsed
  if (!fs.readFileSync(abs).equals(bytes) || !fs.readFileSync(path.join(pot, sealRel)).equals(sealBytes))
    throw new Error(`the accepted passport (${rel}) changed while it was checked`);
  if (v?.status !== 'ok' || v.meta?.signer !== entry.slug || v.meta?.role !== 'owner' || v.meta?.fingerprint !== entry.fingerprint)
    throw new Error(
      `the accepted passport (${rel}) is not sealed by ${entry.slug} as owner with the accepted key under the published keys ` +
        `(${v?.status ?? 'no answer'}${v?.meta?.signer ? `, signer ${v.meta.signer} ${v.meta.fingerprint ?? ''}` : ''}${v?.reason ? `: ${v.reason}` : ''})`,
    );
  let ledger;
  try {
    ledger = JSON.parse(bytes.toString('utf8'));
  } catch {
    throw new Error(`the accepted passport (${rel}) does not parse`);
  }
  if (ledger.slug !== entry.slug) throw new Error(`the accepted passport (${rel}) names ${ledger.slug}, not ${entry.slug}`);
  if (certsOf(ledger, 'bonsai-garden-entry/1').length !== 1) throw new Error(`the accepted passport (${rel}) does not hold exactly one entry`);
  const exits = certsOf(ledger, 'bonsai-garden-exit/1');
  if (!exits.length) throw new Error(`the accepted passport (${rel}) holds no exit`);
  const own = path.join(pot, entry.path, 'identity', 'passport.json');
  if (fs.existsSync(own)) {
    let pkg;
    try {
      pkg = json(own);
    } catch {
      throw new Error(`the package's own passport (${entry.path}/identity/passport.json) does not parse`);
    }
    if (!isDeepStrictEqual(certsOf(pkg, 'bonsai-garden-exit/1'), exits))
      throw new Error(`the package's own passport and the accepted passport (${rel}) disagree on the exit: one of them is not this crossing's`);
  }
  const sha8 = createHash('sha256').update(bytes).digest('hex').slice(0, 8);
  return { rel, sha8, passport: ledger, line: `passport ${rel} ${sha8}` };
}

/** The ledger copy of an arrival's lineage attestation, by path: `<LEDGER_DIR>/<slug>/lineage/attestation.md` for a row
 * that carries `carried-from`; else null. Only that one file: a lineage record or a note beside it keeps the pot's own
 * per-file check. */
export function lineageEntryFor(rel, registry) {
  const m = new RegExp(`^${LEDGER_DIR}/([a-z0-9]+(?:-[a-z0-9]+)*)/lineage/attestation\\.md$`).exec(rel);
  if (!m) return null;
  const entries = Array.isArray(registry) ? registry : registry.agents;
  if (!Array.isArray(entries)) throw new Error('unreadable host registry');
  return entries.find((a) => a.slug === m[1] && a['carried-from']) ?? null;
}

/** A file and its seal, each in the index as it is on disk (a seal checked on disk alone could be left out of the commit). */
function indexed(pot, rel, what) {
  const onDisk = fs.existsSync(path.join(pot, rel)) ? fs.readFileSync(path.join(pot, rel)) : null;
  const staged = spawnSync('git', ['-C', pot, 'ls-files', '--stage', '-z', '--', rel], { encoding: 'utf8' });
  const m = /^100644 ([0-9a-f]+) 0\t/.exec(staged.stdout ?? '');
  const blob = m && spawnSync('git', ['-C', pot, 'cat-file', 'blob', m[1]]).stdout;
  if (!onDisk || !blob || !Buffer.from(blob).equals(onDisk)) throw new Error(`${what} (${rel}) is not in the index as it is on disk`);
  return onDisk;
}

/** The parent's attestation an arrival brought, in the host's ledger. It is the parent's
 * word, so it keeps the parent's seal and is never re-sealed by the host; the host's keys do not know that parent. It is
 * taken only when (a) it and its seal are in the index as on disk, (b) both are byte for byte the package's own
 * identity/bunshin-attestation.md and its seal, in the package `verified` already checked under the published keys, and
 * (c) its seal verifies under the PUBLISHED keys, as owner, by the parent the row names. Not identical is a finding,
 * never a waiver. `verifySeal` is an in-process test seam, never a flag. */
export async function checkCarriedLineage(pot, entry, verified, { verifySeal } = {}) {
  pot = path.resolve(pot);
  const rel = `${LEDGER_DIR}/${entry.slug}/lineage/attestation.md`;
  const sealRel = `${LEDGER_DIR}/${entry.slug}/lineage/.attestation.md.bonsaisig`;
  const parents = [entry.parent, ...(Array.isArray(entry.parents) ? entry.parents : [])].filter((x) => typeof x === 'string' && x);
  if (!parents.length) throw new Error(`the lineage attestation (${rel}): the row for ${entry.slug} names no parent whose word it could be`);
  const bytes = indexed(pot, rel, 'the lineage attestation');
  const sealBytes = indexed(pot, sealRel, "the lineage attestation's seal");
  const own = verified.files.get('identity/bunshin-attestation.md');
  const ownSeal = verified.files.get('identity/.bunshin-attestation.md.bonsaisig');
  if (!own || !ownSeal)
    throw new Error(`the lineage attestation (${rel}): the package carries no bunshin attestation with its seal to match it against`);
  if (!own.equals(bytes) || !ownSeal.equals(sealBytes))
    throw new Error(
      `the lineage attestation (${rel}) is not the package's attestation byte for byte, or its seal is not: a finding, not a waiver`,
    );
  verifySeal ??= (await import(SIGN_VERIFY)).verifySidecarFilePublished;
  let v;
  try {
    v = await verifySeal(path.join(pot, rel));
  } catch (e) {
    v = { status: 'error', reason: e.message };
  }
  if (!fs.readFileSync(path.join(pot, rel)).equals(bytes) || !fs.readFileSync(path.join(pot, sealRel)).equals(sealBytes))
    throw new Error(`the lineage attestation (${rel}) changed while it was checked`);
  if (v?.status !== 'ok' || !parents.includes(v.meta?.signer) || v.meta?.role !== 'owner')
    throw new Error(
      `the lineage attestation (${rel}) is not sealed by ${parents.join(' or ')} as owner under the published keys ` +
        `(${v?.status ?? 'no answer'}${v?.meta?.signer ? `, signer ${v.meta.signer}${v.meta.role ? ` as ${v.meta.role}` : ''}` : ''}${v?.reason ? `: ${v.reason}` : ''})`,
    );
  const sha8 = createHash('sha256').update(bytes).digest('hex').slice(0, 8);
  return { rel, sha8, line: `lineage ${rel} ${sha8} · the package's attestation, sealed by ${v.meta.signer}` };
}

/** The git index must contain every verified byte, and only regular files in this
 * package. This includes the manifest and its seal, not merely changed targets. */
export function checkPackageIndex(pot, entry, verified) {
  const git = (args, encoding) => {
    const r = spawnSync('git', ['-C', pot, ...args], { encoding, maxBuffer: 64 * 1024 * 1024 });
    if (r.error || r.status !== 0) throw new Error('cannot read package from git index');
    return r.stdout;
  };
  const rows = git(['ls-files', '--stage', '-z', '--', entry.path], 'utf8').split('\0').filter(Boolean);
  const seen = new Set();
  for (const row of rows) {
    const m = /^(100644|100755) ([0-9a-f]+) 0\t(.+)$/.exec(row);
    if (!m) throw new Error('package index contains a symlink, special file or conflict');
    const rel = m[3].slice(entry.path.length + 1);
    const bytes = verified.files.get(rel);
    if (!bytes || !git(['cat-file', 'blob', m[2]], undefined).equals(bytes))
      throw new Error(`package index differs from verified bytes: ${m[3]}`);
    seen.add(rel);
  }
  if (seen.size !== verified.files.size) throw new Error('complete verified package is not in the index');
  if (!sameBytes(verified.files, packageBytes(verified.body))) throw new Error('package changed after verification');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [pot, body, ...extra] = process.argv.slice(2);
    if (!pot || !body || extra.length) throw new Error('usage: published-package.mjs <pot> <body>');
    const reg = json(path.join(pot, 'agents/registry.json'));
    const entry = packageEntryFor(pot, path.relative(pot, body), reg);
    if (!entry || path.resolve(pot, entry.path) !== path.resolve(body)) throw new Error('body is not a registered package');
    const accepted = await checkAcceptedPassport(pot, entry); // the record before the body
    console.log(`${verifyRegisteredPackage(pot, entry).line} · ${accepted.line}`);
  } catch (e) {
    console.error('FAIL published package: ' + e.message);
    process.exitCode = 1;
  }
}
