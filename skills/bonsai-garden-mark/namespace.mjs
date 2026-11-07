// ---
// id: 01M498HCC3GPN0RC0VD0Y8Z90J
// title: A garden's namespace and an entity's plain mark, searched against the shipped reserved rule
// type: script
// tended-by: baisai
// created: 2026-10-06
// updated: 2026-10-31
// ---
//
// namespace.mjs — the two mark searches the gardener's keys need (spec-gardeners-keys.md §6, §7.1),
// and the check that a pot's locks were searched, not typed (§7, last line).
//
//   printf %s <Σ, 64 hex> | node namespace.mjs namespace --name <romaji>
//   printf %s <Σ, 64 hex> | node namespace.mjs identity  --slug <slug> --garden <romaji> --pair 〇〇
//   node namespace.mjs check-locks <pot>/locked-salts.json
//
// Pure: a digest of a salt string, read as engine.js reads it (10 bits per kanji, MSB first). The digest is the
// garden's: HMAC-SHA256(Σ, salt string) for a garden planted from spec 6.7 on, whose locks say mark_digest
// "hmac-sha256/1"; a bare SHA-256 of the string for every garden before it (and for the origin), which is what every
// function here does when its `secret` is null. Σ is the garden's salt secret (32 bytes, derived from its master salt by
// derive-key.mjs `deriveSaltSecret`, never stored); this file never derives it and never keeps it: the library functions
// take it as an argument, the direct verbs take it on stdin only, and nothing here reads custody. The signing salt, which
// needs the master salt and takes no part in a mark, is searched by bonsai-garden-keys (lib/search-signing.mjs).
//
// The namespace: base `<romaji>#<n>`, the third kanji fixed at 庭 (index 322), the first two free
// and NOT matching the reserved rule. About a thousand tries. The variant spec §6.1 asks of
// vanity-three.mjs is this file: vanity-three writes into core by default and runs workers for a
// 30-bit search; this one is 10 bits plus the rule, and writes nothing.
//
// The reserved set is an INPUT, never built here, and there is exactly one: the shipped
// reserved-marks.json beside this file, read by reserved-marks.mjs `loadReservedSet`, which checks
// its seal's hash and believes it only on bon-sai.garden's signed answer (spec §6.4). There is no
// flag that names another file (--exclude left with 0.2.0 of the spec: a flag that names the rule's
// file can name a weaker one). The searches below take the rule as an argument, so the suites call
// them on planted rules; a stranger's run cannot. Unreachable halts (3). A search without the
// reserved set is the one thing this file will not do.

import { createHash, createHmac } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { slice } from './engine.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SET_FILE = 'kanji-1024-v1.2.json';
export const NIWA = 322; // 庭, courtyard, garden: every new garden's third kanji
// Spec §6.1 (0.5.0): 盆 is never a first shown kanji for any entity, in any garden. The reserved rule lets 盆
// through with a second outside B, and the verifier answers look-alike to any 盆-first mark on a key other
// than the origin's. Beside the rule, not in reserved-marks.json; the search is the only place it acts, so
// the origin's own 盆才守神, which was never searched for, is untouched.
export const BON = '盆';
export const GUARDIAN = 'bonsai-shin'; // the one slug whose pair is drawn, never chosen (spec §7.1)
export const bonFirst = (pair) =>
  chars(pair)[0] === BON
    ? `${BON} is never a first shown kanji: it is the origin's, and the verifier answers look-alike to a ${BON}-first mark on any other key`
    : null;
const SLUG_RE = /^[a-z0-9][a-z0-9-]*$/;
const NAME_RE = /^[a-z][a-z0-9-]{1,30}$/;

let _set = null;
export function kanjiSet() {
  if (!_set) _set = JSON.parse(fs.readFileSync(path.join(HERE, SET_FILE), 'utf8')).kanji;
  return _set;
}
export const chars = (idx) => idx.map((i) => kanjiSet()[i].char).join('');

// ── the digest a mark is read from (spec 6.7) ────────────────────────────────────────────────────────────────

/** The one lock form a garden planted from spec 6.7 on carries, once, at the top of its locked-salts.json. */
export const MARK_DIGEST_KEYED = 'hmac-sha256/1';
/** Keys no lock may carry: the secret is derived and kept nowhere, so a lock that names one is refused. */
const SECRET_KEYS = ['secret', 'salt_secret', 'sigma'];

/** `secret`: a 32-byte Buffer (a garden's Σ), or null for the open digest. Anything else is refused, never read as open. */
function secretOf(secret) {
  if (secret === null || secret === undefined) return null;
  if (Buffer.isBuffer(secret) && secret.length === 32) return secret;
  throw Object.assign(new Error('the salt secret is 32 bytes (a Buffer), or null for an open garden'), { code: 'BAD_SECRET' });
}

/** The 32-byte digest of a salt string: HMAC-SHA256(Σ, string) with a secret, SHA-256(string) without one. */
export function markDigest(str, secret = null) {
  const key = secretOf(secret);
  return key
    ? createHmac('sha256', key).update(str, 'utf8').digest()
    : createHash('sha256').update(str, 'utf8').digest();
}

/**
 * markDigest for many strings that share a prefix, the prefix absorbed once: returns (suffix) => digest of prefix + suffix.
 * With a secret the HMAC is done by hand, its two pad blocks absorbed once and copied per candidate (about two hash
 * compressions where an open mark costs one); the pads are zeroed at once. Equal to markDigest(prefix + suffix, secret).
 */
function digesterFor(prefix, secret) {
  const key = secretOf(secret);
  if (!key) {
    const h0 = createHash('sha256').update(prefix, 'utf8');
    return (suffix) => h0.copy().update(suffix, 'utf8').digest();
  }
  const ipad = Buffer.alloc(64, 0x36);
  const opad = Buffer.alloc(64, 0x5c);
  for (let i = 0; i < key.length; i++) {
    ipad[i] ^= key[i];
    opad[i] ^= key[i];
  }
  const inner0 = createHash('sha256').update(ipad).update(prefix, 'utf8');
  const outer0 = createHash('sha256').update(opad);
  ipad.fill(0);
  opad.fill(0);
  return (suffix) => outer0.copy().update(inner0.copy().update(suffix, 'utf8').digest()).digest();
}

/**
 * Digests per second this host gives a mark under `secret` (open when null), measured over `n` candidates, for the
 * estimate a draw prints before it starts (spec 6.7, R2: the printed estimate covers the identity step, the draw as well
 * as the signing search). A measure, not a promise: the machine's load moves it.
 */
export function markRate(secret = null, n = 20_000) {
  const digest = digesterFor('rate@probe-id#', secret);
  let sink = 0;
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < n; i++) sink ^= digest(String(i))[0];
  const dt = Number(process.hrtime.bigint() - t0) / 1e9;
  return sink >= 0 ? n / Math.max(dt, 1e-6) : 0;
}

/** The three indices a salt string's mark carries, through the garden's digest (open when `secret` is null). */
export function indicesOf(str, secret = null) {
  return slice(markDigest(str, secret));
}

/** '〇〇' → [a, b], or throws naming the kanji the set does not hold. */
export function pairOf(text) {
  const cs = [...String(text || '')];
  if (cs.length !== 2)
    throw Object.assign(new Error(`a pair is two kanji, not ${JSON.stringify(text)}`), { code: 'BAD_PAIR' });
  return cs.map((c) => {
    const k = kanjiSet().find((x) => x.char === c);
    if (!k) throw Object.assign(new Error(`${c} is not in the curated set (${SET_FILE})`), { code: 'BAD_PAIR' });
    return k.index;
  });
}

/** Iterate nonces over `<base>#<n>` with the prefix absorbed once. */
function* nonces(base, max, secret = null) {
  const digest = digesterFor(`${base}#`, secret);
  for (let n = 0; n < max; n++) yield [n, slice(digest(String(n)))];
}

/** Spec §6.1: `<romaji>#<n>` until the third kanji is 庭 and the three are not reserved (read through the garden's digest, §6.7). */
export function searchNamespace({ name, exclude, max = 10_000_000, secret = null }) {
  if (!NAME_RE.test(name || ''))
    throw Object.assign(new Error(`the garden's name is not ^[a-z][a-z0-9-]{1,30}$`), { code: 'BAD_NAME' });
  if (!exclude || typeof exclude.reserved !== 'function' || !exclude.size)
    throw Object.assign(new Error('no reserved set'), { code: 'NO_EXCLUSION' });
  for (const [n, idx] of nonces(name, max, secret)) {
    if (idx[2] === NIWA && !exclude.reserved(idx)) {
      return { salt: `${name}#${n}`, indices: idx, kanji: chars(idx), nonce: n };
    }
  }
  return null;
}

/** Spec §7.1: `<slug>@<romaji>-id#<n>` until the mark's first two kanji are the chosen pair. */
export function searchIdentity({ slug, garden, pair, exclude, max = 60_000_000, secret = null }) {
  if (!SLUG_RE.test(slug || ''))
    throw Object.assign(new Error(`the slug is not ^[a-z0-9][a-z0-9-]*$`), { code: 'BAD_SLUG' });
  if (!exclude || typeof exclude.reserved !== 'function' || !exclude.size)
    throw Object.assign(new Error('no reserved set'), { code: 'NO_EXCLUSION' });
  const why = exclude.reserved(pair);
  if (why) {
    throw Object.assign(new Error(`${chars(pair)}: ${why}, in the first namespace; choose another`), {
      code: 'RESERVED',
    });
  }
  const bon = bonFirst(pair);
  if (bon) throw Object.assign(new Error(`${chars(pair)}: ${bon}; choose another`), { code: 'BON_FIRST' });
  const base = `${slug}@${garden}-id`;
  for (const [n, idx] of nonces(base, max, secret)) {
    if (idx[0] === pair[0] && idx[1] === pair[1])
      return { salt: `${base}#${n}`, indices: idx, kanji: chars(pair), nonce: n };
  }
  return null;
}

/** Four ten-bit indices from a 32-byte digest, most significant bit first: the slicing vanity-four uses (spec §7.3). */
function fourOf(d) {
  const out = [];
  for (let k = 0; k < 4; k++) {
    let v = 0;
    for (let b = k * 10; b < k * 10 + 10; b++) v = (v << 1) | ((d[b >> 3] >> (7 - (b & 7))) & 1);
    out.push(v);
  }
  return out;
}

/** An entity's four indices from its identity salt's digest (the garden's, §6.7; open when `secret` is null). */
export function indices4(str, secret = null) {
  return fourOf(markDigest(str, secret));
}

/** §7.3: the third and fourth kanji are random but never 〇 (the wildcard, the origin's tail), and the third is never 庭. */
export const tailOk = (idx) => idx[2] !== 0 && idx[3] !== 0 && idx[2] !== NIWA;

/**
 * Spec §7.3 and §7.1: the first `count` candidate identity salts, in order. An attempt is one four-kanji ID.
 * With `pair` (the gardener's and the companion's, already validated): each attempt spells that pair, and its own
 * two random kanji follow. Without it (the guardian): the pair is DRAWN, a candidate only if the reserved rule
 * lets it by, it is not 盆-first, not taken by another entity, and not the namespace's own first two. A candidate
 * that fails is skipped and never counts. Deterministic: the salt strings are public, the digest they are read through is
 * the garden's own (§6.7: the same garden draws the same five every time, and no other garden draws them); with a null
 * secret, the open draw of every garden before it. No custody here: the caller hands Σ in.
 */
export function attempts({
  slug,
  garden,
  pair = null,
  exclude,
  taken = [],
  nsFirstTwo = null,
  count = 5,
  max = 60_000_000,
  secret = null,
}) {
  if (!SLUG_RE.test(slug || ''))
    throw Object.assign(new Error(`the slug is not ^[a-z0-9][a-z0-9-]*$`), { code: 'BAD_SLUG' });
  if (!exclude || typeof exclude.reserved !== 'function' || !exclude.size)
    throw Object.assign(new Error('no reserved set'), { code: 'NO_EXCLUSION' });
  const base = `${slug}@${garden}-id`;
  const digest = digesterFor(`${base}#`, secret);
  const takenS = new Set(taken.map((t) => t.join()));
  const out = [];
  for (let n = 0; n < max && out.length < count; n++) {
    const idx = fourOf(digest(String(n)));
    if (!tailOk(idx)) continue;
    const p = [idx[0], idx[1]];
    if (pair) {
      if (p[0] !== pair[0] || p[1] !== pair[1]) continue;
    } else {
      if (exclude.reserved(p) || bonFirst(p)) continue;
      if (takenS.has(p.join())) continue;
      if (nsFirstTwo && p[0] === nsFirstTwo[0] && p[1] === nsFirstTwo[1]) continue;
    }
    out.push({ n: out.length + 1, salt: `${base}#${n}`, nonce: n, indices: idx, pair: p, kanji: chars(idx) });
  }
  return out;
}

/**
 * The form a pot's locks are in (spec §6.7, one form per garden): 'keyed' when the file carries `mark_digest:
 * "hmac-sha256/1"` once, at the top; 'open' when it carries none, which is what every lock before §6.7 is. Throws
 * (code LOCK_FORM), naming what is wrong, for an unknown value, a value that is not a string, a form on the namespace
 * or on an entity (a mix: a keyed entity in an open garden would be two masters of one fact), and a key named for a
 * secret anywhere in the file (the secret is derived and kept nowhere, so no lock may hold one).
 */
export function lockForm(locks) {
  const bad = (why) => Object.assign(new Error(why), { code: 'LOCK_FORM' });
  const obj = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
  const top = obj(locks) ? locks : {};
  const secretKeyIn = (o, where) => {
    if (!obj(o)) return;
    for (const k of Object.keys(o))
      if (SECRET_KEYS.includes(k.toLowerCase())) throw bad(`${where} carries a key named ${k}: a lock holds no secret (spec 6.7)`);
  };
  secretKeyIn(top, 'locked-salts.json');
  secretKeyIn(top._garden, '_garden');
  for (const [slug, e] of Object.entries(obj(top.agents) ? top.agents : {})) secretKeyIn(e, slug);
  const own = (o, k) => obj(o) && Object.hasOwn(o, k);
  if (own(top._garden, 'mark_digest'))
    throw bad('_garden carries a mark_digest of its own: a mixed file; the form is once, at the top, one per garden');
  for (const [slug, e] of Object.entries(obj(top.agents) ? top.agents : {}))
    if (own(e, 'mark_digest')) throw bad(`${slug} carries a mark_digest of its own: a mixed file; the form is once, at the top, one per garden`);
  if (!own(top, 'mark_digest')) return 'open';
  if (typeof top.mark_digest !== 'string') throw bad(`mark_digest is not a string (${JSON.stringify(top.mark_digest)})`);
  if (top.mark_digest !== MARK_DIGEST_KEYED)
    throw bad(`mark_digest ${JSON.stringify(top.mark_digest)} is not a form this build knows (${MARK_DIGEST_KEYED})`);
  return 'keyed';
}

/**
 * Re-derive every mark in a pot's locked-salts.json from its salt. A lock that was typed, or
 * edited after the search, disagrees with its own salt here. Returns the problems found.
 *
 * A keyed file (§6.7) needs the garden's secret: without `secret` this throws KEYED_NEEDS_SECRET (the CLI says "not
 * checked" and exits 3, never "every lock re-derives"); `keys check-locks` reads custody and passes it. An open file is
 * re-derived with none, and is refused a secret (a keyed check of an open garden would be a second form). A form that
 * is wrong is LOCK_FORM (see lockForm).
 */
export function checkLocks(locks, { exclude = null, secret = null } = {}) {
  const form = lockForm(locks);
  if (form === 'keyed' && !secret)
    throw Object.assign(new Error("not checked: keyed locks need the garden's secret (keys check-locks)"), { code: 'KEYED_NEEDS_SECRET', exit: 3 });
  if (form === 'open' && secret)
    throw Object.assign(new Error('these locks are open: they are re-derived without a secret, and a secret was given'), { code: 'OPEN_GIVEN_SECRET' });
  const key = form === 'keyed' ? secretOf(secret) : null;
  const problems = [];
  const g = locks?._garden;
  if (g) {
    const idx = indicesOf(g.salt || '', key);
    if (!g.salt || g.salt.split('#')[0] !== g.name)
      problems.push(`_garden: salt ${JSON.stringify(g.salt)} is not <name>#<n>`);
    if (idx[2] !== NIWA) problems.push(`_garden: ${g.salt} does not end in 庭`);
    if (JSON.stringify(idx) !== JSON.stringify(g.indices) || chars(idx) !== g.kanji) {
      problems.push(
        `_garden: ${g.salt} renders ${chars(idx)} ${JSON.stringify(idx)}, the lock says ${g.kanji} ${JSON.stringify(g.indices)}`,
      );
    }
  }
  for (const [slug, e] of Object.entries(locks?.agents || {})) {
    const want = `${slug}@${g ? g.name : '?'}-id#`;
    if (!e.identity_salt?.startsWith(want))
      problems.push(`${slug}: identity salt ${JSON.stringify(e.identity_salt)} is not ${want}<n>`);
    if (e.signing_salt && !e.signing_salt.startsWith(`${slug}@${g ? g.name : '?'}-sign#`))
      problems.push(`${slug}: signing salt is not in this garden's namespace`);
    const idx = indicesOf(e.identity_salt || '', key).slice(0, 2);
    if (JSON.stringify(idx) !== JSON.stringify(e.identity_pair) || chars(idx) !== e.identity_kanji) {
      problems.push(`${slug}: ${e.identity_salt} renders ${chars(idx)}, the lock says ${e.identity_kanji}`);
    }
    // §7.3, §7.1: what the draw would have refused is refused here too, so a typed lock is not believed
    const four = indices4(e.identity_salt || '', key);
    if (e.identity_kanji_full !== undefined && chars(four) !== e.identity_kanji_full) {
      problems.push(`${slug}: ${e.identity_salt} renders ${chars(four)}, the lock says ${e.identity_kanji_full}`);
    }
    if (
      e.picked !== undefined &&
      e.picked !== 'default' &&
      !(Number.isInteger(e.picked) && e.picked >= 1 && e.picked <= 5)
    ) {
      problems.push(`${slug}: picked ${JSON.stringify(e.picked)} is not an attempt (1 to 5) or default`);
    }
    if (!tailOk(four))
      problems.push(
        `${slug}: ${chars(four)} has 〇 in its last two or 庭 third; the draw skips it, so it was never an attempt`,
      );
    if (slug === GUARDIAN) {
      if (e.picked === undefined)
        problems.push(`${slug}: no picked record; the guardian's ID is drawn and picked, never typed (spec §7.1)`);
      const why = bonFirst(four.slice(0, 2));
      if (why) problems.push(`${slug}: ${chars(four.slice(0, 2))}: ${why}`);
      if (g?.indices && four[0] === g.indices[0] && four[1] === g.indices[1])
        problems.push(`${slug}: ${chars(four.slice(0, 2))} is the namespace's own first two`);
      if (exclude) {
        const r = exclude.reserved(four.slice(0, 2));
        if (r) problems.push(`${slug}: ${chars(four.slice(0, 2))}: ${r}`);
      }
    }
  }
  return problems;
}

// ── CLI ──────────────────────────────────────────────────────────────────────

function opts(a) {
  const o = {};
  for (let i = 0; i < a.length; i++) {
    if (!a[i].startsWith('--')) continue;
    const k = a[i].slice(2);
    if (k === 'exclude')
      throw Object.assign(
        new Error(
          "--exclude is gone: the reserved set is the shipped, sealed reserved-marks.json, believed on bon-sai.garden's word (spec §6.4)",
        ),
        { code: 'USAGE' },
      );
    if (!['name', 'slug', 'garden', 'pair'].includes(k))
      throw Object.assign(new Error(`unknown flag --${k}`), { code: 'USAGE' });
    o[k] = a[++i];
  }
  return o;
}

/**
 * The salt secret, from text read off stdin: 64 hex characters, one per line at most, never a flag (a flag is argv, and
 * argv is in every process listing). USAGE, naming the stdin form, when there is none or it is not 64 hex.
 */
export function parseSecretHex(text) {
  const usage = (m) => Object.assign(new Error(m), { code: 'USAGE' });
  const t = String(text ?? '').trim();
  if (!t)
    throw usage('the garden\'s salt secret goes on stdin, 64 hex characters, never a flag: printf %s <64 hex> | node namespace.mjs <verb> ...');
  if (!/^[0-9a-fA-F]{64}$/.test(t)) throw usage('the garden\'s salt secret is 64 hex characters on stdin (32 bytes)');
  return Buffer.from(t, 'hex');
}
function secretFromStdin() {
  if (process.stdin.isTTY) return parseSecretHex('');
  let text = '';
  try {
    text = fs.readFileSync(0, 'utf8');
  } catch {
    text = '';
  }
  return parseSecretHex(text);
}

async function shippedRule() {
  const { loadReservedSet } = await import('./reserved-marks.mjs');
  return loadReservedSet(); // the shipped file, its seal, the origin's word; nothing else
}

const direct = (() => {
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();
const USAGE =
  'usage: (Σ, 64 hex, on stdin) namespace.mjs namespace --name <romaji> | identity --slug <slug> --garden <romaji> --pair 〇〇 | check-locks <pot>/locked-salts.json';
// not top-level await: reserved-marks.mjs imports this file, and a module mid-evaluation cannot wait on it
async function cli() {
  const [verb, ...rest] = process.argv.slice(2);
  if (verb === '--help' || verb === '-h') {
    console.log(`${USAGE}  (see the header of this file)`);
    process.exit(0);
  }
  try {
    if (verb === 'check-locks') {
      let p;
      try {
        p = checkLocks(JSON.parse(fs.readFileSync(rest[0], 'utf8')));
      } catch (e) {
        // a keyed file needs the garden's secret, which this verb has not: it says so and exits 3, never "every lock re-derives"
        if (e.code === 'KEYED_NEEDS_SECRET') {
          console.log(e.message);
          process.exit(3);
        }
        if (e.code === 'LOCK_FORM') {
          console.log(`FAIL — ${e.message}`);
          process.exit(1);
        }
        throw e;
      }
      for (const x of p) console.log(`  ✗ ${x}`);
      console.log(
        p.length ? `FAIL — ${p.length} lock(s) disagree with their salts` : 'every lock re-derives from its salt',
      );
      process.exit(p.length ? 1 : 0);
    }
    const o = opts(rest);
    if (verb === 'namespace' || verb === 'identity') {
      // spec §6.7: a direct search is always the garden's own, so it needs Σ, on stdin, and no flag selects the open form
      const pair = verb === 'identity' ? pairOf(o.pair) : null;
      const secret = secretFromStdin();
      try {
        markDigest('', secret); // a secret of the wrong size is refused here, before the origin is asked anything
        const exclude = await shippedRule();
        if (verb === 'namespace') {
          const r = searchNamespace({ name: o.name, exclude, secret });
          console.log(
            r ? `${r.kanji}  ${r.salt}  ${JSON.stringify(r.indices)}` : 'no namespace found within the search bound',
          );
          process.exit(r ? 0 : 2);
        }
        const r = searchIdentity({ slug: o.slug, garden: o.garden, pair, exclude, secret });
        console.log(r ? `${r.kanji}  ${r.salt}` : 'no salt found within the search bound');
        process.exit(r ? 0 : 2);
      } finally {
        secret.fill(0);
      }
    }
    console.error(`${USAGE}  (see the header)`);
    process.exit(64);
  } catch (e) {
    const usage = e.code === 'USAGE' || e.code === 'BAD_PAIR' || e.code === 'BAD_SLUG' || e.code === 'BAD_NAME';
    console.error(`${usage ? 'usage' : e.exit === 3 ? 'halt' : 'refused'}: ${e.message}`);
    process.exit(usage ? 64 : e.exit === 3 ? 3 : 2);
  }
}
if (direct) cli();
