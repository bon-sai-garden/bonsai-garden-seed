// ---
// id: 01MAFBR760D2FCMJ23FYZA2SDC
// title: A planted garden's salt is looked for only in the custody its garden.json declares, and a garden that declares none is refused
// type: script
// tended-by: baisai
// created: 2026-12-22
// updated: 2026-12-22
// ---
//
// test-declared-custody.mjs — readMaster and the declared custody (arrival rehearsal F4; the security ruling, 22 Dec 2026).
//
// A verb that reads a planted garden's master salt asks only the backend of the tier garden.json declares: a garden whose salt is in a
// passphrase-wrapped file never reaches the OS keystore (on a Mac, the `security` command), and a garden that declares none is refused,
// never defaulted. Each case runs the real keys.mjs on a scratch pot, with a scratch HOME and a `security` and an `op` on PATH that only
// leave a mark: nothing of the machine's keystore is asked.
//
//   DC1  software-fallback, offered the keystore and the file: the keystore is never asked
//   DC2  custody-tier null: refused, naming it; nothing asked
//   DC3  custody-tier missing: refused the same
//   DC4  os-protected, offered only the file: refused, naming the tier; the file is not read in its place
//   DC5  control: os-protected, offered the keystore: the keystore is asked (the shim is reached)
//   DC6  a closed garden that declares none (the origin's case): stopped as closed before the absence rule, no backend asked
//
//   node skills/bonsai-garden-keys/test-declared-custody.mjs           KEYS=<another keys.mjs> to watch the cases fail

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KEYS = process.env.KEYS || path.join(HERE, 'bin', 'keys.mjs');
const results = [];
const check = (name, ok, detail = '') => {
  results.push(!!ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
};

const GARDEN = '01MAF0000000000000000TESTG';
function scratch(tier, { omit = false } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'declared-custody-'));
  const pot = path.join(root, 'pot');
  const bin = path.join(root, 'bin');
  fs.mkdirSync(pot, { recursive: true });
  fs.mkdirSync(bin);
  fs.mkdirSync(path.join(root, 'home'));
  const g = { garden: GARDEN, name: 'testroot', 'root-fingerprint': 'ab'.repeat(16), 'lab-preview': true };
  if (!omit) g['custody-tier'] = tier;
  fs.writeFileSync(path.join(pot, 'garden.json'), JSON.stringify(g, null, 2));
  fs.writeFileSync(path.join(pot, 'pot.json'), JSON.stringify({ garden: GARDEN, namespace: null }));
  const mark = path.join(root, 'keystore-asked');
  for (const tool of ['security', 'op']) {
    fs.writeFileSync(path.join(bin, tool), `#!/bin/sh\necho "${tool} $*" >> "${mark}"\nexit 44\n`);
    fs.chmodSync(path.join(bin, tool), 0o755);
  }
  return { root, pot, bin, mark };
}

function run(s, backends, { closed = false } = {}) {
  let entry = KEYS;
  if (closed) {
    // the closed list is a root-owned system file; a suite hands keys.mjs its answer in process, as test-planted-route.mjs does
    entry = path.join(s.root, 'entry-closed.mjs');
    fs.writeFileSync(entry, `import { cli } from ${JSON.stringify(pathToFileURL(KEYS).href)};\nawait cli(process.argv.slice(2), { closedList: () => true });\n`);
  }
  const r = spawnSync(
    process.execPath,
    [entry, 'recover', 'export', '--pot', s.pot, '--out', path.join(s.root, 'export.json'), '--backends', backends, '--passphrase-stdin'],
    {
      input: 'not the passphrase\n',
      encoding: 'utf8',
      env: { PATH: `${s.bin}:/usr/bin:/bin`, HOME: path.join(s.root, 'home'), TMPDIR: s.root },
      timeout: 60_000,
    },
  );
  return { code: r.status, out: `${r.stdout}${r.stderr}`.trim(), asked: fs.existsSync(s.mark) ? fs.readFileSync(s.mark, 'utf8').trim() : '' };
}

const kc = process.platform === 'darwin' ? 'macos-keychain' : 'secret-service';
let s = scratch('software-fallback');
let r = run(s, `${kc},file`);
check('DC1 software-fallback: the keystore is never asked', r.asked === '', `exit ${r.code}; asked: ${r.asked || 'nothing'}; ${r.out.slice(-160)}`);
s = scratch(null);
r = run(s, `${kc},file`);
check('DC2 custody-tier null: refused, naming it; nothing asked', r.code === 2 && /declares no custody/.test(r.out) && r.asked === '', `exit ${r.code}; ${r.out.slice(-160)}`);
s = scratch(null, { omit: true });
r = run(s, `${kc},file`);
check('DC3 custody-tier missing: refused the same', r.code === 2 && /declares no custody/.test(r.out) && r.asked === '', `exit ${r.code}; ${r.out.slice(-160)}`);
s = scratch('os-protected');
r = run(s, 'file');
check('DC4 os-protected offered only the file: refused, naming the tier', r.code === 2 && /declares its custody os-protected/.test(r.out), `exit ${r.code}; ${r.out.slice(-160)}`);
if (process.platform === 'darwin') {
  s = scratch('os-protected');
  r = run(s, `${kc},file`);
  check('DC5 control: os-protected asks the keystore', r.asked !== '', `asked: ${r.asked || 'nothing'}`);
}
s = scratch(null);
r = run(s, `${kc},file`, { closed: true });
check('DC6 a closed garden declaring none: stopped as closed, not by the absence rule; nothing asked', r.code === 2 && /is closed/.test(r.out) && !/declares no custody/.test(r.out) && r.asked === '', `exit ${r.code}; ${r.out.slice(-160)}`);
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed} of ${results.length} rows pass`);
process.exit(failed ? 1 : 0);
