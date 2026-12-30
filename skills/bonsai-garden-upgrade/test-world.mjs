// ---
// id: 01MB36TW6ER6R0XHZ23069DJY6
// title: test-world — throwaway gardens, seeds, runtimes and a silent internet for the upgrade's suite
// type: script
// tended-by: baisai
// created: 2026-12-30
// updated: 2026-12-30
// ---
//
// test-world.mjs: TEST SUPPORT, never imported by anything a gardener runs. Everything sits in one scratch folder with a
// home of its own. No real key, key store, service, port of a real garden, Claude or Codex setting is touched, and no
// request leaves the machine: a module loaded into every process answers for the published pages and the published keys.
//
// TWO KINDS OF WORLD.
//   stand-in   from core alone: two small seeds cut from this checkout (the skills an upgrade uses), and two small
//              runtimes written below, whose doctor and host-service print and write what the real ones do.
//   real       `real: { plugin, clone, rtOld, rtNew }`: the published package and clone, and two real runtimes, run with
//              fake pm2, claude, codex and uv. The bytes are the real ones, but for the one line that pins the key the
//              published answers are signed with: a test must not be able to sign those.
//
// PLANTS. <home>/plant.json is a list of { what, on } read by the stand-ins, the fakes, the git in front of the real one and
// the silent internet; `on` is the runtime version a failure is for, so that the version before still works.

import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const CORE = path.resolve(HERE, '..', '..');
export const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
export const OLD = { seed: '1.0.0.1-rc', tag: 'v1.0.0-rc', rt: '0.9.15.1-rc' };
export const NEW = { seed: '1.1.0-rc', tag: 'v1.1.0-rc', rt: '1.1.0-rc' };
const PLUGIN = path.basename('build/bonsai-garden-core.plugin', '.plugin'); // the package's own name
const PIN = /WORKSHOP_VERIFY_PK = '[^']+'/;

/** Every file, link and mode under `d` but the names in `but`: { path: what }. */
export function reading(d, but = []) {
  const out = {};
  const go = (p) => {
    const rel = path.relative(d, p);
    if (but.includes(rel)) return;
    const st = fs.lstatSync(p, { throwIfNoEntry: false });
    if (!st) return;
    if (st.isSymbolicLink()) out[rel] = `-> ${fs.readlinkSync(p)}`;
    else if (st.isDirectory()) {
      out[`${rel}/`] = 'folder';
      for (const n of fs.readdirSync(p).sort()) go(path.join(p, n));
    } else if (st.isFile()) out[rel] = `${(st.mode & 0o777).toString(8)} ${sha(fs.readFileSync(p))}`;
  };
  go(d);
  return out;
}
/** What differs between two readings, as names. */
export const differs = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k]);

const put = (dir, files) => {
  for (const [rel, b] of Object.entries(files)) {
    const p = path.join(dir, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, b);
  }
};

// ── the stand-in runtime: what the real doctor and host-service say, and what they write ─────────────────────────────
const RT_COMMON = `import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const RT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const flag = (n, d = null) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : d);
const pot = path.resolve(flag('--pot'));
const json = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const VERSION = json(path.join(RT, 'RT-MANIFEST.json')).version;
const plants = (json(path.join(os.homedir(), 'plant.json')) || []).filter((p) => p.on === VERSION).map((p) => p.what);
const cfg = (k) => spawnSync('git', ['-C', pot, 'config', '--get', k], { encoding: 'utf8' }).stdout.trim();
const garden = json(path.join(pot, 'garden.json')).garden;
const services = path.join(os.homedir(), '.bonsai-garden', 'services');
const recordFile = path.join(services, garden + '.json');
const running = path.join(os.homedir(), 'running-' + garden + '.json');
`;
const standIn = {
  'tools/hooks/garden/pre-commit': '#!/bin/sh\n# the stand-in commit check\nexit 0\n',
  'tools/bonsai-mcp/uv.lock': 'version = 1\n',
  'tools/bonsai-mcp/server.py': '# the server\n',
  'README.md': '# a stand-in runtime\n',
  'tools/rt/doctor.mjs': `${RT_COMMON}
const rows = [];
const row = (s, w, d) => rows.push([s, w, d]);
const core = cfg('bonsai.core');
const keys = path.join(core, 'skills', 'bonsai-garden-keys', 'lib');
const M = await import(pathToFileURL(path.join(keys, 'rt-manifest.mjs')).href);
const PV = await import(pathToFileURL(path.join(keys, 'pot-verdict.mjs')).href);
const rec = M.readRecord(path.join(pot, 'runtime.json'));
const v = M.verifyTree(RT, rec);
row(v.ok ? 'ok' : 'FAIL', 'rt', v.ok ? VERSION : v.problems[0].what);
const min = M.readMinimum(path.join(core, 'skills', 'bonsai-garden-keys', 'rt-minimum.json'));
row(M.atLeast(rec.version, min['min-version']) ? 'ok' : 'FAIL', 'core minimum', min['min-version']);
row(fs.realpathSync(cfg('core.hooksPath')) === fs.realpathSync(path.join(RT, 'tools', 'hooks', 'garden')) ? 'ok' : 'FAIL', 'hooksPath', cfg('core.hooksPath'));
const tracked = spawnSync('git', ['-C', pot, 'ls-files', '-z'], { encoding: 'utf8' }).stdout.split('\\0').filter((x) => x && !x.endsWith('.bonsaisig'));
const bad = tracked.map((f) => [f, PV.potVerdict(pot, path.join(pot, f))]).filter(([, r]) => !r.ok).map(([f, r]) => f + ' ' + r.v.status);
if (bad.length) row('FAIL', 'seals', bad.length + ' of ' + tracked.length + ' committed file(s) do not verify: ' + bad.slice(0, 5).join(', ') + (bad.length > 5 ? ', …' : ''));
else row('ok', 'seals', String(tracked.length));
if (plants.includes('doctor-fails')) row('FAIL', 'planted', 'the doctor finds something');
for (const [s, w, d] of rows) console.log(s.padEnd(4) + '  ' + w.padEnd(14) + ' ' + d);
process.exit(rows.some((r) => r[0] === 'FAIL') ? 1 : 0);
`,
  'tools/rt/host-service.mjs': `${RT_COMMON}
const end = (code, what) => { console.log(what); process.exit(code); };
const verb = process.argv[2];
const rec = json(recordFile);
if (verb === 'probe') {
  const up = json(running);
  if (!up || up.name !== rec?.name) // like the real probe, this one cannot tell which runtime answers
    end(1, 'FAIL  mcp answers     nothing answers');
  if (plants.includes('probe-stops')) end(2, 'STOP  kiko            planted');
  end(0, 'ok    mcp answers     ' + up.name);
}
if (verb === 'uninstall') {
  if (rec?.status !== 'installed') end(2, 'refused: nothing to remove');
  fs.rmSync(running, { force: true });
  fs.writeFileSync(recordFile, JSON.stringify({ ...rec, status: 'uninstalled' }));
  end(0, 'uninstalled');
}
const name = flag('--name', json(path.join(pot, 'garden.json')).name + '-garden');
const client = flag('--client', 'claude');
if (rec?.status === 'installed' && (rec.client || 'claude') !== client) end(2, 'refused: registered with ' + (rec.client || 'claude'));
if (plants.includes('server-refuses')) end(2, 'refused: planted, nothing was written');
if (plants.includes('leaves-the-other-running')) end(0, 'answers: ' + name);
const dir = path.join(services, garden);
// like the real one: a running server is left alone when the record carries the hash of what is to be started
const hash = RT + ' ' + name;
const leave = rec?.status === 'installed' && rec.hash === hash && fs.existsSync(running);
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'pm2-ecosystem.json'), JSON.stringify({ server: path.join(RT, 'tools', 'bonsai-mcp', 'server.py'), name, memory: process.env.BONSAI_MEMORY_REPO || '' }));
if (!leave) fs.rmSync(running, { force: true });
if (plants.includes('save-fails')) { fs.writeFileSync(running, JSON.stringify({ rt: VERSION, name })); end(3, 'halt: planted, the server runs and the record is not written'); }
if (plants.includes('start-fails')) end(3, 'halt: planted, the server does not start');
const now = new Date().toISOString();
const next = { format: 'bonsai-garden-host-service/1', status: 'installed', garden, pot, name, port: 5999, url: 'http://127.0.0.1:5999/', launcher: 'pm2', app: name + '-mcp', hash, rt: RT, 'rt-version': VERSION, ...(client === 'codex' ? { client } : {}), skills: rec?.skills || [], installed: rec?.installed || now, updated: now };
fs.writeFileSync(recordFile, JSON.stringify(next, null, 2) + '\\n');
if (plants.includes('registration-fails')) end(3, 'halt: planted, claude mcp add failed; the service runs, unregistered');
if (client !== 'codex') {
  const links = path.join(pot, '.claude', 'skills');
  fs.mkdirSync(links, { recursive: true });
  // the newer runtime links one kin more than the older did: there is something to take out on the way back
  for (const k of VERSION.startsWith('0') ? ['kiko'] : ['kiko', 'lumen']) if (!fs.existsSync(path.join(links, k))) { fs.symlinkSync('../../agents/' + k, path.join(links, k)); next.skills = [...next.skills, { slug: k, made: true }]; }
  const ex = path.join(pot, '.git', 'info', 'exclude');
  const was = fs.existsSync(ex) ? fs.readFileSync(ex, 'utf8') : '';
  if (!was.includes('/.claude/skills/')) { fs.mkdirSync(path.dirname(ex), { recursive: true }); fs.writeFileSync(ex, was + '/.claude/skills/\\n'); }
  fs.writeFileSync(recordFile, JSON.stringify(next, null, 2) + '\\n');
}
if (plants.includes('never-answers')) end(3, 'halt: planted, installed and registered, and no answer');
if (!leave) fs.writeFileSync(running, JSON.stringify({ rt: VERSION, name }));
end(0, 'answers: ' + name);
`,
};

// ── the real runtime's fakes: pm2, claude, codex, uv and the server they start ───────────────────────────────────────
function fakes(home, bin) {
  const state = path.join(home, 'fakes.json');
  fs.writeFileSync(state, JSON.stringify({ apps: {} }));
  const server = path.join(bin, 'fake-server.mjs');
  fs.writeFileSync(
    server,
    `import http from 'node:http';
const flag = (n) => process.argv[process.argv.indexOf(n) + 1];
const name = process.env.BONSAI_MCP_NAME || 'unnamed';
const stop = flag('--stop') === 'yes';
http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    if (req.method === 'DELETE') { res.writeHead(200); return res.end(); }
    let m; try { m = JSON.parse(body); } catch { res.writeHead(400); return res.end(); }
    const sid = req.headers['mcp-session-id'] || 'sid';
    if (m.id === undefined) { res.writeHead(202, { 'mcp-session-id': sid }); return res.end(); }
    const say = (result) => { res.writeHead(200, { 'content-type': 'text/event-stream', 'mcp-session-id': sid }); res.end('event: message\\ndata: ' + JSON.stringify({ jsonrpc: '2.0', id: m.id, result }) + '\\n\\n'); };
    if (m.method === 'initialize') return say({ protocolVersion: '2025-06-18', capabilities: {}, serverInfo: { name, version: '1' } });
    if (m.method === 'tools/list') return say({ tools: [{ name: 'bonsai_session_start' }, { name: 'bonsai_read_file' }] });
    const slug = m.params?.arguments?.agent_slug;
    say({ content: [{ type: 'text', text: '=== env ===\\nhost: fake\\nintegrity: ' + (stop ? 'STOP — planted' : 'ok · SKILL.md ok · about-me.md ok · shintai POT-PASS') + '\\n\\n=== meta ===\\nsession_token: tok-' + slug }] });
  });
}).listen(Number(flag('--port')), '127.0.0.1');
setTimeout(() => process.exit(0), 20 * 60000).unref();
`,
  );
  const fake = (name, body) => {
    fs.writeFileSync(
      path.join(bin, name),
      `#!${process.execPath}
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const S = ${JSON.stringify(state)}, argv = process.argv.slice(2), home = ${JSON.stringify(home)};
const st = JSON.parse(fs.readFileSync(S, 'utf8'));
const plant = (what, text) => { try { return JSON.parse(fs.readFileSync(path.join(home, 'plant.json'), 'utf8')).some((p) => p.what === what && (text.includes('bonsai-garden-rt-' + p.on) || text.includes('/runtime-' + p.on)) ); } catch { return false; } };
const end = (code, out = '', err = '') => { fs.writeFileSync(S, JSON.stringify(st)); process.stdout.write(out); process.stderr.write(err); process.exitCode = code; };
${body}`,
      { mode: 0o755 },
    );
    return path.join(bin, name);
  };
  const PM2 = fake(
    'pm2',
    `const [verb, x] = argv;
const stop = (a) => { if (a && a.pid) try { process.kill(a.pid); } catch {} };
fs.mkdirSync(process.env.PM2_HOME, { recursive: true });
fs.writeFileSync(path.join(process.env.PM2_HOME, 'rpc.sock'), '');
if (verb === 'jlist') end(0, JSON.stringify(Object.values(st.apps).map((a) => ({ name: a.name, pid: a.pid, pm2_env: { status: a.status } }))));
else if (verb === 'start') {
  const text = fs.readFileSync(x, 'utf8');
  const app = JSON.parse(text).apps[0];
  if (plant('start-fails', text)) end(1, '', 'fake pm2: planted');
  else {
    const i = app.args.findIndex((a) => String(a).endsWith('server.py'));
    let pid = 0;
    if (!plant('never-answers', text)) { const c = spawn(process.execPath, [${JSON.stringify(server)}, ...app.args.slice(i + 1), '--stop', plant('probe-stops', text) ? 'yes' : 'no'], { env: app.env, detached: true, stdio: 'ignore' }); c.unref(); pid = c.pid; }
    st.apps[app.name] = { name: app.name, status: 'online', pid, server: app.args[i], text };
    if (plant('registration-fails', text)) { const f = path.join(home, '.claude.json'); const c = JSON.parse(fs.readFileSync(f, 'utf8')); c.mcpServers = {}; fs.writeFileSync(f, JSON.stringify(c)); st.failAdd = 1; }
    end(0);
  }
} else if (verb === 'stop') { if (!st.apps[x]) end(1); else { stop(st.apps[x]); Object.assign(st.apps[x], { status: 'stopped', pid: 0 }); end(0); } }
else if (verb === 'delete') { if (!st.apps[x]) end(1); else { stop(st.apps[x]); delete st.apps[x]; end(0); } }
else if (verb === 'save' && plant('save-fails', JSON.stringify(st.apps))) end(1, '', 'fake pm2: planted');
else end(0);`,
  );
  const CLAUDE = fake(
    'claude',
    `const f = path.join(home, '.claude.json');
const c = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
c.mcpServers = c.mcpServers || {};
const bare = argv.filter((a) => !a.startsWith('--') && !['mcp', 'add', 'remove', 'user', 'http'].includes(a));
if (argv[1] === 'add' && st.failAdd) { st.failAdd = 0; end(3, '', 'fake claude: planted'); }
else { if (argv[1] === 'add') c.mcpServers[bare[0]] = { type: 'http', url: bare[1] }; if (argv[1] === 'remove') delete c.mcpServers[bare[0]]; fs.writeFileSync(f, JSON.stringify(c)); end(0); }`,
  );
  const UV = fake(
    'uv',
    `const about = JSON.stringify(argv) + process.cwd() + JSON.stringify(process.env);
if (argv[0] === 'sync' && plant('server-refuses', about)) end(2, '', "error: Distribution \`cryptography==50.0.0 @ registry+https://pypi.org/simple\` can't be installed because it is marked as \`--no-build\` but has no binary distribution\\n");
else end(0, argv[0] === 'cache' ? '/fake/uv-cache\\n' : '');`,
  );
  const CODEX = fake('codex', 'end(9);');
  return { state, env: { BONSAI_PM2: PM2, BONSAI_CLAUDE: CLAUDE, BONSAI_UV: UV, BONSAI_CODEX: CODEX } };
}

// ── the world ────────────────────────────────────────────────────────────────────────────────────────────────────────

export async function makeWorld({ label = 'upgrade', real = null, script = null } = {}) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(process.env.KEYS_TEST_TMP || os.tmpdir(), `${label}-`)));
  const [home, net, bin] = ['home', 'net', 'bin'].map((n) => path.join(dir, n));
  for (const d of [home, net, bin]) fs.mkdirSync(d);
  const F = await import(pathToFileURL(path.join(CORE, 'skills', 'bonsai-garden-mark', 'test-fake-origin.mjs')).href);
  const M = await import(pathToFileURL(path.join(CORE, 'skills', 'bonsai-garden-keys', 'lib', 'rt-manifest.mjs')).href);
  const signLib = path.join(CORE, 'skills', 'bonsai-garden-sign', 'lib');
  const [publisher, ana, stranger] = [
    F.throwawaySigner('baisai'),
    F.throwawaySigner('ana'),
    F.throwawaySigner('baisai'),
  ];
  const verifier = F.keypair();

  // the silent internet: loaded into every node process of this world
  const site = path.join(dir, 'site.mjs');
  fs.writeFileSync(
    site,
    `import { execSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { canonicalAnswer } from ${JSON.stringify(pathToFileURL(path.join(signLib, 'published-keys.mjs')).href)};
import { fakeSite } from ${JSON.stringify(pathToFileURL(path.join(CORE, 'skills', 'bonsai-garden-mark', 'test-fake-origin.mjs')).href)};
const pk = crypto.createPrivateKey({ key: Buffer.from(${JSON.stringify(verifier.privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64'))}, 'base64'), format: 'der', type: 'pkcs8' });
const signers = [{ slug: 'baisai', raw: Buffer.from(${JSON.stringify(publisher.b64)}, 'base64'), fingerprint: ${JSON.stringify(publisher.fingerprint)} }];
const NET = ${JSON.stringify(net)};
const plants = () => { try { return JSON.parse(fs.readFileSync(${JSON.stringify(path.join(home, 'plant.json'))}, 'utf8')); } catch { return []; } };
globalThis.fetch = async (url, init) => {
  const p = plants();
  const u = String(url);
  if (p.some((x) => x.what === 'offline')) throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } });
  if (u === 'https://bon-sai.garden/verify') {
    const m = p.find((x) => x.what === 'keys' && (!x.during || process.argv.includes(x.during)));
    return fakeSite({ signers, verifier: { privateKey: pk }, mode: m ? m.mode : 'vouch', canonicalAnswer }).fetchImpl(u, init);
  }
  const f = path.join(NET, encodeURIComponent(u));
  return fs.existsSync(f) ? new Response(fs.readFileSync(f)) : new Response('not found', { status: 404 });
};
// UP_PLATFORM: the system the upgrade believes it runs on
if (process.env.UP_PLATFORM) Object.defineProperty(process, 'platform', { value: process.env.UP_PLATFORM });
// UP_BEFORE=<file name>, UP_DO=<command>: what another run does right before this one makes that file
if (process.env.UP_BEFORE && process.argv[1]?.endsWith('upgrade.mjs')) {
  const was = fs.linkSync;
  fs.linkSync = (from, to) => { if (path.basename(String(to)) === process.env.UP_BEFORE) { fs.linkSync = was; execSync(process.env.UP_DO); } return was(from, to); };
}
// UP_KILL=<n>: this process ends, as a pulled plug would end it, right after the n-th time the record is on disk
if (process.env.UP_KILL && process.argv[1]?.endsWith('upgrade.mjs')) {
  let n = 0;
  for (const k of ['renameSync', 'linkSync']) {
    const was = fs[k];
    fs[k] = (from, to, ...r) => { was(from, to, ...r); if (path.basename(String(to)) === 'unfinished.json' && ++n === Number(process.env.UP_KILL)) { fs.writeFileSync(${JSON.stringify(path.join(dir, 'killed'))}, String(n)); process.kill(process.pid, 'SIGKILL'); } };
  }
}
`,
  );

  // git, with plants in front of the real one: only on PATH when a case asks for it
  const gitDir = path.join(dir, 'git-bin');
  fs.mkdirSync(gitDir);
  const GIT = spawnSync('/bin/sh', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim();
  fs.writeFileSync(
    path.join(gitDir, 'git'),
    `#!${process.execPath}
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const argv = process.argv.slice(2);
const plants = (() => { try { return JSON.parse(fs.readFileSync(${JSON.stringify(path.join(home, 'plant.json'))}, 'utf8')); } catch { return []; } })();
const p = plants.find((x) => x.key && argv.includes('config') && argv.includes(x.key) && argv[argv.length - 1].includes(x.on));
if (p && p.what === 'git-fails') { process.stderr.write('error: could not lock config file (planted)\\n'); process.exit(255); }
const r = spawnSync(${JSON.stringify(GIT)}, argv, { stdio: 'inherit' });
if (p && p.what === 'cut-after') {
  const dir = path.join(${JSON.stringify(home)}, '.bonsai-garden', 'upgrades');
  for (const g of fs.readdirSync(dir)) { const f = path.join(dir, g, 'unfinished.json'); if (fs.existsSync(f)) process.kill(JSON.parse(fs.readFileSync(f)).pid, 'SIGKILL'); }
  process.kill(process.ppid, 'SIGKILL');
}
process.exit(r.status === null ? 1 : r.status);
`,
    { mode: 0o755 },
  );

  // maintenance.auto: git packs a repository in the background after a commit, gc.auto = 0 or not. In a clone committed
  // a moment ago that still ran while a case compared the old folders, and looked like a change the upgrade had made
  const rtRepo = path.join(dir, 'rt-page'); // what the runtime's published page serves
  fs.writeFileSync(
    path.join(home, '.gitconfig'),
    `[init]\n\tdefaultBranch = main\n[user]\n\tname = Ana\n\temail = ana@example.invalid\n[url "${rtRepo}"]\n\tinsteadOf = https://github.com/bon-sai-garden/bonsai-garden-rt.git\n[protocol "file"]\n\tallow = always\n[maintenance]\n\tauto = false\n`,
  );
  const f = real ? fakes(home, bin) : { env: {} };
  const pm2Home = real ? fs.mkdtempSync(path.join('/tmp', 'up-pm2-')) : null; // PM2 wants a short path for its socket
  const tmp = path.join(dir, 'tmp');
  fs.mkdirSync(tmp);
  const env = {
    PATH: `${path.dirname(process.execPath)}:/usr/bin:/bin:/usr/sbin:/sbin`,
    HOME: home,
    TMPDIR: tmp,
    LANG: 'C',
    PYTHONDONTWRITEBYTECODE: '1',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: path.join(home, '.gitconfig'),
    NODE_OPTIONS: `--import=${pathToFileURL(site).href}`,
    ...(real ? { ...f.env, PM2_HOME: path.join(pm2Home, '.pm2'), CODEX_HOME: path.join(home, '.codex') } : {}),
  };
  const sh = (cmd, args, { cwd = dir, env: more = {}, input = '', limit = 240000 } = {}) => {
    const r = spawnSync(cmd, args, {
      cwd,
      env: { ...env, ...more },
      input,
      encoding: 'utf8',
      timeout: limit,
      killSignal: 'SIGKILL',
    });
    return { code: r.status, signal: r.signal, out: `${r.stdout || ''}${r.stderr || ''}` };
  };
  const must = (cmd, args, opts) => {
    const r = sh(cmd, args, opts);
    if (r.code !== 0) throw new Error(`${cmd} ${args.join(' ')} ended with ${r.code}: ${r.out.slice(-1200)}`);
    return r.out;
  };
  const seal = (file, who, target = path.basename(file)) => {
    const id = /\.md$/.test(file) && /^---\n[\s\S]*?^id: (\w{26})$/m.exec(fs.readFileSync(file, 'utf8'))?.[1]; // a document's seal carries its id
    return F.sealWith(signLib, file, who, { target, extra: id ? { id } : {} });
  };

  // ── seeds ──
  /** The one edit to every seed: the pinned key of the answers, and a short wait for a server that never comes. */
  const pin = (root) => {
    for (const rel of Object.keys(reading(root))) {
      if (!/(published-keys|upgrade)\.mjs$/.test(rel)) continue;
      const p = path.join(root, rel);
      fs.writeFileSync(p, patch(fs.readFileSync(p, 'utf8')));
    }
  };
  const patch = (text) =>
    text.replace(PIN, `WORKSHOP_VERIFY_PK = '${verifier.b64}'`).replace(/SERVER_WAIT = 300/, 'SERVER_WAIT = 3');
  const sealPackage = async (root, version, { who = publisher, edit = (m) => m } = {}) => {
    for (const n of ['MANIFEST.json', '.MANIFEST.json.bonsaisig']) fs.rmSync(path.join(root, n), { force: true });
    const files = {};
    for (const rel of Object.keys(reading(root)).sort())
      if (!rel.endsWith('/')) files[`${PLUGIN}/${rel}`] = sha(fs.readFileSync(path.join(root, rel)));
    const m = edit({
      algorithm: 'sha256',
      build: `${version}-20261230T1200Z`,
      files,
      kind: 'plugin',
      owner: 'baisai',
      slug: PLUGIN,
      version,
    });
    fs.writeFileSync(path.join(root, 'MANIFEST.json'), `${JSON.stringify(m, null, 2)}\n`);
    if (who) await seal(path.join(root, 'MANIFEST.json'), who);
  };
  const setVersion = (root, version, file) => {
    const p = path.join(root, file);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    const j = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : { name: PLUGIN };
    fs.writeFileSync(p, `${JSON.stringify({ ...j, version }, null, 2)}\n`);
  };
  const SKILLS = ['bonsai-garden-keys', 'bonsai-garden-sign', 'bonsai-garden-mark', 'bonsai-garden-upgrade'];
  const shipped = (p) => !/(^|\/)(test-[^/]*|fixtures|__pycache__)(\/|$)/.test(p);
  /** This checkout's own files of the skills an upgrade uses, laid over `root`. */
  const overlay = (root) => {
    for (const s of SKILLS)
      fs.cpSync(path.join(CORE, 'skills', s), path.join(root, 'skills', s), {
        recursive: true,
        filter: (p) => shipped(path.relative(CORE, p)),
      });
    put(root, { 'tools/ulid.py': fs.readFileSync(path.join(CORE, 'tools', 'ulid.py')) });
    for (const s of ['bonsai-garden-keys', 'bonsai-garden-upgrade']) {
      const at = path.join(root, 'skills', s, 'scripts', 'integrity');
      put(at, {
        'verify-manifest.mjs': fs.readFileSync(
          path.join(CORE, 'skills', 'bonsai-garden-core-plugin', 'scripts', 'verify-manifest.mjs'),
        ),
      });
      fs.cpSync(path.join(CORE, 'skills', 'bonsai-garden-sign'), path.join(at, 'bonsai-garden-sign'), {
        recursive: true,
        filter: (p) => shipped(path.relative(CORE, p)),
      });
    }
  };
  /** A package folder at `root`: the published one with this checkout's files over it, or a small one from this checkout. */
  const packageAt = async (root, version, { from = null, over = true, edit = () => {}, ...how } = {}) => {
    fs.mkdirSync(root, { recursive: true });
    if (from) must('unzip', ['-q', from, '-d', root]);
    if (over) overlay(root);
    setVersion(root, version, '.claude-plugin/plugin.json');
    setVersion(root, version, 'skills/bonsai-garden-core-plugin/assets/plugin_manifest.json');
    pin(root);
    await edit(root);
    await sealPackage(root, version, how);
    return root;
  };
  /** A clone of the seed at `root`, with its own manifest. */
  const cloneAt = async (root, version, from) => {
    if (from)
      fs.cpSync(from, root, { recursive: true, verbatimSymlinks: true, filter: (p) => path.basename(p) !== '.git' });
    else {
      overlay(root);
      for (const s of ['bonsai-garden-keys', 'bonsai-garden-upgrade'])
        fs.rmSync(path.join(root, 'skills', s, 'scripts', 'integrity'), { recursive: true });
      put(root, {
        'skills/bonsai-garden-core-plugin/scripts/verify-manifest.mjs': fs.readFileSync(
          path.join(CORE, 'skills', 'bonsai-garden-core-plugin', 'scripts', 'verify-manifest.mjs'),
        ),
      });
    }
    setVersion(root, version, 'skills/bonsai-garden-core-plugin/assets/plugin_manifest.json');
    pin(root);
    const mf = path.join(root, 'SEED-MANIFEST.json');
    const listed = from
      ? JSON.parse(fs.readFileSync(mf, 'utf8')).files.map((x) => x.path)
      : Object.keys(reading(root)).filter((x) => !x.endsWith('/'));
    const files = listed.map((p) => {
      const b = fs.readFileSync(path.join(root, p));
      return { path: p, sha256: sha(b), bytes: b.length };
    });
    fs.writeFileSync(
      mf,
      `${JSON.stringify({ format: 'bonsai-garden-release-manifest/1', name: 'bonsai-garden-seed', version, held: [], files }, null, 2)}\n`,
    );
    await seal(mf, publisher);
    must('git', ['init', '-q', root]);
    must('git', ['-C', root, 'add', '-A']);
    must('git', ['-C', root, 'commit', '-q', '-m', version]);
    return root;
  };
  /** Packed as a release is. `more`: names and texts added on top, for the packages that lie. */
  let zips = 0;
  const pack = (root, more = []) => {
    const out = path.join(dir, `package-${++zips}.plugin`);
    must('python3', [
      '-I',
      '-c',
      `import json, os, sys, zipfile
root, out, more = sys.argv[1], sys.argv[2], json.loads(sys.argv[3])
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for d, _, names in os.walk(root):
        for n in sorted(names):
            p = os.path.join(d, n)
            z.write(p, os.path.relpath(p, root))
    for name, text, mode in more:
        i = zipfile.ZipInfo(name)
        i.external_attr = mode << 16
        z.writestr(i, text)`,
      root,
      out,
      JSON.stringify(more),
    ]);
    return fs.readFileSync(out);
  };

  // ── runtimes ──
  const runtimeAt = async (root, version, { from = null, edit = () => {}, who = publisher, after = () => {} } = {}) => {
    fs.mkdirSync(root, { recursive: true });
    if (from) {
      const tools = path.join(from, 'tools', 'rt'); // a runtime not yet published lists its files in a file of its own
      const slice = path.join(tools, fs.readdirSync(tools).find((n) => n.endsWith('slice.json')) ?? 'none');
      const listed = fs.existsSync(path.join(from, 'RT-MANIFEST.json'))
        ? JSON.parse(fs.readFileSync(path.join(from, 'RT-MANIFEST.json'), 'utf8')).files.map((x) => x.path)
        : JSON.parse(fs.readFileSync(slice, 'utf8'))
            .files.map((x) => x.path)
            .filter((p) => fs.existsSync(path.join(from, p)));
      for (const p of listed) put(root, { [p]: fs.readFileSync(path.join(from, p)) });
    } else put(root, { ...standIn, 'VERSION.txt': `${version}\n` });
    await edit(root);
    const files = {};
    for (const rel of Object.keys(reading(root)))
      if (!rel.endsWith('/')) files[rel] = fs.readFileSync(path.join(root, rel));
    fs.writeFileSync(
      path.join(root, M.MANIFEST),
      M.manifestBytes({
        name: 'bonsai-garden-rt',
        version,
        [M.V1_FROM]: { repo: 'rt-source', commit: 'a'.repeat(40) },
        files,
      }),
    );
    if (who) await seal(path.join(root, M.MANIFEST), who);
    await after(root);
    must('git', ['init', '-q', root]);
    must('git', ['-C', root, 'add', '-A']);
    must('git', ['-C', root, 'commit', '-q', '-m', version]);
    return root;
  };

  // ── what is published ──
  const at = (u) => path.join(net, encodeURIComponent(u));
  const NOTES = {
    [NEW.tag]: '## What is new\n\nThe garden can upgrade itself.',
    [OLD.tag]: '## The first public one\n\nHello.',
  };
  /** Put a pair on the published pages. */
  const publish = ({
    seed = null,
    tag = NEW.tag,
    version = NEW.seed,
    bytes = null,
    runtime = null,
    extra = [],
  } = {}) => {
    const rel = [
      ...extra,
      { tag_name: tag, draft: false, prerelease: true, body: NOTES[tag] ?? '' },
      { tag_name: OLD.tag, draft: false, prerelease: true, body: NOTES[OLD.tag] },
    ];
    fs.writeFileSync(
      at('https://api.github.com/repos/bon-sai-garden/bonsai-garden-seed/releases?per_page=30'),
      JSON.stringify(rel),
    );
    const raw = `https://raw.githubusercontent.com/bon-sai-garden/bonsai-garden-seed/${tag}`;
    fs.writeFileSync(
      at(`${raw}/skills/bonsai-garden-core-plugin/assets/plugin_manifest.json`),
      JSON.stringify({ version }),
    );
    if (seed || bytes) fs.writeFileSync(at(`${raw}/build/bonsai-garden-core.plugin`), bytes ?? pack(seed));
    if (runtime) {
      fs.rmSync(rtRepo, { force: true });
      fs.symlinkSync(runtime, rtRepo);
      fs.copyFileSync(
        path.join(runtime, 'RT-MANIFEST.json'),
        at('https://raw.githubusercontent.com/bon-sai-garden/bonsai-garden-rt/HEAD/RT-MANIFEST.json'),
      );
    }
  };

  const src = path.join(dir, 'published');
  const seeds = {
    old: await packageAt(path.join(src, 'seed-old'), OLD.seed, { from: real?.plugin, over: !real }),
    new: await packageAt(path.join(src, 'seed-new'), NEW.seed, { from: real?.plugin }),
  };
  const runtimes = {
    old: await runtimeAt(path.join(src, 'rt-old'), OLD.rt, { from: real?.rtOld }),
    new: await runtimeAt(path.join(src, 'rt-new'), NEW.rt, { from: real?.rtNew }),
  };
  const newBytes = pack(seeds.new);
  const publishNew = () => publish({ bytes: newBytes, runtime: runtimes.new });
  publishNew();

  const runCopy = path.join(dir, 'upgrade.mjs');
  fs.writeFileSync(runCopy, patch(fs.readFileSync(script ?? path.join(HERE, 'scripts', 'upgrade.mjs'), 'utf8')));

  // ── gardens ──
  let gardens = 0;
  /** A planted garden on the old pair, committed, sealed, its server running. `seed`: package, clone or app. */
  const garden = async ({ seed = 'package', server = true, client = 'claude', shared = null } = {}) => {
    const n = ++gardens;
    const base = path.join(home, 'gardens', `g${n}`);
    const pot = path.join(base, 'garden');
    fs.mkdirSync(pot, { recursive: true });
    let core = shared?.core;
    if (!core) {
      core =
        seed === 'app'
          ? path.join(home, '.claude', 'plugins', 'marketplaces', `garden-${n}`, PLUGIN)
          : path.join(base, 'seed');
      fs.mkdirSync(path.dirname(core), { recursive: true });
      if (seed === 'clone') await cloneAt(core, OLD.seed, real?.clone);
      else fs.cpSync(seeds.old, core, { recursive: true });
    }
    const rt = shared?.rt ?? path.join(base, 'bonsai-garden-rt');
    must('git', ['init', '-q', pot]);
    // a name of its own in every world: the server's port follows from it, and other parts run beside this one
    const id = `01MB3${crypto
      .randomBytes(24)
      .toString('base64')
      .replace(/[^0-9A-HJKMNP-TV-Z]/g, '')
      .padEnd(21, '7')}`.slice(0, 26);
    const row = (slug, type) => ({ slug, type, path: `agents/${slug}` });
    const body = (slug, v) => `---\nname: ${slug}\nversion: '${v}'\n---\n# ${slug}\n`;
    put(pot, {
      'garden.json': `${JSON.stringify({ garden: id, name: `orchard${n}`, gardener: 'ana', 'lab-preview': false }, null, 2)}\n`,
      'agents/registry.json': `${JSON.stringify({ agents: [{ ...row('ana', 'gardener'), fingerprint: ana.fingerprint }, row('kiko', 'shin'), row('lumen', 'shin')] }, null, 2)}\n`,
      'agents/ana/identity/ana-public-key.bin': ana.raw,
      'agents/ana/identity/ana-fingerprint.txt': `${ana.fingerprint}\n`,
      'agents/kiko/SKILL.md': body('kiko', '1.0.0'),
      'agents/kiko/memory/journal.txt': 'a memory nobody else may touch\n',
      'agents/lumen/SKILL.md': body('lumen', '1.0.0'),
      'notes/mine.txt': 'the gardener wrote this\n',
    });
    must(process.execPath, [
      path.join(core, 'skills', 'bonsai-garden-keys', 'bin', 'keys.mjs'),
      'install-runtime',
      '--pot',
      pot,
      '--from',
      shared ? rt : runtimes.old,
      '--into',
      rt,
    ]);
    const g = { n, pot, id, core, rt, base, server, name: `orchard${n}-mine` };
    await commit(g);
    if (server)
      must(process.execPath, [
        path.join(rt, 'tools', 'rt', 'host-service.mjs'),
        'install',
        '--pot',
        pot,
        '--name',
        g.name,
        '--wait',
        '30',
        ...(client === 'codex' ? ['--client', 'codex'] : []),
      ]);
    return g;
  };
  /** Seal every file that is not yet, and commit, as the gardener does. */
  const commit = async (g) => {
    const files = must('git', ['-C', g.pot, 'ls-files', '-z', '-m', '-o', '--exclude-standard'])
      .split('\0')
      .filter((x) => x && !x.endsWith('.bonsaisig'));
    for (const rel of files) if (fs.existsSync(path.join(g.pot, rel))) await seal(path.join(g.pot, rel), ana, rel);
    must('git', ['-C', g.pot, 'add', '-A']);
    must('git', ['-C', g.pot, '-c', 'core.hooksPath=/dev/null', 'commit', '-q', '--allow-empty', '-m', 'the garden']);
  };
  const setting = (g, k) => sh('git', ['-C', g.pot, 'config', '--local', '--get', k]).out.trim();
  /** Which runtime's server runs for this garden, or null. */
  const serverRuns = (g) => {
    if (!real)
      return (
        JSON.parse(
          String(
            fs.existsSync(path.join(home, `running-${g.id}.json`))
              ? fs.readFileSync(path.join(home, `running-${g.id}.json`))
              : 'null',
          ),
        )?.rt ?? null
      );
    const a = JSON.parse(fs.readFileSync(f.state, 'utf8')).apps[`${g.name}-mcp`];
    if (!a?.pid || sh('ps', ['-p', String(a.pid)]).code !== 0) return null;
    return JSON.parse(fs.readFileSync(path.join(a.server, '..', '..', '..', 'RT-MANIFEST.json'), 'utf8')).version;
  };
  /** Everything of this garden an upgrade could touch, byte for byte: its files, git settings, the server's record and definition. */
  const picture = (g) => ({
    ...reading(g.pot, ['.git']),
    ...Object.fromEntries(
      [
        ['git config', path.join(g.pot, '.git', 'config')],
        ['git info/exclude', path.join(g.pot, '.git', 'info', 'exclude')],
        ['server record', path.join(home, '.bonsai-garden', 'services', `${g.id}.json`)],
        ['server definition', path.join(home, '.bonsai-garden', 'services', g.id, 'pm2-ecosystem.json')],
        ['registration', path.join(home, '.claude.json')],
      ].map(([k, p]) => [
        k,
        fs.existsSync(p)
          ? k === 'registration'
            ? JSON.stringify(JSON.parse(fs.readFileSync(p, 'utf8')).mcpServers?.[g.name] ?? null)
            : fs.readFileSync(p, 'utf8')
          : 'none',
      ]),
    ),
    'server runs': serverRuns(g),
  });
  /** The whole home and the temporary folder: what a refusal must leave exactly as it was. */
  const whole = () => ({ ...reading(home, ['plant.json', '.pm2', 'fakes.json']), ...reading(tmp) });
  const plant = (...list) => {
    if (list.length) fs.writeFileSync(path.join(home, 'plant.json'), JSON.stringify(list));
    else fs.rmSync(path.join(home, 'plant.json'), { force: true });
  };
  const up = (g, verb, args = [], opts = {}) =>
    sh(process.execPath, [opts.script ?? runCopy, verb, '--pot', g.pot, ...args], opts);
  const YES = ['--yes', `${NEW.seed}+${NEW.rt}`];
  const healthy = (g) =>
    sh(process.execPath, [path.join(setting(g, 'bonsai.rt'), 'tools', 'rt', 'doctor.mjs'), '--pot', g.pot]);
  const folder = (what) => path.join(home, '.bonsai-garden', 'versions', what);
  const records = (g) => {
    const d = path.join(home, '.bonsai-garden', 'upgrades', g.id);
    return fs.existsSync(d)
      ? fs
          .readdirSync(d)
          .filter((x) => x.endsWith('.json'))
          .map((x) => ({ name: x, ...JSON.parse(fs.readFileSync(path.join(d, x), 'utf8')) }))
      : [];
  };
  /** Stop what this world started, by id, and take its folder away unless it is to be looked at. */
  const close = (keep) => {
    if (real)
      for (const a of Object.values(JSON.parse(fs.readFileSync(f.state, 'utf8')).apps))
        if (a.pid)
          try {
            process.kill(a.pid);
          } catch {
            /* it has ended */
          }
    if (pm2Home) fs.rmSync(pm2Home, { recursive: true, force: true });
    if (!keep) fs.rmSync(dir, { recursive: true, force: true });
  };
  return {
    dir,
    home,
    env,
    gitDir,
    sh,
    must,
    seal,
    seeds,
    runtimes,
    src,
    stranger,
    publisher,
    packageAt,
    runtimeAt,
    pack,
    publish,
    publishNew,
    newBytes,
    garden,
    commit,
    setting,
    serverRuns,
    picture,
    whole,
    plant,
    up,
    YES,
    healthy,
    folder,
    records,
    close,
    runCopy,
    real: !!real,
  };
}
