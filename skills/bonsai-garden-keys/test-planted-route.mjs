// ---
// id: 01M97NDEVDDTHW8BATGEMM0RDY
// title: the planted-garden seal route, tested by planting each refusal: the closed list, the gate route of seal-write and seal-staged, and the verbs that stop
// type: script
// tended-by: baisai
// created: 2026-12-07
// updated: 2026-12-21
// ---
//
// test-planted-route.mjs: a CLOSED garden is one whose Keychain item trusts its own signing gate and nothing else. Core learns
// that from a root-owned list at a fixed path (lib/closed-gardens.mjs), and then never reads the salt: `seal-write` and
// `seal-staged` ask the gate, and every other verb that would read the salt stops by name (the trust reader, 7 Dec 2026,
// musts 4 to 6).
//
// Every run is in a scratch world (test-support.mjs): a STUB `security` first on PATH, a THROWAWAY salt, a throwaway HOME, and a
// STAND-IN GATE written by this file (core alone is enough: the real gate is the runtime's). The list's path has no override:
// the checker is handed another path and another lstat as ARGUMENTS, and the binary is handed them in process (deps), by an
// entry file this suite writes. Nothing here writes /Library or a real home.
//
//   node skills/bonsai-garden-keys/test-planted-route.mjs               every case, then the mutants
//   node skills/bonsai-garden-keys/test-planted-route.mjs --no-mutants

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { makeWorld, fakeKeychain, leaks } from './test-support.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, '..', '..');
const MUTANTS = !process.argv.includes('--no-mutants');

const cases = [];
const t = (name, fn) => cases.push({ name, fn });

const W = await makeWorld({ srcCore: SRC, policy: 'refuse', label: 'planted-route' });
const KCH = fakeKeychain(W.dir);
const KENV = KCH.env(W.env.PATH);
const KC = KCH.keychain;
const BK = ['--backends', 'macos-keychain', '--keychain', KC];

const SEEDED = W.newPot('seeded');
await W.seedPot(SEEDED, { keychain: KC, env: KENV, attest: false });
const gj = (p) => JSON.parse(fs.readFileSync(path.join(p, 'garden.json'), 'utf8'));
const reg = (p) => JSON.parse(fs.readFileSync(path.join(p, 'agents', 'registry.json'), 'utf8'));
const fpOf = (p, slug) => reg(p).agents.find((a) => a.slug === slug)?.fingerprint;
const GARDEN = gj(SEEDED).garden;
const MASTER = KCH.items()[Object.keys(KCH.items()).find((k) => k.endsWith('/master-salt'))];

// ── the stand-in gate: what the runtime's planted gate does for these three verbs, and a log of every call ─────────────────────
const GDIR = path.join(W.dir, 'standin');
fs.mkdirSync(GDIR, { recursive: true });
const GATE = path.join(GDIR, 'bonsai-gate');
const GLOG = path.join(GDIR, 'calls.log');
const GMODE = path.join(GDIR, 'mode');
const DERIVE = path.join(W.core, 'skills', 'bonsai-garden-sign', 'lib', 'derive-key.mjs');
fs.writeFileSync(path.join(GDIR, 'master'), MASTER, { mode: 0o600 });
const standin = (log, tag) => `#!${process.execPath}
// A STAND-IN GATE (test-planted-route.mjs), never a real one
const fs = require('node:fs'), crypto = require('node:crypto');
(async () => {
  const a = process.argv.slice(2);
  fs.appendFileSync(${JSON.stringify(log)}, ${JSON.stringify(tag)} + JSON.stringify(a) + '\\n');
  const D = await import(${JSON.stringify(pathToFileURL(DERIVE).href)});
  const mode = fs.existsSync(${JSON.stringify(GMODE)}) ? fs.readFileSync(${JSON.stringify(GMODE)}, 'utf8') : 'ok';
  const opt = (n) => a[a.indexOf(n) + 1];
  if (a[0] === 'persons') {
    console.log('injected: true');
    if (mode !== 'origin-gate') console.log('built-for: ' + (mode === 'other-garden' ? '01ARZ3NDEKTSV4RRFFQ69G5FAV' : ${JSON.stringify(GARDEN)}));
    return;
  }
  if (mode === 'refuse') { process.stderr.write('bonsai-gate: gar did not confirm; not signing\\n'); process.exit(4); }
  const master = fs.readFileSync(${JSON.stringify(path.join(GDIR, 'master'))}, 'utf8');
  const salt = opt('--signing-salt');
  const pub = Buffer.from(D.derivePublicKey(master, salt).publicKeyHex, 'hex');
  if (a[0] === 'fingerprint') {
    if (mode.startsWith('early:')) {
      const [, repo, rel] = mode.split(':');
      fs.appendFileSync(repo + '/' + rel, 'staged by another\\n');
      require('node:child_process').execFileSync('git', ['-C', repo, 'add', '--', rel]);
    }
    console.log(mode === 'wrong-fp' ? 'a'.repeat(32) : crypto.createHash('sha256').update(pub).digest('hex').slice(0, 32));
    return;
  }
  if (a[0] === 'sign') {
    const payload = fs.readFileSync(0);
    // what happens on the host while the person looks at the prompt
    if (mode.startsWith('index:')) {
      // another seat stages other bytes and puts the working file back: only the index shows it
      const [, repo, rel] = mode.split(':');
      const was = fs.readFileSync(repo + '/' + rel);
      fs.appendFileSync(repo + '/' + rel, 'staged by another\\n');
      require('node:child_process').execFileSync('git', ['-C', repo, 'add', '--', rel]);
      fs.writeFileSync(repo + '/' + rel, was);
    }
    if (mode.startsWith('swap:')) {
      // the later file is edited AND sealed by another
      const [, f, from] = mode.split(':');
      fs.copyFileSync(from + '/body', f);
      fs.copyFileSync(from + '/seal', require('node:path').join(require('node:path').dirname(f), '.' + require('node:path').basename(f) + '.bonsaisig'));
    }
    if (mode.startsWith('link:')) {
      const [, f, to] = mode.split(':');
      fs.copyFileSync(f, to);
      fs.rmSync(f);
      fs.symlinkSync(to, f);
    }
    if (/^(edit|add):/.test(mode)) {
      const [what, repo, rel] = mode.split(':');
      fs.appendFileSync(repo + '/' + rel, 'edited while asked\\n');
      if (what === 'add') require('node:child_process').execFileSync('git', ['-C', repo, 'add', '--', rel]);
    }
    if (mode === 'refuse-second') {
      if (fs.existsSync(${JSON.stringify(GMODE)} + '.once')) { process.stderr.write('bonsai-gate: gar did not confirm; not signing\\n'); process.exit(4); }
      fs.writeFileSync(${JSON.stringify(GMODE)} + '.once', '1');
    }
    const sig = D.signData(master, mode === 'other-key' ? salt + 'x' : salt, mode === 'other-bytes' ? Buffer.concat([payload, Buffer.from('x')]) : payload);
    console.log(sig.toString('base64'));
    return;
  }
  process.exit(2);
})();
`;
fs.writeFileSync(GATE, standin(GLOG, ''), { mode: 0o755 });
const EVIL = path.join(GDIR, 'evil-gate');
const ELOG = path.join(GDIR, 'evil.log');
fs.writeFileSync(EVIL, standin(ELOG, 'EVIL '), { mode: 0o755 });
const calls = () => (fs.existsSync(GLOG) ? fs.readFileSync(GLOG, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
const gateMode = (m) => {
  fs.rmSync(`${GMODE}.once`, { force: true });
  return m === 'ok' ? fs.rmSync(GMODE, { force: true }) : fs.writeFileSync(GMODE, m);
};

// ── the lists, and the entry that hands the binary another list in process ─────────────────────────────────────────────────────
const CHECKER = path.join(W.core, 'skills', 'bonsai-garden-keys', 'lib', 'closed-gardens.mjs');
const LDIR = path.join(fs.realpathSync(W.dir), 'lists');
fs.mkdirSync(LDIR, { recursive: true });
const listDoc = (gardens) => `${JSON.stringify({ format: 'bonsai-garden-closed-gardens/1', gardens })}\n`;
const writeList = (name, text) => {
  const f = path.join(LDIR, name);
  fs.writeFileSync(f, text, { mode: 0o644 });
  return f;
};
const CLOSED = writeList('closed.json', listDoc([GARDEN]));
const OPEN_LIST = writeList('other.json', listDoc(['01ARZ3NDEKTSV4RRFFQ69G5FAV']));
const BROKEN = writeList('broken.json', '{"format": "bonsai-garden-closed-gardens/1", "gardens": [');
/** Real lstat, with the owner said to be root and the group and other write bits cleared: the shape of a list root wrote. */
const asRootSrc = '(p) => { const s = fs.lstatSync(p); s.uid = 0; s.mode &= ~0o022; return s; }';
const asRoot = (p) => {
  const s = fs.lstatSync(p);
  s.uid = 0;
  s.mode &= ~0o022;
  return s;
};

let entryN = 0;
/** An entry: the binary's cli() with `closedList` and the gate handed to it in process. `list: null` is the real, fixed path. */
function entry({ list = CLOSED, gate = GATE, lstat = asRootSrc } = {}) {
  const f = path.join(W.dir, `entry-closed-${++entryN}.mjs`);
  const keys = pathToFileURL(path.join(W.core, 'skills', 'bonsai-garden-keys', 'bin', 'keys.mjs')).href;
  fs.writeFileSync(
    f,
    `import fs from 'node:fs';
import { cli } from ${JSON.stringify(keys)};
${list ? `import { isClosed } from ${JSON.stringify(pathToFileURL(CHECKER).href)};` : ''}
const deps = {};
${list ? `deps.closedList = (g) => isClosed(g, { file: ${JSON.stringify(list)}, lstat: ${lstat} });` : 'deps.closedList = () => true;'}
${gate ? `deps.gate = { bin: ${JSON.stringify(gate)} };` : ''}
await cli(process.argv.slice(2), deps);
`,
  );
  return f;
}
const via = (e, args, env = {}) => W.sh(process.execPath, [e, ...args], { input: '', env: { ...KENV, ...env } });

let potN = 0;
function pot() {
  const p = path.join(W.dir, `pot${++potN}`);
  fs.cpSync(SEEDED, p, { recursive: true });
  return p;
}
const ULID_PY = path.join(W.core, 'tools', 'ulid.py');
const newId = () => W.sh('python3', [ULID_PY, 'new']).stdout.trim();
function doc(p, rel, credit) {
  const f = path.join(p, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, `---\nid: ${newId()}\ntitle: fixture\ntype: working-state\ntended-by: ${credit}\n---\nwritten\n`);
  return f;
}
const sidecarOf = (f) => path.join(path.dirname(f), `.${path.basename(f)}.bonsaisig`);
const seal = (f) => (fs.existsSync(sidecarOf(f)) ? JSON.parse(fs.readFileSync(sidecarOf(f), 'utf8')) : null);
const SIGN = path.join(W.core, 'skills', 'bonsai-garden-sign', 'bin', 'sign.mjs');
const verdict = (p, f, fp) => W.sh('node', [SIGN, 'verify-sidecar', '--file', f, '--keys', 'pot', '--pot', p, '--expect-fp', fp]);
const REL = 'home/kiko/memory/n.md';
const sealWrite = (e, p, extra = [], env = {}) => via(e, ['seal-write', '--pot', p, '--as', 'kiko', ...BK, ...extra, '--', REL], env);
/** What this one run asked of `security` and of the gate. */
function watched(fn) {
  const s0 = KCH.argvLog().length;
  const g0 = calls().length;
  const r = fn();
  return { r, security: KCH.argvLog().slice(s0), gate: calls().slice(g0) };
}
const first = (r) => (r.stderr || r.stdout).trim().split('\n')[0].slice(0, 220);

// ── the checker ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const checker = async () => import(`${pathToFileURL(CHECKER).href}?v=${++entryN}`);
const throwsFor = async (opts, re) => {
  const { isClosed } = await checker();
  try {
    const v = isClosed(GARDEN, opts);
    return `answered ${v}`;
  } catch (e) {
    return re.test(e.message) ? true : `threw ${e.message}`;
  }
};

t('checker: the path is fixed in code, and no environment variable is read', async () => {
  const { CLOSED_LIST } = await checker();
  const src = fs.readFileSync(CHECKER, 'utf8');
  return [CLOSED_LIST === '/Library/Application Support/bonsai-garden/closed-gardens.json' && !/process\.env/.test(src), CLOSED_LIST];
});

t('checker: no file, or no folder, means open; a listed garden is closed and another is not', async () => {
  const { isClosed } = await checker();
  const got = [
    isClosed(GARDEN, { file: path.join(LDIR, 'none.json'), lstat: asRoot }),
    isClosed(GARDEN, { file: path.join(LDIR, 'no', 'folder', 'x.json'), lstat: asRoot }),
    isClosed(GARDEN, { file: CLOSED, lstat: asRoot }),
    isClosed(GARDEN, { file: OPEN_LIST, lstat: asRoot }),
  ];
  return [JSON.stringify(got) === '[false,false,true,false]', JSON.stringify(got)];
});

t('checker: a file or a folder above it that root does not own is refused, with or without the file there', async () => {
  const a = await throwsFor({ file: CLOSED }, /not owned by root/); // the real lstat: this user's files
  const owned = (bad) => (p) => {
    const s = asRoot(p);
    if (p === bad) s.uid = 501;
    return s;
  };
  const b = await throwsFor({ file: CLOSED, lstat: owned(CLOSED) }, /not owned by root/);
  const c = await throwsFor({ file: CLOSED, lstat: owned(path.dirname(LDIR)) }, /not owned by root/);
  const d = await throwsFor({ file: path.join(LDIR, 'none.json'), lstat: owned(LDIR) }, /not owned by root/);
  return [[a, b, c, d].every((x) => x === true), [a, b, c, d].join(' | ')];
});

t('checker: group-writable or other-writable, at the file or above it, is refused', async () => {
  const writable = (bad, bit) => (p) => {
    const s = asRoot(p);
    if (p === bad) s.mode |= bit;
    return s;
  };
  const got = [];
  for (const [where, bit] of [[CLOSED, 0o020], [CLOSED, 0o002], [LDIR, 0o020], [path.dirname(LDIR), 0o002]])
    got.push(await throwsFor({ file: CLOSED, lstat: writable(where, bit) }, /writable/));
  return [got.every((x) => x === true), got.join(' | ')];
});

t('checker: a link is refused, at the file or above it', async () => {
  const link = path.join(LDIR, 'link.json');
  const dlink = path.join(LDIR, 'dlink');
  fs.rmSync(link, { force: true });
  fs.rmSync(dlink, { force: true });
  fs.symlinkSync(CLOSED, link);
  fs.symlinkSync(LDIR, dlink);
  const got = [
    await throwsFor({ file: link, lstat: asRoot }, /is a link$/),
    await throwsFor({ file: path.join(dlink, 'closed.json'), lstat: asRoot }, /is a link$/),
  ];
  return [got.every((x) => x === true), got.join(' | ')];
});

t('checker: what cannot be examined or read is refused, never open', async () => {
  const eacces = () => {
    const e = new Error('nope');
    e.code = 'EACCES';
    throw e;
  };
  const got = [
    await throwsFor({ file: CLOSED, lstat: eacces }, /cannot be examined/),
    await throwsFor({ file: CLOSED, lstat: asRoot, readFile: eacces }, /cannot be read/),
  ];
  fs.mkdirSync(path.join(LDIR, 'adir.json'), { recursive: true });
  got.push(await throwsFor({ file: path.join(LDIR, 'adir.json'), lstat: asRoot }, /not a regular file/));
  got.push(await throwsFor({ file: path.join(CLOSED, 'under-a-file.json'), lstat: asRoot }, /not a folder|cannot be examined/));
  return [got.every((x) => x === true), got.join(' | ')];
});

t('checker: a malformed list is refused, each way', async () => {
  const bad = [
    '',
    '[',
    '[]',
    'null',
    '{}',
    JSON.stringify({ format: 'bonsai-garden-closed-gardens/2', gardens: [] }),
    JSON.stringify({ format: 'bonsai-garden-closed-gardens/1' }),
    JSON.stringify({ format: 'bonsai-garden-closed-gardens/1', gardens: GARDEN }),
    JSON.stringify({ format: 'bonsai-garden-closed-gardens/1', gardens: [GARDEN.toLowerCase()] }),
    JSON.stringify({ format: 'bonsai-garden-closed-gardens/1', gardens: [GARDEN, 7] }),
    JSON.stringify({ format: 'bonsai-garden-closed-gardens/1', gardens: [], open: [GARDEN] }),
    `${listDoc([GARDEN])}${' '.repeat(70000)}`,
  ];
  const got = [];
  for (const [i, text] of bad.entries()) got.push(await throwsFor({ file: writeList(`bad-${i}.json`, text), lstat: asRoot }, /malformed|too large/));
  return [got.every((x) => x === true), got.map((x, i) => (x === true ? null : `${i}: ${x}`)).filter(Boolean).join(' | ') || `${bad.length} refused`];
});

// ── seal-write ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
t('closed seal-write: sealed by the gate, owner, verifies; `security` is not run at all; the gate is asked with --garden', () => {
  gateMode('ok');
  const p = pot();
  const f = doc(p, REL, 'kiko');
  const { r, security, gate } = watched(() => sealWrite(entry(), p, ['--created']));
  const s = seal(f);
  const v = verdict(p, f, fpOf(p, 'kiko'));
  const verbs = gate.map((a) => a[0]);
  const withGarden = gate.filter((a) => a[0] !== 'persons').every((a) => a[a.indexOf('--garden') + 1] === GARDEN);
  return [
    r.code === 0 && s?.signer === 'kiko' && s?.role === 'owner' && s?.custody === 'os-protected' && s?.fingerprint === fpOf(p, 'kiko') &&
      v.code === 0 && security === '' && JSON.stringify(verbs) === '["persons","fingerprint","sign"]' && withGarden &&
      gate.every((a) => !a.includes('--master-salt-stdin') && a.includes('--reason')),
    `exit ${r.code} ${first(r)}; ${s?.role}/${s?.signer}; verify ${v.stdout.split('\n')[0]}; security ${JSON.stringify(security.slice(0, 80))}; gate ${verbs}`,
  ];
});

t('an open garden is as before: the salt from the keystore, the gate never run (no list entry for this garden)', () => {
  const p = pot();
  const f = doc(p, REL, 'kiko');
  const { r, security, gate } = watched(() => sealWrite(entry({ list: OPEN_LIST }), p, ['--created']));
  return [r.code === 0 && seal(f)?.signer === 'kiko' && /-w/.test(security) && gate.length === 0, `exit ${r.code} ${first(r)}; gate ${gate.length}`];
});

t('no opt-out reaches a closed garden: BONSAI_SIGN_VIA_GATE=0, another gate, a test salt, other backends', () => {
  gateMode('ok');
  const p = pot();
  const f = doc(p, REL, 'kiko');
  const e = entry();
  const { r, security, gate } = watched(() =>
    via(e, ['seal-write', '--pot', p, '--as', 'kiko', '--created', '--backends', 'file', '--keychain', KC, '--passphrase-stdin', '--', REL], {
      BONSAI_SIGN_VIA_GATE: '0',
      BONSAI_GATE_BIN: EVIL,
      BONSAI_GATE_TEST_MASTER_SALT: '11'.repeat(32),
    }),
  );
  return [
    r.code === 0 && seal(f)?.fingerprint === fpOf(p, 'kiko') && security === '' && gate.length === 3 && !fs.existsSync(ELOG) &&
      gate.every((a) => !a.includes('--master-salt-stdin')),
    `exit ${r.code} ${first(r)}; gate calls ${gate.length}; another gate run: ${fs.existsSync(ELOG)}`,
  ];
});

t('a list that cannot be believed: refused, no `security`, no gate, nothing written (malformed; owned by this user)', () => {
  const out = [];
  for (const e of [entry({ list: BROKEN }), entry({ lstat: 'fs.lstatSync' })]) {
    const p = pot();
    const f = doc(p, REL, 'kiko');
    const { r, security, gate } = watched(() => sealWrite(e, p, ['--created']));
    out.push([r.code === 2 && /closed-garden list/.test(r.stderr) && security === '' && gate.length === 0 && !seal(f), `exit ${r.code}: ${first(r)}`]);
  }
  return [out.every(([ok]) => ok), out.map(([, d]) => d).join(' | ')];
});

for (const [mode, name, re, asked] of [
  ['origin-gate', 'a gate that is not a planted one (the origin\'s)', /not built for garden/, ['persons']],
  ['other-garden', 'a gate built for another garden', /not built for garden/, ['persons']],
  ['wrong-fp', "a gate whose key is not the registry's", /not the fingerprint the registry records/, ['persons', 'fingerprint']],
  ['other-key', 'a signature made with another key', /does not verify under the key the registry records/, ['persons', 'fingerprint', 'sign']],
  ['other-bytes', 'a signature over other bytes', /does not verify under the key the registry records/, ['persons', 'fingerprint', 'sign']],
  ['refuse', 'a gate that refuses', /the signing gate refused/, ['persons', 'fingerprint']],
]) {
  t(`closed seal-write, ${name}: halt, no seal written, an earlier seal stands, no \`security\``, () => {
    gateMode('ok');
    const p = pot();
    const f = doc(p, REL, 'kiko');
    sealWrite(entry(), p, ['--created']);
    const earlier = fs.readFileSync(sidecarOf(f));
    fs.appendFileSync(f, 'a second line\n');
    gateMode(mode);
    const { r, security, gate } = watched(() => sealWrite(entry(), p));
    gateMode('ok');
    const stands = fs.readFileSync(sidecarOf(f)).equals(earlier);
    return [
      r.code === 3 && re.test(r.stderr) && stands && security === '' && JSON.stringify(gate.map((a) => a[0])) === JSON.stringify(asked),
      `exit ${r.code}: ${first(r)}; earlier seal stands ${stands}; asked ${gate.map((a) => a[0])}`,
    ];
  });
}

t("closed seal-write, the pot's key file is not the registry's key: halt before the gate signs", () => {
  gateMode('ok');
  const p = pot();
  const f = doc(p, REL, 'kiko');
  fs.writeFileSync(path.join(p, 'agents', 'kiko', 'identity', 'kiko-public-key.bin'), crypto.randomBytes(32));
  fs.rmSync(path.join(p, 'agents', 'kiko', 'identity', 'kiko-fingerprint.txt'), { force: true });
  const { r, gate } = watched(() => sealWrite(entry(), p, ['--created']));
  return [r.code === 3 && !seal(f) && !gate.some((a) => a[0] === 'sign'), `exit ${r.code}: ${first(r)}`];
});

t("closed, and no gate at the place asked: halt, no fall back to the keystore", () => {
  const p = pot();
  const f = doc(p, REL, 'kiko');
  const want = path.join(GDIR, 'absent-gate');
  const { r, security } = watched(() => sealWrite(entry({ gate: want }), p, ['--created']));
  return [r.code === 3 && r.stderr.includes(want) && security === '' && !seal(f), `exit ${r.code}: ${first(r)}`];
});

t('the kin-only and path refusals stand for a closed garden, and ask the gate nothing', () => {
  const p = pot();
  doc(p, REL, 'ana');
  const e = entry();
  const { r, gate } = watched(() => via(e, ['seal-write', '--pot', p, '--as', 'ana', ...BK, '--', REL]));
  return [r.code === 2 && /not a kin/.test(r.stderr) && gate.length === 0, `exit ${r.code}: ${first(r)}`];
});

// ── seal-staged ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
t("closed seal-staged: a kin's, the gardener's and the root's seals all come from the gate; `security` is not run", () => {
  gateMode('ok');
  const out = [];
  for (const who of ['kiko', 'ana', 'marta']) {
    const p = pot();
    const f = doc(p, REL, who);
    W.sh('git', ['-C', p, 'add', '--', REL]);
    const { r, security, gate } = watched(() => via(entry(), ['seal-staged', '--pot', p, '--as', who, ...BK, '--', REL]));
    const v = seal(f) ? verdict(p, f, fpOf(p, who)) : { code: -1 };
    out.push([r.code === 0 && seal(f)?.signer === who && v.code === 0 && security === '' && gate.some((a) => a[0] === 'sign'), `${who}: exit ${r.code} ${first(r)}`]);
  }
  return [out.every(([ok]) => ok), out.map(([, d]) => d).join(' | ')];
});

t('closed seal-staged: the person does not confirm: halt, nothing sealed', () => {
  const p = pot();
  const f = doc(p, REL, 'ana');
  W.sh('git', ['-C', p, 'add', '--', REL]);
  gateMode('refuse');
  const { r, security } = watched(() => via(entry(), ['seal-staged', '--pot', p, '--as', 'ana', ...BK, '--', REL]));
  gateMode('ok');
  return [r.code === 3 && !seal(f) && security === '', `exit ${r.code}: ${first(r)}`];
});

/** kiko's own document, sealed by ana as custodian and committed. */
function heldByAna(...more) {
  const p = pot();
  const rels = [REL, ...more];
  const [f] = rels.map((rel) => doc(p, rel, 'kiko'));
  W.sh('git', ['-C', p, 'add', '--', ...rels]);
  via(entry(), ['seal-staged', '--pot', p, '--as', 'ana', ...BK, '--', ...rels]);
  W.sh('git', ['-C', p, 'commit', '-q', '--no-verify', '-m', 'held', '--', ...rels, ...rels.map((rel) => path.relative(p, sidecarOf(path.join(p, rel))))]);
  const take = () => via(entry(), ['seal-staged', '--take-ownership', '--pot', p, '--as', 'kiko', ...BK, '--', ...rels]);
  return { p, f, held: seal(f), take };
}
t('closed seal-staged --take-ownership: the owner seal comes from the gate, in place of the custodian', () => {
  gateMode('ok');
  const { p, f, held, take } = heldByAna();
  const { r, security, gate } = watched(take);
  const now = seal(f);
  const v = verdict(p, f, fpOf(p, 'kiko'));
  return [
    held?.signer === 'ana' && held.role === 'custodian' && r.code === 0 && now.signer === 'kiko' && now.role === 'owner' && now.id === held.id && v.code === 0 && security === '' && gate.filter((x) => x[0] === 'sign').length === 1,
    `before ${held?.signer}/${held?.role}, exit ${r.code}, now ${now?.signer}/${now?.role}: ${first(r)}`,
  ];
});
t('closed seal-staged --take-ownership: the file edited while the gate is asked: halt, the custodian seal stands', () => {
  gateMode('ok');
  const { p, f, held, take } = heldByAna();
  gateMode(`edit:${p}:${REL}`);
  const r = take();
  gateMode('ok');
  return [held?.role === 'custodian' && r.code === 3 && JSON.stringify(seal(f)) === JSON.stringify(held) && /changed since|not the bytes/.test(r.stderr + r.stdout), `exit ${r.code}, now ${seal(f)?.signer}/${seal(f)?.role}: ${first(r)}`];
});

const REL2 = 'home/kiko/memory/o.md';
t('closed seal-staged --take-ownership: a stop halfway names what is done and what is not, and the same command finishes', () => {
  gateMode('ok');
  const { p, f, take } = heldByAna(REL2);
  const f2 = path.join(p, REL2);
  gateMode('refuse-second');
  const a = take();
  const half = `${seal(f)?.signer}, ${seal(f2)?.signer}`;
  gateMode('ok');
  const b = take();
  return [
    a.code === 3 && half === 'kiko, ana' && a.stdout.includes(`sealed and staged before the stop: ${REL}\n`) && a.stdout.includes(`not finished: ${REL2};`) && b.code === 0 && seal(f2).signer === 'kiko' && b.stdout.includes('1 sealed · 1 kept'),
    `exit ${a.code}, then ${half}; again exit ${b.code}, then ${seal(f)?.signer}, ${seal(f2)?.signer}`,
  ];
});
function twoStaged() {
  const p = pot();
  const f1 = doc(p, REL, 'ana');
  const f2 = doc(p, REL2, 'ana');
  W.sh('git', ['-C', p, 'add', '--', REL, REL2]);
  return { p, f1, f2 };
}
const stagedText = (p, rel) => W.sh('git', ['-C', p, 'show', `:${rel}`]).stdout;
const asAna = (p, ...rels) => via(entry(), ['seal-staged', '--pot', p, '--as', 'ana', ...BK, '--', ...rels]);

for (const [what, label] of [['edit', 'edited'], ['add', 'edited and staged again']])
  t(`closed seal-staged: the file is ${label} while the person is asked: halt, no seal, nothing of it added`, () => {
    const { p, f1 } = twoStaged();
    const before = stagedText(p, REL);
    gateMode(`${what}:${p}:${REL}`);
    const r = asAna(p, REL);
    gateMode('ok');
    const kept = what === 'add' || stagedText(p, REL) === before;
    return [r.code === 3 && !seal(f1) && kept && /changed since|not the bytes/.test(r.stderr + r.stdout), `exit ${r.code} seal=${!!seal(f1)} kept=${kept}: ${first(r)}`];
  });

t('closed seal-staged: other bytes staged under the prompt, the file put back: halt, no seal', () => {
  const { p, f1 } = twoStaged();
  gateMode(`index:${p}:${REL}`);
  const r = asAna(p, REL);
  gateMode('ok');
  return [r.code === 3 && !seal(f1) && /changed since|not the bytes/.test(r.stderr + r.stdout), `exit ${r.code} seal=${!!seal(f1)}: ${first(r)}`];
});

t('closed seal-staged: other bytes staged while the gate is first asked: halt, no seal', () => {
  const { p, f1 } = twoStaged();
  gateMode(`early:${p}:${REL}`);
  const r = asAna(p, REL);
  gateMode('ok');
  return [r.code === 3 && !seal(f1) && /changed since|not the bytes/.test(r.stderr + r.stdout), `exit ${r.code} seal=${!!seal(f1)}: ${first(r)}`];
});

t('closed seal-staged: a later file edited and sealed by another under the first prompt: not kept, not added', () => {
  const { p, f1, f2 } = twoStaged();
  const staged = fs.readFileSync(f2);
  const from = path.join(W.dir, `swap${potN}`);
  fs.mkdirSync(from);
  fs.appendFileSync(f2, 'by another\n');
  W.sh('git', ['-C', p, 'add', '--', REL2]);
  asAna(p, REL2);
  fs.copyFileSync(f2, path.join(from, 'body'));
  fs.copyFileSync(sidecarOf(f2), path.join(from, 'seal'));
  W.sh('git', ['-C', p, 'rm', '-q', '--cached', '--', path.relative(p, sidecarOf(f2))]);
  fs.rmSync(sidecarOf(f2));
  fs.writeFileSync(f2, staged);
  W.sh('git', ['-C', p, 'add', '--', REL2]);
  gateMode(`swap:${f2}:${from}`);
  const r = asAna(p, REL, REL2);
  gateMode('ok');
  const added = W.sh('git', ['-C', p, 'ls-files', '--', path.relative(p, sidecarOf(f2))]).stdout.trim();
  return [!!seal(f1) && r.code === 3 && added === '' && !/kept/.test(r.stdout), `exit ${r.code} added=${added !== ''}: ${first(r)}`];
});

t('closed seal-staged: a later file turned into a link to the same bytes: halt, nothing beside the other name', () => {
  const { p, f2 } = twoStaged();
  const twin = path.join(path.dirname(f2), 'twin.md');
  gateMode(`link:${f2}:${twin}`);
  const r = asAna(p, REL, REL2);
  gateMode('ok');
  return [r.code === 3 && !seal(twin) && !seal(f2), `exit ${r.code} twin=${!!seal(twin)}: ${first(r)}`];
});

t('closed seal-staged: a later file edited while an earlier one is asked: it is never put before the gate', () => {
  const { p, f1, f2 } = twoStaged();
  const before = stagedText(p, REL2);
  gateMode(`edit:${p}:${REL2}`);
  const { r, gate } = watched(() => asAna(p, REL, REL2));
  gateMode('ok');
  const asked = gate.filter((a) => a[0] === 'sign').length;
  return [r.code === 3 && !!seal(f1) && !seal(f2) && asked === 1 && stagedText(p, REL2) === before, `exit ${r.code} asked=${asked} seal2=${!!seal(f2)}: ${first(r)}`];
});

t('closed seal-staged: a refusal midway says what was sealed before it', () => {
  const { p, f1, f2 } = twoStaged();
  gateMode('refuse-second');
  const r = asAna(p, REL, REL2);
  gateMode('ok');
  const out = r.stdout + r.stderr;
  return [r.code === 3 && !!seal(f1) && !seal(f2) && !/nothing sealed/.test(out) && out.includes(`sealed and staged before the stop: ${REL}`), `exit ${r.code}: ${out.trim().slice(-220)}`];
});

t("closed route: the gate's path is the account's home, whatever $HOME says", () => {
  const keys = pathToFileURL(path.join(W.core, 'skills', 'bonsai-garden-keys', 'bin', 'keys.mjs')).href;
  const r = W.sh(process.execPath, ['--input-type=module', '-e', `import { CLOSED_GATE } from ${JSON.stringify(keys)}; console.log(CLOSED_GATE);`], { env: { ...KENV, HOME: GDIR } });
  const want = path.join(os.userInfo().homedir, '.bonsai-garden', 'bin', 'bonsai-gate');
  return [r.stdout.trim() === want, `${r.code}: ${r.stdout.trim() || first(r)}`];
});

t('closed seal-staged under a list that cannot be believed: refused, no `security`, no gate', () => {
  const p = pot();
  const f = doc(p, REL, 'kiko');
  W.sh('git', ['-C', p, 'add', '--', REL]);
  const { r, security, gate } = watched(() => via(entry({ list: BROKEN }), ['seal-staged', '--pot', p, '--as', 'kiko', ...BK, '--', REL]));
  return [r.code === 2 && !seal(f) && security === '' && gate.length === 0, `exit ${r.code}: ${first(r)}`];
});

// ── every other verb that would read the salt stops by name ────────────────────────────────────────────────────────────────────
const READERS = [
  ['derive', ['derive', 'kiko']],
  ['attest', ['attest', '--no-end-date']],
  ['recover export', ['recover', 'export', '--out', path.join(W.dir, 'export.sealed')]],
  ['seed', ['seed', '--bonsai-entry', await W.bonsaiEntry()]],
  ['identity', ['identity', 'kiko']],
  ['check-locks', ['check-locks']],
];
t('closed: derive, attest, recover export and check-locks stop by name; they, seed and identity run no `security` at all', () => {
  const out = [];
  const e = entry();
  for (const [name, args] of READERS) {
    const p = pot();
    const { r, security, gate } = watched(() => via(e, [...args, '--pot', p, ...BK]));
    // seed and identity stop at their own preconditions here (no origin, no pair) before custody: they must still not reach it
    const stopped = r.code === 2 && /is closed/.test(r.stderr);
    const early = (name === 'seed' || name === 'identity') && r.code !== 0;
    out.push([name, security === '' && gate.length === 0 && (stopped || early), `${name}: ${r.code} ${first(r).slice(0, 70)}`]);
  }
  return [out.every(([, ok]) => ok), out.map(([, , d]) => d).join(' | ')];
});

t('closed: detect and mint ask the keystore nothing, and say why', () => {
  const e = entry();
  const p = pot();
  const a = watched(() => via(e, ['detect', '--pot', p, ...BK]));
  const b = watched(() => via(e, ['mint', '--pot', p, ...BK]));
  return [
    a.r.code === 3 && /is closed/.test(a.r.stdout + a.r.stderr) && a.security === '' && b.r.code !== 0 && b.security === '',
    `detect ${a.r.code}; mint ${b.r.code} ${first(b.r).slice(0, 80)}`,
  ];
});

t('the master salt is in no argv, no output and no file but the two that hold it', () => {
  const hits = leaks(W, [Buffer.from(MASTER)], { skip: [KCH.store, path.join(GDIR, 'master')] });
  return [hits.length === 0 && !KCH.argvLog().includes(MASTER), hits.join(', ') || 'nowhere'];
});

// ── run, then the mutants: each guard broken in the world's own copy, and the row that watches it must go red ──────────────────
const runOne = async (c) => {
  try {
    return await c.fn();
  } catch (e) {
    return [false, `threw: ${e.message}`];
  }
};
let failed = 0;
for (const c of cases) {
  const [ok, detail] = await runOne(c);
  if (!ok) failed++;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'}  ${c.name}${ok ? '' : `  — ${detail}`}`);
}
console.log(`\n${cases.length - failed}/${cases.length} passed`);

const KEYS = path.join(W.core, 'skills', 'bonsai-garden-keys', 'bin', 'keys.mjs');
const MUTANT_LIST = [
  ['P1 seal-write ignores the closed list', KEYS, 'const sealer = ctx.closed(g.garden) ? gateSealer(ctx, g, slug, salt, entry) : null; // seal-write', 'const sealer = null; // seal-write', ['closed seal-write: sealed by the gate']],
  ['P2 seal-staged ignores the closed list', KEYS, ': ctx.closed(g.garden)\n      ? gateSealer(ctx, g, slug, salt, entry)\n      : null; // seal-staged', ': null; // seal-staged', ['closed seal-staged: a kin']],
  ['P3 the returned signature is not verified', KEYS, '!verifySignature(on.raw.toString(\'hex\'), payload, signature)', 'false', ['a signature made with another key', 'a signature over other bytes']],
  ['P4 the gate is not asked which garden it is built for', KEYS, 'if (!says.split(\'\\n\').includes(`built-for: ${g.garden}`))', 'if (false)', ['the origin\'s', 'built for another garden']],
  ['P5 the gate\'s fingerprint is not held to the registry', KEYS, 'if (fp !== entry.fingerprint)\n    throw halt(`${slug}\'s key from the gate is not', 'if (false)\n    throw halt(`${slug}\'s key from the gate is not', ["a gate whose key is not the registry's"]],
  ['P6 the key on file is not held to the registry', KEYS, "if (!on || crypto.createHash('sha256').update(on.raw).digest('hex').slice(0, 32) !== entry.fingerprint)\n    throw halt(`${slug}'s public key in this pot", "if (!on)\n    throw halt(`${slug}'s public key in this pot", ["the pot's key file is not the registry's key"]],
  ['P7 readMaster does not stop by name', KEYS, '  ctx.stopIfClosed(g.garden); // readMaster', '  // readMaster', ['derive, attest, recover export']],
  ['P8 the backends are not wrapped', KEYS, 'if (garden) stopIfClosed(garden); // every backend', '// every backend', ['detect and mint ask the keystore nothing']],
  ['P9 a list that cannot be believed reads as open', KEYS, 'throw refuse(`the closed-garden list cannot be believed', 'return false; throw refuse(`the closed-garden list cannot be believed', ['a list that cannot be believed: refused', 'seal-staged under a list that cannot be believed']],
  ['P10 the environment\'s opt-outs reach the gate', KEYS, 'function gateSealer(ctx, g, slug, salt, entry) {\n  const env = gateEnv(process.env);', 'function gateSealer(ctx, g, slug, salt, entry) {\n  const env = process.env;', ['no opt-out reaches a closed garden']],
  ['P11 the owner is not checked', CHECKER, 'if (st.uid !== 0)', 'if (false)', ['that root does not own']],
  ['P12 the write bits are not checked', CHECKER, 'if (st.mode & 0o022)', 'if (false)', ['group-writable or other-writable']],
  ['P13 a link is followed', CHECKER, 'if (st.isSymbolicLink())', 'if (false)', ['a link is refused']],
  ['P14 only the file is looked at', CHECKER, 'for (const [i, part] of parts.entries()) {', 'for (const [i, part] of [[parts.length - 1, file]]) {', ['that root does not own', 'group-writable or other-writable']],
  ['P17 nothing holds the staged bytes before or after the prompt', KEYS, 'function stillStaged(pot, rel, bytes) {\n', 'function stillStaged(pot, rel, bytes) {\n  return;\n', ['edited and staged again', 'other bytes staged under']],
  ['P18 not held again when the gate returns', KEYS, '    hold();\n    return', '    return', ['edited while the person is asked', 'other bytes staged under']],
  ['P21 the index is not looked at', KEYS, '!now || !bytes || !now.equals(bytes) ||', '', ['other bytes staged under']],
  ['P22 the staged bytes are taken after the gate was asked', KEYS, 'const held = sealer || take ? snapshot : new Map();', 'const held = new Map(sealer || take ? targets.map((rel) => [rel, stagedBlob(pot, rel)]) : []);', ['while the gate is first asked']],
  ['P23 a kept seal is added without holding the bytes', KEYS, 'if (sealer || take) stillStaged(pot, rel, held.get(rel)); // kept', '', ['edited and sealed by another']],
  ['P24 a link passes for the file', KEYS, '!fs.lstatSync(file).isFile() ||', '', ['turned into a link']],
  ['P19 a halt midway does not say what was sealed', KEYS, 'if (sealedNow.length) console.log(`  sealed and staged before the stop', 'if (false) console.log(`  sealed and staged before the stop', ['a refusal midway says']],
  ['P20 the gate path follows $HOME', KEYS, 'path.join(os.userInfo().homedir,', 'path.join(os.homedir(),', ["the account's home"]],
  ['P15 any lstat error reads as no file', CHECKER, "if (e.code === 'ENOENT') return false;", 'return false;', ['what cannot be examined']],
  ['P16 the shape is not checked', CHECKER, 'if (!shaped)', 'if (false)', ['a malformed list is refused']],
];

let survived = 0;
if (MUTANTS) {
  console.log('\nmutants');
  for (const [name, file, find, repl, rows] of MUTANT_LIST) {
    const original = fs.readFileSync(file, 'utf8');
    if (original.split(find).length !== 2) {
      survived++;
      console.log(`  FAIL  ${name}  — its anchor is not there exactly once`);
      continue;
    }
    fs.writeFileSync(file, original.replace(find, repl));
    try {
      const parses = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
      if (parses.status !== 0) {
        survived++;
        console.log(`  FAIL  ${name}  — the mutant does not parse`);
        continue;
      }
      const missed = [];
      for (const row of rows) {
        const hit = cases.filter((c) => c.name.includes(row));
        if (!hit.length) missed.push(`no row "${row}"`);
        for (const c of hit) if ((await runOne(c))[0]) missed.push(c.name);
      }
      if (missed.length) survived++;
      console.log(`  ${missed.length ? 'FAIL' : 'ok  '}  mutant caught: ${name}${missed.length ? `  — survived: ${missed.join('; ')}` : ''}`);
    } finally {
      fs.writeFileSync(file, original);
      gateMode('ok');
    }
  }
  console.log(`${MUTANT_LIST.length - survived}/${MUTANT_LIST.length} mutants caught`);
}
process.exitCode = failed || survived ? 1 : 0;
