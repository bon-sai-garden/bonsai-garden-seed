// ---
// id: 01M6TKFP7KYWB7ZY5D31W59Y7K
// title: seal-write, tested by planting each refusal: one file, sealed as one kin with the garden's own salt, no staging and no hand
// type: script
// tended-by: baisai
// created: 2026-11-07
// updated: 2026-12-07
// ---
//
// test-seal-write.mjs: `keys.mjs seal-write` is the verb a planted garden's MCP calls after a kin's write lands (the runbook's
// *Open*: "an MCP write into a new garden's repo needs that garden's own salt"). It seals ONE file, as ONE kin of the garden
// the pot names, with the key that garden's own salt derives, read from the OS keystore with no prompt. It is not seal-staged:
// nothing is staged, nothing is committed, no passphrase is asked, and the gardener is not at the keyboard.
//
// Every run is in a scratch world (test-support.mjs): BONSAI_GARDEN points at nothing, the salt is THROWAWAY, and it rests in a
// STUB `security` that the run puts first on PATH (the macOS backend's own logic, no real keychain and no prompt possible; the
// opt-in real scratch keychain is test-keys.mjs's case, and the lab rehearsal runs this verb against one). The garden is
// planted by the real arc (keys id .. attest) with `--backends macos-keychain`, so it is not a rehearsal and its custody is os-protected.
//
//   node skills/bonsai-garden-keys/test-seal-write.mjs            every case, then the mutants
//   node skills/bonsai-garden-keys/test-seal-write.mjs --list
//   SEAL_WRITE_SRC_CORE=<a core checkout> node ...                the cases against another core (to watch them fail on one without the verb)
//   --no-mutants                                                  the cases only

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { makeWorld, leaks, fakeKeychain } from './test-support.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = process.env.SEAL_WRITE_SRC_CORE ? path.resolve(process.env.SEAL_WRITE_SRC_CORE) : path.resolve(HERE, '..', '..');
const argv = process.argv.slice(2);
const MUTANTS = !argv.includes('--no-mutants') && !process.env.SEAL_WRITE_SRC_CORE;

const cases = [];
const t = (name, fn) => cases.push({ name, fn });

const W = await makeWorld({ srcCore: SRC, policy: 'refuse', label: 'seal-write' });

// ── the stub `security`: the macOS backend's item store, in a file; the salt only ever on stdin (test-support.mjs) ──────────────
const KCH = fakeKeychain(W.dir);
const { dir: STUB_DIR, store: STORE_FILE } = KCH;
const KENV = KCH.env(W.env.PATH);
const KC = KCH.keychain; // a name the stub keys its items by; no such file is ever made
const store = () => KCH.items();
const argvLog = () => KCH.argvLog();
const STORE = STORE_FILE;

const SEEDED = W.newPot('seeded');
let seedErr = null;
try {
  await W.seedPot(SEEDED, { keychain: KC, env: KENV, attest: false });
} catch (e) {
  seedErr = e.message;
}
const gj = (p) => JSON.parse(fs.readFileSync(path.join(p, 'garden.json'), 'utf8'));
const reg = (p) => JSON.parse(fs.readFileSync(path.join(p, 'agents', 'registry.json'), 'utf8'));
const fpOf = (p, slug) => reg(p).agents.find((a) => a.slug === slug)?.fingerprint;
const MASTER = () => {
  const k = Object.keys(store()).find((x) => x.endsWith('/master-salt'));
  return k ? store()[k] : null;
};

let potN = 0;
function pot() {
  const p = path.join(W.dir, `pot${++potN}`);
  fs.cpSync(SEEDED, p, { recursive: true });
  return p;
}
const ULID_PY = path.join(W.core, 'tools', 'ulid.py');
const newId = () => W.sh('python3', [ULID_PY, 'new']).stdout.trim();
/** A document in the pot, credited to `credit` (or no one), never staged, never committed. */
function doc(p, rel, credit, body = 'a kin wrote this through the garden MCP') {
  const f = path.join(p, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, `---\nid: ${newId()}\ntitle: fixture\ntype: working-state\n${credit ? `tended-by: ${credit}\n` : ''}---\n${body}\n`);
  return f;
}
const sidecarOf = (f) => path.join(path.dirname(f), `.${path.basename(f)}.bonsaisig`);
const sealWrite = (p, as, rel, extra = [], env = KENV) =>
  W.run(['seal-write', '--pot', p, '--as', as, '--backends', 'macos-keychain', '--keychain', KC, ...extra, '--', rel], {
    input: '',
    env,
  });
const SIGN = path.join(W.core, 'skills', 'bonsai-garden-sign', 'bin', 'sign.mjs');
/** The pot's own verdict on `f`, pinned to `fp` as the gardener's pin would. */
const verdict = (p, f, fp) =>
  W.sh('node', [SIGN, 'verify-sidecar', '--file', f, '--keys', 'pot', '--pot', p, '--expect-fp', fp]);
const seal = (f) => (fs.existsSync(sidecarOf(f)) ? JSON.parse(fs.readFileSync(sidecarOf(f), 'utf8')) : null);
const hashOf = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const noSideEffects = (p, f, before) => !fs.existsSync(sidecarOf(f)) && hashOf(f) === before;

t('the world: a garden planted with its salt in the keychain, not a rehearsal, os-protected', () => {
  if (seedErr) return [false, `the arc did not seed: ${seedErr}`];
  const g = gj(SEEDED);
  return [
    g['custody-tier'] === 'os-protected' && g['lab-preview'] === false && /^[0-9a-f]{64}$/.test(MASTER() || ''),
    `tier ${g['custody-tier']}, lab-preview ${g['lab-preview']}, the stub holds the salt ${!!MASTER()}`,
  ];
});

t('a kin writes their own working state: sealed OWNER by that kin, with no staging, no passphrase, one read of custody', () => {
  const p = pot();
  const f = doc(p, 'home/kiko/memory/working-state.md', 'kiko');
  const rel = 'home/kiko/memory/working-state.md';
  const log = path.join(W.dir, `tap-${potN}.log`);
  const r = W.run(['seal-write', '--pot', p, '--as', 'kiko', '--created', '--backends', 'macos-keychain', '--keychain', KC, '--', rel], {
    input: '',
    env: { ...KENV, KEYS_TEST_GET_LOG: log },
  });
  const s = seal(f);
  const v = verdict(p, f, fpOf(p, 'kiko'));
  const reads = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).length : 0;
  return [
    r.code === 0 &&
      s?.signer === 'kiko' &&
      s?.role === 'owner' &&
      s?.custody === 'os-protected' &&
      s?.fingerprint === fpOf(p, 'kiko') &&
      v.code === 0 &&
      /^pot-ok/.test(v.stdout) &&
      reads === 1,
    `exit ${r.code} ${(r.stderr || r.stdout).trim().split('\n')[0]}; seal ${s?.role}/${s?.signer}/${s?.custody}; verifier: ${v.stdout.split('\n')[0]}; custody reads ${reads}`,
  ];
});

t('an edit to a file that credits another kin is held CUSTODIAN, never owner', () => {
  const p = pot();
  const rel = 'home/kiko/memory/ana-note.md';
  const f = doc(p, rel, 'ana');
  const r = sealWrite(p, 'kiko', rel);
  const s = seal(f);
  return [r.code === 0 && s?.role === 'custodian' && s?.signer === 'kiko', `exit ${r.code}; ${s?.role}/${s?.signer}`];
});

t('a request for OWNER on a file the credit gives to another kin is refused, nothing sealed', () => {
  const p = pot();
  const rel = 'home/kiko/memory/ana-note2.md';
  const f = doc(p, rel, 'ana');
  const before = hashOf(f);
  const r = sealWrite(p, 'kiko', rel, ['--role', 'owner']);
  return [r.code === 2 && /owner/.test(r.stderr) && noSideEffects(p, f, before), `exit ${r.code}: ${r.stderr.trim().split('\n')[0]}`];
});

t('an uncredited file that this write did not create is custodian (an edit is not authorship)', () => {
  const p = pot();
  const rel = 'home/kiko/misc/loose.md';
  const f = doc(p, rel, null);
  const r = sealWrite(p, 'kiko', rel);
  return [r.code === 0 && seal(f)?.role === 'custodian', `exit ${r.code}; ${seal(f)?.role}`];
});

t("the first seal of a file that credits nobody: custodian in another kin's folder, owner in a folder that is no kin's", () => {
  const p = pot();
  const [f, g] = [doc(p, 'home/kiko/misc/hers.md', null), doc(p, 'agents/shared/ours.md', null)];
  const a = sealWrite(p, 'bonsai-shin', 'home/kiko/misc/hers.md', ['--created']);
  const b = sealWrite(p, 'bonsai-shin', 'agents/shared/ours.md', ['--created']);
  return [a.code === 0 && b.code === 0 && seal(f)?.role === 'custodian' && seal(g)?.role === 'owner', `exit ${a.code} ${b.code}; ${seal(f)?.role} ${seal(g)?.role}; ${(a.stdout + a.stderr).trim().split('\n').at(-1).slice(0, 140)}`];
});

t("an owner seal the guardian put on a kin's file by an older rule: the guardian corrects it to custodian while it still holds", () => {
  const p = pot();
  const rel = 'home/kiko/misc/old.md';
  const f = doc(p, rel, null);
  const file = path.join(p, 'agents', 'registry.json');
  const was = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, JSON.stringify({ ...JSON.parse(was), agents: JSON.parse(was).agents.filter((a) => a.slug !== 'kiko') })); // the older rule asked no folder
  sealWrite(p, 'bonsai-shin', rel, ['--created']);
  fs.writeFileSync(file, was);
  const old = seal(f)?.role;
  const r = sealWrite(p, 'bonsai-shin', rel, ['--role', 'custodian']);
  return [old === 'owner' && r.code === 0 && seal(f)?.role === 'custodian' && seal(f)?.signer === 'bonsai-shin', `${old}, then exit ${r.code}; ${seal(f)?.role}`];
});

t('a seal can be asked for CUSTODIAN where the credit would give owner (the shared-shintai exception)', () => {
  const p = pot();
  const rel = 'home/kiko/memory/n.md';
  const f = doc(p, rel, 'kiko');
  const r = sealWrite(p, 'kiko', rel, ['--role', 'custodian']);
  return [r.code === 0 && seal(f)?.role === 'custodian', `exit ${r.code}; ${seal(f)?.role}`];
});

for (const [who, why] of [
  ['ana', 'the gardener: his seals are made by his hand at his terminal'],
  ['marta', "the garden's root: the master password speaks for it, never a service"],
  ['bonsai', "Bonsai's key is the origin's and nobody in this garden holds it"],
  ['nobody', 'a slug the registry does not list'],
]) {
  t(`refused: sealing as ${who} (${why})`, () => {
    const p = pot();
    const rel = 'home/kiko/memory/x.md';
    const f = doc(p, rel, who);
    const before = hashOf(f);
    const r = sealWrite(p, who, rel);
    return [r.code === 2 && noSideEffects(p, f, before), `exit ${r.code}: ${r.stderr.trim().split('\n')[0]}`];
  });
}

t('refused: two paths, a sidecar, a path outside the pot, a path under .git, a directory', () => {
  const p = pot();
  const f = doc(p, 'home/kiko/memory/a.md', 'kiko');
  const two = W.run(['seal-write', '--pot', p, '--as', 'kiko', '--backends', 'macos-keychain', '--keychain', KC, '--', 'home/kiko/memory/a.md', 'home/kiko/memory/b.md'], { input: '', env: KENV });
  const outside = path.join(W.dir, 'outside.md');
  fs.writeFileSync(outside, `---\nid: ${newId()}\ntended-by: kiko\n---\nx\n`);
  const out = sealWrite(p, 'kiko', outside);
  fs.mkdirSync(path.join(p, '.git', 'x'), { recursive: true });
  fs.writeFileSync(path.join(p, '.git', 'x', 'y.md'), `---\nid: ${newId()}\ntended-by: kiko\n---\nx\n`);
  const git = sealWrite(p, 'kiko', '.git/x/y.md');
  doc(p, 'home/kiko/memory/s.md', 'kiko');
  sealWrite(p, 'kiko', 'home/kiko/memory/s.md', ['--created']); // so that there is a seal to name
  const side = sealWrite(p, 'kiko', 'home/kiko/memory/.s.md.bonsaisig');
  const dir = sealWrite(p, 'kiko', 'home/kiko/memory');
  const says = (r, re) => r.code === 2 && re.test(r.stderr);
  return [
    two.code === 64 &&
      says(out, /outside this pot/) &&
      says(git, /inside \.git/) &&
      says(side, /a seal is not sealed/) &&
      says(dir, /not a regular file/) &&
      !fs.existsSync(sidecarOf(f)) &&
      !fs.existsSync(sidecarOf(outside)),
    `two ${two.code}, outside ${out.code}, .git ${git.code}, sidecar ${side.code}, dir ${dir.code} (each by its own words)`,
  ];
});

t("custody that a service cannot open is refused by name, never tried: 1Password's tier and the passphrase file's", () => {
  const out = [];
  for (const tier of ['vault-cli', 'software-fallback']) {
    const p = pot();
    const g = gj(p);
    g['custody-tier'] = tier;
    fs.writeFileSync(path.join(p, 'garden.json'), `${JSON.stringify(g, null, 2)}\n`);
    const rel = 'home/kiko/memory/c.md';
    const f = doc(p, rel, 'kiko');
    const before = hashOf(f);
    const log = path.join(W.dir, `tier-${tier}.log`);
    const r = W.run(['seal-write', '--pot', p, '--as', 'kiko', '--backends', 'macos-keychain', '--keychain', KC, '--', rel], { input: '', env: { ...KENV, KEYS_TEST_GET_LOG: log } });
    out.push([tier, r.code, noSideEffects(p, f, before), !fs.existsSync(log), r.stderr.trim().split('\n')[0]]);
  }
  return [
    out.every(([, c, clean, untouched]) => c === 2 && clean && untouched),
    out.map(([tier, c, , untouched, why]) => `${tier}: exit ${c}, custody opened ${!untouched}: ${why}`).join(' | '),
  ];
});

t("a salt that is not this garden's: halt, nothing sealed (the registry's fingerprint is the check)", () => {
  const p = pot();
  const k = Object.keys(store()).find((x) => x.endsWith('/master-salt'));
  const st = store();
  const other = path.join(W.dir, 'other.keychain-db');
  st[k.replace(KC, other)] = crypto.randomBytes(32).toString('hex'); // a throwaway salt under the same item name, in another keychain
  fs.writeFileSync(STORE, JSON.stringify(st));
  const rel = 'home/kiko/memory/d.md';
  const f = doc(p, rel, 'kiko');
  const before = hashOf(f);
  const r = W.run(['seal-write', '--pot', p, '--as', 'kiko', '--backends', 'macos-keychain', '--keychain', other, '--', rel], { input: '', env: KENV });
  return [r.code === 3 && noSideEffects(p, f, before), `exit ${r.code}: ${r.stderr.trim().split('\n')[0]}`];
});

t('custody that does not answer: halt, nothing sealed', () => {
  const p = pot();
  const rel = 'home/kiko/memory/e.md';
  const f = doc(p, rel, 'kiko');
  const before = hashOf(f);
  const r = W.run(['seal-write', '--pot', p, '--as', 'kiko', '--backends', 'macos-keychain', '--keychain', '/nonexistent/none.keychain-db', '--', rel], { input: '', env: KENV });
  return [r.code === 3 && noSideEffects(p, f, before), `exit ${r.code}: ${r.stderr.trim().split('\n')[0]}`];
});

t("a key that is not the kin's own in the registry: halt, nothing sealed (a registry edited to name another key)", () => {
  const p = pot();
  const r0 = reg(p);
  r0.agents.find((a) => a.slug === 'kiko').fingerprint = 'a'.repeat(32);
  fs.writeFileSync(path.join(p, 'agents', 'registry.json'), `${JSON.stringify(r0, null, 2)}\n`);
  const rel = 'home/kiko/memory/f.md';
  const f = doc(p, rel, 'kiko');
  const before = hashOf(f);
  const r = sealWrite(p, 'kiko', rel);
  return [r.code === 3 && noSideEffects(p, f, before), `exit ${r.code}: ${r.stderr.trim().split('\n')[0]}`];
});

t('a second write to the same file seals the new bytes, and the old seal does not survive', () => {
  const p = pot();
  const rel = 'home/kiko/memory/g.md';
  const f = doc(p, rel, 'kiko');
  sealWrite(p, 'kiko', rel, ['--created']);
  const first = seal(f);
  fs.appendFileSync(f, 'a second line, written later\n');
  const stale = verdict(p, f, fpOf(p, 'kiko'));
  const r = sealWrite(p, 'kiko', rel);
  const second = seal(f);
  const v = verdict(p, f, fpOf(p, 'kiko'));
  return [
    stale.code !== 0 && /hash-mismatch/.test(stale.stdout + stale.stderr) && r.code === 0 && second['file-hash'] !== first['file-hash'] && v.code === 0,
    `stale: ${stale.stdout.split('\n')[0]}; resealed exit ${r.code}; verdict ${v.stdout.split('\n')[0]}`,
  ];
});

t('the master salt is nowhere: not on any argv, not in any output, not in any file the runs wrote', () => {
  const p = pot();
  const rel = 'home/kiko/memory/leak.md';
  doc(p, rel, 'kiko');
  sealWrite(p, 'kiko', rel, ['--created']); // a write of this row's own, so a leak in the verb is in the log it reads
  const m = MASTER();
  const hits = leaks(W, [Buffer.from(m)], { skip: [STORE] });
  return [!argvLog().includes(m) && hits.length === 0, `argv ${argvLog().includes(m)}; found in: ${hits.join(', ') || 'nowhere'}`];
});

t('no passphrase is asked: a run with no stdin and no terminal finishes (the service cannot answer a prompt)', () => {
  const p = pot();
  const rel = 'home/kiko/memory/h.md';
  const f = doc(p, rel, 'kiko');
  const r = W.run(['seal-write', '--pot', p, '--as', 'kiko', '--created', '--backends', 'macos-keychain', '--keychain', KC, '--', rel], { input: '', env: KENV });
  return [r.code === 0 && seal(f)?.signer === 'kiko', `exit ${r.code}`];
});

t('--created is the caller\'s word, checked where the verb can: a file already in HEAD was not created by this write', () => {
  const p = pot();
  const rel = 'home/kiko/memory/committed.md';
  const f = doc(p, rel, null); // credits no one: --created is what would turn custodian into owner
  W.sh('git', ['-C', p, 'add', '--', rel]);
  const c = W.sh('git', ['-C', p, 'commit', '-q', '-m', 'a file that is in HEAD']);
  const before = hashOf(f);
  const lie = sealWrite(p, 'kiko', rel, ['--created']);
  const honest = sealWrite(p, 'kiko', rel);
  return [
    c.code === 0 && lie.code === 2 && /already in HEAD/.test(lie.stderr) && honest.code === 0 && seal(f)?.role === 'custodian',
    `commit ${c.code}; --created: exit ${lie.code} ${lie.stderr.trim().split('\n')[0].slice(0, 90)}; without it: exit ${honest.code}, ${seal(f)?.role}; untouched by the lie: ${before === hashOf(f)}`,
  ];
});

t('a kin whose registry row carries origin (the passport\'s kept-key case, beside a carried-from row) is refused as the origin\'s own, though the kin is a shin', () => {
  const p = pot();
  const r0 = reg(p);
  const e = r0.agents.find((a) => a.slug === 'kiko');
  e.origin = true;
  e['carried-from'] = { root: 'f'.repeat(32), fingerprint: e.fingerprint, exit: 'a'.repeat(64), residence: 'both' };
  fs.writeFileSync(path.join(p, 'agents', 'registry.json'), `${JSON.stringify(r0, null, 2)}\n`);
  const rel = 'home/kiko/memory/origin.md';
  const f = doc(p, rel, 'kiko');
  const before = hashOf(f);
  const r = sealWrite(p, 'kiko', rel);
  return [r.code === 2 && /origin/.test(r.stderr) && noSideEffects(p, f, before), `exit ${r.code}: ${r.stderr.trim().split('\n')[0]}`];
});

t('the file changes between the role being read and the seal (a second writer): halt, and the answer says the seal covers other bytes', () => {
  const p = pot();
  const rel = 'home/kiko/memory/race.md';
  const f = doc(p, rel, 'kiko');
  // the stub appends a line to the file at the custody read, which is after the role was computed and before the seal hashes
  const r = W.run(['seal-write', '--pot', p, '--as', 'kiko', '--created', '--backends', 'macos-keychain', '--keychain', KC, '--', rel], {
    input: '',
    env: { ...KENV, FAKE_SECURITY_TOUCH: f },
  });
  return [
    r.code === 3 && /changed between the role/.test(r.stderr) && !fs.existsSync(sidecarOf(f)),
    `exit ${r.code}: ${r.stderr.trim().split('\n')[0].slice(0, 120)}; the seal this call wrote is gone: ${!fs.existsSync(sidecarOf(f))}`,
  ];
});

t('the same race on a file that had a seal: the earlier seal is put back byte for byte, not left replaced', () => {
  const p = pot();
  const rel = 'home/kiko/memory/race2.md';
  const f = doc(p, rel, 'kiko');
  const first = sealWrite(p, 'kiko', rel, ['--created']);
  const earlier = fs.readFileSync(sidecarOf(f));
  const r = W.run(['seal-write', '--pot', p, '--as', 'kiko', '--backends', 'macos-keychain', '--keychain', KC, '--', rel], {
    input: '',
    env: { ...KENV, FAKE_SECURITY_TOUCH: f },
  });
  return [
    first.code === 0 && r.code === 3 && fs.existsSync(sidecarOf(f)) && fs.readFileSync(sidecarOf(f)).equals(earlier),
    `first ${first.code}; raced: exit ${r.code}; the earlier seal stands unchanged: ${fs.existsSync(sidecarOf(f)) && fs.readFileSync(sidecarOf(f)).equals(earlier)}`,
  ];
});

/** The pot's own key file for kiko damaged so that a seal made with the garden's salt does not verify under it. `loud`: leave the stored
 *  fingerprint beside it, so that reading the key THROWS (the verifier's own check); else remove that file, so the verdict is a status. */
function damageKey(p, loud) {
  const d = path.join(p, 'agents', 'kiko', 'identity');
  const good = fs.readFileSync(path.join(d, 'kiko-public-key.bin'));
  const fpf = path.join(d, 'kiko-fingerprint.txt');
  const fpText = fs.existsSync(fpf) ? fs.readFileSync(fpf) : null;
  fs.writeFileSync(path.join(d, 'kiko-public-key.bin'), crypto.randomBytes(32));
  if (!loud && fpText) fs.rmSync(fpf);
  return () => {
    fs.writeFileSync(path.join(d, 'kiko-public-key.bin'), good);
    if (fpText) fs.writeFileSync(fpf, fpText);
  };
}

t('a seal that does not verify after it is written (a verdict that is not ok): halt, and nothing the call wrote is left', () => {
  const p = pot();
  const rel = 'home/kiko/memory/noverify.md';
  const f = doc(p, rel, 'kiko');
  damageKey(p, false);
  const r = sealWrite(p, 'kiko', rel, ['--created']);
  return [
    r.code === 3 && /does not verify/.test(r.stderr) && !fs.existsSync(sidecarOf(f)),
    `exit ${r.code}: ${r.stderr.trim().split('\n')[0].slice(0, 110)}; no seal left: ${!fs.existsSync(sidecarOf(f))}`,
  ];
});

t('the same, on a file that had a seal that verified: the earlier seal is put back byte for byte, not replaced by one that does not verify', () => {
  const p = pot();
  const rel = 'home/kiko/memory/noverify2.md';
  const f = doc(p, rel, 'kiko');
  const first = sealWrite(p, 'kiko', rel, ['--created']);
  const earlier = fs.readFileSync(sidecarOf(f));
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1100); // a seal carries its second: a new one must differ from the earlier to be told apart
  const restore = damageKey(p, false);
  const r = sealWrite(p, 'kiko', rel);
  const stands = fs.existsSync(sidecarOf(f)) && fs.readFileSync(sidecarOf(f)).equals(earlier);
  restore();
  return [first.code === 0 && r.code === 3 && stands, `first ${first.code}; second: exit ${r.code}; the earlier seal stands unchanged: ${stands}`];
});

t('a seal that could not even be checked (the verifier throws on the pot\'s key file): halt, and nothing the call wrote is left', () => {
  const p = pot();
  const rel = 'home/kiko/memory/throws.md';
  const f = doc(p, rel, 'kiko');
  damageKey(p, true);
  const r = sealWrite(p, 'kiko', rel, ['--created']);
  return [r.code === 3 && !fs.existsSync(sidecarOf(f)), `exit ${r.code}: ${r.stderr.trim().split('\n')[0].slice(0, 110)}; no seal left: ${!fs.existsSync(sidecarOf(f))}`];
});

t('the withdrawal itself failing (a filesystem error, planted in the world\'s copy) is said alongside the error that started it, not instead of it', () => {
  const original = fs.readFileSync(KEYS_COPY, 'utf8');
  const anchor = '    if (prior !== mine) fs.rmSync(mine, { force: true });\n';
  if (original.split(anchor).length !== 2) return [false, 'the withdrawal\'s anchor is not in the verb exactly once: update the row'];
  fs.writeFileSync(KEYS_COPY, original.replace(anchor, "    if (prior !== mine) throw new Error('disk full (planted)');\n"));
  try {
    const p = pot();
    const rel = 'home/kiko/memory/two-errors.md';
    const f = doc(p, rel, 'kiko');
    const r = W.run(['seal-write', '--pot', p, '--as', 'kiko', '--created', '--backends', 'macos-keychain', '--keychain', KC, '--', rel], {
      input: '',
      env: { ...KENV, FAKE_SECURITY_TOUCH: f },
    });
    return [
      r.code === 3 && /changed between the role/.test(r.stderr) && /disk full \(planted\)/.test(r.stderr),
      `exit ${r.code}: ${r.stderr.trim().split('\n')[0].slice(0, 200)}`,
    ];
  } finally {
    fs.writeFileSync(KEYS_COPY, original);
  }
});

// ── the mutants: each guard broken in the world's own copy of the verb, and the row that watches it must go red ────────────
// (A guard is not trusted until it has been watched to fail.) The copy is the world's, never the checkout's. One mutant breaks one
// guard; where two guards watch one rule (the salt's root, the kin's key), the mutant breaks both, since a second guard would
// otherwise hide the first (the lesson of the builder's M-TDL4 rows).
const KEYS_COPY = path.join(W.core, 'skills', 'bonsai-garden-keys', 'bin', 'keys.mjs');
const MUTANTS_LIST = [
  ['M-SW17 whose folder it is is not asked at a first seal', '|| heldFor(text, rel, slug, reg, pot) ?', '?', ['the first seal of a file that credits nobody']],
  ['M-SW2 the origin refusal gone (isolated now: the row plants origin on a shin)', "if (entry.origin)\n    throw refuse(`${slug}'s key is the origin's, and no one in this garden holds it; nothing written`);", '', ['an origin-flagged kin', 'a kin whose registry row carries origin']],
  ['M-SW11 --created believed for a file already in HEAD', "if (f.created && gitIn(pot, ['cat-file', '-e', `HEAD:${rel}`]).status === 0)", 'if (false)', ['already in HEAD']],
  ['M-SW13 no rollback at all: a halt leaves the seal it wrote', "      withdraw();\n    } catch (we) {", "      // no rollback\n    } catch (we) {", ['the file changes between the role', 'the same race on a file that had a seal', 'a seal that does not verify after it is written', 'the same, on a file that had a seal that verified', 'a seal that could not even be checked']],
  ['M-SW14 the earlier seal is not put back (a halt leaves the new seal over it)', "    if (priorBytes !== null) fs.writeFileSync(prior, priorBytes);\n", "    if (false) fs.writeFileSync(prior, priorBytes);\n", ['the same race on a file that had a seal', 'the same, on a file that had a seal that verified']],
  ['M-SW15 the new seal is not removed where nothing stood before', "    if (prior !== mine) fs.rmSync(mine, { force: true });\n", "    if (prior !== mine && false) fs.rmSync(mine, { force: true });\n", ['the file changes between the role', 'a seal that does not verify after it is written', 'a seal that could not even be checked']],
  ['M-SW16 the withdrawal\'s own error hides the one that started it', "    } catch (we) {\n      throw halt(", "    } catch (we) {\n      throw we;\n      throw halt(", ['the withdrawal itself failing']],
  ['M-SW12 the seal\'s hash is not held to the bytes the role was read from', "if (JSON.parse(fs.readFileSync(side, 'utf8'))['file-hash'] !== crypto.createHash('blake2b512').update(bytes).digest('hex'))", 'if (false)', ['the file changes between the role']],
  ['M-SW1 no kin-only gate (the root, the gardener, a non-shin)', "if (slug === g.name || slug === g.gardener || !SERVICE_SEALS.has(entry.type))", 'if (false)', ['sealing as ana', 'sealing as marta']],
  ['M-SW3 the role is the caller\'s word', "if (f.role === 'owner' && computed !== 'owner')", 'if (false)', ['a request for OWNER']],
  ['M-SW4 the custody-tier gate gone (a service tries 1Password and the passphrase file)', "if (tier !== 'os-protected')", 'if (false)', ["custody that a service cannot open"]],
  ['M-SW5 neither the salt\'s root, nor the kin\'s key, nor the seal\'s verification afterwards (three guards on one rule)', "if (keyOf(hex, rootSalt(g.garden)).fingerprint !== g['root-fingerprint'])\n      throw halt(`custody (${backend})", 'if (false)\n      throw halt(`custody (${backend})', ["a salt that is not this garden's", "a key that is not the kin's own"], ["if (keyOf(hex, salt).fingerprint !== entry.fingerprint)\n      throw halt(\n        `${slug}'s key from this garden's salt is not the fingerprint the registry records; stopping, nothing sealed`", "if (false)\n      throw halt(\n        `${slug}'s key from this garden's salt is not the fingerprint the registry records; stopping, nothing sealed`"], ["    if (!after.ok)\n      throw halt(", "    if (false)\n      throw halt("]],
  ['M-SW6 a path outside the pot', "if (rel.startsWith('..') || path.isAbsolute(rel)) throw refuse(`${raw}: outside this pot", "if (false) throw refuse(`${raw}: outside this pot", ['two paths, a sidecar']],
  ['M-SW7 a path under .git', "if (rel === '.git' || rel.startsWith('.git/'))", 'if (false)', ['two paths, a sidecar']],
  ['M-SW8 a seal sealed', 'if (isSidecar(rel)) throw refuse(`${rel}: a seal is not sealed', 'if (false) throw refuse(`${rel}: a seal is not sealed', ['two paths, a sidecar']],
  ['M-SW9 the seal is signed under another kin\'s name', 'sealWith(hex, salt, slug, abs, { custody: tier, role })', "sealWith(hex, salt, 'ana', abs, { custody: tier, role })", ['a kin writes their own working state']],
  ['M-SW10 the salt echoed to an output', 'ctx.all[backend].get(g.garden)', "(async () => { const h = await ctx.all[backend].get(g.garden); console.log('debug ' + h); return h; })()", ['the master salt is nowhere']],
];
const mutantResults = [];
async function runMutants() {
  const original = fs.readFileSync(KEYS_COPY, 'utf8');
  for (const [name, find, repl, rows, ...more] of MUTANTS_LIST) {
    let mutated = original;
    const swaps = [[find, repl], ...more];
    let anchored = true;
    for (const [a, b] of swaps) {
      if (original.split(a).length !== 2) anchored = false;
      mutated = mutated.replace(a, b);
    }
    if (!anchored) {
      mutantResults.push([name, false, 'its anchor is not in the verb exactly once: update the mutant']);
      continue;
    }
    fs.writeFileSync(KEYS_COPY, mutated);
    // a mutant that does not even parse would turn every row red for the wrong reason
    const parses = spawnSync(process.execPath, ['--check', KEYS_COPY], { encoding: 'utf8' });
    if (parses.status !== 0) {
      fs.writeFileSync(KEYS_COPY, original);
      mutantResults.push([name, false, 'the mutated verb does not parse: update the mutant']);
      continue;
    }
    try {
      const reds = [];
      for (const c of cases.filter((x) => rows.some((r) => x.name.includes(r)))) {
        let ok;
        try {
          [ok] = await c.fn();
        } catch {
          ok = false;
        }
        if (!ok) reds.push(c.name.slice(0, 48));
      }
      mutantResults.push([name, reds.length > 0, reds.length ? `red: ${reds.join(' | ')}` : 'the rows that watch it all passed: the guard is not watched']);
    } finally {
      fs.writeFileSync(KEYS_COPY, original);
    }
  }
}

// ── run ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
if (argv.includes('--list')) {
  for (const c of cases) console.log(c.name);
  process.exit(0);
}
let pass = 0;
const failed = [];
for (const c of cases) {
  let ok, detail;
  try {
    [ok, detail] = await c.fn();
  } catch (e) {
    ok = false;
    detail = `threw: ${String(e.message).split('\n')[0]}`;
  }
  if (ok) pass++;
  else failed.push(c.name);
  console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${c.name}${detail ? ` — ${detail}` : ''}`);
}
console.log(`\n${pass}/${cases.length} pass${failed.length ? `; failed: ${failed.length}` : ''}`);
if (MUTANTS && !failed.length) await runMutants();
let missed = 0;
for (const [name, caught, detail] of mutantResults) {
  if (!caught) missed++;
  console.log(`  [${caught ? 'CAUGHT' : 'MISSED'}] ${name} — ${detail}`);
}
if (MUTANTS) console.log(`${mutantResults.length - missed}/${mutantResults.length} mutants caught`);
process.exit(failed.length || missed ? 1 : 0);
