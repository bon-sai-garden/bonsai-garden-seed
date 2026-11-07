#!/usr/bin/env node
// ---
// id: 01M69E39SR4ZSPMGWSBNEXM32Q
// title: test-salt-secret: deriveSaltSecret watched, known answers, an independent recompute, refusals, separation, hygiene
// type: script
// tended-by: mori-shin
// created: 2026-10-31
// updated: 2026-10-31
// ---
//
// test-salt-secret.mjs: the rows that guard lib/derive-key.mjs's deriveSaltSecret (spec-gardeners-keys 6.7).
//
//   node skills/bonsai-garden-sign/test-salt-secret.mjs              every row
//   node skills/bonsai-garden-sign/test-salt-secret.mjs --list       the row names
//   SALT_SECRET_SRC=<a derive-key.mjs> node ...                       the rows against another copy (the mutants runner's door)
//
// WHY KNOWN ANSWERS. K1 of test-keyed-marks.mjs (Baisai's) holds the derivation to its properties: 32 bytes, per master and per
// garden, apart from deriveKey, the intermediates zeroed. A derivation changed to another info string, or to another counter
// byte, keeps every one of them and gives every keyed garden other marks the next time it is read: the chance kanji of every ID
// and the number of every namespace would move under a gardener who changed nothing. So the bytes are pinned here, by vectors
// computed outside this code (Python's hmac module, at the time of writing, and again at every run, D2), and a change of the
// derivation is a change of every keyed garden: it is a new info string with a new version ("/2"), never an edit of "/1".
//
// The deriveKey vector (D8) is the other half of K12 at the source: the origin and every garden planted before 6.7 derive what
// they always derived, byte for byte.
//
// Nothing here reads custody, the keychain, the network or any garden's master salt: the masters are test material made in
// this file. Nothing is written.

import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = process.env.SALT_SECRET_SRC ? path.resolve(process.env.SALT_SECRET_SRC) : path.join(HERE, 'lib', 'derive-key.mjs');
const D = await import(pathToFileURL(SRC).href);
const argv = process.argv.slice(2);

const sha = (s) => crypto.createHash('sha256').update(s).digest();
const M1 = Buffer.from(Array.from({ length: 32 }, (_, i) => i)).toString('hex');
const M2 = 'ff'.repeat(32);
const M3 = sha('bonsai salt-secret KAT three').toString('hex');
const U1 = '01M6KAT0000000000000000001';
const U2 = '01M6KAT0000000000000000002';

/** Python's own hmac, the independent computation: [{master, ulid}] to the hex of each salt secret. */
function pySecrets(pairs) {
  const code = [
    'import sys, json, hmac, hashlib',
    'out = []',
    'for p in json.load(sys.stdin):',
    '    prk = hmac.new(bytes.fromhex(p["master"]), ("garden-salt-secret@" + p["ulid"]).encode("utf-8"), hashlib.sha256).digest()',
    '    out.append(hmac.new(prk, b"bonsai-garden-salt-secret/1" + bytes([1]), hashlib.sha256).hexdigest())',
    'print(json.dumps(out))',
  ].join('\n');
  const r = spawnSync('python3', ['-I', '-c', code], { input: JSON.stringify(pairs), encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`python3 hmac: ${r.stderr}`);
  return JSON.parse(r.stdout);
}

const cases = [];
const t = (name, fn) => cases.push({ name, fn });

// Computed in Python before this file was written; a change of the derivation is a change of every keyed garden.
const KAT = [
  ['V1', M1, U1, 'f9aa0d0ac81e52783939ce11a90e1b56154e9fc711f180d37e0a10ce209b38a3'],
  ['V2', M2, U1, '21b0b89e00e3f330d24b51a50352938e2e5df2a55a6376db478aaf759764a4fd'],
  ['V3', M3, U2, '7939d7dfe62a2819cce803873a21a3c46bce1050734015060984610858bcec40'],
  ['V4 (the same ULID in lower case: another string, another secret, never folded)', M1, U1.toLowerCase(), '8e4db0592b00e682fc93dc7924392919d06430bffc3f1d2b77bc0dd41db93c96'],
  ['V5 (a non-ASCII id: UTF-8 bytes, as the string is)', M1, `庭${U1}`, 'a4e33438551be4f4e3633cef8e59b1d51a776e487e2c7b707dab6401e6a35c15'],
];

t('D1 known answers: five vectors computed outside this code, byte for byte', () => {
  const bad = [];
  for (const [name, m, u, want] of KAT) {
    let got;
    try {
      got = D.deriveSaltSecret(m, u).toString('hex');
    } catch (e) {
      bad.push(`${name}: threw ${e.message}`);
      continue;
    }
    if (got !== want) bad.push(`${name.split(' ')[0]}: ${got.slice(0, 12)}... is not ${want.slice(0, 12)}...`);
  }
  return [!bad.length, bad.join('; ')];
});

t('D2 an independent recompute: forty (master, id) pairs against Python hmac, none of them the vectors above', () => {
  const pairs = Array.from({ length: 40 }, (_, i) => ({
    master: sha(`D2 master ${i}`).toString('hex'),
    ulid: i % 5 === 0 ? `a garden ${i} with spaces and 庭` : sha(`D2 ulid ${i}`).toString('hex').slice(0, 26).toUpperCase(),
  }));
  const want = pySecrets(pairs);
  const bad = pairs.flatMap((p, i) => (D.deriveSaltSecret(p.master, p.ulid).toString('hex') === want[i] ? [] : [`pair ${i}`]));
  return [!bad.length, bad.slice(0, 6).join('; ')];
});

t('D3 the form: a fresh 32-byte Buffer every call, no state between calls, the same inputs the same bytes', () => {
  const bad = [];
  const a = D.deriveSaltSecret(M1, U1);
  if (!(Buffer.isBuffer(a) && a.length === 32)) bad.push('not a 32-byte Buffer');
  const keep = Buffer.from(a);
  a.fill(0); // the caller zeroes its copy in `finally`: it must reach nothing the next call reads
  D.deriveSaltSecret(M2, U2); // another garden in between
  const b = D.deriveSaltSecret(M1, U1);
  if (!b.equals(keep)) bad.push('after the caller zeroed a result, the same inputs gave other bytes (a shared or cached buffer)');
  if (b === a) bad.push('the same Buffer object twice');
  if (b.every((x) => x === 0)) bad.push('the result is all zero');
  return [!bad.length, bad.join('; ')];
});

t('D4 refusals: a master that is not 32 bytes of hex, an id that is not a non-empty string; the message holds no master', () => {
  const bad = [];
  const cases4 = [
    ['master a Buffer', Buffer.from(M1, 'hex'), U1],
    ['master a number', 42, U1],
    ['master missing', undefined, U1],
    ['master 31 bytes', M1.slice(2), U1],
    ['master 33 bytes', `${M1}00`, U1],
    ['master not hex', 'zz'.repeat(32), U1],
    ['master empty', '', U1],
    ['id empty', M1, ''],
    ['id missing', M1, undefined],
    ['id a number', M1, 12],
    ['id a Buffer', M1, Buffer.from(U1)],
  ];
  for (const [what, m, u] of cases4) {
    try {
      D.deriveSaltSecret(m, u);
      bad.push(`${what}: no refusal`);
    } catch (e) {
      const text = String(e?.message);
      if (typeof m === 'string' && m.length >= 16 && text.includes(m.slice(0, 16))) bad.push(`${what}: the message carries the master`);
    }
  }
  // a master the refusal could quote: the message must still not carry it, nor the id's secret
  try {
    D.deriveSaltSecret(`${M3}00`, U1);
  } catch (e) {
    if (String(e.message).includes(M3.slice(0, 16))) bad.push('33 bytes: the message carries the master');
  }
  return [!bad.length, bad.join('; ')];
});

t('D5 apart from every other derivation: not deriveKey of any string, not the extract step, not a root key seed', () => {
  const bad = [];
  const s = D.deriveSaltSecret(M1, U1);
  for (const str of [`garden-salt-secret@${U1}`, `garden-root@${U1}`, U1, 'marta#0', 'ana@marta-id#0', 'ana@marta-sign#0', 'bonsai-garden-salt-secret/1', '']) {
    if (str && s.equals(D.deriveKey(M1, str))) bad.push(`equals deriveKey(master, ${JSON.stringify(str)})`);
  }
  const prk = crypto.createHmac('sha256', Buffer.from(M1, 'hex')).update(`garden-salt-secret@${U1}`).digest();
  if (s.equals(prk)) bad.push('equals the extract step alone: there is no expand');
  if (s.equals(sha(U1)) || s.equals(sha(`garden-salt-secret@${U1}`))) bad.push('equals a plain SHA-256 of the id: the master salt is not in it');
  if (s.equals(D.deriveSaltSecret(M2, U1))) bad.push('another master gave the same bytes');
  if (s.equals(D.deriveSaltSecret(M1, U2))) bad.push('another garden gave the same bytes');
  return [!bad.length, bad.join('; ')];
});

t('D6 hygiene: every HMAC output but the returned one, and every HMAC key, is zero afterwards; so is the master-salt copy', () => {
  const bad = [];
  const outs = [];
  const keys = [];
  const masters = [];
  const orig = crypto.createHmac;
  const origFrom = Buffer.from;
  crypto.createHmac = (...args) => {
    if (Buffer.isBuffer(args[1])) keys.push(args[1]);
    const h = orig(...args);
    const dig = h.digest.bind(h);
    h.digest = (...x) => {
      const out = dig(...x);
      if (Buffer.isBuffer(out)) outs.push(out);
      return out;
    };
    return h;
  };
  Buffer.from = function patched(...a) {
    const b = origFrom.apply(Buffer, a);
    if (a[1] === 'hex' && a[0] === M1) masters.push(b);
    return b;
  };
  let r;
  try {
    r = D.deriveSaltSecret(M1, U1);
  } finally {
    crypto.createHmac = orig;
    Buffer.from = origFrom;
  }
  const others = outs.filter((b) => b !== r);
  const hot = (b) => b.some((x) => x !== 0);
  if (!outs.length || !others.length) bad.push('the row saw no intermediate HMAC output: it cannot tell zeroed from kept, so it does not pass');
  else if (others.some(hot)) bad.push('an intermediate HMAC output was left unzeroed');
  if (!keys.length) bad.push('the row saw no HMAC key: it cannot tell zeroed from kept, so it does not pass');
  else if (keys.some((k) => k !== r && hot(k))) bad.push('a key the derivation used was left unzeroed (the master salt or the pseudo-random key)');
  if (!masters.length) bad.push('the row saw no master-salt buffer');
  else if (masters.some(hot)) bad.push('the master-salt bytes were left unzeroed');
  if (r.every((x) => x === 0)) bad.push('the result itself was zeroed');
  return [!bad.length, bad.join('; ')];
});

t('D7 the rest of the module, untouched: deriveKey, the public key and the signature are the origin\'s, byte for byte', () => {
  const bad = [];
  // computed in Python: HKDF-SHA256 extract with the master as key, expand with "ed25519-agent-key" and counter 1
  const seed = D.deriveKey(M1, 'bonsai-sign#587893').toString('hex');
  if (seed !== '8eb64074d6d1a867c79d0e3126cc0f42c7b25ab9f9a62e0d66d98a6697239001') bad.push(`deriveKey(M1, "bonsai-sign#587893") is ${seed.slice(0, 12)}...`);
  const { publicKeyHex } = D.derivePublicKey(M1, 'bonsai-sign#587893');
  const sig = D.signData(M1, 'bonsai-sign#587893', Buffer.from('a seal'));
  if (!D.verifySignature(publicKeyHex, Buffer.from('a seal'), sig)) bad.push('a signature of the derived key does not verify');
  if (typeof D.default?.deriveSaltSecret !== 'function') bad.push('the default export does not carry deriveSaltSecret');
  return [!bad.length, bad.join('; ')];
});

const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;
if (argv.includes('--list')) {
  for (const c of cases) console.log(c.name);
  process.exit(0);
}
let pass = 0;
let run = 0;
for (const c of cases) {
  if (only && !only.some((p) => c.name === p || c.name.startsWith(`${p} `))) continue;
  run++;
  let ok;
  let why;
  try {
    [ok, why] = await c.fn();
  } catch (e) {
    ok = false;
    why = `threw: ${e.message}`;
  }
  if (ok) pass++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${c.name}${why ? `  ${why}` : ''}`);
}
console.log(`\n${pass}/${run} passed${pass === run ? '' : ` — ${run - pass} FAILED`}`);
process.exit(pass === run ? 0 : 1);
