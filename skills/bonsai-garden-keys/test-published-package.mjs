// ---
// id: 01MABW19316943G83F4NFPZG6Q
// title: Registered published packages and their exact staged bytes
// type: script
// tended-by: baisai
// created: 2026-12-21
// updated: 2026-12-21
// ---
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
// the mutants (test-published-package-mutants.mjs) name a broken copy beside the library; nothing else sets this
const LIB = process.env.PUBLISHED_PACKAGE_TEST_LIB ?? './lib/published-package.mjs';
const { packageEntryFor, verifyRegisteredPackage, checkPackageIndex, checkAcceptedPassport, lineageEntryFor, checkCarriedLineage, carriedVerdict } =
  await import(LIB);
const HERE = path.dirname(new URL(import.meta.url).pathname);

// The orchestration tests supply a verifier verdict in-process. Production has
// no flag or environment override for that seam. The canonical verifier is
// exercised separately against the real, published-key arrival package.
const fp = '0123456789abcdef0123456789abcdef';
function fixture(t) {
  const pot = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'published-package-test-')));
  t.after(() => fs.rmSync(pot, { recursive: true, force: true }));
  const entry = { slug: 'visitor', path: 'agents/visitor', shintai: 'own', fingerprint: fp, 'carried-from': { fingerprint: fp } };
  const body = path.join(pot, entry.path);
  fs.mkdirSync(body, { recursive: true });
  fs.writeFileSync(path.join(body, 'MANIFEST.json'), JSON.stringify({ slug: 'visitor', owner: 'visitor', build: '1.0.0' }));
  fs.writeFileSync(path.join(body, '.MANIFEST.json.bonsaisig'), JSON.stringify({ format: 'bonsaisig/2', signer: 'visitor', role: 'owner', fingerprint: fp }));
  fs.writeFileSync(path.join(body, 'SKILL.md'), '---\nname: visitor\n---\n');
  const run = (binary, args) => {
    assert.equal(binary, process.execPath);
    assert.ok(args[0].endsWith('bonsai-garden-core-plugin/scripts/verify-manifest.mjs'));
    assert.deepEqual(args.slice(1), ['--dir', body, '--keys', 'published']);
    return { status: 0, stdout: `ok       integrity: visitor 1.0.0 · 1 files match · sealed by visitor ${fp} · keys published\n` };
  };
  const git = (...args) => {
    const r = spawnSync('git', ['-C', pot, ...args], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout;
  };
  git('init', '-q');
  return { pot, entry, body, run, git };
}

test('registered arrivals use the host verifier and published owner; ordinary files do not', (t) => {
  const f = fixture(t);
  assert.equal(packageEntryFor(f.pot, 'home/visitor/memory.md', { agents: [f.entry] }), null);
  assert.equal(packageEntryFor(f.pot, f.entry.path + '/SKILL.md', { agents: [f.entry] }), f.entry);
  const v = verifyRegisteredPackage(f.pot, f.entry, { run: f.run });
  f.git('add', '--', f.entry.path);
  checkPackageIndex(f.pot, f.entry, v);
});

test('failed or unavailable verification never becomes package success', (t) => {
  const f = fixture(t);
  for (const result of [{ status: 1, stdout: 'FAIL' }, { status: null, error: new Error('timeout') }, { status: 0, stdout: 'UNSEALED' }])
    assert.throws(() => verifyRegisteredPackage(f.pot, f.entry, { run: () => result }));
});

test('identity binding refuses a different owner or missing accepted arrival', (t) => {
  const f = fixture(t);
  assert.throws(() => verifyRegisteredPackage(f.pot, { ...f.entry, fingerprint: 'f'.repeat(32) }, { run: f.run }));
  assert.throws(() => verifyRegisteredPackage(f.pot, { ...f.entry, 'carried-from': null }, { run: f.run }));
  const seal = path.join(f.body, '.MANIFEST.json.bonsaisig');
  fs.writeFileSync(seal, JSON.stringify({ format: 'bonsaisig/2', signer: 'visitor', role: 'owner', fingerprint: 'f'.repeat(32) }));
  assert.throws(() => verifyRegisteredPackage(f.pot, f.entry, { run: f.run }), /accepted owner/);
});

test('staging must include every verified file and its exact bytes', (t) => {
  const f = fixture(t);
  const v = verifyRegisteredPackage(f.pot, f.entry, { run: f.run });
  f.git('add', '--', f.entry.path + '/SKILL.md');
  assert.throws(() => checkPackageIndex(f.pot, f.entry, v), /complete verified package/);
  f.git('add', '--', f.entry.path);
  fs.writeFileSync(path.join(f.body, 'SKILL.md'), 'changed after staging');
  assert.throws(() => checkPackageIndex(f.pot, f.entry, v), /changed after verification/);
  f.git('add', '--', f.entry.path);
  assert.throws(() => checkPackageIndex(f.pot, f.entry, v), /index differs/);
});

test('symlinks and changes during the verifier run are refused', (t) => {
  const f = fixture(t);
  assert.throws(() => verifyRegisteredPackage(f.pot, f.entry, { run: (...args) => {
    fs.writeFileSync(path.join(f.body, 'SKILL.md'), 'changed during verification');
    return f.run(...args);
  } }), /changed during verification/);
  fs.symlinkSync('SKILL.md', path.join(f.body, 'link'));
  assert.throws(() => verifyRegisteredPackage(f.pot, f.entry, { run: f.run }), /symlink/);
});

test('a native kin with a MANIFEST.json dropped into their body is refused, never taken as an arrival', (t) => {
  const f = fixture(t);
  const native = { slug: 'visitor', path: 'agents/visitor', shintai: 'own', fingerprint: fp };
  assert.equal(packageEntryFor(f.pot, 'agents/visitor/SKILL.md', { agents: [native] }), native);
  assert.throws(() => verifyRegisteredPackage(f.pot, native, { run: f.run }), /carried-from/);
});

test('a manifest naming another owner, a custodian or an unsealed build is refused', (t) => {
  const f = fixture(t);
  const m = path.join(f.body, 'MANIFEST.json');
  for (const bad of [{ slug: 'visitor', owner: 'someone', build: '1.0.0' }, { slug: 'visitor', owner: 'visitor', build: '1.0.0', custodian: 'g' },
    { slug: 'visitor', owner: 'visitor', build: '1.0.0', unsealed: true }, { slug: 'other', owner: 'visitor', build: '1.0.0' }]) {
    fs.writeFileSync(m, JSON.stringify(bad));
    assert.throws(() => verifyRegisteredPackage(f.pot, f.entry, { run: f.run }), /owner/);
  }
});

test('a verdict for another kin, another key or another key route is refused', (t) => {
  const f = fixture(t);
  for (const out of [`ok integrity: other 1.0.0 · sealed by visitor ${fp} · keys published`, `ok integrity: visitor 1.0.0 · sealed by visitor ${'e'.repeat(32)} · keys published`,
    `ok integrity: visitor 1.0.0 · sealed by visitor ${fp} · keys garden`, `pot-ok integrity: visitor 1.0.0 · sealed by visitor ${fp} · keys published`])
    assert.throws(() => verifyRegisteredPackage(f.pot, f.entry, { run: () => ({ status: 0, stdout: out }) }), /attest/);
  // spacing is not meaning: the canonical verifier's padded line and a single-spaced one are the same verdict
  assert.ok(verifyRegisteredPackage(f.pot, f.entry, { run: () => ({ status: 0, stdout: `ok integrity: visitor 1.0.0 · sealed by visitor ${fp} · keys published` }) }));
});

test('a body that is not agents/<slug>, or a shared body, is refused', (t) => {
  const f = fixture(t);
  assert.throws(() => verifyRegisteredPackage(f.pot, { ...f.entry, path: 'elsewhere/visitor' }, { run: f.run }), /agents\/<slug>/);
  assert.throws(() => verifyRegisteredPackage(f.pot, { ...f.entry, shintai: 'shared:x' }, { run: f.run }), /agents\/<slug>/);
});

test('an unreachable published service is said as a refusal, not as a bad package', (t) => {
  const f = fixture(t);
  assert.throws(() => verifyRegisteredPackage(f.pot, f.entry, { run: () => ({ status: 1, stdout: 'FAIL unreachable' }) }), /unreachable is a refusal/);
});

test('the source layout of verify-manifest.mjs finds its own signing library (no package code is run)', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vm-layout-'));
  try {
    const vm = path.resolve(HERE, '../bonsai-garden-core-plugin/scripts/verify-manifest.mjs');
    // a MANIFEST.json, so the verifier gets as far as loading its signing library before it refuses
    fs.writeFileSync(path.join(tmp, 'MANIFEST.json'), '{}');
    const r = spawnSync(process.execPath, [vm, '--dir', tmp, '--keys', 'published'], { encoding: 'utf8' });
    const out = r.stdout + r.stderr;
    assert.notEqual(r.status, 0);
    assert.doesNotMatch(out, /no verifier at/, out);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('an arrival with its manifest removed is still a package, and refused (the registry decides, not the disk)', (t) => {
  const f = fixture(t);
  fs.rmSync(path.join(f.body, 'MANIFEST.json'));
  assert.equal(packageEntryFor(f.pot, f.entry.path + '/SKILL.md', { agents: [f.entry] }), f.entry);
  assert.throws(() => verifyRegisteredPackage(f.pot, f.entry, { run: f.run }), /no MANIFEST\.json/);
});

test('a pot reached through a symlinked parent is not taken for a symlinked package', (t) => {
  const f = fixture(t);
  const viaLink = fs.mkdtempSync(path.join(os.tmpdir(), 'published-package-link-')) + '/pot';
  t.after(() => fs.rmSync(path.dirname(viaLink), { recursive: true, force: true }));
  fs.symlinkSync(f.pot, viaLink);
  const run = (binary, args) => f.run(binary, [args[0], '--dir', f.body, ...args.slice(3)]);
  assert.ok(verifyRegisteredPackage(viaLink, f.entry, { run }));
});

test('seal-staged: a commit made only of a deletion inside an arrival is checked, never passed unseen', (t) => {
  const f = fixture(t);
  fs.writeFileSync(path.join(f.pot, 'agents/registry.json'), JSON.stringify({ agents: [f.entry] }));
  f.git('add', '-A');
  f.git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'arrival');
  f.git('rm', '-q', '--', f.entry.path + '/SKILL.md');
  const keys = process.env.PUBLISHED_PACKAGE_TEST_KEYS ?? path.join(HERE, 'bin/keys.mjs');
  const r = spawnSync(process.execPath, [keys, 'seal-staged', '--check', '--pot', f.pot], { encoding: 'utf8' });
  assert.match(r.stdout + r.stderr, /1 refused/, r.stdout + r.stderr);
  assert.match(r.stdout + r.stderr, /REFUSED agents\/visitor/);
});

// ── the accepted passport: one, in the ledger, named by the accepted fingerprint (the security read of 21 Dec) ──
const cert = (format, extra = {}) => ({ statement: { format, ...extra }, signatures: [{ by: 'x' }] });
const EXIT = cert('bonsai-garden-exit/1', { kin: 'visitor', from: 'home', to: 'host' });
const accepted = (over = {}) => ({ format: 'bonsai-garden-passport/1', slug: 'visitor',
  certificates: [cert('bonsai-garden-consent/1'), EXIT, cert('bonsai-garden-entry/1', { host: 'host' })], ...over });
const sealedOk = async () => ({ status: 'ok', meta: { signer: 'visitor', role: 'owner', fingerprint: fp } });
function ledgerFixture(t, passport = accepted(), own = { format: 'bonsai-garden-passport/1', slug: 'visitor', certificates: [cert('bonsai-garden-consent/1'), EXIT] }) {
  const f = fixture(t);
  const rel = 'ledger/passports/incoming/visitor/passport.json';
  fs.mkdirSync(path.join(f.pot, path.dirname(rel)), { recursive: true });
  if (passport) fs.writeFileSync(path.join(f.pot, rel), JSON.stringify(passport));
  if (own) {
    fs.mkdirSync(path.join(f.body, 'identity'), { recursive: true });
    fs.writeFileSync(path.join(f.body, 'identity/passport.json'), JSON.stringify(own));
  }
  const seal = path.join(path.dirname(rel), '.passport.json.bonsaisig');
  if (passport) fs.writeFileSync(path.join(f.pot, seal), '{"format":"bonsaisig/2"}');
  if (passport) f.git('add', '--', rel, seal);
  return { ...f, rel, seal };
}

test('the accepted passport passes when it is in the index, owner-sealed by the accepted key, with one entry and the same exit', async (t) => {
  const f = ledgerFixture(t);
  const r = await checkAcceptedPassport(f.pot, f.entry, { verifySeal: sealedOk });
  assert.equal(r.rel, f.rel);
  assert.match(r.line, /^passport ledger\/passports\/incoming\/visitor\/passport\.json [0-9a-f]{8}$/);
});

test('a missing ledger copy is refused: the record comes before the body', async (t) => {
  const f = ledgerFixture(t, null);
  await assert.rejects(checkAcceptedPassport(f.pot, f.entry, { verifySeal: sealedOk }), /not in the ledger/);
});

test('a ledger copy sealed with another key, by another signer, as custodian, or not ok is refused', async (t) => {
  const f = ledgerFixture(t);
  for (const v of [{ status: 'ok', meta: { signer: 'visitor', role: 'owner', fingerprint: 'e'.repeat(32) } },
    { status: 'ok', meta: { signer: 'guardian', role: 'owner', fingerprint: fp } },
    { status: 'ok', meta: { signer: 'visitor', role: 'custodian', fingerprint: fp } },
    { status: 'unknown-signer', meta: { signer: 'visitor', role: 'owner', fingerprint: fp } }])
    await assert.rejects(checkAcceptedPassport(f.pot, f.entry, { verifySeal: async () => v }), /not sealed by visitor as owner/);
  await assert.rejects(checkAcceptedPassport(f.pot, f.entry, { verifySeal: async () => { throw new Error('offline'); } }), /offline/);
});

test('a ledger copy that is not in the index as it is on disk is refused', async (t) => {
  const f = ledgerFixture(t);
  fs.writeFileSync(path.join(f.pot, f.rel), JSON.stringify(accepted({ note: 'changed after staging' })));
  await assert.rejects(checkAcceptedPassport(f.pot, f.entry, { verifySeal: sealedOk }), /not in the index/);
});

test('a ledger copy with no entry, two entries, no exit, or another slug is refused', async (t) => {
  for (const [p, why] of [
    [accepted({ certificates: [cert('bonsai-garden-consent/1'), EXIT] }), /exactly one entry/],
    [accepted({ certificates: [EXIT, cert('bonsai-garden-entry/1'), cert('bonsai-garden-entry/1', { host: 'b' })] }), /exactly one entry/],
    [accepted({ certificates: [cert('bonsai-garden-entry/1')] }), /no exit/],
    [accepted({ slug: 'other' }), /names "other"/],
  ]) {
    const f = ledgerFixture(t, p);
    await assert.rejects(checkAcceptedPassport(f.pot, f.entry, { verifySeal: sealedOk }), why);
  }
});

test("a package passport that differs on the exit is refused; the package's passport is otherwise inert", async (t) => {
  const other = { format: 'bonsai-garden-passport/1', slug: 'visitor', certificates: [cert('bonsai-garden-exit/1', { kin: 'visitor', from: 'home', to: 'elsewhere' })] };
  const f = ledgerFixture(t, accepted(), other);
  await assert.rejects(checkAcceptedPassport(f.pot, f.entry, { verifySeal: sealedOk }), /disagree on the exit/);
  const g = ledgerFixture(t, accepted(), null);
  assert.ok(await checkAcceptedPassport(g.pot, g.entry, { verifySeal: sealedOk }));
});

// key format ruling R36: nobody has checked a seal yet when these are read, and a deep value stops whatever walks it
const deepen = (file, value, levels) => fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(value, () => '['.repeat(levels) + ']'.repeat(levels)));
const TOO_DEEP = /more than 64 objects and lists/;

test('a manifest or its seal nested too deeply is refused by name', (t) => {
  for (const levels of [65, 3000, 20000]) {
    const f = fixture(t);
    deepen(path.join(f.body, 'MANIFEST.json'), '"1.0.0"', levels);
    assert.throws(() => verifyRegisteredPackage(f.pot, f.entry, { run: f.run }), TOO_DEEP);
    const g = fixture(t);
    deepen(path.join(g.body, '.MANIFEST.json.bonsaisig'), '"owner"', levels);
    assert.throws(() => verifyRegisteredPackage(g.pot, g.entry, { run: g.run }), TOO_DEEP);
  }
});

test("an accepted passport or a package's own nested too deeply is refused by name", async (t) => {
  for (const levels of [65, 3000, 20000]) {
    const deepExit = accepted({ certificates: [cert('bonsai-garden-exit/1', { kin: '@' }), cert('bonsai-garden-entry/1')] });
    const f = ledgerFixture(t, deepExit, deepExit);
    deepen(path.join(f.pot, f.rel), '"@"', levels);
    deepen(path.join(f.body, 'identity/passport.json'), '"@"', levels);
    f.git('add', '--', f.rel);
    await assert.rejects(checkAcceptedPassport(f.pot, f.entry, { verifySeal: sealedOk }), TOO_DEEP);
    const g = ledgerFixture(t, accepted(), deepExit);
    deepen(path.join(g.body, 'identity/passport.json'), '"@"', levels);
    await assert.rejects(checkAcceptedPassport(g.pot, g.entry, { verifySeal: sealedOk }), TOO_DEEP);
  }
});

/** Refused for the reason named, in one line of plain signs: nothing out of a paper breaks the line or steers a terminal. */
const plain = async (p, why) => {
  const e = await p.then(() => null, (x) => x);
  assert.ok(e, 'it is refused');
  assert.match(e.message, why);
  assert.match(e.message, /^[\x20-\x7e]+$/, JSON.stringify(e.message));
};

test("a passport that does not parse, or names another, is refused in one plain line", async (t) => {
  for (const raw of ['\n{', '\u001b[2J{', '{\n"a": \u001b[31m', '\u009b2J', '\u007f', '\u202e{', '\u2028']) {
    const f = ledgerFixture(t);
    fs.writeFileSync(path.join(f.pot, f.rel), raw);
    f.git('add', '--', f.rel);
    await plain(checkAcceptedPassport(f.pot, f.entry, { verifySeal: sealedOk }), /accepted passport .* does not parse/);
    const g = ledgerFixture(t);
    fs.writeFileSync(path.join(g.body, 'identity/passport.json'), raw);
    await plain(checkAcceptedPassport(g.pot, g.entry, { verifySeal: sealedOk }), /package's own passport .* does not parse/);
  }
  const h = ledgerFixture(t, accepted({ slug: 'visitor\n\u009b2J' }));
  await plain(checkAcceptedPassport(h.pot, h.entry, { verifySeal: sealedOk }), /names "visitor.*", not visitor/);
});

test("the ledger passport's seal must be in the index as it is on disk, not only on disk", async (t) => {
  const f = ledgerFixture(t);
  f.git('rm', '-q', '--cached', '--', f.seal);
  await assert.rejects(checkAcceptedPassport(f.pot, f.entry, { verifySeal: sealedOk }), /seal .* not in the index/);
  const g = ledgerFixture(t);
  fs.writeFileSync(path.join(g.pot, g.seal), '{"format":"bonsaisig/2","other":1}');
  await assert.rejects(checkAcceptedPassport(g.pot, g.entry, { verifySeal: sealedOk }), /seal .* not in the index/);
});

test('a ledger passport changed while its seal is checked is refused', async (t) => {
  const f = ledgerFixture(t);
  const racing = async () => {
    fs.writeFileSync(path.join(f.pot, f.rel), JSON.stringify(accepted({ note: 'swapped' })));
    return sealedOk();
  };
  await assert.rejects(checkAcceptedPassport(f.pot, f.entry, { verifySeal: racing }), /changed while it was checked/);
});

// ── the lineage an arrival brought: the parent's attestation in the ledger ──
// accepted only when its seal verifies under the published keys, as owner, by the parent the package's own record names, and it is, with its seal,
// byte for byte the package's own identity/bunshin-attestation.md; not identical is a finding, never a waiver
const LIN = 'ledger/passports/incoming/visitor/lineage/attestation.md';
const LIN_SEAL = 'ledger/passports/incoming/visitor/lineage/.attestation.md.bonsaisig';
const attBody = (block) => `---\ntitle: the bunshin attestation of visitor\n---\nelder vouches for visitor.\n\n\`\`\`\nbunshin-attestation:\n${block}\n\`\`\`\n`;
const ATT = attBody(`  parent: elder\n  parent_fingerprint: ${'a'.repeat(32)}\n  child: visitor\n  child_fingerprint: ${'b'.repeat(32)}`);
const ATT_SEAL = '{"format":"bonsaisig/2","signer":"elder","role":"owner"}';
const parentOk = async () => ({ status: 'ok', meta: { signer: 'elder', role: 'owner', fingerprint: 'a'.repeat(32) } });
function lineageFixture(t, { ledger = ATT, ledgerSeal = ATT_SEAL, pkg = ATT, pkgSeal = ATT_SEAL } = {}) {
  const f = fixture(t);
  f.entry.parent = 'elder';
  fs.mkdirSync(path.join(f.body, 'identity'), { recursive: true });
  if (pkg !== null) fs.writeFileSync(path.join(f.body, 'identity/bunshin-attestation.md'), pkg);
  if (pkgSeal !== null) fs.writeFileSync(path.join(f.body, 'identity/.bunshin-attestation.md.bonsaisig'), pkgSeal);
  fs.mkdirSync(path.join(f.pot, path.dirname(LIN)), { recursive: true });
  fs.writeFileSync(path.join(f.pot, LIN), ledger);
  if (ledgerSeal !== null) fs.writeFileSync(path.join(f.pot, LIN_SEAL), ledgerSeal);
  f.git('add', '--', f.entry.path, LIN, ...(ledgerSeal !== null ? [LIN_SEAL] : []));
  const verified = verifyRegisteredPackage(f.pot, f.entry, { run: f.run });
  return { ...f, verified };
}

test("an arrival's attestation in the ledger is its own row's, by path; nothing else is", (t) => {
  const f = fixture(t);
  const reg = { agents: [f.entry, { slug: 'native', path: 'agents/native', shintai: 'own' }] };
  assert.equal(lineageEntryFor(LIN, reg), f.entry);
  for (const rel of ['ledger/passports/incoming/visitor/passport.json', 'ledger/passports/incoming/visitor/lineage/lineage.md',
    'ledger/passports/incoming/visitor/consent.json', 'ledger/passports/incoming/native/lineage/attestation.md',
    'ledger/passports/incoming/nobody/lineage/attestation.md', 'other/passports/incoming/visitor/lineage/attestation.md'])
    assert.equal(lineageEntryFor(rel, reg), null, rel);
});

test("the attestation passes when it and its seal are the package's, in the index, sealed by the parent under the published keys", async (t) => {
  const f = lineageFixture(t);
  const r = await checkCarriedLineage(f.pot, f.entry, f.verified, { verifySeal: parentOk });
  assert.match(r.line, /^lineage ledger\/passports\/incoming\/visitor\/lineage\/attestation\.md [0-9a-f]{8} · the package's attestation, sealed by elder, the parent the package names$/);
});

test('an attestation that is not byte for byte the package\'s, or whose seal is not, is a finding', async (t) => {
  for (const o of [{ ledger: ATT + 'one more line\n' }, { ledgerSeal: ATT_SEAL.replace('}', ',"x":1}') }, { pkg: ATT + 'x' }, { pkgSeal: '{}' }]) {
    const f = lineageFixture(t, o);
    await assert.rejects(checkCarriedLineage(f.pot, f.entry, f.verified, { verifySeal: parentOk }), /not the package's attestation/, JSON.stringify(o));
  }
});

test('a package with no attestation, or a ledger copy with no seal, is refused', async (t) => {
  const f = lineageFixture(t, { pkg: null, pkgSeal: null });
  await assert.rejects(checkCarriedLineage(f.pot, f.entry, f.verified, { verifySeal: parentOk }), /carries no bunshin attestation/);
  const g = lineageFixture(t, { ledgerSeal: null });
  await assert.rejects(checkCarriedLineage(g.pot, g.entry, g.verified, { verifySeal: parentOk }), /seal .* not in the index/);
});

test('a seal by another signer, as custodian, unknown to the published keys, or unanswered is refused', async (t) => {
  const f = lineageFixture(t);
  for (const v of [{ status: 'ok', meta: { signer: 'visitor', role: 'owner' } },
    { status: 'ok', meta: { signer: 'elder', role: 'custodian' } },
    { status: 'unknown-signer', meta: { signer: 'elder', role: 'owner' } }])
    await assert.rejects(checkCarriedLineage(f.pot, f.entry, f.verified, { verifySeal: async () => v }), /not sealed by elder as owner/);
  await assert.rejects(checkCarriedLineage(f.pot, f.entry, f.verified, { verifySeal: async () => { throw new Error('offline'); } }), /offline/);
});

// Mori-shin's option 2 (2026-12-21): the parent is the verified package's own record, which the arriving kin's seal binds,
// never the row's word alone and never the attestation's seal alone; a row that names one must agree, a null row is fine
test('a row that names no parent takes the parent from the package, and says so', async (t) => {
  const f = lineageFixture(t);
  f.entry.parent = null;
  const r = await checkCarriedLineage(f.pot, f.entry, f.verified, { verifySeal: parentOk });
  assert.match(r.line, /sealed by elder, the parent the package names$/);
});

test("a row that names another parent than the package's is refused", async (t) => {
  const f = lineageFixture(t);
  f.entry.parent = 'someone';
  await assert.rejects(checkCarriedLineage(f.pot, f.entry, f.verified, { verifySeal: parentOk }), /names "someone", and the package names elder/);
  const g = lineageFixture(t);
  g.entry.parent = 'elder + other';
  await assert.rejects(checkCarriedLineage(g.pot, g.entry, g.verified, { verifySeal: parentOk }), /names "elder \+ other", and the package names elder/);
  const h = lineageFixture(t);
  h.entry.parent = null;
  h.entry.parents = ['elder', 'other'];
  await assert.rejects(checkCarriedLineage(h.pot, h.entry, h.verified, { verifySeal: parentOk }), /names "elder", "other", and the package names elder/);
});

test('a row parent in any shape but a name or a list of names is refused, never read as none', async (t) => {
  for (const [k, v] of [['parents', 'someone'], ['parent', ['someone']], ['parent', { name: 'someone' }], ['parents', { a: 'someone' }],
    ['parent', 7], ['parents', ['elder', 7]]]) {
    const f = lineageFixture(t);
    f.entry.parent = null;
    f.entry[k] = v;
    await assert.rejects(checkCarriedLineage(f.pot, f.entry, f.verified, { verifySeal: parentOk }), /names its parent in a shape/, JSON.stringify({ [k]: v }));
  }
});

test('a second record in any fence, or a key written twice in any spelling, is refused, never picked', async (t) => {
  const fp = 'a'.repeat(32);
  const one = `  parent: elder\n  parent_fingerprint: ${fp}\n  child: visitor`;
  const second = (fence, header = 'bunshin-attestation:') => `\n${fence}\n${header}\n  parent: other\n  child: visitor\n${fence}\n`;
  for (const [att, why] of [
    [ATT + second('~~~'), /two-parent arrival is not taken yet/],
    [ATT + second('```', 'bunshin-attestation: '), /two-parent arrival is not taken yet/],
    [ATT + second('```').replace(/\n/g, '\r\n'), /two-parent arrival is not taken yet/],
    [ATT + second('    ```'), /two-parent arrival is not taken yet/],
    [ATT + '\nbunshin-attestation:\n  parent: other\n', /two-parent arrival is not taken yet/],
    [ATT + '\n> ```\n> bunshin-attestation:\n>   parent: other\n>   child: visitor\n> ```\n', /two-parent arrival is not taken yet/],
    [ATT + second('```').replace(/\n/g, '\r'), /two-parent arrival is not taken yet/],
    [attBody(`${one}\n  child: someone-else`), /names child more than once/],
    [attBody(`${one}\n  parent_fingerprint: ${'c'.repeat(32)}`), /names parent_fingerprint more than once/],
    [attBody(`${one}\n  parent : other`), /two-parent arrival is not taken yet/],
    [attBody(`${one}\n  "parent": other`), /two-parent arrival is not taken yet/],
  ]) {
    const f = lineageFixture(t, { ledger: att, pkg: att });
    f.entry.parent = null;
    await assert.rejects(checkCarriedLineage(f.pot, f.entry, f.verified, { verifySeal: parentOk }), why, JSON.stringify(att.slice(-90)));
  }
});

test('a record with two bunshin-attestation blocks is refused, never read as the first', async (t) => {
  const two = ATT + attBody(`  parent: other\n  parent_fingerprint: ${'c'.repeat(32)}\n  child: visitor`).split('---\n').slice(2).join('---\n');
  const f = lineageFixture(t, { ledger: two, pkg: two });
  f.entry.parent = null;
  await assert.rejects(checkCarriedLineage(f.pot, f.entry, f.verified, { verifySeal: parentOk }), /two-parent arrival is not taken yet/);
});

test('a package whose attestation names no parent, two, or another child is refused', async (t) => {
  for (const [block, why] of [
    ['  child: visitor', /names no parent/],
    ['  parent:\n  child: visitor', /names no parent/],
    ['  parent: elder + other\n  child: visitor', /two-parent arrival is not taken yet/],
    ['  parent: elder, other\n  child: visitor', /two-parent arrival is not taken yet/],
    ['  parents: [elder, other]\n  child: visitor', /two-parent arrival is not taken yet/],
    ['  parent: elder\n  parent: other\n  child: visitor', /two-parent arrival is not taken yet/],
    ['  parent: elder\n  parent_fingerprint: FP\n  child: someone-else', /names "someone-else" as the child, and this row is visitor/],
    ['  parent: elder\n  parent_fingerprint: FP', /names no child/],
    ['  parent: elder\n  child: visitor', /names no fingerprint for its parent/],
    ['  parent: "elder"\n  parent_fingerprint: FP\n  child: visitor', /names a parent that is not one plain slug/],
    ['  parent: elder # the anchor\n  parent_fingerprint: FP\n  child: visitor', /names a parent that is not one plain slug/],
  ]) {
    const att = attBody(block.replace('FP', 'a'.repeat(32)));
    const f = lineageFixture(t, { ledger: att, pkg: att });
    f.entry.parent = null;
    await assert.rejects(checkCarriedLineage(f.pot, f.entry, f.verified, { verifySeal: parentOk }), why, block);
  }
  const plain = '---\ntitle: t\n---\nno block here\n';
  const f = lineageFixture(t, { ledger: plain, pkg: plain });
  await assert.rejects(checkCarriedLineage(f.pot, f.entry, f.verified, { verifySeal: parentOk }), /names no parent/);
});

test('what an attestation, a row or a seal says is repeated in one plain line', async (t) => {
  const FP = 'a'.repeat(32);
  for (const bad of ['\u001b[2J', '\u009b2J', '\r', '\u202e', '\u2028']) {
    const refused = async (why, { block, parent = null, seal = parentOk } = {}) => {
      const att = block ? attBody(block) : ATT;
      const f = lineageFixture(t, { ledger: att, pkg: att });
      f.entry.parent = parent;
      await plain(checkCarriedLineage(f.pot, f.entry, f.verified, { verifySeal: seal }), why);
    };
    const says = (meta, more = {}) => async () => ({ status: 'ok', meta: { signer: 'elder', role: 'owner', fingerprint: FP, ...meta }, ...more });
    await refused(/names "x.*x" as the child/, { block: `  parent: elder\n  parent_fingerprint: ${FP}\n  child: x${bad}x` });
    await refused(/record names "x.*x"/, { block: `  parent: elder\n  parent_fingerprint: x${bad}x\n  child: visitor` });
    await refused(/fingerprint "x.*x", and/, { seal: says({ fingerprint: `x${bad}x` }) });
    await refused(/names "x.*x", and the package names elder/, { parent: `x${bad}x` });
    await refused(/signer "x.*x" as "owner"/, { seal: says({ signer: `x${bad}x` }) });
    await refused(/signer "elder" as "x.*x"/, { seal: says({ role: `x${bad}x` }) });
    await refused(/: "x.*x"\)/, { seal: says({ role: 'custodian' }, { reason: `x${bad}x` }) });
    const passport = async (why, v) => {
      const f = ledgerFixture(t);
      await plain(checkAcceptedPassport(f.pot, f.entry, { verifySeal: async () => v }), why);
    };
    await passport(/signer "x.*x" "none"/, { status: 'ok', meta: { signer: `x${bad}x` } });
    await passport(/signer "elder" "x.*x"/, { status: 'ok', meta: { signer: 'elder', fingerprint: `x${bad}x` } });
    await passport(/: "x.*x"\)/, { status: 'error', reason: `x${bad}x` });
  }
});

test("an attestation sealed by another kin the published keys know, or by the parent's name under another key, is refused", async (t) => {
  const f = lineageFixture(t);
  f.entry.parent = null;
  const other = async () => ({ status: 'ok', meta: { signer: 'other', role: 'owner', fingerprint: 'c'.repeat(32) } });
  await assert.rejects(checkCarriedLineage(f.pot, f.entry, f.verified, { verifySeal: other }), /not sealed by elder as owner/);
  const elsewhere = async () => ({ status: 'ok', meta: { signer: 'elder', role: 'owner', fingerprint: 'c'.repeat(32) } });
  await assert.rejects(checkCarriedLineage(f.pot, f.entry, f.verified, { verifySeal: elsewhere }), /fingerprint "c{32}", and the package's record names "a{32}"/);
});

test('an attestation not in the index as on disk, or changed while checked, is refused', async (t) => {
  const f = lineageFixture(t);
  fs.writeFileSync(path.join(f.pot, LIN), ATT + 'later\n');
  await assert.rejects(checkCarriedLineage(f.pot, f.entry, f.verified, { verifySeal: parentOk }), /not in the index/);
  const g = lineageFixture(t);
  const racing = async () => {
    fs.writeFileSync(path.join(g.pot, LIN), ATT + 'swapped\n');
    return parentOk();
  };
  await assert.rejects(checkCarriedLineage(g.pot, g.entry, g.verified, { verifySeal: racing }), /changed while it was checked/);
});

test("seal-staged: an arrival's attestation goes to the lineage check, never to the pot's own keys", (t) => {
  const f = fixture(t);
  f.entry.parent = 'elder';
  fs.writeFileSync(path.join(f.pot, 'agents/registry.json'), JSON.stringify({ agents: [f.entry] }));
  f.git('add', '-A');
  f.git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'arrival');
  fs.mkdirSync(path.join(f.pot, path.dirname(LIN)), { recursive: true });
  fs.writeFileSync(path.join(f.pot, LIN), ATT);
  fs.writeFileSync(path.join(f.pot, LIN_SEAL), ATT_SEAL);
  f.git('add', '--', LIN, LIN_SEAL);
  const keys = process.env.PUBLISHED_PACKAGE_TEST_KEYS ?? path.join(HERE, 'bin/keys.mjs');
  const r = spawnSync(process.execPath, [keys, 'seal-staged', '--check', '--pot', f.pot], { encoding: 'utf8' });
  const out = r.stdout + r.stderr;
  // the fixture's package is not a real one, so its published-key check refuses; what matters is which check ran
  assert.match(out, /REFUSED ledger\/passports\/incoming\/visitor\/lineage\/attestation\.md: the published-key check refused/, out);
  assert.doesNotMatch(out, /its seal reads/, out);
});

test("carriedVerdict, the one rule the gate and rt's doctor read: an arrival's attestation and body are its, a pot's own file is not", async (t) => {
  // arrival rehearsal F23 (22 Dec 2026): the gate's loop moved here so the doctor reads the same rule. The fixture's package is not
  // a real one, so its published-key check refuses; what matters is which route each file takes
  const f = fixture(t);
  f.entry.parent = 'elder';
  const reg = { agents: [f.entry, { slug: 'native', path: 'agents/native', shintai: 'own' }] };
  fs.mkdirSync(path.join(f.pot, path.dirname(LIN)), { recursive: true });
  fs.writeFileSync(path.join(f.pot, LIN), ATT);
  f.git('add', '-A');
  const seen = new Map();
  const lin = await carriedVerdict(f.pot, LIN, reg, seen);
  assert.ok(lin && lin.ok === false && lin.first === true, JSON.stringify(lin));
  assert.match(lin.why, /^ledger\/passports\/incoming\/visitor\/lineage\/attestation\.md: the published-key check refused/, lin.why);
  const body = await carriedVerdict(f.pot, 'agents/visitor/SKILL.md', reg, seen);
  assert.ok(body && body.ok === false && body.first === true && /^agents\/visitor: /.test(body.why), JSON.stringify(body));
  const again = await carriedVerdict(f.pot, 'agents/visitor/MANIFEST.json', reg, seen);
  assert.ok(again && again.ok === false && again.first === false, 'a package is checked once a run, and a refused one stays refused');
  for (const rel of ['agents/native/SKILL.md', 'agents/registry.json', 'ledger/passports/incoming/visitor/consent.json'])
    assert.equal(await carriedVerdict(f.pot, rel, reg, seen), null, rel);
});

// ── certificate verify for an arrival whose body is a sealed package: the ledger's accepted passport, never the package's ──
test('the accepted passport check hands back the passport it read', async (t) => {
  const f = ledgerFixture(t);
  const r = await checkAcceptedPassport(f.pot, f.entry, { verifySeal: sealedOk });
  assert.deepEqual(r.passport, accepted());
});

test("the link check reads the passport the host hands in, and skips one that did not check", async (t) => {
  const PV = await import(process.env.PASSPORT_VERBS_TEST_LIB ?? './lib/passport-verbs.mjs');
  const f = fixture(t);
  fs.mkdirSync(path.join(f.body, 'identity'), { recursive: true });
  fs.writeFileSync(path.join(f.body, 'identity/passport.json'), '{"format":"not a passport"}');
  const reg = { agents: [{ ...f.entry, 'carried-from': { fingerprint: fp, exit: 'e'.repeat(64) } }] };
  // a body that is a package keeps its passport in the ledger (arrival rehearsal F11): with none handed in and none in the ledger, the link has no stamp, and the package's own file is not read
  const own = PV.linkProblems(f.pot, reg);
  assert.ok(own.some((x) => /a link with no stamp/.test(x.detail)) && own.every((x) => !/is not visitor's passport/.test(x.detail)), JSON.stringify(own));
  // a ledger copy on disk that is no passport: the one handed in is read, never this one (a read from disk would say it is not visitor's)
  fs.mkdirSync(path.join(f.pot, 'ledger/passports/incoming/visitor'), { recursive: true });
  fs.writeFileSync(path.join(f.pot, 'ledger/passports/incoming/visitor/passport.json'), '{"format":"not a passport"}');
  const fromDisk = PV.linkProblems(f.pot, reg);
  assert.ok(fromDisk.some((x) => /is not visitor's passport|not a passport/.test(x.detail)), `the disk copy reads as a passport: ${JSON.stringify(fromDisk)}`);
  const given = PV.linkProblems(f.pot, reg, { passports: { visitor: { rel: 'ledger/x', passport: accepted() } } });
  assert.ok(given.length && given.every((x) => !/is not visitor's passport/.test(x.detail)), JSON.stringify(given));
  assert.deepEqual(PV.linkProblems(f.pot, reg, { passports: { visitor: { rel: 'ledger/x', error: 'refused' } } }), []);
});

test('certificate verify: an arrival whose body is a package is checked on the ledger copy, never the package passport', (t) => {
  const f = ledgerFixture(t);
  fs.writeFileSync(path.join(f.pot, 'garden.json'), JSON.stringify({ garden: '01M4Z2C0000000000000000000', name: 'host', gardener: 'host-gardener' }));
  fs.writeFileSync(path.join(f.pot, 'agents/registry.json'), JSON.stringify({ agents: [f.entry] }));
  const keys = process.env.PUBLISHED_PACKAGE_TEST_KEYS ?? path.join(HERE, 'bin/keys.mjs');
  const r = spawnSync(process.execPath, [keys, 'certificate', 'verify', '--pot', f.pot, '--for', 'visitor'], { encoding: 'utf8' });
  const out = r.stdout + r.stderr;
  // the fixture's ledger seal is not a real one, so the published keys refuse it; what matters is which file was read
  assert.match(out, /FAIL {2}passport: the accepted passport \(ledger\/passports\/incoming\/visitor\/passport\.json\)/, out);
  assert.doesNotMatch(out, /agents\/visitor\/identity\/passport\.json/, out);
  // an accepted passport that did not check is one finding, the caller's: the link check does not read the package's instead
  assert.doesNotMatch(out, /FAIL {2}carried-from/, out);
});

test("a lineage seal not in the index as on disk is refused", async (t) => {
  const f = lineageFixture(t);
  fs.writeFileSync(path.join(f.pot, LIN_SEAL), ATT_SEAL.replace('}', ',"later":1}'));
  await assert.rejects(checkCarriedLineage(f.pot, f.entry, f.verified, { verifySeal: parentOk }), /seal .* not in the index/);
});


// covenant reports only for the kin it signs for, so the command itself must make sure every
// ledger passport that did not check is a finding, whatever the row's shape
const certVerify = (f, ...extra) => {
  fs.writeFileSync(path.join(f.pot, 'garden.json'), JSON.stringify({ garden: '01M4Z2C0000000000000000000', name: 'host', gardener: 'host-gardener' }));
  fs.writeFileSync(path.join(f.pot, 'agents/registry.json'), JSON.stringify({ agents: [f.entry] }));
  const keys = process.env.PUBLISHED_PACKAGE_TEST_KEYS ?? path.join(HERE, 'bin/keys.mjs');
  const r = spawnSync(process.execPath, [keys, 'certificate', 'verify', '--pot', f.pot, ...extra], { encoding: 'utf8' });
  return { status: r.status, out: r.stdout + r.stderr };
};
const ACC = /FAIL {2}passport: the accepted passport \(ledger\/passports\/incoming\/visitor\/passport\.json\)/;

test('certificate verify: a refused ledger passport is a finding for every row shape, never silence', (t) => {
  for (const shape of [{ shintai: 'shared' }, { noSkill: true }, { origin: true }]) {
    const f = ledgerFixture(t);
    if (shape.shintai) f.entry.shintai = shape.shintai;
    if (shape.origin) f.entry.origin = true;
    if (shape.noSkill) fs.rmSync(path.join(f.body, 'SKILL.md'));
    const r = certVerify(f);
    assert.match(r.out, ACC, JSON.stringify(shape) + r.out);
    assert.notEqual(r.status, 0, r.out);
  }
});

test('certificate verify: a carried-from row whose body is not a package reads its body passport, as before', (t) => {
  const f = ledgerFixture(t);
  fs.rmSync(path.join(f.body, 'MANIFEST.json'));
  const r = certVerify(f, '--for', 'visitor');
  assert.doesNotMatch(r.out, /accepted passport/, r.out);
  assert.match(r.out, /agents\/visitor\/identity\/passport\.json/, r.out);
});

test('certificate verify --for another kin does not ask after this arrival', (t) => {
  const f = ledgerFixture(t);
  const r = certVerify(f, '--for', 'someone-else');
  assert.doesNotMatch(r.out, /ledger\/passports\/incoming\/visitor/, r.out);
});
