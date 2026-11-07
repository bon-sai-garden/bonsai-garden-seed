// ---
// id: 01M662J53P98SPWHX73XM2BME3
// title: The call home's sending, watched to fail: the one POST, the receipt believed only under the verifier key, status, withdraw
// type: script
// tended-by: baisai
// created: 2026-10-30
// updated: 2026-10-30
// ---
//
// test-send.mjs — spec-gardeners-keys.md 0.9.4 §10 (*Sending*, *Leaving*) and §13: A8 to A12 and A41, and the seam the
// later reading elsewhere needs. Two halves:
//
//   in process   published-keys.mjs's lookup: its address an argument, its default the pinned constant and moved by
//                nothing (no flag, no file, no environment variable); the answers it draws as the miss; the receipt's
//                adjudicator, field by field
//   the binary   a scratch world (test-support.mjs) with a FAKE DOOR that keeps every request whole and answers signed
//                under a throwaway verifier key: `attest send` posts the file's bytes and nothing beside them; a receipt
//                unsigned, under another key, without `format` or for another envelope is not believed and not written;
//                a 404, a timeout and a refused connection each say not sent and leave the envelope as it was; send
//                refuses what must not go (fewer than 3 + shin.length signatures, a body the reader refuses, one the
//                pot's files no longer make, a list lapsed by the sender's own day); status prints the sent line from
//                the receipt and ONE question that names the root, and takes no date from the answer; withdraw signs
//                only as the root, names the envelope's hash and refuses a headless run
//
//   node skills/bonsai-garden-keys/test-send.mjs
//   node skills/bonsai-garden-keys/test-send.mjs --only <row>,<row>
//   SEND_TEST_SRC_CORE=<a core> node …   the same rows against another core's skills (red first: main's; mutants)

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeWorld, pp, PASS } from './test-support.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = process.env.SEND_TEST_SRC_CORE ? path.resolve(process.env.SEND_TEST_SRC_CORE) : path.resolve(HERE, '..', '..');
const argv = process.argv.slice(2);
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;
const FAKE = await import(path.join(SRC, 'skills', 'bonsai-garden-mark', 'test-fake-origin.mjs'));
let PK = null; // published-keys.mjs of the core under test
let pkErr = null;
try {
  PK = await import(path.join(SRC, 'skills', 'bonsai-garden-sign', 'lib', 'published-keys.mjs'));
} catch (e) {
  pkErr = e.message.split('\n')[0];
}
let A = null;
try {
  A = await import(path.join(SRC, 'skills', 'bonsai-garden-keys', 'lib', 'attestation.mjs'));
} catch {
  A = null;
}

const rows = [];
const t = (name, fn, kind = 'lib') => rows.push({ name, fn, kind });

// ── in process ─────────────────────────────────────────────────────────────────────────────────────────────────────

const VERIFIER = FAKE.keypair();
const sign = (obj, key = VERIFIER) =>
  ({ ...obj, response_sig: crypto.sign(null, Buffer.from(PK.canonicalAnswer(obj)), key.privateKey).toString('base64') });
const reply = (body, status = 200) => async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
const ROOT_FP = 'a'.repeat(32);
// 0.9.7 (his Q13): the answer for a relayed key says what its garden lists it as, in `relayed.holder`; the garden's ULID is not in it
const RELAYED = { ok: true, slug: '', kanji: '', identity: '木水山川', fingerprint: ROOT_FP, relayed: { root: ROOT_FP, namespace: '木水庭', custody: 'software-fallback', 'lab-preview': true, holder: 'garden' } };
const LAPSED = { ok: false, lapsed: true, fingerprint: ROOT_FP };
const libRow = (name, fn) =>
  t(name, async () => {
    if (!PK || typeof PK.lookupFingerprint !== 'function') return [false, `no lookupFingerprint in this core's published-keys.mjs (${pkErr || 'absent'})`];
    return fn();
  });
const ask = (answer, extra = {}) =>
  PK.lookupFingerprint({ fingerprint: ROOT_FP, fetchImpl: answer, pinnedKey: VERIFIER.b64, ...extra });

libRow('the-lookups-address-is-an-argument-and-its-default-is-the-pinned-constant-moved-by-nothing', async () => {
  const seen = [];
  const spy = async (url, init) => {
    seen.push({ url, body: init.body });
    return new Response(JSON.stringify({ ok: false }), { status: 200 });
  };
  const env = ['BONSAI_VERIFY_URL', 'BONSAI_ATTEST_URL', 'VERIFY_URL', 'ATTEST_URL', 'BONSAI_GARDEN_VERIFY'];
  for (const k of env) process.env[k] = 'https://evil.example/verify';
  try {
    await ask(spy);
    await ask(spy, { url: 'https://example.org/keys' });
  } finally {
    for (const k of env) delete process.env[k];
  }
  const dir = path.join(SRC, 'skills');
  const files = ['bonsai-garden-sign/lib/published-keys.mjs', 'bonsai-garden-keys/lib/call-home.mjs'];
  const reads = files.filter((f) => /process\.env/.test(fs.readFileSync(path.join(dir, f), 'utf8')));
  return [
    PK.PUBLISHED_VERIFY_URL === 'https://bon-sai.garden/verify' &&
      PK.PUBLISHED_ATTEST_URL === 'https://bon-sai.garden/attest' &&
      seen.length === 2 &&
      seen[0].url === PK.PUBLISHED_VERIFY_URL &&
      seen[1].url === 'https://example.org/keys' &&
      seen.every((s) => s.body === JSON.stringify({ fingerprint: ROOT_FP })) &&
      reads.length === 0,
    `urls ${seen.map((s) => s.url)}; bodies ${[...new Set(seen.map((s) => s.body))]}; process.env read by ${reads}`,
  ];
});

libRow('a-relayed-key-is-believed-under-the-verifier-key-for-the-root-asked-and-nothing-else', async () => {
  const got = {
    signed: await ask(reply(sign(RELAYED))),
    unsigned: await ask(reply(RELAYED)),
    'another key': await ask(reply(sign(RELAYED, FAKE.keypair()))),
    'another root': await ask(reply(sign({ ...RELAYED, relayed: { ...RELAYED.relayed, root: 'b'.repeat(32) } }))),
    'no relayed': await ask(reply(sign({ ok: true, slug: '', kanji: '', fingerprint: ROOT_FP }))),
    'no echo': await ask(reply(sign({ ...RELAYED, fingerprint: undefined }))),
    'another echo': await ask(reply(sign({ ...RELAYED, fingerprint: 'b'.repeat(32) }))),
    html: await ask(reply('<html>', 200)),
    '404': await ask(reply('', 404)),
    down: await ask(async () => {
      throw new TypeError('fetch failed');
    }),
  };
  const want = {
    signed: 'relayed',
    unsigned: 'answer-unsigned',
    'another key': 'answer-forged',
    'another root': 'answer-malformed',
    'no relayed': 'answer-malformed',
    'no echo': 'answer-malformed',
    'another echo': 'answer-malformed',
    html: 'answer-malformed',
    '404': 'keys-unreachable',
    down: 'keys-unreachable',
  };
  const bad = Object.entries(want).filter(([k, w]) => got[k].status !== w);
  return [bad.length === 0, bad.length ? bad.map(([k, w]) => `${k}: wanted ${w}, got ${got[k].status}`).join(' | ') : '10 answers'];
});

libRow('an-answer-with-a-date-or-a-lapsed-that-is-not-true-is-the-miss-and-a-lapsed-true-is-its-own', async () => {
  const dated = (o) => reply(sign(o));
  const got = {
    'until in relayed': await ask(dated({ ...RELAYED, relayed: { ...RELAYED.relayed, until: '2027-09-17' } })),
    'until at the top': await ask(dated({ ...RELAYED, until: null })),
    'expires': await ask(dated({ ...RELAYED, expires: '2027-09-17' })),
    'created in relayed': await ask(dated({ ...RELAYED, relayed: { ...RELAYED.relayed, created: '2026-10-30' } })),
    'created at the top': await ask(dated({ ...RELAYED, created: '2026-10-30' })),
    'created at the top, with no day in it': await ask(dated({ ...RELAYED, created: null })),
    'another key in relayed': await ask(dated({ ...RELAYED, relayed: { ...RELAYED.relayed, sequence: 1 } })),
    'lapsed with created': await ask(dated({ ...LAPSED, created: '2026-10-30' })),
    'lapsed with a day': await ask(dated({ ...LAPSED, lapsed: { until: '2027-09-17' } })),
    'lapsed 1': await ask(dated({ ...LAPSED, lapsed: 1 })),
    'lapsed with until': await ask(dated({ ...LAPSED, until: '2027-09-17' })),
    'lapsed false': await ask(dated({ ...LAPSED, lapsed: false })),
    'ok beside lapsed': await ask(dated({ ...LAPSED, ok: true })),
    'ok beside lapsed, unsigned': await ask(reply({ ...LAPSED, ok: true })),
    miss: await ask(reply({ ok: false })),
    lapsed: await ask(dated(LAPSED)),
    'lapsed, no echo': await ask(dated({ ok: false, lapsed: true })),
    'lapsed, another echo': await ask(dated({ ...LAPSED, fingerprint: 'b'.repeat(32) })),
    'lapsed unsigned': await ask(reply(LAPSED)),
    'a day under another name': await ask(dated({ ...LAPSED, lapsed_on: '2027-09-17' })),
    'a timestamp under another name': await ask(dated({ ...RELAYED, seen: '2027-09-17T10:00:00Z' })),
    'an epoch under another name': await ask(dated({ ...RELAYED, ttl: 1819000000 })),
    'the verifiers own issue time and the askers echo': await ask(dated({ ...RELAYED, verified_at: '2026-10-30T10:00:00.000Z', timestamp: '2026-10-30T09:59:00Z' })),
    'the verifiers issue time beside lapsed': await ask(dated({ ...LAPSED, verified_at: '2026-10-30T10:00:00.000Z' })),
  };
  const want = {
    'until in relayed': 'miss',
    'until at the top': 'miss',
    expires: 'miss',
    'created in relayed': 'miss',
    'created at the top': 'miss',
    'created at the top, with no day in it': 'miss',
    'another key in relayed': 'miss',
    'lapsed with created': 'miss',
    'lapsed with a day': 'miss',
    'lapsed 1': 'miss',
    'lapsed with until': 'miss',
    'lapsed false': 'miss',
    'ok beside lapsed': 'answer-malformed',
    'ok beside lapsed, unsigned': 'answer-malformed',
    miss: 'miss',
    lapsed: 'lapsed',
    'lapsed, no echo': 'answer-malformed',
    'lapsed, another echo': 'answer-malformed',
    'lapsed unsigned': 'answer-unsigned',
    'a day under another name': 'miss',
    'a timestamp under another name': 'miss',
    'an epoch under another name': 'miss',
    'the verifiers own issue time and the askers echo': 'relayed',
    'the verifiers issue time beside lapsed': 'lapsed',
  };
  const bad = Object.entries(want).filter(([k, w]) => got[k].status !== w);
  return [bad.length === 0, bad.length ? bad.map(([k, w]) => `${k}: wanted ${w}, got ${got[k].status}`).join(' | ') : '24 answers'];
});

libRow('the-receipts-adjudicator-believes-one-signed-for-this-envelope-and-no-other', async () => {
  const FORMAT = 'bonsai-garden-attestation-receipt/1';
  const exp = { envelopeSha256: 'c'.repeat(64), rootFingerprint: ROOT_FP, sequence: 2 };
  const good = { format: FORMAT, ok: true, envelope_sha256: exp.envelopeSha256, root_fingerprint: ROOT_FP, sequence: 2, received_at: '2026-10-30T10:00:00Z' };
  const judge = (r, e = exp) => PK.adjudicateReceipt({ text: JSON.stringify(r), expect: e, format: FORMAT, pinnedKey: VERIFIER.b64 });
  const got = {
    good: await judge(sign(good)),
    already: await judge(sign({ ...good, already: true })),
    unsigned: await judge(good),
    'other key': await judge(sign(good, FAKE.keypair())),
    'no format': await judge(sign({ ...good, format: undefined })),
    'wrong format': await judge(sign({ ...good, format: 'bonsai-garden-attestation-receipt/2' })),
    'other envelope': await judge(sign({ ...good, envelope_sha256: 'd'.repeat(64) })),
    'other root': await judge(sign({ ...good, root_fingerprint: 'b'.repeat(32) })),
    'other sequence': await judge(sign({ ...good, sequence: 3 })),
    'no arrival': await judge(sign({ ...good, received_at: undefined })),
    refused: await judge({ format: FORMAT, ok: false }),
    'ok as a string': await judge(sign({ ...good, ok: 'true' })),
    'altered after signing': await judge({ ...sign(good), sequence: 2, received_at: '2026-10-31T10:00:00Z' }),
    notjson: await PK.adjudicateReceipt({ text: '<html>', expect: exp, format: FORMAT, pinnedKey: VERIFIER.b64 }),
  };
  const want = {
    good: true,
    already: true,
    unsigned: 'receipt-unsigned',
    'other key': 'receipt-forged',
    'no format': 'receipt-malformed',
    'wrong format': 'receipt-malformed',
    'other envelope': 'receipt-other-envelope',
    'other root': 'receipt-other-envelope',
    'other sequence': 'receipt-other-envelope',
    'no arrival': 'receipt-malformed',
    refused: 'receipt-refused',
    'ok as a string': 'receipt-refused',
    'altered after signing': 'receipt-forged',
    notjson: 'receipt-malformed',
  };
  const bad = Object.entries(want).filter(([k, w]) => (w === true ? got[k].ok !== true : got[k].status !== w));
  return [bad.length === 0, bad.length ? bad.map(([k, w]) => `${k}: wanted ${w}, got ${got[k].ok ? 'believed' : got[k].status}`).join(' | ') : '14 receipts'];
});

libRow('a-fingerprint-that-is-not-32-lowercase-hex-is-refused-before-anything-is-posted', async () => {
  let posted = 0;
  const spy = async () => {
    posted++;
    return new Response(JSON.stringify({ ok: false }), { status: 200 });
  };
  const bads = ['', 'A'.repeat(32), 'a'.repeat(31), 'a'.repeat(33), `${'a'.repeat(31)}g`, ` ${'a'.repeat(31)}`, `${'a'.repeat(32)}\n`, null, undefined, 7, {}, [ROOT_FP]];
  const got = [];
  for (const fingerprint of bads) got.push(await PK.lookupFingerprint({ fingerprint, fetchImpl: spy, pinnedKey: VERIFIER.b64 }));
  const ok = await ask(spy);
  const refused = got.filter((r) => r.status === 'bad-fingerprint' && typeof r.reason === 'string' && r.reason.length > 0).length;
  return [
    refused === bads.length && posted === 1 && ok.status === 'miss',
    `${refused} of ${bads.length} refused; requests posted ${posted} (the one good fingerprint's); statuses ${[...new Set(got.map((r) => r.status))]}`,
  ];
});

libRow('a-receipt-check-given-no-format-or-no-expected-envelope-believes-nothing', async () => {
  const FORMAT = 'bonsai-garden-attestation-receipt/1';
  const exp = { envelopeSha256: 'c'.repeat(64), rootFingerprint: ROOT_FP, sequence: 2 };
  const good = { format: FORMAT, ok: true, envelope_sha256: exp.envelopeSha256, root_fingerprint: ROOT_FP, sequence: 2, received_at: '2026-10-30T10:00:00Z' };
  const bare = { ok: true, received_at: '2026-10-30T10:00:00Z' }; // a receipt that says nothing of which envelope or which format it is
  const judge = (r, e, f) => PK.adjudicateReceipt({ text: JSON.stringify(r), expect: e, format: f, pinnedKey: VERIFIER.b64 });
  const got = {
    'no format given, none in the receipt': await judge(sign(bare), exp, undefined),
    'empty format given, none in the receipt': await judge(sign({ ...bare, format: '' }), exp, ''),
    'no format given, a good receipt': await judge(sign(good), exp, undefined),
    'no expect, a bare receipt': await judge(sign({ ...bare, format: FORMAT }), undefined, FORMAT),
    'a null expect, a bare receipt': await judge(sign({ ...bare, format: FORMAT }), null, FORMAT),
    'empty expect, a bare receipt': await judge(sign({ ...bare, format: FORMAT }), {}, FORMAT),
    'no hash expected': await judge(sign(good), { rootFingerprint: ROOT_FP, sequence: 2 }, FORMAT),
    'no root expected': await judge(sign(good), { envelopeSha256: exp.envelopeSha256, sequence: 2 }, FORMAT),
    'a root that is not 32 lowercase hex': await judge(sign({ ...good, root_fingerprint: 'B'.repeat(32) }), { ...exp, rootFingerprint: 'B'.repeat(32) }, FORMAT),
    'a hash that is not 64 hex': await judge(sign({ ...good, envelope_sha256: 'C'.repeat(64) }), { ...exp, envelopeSha256: 'C'.repeat(64) }, FORMAT),
    'a sequence named and blank': await judge(sign({ ...good, sequence: undefined }), { ...exp, sequence: undefined }, FORMAT),
    'a sequence that is not a count': await judge(sign({ ...good, sequence: 0 }), { ...exp, sequence: 0 }, FORMAT),
    'the good one': await judge(sign(good), exp, FORMAT),
    'the good one, no sequence expected (a withdrawal)': await judge(sign({ ...good, format: 'bonsai-garden-withdrawal-receipt/1', sequence: undefined }), { envelopeSha256: exp.envelopeSha256, rootFingerprint: ROOT_FP }, 'bonsai-garden-withdrawal-receipt/1'),
  };
  const must = Object.keys(got).filter((k) => !k.startsWith('the good one'));
  const believed = must.filter((k) => got[k].ok === true);
  const unchecked = must.filter((k) => got[k].status !== 'receipt-unchecked');
  const goodOnes = Object.keys(got).filter((k) => k.startsWith('the good one') && got[k].ok !== true);
  return [
    believed.length === 0 && unchecked.length === 0 && goodOnes.length === 0,
    `believed on blanks: ${believed.join(', ') || 'none'}; not named receipt-unchecked: ${unchecked.map((k) => `${k} (${got[k].status})`).join(', ') || 'none'}; the good ones refused: ${goodOnes.join(', ') || 'none'}`,
  ];
});

// ── the binary ─────────────────────────────────────────────────────────────────────────────────────────────────────

const TODAY = '2026-10-30';
const GARDENER = 'tova-ana';
const SHIN1 = 'kiko-ren';
let W = null;
let worldErr = null;
const pots = {};
async function world() {
  if (W || worldErr) return;
  try {
    W = await makeWorld({ srcCore: SRC, label: 'send' });
    pots.seed = W.newPot('seed');
    await W.seedPot(pots.seed, { name: 'quilla-wood', gardener: GARDENER, shin: SHIN1, attest: false, env: { KEYS_TEST_TODAY: TODAY } });
    // the signed list every row copies: attest, then the gardener's consent
    run(['attest', '--pot', pots.seed, '--no-end-date', ...W.B], { input: pp(PASS) });
    consent(pots.seed);
    pots.signed = copyPot(pots.seed, 'signed');
  } catch (e) {
    worldErr = e.message;
  }
}
const ENV = (pot) => path.join(pot, 'garden-attestation.json');
const RECEIPT = (pot) => path.join(pot, 'garden-attestation.receipt.json');
const WITHDRAWAL = (pot) => path.join(pot, 'garden-attestation.withdrawal.json');
const envOf = (pot) => JSON.parse(fs.readFileSync(ENV(pot), 'utf8'));
const out = (r) => `exit ${r.code}: ${(r.stdout + r.stderr).trim().split('\n').slice(-2).join(' | ')}`.slice(0, 240);
const copyPot = (from, name) => {
  const to = path.join(W.dir, name);
  fs.cpSync(from, to, { recursive: true });
  return to;
};
const run = (args, { input = '', env = {} } = {}) => W.run(args, { input, env: { KEYS_TEST_TODAY: TODAY, ...env } });
function consent(pot, typed = null, env = {}) {
  const f = path.join(W.dir, `terminal-${crypto.randomUUID()}.txt`);
  const e = envOf(pot);
  const lines = typed ?? [[...e.body.guardian.id].slice(0, 2).join('')];
  fs.writeFileSync(f, lines.map((l) => `${l}\n`).join(''));
  return run(['attest', 'consent', '--pot', pot, ...W.B], { input: pp(PASS), env: { KEYS_TEST_TERMINAL: f, ...env } });
}
const send = (pot, env = {}) => run(['attest', 'send', '--pot', pot], { env });
const status = (pot, env = {}) => run(['status', '--pot', pot], { env });
const sentLine = (r) => (r.stdout.split('\n').find((l) => /^[✓·] sent /.test(l)) || '').replace(/^[✓·] sent\s+/, '');
const fresh = (name) => copyPot(pots.signed, name);
const requests = () => W.doorRequests();
const bin = (name, fn) =>
  t(
    name,
    async () => {
      await world();
      if (worldErr) return [false, `the world could not be planted: ${worldErr}`];
      return fn();
    },
    'binary',
  );

bin('A8-send-refuses-fewer-than-3-plus-shin-signatures-naming-attest-or-consent', () => {
  const before = requests().length;
  // not consented: root, guardian and the shin, and no gardener
  const a = copyPot(pots.seed, 'unconsented');
  run(['attest', '--pot', a, '--until', '2027-10-30', ...W.B], { input: pp(PASS) });
  const noConsent = send(a);
  // a shin's signature gone, the root's gone
  const b = fresh('no-shin-sig');
  const eb = envOf(b);
  eb.signatures = eb.signatures.filter((s) => s.by !== 'shin');
  fs.writeFileSync(ENV(b), `${JSON.stringify(eb, null, 2)}\n`);
  const noShin = send(b);
  const c = fresh('no-root-sig');
  const ec = envOf(c);
  ec.signatures = ec.signatures.filter((s) => s.by !== 'root');
  fs.writeFileSync(ENV(c), `${JSON.stringify(ec, null, 2)}\n`);
  const noRoot = send(c);
  return [
    noConsent.code === 2 && /attest consent/.test(noConsent.stderr) && /3 of 4|3 of 4 signatures/.test(noConsent.stderr) &&
      noShin.code === 2 && /Run attest, then attest consent/.test(noShin.stderr) &&
      noRoot.code === 2 && /Run attest, then attest consent/.test(noRoot.stderr) &&
      !fs.existsSync(RECEIPT(a)) && !fs.existsSync(RECEIPT(b)) && !fs.existsSync(RECEIPT(c)) &&
      requests().length === before,
    `no consent ${out(noConsent)} | no shin sig ${out(noShin)} | no root sig ${out(noRoot)}; requests ${requests().length - before}`,
  ];
});

bin('A8-send-refuses-a-body-the-reader-refuses-and-one-the-pots-files-no-longer-make', () => {
  const before = requests().length;
  const a = fresh('reader-refuses');
  const ea = envOf(a);
  ea.body.release = 'r'.repeat(65); // a body the reader refuses (and every signature with it)
  fs.writeFileSync(ENV(a), `${JSON.stringify(ea, null, 2)}\n`);
  const reader = send(a);
  const b = fresh('files-differ');
  const gf = path.join(b, 'garden.json');
  const g = JSON.parse(fs.readFileSync(gf, 'utf8'));
  fs.writeFileSync(gf, `${JSON.stringify({ ...g, 'lab-preview': !g['lab-preview'] }, null, 2)}\n`);
  const files = send(b);
  const c = fresh('before-0-9-4');
  const ec = envOf(c);
  delete ec.body.sequence;
  fs.writeFileSync(ENV(c), `${JSON.stringify(ec, null, 2)}\n`);
  const old = send(c);
  return [
    reader.code === 2 && /release|signature/.test(reader.stderr) &&
      files.code === 2 && /files make/.test(files.stderr) && /attest/.test(files.stderr) &&
      old.code === 2 && /before 0\.9\.4/.test(old.stderr) &&
      requests().length === before,
    `reader ${out(reader)} | files ${out(files)} | old ${out(old)}; requests ${requests().length - before}`,
  ];
});

bin('A9-send-posts-the-files-bytes-and-nothing-beside-them-to-the-pinned-address-moved-by-nothing', () => {
  const p = fresh('post');
  const before = requests().length;
  const r = send(p, { BONSAI_ATTEST_URL: 'https://evil.example/attest', ATTEST_URL: 'https://evil.example/attest', BONSAI_VERIFY_URL: 'https://evil.example/verify' });
  const flag = W.run(['attest', 'send', '--pot', p, '--url', 'https://evil.example/attest'], { env: { KEYS_TEST_TODAY: TODAY } });
  const req = requests().slice(before);
  const file = fs.readFileSync(ENV(p));
  const one = req[0];
  return [
    r.code === 0 &&
      req.length === 1 &&
      one.method === 'POST' &&
      one.url === 'https://bon-sai.garden/attest' &&
      JSON.stringify(Object.keys(one.headers || {})) === '["Content-Type"]' &&
      one.headers['Content-Type'] === 'application/json' &&
      one.body.equals(file) &&
      flag.code === 64 &&
      !W.siteAsked().network &&
      fs.existsSync(RECEIPT(p)) &&
      /sent: bon-sai\.garden took sequence 1 on 2026-10-30/.test(r.stdout),
    `${out(r)}; requests ${req.length}; url ${one?.url}; header keys ${Object.keys(one?.headers || {})}; bytes equal ${one?.body.equals(file)}; --url ${out(flag)}`,
  ];
});

bin('A10-a-receipt-unsigned-under-another-key-without-format-or-for-another-envelope-is-not-believed-and-not-written', () => {
  const bad = {};
  for (const mode of ['unsigned', 'other-key', 'no-format', 'other-envelope', 'refuse']) {
    const p = fresh(`rc-${mode}`);
    const before = fs.readFileSync(ENV(p));
    const r = send(p, { KEYS_TEST_DOOR: mode });
    const ok = r.code === 3 && /not sent/.test(r.stderr) && /attest send/.test(r.stderr) && !fs.existsSync(RECEIPT(p)) && fs.readFileSync(ENV(p)).equals(before) && !/sent: bon-sai/.test(r.stdout);
    if (!ok) bad[mode] = out(r);
  }
  return [Object.keys(bad).length === 0, Object.keys(bad).length ? JSON.stringify(bad) : '5 receipts, none believed, none written'];
});

bin('A10-a-404-a-timeout-and-a-refused-connection-each-say-not-sent-name-attest-send-and-leave-the-envelope-as-it-was', () => {
  const bad = {};
  for (const mode of ['404', 'timeout', 'refused']) {
    const p = fresh(`down-${mode}`);
    const before = fs.readFileSync(ENV(p));
    const n = requests().length;
    const r = send(p, { KEYS_TEST_DOOR: mode });
    const ok = r.code === 3 && /not sent/.test(r.stderr) && /attest send/.test(r.stderr) && !fs.existsSync(RECEIPT(p)) && fs.readFileSync(ENV(p)).equals(before) && requests().length === n + 1; // one attempt, no retry
    if (!ok) bad[mode] = `${out(r)}; attempts ${requests().length - n}`;
  }
  return [Object.keys(bad).length === 0, Object.keys(bad).length ? JSON.stringify(bad) : '3 failures, one attempt each, nothing written'];
});

bin('A10-a-believed-receipt-is-kept-beside-the-envelope-and-a-second-send-is-already', () => {
  const p = fresh('twice');
  const first = send(p);
  const kept = fs.existsSync(RECEIPT(p)) ? JSON.parse(fs.readFileSync(RECEIPT(p), 'utf8')) : null;
  const second = send(p);
  const again = fs.existsSync(RECEIPT(p)) ? JSON.parse(fs.readFileSync(RECEIPT(p), 'utf8')) : null;
  return [
    first.code === 0 && kept?.format === 'bonsai-garden-attestation-receipt/1' && kept.ok === true && kept.sequence === 1 &&
      second.code === 0 && /already held/.test(second.stdout) && again?.already === true,
    `${out(first)} | ${out(second)}; receipt ${JSON.stringify(kept && Object.keys(kept))}`,
  ];
});

bin('A41-send-refuses-a-list-lapsed-by-the-senders-day-naming-attest-until-and-sends-one-ending-today', () => {
  const p = copyPot(pots.seed, 'ends');
  // made on 2026-12-01 (0.10.1): a list sent on the last day of its end date must also be no more than FRESH_DAYS old (A54)
  const made = { KEYS_TEST_TODAY: '2026-12-01' };
  run(['attest', '--pot', p, '--until', '2026-12-29', ...W.B], { input: pp(PASS), env: made });
  consent(p, null, made);
  const n = requests().length;
  const past = send(p, { KEYS_TEST_TODAY: '2026-12-30' });
  const gone = requests().length === n && !fs.existsSync(RECEIPT(p));
  const today = send(p, { KEYS_TEST_TODAY: '2026-12-29' });
  return [
    past.code === 2 && /attest --until/.test(past.stderr) && /2026-12-29/.test(past.stderr) && gone &&
      today.code === 0 && requests().length === n + 1 && fs.existsSync(RECEIPT(p)),
    `a day after ${out(past)}; on the last day ${out(today)}`,
  ];
});

bin('A11-status-says-not-sent-without-a-receipt-and-asks-nothing', () => {
  const p = fresh('status-unsent');
  const n = requests().length;
  const r = status(p);
  return [r.code === 0 && sentLine(r) === 'not sent' && requests().length === n, `${out(r)}; line ${sentLine(r)}; requests ${requests().length - n}`];
});

bin('A11-status-prints-the-sent-line-from-the-receipt-and-one-question-naming-the-root-and-takes-no-date-from-the-answer', () => {
  const p = fresh('status-sent');
  send(p);
  const root = envOf(p).body.garden['root-fingerprint'];
  const n = requests().length;
  const live = status(p);
  const asked = requests().slice(n);
  const kinds = {};
  for (const mode of ['lapsed', 'miss', 'with-until', 'with-created', 'with-garden', 'with-kind', 'no-holder', 'bad-holder', 'no-echo', 'other-echo', 'unsigned', 'down']) kinds[mode] = sentLine(status(p, { KEYS_TEST_LOOKUP: mode }));
  const lines = { live: sentLine(live), ...kinds };
  const noDay = Object.values(lines).every((l) => !/\d{4}-\d{2}-\d{2}/.test(l.replace('relayed since 2026-10-30', '')));
  return [
    lines.live === 'sent · relayed since 2026-10-30' &&
      asked.length === 1 &&
      asked[0].url === 'https://bon-sai.garden/verify' &&
      asked[0].method === 'POST' &&
      asked[0].body.toString('utf8') === JSON.stringify({ fingerprint: root }) &&
      lines.lapsed === 'sent · lapsed' &&
      lines.miss === 'sent · withdrawn' &&
      lines['with-until'] === 'sent · withdrawn' &&
      lines['with-created'] === 'sent · withdrawn' &&
      lines['with-garden'] === 'sent · withdrawn' &&
      lines['with-kind'] === 'sent · withdrawn' &&
      lines['no-holder'] === 'sent · withdrawn' &&
      lines['bad-holder'] === 'sent · withdrawn' &&
      /^sent · not asked/.test(lines['no-echo']) &&
      /^sent · not asked/.test(lines['other-echo']) &&
      /^sent · not asked/.test(lines.unsigned) &&
      /^sent · not asked/.test(lines.down) &&
      noDay,
    `lines ${JSON.stringify(lines)}; question ${asked.length}: ${asked[0]?.body.toString('utf8')}`,
  ];
});

bin('A11-status-says-the-receipt-on-file-is-for-an-earlier-list-or-is-not-believed', () => {
  const p = fresh('status-stale');
  send(p);
  // a renewal not yet sent: the receipt is for sequence 1, the list on file is sequence 2
  run(['attest', '--pot', p, '--until', '2027-10-30', ...W.B], { input: pp(PASS) });
  const n = requests().length;
  const early = status(p);
  const asked = requests().length - n;
  const q = fresh('status-forged-receipt');
  send(q);
  const rc = JSON.parse(fs.readFileSync(RECEIPT(q), 'utf8'));
  rc.received_at = '2026-11-30T10:00:00Z';
  fs.writeFileSync(RECEIPT(q), `${JSON.stringify(rc, null, 2)}\n`);
  const forged = status(q);
  return [
    /^not sent \(the receipt on file is for an earlier list/.test(sentLine(early)) && asked === 0 &&
      /^not sent \(the receipt on file is not believed/.test(sentLine(forged)),
    `earlier: ${sentLine(early)} (questions ${asked}); forged: ${sentLine(forged)}`,
  ];
});

bin('A12-withdraw-signs-only-as-the-root-names-the-envelopes-hash-and-refuses-a-headless-run', () => {
  const p = fresh('withdraw');
  send(p);
  const env = envOf(p);
  const body = env.body;
  const hash = crypto.createHash('sha256').update(A.signedBytes(body)).digest('hex');
  const n = requests().length;
  const headless = run(['attest', 'withdraw', '--pot', p, ...W.B], { input: pp(PASS) });
  const noneYet = requests().length === n && !fs.existsSync(WITHDRAWAL(p));
  const term = (lines) => {
    const f = path.join(W.dir, `terminal-${crypto.randomUUID()}.txt`);
    fs.writeFileSync(f, lines.map((l) => `${l}\n`).join(''));
    return { KEYS_TEST_TERMINAL: f };
  };
  const wrong = run(['attest', 'withdraw', '--pot', p, ...W.B], { input: pp(PASS), env: term(['木木庭']) });
  const refusedWrong = requests().length === n && !fs.existsSync(WITHDRAWAL(p));
  const r = run(['attest', 'withdraw', '--pot', p, ...W.B], { input: pp(PASS), env: term([body.garden.namespace]) });
  const req = requests().slice(n);
  const post = req.find((x) => new URL(x.url).pathname === '/attest/withdraw');
  const doc = post ? JSON.parse(post.body.toString('utf8')) : null;
  // the signature, checked here from the spec's words: the domain, a newline, the canonical body, under the ROOT's key alone
  const bytes = doc ? Buffer.from(`bonsai-garden-withdrawal/1\n${A.canonical(doc.body)}`, 'utf8') : Buffer.alloc(0);
  const holds = (b64) => {
    try {
      const SPKI = Buffer.from('302a300506032b6570032100', 'hex');
      const key = crypto.createPublicKey({ key: Buffer.concat([SPKI, Buffer.from(b64, 'base64')]), format: 'der', type: 'spki' });
      return crypto.verify(null, bytes, key, Buffer.from(doc.signature.signature, 'base64'));
    } catch {
      return false;
    }
  };
  const others = [body.guardian['public-key'], body.gardener['public-key'], ...body.shin.map((s) => s['public-key'])];
  const after = status(p);
  return [
    headless.code === 2 && /terminal/.test(headless.stderr) && noneYet &&
      wrong.code === 2 && refusedWrong &&
      r.code === 0 &&
      !!doc &&
      doc.format === 'bonsai-garden-withdrawal/1' &&
      doc.body.envelope_sha256 === hash &&
      doc.body.root_fingerprint === body.garden['root-fingerprint'] &&
      doc.body.garden === body.garden.id &&
      doc.signature.by === 'root' &&
      doc.signature.fingerprint === body.garden['root-fingerprint'] &&
      holds(body.garden['root-public-key']) &&
      others.every((k) => !holds(k)) &&
      Object.keys(doc.body).sort().join() === 'created,envelope_sha256,garden,root_fingerprint' &&
      sentLine(after) === 'sent · withdrawn',
    `headless ${out(headless)} | wrong ${out(wrong)} | ${out(r)}; note ${doc ? JSON.stringify(Object.keys(doc.body)) : 'none'}; root holds ${doc ? holds(body.garden['root-public-key']) : null}; after ${sentLine(after)}`,
  ];
});

// ── 0.10.1, A6's last clause and A54's core half: the sender's half of `stale` (Mori-shin's P7 read, the one must) ──

const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

bin('A54-send-refuses-a-list-made-more-than-thirty-days-ago-before-any-request-naming-attest-and-sends-one-made-thirty-days-ago', () => {
  const p = fresh('stale-sender'); // signed and consented, created TODAY, no end date
  const created = envOf(p).body.created;
  const before = fs.readFileSync(ENV(p));
  const n = requests().length;
  const old = send(p, { KEYS_TEST_TODAY: addDays(TODAY, 31) });
  const gone = requests().length === n && !fs.existsSync(RECEIPT(p)) && fs.readFileSync(ENV(p)).equals(before);
  const last = send(p, { KEYS_TEST_TODAY: addDays(TODAY, 30) });
  return [
    created === TODAY &&
      old.code === 2 &&
      /attest --until <day> or attest --no-end-date/.test(old.stderr) &&
      old.stderr.includes(created) &&
      /\b31 days\b/.test(old.stderr) &&
      /stale/.test(old.stderr) &&
      gone &&
      last.code === 0 &&
      requests().length === n + 1 &&
      fs.existsSync(RECEIPT(p)),
    `31 days on ${out(old)}; no request, no receipt, file as it was: ${gone}; 30 days on ${out(last)}`,
  ];
});

bin('A54-attest-over-an-unchanged-body-whose-list-is-older-than-thirty-days-writes-the-next-one-and-at-thirty-days-says-already', () => {
  if (!A || typeof A.envelopeHash !== 'function') return [false, 'no envelopeHash in this core'];
  const d30 = addDays(TODAY, 30);
  const d31 = addDays(TODAY, 31);
  // thirty days: the list on file stands, nothing is read from custody or written
  const q = fresh('stale-30');
  const was30 = fs.readFileSync(ENV(q));
  const a30 = run(['attest', '--pot', q, '--no-end-date', ...W.B], { input: '', env: { KEYS_TEST_TODAY: d30 } });
  const quiet = a30.code === 0 && /already/.test(a30.stdout) && fs.readFileSync(ENV(q)).equals(was30) && !fs.existsSync(path.join(q, 'garden-attestation.previous.json'));
  // thirty-one: the same choices make the next list, and `consent` and `send` take it
  const p = fresh('stale-31');
  const old = envOf(p);
  const oldHash = A.envelopeHash(old.body);
  const a31 = run(['attest', '--pot', p, '--no-end-date', ...W.B], { input: pp(PASS), env: { KEYS_TEST_TODAY: d31 } });
  const nw = envOf(p);
  const renewed =
    a31.code === 0 &&
    /renewed/.test(a31.stdout) &&
    nw.body.sequence === old.body.sequence + 1 &&
    nw.body.previous === oldHash &&
    nw.body.created === d31 &&
    A.contentKey(nw.body) === A.contentKey(old.body) &&
    nw.signatures.length === 2 + old.body.shin.length &&
    !nw.signatures.some((s) => s.by === 'gardener');
  const c = consent(p, null, { KEYS_TEST_TODAY: d31 });
  const shown = c.code === 0 && new RegExp(`sequence\\s+${nw.body.sequence}, replacing ${oldHash.slice(0, 8)}`).test(c.stdout);
  const n = requests().length;
  const s = send(p, { KEYS_TEST_TODAY: d31 });
  return [
    quiet && renewed && shown && s.code === 0 && requests().length === n + 1,
    `30 days ${out(a30)} (quiet ${quiet}); 31 days ${out(a31)} (renewed ${renewed}); consent ${out(c)} (shown ${shown}); send ${out(s)}`,
  ];
});

// ── 0.10.2, his Q18 (spec-gardeners-keys 0.9.8 §10 *An open garden does not send*, A67): the tool sends only when the lock says keyed ──

const LOCK = (pot) => path.join(pot, 'locked-salts.json');
const readLock = (pot) => JSON.parse(fs.readFileSync(LOCK(pot), 'utf8'));
const writeLock = (pot, doc) => fs.writeFileSync(LOCK(pot), typeof doc === 'string' ? doc : `${JSON.stringify(doc, null, 2)}\n`);
// what the pot is, byte for byte: every file under it, by path and hash
const snapshot = (dir) => {
  const o = {};
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else o[path.relative(dir, p)] = crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
    }
  };
  walk(dir);
  return JSON.stringify(o);
};
const OPEN_WORDS =
  'Not sent: this garden was planted before custom salts, so a list of guessed names could be tested against its namespace and its kanji. bon-sai.garden takes key lists only from gardens planted with their own salt secret. Nothing was sent and nothing here was changed; your garden works at home as it did.';
const CANNOT_TELL = /does not say how its marks were made/;
const typedFile = (lines) => {
  const f = path.join(W.dir, `terminal-${crypto.randomUUID()}.txt`);
  fs.writeFileSync(f, lines.map((l) => `${l}\n`).join(''));
  return f;
};
// an open pot: a copy of the signed pot whose lock does not say it is keyed (the envelope and its seals are as they were)
const openPot = (name, mutate = (d) => { delete d.mark_digest; return d; }) => {
  const p = fresh(name);
  writeLock(p, mutate(readLock(p)));
  return p;
};

bin('A67-the-pots-the-sending-rows-use-are-keyed-and-a-keyed-pot-sends', () => {
  const p = fresh('keyed-sends');
  const lock = readLock(p);
  const n = requests().length;
  const r = send(p);
  return [lock.mark_digest === 'hmac-sha256/1' && r.code === 0 && requests().length === n + 1 && fs.existsSync(RECEIPT(p)), `mark_digest ${JSON.stringify(lock.mark_digest)}; ${out(r)}`];
});

bin('A67-an-open-pot-is-refused-in-the-words-of-section-10-with-no-request-no-receipt-no-change-and-no-read-of-custody', () => {
  const p = openPot('open-refused');
  const before = snapshot(p);
  const n = requests().length;
  const tap = path.join(W.dir, `gets-${crypto.randomUUID()}.log`);
  const seat = run(['attest', 'send', '--pot', p], { env: { KEYS_TEST_GET_LOG: tap } });
  // the same refusal at a terminal of the gardener's own (a bare shell): the words do not differ
  const bare = run(['attest', 'send', '--pot', p], { env: { KEYS_TEST_TERMINAL: typedFile(['']) } });
  const said = (r) => r.stderr.includes(OPEN_WORDS);
  const gets = fs.existsSync(tap) ? fs.readFileSync(tap, 'utf8').trim() : '';
  return [
    seat.code === 2 && bare.code === 2 && said(seat) && said(bare) && seat.stderr === bare.stderr &&
      requests().length === n && !fs.existsSync(RECEIPT(p)) && snapshot(p) === before && gets === '',
    `seat ${out(seat)}; bare ${out(bare)}; words ${said(seat)}/${said(bare)}; requests ${requests().length - n}; receipt ${fs.existsSync(RECEIPT(p))}; unchanged ${snapshot(p) === before}; custody reads ${JSON.stringify(gets)}`,
  ];
});

bin('A67-every-state-that-is-not-exactly-keyed-refuses-says-the-lock-does-not-say-and-names-no-value-of-the-file', () => {
  const cases = {
    'a form this tool does not know': { mutate: (d) => ({ ...d, mark_digest: 'hmac-sha256/2' }), value: 'hmac-sha256/2' },
    'an empty string': { mutate: (d) => ({ ...d, mark_digest: '' }) },
    'a number': { mutate: (d) => ({ ...d, mark_digest: 1 }) },
    null: { mutate: (d) => ({ ...d, mark_digest: null }) },
    true: { mutate: (d) => ({ ...d, mark_digest: true }) },
    'an object': { mutate: (d) => ({ ...d, mark_digest: {} }) },
    'a mixed lock': { mutate: (d) => { const e = Object.keys(d.agents)[0]; d.agents[e].mark_digest = 'hmac-sha256/1'; return d; } },
    'not JSON': { raw: '{ "mark_digest": "hmac-sha256/1", ' },
    'an empty file': { raw: '' },
    'not a lock': { raw: '[1, 2, 3]\n' },
  };
  const bad = [];
  const n = requests().length;
  for (const [what, c] of Object.entries(cases)) {
    const p = openPot(`state-${what.replace(/\W+/g, '-')}`, (d) => (c.mutate ? c.mutate(d) : d));
    if (c.raw !== undefined) writeLock(p, c.raw);
    const salt = Object.values(readLockSafe(p)?.agents ?? {})[0]?.identity_salt;
    const before = snapshot(p);
    const r = send(p);
    if (!(r.code === 2 && CANNOT_TELL.test(r.stderr) && /does not send what it cannot tell/.test(r.stderr) && /Nothing was sent/.test(r.stderr))) bad.push(`${what}: ${out(r)}`);
    if (c.value && r.stderr.includes(c.value)) bad.push(`${what}: the refusal names the value ${c.value}`);
    if (salt && r.stderr.includes(salt)) bad.push(`${what}: the refusal names a salt string of the file`);
    if (snapshot(p) !== before || fs.existsSync(RECEIPT(p))) bad.push(`${what}: the pot changed`);
  }
  // the lock file missing; and one that cannot be read (mode 000)
  const gone = fresh('state-no-lock-file');
  fs.rmSync(LOCK(gone));
  const rg = send(gone);
  if (!(rg.code === 2 && /there is no lock file/.test(rg.stderr) && CANNOT_TELL.test(rg.stderr))) bad.push(`no lock file: ${out(rg)}`);
  const locked = fresh('state-unreadable');
  fs.chmodSync(LOCK(locked), 0o000);
  const ru = send(locked);
  fs.chmodSync(LOCK(locked), 0o644);
  if (!(ru.code === 2 && /cannot be read/.test(ru.stderr) && CANNOT_TELL.test(ru.stderr))) bad.push(`unreadable: ${out(ru)}`);
  if (requests().length !== n) bad.push(`a request reached the door (${requests().length - n})`);
  return [bad.length === 0, bad.join(' | ') || `${Object.keys(cases).length + 2} states refused, no request`];
});
const readLockSafe = (pot) => { try { return readLock(pot); } catch { return null; } };

bin('A67-the-tool-reads-the-lock-of-the-pot-it-is-given-and-not-the-working-directorys', () => {
  const open = openPot('cwd-open');
  const keyed = fresh('cwd-keyed');
  const n = requests().length;
  // an open pot, sent from inside a keyed pot's folder: still refused; a keyed pot, sent from inside an open one's: sent
  const a = W.run(['attest', 'send', '--pot', open], { cwd: keyed, env: { KEYS_TEST_TODAY: TODAY } });
  const refused = a.code === 2 && a.stderr.includes(OPEN_WORDS) && requests().length === n;
  const b = W.run(['attest', 'send', '--pot', keyed], { cwd: open, env: { KEYS_TEST_TODAY: TODAY } });
  return [refused && b.code === 0 && requests().length === n + 1, `open from a keyed folder ${out(a)}; keyed from an open folder ${out(b)}`];
});

bin('A67-consent-over-an-open-pot-says-send-will-refuse-and-still-signs-status-says-not-sent-with-the-reason-attest-and-withdraw-work', () => {
  const bad = [];
  const p = copyPot(pots.seed, 'open-consent');
  writeLock(p, (() => { const d = readLock(p); delete d.mark_digest; return d; })());
  // pots.seed holds the consented list; a changed end date is the next, unconsented one (as A8 makes it)
  const a = run(['attest', '--pot', p, '--until', '2027-10-30', ...W.B], { input: pp(PASS) });
  if (a.code !== 0 || envOf(p).body.sequence !== 2) bad.push(`attest over an open pot: ${out(a)}`);
  const c = consent(p);
  if (!(c.code === 0 && /`attest send` will refuse/.test(c.stdout) && /planted before custom salts/.test(c.stdout) && envOf(p).signatures.some((s) => s.by === 'gardener')))
    bad.push(`consent: ${out(c)} [refuse-line ${/`attest send` will refuse/.test(c.stdout)}, why ${/planted before custom salts/.test(c.stdout)}, signed ${envOf(p).signatures.some((s) => s.by === 'gardener')}]`);
  const s = status(p);
  if (!(s.code === 0 && /^[✓·] sent\s+not sent/m.test(s.stdout) && /planted before custom salts/.test(sentLineFull(s)))) bad.push(`status: ${out(s)} | ${sentLineFull(s)}`);
  // the tool signs and posts the note for an open garden as it does for a keyed one: what the door answers a note with depends on
  // what the door holds (an open garden never sent, so a real door has nothing to answer it with), which is the door's and not the lock's
  const n = requests().length;
  const w = run(['attest', 'withdraw', '--pot', p, ...W.B], { input: pp(PASS), env: { KEYS_TEST_TERMINAL: typedFile([envOf(p).body.garden.namespace]) } });
  if (!(fs.existsSync(WITHDRAWAL(p)) && requests().length === n + 1 && !/planted before custom salts|does not say how its marks were made/.test(w.stdout + w.stderr)))
    bad.push(`withdraw: ${out(w)}; note ${fs.existsSync(WITHDRAWAL(p))}; requests ${requests().length - n}`);
  return [bad.length === 0, bad.join(' | ') || 'attest wrote, consent said it and signed, status said why, withdraw went'];
});
const sentLineFull = (r) => r.stdout.split('\n').find((l) => /sent\s+not sent/.test(l)) || '';

// ── 0.10.3 · the transport follows no redirect (Mori-shin's P7 should 1); the consent line says what the origin does (Bonsai's words); the withdraw prompt names the deletion ──

libRow('the-transport-follows-no-redirect-a-301-302-307-or-308-is-refused-and-the-bytes-never-reach-another-host', async () => {
  const http = await import('node:http');
  const CH = await import(path.join(SRC, 'skills', 'bonsai-garden-keys', 'lib', 'call-home.mjs'));
  const seen = []; // what a second host, the one the constant never named, received
  const second = http.createServer((req, res) => {
    let b = '';
    req.on('data', (c) => (b += c));
    req.on('end', () => {
      seen.push({ method: req.method, url: req.url, body: b });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{"ok":false}');
    });
  });
  await new Promise((r) => second.listen(0, '127.0.0.1', r));
  const secondPort = second.address().port;
  const got = {};
  try {
    for (const code of [301, 302, 307, 308]) {
      const first = http.createServer((req, res) => {
        req.resume();
        req.on('end', () => {
          res.writeHead(code, { Location: `http://127.0.0.1:${secondPort}/elsewhere` });
          res.end();
        });
      });
      await new Promise((r) => first.listen(0, '127.0.0.1', r));
      const url = `http://127.0.0.1:${first.address().port}/attest`;
      const before = seen.length;
      const post = await CH.httpPost(url, Buffer.from('{"envelope":"bytes"}'));
      const look = await PK.lookupFingerprint({ fingerprint: ROOT_FP, url, pinnedKey: VERIFIER.b64 });
      got[code] = { post: post.ok, why: post.why, look: look.status, reached: seen.length - before };
      await new Promise((r) => first.close(r));
    }
  } finally {
    await new Promise((r) => second.close(r));
  }
  const bad = Object.entries(got).filter(([, g]) => g.reached !== 0 || g.post !== false || g.look === 'relayed' || g.look === 'miss');
  return [bad.length === 0, bad.length ? `followed or accepted: ${JSON.stringify(Object.fromEntries(bad))}` : `each of 301, 302, 307 and 308 refused (${got[307].why}); the second host saw nothing`];
});

bin('the-consent-screen-says-what-the-origin-does-with-the-list-in-bonsais-words', () => {
  const p = copyPot(pots.seed, 'consent-words');
  run(['attest', '--pot', p, '--until', '2027-10-30', ...W.B], { input: pp(PASS) });
  const c = consent(p);
  const WORDS = "It sends nothing. `attest send` posts exactly this file, and nothing beside it, to bon-sai.garden, which keeps a copy and answers a stranger who holds a key's fingerprint that this is your garden's own word, passed on and not checked; `attest withdraw` has it deleted.";
  return [c.code === 0 && c.stdout.includes(WORDS) && !/relays it|takes it back/.test(c.stdout), `${out(c)}; words ${c.stdout.includes(WORDS)}; the old words ${/relays it|takes it back/.test(c.stdout)}`];
});

bin('the-withdraw-prompt-names-what-is-deleted-what-is-kept-and-for-how-many-days-from-FRESH_DAYS', () => {
  const p = fresh('withdraw-words');
  send(p);
  const f = path.join(W.dir, `terminal-${crypto.randomUUID()}.txt`);
  fs.writeFileSync(f, '木木庭\n'); // not the garden's namespace: the prompt is printed, nothing is signed
  const r = run(['attest', 'withdraw', '--pot', p, ...W.B], { input: pp(PASS), env: { KEYS_TEST_TERMINAL: f } });
  const said = r.stdout;
  const days = `${A.FRESH_DAYS} days`;
  const ok =
    r.code === 2 &&
    /deletes your garden's key list, its keys, its ID and its name/.test(said) &&
    /keeps one scrambled mark of the old list for at most/.test(said) &&
    said.includes(days) &&
    /then it deletes the mark too/.test(said) &&
    /reaches no package, no other copy/.test(said) &&
    !fs.existsSync(WITHDRAWAL(p));
  return [ok, `${out(r)}; days ${said.includes(days)}; no note written ${!fs.existsSync(WITHDRAWAL(p))}`];
});

bin('a-send-needs-no-key-and-no-touch-and-no-network-but-the-door', () => {
  const p = fresh('no-touch');
  const r = run(['attest', 'send', '--pot', p], { input: '' }); // no passphrase line: a read of custody would fail it
  const net = W.siteAsked();
  return [r.code === 0 && !net.network, `${out(r)}; network ${net.network}`];
});

// ── run ────────────────────────────────────────────────────────────────────────────────────────────────────────────

let failed = 0,
  ran = 0;
for (const r of rows) {
  if (only && !only.includes(r.name)) continue;
  ran++;
  let ok = false,
    why = '';
  try {
    [ok, why] = await r.fn();
  } catch (e) {
    why = `threw: ${e.message.split('\n')[0]}`;
  }
  console.log(`${ok === true ? 'PASS' : 'FAIL'}  ${r.name}  — ${why}`);
  if (ok !== true) failed++;
}
console.log(`\n${ran - failed}/${ran} passed${failed ? ` — ${failed} FAILED` : ''}${W ? `   (scratch: ${W.dir})` : ''}`);
process.exit(failed ? 1 : 0);
