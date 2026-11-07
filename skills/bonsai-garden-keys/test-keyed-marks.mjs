// ---
// id: 01M698V9NNK8F3Y9W5GJ33X0QQ
// title: A garden's own secret in its marks, tested: K1 to K14 of spec-gardeners-keys section 13, red first
// type: script
// tended-by: baisai
// created: 2026-10-31
// updated: 2026-10-31
// ---
//
// test-keyed-marks.mjs — spec-gardeners-keys.md §6.7 (a garden's own secret in its marks, new gardens only) and the rows
// K1 to K14 of §13, each planted alone and watched to fail before it was trusted.
//
//   node skills/bonsai-garden-keys/test-keyed-marks.mjs               every row
//   node skills/bonsai-garden-keys/test-keyed-marks.mjs --only K2,K5  the named rows
//   node skills/bonsai-garden-keys/test-keyed-marks.mjs --list        the row names
//   KEYED_TEST_REAL=1 node ... test-keyed-marks.mjs                    the verbs with NO stand-in: the real derivation or nothing
//   KEYED_TEST_SRC_CORE=<a core> node ...                              the rows against another core (a core before the change reads red)
//
// WHERE THE DERIVATION IS. `deriveSaltSecret` is Mori-shin's, in her sealed derive-key.mjs (spec §6.7: "Send K1 red and I
// write it"). Until it is there the keys binary REFUSES to derive Σ (lib/salt-secret.mjs, a stub that refuses, naming
// why), so a keyed garden cannot be planted or read. Two modes, said at the top of every run:
//   · default, "stand-in": the scratch worlds hand the binary a stand-in through cli()'s deps (test-support.mjs, in process
//     only, never a flag, a file or the environment, like the fake origin). It is NOT the derivation: it differs per master
//     salt and per garden, that is all, so the plumbing around the derivation (custody before the search, the locks, the five,
//     the restore, the check-locks verb, the hygiene) can be watched. K1, which is the derivation itself, is red here, and
//     says so.
//   · KEYED_TEST_REAL=1: no stand-in. Every row that plants or reads a keyed garden (K4, K6 to K11, K14's estimate) is red
//     for the same one reason, until her function is in derive-key.mjs; none of them changes when it lands.
// Nothing here reads the gardener's keychain, master salt or network: the worlds are test-support's (a throwaway HOME, the lab
// preview's file custody, a fake bon-sai.garden). The master salt is made by `mint` in the run and never read by this file;
// the stand-in logs the Σ it hands out to a file of this harness, outside every place K9 greps, so K9 knows what to look for.

import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = process.env.KEYED_TEST_SRC_CORE ? path.resolve(process.env.KEYED_TEST_SRC_CORE) : path.resolve(HERE, '..', '..');
const REAL = process.env.KEYED_TEST_REAL === '1';
const TMP = fs.mkdtempSync(path.join(process.env.KEYS_TEST_TMP || os.tmpdir(), 'keyed-test-'));
const lib = (rel) => import(pathToFileURL(path.join(SRC, 'skills', rel)).href);
const { makeWorld, PASS, pp, leaks } = await import(pathToFileURL(path.join(HERE, 'test-support.mjs')).href);
const argv = process.argv.slice(2);

const sha = (s) => crypto.createHash('sha256').update(s).digest();
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const FIXTURE = read(path.join(SRC, 'skills', 'bonsai-garden-mark', 'fixtures-open-marks.json'));

// ── the references: independent of the code under test ─────────────────────────────────────────────────────────────────
// Ten bits a kanji, most significant first, over the first five bytes of a digest: BigInt arithmetic, not engine.js's loop.
const sliceIdx = (d) => {
  const v = BigInt(`0x${d.subarray(0, 5).toString('hex')}`);
  return [0, 1, 2, 3].map((k) => Number((v >> BigInt(30 - 10 * k)) & 1023n));
};
const refSha = (s) => sliceIdx(crypto.createHash('sha256').update(s, 'utf8').digest());
const refHmac = (s, sigma) => sliceIdx(crypto.createHmac('sha256', sigma).update(s, 'utf8').digest());
const S1 = sha('K-test: salt secret one'); // test material, 32 bytes, no garden's
const S2 = sha('K-test: salt secret two');
const A_SET = new Set(Array.from({ length: 33 }, (_, i) => 900 + i)); // the suites' planted rule (test-support.mjs)
const B_SET = new Set([1, 3, 5, 10, 322, 582]);
const RULE = { size: 72, reserved: (idx) => (idx.some((i) => i === 0) ? 'the wildcard' : A_SET.has(idx[0]) && B_SET.has(idx[1]) ? 'set A by set B' : null) };
const NIWA = 322;
const BON = 10; // 盆 is index 10 in kanji-1024-v1.2.json, and set B holds it: checked below against the set itself
const tailOk = (i) => i[2] !== 0 && i[3] !== 0 && i[2] !== NIWA;
/** Python's own hmac over `strings`, the independent computation K2 asks for. */
function pyHmac(secretHex, strings) {
  const code = [
    'import sys, json, hmac, hashlib',
    'd = json.load(sys.stdin)',
    'out = []',
    'for s in d["strings"]:',
    '    h = hmac.new(bytes.fromhex(d["secret"]), s.encode("utf-8"), hashlib.sha256).digest()',
    '    v = int.from_bytes(h[:5], "big")',
    '    out.append({"hex": h.hex(), "idx": [(v >> (30 - 10 * k)) & 1023 for k in range(4)]})',
    'print(json.dumps(out))',
  ].join('\n');
  const r = spawnSync('python3', ['-I', '-c', code], { input: JSON.stringify({ secret: secretHex, strings }), encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`python3 hmac: ${r.stderr}`);
  return JSON.parse(r.stdout);
}

// ── worlds: a planted garden, in test-support's scratch world ──────────────────────────────────────────────────────────
const verbEnv = (W) => ({
  KEYS_TEST_SIGMA_LOG: path.join(W.dir, 'sigma.test-record'), // what the stand-in handed out (K9 looks for it everywhere else)
  KEYS_TEST_GET_LOG: path.join(W.dir, 'gets.test-record'), // one line per read of the master from custody
  KEYS_TEST_TODAY: '2026-10-31',
  ...(REAL ? { KEYS_TEST_REAL_SALT_SECRET: '1' } : {}),
});
const R = (W, args, input = pp(PASS), env = {}) => W.run(args, { input, env: { ...verbEnv(W), ...env } });
const lines = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean) : []);
const getsOf = (W) => lines(path.join(W.dir, 'gets.test-record')).length;
const sigmasOf = (W) => [...new Set(lines(path.join(W.dir, 'sigma.test-record')))];
const locksOf = (pot) => read(path.join(pot, 'locked-salts.json'));
const gardenOf = (pot) => read(path.join(pot, 'garden.json'));
const tail = (r) => String(r.stderr || r.stdout).trim().split('\n').slice(-2).join(' | ');
const asked = (W) => W.siteAsked().lines.filter((l) => l.startsWith('ASK')).length;

/** A world, a pot and the first steps of the arc: through `upTo` ('drill' or 'namespace'). */
async function plant(label, upTo, { srcCore = SRC, name = 'marta' } = {}) {
  const W = await makeWorld({ srcCore, tmp: TMP, label });
  const pot = W.newPot();
  const exp = path.join(W.dir, 'export.sealed');
  const step = (args, input = pp(PASS)) => {
    const r = R(W, args, input);
    if (r.code !== 0) throw new Error(`${args[0]} ${args[1] || ''} exited ${r.code}: ${tail(r)}`);
    return r;
  };
  step(['id', '--pot', pot, '--name', name, '--gardener', 'ana'], '');
  step(['mint', '--pot', pot, '--lab-preview', ...W.B], pp(PASS, PASS));
  step(['recover', 'export', '--pot', pot, '--out', exp, ...W.B], pp(PASS, `${PASS}-x`, `${PASS}-x`));
  step(['recover', 'drill', '--pot', pot, '--file', exp, '--passphrase-stdin'], pp(`${PASS}-x`));
  if (upTo === 'namespace') step(['namespace', '--pot', pot, ...W.B]);
  return { W, pot, exp, step };
}
const worlds = {};
const once = (k, f) => (worlds[k] ??= f());

/**
 * A keyed garden planted through the whole arc, no call home yet. The signing search is a lottery with a wall-clock cap
 * (R2), and a loaded host can lose it: a plant that halts on the cap is planted again in a world of its own, up to four times.
 */
const plantWhole = async (label, fpAttests) => {
  let last;
  for (let i = 0; i < 4; i++) {
    const W = await makeWorld({ srcCore: SRC, tmp: TMP, label: `${label}${i || ''}` });
    const pot = W.newPot();
    try {
      const r = await W.seedPot(pot, { shin: null, fpAttests, attest: false, env: verbEnv(W) });
      return { W, pot, r };
    } catch (e) {
      last = e;
      if (!/signing search passed its cap/.test(String(e.message))) throw e;
    }
  }
  throw last;
};
/** The shared keyed garden (signing salts at one kanji: quick), K4 to K10 and K12. */
const keyedGarden = () => once('kp', () => plantWhole('kp', '1'));
/** The same at two kanji, the tier a real garden has, for K11. */
const keyedGarden2 = () => once('kp2', () => plantWhole('kp2', '2'));

const cases = [];
const t = (name, fn) => cases.push({ name, fn });

// ── K1 · the derivation itself (Mori-shin's) ────────────────────────────────────────────────────────────────────────────
t('K1 deriveSaltSecret: 32 bytes, per master and per garden, apart from every other derivation, intermediates zeroed', async () => {
  const D = await lib('bonsai-garden-sign/lib/derive-key.mjs');
  if (typeof D.deriveSaltSecret !== 'function')
    return [false, "derive-key.mjs exports no deriveSaltSecret: the derivation is Mori-shin's to write (spec 6.7); this row is red for that reason alone"];
  const m1 = sha('K1 master one').toString('hex');
  const m2 = sha('K1 master two').toString('hex');
  const u1 = '01M6K1ULIDONE000000000000A';
  const u2 = '01M6K1ULIDTWO000000000000B';
  const bad = [];
  const a = D.deriveSaltSecret(m1, u1);
  if (!(Buffer.isBuffer(a) && a.length === 32)) bad.push('not a 32-byte Buffer');
  if (!a.equals(D.deriveSaltSecret(m1, u1))) bad.push('the same inputs gave other bytes');
  if (a.equals(D.deriveSaltSecret(m1, u2))) bad.push('another garden ULID gave the same bytes');
  if (a.equals(D.deriveSaltSecret(m2, u1))) bad.push('another master gave the same bytes');
  for (const s of [`garden-salt-secret@${u1}`, `garden-root@${u1}`, 'marta#0', 'ana@marta-id#0', 'ana@marta-sign#0', `${u1}`])
    if (a.equals(D.deriveKey(m1, s))) bad.push(`equals the seed of deriveKey(master, ${JSON.stringify(s)}): the info string must separate them`);
  // the intermediate key material zeroed: every HMAC output the derivation made, but the one it returns, is all zero afterwards
  const seen = [];
  const orig = crypto.createHmac;
  crypto.createHmac = (...args) => {
    const h = orig(...args);
    const dig = h.digest.bind(h);
    h.digest = (...x) => {
      const out = dig(...x);
      if (Buffer.isBuffer(out)) seen.push(out);
      return out;
    };
    return h;
  };
  let r;
  try {
    r = D.deriveSaltSecret(m1, u1);
  } finally {
    crypto.createHmac = orig;
  }
  const others = seen.filter((b) => b !== r);
  if (!seen.length) bad.push('the row could not see an intermediate (no createHmac): it cannot tell zeroed from kept, so it does not pass');
  else if (!others.length) bad.push('the row saw only the returned buffer: no intermediate to check, so it does not pass');
  else if (others.some((b) => b.some((x) => x !== 0))) bad.push('an intermediate key material was left unzeroed');
  if (r.every((x) => x === 0)) bad.push('the result itself was zeroed');
  return [!bad.length, bad.join('; ')];
});

// ── K2 · the digest ─────────────────────────────────────────────────────────────────────────────────────────────────────
t('K2 the digest: slice(HMAC-SHA256(Σ, salt string)) with a secret, today\'s SHA-256 marks without one, byte for byte', async () => {
  const M = await lib('bonsai-garden-mark/namespace.mjs');
  if (typeof M.markDigest !== 'function') return [false, 'namespace.mjs has no markDigest: the one digest function of spec 6.7 is not there'];
  const strings = [
    'marta#0', 'marta#427', 'ana@marta-id#17', 'ana@marta-id#1048575', 'bonsai-shin@marta-id#123456', 'kiko@marta-sign#9',
    'hana-no-niwa#99', 'x#0', 'a-very-long-garden-name-of-thirty-chars#31', '庭#1', 'ana@庭-id#2', 'bonsai-shin@marta-id#0',
    'ana@marta-id#1', 'ana@marta-id#2', 'ana@marta-id#3', 'zz#7', 'garden#1000000', 'k@g-id#5', 'tasai-like@name-id#11', 'q#65535',
  ];
  const py = pyHmac(S1.toString('hex'), strings);
  const bad = [];
  strings.forEach((s, i) => {
    if (M.markDigest(s, S1).toString('hex') !== py[i].hex) bad.push(`digest of ${s}`);
    if (!eq(M.indicesOf(s, S1), py[i].idx.slice(0, 3))) bad.push(`indicesOf ${s}`);
    if (!eq(M.indices4(s, S1), py[i].idx)) bad.push(`indices4 ${s}`);
  });
  // absent: today's open marks. The published vectors, and what main's code recorded for the earlier plantings' strings
  for (const [salt, want] of [
    ['bonsai-id#1099329241688', '盆才守神'],
    ['bonsai-garden-strategic-context#2788', '志技'],
    ['bonsai-garden-tokens#920001', '節技'],
  ]) {
    const got = M.chars(M.indices4(salt)).slice(0, want.length);
    if (got !== want) bad.push(`open vector ${salt} renders ${got}, not ${want}`);
  }
  for (const v of FIXTURE.vectors) {
    if (!eq(M.indicesOf(v.salt), v.indices) || !eq(M.indices4(v.salt), v.indices4)) bad.push(`open mark of ${v.salt} changed`);
    if (!eq(refSha(v.salt), v.indices4)) bad.push(`the fixture disagrees with SHA-256 for ${v.salt}`);
  }
  const cs = spawnSync(process.execPath, [path.join(SRC, 'skills', 'bonsai-garden-mark', 'check-set.mjs')], { encoding: 'utf8' });
  if (cs.status !== 0) bad.push('check-set.mjs no longer reads the origin\'s published marks');
  return [!bad.length, `${strings.length} vectors against python hmac; ${bad.slice(0, 6).join('; ')}`];
});

// ── K3 · the searches ───────────────────────────────────────────────────────────────────────────────────────────────────
t('K3 the searches take the secret: every hit is its own keyed digest, every filter acts on the keyed indices', async () => {
  const M = await lib('bonsai-garden-mark/namespace.mjs');
  const bad = [];
  const set = M.kanjiSet();
  if (set[BON].char !== '盆') return [false, 'the harness assumes 盆 is index 10'];
  // the namespace
  const ns1 = M.searchNamespace({ name: 'marta', exclude: RULE, secret: S1 });
  const ns2 = M.searchNamespace({ name: 'marta', exclude: RULE, secret: S2 });
  const nsOpen = M.searchNamespace({ name: 'marta', exclude: RULE });
  for (const [r, S, w] of [[ns1, S1, 'one'], [ns2, S2, 'two']]) {
    if (!r || !eq(r.indices, refHmac(r.salt, S).slice(0, 3))) {
      bad.push(`namespace under secret ${w}: the hit is not its keyed digest`);
      continue;
    }
    if (r.indices[2] !== NIWA || RULE.reserved(r.indices)) bad.push(`namespace under secret ${w}: not 庭 third, or reserved`);
    for (let n = 0; n < r.nonce; n++) {
      const i = refHmac(`marta#${n}`, S).slice(0, 3);
      if (i[2] === NIWA && !RULE.reserved(i)) {
        bad.push(`namespace under secret ${w}: an earlier hit at ${n} was passed over`);
        break;
      }
    }
  }
  if (ns1 && ns2 && nsOpen && (eq(ns1.indices, ns2.indices) || eq(ns1.indices, nsOpen.indices))) bad.push('the namespace did not change with the secret');
  // an entity whose pair is cheap under secret one: the first two kanji of ana@marta-id#<n0>, so its first hit is at n <= n0
  let n0 = 5;
  let pair;
  for (; ; n0++) {
    pair = refHmac(`ana@marta-id#${n0}`, S1).slice(0, 2);
    if (!RULE.reserved(pair) && pair[0] !== BON) break;
  }
  const firstHit = (S) => {
    for (let n = 0; ; n++) {
      const i = refHmac(`ana@marta-id#${n}`, S);
      if (i[0] === pair[0] && i[1] === pair[1] && tailOk(i)) return { n, i };
    }
  };
  const want1 = firstHit(S1);
  const id1 = M.searchIdentity({ slug: 'ana', garden: 'marta', pair, exclude: RULE, secret: S1 });
  if (!id1 || id1.salt !== `ana@marta-id#${refHmacFirstPairHit(S1, pair)}`) bad.push('searchIdentity under secret one: not the first nonce whose keyed digest spells the pair');
  const at1 = M.attempts({ slug: 'ana', garden: 'marta', pair, exclude: RULE, count: 1, secret: S1 });
  if (!at1.length || at1[0].nonce !== want1.n || !eq(at1[0].indices, want1.i)) bad.push('attempts (pair) under secret one: not the first keyed hit');
  // the same name, slug and pair under another secret (a replanting under a new master salt): the same pair, another tail
  const id2 = M.searchIdentity({ slug: 'ana', garden: 'marta', pair, exclude: RULE, secret: S2 });
  if (!id2 || !eq(refHmac(id2.salt, S2).slice(0, 2), pair)) bad.push('searchIdentity under secret two: the hit does not spell the pair');
  const at2 = M.attempts({ slug: 'ana', garden: 'marta', pair, exclude: RULE, count: 1, secret: S2 });
  if (!at2.length || !eq(at2[0].indices.slice(0, 2), pair)) bad.push('attempts (pair) under secret two: not the pair');
  else if (at1.length && eq(at2[0].indices, at1[0].indices)) bad.push('the ID tail did not change with the secret');
  // the guardian's draw: every filter on the keyed indices, deterministic, not the other secret's
  const ref = (S, { taken = [], nsFirstTwo = null, count = 5 } = {}) => {
    const out = [];
    for (let n = 0; out.length < count && n < 5_000_000; n++) {
      const idx = refHmac(`bonsai-shin@marta-id#${n}`, S);
      if (!tailOk(idx)) continue;
      const p = idx.slice(0, 2);
      if (RULE.reserved(p) || p[0] === BON) continue;
      if (taken.some((x) => x[0] === p[0] && x[1] === p[1])) continue;
      if (nsFirstTwo && p[0] === nsFirstTwo[0] && p[1] === nsFirstTwo[1]) continue;
      out.push({ nonce: n, idx });
    }
    return out;
  };
  const draw = (S, extra = {}) => M.attempts({ slug: 'bonsai-shin', garden: 'marta', exclude: RULE, count: 5, secret: S, ...extra });
  const same = (got, want) => got.length === want.length && got.every((g, i) => g.nonce === want[i].nonce && eq(g.indices, want[i].idx));
  const d1 = draw(S1);
  if (!same(d1, ref(S1))) bad.push('the guardian draw under secret one is not the keyed reference');
  if (!same(draw(S2), ref(S2))) bad.push('the guardian draw under secret two is not the keyed reference');
  if (d1.length && same(d1, ref(S2))) bad.push('the draw did not change with the secret');
  const ref1 = ref(S1);
  const takenFirst = [ref1[0].idx.slice(0, 2)];
  if (!same(draw(S1, { taken: takenFirst }), ref(S1, { taken: takenFirst }))) bad.push('"taken" did not act on the keyed pair');
  const nsFirst = ref1[1].idx.slice(0, 2);
  if (!same(draw(S1, { nsFirstTwo: nsFirst }), ref(S1, { nsFirstTwo: nsFirst }))) bad.push('"the namespace\'s own two" did not act on the keyed pair');
  // null: the open results, byte for byte, as main recorded them
  const open = M.attempts({ slug: 'bonsai-shin', garden: 'marta', exclude: RULE, count: 5, taken: [], nsFirstTwo: FIXTURE.guardian_draw.nsFirstTwo, secret: null });
  if (!eq(open.map((x) => [x.n, x.salt, x.nonce, x.indices, x.pair, x.kanji]), FIXTURE.guardian_draw.five.map((x) => [x.n, x.salt, x.nonce, x.indices, x.pair, x.kanji])))
    bad.push('secret null: the guardian draw is not main\'s open draw');
  const nso = M.searchNamespace({ name: 'marta', exclude: RULE, secret: null });
  if (nso.salt !== FIXTURE.namespace.salt || !eq(nso.indices, FIXTURE.namespace.indices)) bad.push('secret null: the namespace is not main\'s open namespace');
  const ido = M.searchIdentity({ slug: 'ana', garden: 'marta', pair: FIXTURE.identity.pair, exclude: RULE, secret: null });
  if (ido.salt !== FIXTURE.identity.search_salt) bad.push('secret null: the identity search is not main\'s');
  return [!bad.length, bad.join('; ')];
});
/** The first nonce whose keyed digest spells `pair` (and whose tail the draw would keep): the reference scan. */
function refHmacFirstPairHit(S, pair) {
  for (let n = 0; ; n++) {
    const i = refHmac(`ana@marta-id#${n}`, S);
    if (i[0] === pair[0] && i[1] === pair[1]) return n;
  }
}

// ── K4 · the property he asked for ──────────────────────────────────────────────────────────────────────────────────────
/** The open recipe, run over `names`: the names whose open namespace is `nsKanji` AND whose open ID tail is some entity's. */
async function openRecipe(M, names, nsKanji, ids, nsIndicesOf) {
  const hits = [];
  for (const name of names) {
    const ns = M.searchNamespace({ name, exclude: RULE });
    if (!ns || ns.kanji !== nsKanji) continue; // 1,000 names cost a million cheap hashes: the second half only runs where the first holds
    for (const e of ids) {
      const first = e.pair
        ? M.attempts({ slug: e.slug, garden: name, pair: e.pair, exclude: RULE, count: 1 })
        : M.attempts({ slug: e.slug, garden: name, exclude: RULE, count: 5, taken: e.taken || [], nsFirstTwo: nsIndicesOf(ns) });
      if (first.some((c) => c.kanji === e.kanji)) hits.push(`${name}/${e.slug}`);
    }
  }
  return hits;
}
t('K4 a list of names tests nothing: the open recipe over 1,000 names, the true one among them, reproduces nothing; the control does', async () => {
  const M = await lib('bonsai-garden-mark/namespace.mjs');
  const names = ['marta', ...Array.from({ length: 999 }, (_, i) => `garden${i}`)];
  // the control: a garden planted OPEN (what every earlier planting is), kept to what its envelope carries
  const nsO = M.searchNamespace({ name: 'marta', exclude: RULE });
  const anaO = M.attempts({ slug: 'ana', garden: 'marta', pair: FIXTURE.identity.pair, exclude: RULE, count: 1 })[0];
  const guO = FIXTURE.guardian_draw.five[0];
  const idsO = [
    { slug: 'ana', pair: FIXTURE.identity.pair, kanji: anaO.kanji },
    { slug: 'bonsai-shin', kanji: guO.kanji, taken: [FIXTURE.identity.pair] },
  ];
  const control = await openRecipe(M, names, nsO.kanji, idsO, (ns) => ns.indices.slice(0, 2));
  if (!control.includes('marta/ana')) return [false, `the control does not reproduce an open garden for its true name (${JSON.stringify(control)}): the row could not be watched to fail`];
  // the keyed garden
  const { W, pot } = await keyedGarden();
  const locks = locksOf(pot);
  const ids = Object.entries(locks.agents).map(([slug, e]) =>
    slug === 'bonsai-shin'
      ? { slug, kanji: e.identity_kanji_full, taken: [locks.agents.ana.identity_pair] }
      : { slug, pair: e.identity_pair, kanji: e.identity_kanji_full },
  );
  if (!locks.mark_digest) return [false, 'the planted garden is not keyed (no mark_digest), so there is nothing for the row to test'];
  const hits = await openRecipe(M, names, locks._garden.kanji, ids, () => locks._garden.indices.slice(0, 2));
  // the true name and slugs, namespace aside: the ID tails alone, so the tail half is tested on its own in a keyed garden too
  const tailsOnly = [];
  for (const e of ids) {
    const first = e.pair
      ? M.attempts({ slug: e.slug, garden: 'marta', pair: e.pair, exclude: RULE, count: 1 })
      : M.attempts({ slug: e.slug, garden: 'marta', exclude: RULE, count: 5, taken: e.taken, nsFirstTwo: locks._garden.indices.slice(0, 2) });
    if (first.some((c) => c.kanji === e.kanji)) tailsOnly.push(e.slug);
  }
  void W;
  return [!hits.length && !tailsOnly.length, `names that reproduce the namespace and a tail: ${JSON.stringify(hits)}; true name's tails reproduced: ${JSON.stringify(tailsOnly)}; control hit ${JSON.stringify(control)}`];
});

// ── K5 · the lock form ──────────────────────────────────────────────────────────────────────────────────────────────────
t('K5 the lock form: mark_digest once at the top, absent reads open; a mix, an unknown value, a secret-named key are refused naming it', async () => {
  const M = await lib('bonsai-garden-mark/namespace.mjs');
  if (typeof M.lockForm !== 'function') return [false, 'namespace.mjs has no lockForm: nothing reads the lock form'];
  const bad = [];
  const form = (l) => {
    try {
      return M.lockForm(l);
    } catch (e) {
      return `refused: ${e.message}`;
    }
  };
  if (form({ agents: {} }) !== 'open') bad.push('absent did not read open');
  if (form({ mark_digest: 'hmac-sha256/1', agents: {} }) !== 'keyed') bad.push('hmac-sha256/1 did not read keyed');
  const refused = (what, l, needle) => {
    const f = form(l);
    if (!(typeof f === 'string' && f.startsWith('refused:') && f.includes(needle))) bad.push(`${what}: ${f} (wanted a refusal naming ${needle})`);
  };
  refused('an unknown value', { mark_digest: 'hmac-sha256/2', agents: {} }, 'hmac-sha256/2');
  for (const v of [1, true, null, ['hmac-sha256/1'], {}]) refused(`a value that is not a string (${JSON.stringify(v)})`, { mark_digest: v, agents: {} }, 'mark_digest');
  refused('an entity keyed inside an open garden', { agents: { ana: { mark_digest: 'hmac-sha256/1' } } }, 'ana');
  refused('an entity carrying a form of its own in a keyed garden', { mark_digest: 'hmac-sha256/1', agents: { ana: { mark_digest: 'hmac-sha256/1' } } }, 'ana');
  refused('the namespace carrying a form of its own', { mark_digest: 'hmac-sha256/1', _garden: { mark_digest: 'hmac-sha256/1' }, agents: {} }, '_garden');
  for (const k of ['secret', 'salt_secret', 'sigma']) {
    refused(`an entity carrying ${k}`, { mark_digest: 'hmac-sha256/1', agents: { ana: { [k]: 'ab'.repeat(32) } } }, k);
    refused(`the top carrying ${k}`, { [k]: 'ab'.repeat(32), agents: {} }, k);
  }
  return [!bad.length, bad.join('; ')];
});
t('K5b the verbs write the form: a garden planted now carries mark_digest once, at the top', async () => {
  const bad = [];
  const { pot } = await keyedGarden();
  const text = fs.readFileSync(path.join(pot, 'locked-salts.json'), 'utf8');
  const locks = JSON.parse(text);
  if (locks.mark_digest !== 'hmac-sha256/1') bad.push(`a garden planted now carries mark_digest ${JSON.stringify(locks.mark_digest)}`);
  if (Object.keys(locks)[0] !== 'mark_digest') bad.push('mark_digest is not at the top');
  if ((text.match(/"mark_digest"/g) || []).length !== 1) bad.push('mark_digest is not there exactly once');
  return [!bad.length, bad.join('; ')];
});

t('K16 the marks: line says master password, as the walk and the spec do, and never master salt', async () => {
  const { W } = await keyedGarden();
  const lines = W.log.flatMap((r) => (r.stdout || '').split('\n')).filter((l) => /^marks: keyed/.test(l));
  const ok = lines.length > 0 && lines.every((l) => /master password/.test(l) && !/master salt/.test(l));
  return [ok, ok ? '' : `marks lines: ${JSON.stringify(lines)}`];
});

// ── K6 · the verbs ──────────────────────────────────────────────────────────────────────────────────────────────────────
t('K6 the verbs: keyed locks and no other in a garden planted now; custody before the search; custody read once in every identity form', async () => {
  const bad = [];
  // a garden through the drill, namespace not yet searched: custody that will not answer halts BEFORE any search
  const P = await plant('k6', 'drill');
  const { W, pot } = P;
  const wrong = R(W, ['namespace', '--pot', pot, ...W.B], pp('not the custody passphrase'));
  if (wrong.code !== 3) bad.push(`namespace with custody that does not answer exited ${wrong.code}, not 3 (${tail(wrong)})`);
  if (asked(W) !== 0) bad.push('namespace asked the origin before it read custody: the search had begun');
  if (gardenOf(pot).namespace || fs.existsSync(path.join(pot, 'locked-salts.json'))) bad.push('namespace wrote something though custody halted it');
  const ok = P.step(['namespace', '--pot', pot, ...W.B]);
  if (ok.code !== 0) bad.push(`namespace: ${tail(ok)}`);
  let locks = locksOf(pot);
  if (locks.mark_digest !== 'hmac-sha256/1') bad.push('namespace in a new garden wrote an open lock');
  // identity: custody once in every form, --candidates included; check-pair and status read none
  const base = getsOf(W);
  const counted = (label, args, input, want) => {
    const before = getsOf(W);
    const r = R(W, args, input);
    const n = getsOf(W) - before;
    if (r.code !== 0 && label !== 'check-pair') bad.push(`${label}: exited ${r.code} (${tail(r)})`);
    if (n !== want) bad.push(`${label} read custody ${n} time(s), not ${want}`);
    return r;
  };
  void base;
  counted('identity bonsai-shin --candidates', ['identity', 'bonsai-shin', '--pot', pot, '--candidates', ...W.B], pp(PASS), 1);
  counted('identity ana --candidates', ['identity', 'ana', '--pot', pot, '--pair-index', '21,70', '--candidates', ...W.B], pp(PASS), 1);
  counted('check-pair', ['check-pair', '--pair-index', '21,70', '--pot', pot], '', 0);
  counted('status', ['status', '--pot', pot], '', 0);
  counted('identity bonsai-shin --pick 2', ['identity', 'bonsai-shin', '--pot', pot, '--pick', '2', '--fp-attests', '1', ...W.B], pp(PASS), 1);
  locks = locksOf(pot);
  if (locks.mark_digest !== 'hmac-sha256/1' || !locks.agents['bonsai-shin']) bad.push('identity did not write a keyed entity');
  if (Object.values(locks.agents).some((e) => 'mark_digest' in e)) bad.push('an entity carries a form of its own');
  // no flag selects the form
  for (const flag of ['--open', '--plain', '--digest', '--mark-digest', '--secret']) {
    const r = R(W, ['namespace', '--pot', pot, flag, 'open', ...W.B]);
    if (r.code !== 64) bad.push(`namespace ${flag}: exited ${r.code}, not 64 (usage)`);
  }
  // a garden whose locks are open: an entity added to it is open, the verb says so in one line, no mix
  const O = await plant('k6-open', 'drill');
  const M = await lib('bonsai-garden-mark/namespace.mjs');
  const nsO = M.searchNamespace({ name: 'marta', exclude: RULE });
  const g = gardenOf(O.pot);
  g.namespace = { kanji: nsO.kanji, indices: nsO.indices, salt: nsO.salt, locked_at: '2026-10-01T00:00:00.000Z' };
  fs.writeFileSync(path.join(O.pot, 'garden.json'), `${JSON.stringify(g, null, 2)}\n`);
  const lo = JSON.parse(JSON.stringify({ schema_version: 2, set_file: 'kanji-1024-v1.2.json', agents: {} }));
  lo._garden = { name: 'marta', garden: g.garden, salt: nsO.salt, indices: nsO.indices, kanji: nsO.kanji, locked_at: '2026-10-01T00:00:00.000Z' };
  fs.writeFileSync(path.join(O.pot, 'locked-salts.json'), `${JSON.stringify(lo, null, 2)}\n`);
  const add = R(O.W, ['identity', 'ana', '--pot', O.pot, '--pair-index', '21,70', '--fp-attests', '1', ...O.W.B]);
  if (add.code !== 0) bad.push(`identity in an open garden: ${tail(add)}`);
  const after = locksOf(O.pot);
  if ('mark_digest' in after) bad.push('an entity added to an open garden turned the garden keyed');
  if (!after.agents.ana || M.checkLocks(after).length) bad.push('the entity added to an open garden is not open (it does not re-derive with no secret)');
  if (!/\bopen\b/i.test(add.stdout)) bad.push('identity in an open garden did not say, in one line, that it is open');
  return [!bad.length, bad.join('; ')];
});

// ── K7 · determinism and recovery ───────────────────────────────────────────────────────────────────────────────────────
t('K7 the five: the same twice, the n-th when picked, the same after a restore into fresh custody, other for another garden', async () => {
  const bad = [];
  const A = await plant('k7a', 'namespace');
  const cand = (P, extra = []) => R(P.W, ['identity', 'bonsai-shin', '--pot', P.pot, '--candidates', ...extra, ...P.W.B], pp(PASS));
  const c1 = cand(A);
  const c2 = cand(A);
  if (c1.code !== 0) return [false, `identity bonsai-shin --candidates: ${tail(c1)}`];
  if (c1.stdout !== c2.stdout) bad.push('--candidates twice printed different fives');
  const five = c1.stdout.split('\n').filter((l) => /^\s+[1-5]\s/.test(l));
  if (five.length !== 5) bad.push(`${five.length} candidate lines, not 5`);
  // restore into fresh custody: another world, the same pot, the sealed export from the first
  const C = await makeWorld({ srcCore: SRC, tmp: TMP, label: 'k7c' });
  const potC = path.join(C.dir, 'pot-restored');
  fs.cpSync(A.pot, potC, { recursive: true });
  const rs = R(C, ['recover', 'restore', '--pot', potC, '--file', A.exp, '--lab-preview', ...C.B], pp(`${PASS}-x`, PASS, PASS));
  if (rs.code !== 0) bad.push(`recover restore: ${tail(rs)}`);
  else {
    const cr = R(C, ['identity', 'bonsai-shin', '--pot', potC, '--candidates', ...C.B], pp(PASS));
    if (cr.stdout !== c1.stdout) bad.push('after a restore into fresh custody the five are not byte for byte the same');
  }
  // another garden: its own mint, so its own secret
  const D = await plant('k7d', 'namespace');
  const cd = cand(D);
  if (cd.stdout === c1.stdout) bad.push('another garden printed the same five');
  // --pick n locks the n-th of the five printed
  const third = five[2] ? five[2].trim().split(/\s+/) : [];
  const pk = R(A.W, ['identity', 'bonsai-shin', '--pot', A.pot, '--pick', '3', '--fp-attests', '1', ...A.W.B], pp(PASS));
  if (pk.code !== 0) bad.push(`--pick 3: ${tail(pk)}`);
  else {
    const e = locksOf(A.pot).agents['bonsai-shin'];
    if (!third.length || e.identity_salt !== third[2] || e.picked !== 3) bad.push(`--pick 3 locked ${e.identity_salt} (picked ${e.picked}), not the third printed (${third[2]})`);
  }
  return [!bad.length, bad.join('; ')];
});

// ── K8 · check-locks ────────────────────────────────────────────────────────────────────────────────────────────────────
t('K8 check-locks: keys check-locks --pot re-derives a keyed pot from custody; the mark skill\'s own says not checked, exit 3', async () => {
  const bad = [];
  const { W, pot } = await keyedGarden();
  const ok = R(W, ['check-locks', '--pot', pot, ...W.B], pp(PASS));
  if (ok.code !== 0 || !/every lock re-derives/.test(ok.stdout)) bad.push(`keys check-locks on a keyed pot: exit ${ok.code}, ${tail(ok)}`);
  // planted: a changed kanji, a changed salt string
  const plant1 = (label, edit) => {
    const dir = path.join(W.dir, label);
    fs.cpSync(pot, dir, { recursive: true });
    const f = path.join(dir, 'locked-salts.json');
    const l = JSON.parse(fs.readFileSync(f, 'utf8'));
    edit(l);
    fs.writeFileSync(f, `${JSON.stringify(l, null, 2)}\n`);
    return dir;
  };
  const kanji = plant1('k8-kanji', (l) => (l.agents.ana.identity_kanji_full = `空${[...l.agents.ana.identity_kanji_full].slice(1).join('')}`));
  const salt = plant1('k8-salt', (l) => (l.agents.ana.identity_salt = l.agents.ana.identity_salt.replace(/#(\d+)$/, (_, n) => `#${Number(n) + 1}`)));
  for (const [what, dir] of [['a changed kanji', kanji], ['a changed salt string', salt]]) {
    const r = R(W, ['check-locks', '--pot', dir, ...W.B], pp(PASS));
    if (r.code !== 1 || !/ana/.test(r.stdout)) bad.push(`${what}: exit ${r.code}, wanted 1 naming ana (${tail(r)})`);
  }
  // another garden's secret: re-derived with it, every mark of this pot disagrees, the entries named
  const M0 = await lib('bonsai-garden-mark/namespace.mjs');
  const wrongProblems = M0.checkLocks(locksOf(pot), { secret: S2 });
  if (!wrongProblems.length || !wrongProblems.some((x) => /\bana\b/.test(x)) || !wrongProblems.some((x) => /_garden/.test(x)))
    bad.push(`checkLocks with another garden's secret named ${JSON.stringify(wrongProblems.map((x) => x.split(':')[0]))}, not _garden and ana`);
  // another garden's custody: its secret is not this pot's
  const other = await plant('k8-other', 'namespace');
  const mine = path.join(other.W.dir, 'pot-of-the-keyed-garden');
  fs.cpSync(pot, mine, { recursive: true });
  const wrongSecret = R(other.W, ['check-locks', '--pot', mine, ...other.W.B], pp(PASS));
  if (wrongSecret.code === 0) bad.push("another garden's custody passed this pot's locks");
  // the mark skill's own check-locks: no Σ, so on a keyed file it will not say every lock re-derives
  const NS = path.join(SRC, 'skills', 'bonsai-garden-mark', 'namespace.mjs');
  const mk = spawnSync(process.execPath, [NS, 'check-locks', path.join(pot, 'locked-salts.json')], { encoding: 'utf8' });
  if (mk.status !== 3 || !/not checked/.test(mk.stdout + mk.stderr) || /every lock re-derives/.test(mk.stdout)) bad.push(`mark's check-locks on a keyed file: exit ${mk.status}, ${(mk.stdout + mk.stderr).trim().slice(0, 120)}`);
  // on an open file it is as it was
  const openFile = path.join(TMP, 'open-locks.json');
  fs.writeFileSync(openFile, `${JSON.stringify(FIXTURE.locks, null, 2)}\n`);
  const op = spawnSync(process.execPath, [NS, 'check-locks', openFile], { encoding: 'utf8' });
  if (op.status !== FIXTURE.check_locks.status || op.stdout !== FIXTURE.check_locks.stdout) bad.push('the mark skill\'s check-locks on an open file is not as it was');
  return [!bad.length, bad.join('; ')];
});
t('K8d the delegation: check-set.mjs --locks says "not checked here" for a keyed lock and never a pass (Mori-shin writes the delegation)', async () => {
  const { pot } = await keyedGarden();
  const r = spawnSync(process.execPath, [path.join(SRC, 'skills', 'bonsai-garden-mark', 'check-set.mjs'), '--locks', path.join(pot, 'locked-salts.json')], { encoding: 'utf8' });
  const out = r.stdout + r.stderr;
  const ok = r.status !== 0 && /not checked here/.test(out) && !/every lock re-derives/.test(out);
  return [ok, ok ? '' : `check-set.mjs --locks on a keyed file: exit ${r.status}, "${out.trim().slice(0, 100)}": the delegation is Mori-shin's (spec 6.7, "the delegation's not checked here"), so this row is red for that reason`];
});

// ── K9 · no second secret ───────────────────────────────────────────────────────────────────────────────────────────────
const needlesOf = (hex) => {
  const raw = Buffer.from(hex, 'hex');
  return [raw, Buffer.from(hex), Buffer.from(hex.slice(0, 8)), Buffer.from(raw.toString('base64'))];
};
t('K9 no second secret: Σ in no file under the pot or HOME, no output, no refusal; a build that prints or stores it is caught', async () => {
  const bad = [];
  const { W, pot } = await keyedGarden();
  const sig = sigmasOf(W);
  if (sig.length !== 1) return [false, `the stand-in handed out ${sig.length} distinct secrets (wanted one: the garden's); under KEYED_TEST_REAL=1 this row has no Σ to look for and is red for the missing derivation`];
  // a refusal planted at each verb, so a message could carry it
  for (const args of [
    ['namespace', '--pot', pot, ...W.B],
    ['identity', 'ana', '--pot', pot, '--pair-index', '21,70', ...W.B],
    ['identity', 'bonsai-shin', '--pot', pot, '--candidates', ...W.B],
    ['check-locks', '--pot', pot, ...W.B],
    ['check-locks', '--pot', path.join(W.dir, 'nowhere'), ...W.B],
  ])
    R(W, args, pp(PASS));
  const found = leaks(W, needlesOf(sig[0]), { skip: [path.join(W.dir, 'sigma.test-record')] });
  if (found.length) bad.push(`Σ found in: ${[...new Set(found)].join(', ')}`);
  // the call home and its body hold no salt string and no name
  const at = R(W, ['attest', '--pot', pot, '--no-end-date', ...W.B], pp(PASS));
  if (at.code !== 0) bad.push(`attest: ${tail(at)}`);
  else {
    const env = fs.readFileSync(path.join(pot, 'garden-attestation.json'), 'utf8');
    for (const s of ['marta', 'ana', 'bonsai-shin', '-id#', '-sign#', 'hmac-sha256']) if (env.includes(s)) bad.push(`the envelope holds ${JSON.stringify(s)}`);
  }
  return [!bad.length, bad.join('; ')];
});
// the planted leaks: a staged copy of core whose keys.mjs prints Σ, or writes it into garden.json; K9's own search must catch each
function staged(label, edits) {
  const dir = fs.mkdtempSync(path.join(TMP, `${label}-`));
  for (const sk of ['bonsai-garden-keys', 'bonsai-garden-sign', 'bonsai-garden-mark']) fs.cpSync(path.join(SRC, 'skills', sk), path.join(dir, 'skills', sk), { recursive: true });
  fs.mkdirSync(path.join(dir, 'tools'), { recursive: true });
  fs.copyFileSync(path.join(SRC, 'tools', 'ulid.py'), path.join(dir, 'tools', 'ulid.py'));
  const f = path.join(dir, 'skills', 'bonsai-garden-keys', 'bin', 'keys.mjs');
  let s = fs.readFileSync(f, 'utf8');
  for (const [from, to] of edits) {
    if (!s.includes(from)) return { dir, missing: from };
    s = s.replace(from, to);
  }
  fs.writeFileSync(f, s);
  return { dir };
}
for (const [label, edits] of [
  ['prints', [['const sigmaOf = (ctx, g, hex) => {', "const sigmaOf = (ctx, g, hex) => { console.log('salt secret ' + ctx.deriveSaltSecret(hex, g.garden).toString('hex'));"]]],
  ['writes-into-garden-json', [['const sigmaOf = (ctx, g, hex) => {', "const sigmaOf = (ctx, g, hex) => { g.leak = ctx.deriveSaltSecret(hex, g.garden).toString('hex'); writeJson(P.garden(ctx.pot), g);"]]],
]) {
  t(`K9-${label} a build that ${label.replace(/-/g, ' ')} Σ is caught by the same search`, async () => {
    const st = staged(`k9-${label}`, edits);
    if (st.missing) return [false, `the mutant's anchor is not in keys.mjs: ${JSON.stringify(st.missing)}`];
    const P = await plant(`k9-${label}`, 'namespace', { srcCore: st.dir });
    const sig = sigmasOf(P.W);
    if (sig.length !== 1) return [false, `no Σ to look for (${sig.length})`];
    const found = leaks(P.W, needlesOf(sig[0]), { skip: [path.join(P.W.dir, 'sigma.test-record')] });
    return [found.length > 0, found.length ? '' : 'the planted leak was NOT caught: K9 would pass a build that leaks Σ'];
  });
}

// ── K10 · the envelope is silent ────────────────────────────────────────────────────────────────────────────────────────
t('K10 the envelope is silent: the keys of an open garden, taken by the reader unchanged, no byte differs without mark_digest', async () => {
  const bad = [];
  const A = await lib('bonsai-garden-keys/lib/attestation.mjs');
  const FX = await lib('bonsai-garden-keys/fixtures-attestation.mjs');
  const { W, pot } = await keyedGarden();
  const potB = path.join(W.dir, 'pot-without-the-form');
  fs.cpSync(pot, potB, { recursive: true });
  const f = path.join(potB, 'locked-salts.json');
  const l = read(f);
  if (!('mark_digest' in l)) return [false, 'the planted garden is not keyed (no mark_digest), so there is nothing for the row to remove'];
  delete l.mark_digest;
  fs.writeFileSync(f, `${JSON.stringify(l, null, 2)}\n`);
  const a1 = R(W, ['attest', '--pot', pot, '--no-end-date', ...W.B], pp(PASS));
  const a2 = R(W, ['attest', '--pot', potB, '--no-end-date', ...W.B], pp(PASS));
  if (a1.code !== 0 || a2.code !== 0) return [false, `attest: ${tail(a1)} | ${tail(a2)}`];
  const b1 = fs.readFileSync(path.join(pot, 'garden-attestation.json'));
  const b2 = fs.readFileSync(path.join(potB, 'garden-attestation.json'));
  if (!b1.equals(b2)) bad.push('removing mark_digest from the lock changed a byte attest writes');
  const env = JSON.parse(b1.toString('utf8'));
  const openKeys = (e) => ({ env: Object.keys(e).sort(), body: Object.keys(e.body).sort(), garden: Object.keys(e.body.garden).sort(), guardian: Object.keys(e.body.guardian).sort() });
  const fix = FX.fixtures().find((x) => x.name === 'ok-no-shin').envelope;
  if (!eq(openKeys(env), openKeys(fix))) bad.push(`the envelope's keys differ from an open garden's: ${JSON.stringify(openKeys(env))} vs ${JSON.stringify(openKeys(fix))}`);
  if (JSON.stringify(env).includes('mark_digest') || JSON.stringify(env).includes('hmac-sha256')) bad.push('the envelope names the form');
  const reg = read(path.join(pot, 'agents', 'registry.json'));
  const bonsai = (reg.agents || reg).find((x) => x.slug === 'bonsai');
  // attest alone never yields the gardener's signature (consent does), so the reader is asked of the rest: the body whole, and
  // the root's, the guardian's and the shin's signatures
  const problems = [
    ...A.bodyProblems(env.body, { parent: bonsai?.fingerprint ?? null }),
    ...A.signatureProblems(env, { need: ['root', 'guardian', 'shin'] }),
  ].map((p) => p.reason);
  if (problems.length) bad.push(`core's reader refuses the keyed garden's envelope: ${problems.join(', ')}`);
  const gate = spawnSync(process.execPath, [path.join(SRC, 'skills', 'bonsai-garden-keys', 'lib', 'emit-reader.mjs'), '--check'], { encoding: 'utf8' });
  if (gate.status !== 0) bad.push(`the drift gate reads red without any change to the reader: ${(gate.stdout + gate.stderr).trim().slice(0, 100)}`);
  return [!bad.length, bad.join('; ')];
});

// ── K11 · the identicon and the X-X check ───────────────────────────────────────────────────────────────────────────────
t('K11 the identicon: every entity\'s signing fingerprint spells the ID\'s first two kanji, as the filler decodes it, in a keyed garden', async () => {
  const bad = [];
  const { pot } = await keyedGarden2();
  const locks = locksOf(pot);
  if (!locks.mark_digest) return [false, 'the planted garden is not keyed, so the row would say nothing about keyed gardens'];
  const reg = read(path.join(pot, 'agents', 'registry.json'));
  const entries = reg.agents || reg;
  const FILL = path.join(SRC, 'skills', 'bonsai-garden-portrait', 'scripts', 'fill-greeting.py');
  const code = [
    'import importlib.util, json, sys',
    'spec = importlib.util.spec_from_file_location("fg", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)',
    'print(json.dumps([m.fp_kanji(fp, 2) for fp in sys.argv[2:]]))',
  ].join('\n');
  for (const slug of Object.keys(locks.agents)) {
    const e = entries.find((x) => x.slug === slug);
    if (!e) {
      bad.push(`${slug} is not in the pot's registry`);
      continue;
    }
    if (e['fp-attests'] !== 2) bad.push(`${slug}: fp-attests is ${e['fp-attests']}, not 2`);
    const r = spawnSync('python3', ['-I', '-c', code, FILL, e.fingerprint], { encoding: 'utf8' });
    if (r.status !== 0) {
      bad.push(`the filler's decode did not run: ${r.stderr.trim().slice(-120)}`);
      continue;
    }
    const decoded = JSON.parse(r.stdout)[0];
    const id2 = [...locks.agents[slug].identity_kanji_full].slice(0, 2).join('');
    if (decoded !== id2) bad.push(`${slug}: the fingerprint decodes to ${decoded}, the ID begins ${id2}`);
    if (locks.agents[slug].identity_kanji !== id2) bad.push(`${slug}: identity_kanji is not the ID's first two`);
  }
  return [!bad.length, bad.join('; ')];
});

// ── K12 · the old gardens untouched ─────────────────────────────────────────────────────────────────────────────────────
t('K12 the old gardens untouched: an earlier planting\'s locks answer byte for byte, an edited one still fails, named', async () => {
  const bad = [];
  const NS = path.join(SRC, 'skills', 'bonsai-garden-mark', 'namespace.mjs');
  const file = path.join(TMP, 'earlier-planting-locks.json');
  fs.writeFileSync(file, `${JSON.stringify(FIXTURE.locks, null, 2)}\n`);
  const r = spawnSync(process.execPath, [NS, 'check-locks', file], { encoding: 'utf8' });
  if (r.status !== FIXTURE.check_locks.status || r.stdout !== FIXTURE.check_locks.stdout) bad.push(`an earlier planting's check-locks answers differently now: exit ${r.status}, ${JSON.stringify(r.stdout)}`);
  // one edited kanji still fails, naming it, exactly as before
  const hurt = JSON.parse(JSON.stringify(FIXTURE.locks));
  hurt.agents.ana.identity_kanji = '空空';
  fs.writeFileSync(file, `${JSON.stringify(hurt, null, 2)}\n`);
  const h = spawnSync(process.execPath, [NS, 'check-locks', file], { encoding: 'utf8' });
  if (h.status !== 1 || !/ana/.test(h.stdout)) bad.push(`an edited lock of an earlier planting: exit ${h.status}`);
  return [!bad.length, bad.join('; ')];
});
t('K12b a garden that has a namespace still refuses a second search, and writes nothing', async () => {
  const bad = [];
  const { W, pot } = await keyedGarden();
  const before = fs.readFileSync(path.join(pot, 'locked-salts.json'));
  const again = R(W, ['namespace', '--pot', pot, ...W.B], pp(PASS));
  if (again.code !== 2 || !/already carries a namespace/.test(again.stderr)) bad.push(`namespace again: exit ${again.code}, ${tail(again)}`);
  if (!fs.readFileSync(path.join(pot, 'locked-salts.json')).equals(before)) bad.push('namespace again changed the locks');
  return [!bad.length, bad.join('; ')];
});

// ── K13 · the direct CLI ────────────────────────────────────────────────────────────────────────────────────────────────
t('K13 the direct CLI: Σ on stdin only (64 hex), refused without it, no flag selects the open form', async () => {
  const NS = path.join(SRC, 'skills', 'bonsai-garden-mark', 'namespace.mjs');
  const run = (args, input) => spawnSync(process.execPath, [NS, ...args], { input, encoding: 'utf8', timeout: 60000 });
  const bad = [];
  const kj = (await lib('bonsai-garden-mark/namespace.mjs')).kanjiSet();
  const pairChars = kj[21].char + kj[70].char; // two kanji of the curated set
  const usage = (what, r, needle) => {
    const out = r.stdout + r.stderr;
    if (r.status !== 64 || (needle && !needle.test(out))) bad.push(`${what}: exit ${r.status}, ${out.trim().slice(0, 100)}`);
  };
  usage('namespace with nothing on stdin', run(['namespace', '--name', 'marta'], ''), /stdin/);
  usage('identity with nothing on stdin', run(['identity', '--slug', 'ana', '--garden', 'marta', '--pair', pairChars], ''), /stdin/);
  usage('a secret that is not hex', run(['namespace', '--name', 'marta'], `${'z'.repeat(64)}\n`), /64 hex/);
  usage('a secret of 63 hex', run(['namespace', '--name', 'marta'], `${'a'.repeat(63)}\n`), /64 hex/);
  usage('a secret of 65 hex', run(['namespace', '--name', 'marta'], `${'a'.repeat(65)}\n`), /64 hex/);
  // (no stdin here: a flag that were accepted would meet the missing secret, never the origin, so no row of this suite asks the network)
  for (const flag of ['--secret', '--plain', '--digest', '--open']) usage(`${flag}`, run(['namespace', '--name', 'marta', flag, 'x'], ''), /unknown flag/);
  const argvSecret = run(['namespace', '--name', 'marta', '--secret', 'a'.repeat(64)], '');
  if (argvSecret.status !== 64 || (argvSecret.stdout + argvSecret.stderr).includes('a'.repeat(64))) bad.push('a secret on argv was not refused, or was echoed');
  return [!bad.length, bad.join('; ')];
});

// ── K14 · cost ──────────────────────────────────────────────────────────────────────────────────────────────────────────
t('K14 cost: the draw timed open and keyed on this host, the ratio printed', async () => {
  const M = await lib('bonsai-garden-mark/namespace.mjs');
  const bad = [];
  const pairTry = [21, 70];
  const time = (secret) => {
    const t0 = process.hrtime.bigint();
    // a pair no five hits are likely for within the bound: the whole bound is hashed, a fixed amount of work
    M.attempts({ slug: 'ana', garden: 'marta', pair: pairTry, exclude: RULE, count: 5, max: 400_000, secret });
    return Number(process.hrtime.bigint() - t0) / 1e9;
  };
  time(null); // warm
  const open = Math.min(time(null), time(null));
  const keyed = Math.min(time(S1), time(S1));
  const ratio = keyed / open;
  const perHash = keyed / 400_000;
  const five = (5 * 2 ** 20 * perHash).toFixed(1);
  const ns = (() => {
    const t0 = process.hrtime.bigint();
    for (let i = 0; i < 300; i++) M.searchNamespace({ name: `garden${i}`, exclude: RULE, secret: S1 });
    const k = Number(process.hrtime.bigint() - t0) / 1e9;
    const t1 = process.hrtime.bigint();
    for (let i = 0; i < 300; i++) M.searchNamespace({ name: `garden${i}`, exclude: RULE });
    return [k, Number(process.hrtime.bigint() - t1) / 1e9];
  })();
  const note = `400,000 candidates: open ${open.toFixed(2)} s, keyed ${keyed.toFixed(2)} s, ratio ${ratio.toFixed(2)}; five attempts for a pair about ${five} s keyed; three hundred namespace searches: open ${ns[1].toFixed(2)} s, keyed ${ns[0].toFixed(2)} s, ratio ${(ns[0] / ns[1]).toFixed(2)}`;
  console.log(`    K14 ${note}`);
  if (!(ratio > 1.2 && ratio < 6)) bad.push(`the keyed draw is not about twice the open one (ratio ${ratio.toFixed(2)})`);
  return [!bad.length, `${bad.join('; ')} [${note}]`];
});
t('K14b the printed estimate covers the identity step: identity names the draw\'s cost, in seconds, on stderr, and the five stay the same', async () => {
  const bad = [];
  // the printed estimate: identity names the draw's cost, a number of seconds, before the first candidate line
  const { W, pot } = await once('k14', async () => plant('k14', 'namespace'));
  const r = R(W, ['identity', 'ana', '--pot', pot, '--pair-index', '21,70', '--candidates', ...W.B], pp(PASS));
  // on stderr, so that the five on stdout stay the same every time (the estimate is a measure, and moves with the host's load)
  const est = r.stderr.split('\n').findIndex((l) => /^draw: .*about \d+(\.\d+)? ?s/.test(l));
  if (r.code !== 0 || est < 0) bad.push(`identity printed no estimate for the draw (${tail(r)})`);
  if (/^draw:/m.test(r.stdout)) bad.push('the estimate is on stdout, so --candidates twice would differ');
  const again = R(W, ['identity', 'ana', '--pot', pot, '--pair-index', '21,70', '--candidates', ...W.B], pp(PASS));
  if (again.stdout !== r.stdout) bad.push('--candidates for a pair twice printed different fives');
  return [!bad.length, bad.join('; ')];
});

// ── run ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
if (argv.includes('--list')) {
  for (const c of cases) console.log(c.name);
  process.exit(0);
}
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;
console.log(`mode: ${REAL ? 'REAL derivation (no stand-in): every keyed-garden row is red until deriveSaltSecret is in derive-key.mjs' : 'stand-in Σ through cli() deps (not the derivation): the plumbing is watched, K1 is the derivation itself'}`);
let failed = 0;
let ran = 0;
for (const c of cases) {
  if (only && !only.some((p) => c.name === p || c.name.startsWith(`${p} `) || c.name.startsWith(`${p}-`))) continue; // K8 is K8, K8d is its own
  let ok = false;
  let why = '';
  try {
    [ok, why] = await c.fn();
  } catch (e) {
    ok = false;
    why = `threw: ${String(e.message).split('\n')[0]}`;
  }
  ran++;
  console.log(`${ok === true ? 'PASS' : 'FAIL'}  ${c.name}${why ? `  — ${why}` : ''}`);
  if (ok !== true) failed++;
}
console.log(`\n${ran - failed}/${ran} passed${failed ? ` — ${failed} FAILED` : ''}`);
if (!process.env.KEYS_TEST_TMP) fs.rmSync(TMP, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
