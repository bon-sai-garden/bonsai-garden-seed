// ---
// id: 01M4KRPW037TJQNYJ66D9J6SBS
// title: A scratch world for the suites past the arc: a core copy with a fake origin, and a seeded lab-preview pot
// type: script
// tended-by: baisai
// created: 2026-10-10
// updated: 2026-10-31
// ---
//
// test-support.mjs — TEST SUPPORT, never imported by anything a gardener runs. Used by
// test-seal-staged.mjs, test-install-runtime.mjs, runtime's tools/rt/test-rt.mjs and the stage-5
// proof. test-keys.mjs keeps its own harness (its cases plant custody faults this file does not need).
//
// makeWorld() copies core's keys, sign and mark skills and tools/ulid.py into a scratch directory,
// plants a reserved set sealed by a THROWAWAY origin key, and writes an entry that runs the binary's
// cli() with a fake bon-sai.garden (../bonsai-garden-mark/test-fake-origin.mjs). The global fetch in
// that process logs and throws. Custody is the lab preview's: the passphrase-wrapped file under a
// throwaway HOME, the passphrase a constant of this file, the master salt made by `mint` in the run
// and never read by this file. No real keychain, 1Password, master salt, key or network is touched.
//
// The environment every run gets names no garden: BONSAI_GARDEN points at a path that does not exist,
// so a tool that reached for the origin's own garden would fail loudly instead of finding it.
//
// `signers` (2026-10-18, install-runtime's minimum): more THROWAWAY keys the fake site holds, by slug, so a
// suite can seal a fixture with a key the published keys vouch for (W.seal) and one they do not
// (W.stranger). KEYS_TEST_SITE_MODE, read only by the generated entry, puts the fake site in one of
// test-fake-origin.mjs's failure modes (unreachable, rejected, forged, ...); unset, it vouches.
//
// `seedPot` takes `shin` as one slug, a list of slugs (each its own pair), or null for a garden with none. The generated
// entry reads more variables, test material only: KEYS_TEST_TERMINAL (a file of the lines `attest consent` is typed,
// passed in process as deps.terminal), KEYS_TEST_TODAY (deps.today: the day, never the machine's), and the FAKE DOOR
// (0.9.4): deps.fetchImpl answers the call home's three requests in process, keeps every one of them whole in door.log,
// and signs its answers under the world's THROWAWAY verifier key (deps.pinnedKey). KEYS_TEST_DOOR picks what POST
// /attest answers (ok · unsigned · other-key · no-format · other-envelope · 404 · refused · timeout · refuse), and
// KEYS_TEST_LOOKUP what POST /verify {fingerprint} answers (door: from what the door was sent · relayed · lapsed ·
// miss · down · with-until · with-created · with-garden · with-kind · no-holder · bad-holder · no-echo · other-echo · unsigned); KEYS_TEST_DOOR_NOW is the door's own clock. KEYS_TEST_GET_LOG (deps.custodyTap)
// appends a line for every read of the master from custody: the count of touches.
//
// `release` (2026-10-21, spec-gardeners-keys 0.7.0 §6.4 point 3): the copy's root also carries SEED-MANIFEST.json over
// every file of the three skills, sealed owner by a THROWAWAY key under the writer slug `baisai` that the fake site
// holds, so the reserved set is believed through the manifest. W.resealManifest(edit) rewrites and re-seals it.
// The set itself is sealed by a THROWAWAY key under mori-shin's slug: the reader pins the set's owner to her.

import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PASS = 'correct horse battery staple';
export const pp = (...lines) => `${lines.join('\n')}\n`;
export const UNREACHABLE = '/nonexistent/mono-is-unreachable-in-this-run';

const RULE_B = [1, 3, 5, 10, 322, 582];
const FILLER_A = Array.from({ length: 33 }, (_, i) => 900 + i); // THROWAWAY set A, test material only
const ABOUT = [
  'Indices of the 1024-kanji set (v1.2) reserved in the first namespace. A mark that matches the rule (any shown kanji in wildcard, or its first in A and its second in B) means: choose another. It names no one and attests nothing.',
  'Not a roster. Nothing here can be verified against. Whoever wears a match anyway gets look-alike from the verifier, never a false yes.',
  'It only grows. An index never leaves this file; a retired name is still a taken name.',
];

/**
 * A scratch world. `srcCore` is the core whose skills are copied (default: this checkout);
 * `policy` is the copy's custody-fallback setting ('refuse', core's default, or 'warn', the
 * lab preview's hand-set value).
 */
export async function makeWorld({
  srcCore = path.resolve(HERE, '..', '..'),
  policy = 'refuse',
  tmp = null,
  label = 'world',
  signers: extra = [],
  release = false,
} = {}) {
  const FAKE = await import(path.join(srcCore, 'skills', 'bonsai-garden-mark', 'test-fake-origin.mjs'));
  const dir = fs.mkdtempSync(path.join(tmp || process.env.KEYS_TEST_TMP || os.tmpdir(), `${label}-`));
  const core = path.join(dir, 'core');
  for (const sk of ['bonsai-garden-keys', 'bonsai-garden-sign', 'bonsai-garden-mark']) {
    fs.cpSync(path.join(srcCore, 'skills', sk), path.join(core, 'skills', sk), { recursive: true });
  }
  fs.mkdirSync(path.join(core, 'tools'), { recursive: true });
  fs.copyFileSync(path.join(srcCore, 'tools', 'ulid.py'), path.join(core, 'tools', 'ulid.py'));
  const polFile = path.join(core, 'skills', 'bonsai-garden-sign', 'seal-policy.json');
  setPolicy(core, policy);

  const ORIGIN = FAKE.throwawaySigner('mori-shin');
  const WRITER = FAKE.throwawaySigner('baisai');
  const BONSAI = FAKE.throwawaySigner('bonsai');
  const EXTRA = Object.fromEntries(extra.map((slug) => [slug, FAKE.throwawaySigner(slug)]));
  const VERIFIER = FAKE.keypair();
  const signLib = path.join(core, 'skills', 'bonsai-garden-sign', 'lib');
  const rule = path.join(core, 'skills', 'bonsai-garden-mark', 'reserved-marks.json');
  fs.writeFileSync(
    rule,
    `${JSON.stringify(
      { format: 'bonsai-garden-reserved-marks/1', about: ABOUT, wildcard: [0], A: FILLER_A, B: RULE_B },
      null,
      2,
    )}\n`,
  );
  await FAKE.sealWith(signLib, rule, ORIGIN, { target: 'skills/bonsai-garden-mark/reserved-marks.json' });
  const manifest = path.join(core, 'SEED-MANIFEST.json');
  const resealManifest = async (edit = (m) => m) => {
    const files = [];
    const walk = (d) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (e.isFile()) {
          const b = fs.readFileSync(p);
          files.push({
            path: path.relative(core, p).split(path.sep).join('/'),
            sha256: crypto.createHash('sha256').update(b).digest('hex'),
            bytes: b.length,
          });
        }
      }
    };
    for (const sk of ['bonsai-garden-keys', 'bonsai-garden-mark', 'bonsai-garden-sign'])
      walk(path.join(core, 'skills', sk));
    files.sort((x, y) => (x.path < y.path ? -1 : 1));
    const m = edit({
      format: 'bonsai-garden-release-manifest/1',
      name: 'bonsai-garden-seed',
      version: '0.9.2-rc',
      held: [],
      files,
    });
    fs.writeFileSync(manifest, `${JSON.stringify(m, null, 2)}\n`);
    await FAKE.sealWith(signLib, manifest, WRITER, { target: 'SEED-MANIFEST.json' });
  };
  if (release) await resealManifest();

  const cfg = {
    signers: [ORIGIN, WRITER, BONSAI, ...Object.values(EXTRA)].map((k) => ({
      slug: k.slug,
      raw: k.raw.toString('base64'),
      fingerprint: k.fingerprint,
    })),
    verifier: VERIFIER.privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64'),
    verifierPub: VERIFIER.b64,
  };
  const entry = path.join(dir, 'entry.mjs');
  const siteLog = path.join(dir, 'site.log');
  fs.writeFileSync(
    entry,
    `// TEST ENTRY (test-support.mjs): the binary's cli() with a fake origin and a fetch that throws
import fs from 'node:fs';
import crypto from 'node:crypto';
import { cli } from ${JSON.stringify(path.join(core, 'skills', 'bonsai-garden-keys', 'bin', 'keys.mjs'))};
import { makeOrigin } from ${JSON.stringify(path.join(core, 'skills', 'bonsai-garden-mark', 'origin.mjs'))};
import { canonicalAnswer } from ${JSON.stringify(path.join(signLib, 'published-keys.mjs'))};
import { fakeSite } from ${JSON.stringify(path.join(core, 'skills', 'bonsai-garden-mark', 'test-fake-origin.mjs'))};
const log = (x) => fs.appendFileSync(${JSON.stringify(siteLog)}, x + '\\n');
globalThis.fetch = async () => { log('NETWORK'); throw new Error('no network in the suite'); };
const cfg = ${JSON.stringify(cfg)};
const verifier = { privateKey: crypto.createPrivateKey({ key: Buffer.from(cfg.verifier, 'base64'), format: 'der', type: 'pkcs8' }) };
const signers = cfg.signers.map((s) => ({ ...s, raw: Buffer.from(s.raw, 'base64') }));
const site = fakeSite({ signers, verifier, mode: process.env.KEYS_TEST_SITE_MODE || 'vouch', canonicalAnswer });
const fetchImpl = async (u, init) => { log('ASK ' + JSON.parse(init.body).signer); fs.appendFileSync(${JSON.stringify(path.join(dir, 'site-bodies.log'))}, init.body + '\\n'); return site.fetchImpl(u, init); };
let deps = { origin: makeOrigin({ fetchImpl, pinnedKey: cfg.verifierPub }) };
if (process.env.KEYS_TEST_TERMINAL) {
  // attest consent's terminal, in process: the lines the gardener would type, one per question (spec §10)
  const lines = fs.readFileSync(process.env.KEYS_TEST_TERMINAL, 'utf8').split('\\n');
  deps.terminal = { interactive: true, say: (l) => console.log(l), ask: async (q) => { console.log(q); return lines.shift() ?? ''; } };
}
if (process.env.KEYS_TEST_TODAY) deps.today = () => process.env.KEYS_TEST_TODAY;
if (process.env.KEYS_TEST_GET_LOG) deps.custodyTap = (name) => fs.appendFileSync(process.env.KEYS_TEST_GET_LOG, name + '\\n');
{
  // THE FAKE DOOR: the origin's /attest, /attest/withdraw and /verify {fingerprint}, in process. It keeps each request
  // WHOLE (method, url, the headers as passed, the body's bytes) and answers signed under the throwaway verifier key.
  const DOORLOG = ${JSON.stringify(path.join(dir, 'door.log'))};
  const STORE = ${JSON.stringify(path.join(dir, 'door-store.json'))};
  const NOW = process.env.KEYS_TEST_DOOR_NOW || '2026-10-30T10:00:00Z';
  const other = crypto.generateKeyPairSync('ed25519');
  const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
  // its own canonical form: sorted keys, strings, integers, booleans, arrays; not core's, so a fault in core's is seen
  const canon = (v) => Array.isArray(v) ? '[' + v.map(canon).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}' : JSON.stringify(v);
  const sign = (obj, key = verifier.privateKey) => ({ ...obj, response_sig: crypto.sign(null, Buffer.from(canonicalAnswer(obj)), key).toString('base64') });
  const store = () => fs.existsSync(STORE) ? JSON.parse(fs.readFileSync(STORE, 'utf8')) : { roots: {} };
  const reply = (status, body) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  deps.pinnedKey = cfg.verifierPub;
  deps.fetchImpl = async (url, init) => {
    const bytes = Buffer.from(init.body);
    fs.appendFileSync(DOORLOG, JSON.stringify({ method: init.method, url, headers: init.headers, body: bytes.toString('base64') }) + '\\n');
    const path = new URL(url).pathname;
    const mode = process.env.KEYS_TEST_DOOR || 'ok';
    if (path === '/verify') {
      const lookup = process.env.KEYS_TEST_LOOKUP || 'door';
      const fp = JSON.parse(bytes.toString('utf8')).fingerprint;
      if (lookup === 'down') throw new TypeError('fetch failed');
      const root = store().roots[fp];
      const lapsed = root && root.expires && root.expires < NOW.slice(0, 10);
      if (lookup === 'miss' || (lookup === 'door' && (!root || root.withdrawn))) return reply(200, { ok: false });
      // a signed answer echoes the fingerprint asked, so that it cannot be carried to another question (spec §10)
      if (lookup === 'lapsed' || (lookup === 'door' && lapsed)) return reply(200, sign({ ok: false, lapsed: true, fingerprint: fp }));
      // 0.9.7 (his Q13): a relayed key says whether its garden lists it as its gardener's, a shin's or the garden's own; the asked key is the root's own
      const relayed = { root: fp, namespace: '木水庭', custody: 'software-fallback', 'lab-preview': true, holder: 'garden' };
      const stray = { 'with-until': { until: '2027-09-17' }, 'with-created': { created: '2026-10-30' }, 'with-garden': { garden: 'G' } }[lookup];
      const rel = lookup === 'no-holder' ? (({ holder: _h, ...rest }) => rest)(relayed) : lookup === 'bad-holder' ? { ...relayed, holder: 'guardian' } : stray ? { ...relayed, ...stray } : relayed;
      const answer = { ok: true, slug: '', kanji: '', identity: '木水山川', fingerprint: lookup === 'other-echo' ? 'b'.repeat(32) : fp, relayed: rel, ...(lookup === 'with-kind' ? { kind: 'shin' } : {}) };
      if (lookup === 'no-echo') delete answer.fingerprint;
      return reply(200, lookup === 'unsigned' ? answer : sign(answer));
    }
    if (mode === 'refused') { const e = new TypeError('fetch failed'); e.cause = { code: 'ECONNREFUSED' }; throw e; }
    if (mode === 'timeout') { const e = new Error('The operation was aborted due to timeout'); e.name = 'TimeoutError'; throw e; }
    if (mode === '404') return reply(404, 'not found');
    if (mode === 'refuse') return reply(200, { ok: false });
    if (path === '/attest/withdraw') {
      const doc = JSON.parse(bytes.toString('utf8'));
      const root = store().roots[doc.body.root_fingerprint];
      if (!root || root.hash !== doc.body.envelope_sha256) return reply(200, { ok: false });
      root.withdrawn = true;
      const st = store(); st.roots[doc.body.root_fingerprint] = root; fs.writeFileSync(STORE, JSON.stringify(st));
      return reply(200, sign({ format: 'bonsai-garden-withdrawal-receipt/1', ok: true, envelope_sha256: doc.body.envelope_sha256, root_fingerprint: doc.body.root_fingerprint, received_at: NOW }));
    }
    const env = JSON.parse(bytes.toString('utf8'));
    const hash = sha(Buffer.from('bonsai-garden-attestation/1\\n' + canon(env.body)));
    const fp = env.body.garden['root-fingerprint'];
    const st = store();
    const already = st.roots[fp]?.hash === hash;
    st.roots[fp] = { hash, sequence: env.body.sequence, expires: env.body.expires, garden: env.body.garden.id, withdrawn: false };
    fs.writeFileSync(STORE, JSON.stringify(st));
    const rc = { format: 'bonsai-garden-attestation-receipt/1', ok: true, envelope_sha256: mode === 'other-envelope' ? sha(Buffer.from('another')) : hash, root_fingerprint: fp, sequence: env.body.sequence, received_at: NOW, ...(already ? { already: true } : {}) };
    if (mode === 'no-format') delete rc.format;
    if (mode === 'unsigned') return reply(200, rc);
    return reply(200, sign(rc, mode === 'other-key' ? other.privateKey : verifier.privateKey));
  };
}
if (process.env.KEYS_TEST_REAL_SALT_SECRET && process.env.KEYS_TEST_SIGMA_LOG) {
  // THE REAL DERIVATION, WRAPPED (Mori-shin's patch, 2026-10-31): the derivation itself, and only its output logged to the same
  // file the stand-in logs to, so K9 and its two planted-leak rows have a secret to look for and hold under KEYED_TEST_REAL=1
  // with no stand-in. Without this a run with no stand-in logs no secret and K9 searches for nothing (0 of 3 rows could hold).
  const real = (await import(${JSON.stringify(path.join(signLib, 'derive-key.mjs'))})).deriveSaltSecret;
  deps.deriveSaltSecret = (masterHex, garden) => {
    const s = real(masterHex, garden);
    fs.appendFileSync(process.env.KEYS_TEST_SIGMA_LOG, s.toString('hex') + '\\n');
    return s;
  };
}
if (!process.env.KEYS_TEST_REAL_SALT_SECRET) {
  // A STAND-IN, NOT THE DERIVATION (spec 6.7: deriveSaltSecret is Mori-shin's, in derive-key.mjs). Until hers is there the
  // binary refuses to derive the salt secret, so a suite that plants a keyed garden is handed this, in process only, as
  // the fake origin is: never a flag, a file or the environment. It differs per master salt and per garden and is
  // nothing else. KEYS_TEST_REAL_SALT_SECRET=1 leaves it out, and the run is the real derivation's or nothing. KEYS_TEST_SIGMA_LOG
  // is test-keyed-marks.mjs's: the secret the stand-in handed out, so that K9 knows what to look for everywhere else.
  deps.deriveSaltSecret = (masterHex, garden) => {
    const s = crypto.createHash('sha256').update('STAND-IN, NOT THE DERIVATION\\0' + masterHex + '\\0' + garden).digest();
    if (process.env.KEYS_TEST_SIGMA_LOG) fs.appendFileSync(process.env.KEYS_TEST_SIGMA_LOG, s.toString('hex') + '\\n');
    return s;
  };
}
if (process.env.RT_TEST_FETCH_DIR) {
  // install-runtime's download path, served from a local directory: URL basename -> file there
  const path = await import('node:path');
  deps.fetch = async (u) => {
    log('FETCH ' + u);
    if (process.env.RT_TEST_FETCH_MODE === 'offline') throw new TypeError('fetch failed (the test is offline)');
    const f = path.join(process.env.RT_TEST_FETCH_DIR, new URL(u).pathname.split('/').pop());
    if (!fs.existsSync(f)) return new Response('not found', { status: 404 });
    return new Response(fs.readFileSync(f), { status: 200 });
  };
}
await cli(process.argv.slice(2), deps);
`,
  );

  const home = path.join(dir, 'home');
  fs.mkdirSync(home, { recursive: true });
  const baseEnv = {
    PATH: `/usr/bin:/bin:/usr/sbin:/sbin:${path.dirname(process.execPath)}`,
    HOME: home,
    LANG: 'C',
    BONSAI_GARDEN: UNREACHABLE,
    BONSAI_REPOS_ROOT: UNREACHABLE,
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: path.join(home, '.gitconfig'),
    GIT_AUTHOR_NAME: 'Gardener',
    GIT_AUTHOR_EMAIL: 'gardener@example.invalid',
    GIT_COMMITTER_NAME: 'Gardener',
    GIT_COMMITTER_EMAIL: 'gardener@example.invalid',
  };
  fs.writeFileSync(baseEnv.GIT_CONFIG_GLOBAL, '[init]\n\tdefaultBranch = main\n');
  const log = [];
  /** The binary through the entry, as a gardener runs it, in the bare environment above. */
  const run = (args, { input = '', env = {}, cwd = dir } = {}) => {
    const r = spawnSync(process.execPath, [entry, ...args], {
      cwd,
      env: { ...baseEnv, ...env },
      input,
      encoding: 'utf8',
      timeout: 600000,
    });
    const out = { code: r.status, stdout: r.stdout || '', stderr: r.stderr || '', args };
    log.push(out);
    return out;
  };
  /** Any command in the same environment (git, python3, node <rt>/...). */
  const sh = (cmd, args, { input = '', env = {}, cwd = dir } = {}) => {
    const r = spawnSync(cmd, args, { cwd, env: { ...baseEnv, ...env }, input, encoding: 'utf8', timeout: 600000 });
    const out = { code: r.status, stdout: r.stdout || '', stderr: r.stderr || '', args: [cmd, ...args] };
    log.push(out);
    return out;
  };
  const newPot = (name = 'pot') => {
    const pot = path.join(dir, name);
    fs.mkdirSync(pot, { recursive: true });
    const r = sh('git', ['init', '-q', pot]);
    if (r.code !== 0) throw new Error(`git init: ${r.stderr}`);
    return pot;
  };
  /** Bonsai's seed entry, a THROWAWAY stand-in sealed owner by the key the fake site holds for `bonsai`. */
  const bonsaiEntry = async () => {
    const f = path.join(dir, 'bonsai-seed-entry.json');
    if (fs.existsSync(f)) return f;
    fs.writeFileSync(
      f,
      `${JSON.stringify(
        {
          format: 'bonsai-garden-seed-entry/1',
          slug: 'bonsai',
          kanji: '盆才守神',
          'public-key': BONSAI.raw.toString('base64'),
          fingerprint: BONSAI.fingerprint,
          'fp-attests': 2,
          source: 'a throwaway fixture',
        },
        null,
        2,
      )}\n`,
    );
    await FAKE.sealWith(signLib, f, BONSAI, { target: 'agents/bonsai/identity/bonsai-seed-entry.json' });
    return f;
  };
  const B = ['--backends', 'file', '--passphrase-stdin'];
  /**
   * The keys arc on `pot`, lab preview: id, mint, recover export and drill, namespace, identity for
   * the gardener, bonsai-shin and one shin, derive, seed, and (unless told not to) attest. Throws on
   * any step that does not exit 0, naming it.
   */
  // `keychain` (2026-11-07, seal-write): a garden whose salt rests in the macOS keychain, not the lab preview's passphrase file:
  // the named keychain FILE (a real scratch one, or a stub `security` the caller put first on PATH through `env`). Such a
  // garden is not a rehearsal (no --lab-preview), its custody is os-protected, and no step asks a custody passphrase.
  const seedPot = async (
    pot,
    {
      name = 'marta',
      gardener = 'ana',
      shin = 'kiko',
      attest = true,
      fpAttests = '1',
      endDate = null,
      env = {},
      keychain = null,
    } = {},
  ) => {
    const BK = keychain ? ['--backends', 'macos-keychain', '--keychain', keychain, '--passphrase-stdin'] : B;
    const OPEN = keychain ? '' : pp(PASS);
    const shins = shin == null ? [] : [].concat(shin); // a slug, a list of slugs, or null for none
    const steps = [];
    const step = (what, args, input = OPEN) => {
      const r = run(args, { input, env });
      steps.push([what, r]);
      if (r.code !== 0)
        throw new Error(`${what} exited ${r.code}: ${(r.stderr || r.stdout).trim().split('\n').slice(-2).join(' | ')}`);
      return r;
    };
    // shin: null plants a garden with no companion (W's F-5, 2026-10-18): bonsai-shin is then its only kin
    step(
      'id',
      [
        'id',
        '--pot',
        pot,
        '--name',
        name,
        '--gardener',
        gardener,
        ...(shins.length ? ['--shin', shins.join(',')] : []),
      ],
      '',
    );
    step('mint', ['mint', '--pot', pot, ...(keychain ? [] : ['--lab-preview']), ...BK], keychain ? '' : pp(PASS, PASS));
    const exp = path.join(dir, `${name}-master-salt.sealed`);
    step(
      'recover export',
      ['recover', 'export', '--pot', pot, '--out', exp, ...BK],
      keychain ? pp(`${PASS}-export`, `${PASS}-export`) : pp(PASS, `${PASS}-export`, `${PASS}-export`),
    );
    step(
      'recover drill',
      ['recover', 'drill', '--pot', pot, '--file', exp, '--passphrase-stdin'],
      pp(`${PASS}-export`),
    );
    step('namespace', ['namespace', '--pot', pot, ...BK]);
    const SET = JSON.parse(
      fs.readFileSync(path.join(core, 'skills', 'bonsai-garden-mark', 'kanji-1024-v1.2.json'), 'utf8'),
    ).kanji;
    const kin = {
      [gardener]: [21, 70],
      'bonsai-shin': [24, 25],
      ...Object.fromEntries(shins.map((s, i) => [s, [26 + 2 * i, 27 + 2 * i]])),
    };
    for (const [slug, [a, b]] of Object.entries(kin)) {
      step(`identity ${slug}`, [
        'identity',
        slug,
        '--pot',
        pot,
        ...(slug === 'bonsai-shin' ? [] : ['--pair', SET[a].char + SET[b].char]),
        '--fp-attests',
        fpAttests,
        ...BK,
      ]);
    }
    for (const slug of [name, gardener, 'bonsai-shin', ...shins])
      step(`derive ${slug}`, ['derive', slug, '--pot', pot, ...BK]);
    step('seed', ['seed', '--pot', pot, '--bonsai-entry', await bonsaiEntry(), ...BK]);
    if (attest)
      step('attest', ['attest', '--pot', pot, ...(endDate ? ['--until', endDate] : ['--no-end-date']), ...BK]);
    return { steps, exportFile: exp, name, gardener, shin };
  };
  /** Every request the fake site was sent, as sent: what a stranger's tool told bon-sai.garden. */
  const siteBodies = () => {
    const f = path.join(dir, 'site-bodies.log');
    return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean) : [];
  };
  /** Every request the fake door was sent, whole: { method, url, headers, body: Buffer }. */
  const doorRequests = () => {
    const f = path.join(dir, 'door.log');
    return fs.existsSync(f)
      ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => {
          const r = JSON.parse(l);
          return { ...r, body: Buffer.from(r.body, 'base64') };
        })
      : [];
  };
  const doorStore = () => {
    const f = path.join(dir, 'door-store.json');
    return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { roots: {} };
  };
  const siteAsked = () => {
    const lines = fs.existsSync(siteLog) ? fs.readFileSync(siteLog, 'utf8').split('\n').filter(Boolean) : [];
    return { network: lines.includes('NETWORK'), lines };
  };
  /** A real bonsaisig/2 sidecar on `file` by `who`: a slug from `signers` (a key the fake site holds) or a signer object. */
  const seal = (file, who, opts = {}) => FAKE.sealWith(signLib, file, typeof who === 'string' ? EXTRA[who] : who, opts);
  return {
    dir,
    core,
    entry,
    seal,
    /** A THROWAWAY key under `slug` that the fake site does not hold: what it seals, the published keys reject. */
    stranger: (slug) => FAKE.throwawaySigner(slug),
    home,
    env: baseEnv,
    run,
    sh,
    newPot,
    seedPot,
    bonsaiEntry,
    siteAsked,
    siteBodies,
    doorRequests,
    doorStore,
    manifest,
    resealManifest,
    log,
    B,
    setPolicy: (v) => setPolicy(core, v),
    polFile,
  };
}

/**
 * A stub `security` for a scratch world (seal-write, 2026-11-07): the macOS backend's own logic with no real keychain behind it
 * and no prompt possible. Items are kept in a file by (keychain name, service, account); the salt only ever arrives on stdin
 * (`security -i`), as custody.mjs sends it. A keychain whose name starts with /nonexistent answers 50 (no such keychain), as the
 * real one does. FAKE_SECURITY_TOUCH=<file> in the environment makes the stub append a line to that file at every read of an item's
 * value: a second writer arriving between a verb's reading of a file and its seal. `env(pathBase)` is the PATH that puts the stub
 * first; `keychain` is the name its items are keyed by.
 */
export function fakeKeychain(dir, name = 'garden.keychain-db') {
  const stubDir = path.join(dir, 'stub');
  fs.mkdirSync(stubDir, { recursive: true });
  fs.writeFileSync(
    path.join(stubDir, 'security'),
    `#!/usr/bin/env node
const fs=require('fs'),p=require('path');const d=${JSON.stringify(stubDir)};
fs.appendFileSync(p.join(d,'argv.log'),JSON.stringify(process.argv.slice(2))+'\\n');
const sf=p.join(d,'store.json');const s=fs.existsSync(sf)?JSON.parse(fs.readFileSync(sf,'utf8')):{};
const a=process.argv.slice(2);const o=(n)=>{const i=a.indexOf(n);return i<0?null:a[i+1];};
const gone=(kc)=>{if(kc.startsWith('/nonexistent')){process.stderr.write('security: SecKeychainSearchCopyNext: The specified keychain could not be found.\\n');process.exit(50);}};
if(a[0]==='-i'){const line=fs.readFileSync(0,'utf8');const m=line.match(/add-generic-password -a "([^"]+)" -s "([^"]+)" -w ([0-9a-f]+)/);
 if(!m){process.exit(1);} const kc=(line.match(/"([^"]+\\.keychain-db)"\\s*$/)||[])[1]||'login';gone(kc);s[kc+'|'+m[2]+'|'+m[1]]=m[3];fs.writeFileSync(sf,JSON.stringify(s));process.exit(0);}
if(a[0]==='find-generic-password'){const kcArg=a.filter((x)=>x.endsWith('.keychain-db')).pop()||'login';gone(kcArg);const k=kcArg+'|'+o('-s')+'|'+o('-a');if(!(k in s)){process.stderr.write('security: SecKeychainSearchCopyNext: The specified item could not be found in the keychain.\\n');process.exit(44);}
 if(a.includes('-w')){if(process.env.FAKE_SECURITY_TOUCH)fs.appendFileSync(process.env.FAKE_SECURITY_TOUCH,'a late edit by a second writer\\n');process.stdout.write(s[k]+'\\n');}process.exit(0);}
process.exit(2);
`,
    { mode: 0o755 },
  );
  const store = path.join(stubDir, 'store.json');
  return {
    dir: stubDir,
    store,
    keychain: path.join(dir, name),
    env: (pathBase) => ({ PATH: `${stubDir}:${pathBase}` }),
    items: () => (fs.existsSync(store) ? JSON.parse(fs.readFileSync(store, 'utf8')) : {}),
    argvLog: () => {
      const f = path.join(stubDir, 'argv.log');
      return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
    },
  };
}

/** The copy's custody-fallback line, set as the gardener would by hand. Only ever a scratch copy. */
function setPolicy(core, value) {
  const f = path.join(core, 'skills', 'bonsai-garden-sign', 'seal-policy.json');
  const pol = JSON.parse(fs.readFileSync(f, 'utf8'));
  pol['custody-fallback'] = value;
  fs.writeFileSync(f, `${JSON.stringify(pol, null, 2)}\n`);
}

/** Every byte the world's runs printed or wrote, searched for `needles` (Buffers); returns where they were found. */
export function leaks(world, needles, { skip = [] } = {}) {
  const hits = [];
  for (const o of world.log) {
    const hay = Buffer.from(`${o.stdout + o.stderr} ${o.args.join(' ')}`);
    for (const n of needles) if (hay.includes(n)) hits.push(`output of ${o.args.slice(0, 2).join(' ')}`);
  }
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (skip.includes(p)) continue;
      if (e.isDirectory()) {
        walk(p);
        continue;
      }
      if (!e.isFile()) continue;
      const buf = fs.readFileSync(p);
      for (const n of needles) if (buf.includes(n)) hits.push(`file ${path.relative(world.dir, p)}`);
    }
  };
  walk(world.dir);
  return hits;
}
