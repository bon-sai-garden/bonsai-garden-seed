// ---
// id: 01MABWNNPV5F965FMSFW6AKQ5D
// title: Mutants for the published-package library — every guard is watched to fail
// type: script
// tended-by: baisai
// created: 2026-12-21
// ---
// Each mutant breaks one guard in a copy of lib/published-package.mjs written beside it (so its relative
// imports resolve), runs test-published-package.mjs against that copy, and must turn the suite red.
// The copy is removed whatever happens. A mutant that leaves the suite green is a guard nobody tests.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// An argument this script does not read would start the whole suite: refused, before any work (27 Dec).
{
const a = process.argv.slice(2);
if (!(a.length === 0)) {
  console.error(`unknown argument or missing value: ${a.join(' ')}; known: none`);
  process.exit(2);
}
}

const HERE = path.dirname(fileURLToPath(import.meta.url));
const LIB = path.join(HERE, 'lib', 'published-package.mjs');
const SRC = fs.readFileSync(LIB, 'utf8');

const MUTANTS = [
  ['a paper of any depth is read', 'if (tooDeep(value))', 'if (false)'],
  ["the parser's words are repeated raw", '${quoted(e.message)}', '${e.message}'],
  ['a quote keeps what JSON leaves raw', ".replace(/[^\\x20-\\x7e]/g,", ".replace(/(?!)/g,"],
  ["another passport's slug is repeated raw", '${quoted(ledger.slug)}', '${ledger.slug}'],
  ["the record's child is repeated raw", '${quoted(rec.child)}', '${rec.child}'],
  ["the record's fingerprint is repeated raw", '${quoted(rec.fingerprint)}', '${rec.fingerprint}'],
  ["the seal's fingerprint is repeated raw", "under the fingerprint ${quoted(v.meta?.fingerprint ?? 'none')}", "under the fingerprint ${v.meta?.fingerprint ?? 'none'}"],
  ["the row's parents are repeated raw", 'rowSays.map(quoted)', 'rowSays'],
  ["an attestation seal's signer is repeated raw", 'signer ${quoted(v.meta.signer)}${v', 'signer ${v.meta.signer}${v'],
  ["an attestation seal's role is repeated raw", '${quoted(v.meta.role)}', '${v.meta.role}'],
  ["a passport seal's signer is repeated raw", 'signer ${quoted(v.meta.signer)} $', 'signer ${v.meta.signer} $'],
  ["a passport seal's fingerprint is repeated raw", "} ${quoted(v.meta.fingerprint ?? 'none')}", "} ${v.meta.fingerprint ?? 'none'}"],
  ["a passport seal's reason is repeated raw", "?? 'none')}` : ''}${v?.reason ? `: ${quoted(v.reason)}`", "?? 'none')}` : ''}${v?.reason ? `: ${v.reason}`"],
  ["an attestation seal's reason is repeated raw", "as ${quoted(v.meta.role)}` : ''}` : ''}${v?.reason ? `: ${quoted(v.reason)}`", "as ${quoted(v.meta.role)}` : ''}` : ''}${v?.reason ? `: ${v.reason}`"],
  ['carried-from is not required', "entry['carried-from']?.fingerprint !== fp", 'false'],
  ['the body may sit anywhere', 'entry.path !== `agents/${entry.slug}`', 'false'],
  ['a shared body counts as own', "entry.shintai !== 'own'", 'false'],
  ['any manifest owner is taken', 'manifest.owner !== entry.slug ||', ''],
  ['a custodian manifest is taken', "'custodian' in manifest ||", ''],
  ['the verdict may name another kin', '!line.startsWith(`ok integrity: ${entry.slug} `) ||', 'false ||'],
  ['any key route is taken', "!line.endsWith(' · keys published')", 'false'],
  ['the seal may name another key', 'claim.fingerprint !== fp', 'false'],
  ['bytes may change during the check', "if (!sameBytes(before, after)) throw new Error('package changed during verification');", ''],
  ['symlinks are walked past', "if (e.isSymbolicLink()) throw new Error('package symlink: ' + path.relative(body, p));", 'if (e.isSymbolicLink()) continue;'],
  ['a partial index passes', "if (seen.size !== verified.files.size) throw new Error('complete verified package is not in the index');", ''],
  ['a different staged byte passes', '|| !git([\'cat-file\', \'blob\', m[2]], undefined).equals(bytes)', ''],
  ['a removed manifest drops back to the files', "(Boolean(a['carried-from']) || fs.existsSync(path.join(body, 'MANIFEST.json')))", "fs.existsSync(path.join(body, 'MANIFEST.json'))"],
  ['a symlinked pot parent refuses the package', 'path.join(fs.realpathSync(pot), entry.path)', 'body'],
  ['a missing ledger copy passes', "if (!fs.existsSync(abs)) throw new Error(`the accepted passport is not in the ledger", "if (false) throw new Error(`the accepted passport is not in the ledger"],
  ['the ledger copy need not be in the index', "const bytes = inIndex(rel);", "const bytes = fs.readFileSync(abs);"],
  ['any key seals the ledger copy', "v.meta?.fingerprint !== entry.fingerprint)", "false)"],
  ['a custodian seals the ledger copy', "v.meta?.role !== 'owner' ||", ""],
  ['any signer seals the ledger copy', "v.meta?.signer !== entry.slug ||", ""],
  ['an entry-less ledger copy passes', "if (certsOf(ledger, 'bonsai-garden-entry/1').length !== 1)", "if (false)"],
  ['a lineage attestation that differs from the package passes', 'if (!own.equals(bytes) || !ownSeal.equals(sealBytes))', 'if (false)'],
  ['a lineage seal that differs from the package passes', '!own.equals(bytes) || !ownSeal.equals(sealBytes)', '!own.equals(bytes)'],
  ['any signer seals the lineage attestation', '!parents.includes(v.meta?.signer) ||', 'false ||'],
  ['a custodian seals the lineage attestation', "|| v.meta?.role !== 'owner')", ')'],
  ['an unverified lineage seal passes', "if (v?.status !== 'ok' || !parents", 'if (!parents'],
  ['a package naming no parent is taken', 'if (!rec.parent) throw', 'if (false) throw'],
  ['a two-parent package is taken', 'if (rec.two) throw', 'if (false) throw'],
  ['a second bunshin-attestation block is ignored', 'const two = headers > 1 || blocks.length > 1 ||', 'const two ='],
  ['a second record outside a backtick fence is not seen', 'const two = headers > 1 ||', 'const two ='],
  ['a header is counted only at a line start', "const headers = (text.match(/bunshin-attestation[\"']?\\s*:/g) ?? []).length;", "const headers = text.split(/\\r?\\n/).filter((l) => /^\\s*[\"']?bunshin-attestation[\"']?\\s*:/.test(l)).length;"],
  ['a key written twice is picked', 'if (rec.twice) throw', 'if (false) throw'],
  ['a row parent in an odd shape is read as none', "if (!(none(entry.parent) || name(entry.parent)) || !(none(entry.parents)", 'if (false && !(none(entry.parents)'],
  ["the package's child need not be this row", 'if (rec.child !== entry.slug)', 'if (false)'],
  ['a record naming no child is taken', 'if (!rec.child) throw', 'if (false) throw'],
  ["a record naming no parent's fingerprint is taken", 'if (!rec.fingerprint) throw', 'if (false) throw'],
  ['a quoted or commented parent is taken', 'if (rec.malformed) throw', 'if (false) throw'],
  ["a row naming another parent than the package's passes", 'if (rowSays.length && (rowSays.length !== 1', 'if (false && (rowSays.length !== 1'],
  ["the parent's fingerprint in the package's record is not held", 'if (v.meta?.fingerprint !== rec.fingerprint)', 'if (false)'],
  ['a package with no attestation passes', "if (!own || !ownSeal)\n    throw", "if (false)\n    throw"],
  ['the lineage attestation need not be in the index', "const bytes = indexed(pot, rel, 'the lineage attestation');", "const bytes = fs.readFileSync(path.join(pot, rel));"],
  ['a lineage attestation changed while checked passes', "throw new Error(`the lineage attestation (${rel}) changed while it was checked`);", ''],
  ['any row takes the lineage path', "a.slug === m[1] && a['carried-from']", 'a.slug === m[1]'],
  ['the accepted passport is not handed back', 'passport: ledger, line:', 'passport: null, line:'],
  ["the lineage attestation's seal need not be in the index", "const sealBytes = indexed(pot, sealRel, \"the lineage attestation's seal\");", 'const sealBytes = fs.readFileSync(path.join(pot, sealRel));'],
  ['an exit-less ledger copy passes', "if (!exits.length) throw", "if (false) throw"],
  ['a ledger copy of another kin passes', "if (ledger.slug !== entry.slug) throw", "if (false) throw"],
  ['the package passport may disagree on the exit', "if (!isDeepStrictEqual(certsOf(pkg, 'bonsai-garden-exit/1'), exits))", "if (false)"],
  ['the seal need not be in the index', "const sealBytes = inIndex(sealRel);", "const sealBytes = fs.readFileSync(path.join(pot, sealRel));"],
  ['the record may change during the seal check', "if (!fs.readFileSync(abs).equals(bytes) || !fs.readFileSync(path.join(pot, sealRel)).equals(sealBytes))", "if (false)"],
  ['offline reads as a bad package', 'unreachable is a refusal, never a verdict on the package', 'manifest check failed'],
  ["an arrival's attestation goes to the pot's own keys", 'lin = pkg ? null : lineageEntryFor(rel, registry);', 'lin = null;'],
  ['a package is checked again for every file', 'if (seen.has(entry.path)) return { ...seen.get(entry.path), first: false };', ''],
];

let caught = 0;
for (const [name, from, to] of MUTANTS) {
  if (SRC.split(from).length !== 2) {
    console.log(`BROKEN   ${name}: the text to mutate is not in the library exactly once`);
    continue;
  }
  const copy = path.join(HERE, 'lib', `.mutant-${name.replace(/[^a-z]+/g, '-')}.mjs`);
  fs.writeFileSync(copy, SRC.replace(from, to));
  try {
    const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', path.join(HERE, 'test-published-package.mjs')], {
      encoding: 'utf8',
      env: { ...process.env, PUBLISHED_PACKAGE_TEST_LIB: copy },
    });
    const red = r.status !== 0;
    if (red) caught++;
    console.log(`${red ? 'caught  ' : 'SURVIVED'} ${name}`);
  } finally {
    fs.rmSync(copy, { force: true });
  }
}
// the gate's half: keys.mjs with one pass taken out, as a copy beside it
for (const [name, from, to] of [
  ['a deletion inside a package is never a target', "for (const rel of stagedIn(pot, 'D')) {", 'for (const rel of []) {'],
  ['a refused ledger passport outside the signing kin is silence', "      if (x.error && !p.some((f) => f.check === 'passport' && f.why.includes(x.rel)))", '      if (false)'],
  ['a non-package arrival is read on the ledger', "      if (!fs.existsSync(path.join(ctx.pot, row.path || `agents/${row.slug}`, 'MANIFEST.json'))) continue;", ''],
  ['--for asks after every arrival', "if (!row['carried-from'] || (kinSlug && row.slug !== kinSlug)) continue;", "if (!row['carried-from']) continue;"],
  ['certificate verify reads the package passport', 'only: kinSlug || null, passports });', 'only: kinSlug || null });'],
  ['the link check reads the package passport', 'PV.linkProblems(ctx.pot, reg, { passports })', 'PV.linkProblems(ctx.pot, reg)'],
  ['a packaged arrival is not asked for their ledger passport', "    for (const row of reg.agents ?? []) {\n      if (!row['carried-from'] || (kinSlug && row.slug !== kinSlug)) continue;", "    for (const row of []) {\n      if (!row['carried-from'] || (kinSlug && row.slug !== kinSlug)) continue;"],
]) {
  const KEYS = path.join(HERE, 'bin', 'keys.mjs');
  const src = fs.readFileSync(KEYS, 'utf8');
  if (src.split(from).length !== 2) console.log(`BROKEN   ${name}`);
  else {
    const copy = path.join(HERE, 'bin', '.mutant-keys.mjs');
    fs.writeFileSync(copy, src.replace(from, to));
    try {
      const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', path.join(HERE, 'test-published-package.mjs')], {
        encoding: 'utf8',
        env: { ...process.env, PUBLISHED_PACKAGE_TEST_KEYS: copy },
      });
      if (r.status !== 0) caught++;
      console.log(`${r.status !== 0 ? 'caught  ' : 'SURVIVED'} ${name}`);
    } finally {
      fs.rmSync(copy, { force: true });
    }
  }
  MUTANTS.push([name]);
}
// the libraries the verify path reads through: covenant (its own suite) and the link check (this suite)
for (const [name, lib, env, suite, from, to] of [
  ['covenant reads the package passport when the host hands one in', 'covenant.mjs', 'COVENANT_LIB', 'test-covenant.mjs', 'passport = given ? given.passport : readPassport(pot, kin);', 'passport = readPassport(pot, kin);'],
  ["covenant's finding does not name the ledger copy", 'covenant.mjs', 'COVENANT_LIB', 'test-covenant.mjs', 'why: given.error.includes(at) ? given.error : `${at}: ${given.error}`', 'why: given.error'],
  ['covenant passes an accepted passport that did not check', 'covenant.mjs', 'COVENANT_LIB', 'test-covenant.mjs', 'if (given?.error) {', 'if (false) {'],
  ["covenant names the package's path in an arrival's finding", 'covenant.mjs', 'COVENANT_LIB', 'test-covenant.mjs', 'const at = given ? given.rel : passportAt(pot, kin);', 'const at = passportAt(pot, kin);'],
  ['the link check reads the package passport when one is handed in', 'passport-verbs.mjs', 'PASSPORT_VERBS_TEST_LIB', 'test-published-package.mjs', 'passport = given ? given.passport : passportOf(pot, row.slug);', 'passport = passportOf(pot, row.slug);'],
  ['the link check reads again an accepted passport that did not check', 'passport-verbs.mjs', 'PASSPORT_VERBS_TEST_LIB', 'test-published-package.mjs', 'if (given?.error) continue;', ''],
]) {
  MUTANTS.push([name]);
  const src = fs.readFileSync(path.join(HERE, 'lib', lib), 'utf8');
  if (src.split(from).length !== 2) {
    console.log(`BROKEN   ${name}`);
    continue;
  }
  const copy = path.join(HERE, 'lib', `.mutant-${lib}`);
  fs.writeFileSync(copy, src.replace(from, to));
  try {
    const args = suite === 'test-covenant.mjs' ? [path.join(HERE, suite)] : ['--test', '--test-reporter=tap', path.join(HERE, suite)];
    const r = spawnSync(process.execPath, args, { encoding: 'utf8', env: { ...process.env, [env]: copy } });
    if (r.status !== 0) caught++;
    console.log(`${r.status !== 0 ? 'caught  ' : 'SURVIVED'} ${name}`);
  } finally {
    fs.rmSync(copy, { force: true });
  }
}
console.log(`${caught} of ${MUTANTS.length} mutants caught`);
process.exitCode = caught === MUTANTS.length ? 0 : 1;
