#!/usr/bin/env node
// ---
// id: 01M69E39XEA5HQ2XEVSCC7AEQE
// title: test-salt-secret-mutants: each guard of deriveSaltSecret watched to fail, one planted fault at a time
// type: script
// tended-by: mori-shin
// created: 2026-10-31
// updated: 2026-10-31
// ---
//
// test-salt-secret-mutants.mjs: "a guard is not trusted until it has been watched to fail". Each mutant is a scratch copy of
// lib/derive-key.mjs with ONE fault planted in deriveSaltSecret (an anchor in the real file, replaced); test-salt-secret.mjs is run
// against that copy, and every row the mutant names must go red. An unbroken copy runs beside them as the control: it must be
// green, or a red proves nothing. An anchor that is not in the file exactly once is refused by name, so a mutant can never go
// quietly inert when the function is edited.
//
//   node skills/bonsai-garden-sign/test-salt-secret-mutants.mjs             every mutant, then the control
//   node skills/bonsai-garden-sign/test-salt-secret-mutants.mjs --list      the mutant names
//
// Nothing here touches the real tree: the copies live in a scratch directory made by this run, and are removed at the end.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// An argument this script does not read would start the whole suite: refused, before any work (27 Dec).
{
const a = process.argv.slice(2);
if (!(a.length === 0 || (a.length === 1 && ['--list'].includes(a[0])))) {
  console.error(`unknown argument or missing value: ${a.join(' ')}; known: --list`);
  process.exit(2);
}
}

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REAL = path.join(HERE, 'lib', 'derive-key.mjs');
const TESTS = path.join(HERE, 'test-salt-secret.mjs');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'salt-secret-mutants-'));
const source = fs.readFileSync(REAL, 'utf8');

const INFO = "const info = Buffer.from('bonsai-garden-salt-secret/1', 'utf8');";
const IKM = 'const ikm = Buffer.from(`garden-salt-secret@${gardenUlid}`, \'utf8\');';
const EXTRACT = "\n    prk = crypto.createHmac('sha256', masterSalt).update(ikm).digest();"; // not deriveKey's own `const prk =`
const EXPAND = '.update(Buffer.concat([info, Buffer.from([0x01])]))';

const MUTANTS = [
  { name: 'info-version-bumped', from: INFO, to: "const info = Buffer.from('bonsai-garden-salt-secret/2', 'utf8');", rows: ['D1', 'D2'] },
  { name: 'info-is-the-signing-keys', from: INFO, to: "const info = Buffer.from('ed25519-agent-key', 'utf8');", rows: ['D1', 'D2', 'D5'] },
  { name: 'the-garden-is-left-out', from: IKM, to: "const ikm = Buffer.from('garden-salt-secret@', 'utf8');", rows: ['D1', 'D2', 'D5'] },
  { name: 'the-input-prefix-changed', from: IKM, to: "const ikm = Buffer.from(`garden-salt-secret/${gardenUlid}`, 'utf8');", rows: ['D1', 'D2'] },
  { name: 'the-id-is-folded-to-lower-case', from: IKM, to: "const ikm = Buffer.from(`garden-salt-secret@${gardenUlid.toLowerCase()}`, 'utf8');", rows: ['D1', 'D2'] },
  { name: 'key-and-message-swapped-in-the-extract', from: EXTRACT, to: "\n    prk = crypto.createHmac('sha256', ikm).update(masterSalt).digest();", rows: ['D1', 'D2'] },
  { name: 'the-counter-byte-is-zero', from: EXPAND, to: '.update(Buffer.concat([info, Buffer.from([0x00])]))', rows: ['D1', 'D2'] },
  { name: 'the-counter-byte-is-dropped', from: EXPAND, to: '.update(info)', rows: ['D1', 'D2'] },
  {
    name: 'no-expand-the-extract-is-returned',
    from: '    return crypto\n      .createHmac(\'sha256\', prk)\n      .update(Buffer.concat([info, Buffer.from([0x01])]))\n      .digest(); // 32 bytes',
    to: '    return prk;',
    rows: ['D1', 'D2', 'D5', 'D6'],
  },
  { name: 'the-prk-is-not-zeroed', from: '    if (prk) prk.fill(0);\n    if (masterSalt) masterSalt.fill(0);\n  }\n}\n\n/**\n * Create', to: '    if (masterSalt) masterSalt.fill(0);\n  }\n}\n\n/**\n * Create', rows: ['D6'] },
  { name: 'the-master-salt-is-not-zeroed', from: '    if (prk) prk.fill(0);\n    if (masterSalt) masterSalt.fill(0);\n  }\n}\n\n/**\n * Create', to: '    if (prk) prk.fill(0);\n  }\n}\n\n/**\n * Create', rows: ['D6'] },
  {
    name: 'the-result-is-zeroed-by-the-function',
    from: '    return crypto\n      .createHmac(\'sha256\', prk)\n      .update(Buffer.concat([info, Buffer.from([0x01])]))\n      .digest(); // 32 bytes',
    to: '    const out = crypto\n      .createHmac(\'sha256\', prk)\n      .update(Buffer.concat([info, Buffer.from([0x01])]))\n      .digest();\n    out.fill(0);\n    return out;',
    rows: ['D1', 'D2', 'D3', 'D6'],
  },
  {
    name: 'a-result-kept-at-module-scope',
    from: '    return crypto\n      .createHmac(\'sha256\', prk)\n      .update(Buffer.concat([info, Buffer.from([0x01])]))\n      .digest(); // 32 bytes',
    to: '    globalThis.__sigma ??= crypto\n      .createHmac(\'sha256\', prk)\n      .update(Buffer.concat([info, Buffer.from([0x01])]))\n      .digest();\n    return globalThis.__sigma;',
    rows: ['D1', 'D3'],
  },
  { name: 'the-refusal-quotes-the-master', from: "      throw new Error(`Master salt must be 32 bytes; got ${masterSalt.length}`);\n    }\n\n    const ikm = Buffer.from(`garden-salt", to: "      throw new Error(`Master salt must be 32 bytes; got ${masterSalt.length} (${masterSaltHex})`);\n    }\n\n    const ikm = Buffer.from(`garden-salt", rows: ['D4'] },
  { name: 'a-short-master-is-taken', from: '    if (masterSalt.length !== 32) {\n      throw new Error(`Master salt must be 32 bytes; got ${masterSalt.length}`);\n    }\n\n    const ikm = Buffer.from(`garden-salt', to: '    if (masterSalt.length < 16) {\n      throw new Error(`Master salt must be 32 bytes; got ${masterSalt.length}`);\n    }\n\n    const ikm = Buffer.from(`garden-salt', rows: ['D4'] },
  { name: 'an-empty-id-is-taken', from: "if (typeof gardenUlid !== 'string' || gardenUlid.length === 0) {", to: "if (typeof gardenUlid !== 'string') {", rows: ['D4'] },
  { name: 'a-buffer-is-taken-as-the-master', from: "    if (typeof masterSaltHex !== 'string') {\n      throw new Error('Master salt must be a hex string');\n    }\n    if (typeof gardenUlid", to: '    if (typeof gardenUlid', rows: ['D4'] },
  { name: 'derive-key-itself-changed', from: "const info = Buffer.from('ed25519-agent-key', 'utf8');", to: "const info = Buffer.from('ed25519-agent-key-2', 'utf8');", rows: ['D7'] },
];

if (process.argv.includes('--list')) {
  for (const m of MUTANTS) console.log(m.name);
  process.exit(0);
}

const occurrences = (text, piece) => text.split(piece).length - 1;
const run = (file) => {
  const r = spawnSync(process.execPath, [TESTS], { encoding: 'utf8', env: { ...process.env, SALT_SECRET_SRC: file } });
  const rows = {};
  for (const line of r.stdout.split('\n')) {
    const m = /^(PASS|FAIL)\s+(D\d+)\b/.exec(line);
    if (m) rows[m[2]] = m[1];
  }
  return { rows, status: r.status, stderr: r.stderr };
};

let failed = 0;
const say = (ok, text) => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${text}`);
};

// the control first: an unbroken copy must be green on every row, or a red below proves nothing
fs.mkdirSync(path.join(TMP, 'control'));
const controlFile = path.join(TMP, 'control', 'derive-key.mjs');
fs.writeFileSync(controlFile, source);
const control = run(controlFile);
const everyRow = Object.keys(control.rows);
say(control.status === 0 && everyRow.length >= 7 && everyRow.every((k) => control.rows[k] === 'PASS'), `control: an unbroken copy is green on all ${everyRow.length} rows`);

for (const m of MUTANTS) {
  const n = occurrences(source, m.from);
  if (n !== 1) {
    say(false, `${m.name}: its anchor is in derive-key.mjs ${n} times, not once: the mutant would be inert or wrong, so it is refused`);
    continue;
  }
  const dir = path.join(TMP, m.name);
  fs.mkdirSync(dir);
  const file = path.join(dir, 'derive-key.mjs');
  fs.writeFileSync(file, source.replace(m.from, () => m.to));
  const r = run(file);
  const stillGreen = m.rows.filter((row) => r.rows[row] !== 'FAIL');
  say(!stillGreen.length, `${m.name}: ${m.rows.join(', ')} red${stillGreen.length ? `, but ${stillGreen.join(', ')} stayed ${stillGreen.map((x) => r.rows[x] || 'unread').join('/')}` : ''}`);
}

fs.rmSync(TMP, { recursive: true, force: true });
console.log(`\n${failed ? `${failed} guard(s) NOT watched to fail` : `all ${MUTANTS.length} planted faults caught, the control green`}`);
process.exit(failed ? 1 : 0);
