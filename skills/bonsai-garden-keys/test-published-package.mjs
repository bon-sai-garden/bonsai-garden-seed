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
const { packageEntryFor, verifyRegisteredPackage, checkPackageIndex, checkAcceptedPassport } = await import(LIB);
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
    [accepted({ slug: 'other' }), /names other/],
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
