#!/usr/bin/env node
// ---
// id: 01MB36TW6ER6R0XHZ23069DJY5
// title: upgrade.mjs — move a garden to the newest seed and runtime, checked before and after, with one way back
// type: script
// tended-by: baisai
// created: 2026-12-30
// updated: 2026-12-30
// ---
//
//   node upgrade.mjs look    --pot <garden>                 what is installed, what is new, what would change; changes nothing
//   node upgrade.mjs upgrade --pot <garden> [--yes <versions>]
//                                                          the same, then asks once and upgrades. An agent passes on the
//                                                          gardener's yes with --yes and the versions `look` printed
//   node upgrade.mjs back    --pot <garden>                 back to the version before: after a good upgrade, or a cut-off one
//   node upgrade.mjs finish  --pot <garden>                 finish an upgrade that was cut off
//   with look and upgrade: --seed <file> and --runtime <folder or address>, a copy brought by hand
//
// THE IDEA. Nothing is moved, replaced or deleted. Every version has a folder of its own, named with its version, under
// ~/.bonsai-garden/versions/. An upgrade points the garden at two other folders (git config core.hooksPath, bonsai.core,
// bonsai.rt) and going back points the garden at the old ones again. Another garden on the old folders notices nothing.
//
// THE ORDER.
//   1 look      an unfinished upgrade comes first. Then the installed versions and the published ones.
//   2 refuse    uncommitted changes, a downgrade, a runtime edited by hand, a garden whose own check already fails.
//   3 check     the new package is fetched into a temporary folder and checked by the OLD seed's checker, against the
//               published keys. Only after its ok is anything of it run: its own code then checks the new runtime.
//   4 ask       once. Until the yes, nothing outside the temporary folder has been written.
//   5 record    the two folders are put in place, then the record of the way back is written to disk.
//   6 switch    the new seed's install-runtime --upgrade, then the new runtime's host-service install.
//   7 check     the runtime's doctor and the server's probe.
//   8 go back   when anything in 6 or 7 fails: settings, files, the old server, the old doctor and probe.
//
// THE RECORD. ~/.bonsai-garden/upgrades/<garden id>/unfinished.json while an upgrade is under way, renamed to
// <time>.json when it is over; the old files it names lie beside it in files/, by their sha256. It is made with a link, so
// two upgrades of one garden cannot both begin, and each change replaces it whole. A cut-off one is taken up by one run only:
// each claims it first, in a file of its own beside it, and the claim of a run that has ended counts for nothing.
// It holds folders, versions, git settings and files the garden already keeps in git; never a key, and never the garden's
// .mcp.json, which may hold one.
//
// THE CHECK AFTER. The commit check's record, runtime.json, is written new by every upgrade and waits for the
// gardener's seal. The doctor therefore names it as a seal that does not hold. That one line passes, and only while it names
// exactly the files this upgrade wrote; any other finding sends the garden back.
//
// Going back never needs the network: the old folders are held to the sha256 taken when they were last checked.
//
// Exit: 0 done, or nothing to do · 1 the upgrade failed and the garden is back on the old version · 2 refused, nothing
// changed · 3 stopped halfway, with the commands to run by hand · 64 a wrong command.

import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import zlib from 'node:zlib';

const SEED = 'bon-sai-garden/bonsai-garden-seed';
const RUNTIME = 'bon-sai-garden/bonsai-garden-rt';
const PACKAGE = 'build/bonsai-garden-core.plugin';
const PACKAGE_VERSION = 'skills/bonsai-garden-core-plugin/assets/plugin_manifest.json';
const RELEASES = `https://api.github.com/repos/${SEED}/releases?per_page=30`;
const NOTES_PAGE = `https://github.com/${SEED}/releases`;
const raw = (repo, ref, file) => `https://raw.githubusercontent.com/${repo}/${ref}/${file}`;

const FORMAT = 'bonsai-garden-upgrade-record/1';
const SETTINGS = ['core.hooksPath', 'bonsai.core', 'bonsai.rt'];
const HOOKS = ['tools', 'hooks', 'garden'];
const DOCTOR = ['tools', 'rt', 'doctor.mjs'];
const SERVICE = ['tools', 'rt', 'host-service.mjs'];
const KEYS = ['skills', 'bonsai-garden-keys'];
const SELF = ['skills', 'bonsai-garden-upgrade', 'scripts', 'upgrade.mjs'];
const SERVER_WAIT = 300; // seconds: a first start may fetch the server's Python packages
const STEP_LIMIT = 20 * 60 * 1000; // no step of a switch runs longer than this
const MAX_BYTES = 200 * 1024 * 1024; // far above any package; an answer that never ends is not read to its end

const ULID = /^[0-9A-HJKMNP-TV-Z]{26}$/;
const SLUG = /^[a-z0-9][a-z0-9-]*$/;
const VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}(\.\d{1,4})?(-[a-z0-9.-]{1,20})?$/;

/** Ends the run: `code` as in the header, `message` for the gardener. */
class Stop extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}
const refuse = (m) => new Stop(2, `${m}\nNothing was changed.`);
const wrong = (m) => new Stop(64, m);
/** A step of the switch that did not work; the garden goes back. */
class Failed extends Error {}

const say = (s = '') => console.log(s);
const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex');
const exists = (p) => fs.existsSync(p);
const real = (p) => {
  try {
    return fs.realpathSync(p);
  } catch {
    return path.resolve(p);
  }
};
const inside = (p, dir) => real(p) === real(dir) || real(p).startsWith(real(dir) + path.sep);
const readOr = (file, other = null) => {
  try {
    return fs.readFileSync(file);
  } catch {
    return other;
  }
};
/** One of this machine's own JSON files, or null. */
const own = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};
/** A word for a shell line a person may paste. */
const word = (s) => (/^[A-Za-z0-9_./:@%+=,-]+$/.test(s) ? s : `'${String(s).replaceAll("'", "'\\''")}'`);
const line = (...words) => words.map(word).join(' ');
const indent = (text, by = '    ') =>
  String(text)
    .split('\n')
    .map((l) => (l.trim() ? by + l : ''))
    .join('\n');
/** What a program said, short enough to show: its last lines, without control characters. */
const tail = (text, n = 12) => plain(text).trim().split('\n').slice(-n).join('\n');
const plain = (text) =>
  String(text)
    .replace(/[^\P{Cc}\r\n\t]\[[0-9;]*[A-Za-z]/gu, '')
    .replace(/[^\P{Cc}\n\t]/gu, '');

const numbers = (v) => {
  const n = v.split('-')[0].split('.').map(Number);
  return [n[0], n[1], n[2], n[3] ?? 0];
};
/** Below, at or above 0 as version `a` is older than, the same as or newer than `b`. The label (-rc) does not count. */
const compare = (a, b) => {
  const [x, y] = [numbers(a), numbers(b)];
  for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
};
const release = (v) => v.split('-')[0].split('.').slice(0, 3).join('.');

// ── this machine ─────────────────────────────────────────────────────────────────────────────────────────────────────

const HOME = os.homedir();
const HOST = path.join(HOME, '.bonsai-garden');
const VERSIONS = path.join(HOST, 'versions');

/** What the programs of an upgrade are run with. A variable that names another garden, another repository or another git
 *  folder is left out: every step names its garden itself, and the server keeps the memory setting it has. */
const ENV = { ...process.env, GIT_TERMINAL_PROMPT: '0' };
for (const k of Object.keys(ENV))
  if (/^GIT_(DIR|WORK_TREE|INDEX_FILE|COMMON_DIR|OBJECT_DIRECTORY|PREFIX|CONFIG|CONFIG_PARAMETERS)$/.test(k))
    delete ENV[k];
for (const k of ['BONSAI_GARDEN', 'BONSAI_REPOS_ROOT', 'BONSAI_KEY_HOME', 'BONSAI_MEMORY_REPO']) delete ENV[k];

function run(cmd, args, { cwd, timeout = 120000 } = {}) {
  const r = spawnSync(cmd, args, { cwd, env: ENV, encoding: 'utf8', timeout, maxBuffer: 64 * 1024 * 1024 });
  return { code: r.error ? null : r.status, stdout: r.stdout || '', out: `${r.stdout || ''}${r.stderr || ''}` };
}
const node = (args, opts) => run(process.execPath, args, opts);
const git = (pot, ...args) => run('git', ['-C', pot, ...args]);

/** Run one step of a switch, its process id on record while it runs: a killed upgrade leaves it known what still works. */
function step(rec, args) {
  return new Promise((resolve) => {
    const c = spawn(process.execPath, args, { env: ENV, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    for (const s of [c.stdout, c.stderr]) s.setEncoding('utf8').on('data', (d) => (out += d));
    if (c.pid) save(rec, { child: { pid: c.pid, runs: path.basename(args[0]) } });
    const timer = setTimeout(() => c.kill('SIGKILL'), STEP_LIMIT);
    const end = (code) => {
      clearTimeout(timer);
      save(rec, { child: null });
      resolve({ code, out });
    };
    c.once('error', (e) => {
      out += e.message;
      end(null);
    });
    c.once('exit', (code) => setTimeout(() => end(code), 50)); // 'exit', not 'close': a server it started may hold its pipes
  });
}

const alive = (pid, runs) => {
  if (!Number.isInteger(pid) || pid < 2 || pid === process.pid) return false;
  const r = run('ps', ['-o', 'command=', '-p', String(pid)]);
  return r.code === 0 && r.stdout.includes(runs);
};

/** The bytes at an address. No answer refuses; nothing half read is used. */
async function fetchBytes(url, seconds) {
  let why = '';
  for (let i = 0; i < 2; i++) {
    try {
      const r = await globalThis.fetch(url, {
        signal: AbortSignal.timeout(seconds * 1000),
        headers: { 'user-agent': 'bonsai-garden-upgrade' },
      });
      if (r.status !== 200) {
        why = `it answered ${r.status}`;
        if (r.status < 500 && r.status !== 429) break;
        continue;
      }
      if (Number(r.headers.get('content-length')) > MAX_BYTES) throw new Error('the answer is too large');
      const b = Buffer.from(await r.arrayBuffer());
      if (b.length > MAX_BYTES) throw new Error('the answer is too large');
      return b;
    } catch (e) {
      why = e.name === 'TimeoutError' ? 'no answer in time' : e.cause?.code || e.message;
    }
  }
  throw refuse(`I could not read ${url} (${why}). Check your internet connection and try again.`);
}
/** One text field of a JSON answer; only the named fields of an answer are ever read. */
async function fetchJson(url) {
  const b = await fetchBytes(url, 30);
  try {
    return JSON.parse(b.toString('utf8'));
  } catch {
    throw refuse(`${url} did not answer in the form I expect. Try again later.`);
  }
}

/** A package (.plugin, .zip) unpacked into `dir`. Its names are checked first: nothing is written outside `dir`. */
function unpack(bytes, dir) {
  const bad = (m) => refuse(`The package cannot be unpacked (${m}). Fetch it again.`);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65535); i--)
    if (bytes.readUInt32LE(i) === 0x06054b50) {
      end = i;
      break;
    }
  if (end < 0) throw bad('it is not a package, or it arrived cut off');
  const count = bytes.readUInt16LE(end + 10);
  let at = bytes.readUInt32LE(end + 16);
  let total = 0;
  const files = new Map();
  try {
    for (let i = 0; i < count; i++) {
      if (bytes.readUInt32LE(at) !== 0x02014b50) throw new Error('its list of files is broken');
      const [flags, method] = [bytes.readUInt16LE(at + 8), bytes.readUInt16LE(at + 10)];
      const [packed, size] = [bytes.readUInt32LE(at + 20), bytes.readUInt32LE(at + 24)];
      const [n, x, c] = [28, 30, 32].map((o) => bytes.readUInt16LE(at + o));
      const kind = (bytes.readUInt32LE(at + 38) >>> 16) & 0o170000;
      const head = bytes.readUInt32LE(at + 42);
      const name = bytes.toString('utf8', at + 46, at + 46 + n);
      at += 46 + n + x + c;
      if (name.endsWith('/')) continue;
      const parts = name.split('/');
      if (
        !name ||
        name.includes('\\') ||
        name.includes('\0') ||
        name.includes(':') ||
        parts.some((p) => !p || p === '.' || p === '..')
      )
        throw new Error(`a name in it points outside: ${JSON.stringify(name)}`);
      if (kind && kind !== 0o100000) throw new Error(`${name} is a link, not a file`);
      if (flags & 1) throw new Error(`${name} is locked with a password`);
      if (method !== 0 && method !== 8) throw new Error(`${name} is packed in a way I do not read`);
      if (files.has(name)) throw new Error(`${name} is in it twice`);
      total += size;
      if (total > MAX_BYTES) throw new Error('it is too large');
      if (bytes.readUInt32LE(head) !== 0x04034b50) throw new Error(`${name} is not where its list says`);
      const from = head + 30 + bytes.readUInt16LE(head + 26) + bytes.readUInt16LE(head + 28);
      const body = bytes.subarray(from, from + packed);
      const data = method ? zlib.inflateRawSync(body, { maxOutputLength: Math.max(size, 1) }) : body;
      if (data.length !== size) throw new Error(`${name} arrived cut off`);
      files.set(name, data);
    }
  } catch (e) {
    throw bad(e.message);
  }
  for (const [name, data] of files) {
    const p = path.join(dir, ...name.split('/'));
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, data);
  }
}

// ── a seed: the plugin's folder, or a clone ──────────────────────────────────────────────────────────────────────────

/** What the seed in `dir` says it is, unchecked: { dir, kind, version, manifest, sha }; null when it is no seed. */
function seedAt(dir) {
  for (const [kind, manifest, versionIn] of [
    ['package', 'MANIFEST.json', '.claude-plugin/plugin.json'],
    ['clone', 'SEED-MANIFEST.json', PACKAGE_VERSION],
  ]) {
    const buf = readOr(path.join(dir, manifest));
    const version = own(path.join(dir, versionIn))?.version;
    if (
      buf &&
      typeof version === 'string' &&
      VERSION.test(version) &&
      exists(path.join(dir, ...KEYS, 'bin', 'keys.mjs'))
    )
      return { dir, kind, version, manifest, sha: sha256(buf) };
  }
  return null;
}

/** [] when every file the seed's manifest names is here, byte for byte, and the manifest is the one of `sha`. No network. */
function changedIn(seed, sha = seed.sha) {
  const buf = readOr(path.join(seed.dir, seed.manifest));
  if (!buf || sha256(buf) !== sha) return [seed.manifest];
  const m = own(path.join(seed.dir, seed.manifest));
  const listed =
    seed.kind === 'clone'
      ? (m?.files ?? []).map((f) => [f.path, f.sha256])
      : Object.entries(m?.files ?? {}).map(([k, v]) => [k.slice(k.indexOf('/') + 1), v]);
  if (!listed.length) return [seed.manifest];
  return listed.filter(([p, want]) => sha256(readOr(path.join(seed.dir, p), '')) !== want).map(([p]) => p);
}

/** The checker a seed carries: the one its skills run first, or, in a clone, the source of it. */
const checkerOf = (seed) =>
  [
    [...KEYS, 'scripts', 'integrity', 'verify-manifest.mjs'],
    ['skills', 'bonsai', 'scripts', 'integrity', 'verify-manifest.mjs'],
    ['skills', 'bonsai-garden-core-plugin', 'scripts', 'verify-manifest.mjs'],
  ]
    .map((p) => path.join(seed.dir, ...p))
    .find((p) => exists(p) && (seed.kind === 'package') === p.includes(`${path.sep}integrity${path.sep}`));

/** Ask `by`'s checker about the package in `dir`, against the published keys: { ok, said }. */
function check(by, dir) {
  const checker = checkerOf(by);
  if (!checker) return { ok: false, said: `${by.dir} carries no checker` };
  const r = node([checker, '--dir', dir]);
  const first = r.out.trim().split('\n')[0];
  return {
    ok: r.code === 0 && /^ok\s/.test(first) && /· keys published(\s|$)/.test(first),
    said: first || `exit ${r.code}`,
  };
}
/** Why a check did not pass: with no answer from the published keys that is all there is to say. */
const because = (text, said) =>
  /keys-unreachable/.test(said)
    ? refuse(
        'I could not reach the published keys at bon-sai.garden, so nothing can be checked. Check your internet connection and try again.',
      )
    : refuse(`${text} It said:\n${indent(said)}`);

/** The installed seed, checked by its own checker: it is what the new one is judged by, and it is the way back. */
function checkInstalled(seed) {
  if (seed.kind === 'package') return check(seed, seed.dir);
  const changed = changedIn(seed);
  if (changed.length) return { ok: false, said: `changed since it was published: ${changed.slice(0, 5).join(', ')}` };
  const sign = path.join(seed.dir, 'skills', 'bonsai-garden-sign', 'bin', 'sign.mjs');
  const r = node([sign, 'verify-sidecar', '--file', path.join(seed.dir, seed.manifest), '--keys', 'published']);
  return { ok: r.code === 0 && /^ok\s/.test(r.out), said: tail(r.out, 3) || `exit ${r.code}` };
}

/** Folders another program keeps and may write over: the Claude app's, Claude Code's and Codex's own. */
const APPS = [
  process.env.CLAUDE_CONFIG_DIR,
  process.env.CODEX_HOME,
  path.join(HOME, '.claude'),
  path.join(HOME, '.codex'),
  path.join(HOME, 'Library', 'Application Support', 'Claude'),
  path.join(HOME, '.config', 'Claude'),
].filter(Boolean);
const inApp = (dir) => APPS.some((a) => inside(dir, a));

const lib = (seed, ...p) => import(pathToFileURL(path.join(seed.dir, ...p)).href);
const manifestLib = (seed) => lib(seed, ...KEYS, 'lib', 'rt-manifest.mjs');

// ── the garden ───────────────────────────────────────────────────────────────────────────────────────────────────────

const setting = (pot, key) => {
  const r = git(pot, 'config', '--local', '--get', key);
  return r.code === 0 ? r.stdout.replace(/\n$/, '') : null;
};

/** What the garden says of itself: its id, its three settings, the record of its server on this machine. */
function gardenAt(dir) {
  const pot = real(dir);
  if (!exists(path.join(pot, '.git')))
    throw refuse(`${pot} is not a garden: it has no git history. Name the garden's folder with --pot.`);
  const g = own(path.join(pot, 'garden.json'));
  if (!g || !ULID.test(g.garden || ''))
    throw refuse(`${pot} is not a planted garden yet: it has no garden.json with the garden's id.`);
  const service = path.join(HOST, 'services', `${g.garden}.json`);
  return {
    pot,
    id: g.garden,
    gardener: SLUG.test(g.gardener || '') ? g.gardener : '<you>',
    settings: Object.fromEntries(SETTINGS.map((k) => [k, setting(pot, k)])),
    service,
    server: serverIn(service),
    upgrades: path.join(HOST, 'upgrades', g.garden),
  };
}

/** The garden's server, as its record on this machine has it, or null. */
function serverIn(service) {
  const s = own(service);
  if (s?.status !== 'installed') return null;
  return {
    name: String(s.name),
    client: s.client === 'codex' ? 'codex' : 'claude',
    launcher: s.launcher || null,
    app: s.app || null,
    label: s.label || null,
    port: s.port || null,
    rt: s.rt || null,
  };
}

/** The runtime's doctor, and the server's probe when the garden has a server: [] when all is well, else what they said.
 *  `unsealed`: the garden's files this upgrade has just written, which wait for the gardener's seal. */
function health(g, rt, unsealed = []) {
  const said = [];
  const d = node([path.join(rt, ...DOCTOR), '--pot', g.pot], { timeout: STEP_LIMIT });
  const fails = d.out.split('\n').filter((l) => /^FAIL\b/.test(l));
  const left = fails.filter((l) => !onlyUnsealed(l, unsealed));
  if (left.length) said.push(...left);
  else if (d.code !== 0 && !(d.code === 1 && fails.length)) said.push(tail(d.out) || `the doctor ended with ${d.code}`);
  if (g.server && !said.length) {
    const p = node([path.join(rt, ...SERVICE), 'probe', '--pot', g.pot], { timeout: STEP_LIMIT });
    if (p.code !== 0) said.push(...p.out.split('\n').filter((l) => /^(FAIL|STOP)\b/.test(l)), tail(p.out, 1));
    else if (!startsFrom(g, rt)) said.push(`the garden server answers, but it is not the one in ${rt}`);
  }
  return said.map((l) => plain(l).trim()).filter(Boolean);
}
/** Is this the doctor's line about seals, and does it name nothing but files of `unsealed`? It shows five at most. */
function onlyUnsealed(l, unsealed) {
  const m = /^FAIL\s+seals\s+(\d+) of \d+ committed file\(s\) do not verify: (.*)$/.exec(l);
  if (!m) return false;
  const named = m[2].split('; ')[0].split(', ');
  return named.length === Number(m[1]) && named.every((n) => unsealed.some((f) => n === `${f} hash-mismatch`));
}

/** Files of the garden an upgrade may write, and the lines it may add to the two that only grow. */
const RUNTIME_JSON = 'runtime.json';
const GROWS = {
  '.gitignore': [
    '# host litter: never in a commit (written by install-runtime)',
    '.DS_Store',
    'Thumbs.db',
    '.mcp.json',
    '.bonsai/',
  ],
  'info/exclude': ['/.claude/skills/'],
};
const MADE = { 'AGENTS.md': 'title: "This pot\'s AGENTS.md:', 'CLAUDE.md': 'title: "This pot\'s CLAUDE.md:' }; // only where there is none
const TOUCHED = [RUNTIME_JSON, '.gitignore', 'info/exclude', ...Object.keys(MADE)];
const sealOf = (f) => `.${f}.bonsaisig`;
const placeOf = (g, f) =>
  f === 'info/exclude'
    ? path.resolve(g.pot, git(g.pot, 'rev-parse', '--git-path', 'info/exclude').stdout.trim())
    : path.join(g.pot, f);
const linksIn = (g) => {
  try {
    return fs.readdirSync(path.join(g.pot, '.claude', 'skills')).sort();
  } catch {
    return null;
  }
};
/** The file that defines the garden's server for PM2 or launchd. */
const definitionOf = (g) =>
  g.server?.label
    ? path.join(HOME, 'Library', 'LaunchAgents', `${g.server.label}.plist`)
    : path.join(HOST, 'services', g.id, 'pm2-ecosystem.json');

/** Start the server of the runtime in `rt`, whatever runs now. The service leaves a running server alone when its record
 *  carries the hash of what it is about to start. A start that was cut off, or halted before that record was written,
 *  leaves the other runtime running behind such a record. So the hash goes first: then the service always restarts. */
function startServer(g, rec, rt) {
  const s = own(g.service);
  if (s) writeWhole(g.service, textOf({ ...s, hash: null }));
  return step(rec, installServer(g, rt));
}

/** Does that file start the server of the runtime in `rt`? The probe cannot tell: a server does not say its runtime. */
function startsFrom(g, rt) {
  const text = String(readOr(definitionOf(g), ''))
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
  return [rt, real(rt)].some((p) => text.includes(JSON.stringify(p + path.sep).slice(1, -1)));
}

/** `git status`, but for the names in `but`: [] when everything is committed. */
const uncommitted = (g, but = []) =>
  git(g.pot, 'status', '--porcelain', '-z', '--untracked-files=all')
    .stdout.split('\0')
    .filter((l) => l && !but.includes(l.slice(3)))
    .map((l) => l.slice(3));

// ── the record ───────────────────────────────────────────────────────────────────────────────────────────────────────

const unfinishedFile = (g) => path.join(g.upgrades, 'unfinished.json');

/** Written whole and flushed to the disk, or not at all. `first`: only when there is none yet. */
function writeWhole(file, bytes, { first = false } = {}) {
  const tmp = `${file}.${process.pid}-${crypto.randomBytes(3).toString('hex')}.tmp`;
  const fd = fs.openSync(tmp, 'wx', 0o600);
  try {
    fs.writeSync(fd, bytes);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  try {
    if (first) fs.linkSync(tmp, file);
    else fs.renameSync(tmp, file);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
  flush(path.dirname(file));
}
function flush(dir) {
  try {
    const fd = fs.openSync(dir, 'r');
    fs.fsyncSync(fd);
    fs.closeSync(fd);
  } catch {
    /* a system that cannot flush a folder */
  }
}
const textOf = (rec) => `${JSON.stringify(rec, null, 2)}\n`;
function save(rec, change) {
  Object.assign(rec, change);
  writeWhole(path.join(HOST, 'upgrades', rec.garden, 'unfinished.json'), textOf(rec));
}
const readRecord = (file) => {
  const r = own(file);
  return r?.format === FORMAT && Array.isArray(r.done) && r.from && r.to && r.settings && r.files ? r : null;
};
/** The upgrade that is over goes from unfinished.json to a name of its own. */
function close(g, rec, status) {
  save(rec, { status, child: null, pid: null, ended: new Date().toISOString() });
  shelve(g, rec);
}
const shelve = (g, rec) => {
  fs.renameSync(
    unfinishedFile(g),
    path.join(g.upgrades, `${rec.began.replace(/[-:]/g, '').replace(/\..*$/, 'Z')}.json`),
  );
  for (const n of claims(g)) fs.rmSync(claimFile(g, n), { force: true });
  flush(g.upgrades);
};

const claimFile = (g, n) => `${unfinishedFile(g)}.${n}`;
const claims = (g) =>
  fs
    .readdirSync(g.upgrades)
    .map((f) => /^unfinished\.json\.(\d+)$/.exec(f)?.[1])
    .filter(Boolean)
    .map(Number)
    .sort((a, b) => a - b);
const RUNNING = 'An upgrade of this garden is running right now, in another window. Let it end first.';
/** Take the cut-off upgrade for this run alone. The first free number wins, and only when the run behind every number
 *  before it has ended; then the record has to be the one that was read, or another run has been at it since. */
function claim(g, read) {
  for (let n = 0; ; n++) {
    try {
      writeWhole(claimFile(g, n), String(process.pid), { first: true });
    } catch (e) {
      if (e.code !== 'EEXIST') throw refuse(`I could not write beside the record (${e.message}).`);
      if (alive(Number(readOr(claimFile(g, n))), 'upgrade.mjs')) throw refuse(RUNNING);
      continue;
    }
    if (readOr(unfinishedFile(g))?.equals(read)) return;
    fs.rmSync(claimFile(g, n));
    throw refuse(RUNNING);
  }
}

/** The upgrade that was cut off, or null. One that is still running, or whose last step is, refuses. `resume`: this run
 *  goes on with it, so it is claimed. */
function unfinished(g, resume = false) {
  const file = unfinishedFile(g);
  const read = readOr(file);
  if (!read) return null;
  const rec = readRecord(file);
  if (!rec)
    throw new Stop(
      3,
      `The record of an upgrade is here, but I cannot read it: ${file}\nTouch nothing, and show it to someone who knows this garden.`,
    );
  if (alive(rec.pid, 'upgrade.mjs')) throw refuse(RUNNING);
  if (rec.child && alive(rec.child.pid, rec.child.runs))
    throw refuse('The last step of an upgrade that was cut off is still running. Wait a minute, then try again.');
  const over = rec.status === 'done' || rec.status === 'went-back';
  if (resume && !over) knownServer(g, rec, { ...rec.server, rt: g.server?.rt ?? rec.to.runtime });
  if (over || resume) claim(g, read);
  if (over) {
    shelve(g, rec); // it was over; only its name was missing
    return null;
  }
  return rec;
}

/** The newest upgrade that went well and was not taken back, or null. */
function lastUpgrade(g) {
  if (!exists(g.upgrades)) return null;
  const names = fs.readdirSync(g.upgrades).filter((n) => /^\d{8}T\d{6}Z\.json$/.test(n));
  for (const n of names.sort().reverse()) {
    const rec = readRecord(path.join(g.upgrades, n));
    if (rec?.status === 'done') return rec;
  }
  return null;
}
/** What is not where this upgrade left it: the three settings and runtime.json, in words. */
function movedOn(g, rec) {
  const left = {
    'core.hooksPath': path.join(rec.to.runtime, ...HOOKS),
    'bonsai.core': rec.to.seed,
    'bonsai.rt': rec.to.runtime,
  };
  const out = SETTINGS.filter((k) => g.settings[k] !== left[k]).map(
    (k) => `the git setting ${k} is ${g.settings[k] ?? 'not set'}; the upgrade set it to ${left[k]}`,
  );
  if (sha256(readOr(path.join(g.pot, RUNTIME_JSON), '')) !== rec.files[RUNTIME_JSON].after)
    out.push(`${RUNTIME_JSON} is not the one the upgrade wrote`);
  return out;
}
/** Refuses unless the garden's server is `want`: going on with another one would leave it running on the wrong runtime. */
function knownServer(g, rec, want) {
  const now = g.server;
  if (!rec.server && !now) return;
  if (rec.server && now && Object.keys(now).every((k) => now[k] === want[k])) return;
  const tell = (s) =>
    s
      ? `${s.name}, for ${s.client === 'codex' ? 'Codex' : 'Claude Code'}, run by ${s.launcher}, on port ${s.port}, from ${s.rt}`
      : 'none';
  const service = path.join(g.settings['bonsai.rt'] ?? rec.to.runtime, ...SERVICE);
  const lines = now ? [line('node', service, 'uninstall', '--pot', g.pot)] : [];
  if (rec.server) {
    const { name, client, launcher, port } = want;
    const more = [...(client === 'codex' ? ['--client', client] : []), '--launcher', launcher, '--port', String(port)];
    lines.push(line('node', service, 'install', '--pot', g.pot, '--name', name, ...more));
  }
  throw refuse(
    `The garden server is not the one this upgrade knows, so I leave everything as it is.\n` +
      `  the upgrade knows: ${tell(rec.server && want)}\n  now:               ${tell(now)}\n` +
      `${rec.server ? 'Put the server back with this, then try again:' : 'Take the server out with this, then try again. You can install it again afterwards:'}\n${indent(lines.join('\n'), '  ')}`,
  );
}

const versionsOf = (x) => `seed ${x.seedVersion} and runtime ${x.runtimeVersion}`;
const command = (g, verb, ...more) => line('node', real(fileURLToPath(import.meta.url)), verb, '--pot', g.pot, ...more);

function sayUnfinished(g, rec) {
  say(
    rec.later
      ? `Going back to the old version was cut off. The garden stands between the two versions.`
      : `An upgrade of this garden was cut off. It stands between ${versionsOf(rec.from)}, and ${versionsOf(rec.to)}.`,
  );
  say('Choose one:');
  say(`  go back to the old version:  ${command(g, 'back')}`);
  say(`  finish the upgrade:          ${command(g, 'finish')}`);
}

// ── 1 to 3: look, refuse early, fetch and check ──────────────────────────────────────────────────────────────────────

/** The installed pair, read and held to the garden's own record of it. */
async function installed(g) {
  const [hooks, core, rt] = SETTINGS.map((k) => g.settings[k]);
  if (!core || !rt || !hooks) throw refuse('This garden has no runtime installed, so there is nothing to upgrade.');
  const seed = seedAt(core);
  if (!seed)
    throw refuse(
      `The garden's seed should be in ${core}, and I find no published seed there. ` +
        'Point the garden at a published seed first: run install-runtime from it, as at the planting.',
    );
  if (real(hooks) !== real(path.join(rt, ...HOOKS)))
    throw refuse(
      `This garden's commit check is ${hooks}, not the runtime's. An upgrade would take it over, so I leave it alone.`,
    );
  const ok = checkInstalled(seed);
  if (!ok.ok)
    throw because(`The garden's own seed in ${core} does not pass its check, so it cannot judge a new one.`, ok.said);
  const M = await manifestLib(seed);
  let record;
  try {
    record = M.readRecord(path.join(g.pot, RUNTIME_JSON));
  } catch (e) {
    throw refuse(`I cannot read which runtime this garden installed: ${e.message}`);
  }
  const v = M.verifyTree(rt, record);
  if (!v.ok)
    throw refuse(
      `The runtime in ${rt} is not as it was installed: ${v.problems
        .slice(0, 3)
        .map((p) => p.what)
        .join('; ')}. It is your way back, so it has to be whole. Take the change out, then try again.`,
    );
  return { seed, runtime: { dir: rt, version: record.version, sha: v.manifestSha } };
}

/** What is published now: the newest seed with its notes, and the runtime. */
async function published(o) {
  const out = { notes: [], tag: null, seedVersion: null, runtimeVersion: null };
  if (!o.seed) {
    const list = await fetchJson(RELEASES);
    const all = (Array.isArray(list) ? list : [])
      .filter(
        (r) => r && r.draft !== true && typeof r.tag_name === 'string' && VERSION.test(r.tag_name.replace(/^v/, '')),
      )
      .map((r) => ({
        tag: r.tag_name,
        version: r.tag_name.replace(/^v/, ''),
        text: typeof r.body === 'string' ? r.body : '',
      }))
      .sort((a, b) => compare(b.version, a.version));
    if (!all.length) throw refuse(`I find no published version at ${NOTES_PAGE}.`);
    out.tag = all[0].tag;
    out.notes = all;
    out.seedVersion = String((await fetchJson(raw(SEED, out.tag, PACKAGE_VERSION)))?.version);
    if (!VERSION.test(out.seedVersion)) throw refuse(`The published seed ${out.tag} names no version I can read.`);
  }
  if (!o.runtime) {
    out.runtimeVersion = String((await fetchJson(raw(RUNTIME, 'HEAD', 'RT-MANIFEST.json')))?.version);
    if (!VERSION.test(out.runtimeVersion)) throw refuse('The published runtime names no version I can read.');
  }
  return out;
}

/** The new seed in a temporary folder, unpacked and passed by the old seed's checker. Nothing of it has run. */
async function fetchSeed(o, pub, old, tmp) {
  let bytes;
  if (o.seed) {
    bytes = readOr(path.resolve(o.seed));
    if (!bytes) throw refuse(`I cannot read ${o.seed}.`);
  } else bytes = await fetchBytes(raw(SEED, pub.tag, PACKAGE), 900);
  const dir = path.join(tmp, 'seed');
  fs.mkdirSync(dir);
  unpack(bytes, dir);
  const ok = check(old, dir);
  if (!ok.ok) throw because('The new seed does not pass the check of the seed you have, so I stop here.', ok.said);
  const seed = seedAt(dir);
  const m = own(path.join(dir, 'MANIFEST.json'));
  const trusted = own(path.join(old.dir, ...KEYS, 'rt-minimum.json'))?.signers ?? [];
  if (
    seed?.kind !== 'package' ||
    m.slug !== path.basename(PACKAGE, '.plugin') ||
    m.version !== seed.version ||
    !trusted.includes(m.owner)
  )
    throw refuse('The package passes its check, but it is not a published seed.');
  if (!o.seed && (seed.version !== pub.seedVersion || release(seed.version) !== release(pub.tag.replace(/^v/, ''))))
    throw refuse(`The page says ${pub.tag}, and the package in it is ${seed.version}. Try again later.`);
  return seed;
}

/** The new runtime in a temporary folder, checked by the new seed's own rules (the seed has passed its check by now). */
async function fetchRuntime(o, pub, seed, tmp) {
  const dir = path.join(tmp, 'runtime');
  const from = o.runtime || `https://github.com/${RUNTIME}.git`;
  const local = !/^[a-z]+:\/\//.test(from);
  if (local && !exists(from)) throw refuse(`I cannot read ${from}.`);
  if (local && !exists(path.join(from, '.git')))
    fs.cpSync(path.resolve(from), dir, { recursive: true, verbatimSymlinks: true });
  else {
    const c = run(
      'git',
      ['-c', 'core.hooksPath=/dev/null', 'clone', '--quiet', ...(local ? [] : ['--depth', '1']), '--', from, dir],
      { timeout: 900000 },
    );
    if (c.code !== 0)
      throw refuse(
        `I could not fetch the runtime from ${from} (${tail(c.out, 1)}). Check your internet connection and try again.`,
      );
  }
  const M = await manifestLib(seed);
  const minimum = M.readMinimum(path.join(seed.dir, ...KEYS, 'rt-minimum.json'));
  const v = M.verifyTree(dir);
  const version = v.manifest?.version;
  if (v.manifest && v.manifest.name === minimum.name && !M.atLeast(version, minimum['min-version']))
    throw refuse(
      `The runtime ${version} is too old for the new seed, which needs ${minimum['min-version']} or newer. Try again when a newer one is out.`,
    );
  const seal = M.manifestSeal(dir, minimum);
  const bad = v.problems.map((p) => p.what);
  if (v.manifest && v.manifest.name !== minimum.name) bad.push(`it is ${v.manifest.name}`);
  if (seal.problem) bad.push(seal.problem.what);
  if (bad.length)
    throw refuse(`The new runtime does not pass its check, so I stop here: ${bad.slice(0, 3).join('; ')}`);
  const a = await askKeys(seed, seal.data);
  if (a.status !== 'signature-vouched')
    throw because(
      "The new runtime's seal is not confirmed by the published keys, so I stop here.",
      `${a.status}: ${a.reason || ''}`,
    );
  if (!o.runtime && version !== pub.runtimeVersion)
    throw refuse('The published runtime changed while I was reading it. Try again.');
  return { dir, version, sha: v.manifestSha };
}
const askKeys = async (seed, seal) =>
  (await lib(seed, 'skills', 'bonsai-garden-mark', 'origin.mjs')).makeOrigin().ask(seal);

const folderFor = (name, version) => path.join(VERSIONS, `${name}-${version}`);

/** A folder that is there already, from another garden's upgrade, is used when it holds exactly the same; else refused. */
function free(dir, sha, manifest) {
  if (!exists(dir)) return;
  if (sha256(readOr(path.join(dir, manifest), '')) !== sha)
    throw refuse(
      `${dir} is there already and does not hold this version as published. Move that folder aside, then try again.`,
    );
}

/** Steps 1 to 3. { upToDate } or the whole plan of an upgrade, with a temporary folder the caller removes. */
async function prepare(g, o, tmp) {
  const old = await installed(g);
  const pub = await published(o);
  const newerSeed = o.seed ? 1 : compare(pub.seedVersion, old.seed.version);
  const newerRuntime = o.runtime ? 1 : compare(pub.runtimeVersion, old.runtime.version);
  if (newerSeed < 0 || newerRuntime < 0) throw downgrade(old, pub);
  if (!newerSeed && !newerRuntime) return { upToDate: old };
  const dirty = uncommitted(g);
  if (dirty.length)
    throw refuse(
      `The garden has changes that are not committed: ${dirty.slice(0, 5).join(', ')}${dirty.length > 5 ? ` and ${dirty.length - 5} more` : ''}. ` +
        'Commit them or put them aside, then try again.',
    );
  const seed = await fetchSeed(o, pub, old.seed, tmp);
  const runtime = newerRuntime ? await fetchRuntime(o, pub, seed, tmp) : { ...old.runtime };
  if (compare(seed.version, old.seed.version) < 0 || compare(runtime.version, old.runtime.version) < 0)
    throw downgrade(old, { seedVersion: seed.version, runtimeVersion: runtime.version });
  if (compare(runtime.version, old.runtime.version) === 0 && runtime.sha !== old.runtime.sha)
    throw refuse(`Both runtimes say they are ${runtime.version}, and they are not the same. That is no upgrade.`);
  if (seed.sha === old.seed.sha && runtime.sha === old.runtime.sha) return { upToDate: old };
  const minimum = own(path.join(seed.dir, ...KEYS, 'rt-minimum.json'))['min-version'];
  if (compare(runtime.version, minimum) < 0)
    throw refuse(
      `The runtime ${runtime.version} is too old for the new seed, which needs ${minimum} or newer. Try again when a newer one is out.`,
    );
  const to = {
    seed: folderFor('seed', seed.version),
    runtime: runtime.sha === old.runtime.sha ? old.runtime.dir : folderFor('runtime', runtime.version),
  };
  free(to.seed, seed.sha, seed.manifest);
  if (to.runtime !== old.runtime.dir) free(to.runtime, runtime.sha, 'RT-MANIFEST.json');
  let kept = null;
  if (inApp(old.seed.dir)) {
    kept = folderFor('seed', old.seed.version);
    free(kept, old.seed.sha, old.seed.manifest);
  }
  const ill = health(g, old.runtime.dir);
  if (ill.length)
    throw refuse(
      `The garden's own check already finds something today. Put that right first, or I could not tell whether the upgrade worked. It said:\n${indent(ill.join('\n'))}`,
    );
  return {
    old,
    seed,
    runtime,
    to,
    kept,
    notes: pub.notes.filter((n) => compare(n.version, release(old.seed.version)) > 0),
  };
}
const downgrade = (old, now) =>
  refuse(
    `This garden is on seed ${old.seed.version} and runtime ${old.runtime.version}. What I would install is older: ` +
      `seed ${now.seedVersion ?? old.seed.version}, runtime ${now.runtimeVersion ?? old.runtime.version}. An upgrade never goes to an older version.`,
  );

// ── 4: explain, and ask once ─────────────────────────────────────────────────────────────────────────────────────────

const yesFor = (p) => `${p.seed.version}+${p.runtime.version}`;

/** Kin whose body in the garden is older than the one the new seed carries: named, never changed. */
function olderBodies(g, seed) {
  const rows = own(path.join(g.pot, 'agents', 'registry.json'))?.agents;
  const versionIn = (dir) => /^version:\s*['"]?([^'"\s]+)/m.exec(String(readOr(path.join(dir, 'SKILL.md'), '')))?.[1];
  const out = [];
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!r || !SLUG.test(r.slug || '') || typeof r.path !== 'string') continue;
    const [here, there] = [versionIn(path.resolve(g.pot, r.path)), versionIn(path.join(seed.dir, 'skills', r.slug))];
    if (here && there && VERSION.test(here) && VERSION.test(there) && compare(there, here) > 0)
      out.push(`${r.slug}: ${here} here, ${there} published`);
  }
  return out;
}

function explain(g, p) {
  say(`There is a new version for the garden in ${g.pot}.`);
  say();
  say(`  seed      ${p.old.seed.version}  ->  ${p.seed.version}`);
  say(`  runtime   ${p.old.runtime.version}  ->  ${p.runtime.version}`);
  say();
  say('The seed holds Bonsai and the skills. The runtime holds the commit check and the garden server.');
  say('Both new versions have passed their check against the published keys.');
  say();
  say("What is new, from the garden's release notes:");
  say();
  for (const n of p.notes.slice(0, 6)) say(`${indent(plain(n.text).trim() || n.version, '  ')}\n`);
  if (!p.notes.length || p.notes.length > 6) say(`  The notes are at ${NOTES_PAGE}\n`);
  say('What changes:');
  say(`  - Each new version goes into a new folder, under ${VERSIONS}`);
  say('  - The garden is pointed at them: three git settings, and the file runtime.json.');
  if (g.server) say('  - The garden server restarts. Other open sessions lose the server for a moment.');
  say();
  say('What stays the same:');
  say("  - Every kin's memory and body, the keys, and your own files.");
  say('  - The old versions, in their folders. They are your way back, and other gardens may use them.');
  if (p.old.seed.kind === 'clone') {
    say(`  - Your copy of the seed in ${p.old.seed.dir}`);
    say('    The garden no longer uses that copy. A git pull there will not change the garden any more.');
  }
  if (p.kept) say('  - The plugin in the Claude app. You update that one in the app, whenever you like.');
  const older = olderBodies(g, p.seed);
  if (older.length) {
    say();
    say('A newer body is published for these kin. This upgrade does not change them:');
    for (const o of older) say(`  - ${o}`);
  }
  say();
  say('If anything goes wrong on the way, the garden goes back to the version of today.');
}

async function confirmed(g, p, o) {
  if (o.yes !== undefined) {
    if (o.yes === yesFor(p)) return true;
    throw refuse(
      `The yes was for ${o.yes}, and what is published now is ${yesFor(p)}. Read what is new above, and ask again.`,
    );
  }
  if (!process.stdin.isTTY) {
    say();
    say('Nothing was changed. Ask the gardener. When the answer is yes, run:');
    say(`  ${command(g, 'upgrade', '--yes', yesFor(p), ...brought(o))}`);
    return false;
  }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const a = (await rl.question('\nUpgrade now? Type yes, or anything else to leave it: ')).trim().toLowerCase();
  rl.close();
  if (a === 'yes' || a === 'y') return true;
  say('Nothing was changed.');
  return false;
}
const brought = (o) => [
  ...(o.seed ? ['--seed', path.resolve(o.seed)] : []),
  ...(o.runtime ? ['--runtime', o.runtime] : []),
];

// ── 5: the folders, then the record ──────────────────────────────────────────────────────────────────────────────────

/** A copy of `from` at `to`, looked at before it gets its name. A folder that is there already is left as it is. */
function place(from, to, whole) {
  if (!exists(to)) {
    fs.mkdirSync(VERSIONS, { recursive: true });
    const tmp = path.join(VERSIONS, `.incoming-${process.pid}-${crypto.randomBytes(3).toString('hex')}`);
    try {
      fs.cpSync(from, tmp, { recursive: true, verbatimSymlinks: true });
      const why = whole(tmp);
      if (why) throw refuse(`The copy in ${VERSIONS} is not whole: ${why}`);
      fs.renameSync(tmp, to);
    } catch (e) {
      if (e.code !== 'ENOTEMPTY' && e.code !== 'EEXIST')
        throw e instanceof Stop ? e : refuse(`I could not write to ${VERSIONS} (${e.message}).`);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true }); // only the unnamed copy this run made
    }
    flush(VERSIONS);
  }
  const why = whole(to);
  if (why) throw refuse(`${to} is there already, and is not whole: ${why}. Move that folder aside, then try again.`);
}

async function begin(g, p) {
  const by = p.old.seed;
  const passed = (dir) => {
    const c = check(by, dir);
    return c.ok ? null : c.said;
  };
  place(p.seed.dir, p.to.seed, passed);
  if (p.kept) place(by.dir, p.kept, (dir) => changedIn({ ...by, dir })[0] ?? null);
  const M = await manifestLib({ dir: p.to.seed });
  if (p.to.runtime !== p.old.runtime.dir)
    place(p.runtime.dir, p.to.runtime, (dir) => M.verifyTree(dir).problems[0]?.what ?? null);

  const keep = path.join(g.upgrades, 'files');
  fs.mkdirSync(keep, { recursive: true, mode: 0o700 });
  /** A file as it is now: null when there is none, else its sha256, with a copy kept under that name. */
  const kept = (file) => {
    const b = readOr(file);
    if (!b) return null;
    const sha = sha256(b);
    if (!exists(path.join(keep, sha))) writeWhole(path.join(keep, sha), b);
    return sha;
  };
  const files = {};
  for (const f of TOUCHED) {
    files[f] = { before: f in MADE ? (exists(placeOf(g, f)) ? 'there' : null) : kept(placeOf(g, f)) };
    if (f === RUNTIME_JSON || f === '.gitignore') files[f].seal = kept(placeOf(g, sealOf(f)));
  }
  const rec = {
    format: FORMAT,
    status: 'switching',
    garden: g.id,
    pot: g.pot,
    began: new Date().toISOString(),
    pid: process.pid,
    child: null,
    from: {
      seed: by.dir,
      seedVersion: by.version,
      seedKind: by.kind,
      seedManifest: by.manifest,
      seedSha: by.sha,
      keptSeed: p.kept,
      runtime: p.old.runtime.dir,
      runtimeVersion: p.old.runtime.version,
    },
    to: {
      seed: p.to.seed,
      seedVersion: p.seed.version,
      seedSha: p.seed.sha,
      runtime: p.to.runtime,
      runtimeVersion: p.runtime.version,
    },
    settings: g.settings,
    files,
    server: g.server && {
      ...g.server,
      record: kept(g.service),
      definition: sha256(readOr(definitionOf(g), '')),
      links: linksIn(g),
    },
    started: null,
    done: [],
  };
  putOnRecord(g, rec);
  return rec;
}
/** The record, on disk for the first time. The garden has to stand where it stood when this run read it. */
function putOnRecord(g, rec) {
  try {
    writeWhole(unfinishedFile(g), textOf(rec), { first: true });
  } catch (e) {
    throw refuse(
      e.code === 'EEXIST'
        ? 'Another upgrade of this garden has just begun.'
        : `I could not write the record of the way back (${e.message}).`,
    );
  }
  if (SETTINGS.every((k) => setting(g.pot, k) === g.settings[k])) return;
  fs.rmSync(unfinishedFile(g));
  throw refuse('The garden was changed while I was reading it, perhaps by another upgrade. Look again.');
}

// ── 6 and 7: switch, and check ───────────────────────────────────────────────────────────────────────────────────────

const installServer = (g, rt) => [
  path.join(rt, ...SERVICE),
  'install',
  '--pot',
  g.pot,
  '--name',
  g.server.name,
  '--wait',
  String(SERVER_WAIT),
  ...(g.server.client === 'codex' ? ['--client', 'codex'] : []),
];

async function switchOver(g, rec) {
  const did = (name) => save(rec, { done: [...rec.done, name] });
  save(rec, { status: 'switching', started: 'runtime', done: [], pid: process.pid });
  say('Pointing the garden at the new version ...');
  const keys = path.join(rec.to.seed, ...KEYS, 'bin', 'keys.mjs');
  const r = await step(rec, [
    keys,
    'install-runtime',
    '--pot',
    g.pot,
    '--from',
    rec.to.runtime,
    '--into',
    rec.to.runtime,
    '--upgrade',
  ]);
  if (r.code !== 0) throw new Failed(`the new runtime could not be installed:\n${tail(r.out)}`);
  for (const f of TOUCHED) {
    const b = readOr(placeOf(g, f));
    rec.files[f].after = b ? sha256(b) : null;
  }
  did('runtime');
  if (g.server) {
    save(rec, { started: 'server', serverTouched: true });
    say('Restarting the garden server. This can take a few minutes ...');
    const s = await startServer(g, rec, rec.to.runtime);
    if (s.code !== 0) throw new Failed(`the new server did not start:\n${tail(s.out)}`);
    did('server');
  }
  save(rec, { started: 'check' });
  say('Checking the garden ...');
  const ill = health(g, rec.to.runtime, written(rec));
  if (ill.length) throw new Failed(`the check after the upgrade found:\n${ill.join('\n')}`);
  rec.serverAfter = serverIn(g.service);
  did('check');
}
/** The garden's files this upgrade changed or made. */
const written = (rec) =>
  TOUCHED.filter(
    (f) =>
      f !== 'info/exclude' &&
      rec.files[f].after &&
      rec.files[f].after !== rec.files[f].before &&
      !(f in MADE && rec.files[f].before),
  );

/** Switch and check; when that fails, go back. */
async function switchOrBack(g, rec) {
  try {
    await switchOver(g, rec);
  } catch (e) {
    say();
    say('The upgrade did not work. I am going back to the version before.');
    await goBack(g, rec);
    throw new Stop(
      1,
      `The garden is on ${versionsOf(rec.from)} again, checked and as it was. What failed: ${e.message}`,
    );
  }
  close(g, rec, 'done');
  const self = path.join(rec.to.seed, ...SELF);
  say();
  say(`Done. The garden is on ${versionsOf(rec.to)}, and its check finds nothing wrong.`);
  const files = written(rec);
  if (files.length)
    sayCommit(g, rec.to.seed, files, `Upgrade to seed ${rec.to.seedVersion}, runtime ${rec.to.runtimeVersion}`);
  say();
  say(`Then restart ${g.server?.client === 'codex' ? 'Codex' : 'Claude Code'}, so that it finds the new version.`);
  if (exists(self)) {
    say();
    say(`To go back to the old version, now or later: ${line('node', self, 'back', '--pot', g.pot)}`);
  }
}
function sayCommit(g, seed, files, message) {
  const keys = path.join(seed, ...KEYS, 'bin', 'keys.mjs');
  say();
  say(`The upgrade wrote ${files.join(' and ')}. Seal and commit, in the garden's folder:`);
  say(`  ${line('cd', g.pot)}`);
  say(`  ${line('git', 'add', '--', ...files)}`);
  say(`  ${line('node', keys, 'seal-staged', '--pot', '.', '--as', g.gardener, '--', ...files)}`);
  say(`  ${line('git', 'commit', '-m', message)}`);
}

// ── 8: the way back ──────────────────────────────────────────────────────────────────────────────────────────────────

/** Did the upgrade alone add what is new in `now`? Only whole lines it is known to add, after what was there before. */
const onlyGrew = (before, now, lines) =>
  now.startsWith(before) &&
  now
    .slice(before.length)
    .split('\n')
    .every((l) => l === '' || lines.includes(l));

/** The three settings and the garden's files, as they were. What the gardener has changed since is left alone. */
function restoreGarden(g, rec, seed) {
  const keep = path.join(g.upgrades, 'files');
  const put = (file, sha) => {
    const now = readOr(file);
    if (sha === null) {
      if (now) fs.rmSync(file);
    } else if (!now || sha256(now) !== sha) fs.writeFileSync(file, fs.readFileSync(path.join(keep, sha)));
  };
  for (const f of TOUCHED) {
    const { before, after, seal } = rec.files[f];
    const file = placeOf(g, f);
    const now = readOr(file);
    if (f in MADE) {
      // written only where there was none: taken out again while it is still what the upgrade wrote, never after a good upgrade
      if (!rec.later && before === null && now && (after ? sha256(now) === after : String(now).includes(MADE[f])))
        fs.rmSync(file);
      continue;
    }
    if (f in GROWS) {
      const was = before ? String(fs.readFileSync(path.join(keep, before))) : '';
      if (!now || (after ? sha256(now) !== after : !onlyGrew(was, String(now), GROWS[f]))) continue;
    }
    put(file, before);
    if (seal !== undefined) put(placeOf(g, sealOf(f)), seal);
  }
  for (const k of SETTINGS) {
    const want = k === 'bonsai.core' ? seed : rec.settings[k];
    if (setting(g.pot, k) === want) continue;
    const r = want === null ? git(g.pot, 'config', '--local', '--unset', k) : git(g.pot, 'config', '--local', k, want);
    if (r.code !== 0) throw new Error(`git config ${k}: ${tail(r.out, 1)}`);
  }
}

/** The server's record as it was, byte for byte, when the old server runs again under the same definition. */
function restoreServerRecord(g, rec) {
  const links = path.join(g.pot, '.claude', 'skills');
  for (const n of linksIn(g) ?? []) {
    const l = path.join(links, n);
    if (
      !(rec.server.links ?? []).includes(n) &&
      fs.lstatSync(l).isSymbolicLink() &&
      inside(l, path.join(g.pot, 'agents'))
    )
      fs.unlinkSync(l);
  }
  if (rec.server.links === null)
    for (const d of [links, path.dirname(links)])
      try {
        fs.rmdirSync(d); // only when it is empty
      } catch {
        break;
      }
  const was = fs.readFileSync(path.join(g.upgrades, 'files', rec.server.record));
  const core = (r) => JSON.stringify({ ...r, updated: null, skills: null });
  if (core(JSON.parse(String(was))) === core(own(g.service))) fs.writeFileSync(g.service, was);
}

/** The folder the old seed is in: where it was, or the copy, held to the sha256 of the day it was checked; null when gone.
 *  After a good upgrade the app's own folder is never named again, whatever is in it. */
function oldSeed(rec) {
  const f = rec.from;
  const whole = (dir) => dir && !changedIn({ dir, kind: f.seedKind, manifest: f.seedManifest }, f.seedSha).length;
  const places = rec.later && f.keptSeed ? [f.keptSeed] : [f.seed, f.keptSeed];
  return places.find(whole) ?? null;
}

/** Back to the version before. Stops with the commands to run by hand when that fails too. */
async function goBack(g, rec) {
  const seed = oldSeed(rec);
  if (!seed)
    throw new Stop(
      3,
      `I cannot go back: the old seed is no longer whole in ${rec.from.keptSeed ?? rec.from.seed}. The garden still stands where it stood.\nFinish the upgrade instead: ${command(g, 'finish')}`,
    );
  try {
    const M = await manifestLib({ dir: seed });
    const v = M.verifyTree(
      rec.from.runtime,
      JSON.parse(String(fs.readFileSync(path.join(g.upgrades, 'files', rec.files[RUNTIME_JSON].before)))),
    );
    if (!v.ok)
      throw new Stop(
        3,
        `I cannot go back: the old runtime in ${rec.from.runtime} is not whole (${v.problems[0].what}). The garden still stands where it stood.\nFinish the upgrade instead: ${command(g, 'finish')}`,
      );
    save(rec, { status: 'going-back', pid: process.pid });
    restoreGarden(g, rec, seed);
    let server = g;
    if (rec.server && rec.serverTouched) {
      server = { ...g, server: rec.server };
      say('Starting the old garden server again ...');
      const s = await startServer(server, rec, rec.from.runtime);
      if (s.code !== 0) throw new Error(`the old server did not start:\n${tail(s.out)}`);
      restoreServerRecord(g, rec);
      if (sha256(readOr(definitionOf(server), '')) !== rec.server.definition)
        say(
          'The old server runs. Its definition is not letter for letter the one before; it was written again on this machine as it is today.',
        );
    }
    const ill = health(server, rec.from.runtime);
    if (ill.length) throw new Error(`the check after going back found:\n${ill.join('\n')}`);
  } catch (e) {
    if (e instanceof Stop) throw e;
    throw new Stop(3, `Going back did not work either. ${e.message}\n\n${byHand(g, rec, seed)}`);
  }
  close(g, rec, 'went-back');
}
function byHand(g, rec, seed) {
  const out = [
    'Nothing is lost: both versions are whole in their folders. Run this again first:',
    `  ${command(g, 'back')}`,
    '',
    'If that does not help, these lines do the same, one by one:',
  ];
  for (const k of SETTINGS) {
    const v = k === 'bonsai.core' ? seed : rec.settings[k];
    out.push(`  ${line('git', '-C', g.pot, 'config', '--local', ...(v === null ? ['--unset', k] : [k, v]))}`);
  }
  out.push(
    `  ${line('cp', path.join(g.upgrades, 'files', rec.files[RUNTIME_JSON].before), path.join(g.pot, RUNTIME_JSON))}`,
  );
  if (rec.server) out.push(`  ${line('node', ...installServer({ ...g, server: rec.server }, rec.from.runtime))}`);
  out.push(`  ${line('node', path.join(rec.from.runtime, ...DOCTOR), '--pot', g.pot)}`);
  return out.join('\n');
}

// ── the verbs ────────────────────────────────────────────────────────────────────────────────────────────────────────

async function lookOrUpgrade(g, o, upgrade) {
  const cut = unfinished(g);
  if (cut) {
    sayUnfinished(g, cut);
    return upgrade ? 2 : 0;
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'garden-upgrade-'));
  try {
    const p = await prepare(g, o, tmp);
    if (p.upToDate) {
      say(
        `The garden is on the newest version: seed ${p.upToDate.seed.version}, runtime ${p.upToDate.runtime.version}. There is nothing to do.`,
      );
      return 0;
    }
    explain(g, p);
    if (!upgrade) {
      say();
      say('Nothing was changed. To upgrade, after the gardener has said yes:');
      say(`  ${command(g, 'upgrade', '--yes', yesFor(p), ...brought(o))}`);
      return 0;
    }
    if (!(await confirmed(g, p, o))) return process.stdin.isTTY ? 0 : 2;
    say();
    const rec = await begin(g, p);
    await switchOrBack(g, rec);
    return 0;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

async function back(g) {
  let rec = unfinished(g, true);
  if (!rec) {
    rec = lastUpgrade(g);
    if (!rec) throw refuse('This garden stands on no upgrade made with this skill, so there is nothing to go back to.');
    const moved = movedOn(g, rec);
    if (moved.length)
      throw refuse(
        `The garden has changed since its last upgrade, so I do not go back over that:\n${indent(moved.join('\n'))}\n` +
          'To go back all the same, first put this as the upgrade left it.',
      );
    knownServer(g, rec, rec.serverAfter);
    const dirty = uncommitted(
      g,
      written(rec).flatMap((f) => [f, sealOf(f)]),
    );
    if (dirty.length)
      throw refuse(
        `The garden has changes that are not committed: ${dirty.slice(0, 5).join(', ')}. Commit them or put them aside, then try again.`,
      );
    rec = { ...rec, status: 'going-back', later: true, pid: process.pid, ended: null };
    if (!oldSeed(rec))
      throw refuse(
        `The old seed is no longer whole in ${rec.from.keptSeed ?? rec.from.seed}, so I cannot go back to it.`,
      );
    putOnRecord(g, rec);
  }
  const later = rec.later;
  await goBack(g, rec);
  say();
  say(`The garden is on ${versionsOf(rec.from)} again, and its check finds nothing wrong.`);
  const changed = uncommitted(g);
  if (changed.length) {
    say();
    say(`The old files are back. Commit them in the garden's folder: ${changed.join(', ')}`);
  }
  if (later) say('The newer version stays in its folder. Run the upgrade again whenever you like.');
  say(`Then restart ${g.server?.client === 'codex' ? 'Codex' : 'Claude Code'}.`);
  return 0;
}

async function finish(g) {
  const rec = unfinished(g, true);
  if (!rec) throw refuse('No upgrade of this garden was cut off, so there is nothing to finish.');
  const seed = oldSeed(rec);
  // the new seed is judged as before, by the old one; when the old one is gone, by the sha256 it had when it passed
  const ok = seed
    ? check({ dir: seed, kind: rec.from.seedKind }, rec.to.seed)
    : {
        ok: !changedIn({ dir: rec.to.seed, kind: 'package', manifest: 'MANIFEST.json' }, rec.to.seedSha).length,
        said: 'files are missing or changed',
      };
  if (!ok.ok)
    throw new Stop(
      2,
      `The new seed in ${rec.to.seed} does not pass its check:\n${indent(ok.said)}\nThe garden still stands where it stood. You can go back: ${command(g, 'back')}`,
    );
  save(rec, { pid: process.pid, status: 'switching' });
  // from the same start as the first time, but never from the app's folder; the server is not touched here
  restoreGarden(g, rec, rec.from.keptSeed ?? seed ?? rec.to.seed);
  await switchOrBack({ ...g, server: rec.server }, rec);
  return 0;
}

function parse(argv) {
  const o = { verb: argv[0] };
  for (let i = 1; i < argv.length; i++) {
    const k = /^--(pot|yes|seed|runtime)$/.exec(argv[i])?.[1];
    if (!k) throw wrong(`I do not know ${JSON.stringify(argv[i])}.\n${USAGE}`);
    const v = argv[++i];
    if (!v || v.startsWith('--'))
      throw wrong(
        k === 'yes'
          ? 'The yes names the versions it is for: --yes <versions>, as `look` prints them.'
          : `--${k} needs a value.`,
      );
    o[k] = v;
  }
  if (!['look', 'upgrade', 'back', 'finish'].includes(o.verb)) throw wrong(USAGE);
  if (o.yes !== undefined && o.verb !== 'upgrade') throw wrong('--yes belongs to upgrade.');
  if ((o.seed || o.runtime) && !['look', 'upgrade'].includes(o.verb))
    throw wrong('--seed and --runtime belong to look and upgrade.');
  if (!o.pot) throw wrong(`Name the garden's folder: --pot <garden>.\n${USAGE}`);
  return o;
}
const USAGE = `Use one of:
  look     --pot <garden>                     what is new, and what would change; changes nothing
  upgrade  --pot <garden> [--yes <versions>]  the same, then upgrade after one yes
  back     --pot <garden>                     back to the version before
  finish   --pot <garden>                     finish an upgrade that was cut off`;

async function main(argv) {
  if (process.platform === 'win32') throw new Stop(2, 'This skill does not run on Windows yet. Nothing was changed.');
  const o = parse(argv);
  const g = gardenAt(o.pot);
  if (o.verb === 'back') return back(g);
  if (o.verb === 'finish') return finish(g);
  return lookOrUpgrade(g, o, o.verb === 'upgrade');
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (e) => {
    if (e instanceof Stop) {
      console.error(e.message);
      process.exitCode = e.code;
      return;
    }
    console.error(
      `Something I did not expect: ${plain(e.message)}\nIf an upgrade had begun, look says where the garden stands.`,
    );
    process.exitCode = 3;
  },
);
