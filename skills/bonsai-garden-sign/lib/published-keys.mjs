// ---
// id: 01M3BS43S6NN65EPDMVBN33Y17
// ---
/**
 * published-keys.mjs — ask the published keys, never the package.
 *
 * Mori-shin's ruling, 2026-09-24, under the Aruji's steer (carried by Bonsai):
 * *"verifying core offline is out of scope"* and, with no reach to the public
 * keys, *"it should fail loudly."* The full ruling, and why, is
 * ../references/trust-anchor.md.
 *
 * SEAL v2: a v2 seal sends {format, signer, payload, signature}; the
 * site verifies the signature over those exact payload bytes and answers, signed,
 * with the payload's sha256, so an answer cannot be replayed for another seal.
 * Target, id and bytes are checked here, where the file is.
 *
 * WHAT THIS DOES
 * --------------
 * A seal's signer, body-hash and signature go to https://bon-sai.garden/verify
 * — the one public trust surface (spec-key-management-and-verify, decision #9).
 * The site holds the keys and answers for one seal at a time; it publishes no
 * roster (decision #1), so nothing here can list the kin. Its answer is signed
 * by the workshop verifier key (decision #11), and that signature is checked
 * here before a single field of the answer is believed.
 *
 * WHAT TRAVELS, AND WHAT DOES NOT
 * -------------------------------
 * No signer's key travels with this code. A key that travels with what it
 * verifies proves only that the package agrees with itself; someone who swaps
 * both passes. What travels is the site's address and the verifier key, a pin
 * on the *channel*, which vouches for no seal on its own. Beating this means
 * breaking bon-sai.garden and its TLS, or rewriting this file. Rewriting this
 * file beats every verifier that ships inside what it checks; no code can
 * defend against its own replacement, and this does not claim to.
 *
 * WHAT IT REFUSES
 * ---------------
 * Every failure is loud and none of them reads as `ok`:
 *   keys-unreachable   the site did not answer (network, timeout, non-200)
 *   answer-unsigned    the site answered ok with no response_sig
 *   answer-forged      the response_sig does not verify under the pinned key
 *   answer-malformed   the answer is not the /verify contract
 *   rejected           the site does not vouch for this seal: an unknown signer
 *                      or a bad signature, deliberately indistinguishable there
 * There is no cache, no offline mode, and no fallback to a local key.
 */

import { webcrypto, createHash } from 'node:crypto';
import { V2_FORMAT, v2Payload, v2SchemaProblem } from './seal-v2.mjs';
import { HOLDERS } from './attestation-reader.mjs';
import { siteKeys } from './ledger-sources.mjs';

export const PUBLISHED_VERIFY_URL = 'https://bon-sai.garden/verify';

/**
 * Where a garden's key list is sent (spec-gardeners-keys §10, *Sending*, 0.9.4), and where its withdrawal is. Beside the
 * verify address on purpose: this is the one file that pins the origin, and no flag, file or environment variable moves
 * either constant. `lookupFingerprint` below is the one function that takes an address as an argument (the seam the
 * later reading elsewhere needs); these two are what a send and a withdrawal use, and nothing else.
 */
export const PUBLISHED_ATTEST_URL = 'https://bon-sai.garden/attest';
export const PUBLISHED_WITHDRAW_URL = 'https://bon-sai.garden/attest/withdraw';

/**
 * The workshop verifier key: base64, raw 32 bytes. The same value the site's
 * generated keys.js exports as WORKSHOP_VERIFY_PK. It is a pin on the channel.
 * It is not a signer's key, and it cannot make a seal verify.
 */
export const WORKSHOP_VERIFY_PK = 'nC0eCKpG+TXJhDQu1eQx9YHUQ3GaCpqUAt3s7H0adj0=';

/**
 * The retry (the gardener, 2026-12-19: "Yes, add a retry"; Eisai's seat failed to start twice on one slow and one garbled
 * answer, and the same check passed minutes later). A bounded retry for the TRANSIENT only: no answer in time, a connection
 * error, HTTP 5xx or 429, and an answer that is not JSON or not the /verify contract (truncated, garbled). Three attempts in
 * all, a short backoff with jitter between them, and a wall-clock cap on the whole: no attempt is started that the cap
 * cannot hold, and each attempt's own timeout is clipped to what is left. A DEFINITIVE answer is never retried: a
 * well-formed `ok:false` (unknown signer, bad signature, withdrawn), an unsigned or forged answer, any other HTTP status, and
 * every verdict drawn after the answer (a fingerprint or payload mismatch). Fail closed: after the last attempt the status is
 * the one a single attempt would have given, and the reason names the last error and the number of attempts.
 *
 * `retry` is a parameter for the tests only (fast delays, short timeouts); like `fetchImpl` and `pinnedKey` it has no
 * environment variable, and nothing here can turn the retry into a way to believe an answer: every attempt is judged alone.
 */
export const RETRY = Object.freeze({
  attempts: 3,
  delaysMs: [500, 1500],
  jitter: 0.25,
  timeoutMs: 10000,
  capMs: 30000,
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const transientStatus = (s) => s === 429 || (s >= 500 && s <= 599);

/**
 * POST `body` to `url` and return the parsed /verify-shaped JSON, retrying the transient. `words` holds the wording of the
 * four failures (each a function), so that the two callers keep the lines they always had.
 * `bytes` is the answer as it arrived: under a key ledger that is what is judged, because decoding and parsing hide what two readers
 * would read apart (rulings R26 and R27).
 *   { json, bytes } | { status: 'keys-unreachable' | 'answer-malformed', reason }
 */
async function fetchAnswer({ url, body, fetchImpl, retry = RETRY, words }) {
  const cfg = { ...RETRY, ...retry };
  const t0 = Date.now();
  let last = null;
  let n = 0;
  for (let i = 0; i < cfg.attempts; i++) {
    if (i > 0) {
      const base = cfg.delaysMs[Math.min(i - 1, cfg.delaysMs.length - 1)] ?? 0;
      const wait = Math.max(0, Math.round(base * (1 + cfg.jitter * (Math.random() * 2 - 1))));
      if (Date.now() - t0 + wait >= cfg.capMs - 50) break; // no attempt that the cap cannot hold
      await sleep(wait);
    }
    n++;
    const left = cfg.capMs - (Date.now() - t0);
    last = await attemptOnce({ url, body, fetchImpl, timeoutMs: Math.min(cfg.timeoutMs, left), words });
    if (!last.transient) break;
  }
  if (last.json) return { json: last.json, bytes: last.bytes };
  const { status, reason } = last;
  return { status, reason: n > 1 ? `${reason} (after ${n} attempts)` : reason };
}

/** Bytes as `Response.text()` reads them: a byte order mark dropped, a bad byte replaced. Under a ledger the bytes themselves are judged. */
const asText = (bytes) => new TextDecoder().decode(bytes);

async function attemptOnce({ url, body, fetchImpl, timeoutMs, words }) {
  let resp;
  try {
    resp = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      redirect: 'error', // never followed: the address is the constant's, and a redirect would send the bytes on to a host it never named
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    return { status: 'keys-unreachable', reason: words.unreachable(err), transient: true };
  }
  if (resp.status !== 200) {
    return { status: 'keys-unreachable', reason: words.http(resp.status), transient: transientStatus(resp.status) };
  }
  let answer;
  let bytes;
  try {
    bytes = Buffer.from(await resp.arrayBuffer());
    answer = JSON.parse(asText(bytes));
  } catch {
    return { status: 'answer-malformed', reason: words.notJson(), transient: true };
  }
  if (!answer || typeof answer !== 'object' || typeof answer.ok !== 'boolean') {
    return { status: 'answer-malformed', reason: words.notContract(), transient: true };
  }
  return { json: answer, bytes };
}

/** The worker's canonical form: keys sorted, response_sig excluded. */
export function canonicalAnswer(obj) {
  const sorted = {};
  for (const k of Object.keys(obj).sort()) if (k !== 'response_sig') sorted[k] = obj[k];
  return JSON.stringify(sorted);
}

export async function answerSigHolds(answer, pinnedB64) {
  if (typeof answer.response_sig !== 'string') return false;
  try {
    const pk = await webcrypto.subtle.importKey('raw', Buffer.from(pinnedB64, 'base64'), { name: 'Ed25519' }, false, [
      'verify',
    ]);
    return await webcrypto.subtle.verify(
      'Ed25519',
      pk,
      Buffer.from(answer.response_sig, 'base64'),
      new TextEncoder().encode(canonicalAnswer(answer)),
    );
  } catch {
    return false;
  }
}

/**
 * Ask the site once and believe the answer only if it is signed by the pinned key.
 * With a key ledger in force the caller passes `believes` (verify.mjs), which gets the answer's bytes, and the keys its certificate lists decide.
 * Returns { answer } for a vouched `ok:true`, else { status, reason } — one of
 * keys-unreachable · answer-malformed · rejected · answer-unsigned · answer-forged.
 */
async function askSite(body, { fetchImpl, pinnedKey, url, retry, believes }) {
  const holds = believes ? () => believes(got.bytes) : (a) => answerSigHolds(a, pinnedKey);
  const got = await fetchAnswer({
    url,
    body,
    fetchImpl,
    retry,
    words: {
      unreachable: (err) =>
        `cannot reach the published keys at ${url} (${err.name === 'TimeoutError' ? 'timed out' : err.message}); not verified`,
      http: (st) => `the published keys at ${url} answered HTTP ${st}; not verified`,
      notJson: () => `${url} did not answer JSON; not verified`,
      notContract: () => `${url} did not answer the /verify contract; not verified`,
    },
  });
  if (!got.json) return got;
  const answer = got.json;
  if (answer.ok !== true) {
    return {
      status: 'rejected',
      reason:
        'the published keys do not vouch for this seal (unknown signer or bad signature; the site does not say which)',
    };
  }
  if (typeof answer.response_sig !== 'string') {
    return {
      status: 'answer-unsigned',
      reason: `${url} answered ok without a response_sig; an unsigned answer is not believed`,
    };
  }
  if (!(await holds(answer))) {
    return {
      status: 'answer-forged',
      reason: `the answer's response_sig does not verify under the workshop verifier key; not believed`,
    };
  }
  return { answer };
}

/**
 * Adjudicate one v1 seal against the published keys (callers retire the result).
 *
 * Same order as the local verdict (verify.mjs `adjudicate`): who signed, then
 * whether the stored fingerprint is theirs, then the hash, then the signature,
 * which the site has already checked. A seal under the wrong key reads
 * `bad-signature`, not `hash-mismatch`, exactly as before.
 *
 * `fetchImpl` and `pinnedKey` exist for the negative tests only. There is
 * deliberately no environment variable that redirects either one: an env var
 * that can move the trust anchor is a trust anchor.
 */
export async function adjudicatePublished({
  meta,
  actualHash,
  fetchImpl = fetch,
  pinnedKey = WORKSHOP_VERIFY_PK,
  url = PUBLISHED_VERIFY_URL,
  retry,
}) {
  const signer = meta.signer || '';
  const storedHash = meta['body-hash'] || '';
  const storedSig = meta.signature || '';
  const storedFp = meta.fingerprint || '';
  const say = (status, reason) => ({ status, meta, reason });

  const r = await askSite({ signer, body_hash: storedHash, signature: storedSig }, { fetchImpl, pinnedKey, url });
  if (!r.answer) return say(r.status, r.reason);
  const answer = r.answer;
  if (answer.signer !== signer) {
    return say('answer-malformed', `${url} answered for '${answer.signer}', not '${signer}'`);
  }
  meta._key_path = `published ${url}`;
  if (answer.kanji) meta._kanji = answer.kanji;
  if (storedFp && storedFp !== answer.fingerprint) return say('bad-signature');
  if (actualHash !== storedHash) return say('hash-mismatch');
  return say('ok');
}

/**
 * Seal v2: the site is asked whether the SIGNATURE holds over the exact
 * v2 payload under the signer's published key; the rest (target, id, bytes) is
 * checked locally by the caller, because only the caller holds the file.
 *
 * The request carries the payload itself, as a string, so the site verifies the
 * very bytes this verifier built and needs no second copy of the payload builder.
 * The signed answer names format, signer, fingerprint, role, and the sha256 of the
 * payload it vouched for: an answer replayed from another seal by the same signer
 * does not match (the v1 answer named only the signer, and could be replayed).
 *
 * Returns { status: 'signature-vouched', meta } or a failing verdict.
 */
export async function adjudicatePublishedV2({
  data,
  fetchImpl = fetch,
  pinnedKey = WORKSHOP_VERIFY_PK,
  url = PUBLISHED_VERIFY_URL,
  retry,
  believes,
}) {
  const meta = { ...data };
  const say = (status, reason) => ({ status, meta, reason });
  const problem = v2SchemaProblem(data);
  if (problem) return say(`bad-sidecar (${problem})`);
  const payload = v2Payload(data);
  const r = await askSite(
    { format: V2_FORMAT, signer: data.signer, payload: payload.toString('utf8'), signature: data.signature },
    { fetchImpl, pinnedKey, url, retry, believes },
  );
  if (!r.answer) return say(r.status, r.reason);
  const a = r.answer;
  if (a.format !== V2_FORMAT || a.signer !== data.signer) {
    return say(
      'answer-malformed',
      `${url} answered for ${a.format || 'v1'} '${a.signer}', not bonsaisig/2 '${data.signer}'`,
    );
  }
  if (a.payload_sha256 !== createHash('sha256').update(payload).digest('hex')) {
    return say('answer-malformed', `${url} vouched for another payload than this seal's (a replayed answer?)`);
  }
  meta._key_path = `published ${url}`;
  if (a.kanji) meta._kanji = a.kanji;
  if (a.fingerprint !== data.fingerprint)
    return say('bad-signature', "the fingerprint is not the signer's published key");
  if (a.role !== data.role)
    return say('answer-malformed', `${url} read the role as '${a.role}', the seal says '${data.role}'`);
  return say('signature-vouched');
}

// ── the call home's receipt, and the one question about a root (spec-gardeners-keys §10, 0.9.4) ──────────────────────

const RECEIPT_DAY = /^\d{4}-\d{2}-\d{2}T/;
const HEX32 = /^[0-9a-f]{32}$/;
const HEX64 = /^[0-9a-f]{64}$/;

/**
 * Believe a receipt only when it is a JSON object in the expected `format`, `ok: true`, signed under the pinned verifier
 * key (the discipline of the v2 answer: canonical JSON, response_sig excluded), and for THIS envelope: `envelope_sha256`
 * and `root_fingerprint` equal what was sent, and `sequence` too when the caller names one. The signature is checked
 * before any other field is read as true. Never throws.
 *
 * A check given nothing to check against believes nothing (Mori-shin's read of 2026-10-30, should 1): with no `format` named, or
 * no envelope expected (a 64-hex `envelopeSha256` and a 32-hex `rootFingerprint`, and a `sequence` that is a count when one is
 * named), a receipt that says nothing of either would match on two blanks. The caller's omission is its own status, not the origin's.
 *   { ok: true, receipt } | { ok: false, status, reason }
 * Under a key ledger (`trust`, as verify.mjs takes it; left out, the one this machine holds) the certificate's answer keys decide, active
 * and retired, and never a revoked one: `pinnedKey` alone no longer does. A caller hands the receipt over as
 * the bytes that came: its text no longer shows a bad byte, and the parsed object shows nothing.
 *   status: receipt-unchecked · receipt-malformed · receipt-refused · receipt-unsigned · receipt-forged · receipt-other-envelope
 */
export async function adjudicateReceipt({ text, expect, format, pinnedKey = WORKSHOP_VERIFY_PK, trust }) {
  const no = (status, reason) => ({ ok: false, status, reason });
  if (typeof format !== 'string' || !format)
    return no('receipt-unchecked', 'no receipt format was named to check against; nothing is believed');
  if (
    !expect ||
    typeof expect !== 'object' ||
    typeof expect.envelopeSha256 !== 'string' ||
    !HEX64.test(expect.envelopeSha256) ||
    typeof expect.rootFingerprint !== 'string' ||
    !HEX32.test(expect.rootFingerprint) ||
    ('sequence' in expect && !(Number.isSafeInteger(expect.sequence) && expect.sequence >= 1))
  )
    return no('receipt-unchecked', 'no envelope was named to check the receipt against; nothing is believed');
  let r;
  try {
    if (text instanceof Uint8Array) r = JSON.parse(asText(text));
    else r = typeof text === 'string' ? JSON.parse(text) : text;
  } catch {
    return no('receipt-malformed', 'the origin did not answer JSON; not believed');
  }
  if (!r || typeof r !== 'object' || Array.isArray(r))
    return no('receipt-malformed', 'the origin did not answer a receipt; not believed');
  if (r.format !== format) return no('receipt-malformed', `the answer is not a ${format} receipt; not believed`);
  if (r.ok !== true) return no('receipt-refused', 'the origin did not take it (it says no more than that)');
  if (typeof r.response_sig !== 'string')
    return no('receipt-unsigned', 'the receipt carries no signature; an unsigned receipt is not believed');
  const forged = no(
    'receipt-forged',
    "the receipt's signature does not verify under the workshop verifier key; not believed",
  );
  const listed = await siteKeys('receipt', { trust, pinnedKey });
  if (listed?.stop) return no('receipt-unchecked', `${listed.stop.reason}; not believed`);
  if (listed) {
    if (!listed.believes(text)) return forged;
  } else {
    if (!(await answerSigHolds(r, pinnedKey))) return forged;
  }
  if (
    r.envelope_sha256 !== expect?.envelopeSha256 ||
    r.root_fingerprint !== expect?.rootFingerprint ||
    ('sequence' in (expect || {}) && r.sequence !== expect.sequence)
  )
    return no('receipt-other-envelope', 'the receipt is for another envelope than the one sent; not believed');
  if (typeof r.received_at !== 'string' || !RECEIPT_DAY.test(r.received_at))
    return no('receipt-malformed', 'the receipt carries no arrival time; not believed');
  return { ok: true, receipt: r };
}

// What no answer about a list may carry (A49): the end date, the day it was made, the garden's ULID (`garden`: its first ten characters are
// the planting day, and a ULID is not a day by shape, so the day check below cannot see it: the key is named), and any day by another name.
// Read at the top of an answer and inside `relayed` alike (1.5.4: the top of an answer was not read for `garden`, and a signed relayed or
// lapsed one that carried it was believed). The two days an answer does hold are not about the list: the verifier's own issue time and
// the asker's echo of its own timestamp.
const DATE_KEYS = ['until', 'expires', 'created', 'garden'];
const NOT_ABOUT_THE_LIST = new Set(['verified_at', 'timestamp', 'response_sig']);
// A26 (0.9.7): the five things a relayed answer says of a garden, and nothing beside them. `garden`, the garden's ULID, is out (it is the
// planting day); `holder` is in (his Q13): what the garden lists the key as, one of core's HOLDERS and nothing else.
const RELAYED_KEYS = new Set(['root', 'namespace', 'custody', 'lab-preview', 'holder']);
const DAY_LIKE = /\d{4}-\d{2}-\d{2}/;

/** A day, a timestamp or an epoch anywhere in a value, by shape: the property A49 holds, whatever the key is called. */
function hasDay(answer) {
  const left = [answer]; // a list and no call to itself: nobody has signed the answer yet, and one nested deeply enough would stop the program (R36)
  while (left.length) {
    const v = left.pop();
    if (typeof v === 'string' ? DAY_LIKE.test(v) : typeof v === 'number' && Number.isFinite(v) && Math.abs(v) >= 1e9) return true;
    if (Array.isArray(v)) for (const x of v) left.push(x);
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (!NOT_ABOUT_THE_LIST.has(k)) left.push(x);
  }
  return false;
}

/**
 * Ask the origin one question about one root: is this fingerprint's key list standing? `POST {fingerprint}` and nothing
 * else (the person's card number never travels, spec §10). `url` is an ARGUMENT whose default is the pinned constant:
 * the one seam the later reading elsewhere needs. The default is moved by no flag, file or environment variable; an
 * address a caller's own hand passes for one call is not that switch (Mori-shin names it for the gardener's word).
 *
 * The fingerprint is 32 lowercase hex or nothing is posted (`bad-fingerprint`): a question that cannot be one is not sent.
 * The answer carries no date about the list, and none is read: an answer that has `until`, `expires`, `created` or `garden` (the
 * planting day, at the top of the answer as inside `relayed`), any key of
 * `relayed` beyond the five, any day or epoch by shape, or `lapsed` as anything but `true`, is the miss (the page's reader
 * holds the same rule, A49). So is one whose `relayed.holder` is absent, not a string or none of core's HOLDERS (0.9.7, A61: never
 * guessed), one with a `kind` beside `relayed` (A60: the origin's frames are for its own kin), one with a `holder` outside
 * `relayed`, and a lapsed one that carries `relayed`: a reader that dropped a stray key would keep the page clean and hide the leak.
 * Under a key ledger (`trust`, as for a receipt) only an active answer key of the certificate is believed, and with a ledger that may not be
 * believed nothing is sent.
 * `ok: true` beside `lapsed: true` is no answer the origin gives: malformed. A relayed or lapsed
 * answer is believed only when signed under the pinned key, it echoes the `fingerprint` asked (so that a signed answer cannot
 * be carried to another question), and a relayed one is for the root asked.
 *   { status: 'relayed', answer } · { status: 'lapsed' } · { status: 'miss' } · { status: 'bad-fingerprint', reason } ·
 *   { status: 'keys-unreachable' | 'answer-malformed' | 'answer-unsigned' | 'answer-forged' | 'answer-unchecked', reason }
 */
export async function lookupFingerprint({
  fingerprint,
  fetchImpl = fetch,
  pinnedKey = WORKSHOP_VERIFY_PK,
  trust,
  url = PUBLISHED_VERIFY_URL,
  retry,
}) {
  if (typeof fingerprint !== 'string' || !HEX32.test(fingerprint))
    return { status: 'bad-fingerprint', reason: 'the fingerprint asked is not 32 lowercase hex; nothing was sent' };
  const listed = await siteKeys('answer', { trust, pinnedKey });
  if (listed?.stop) return { status: 'answer-unchecked', reason: `${listed.stop.reason}; nothing was sent` };
  const got = await fetchAnswer({
    url,
    body: { fingerprint },
    fetchImpl,
    retry,
    words: {
      unreachable: (err) =>
        `cannot reach ${url} (${err?.name === 'TimeoutError' ? 'timed out' : String(err?.message || err).split('\n')[0]})`,
      http: (st) => `${url} answered HTTP ${st}`,
      notJson: () => `${url} did not answer JSON`,
      notContract: () => `${url} did not answer the /verify contract`,
    },
  });
  if (!got.json) return got;
  const a = got.json;
  const dated = (o) => o && typeof o === 'object' && DATE_KEYS.some((k) => k in o);
  const rel = a.relayed;
  const extra = rel && typeof rel === 'object' && Object.keys(rel).some((k) => !RELAYED_KEYS.has(k));
  // the miss, and every answer the rule above draws as the miss: nothing in it is believed or read
  if (dated(a) || dated(rel) || extra || hasDay(a) || ('lapsed' in a && a.lapsed !== true)) return { status: 'miss' };
  // 0.9.7 (A60, A61): what the garden lists the key as is one of core's closed set, said inside `relayed`; absent or any other word is not
  // a thing to guess. A `kind` beside `relayed` is the origin's own frame on another garden's key, a `holder` outside `relayed` is the same
  // word said where a page would not look for it, and a lapsed answer says nothing of the body: each is the miss, none is dropped.
  const holderBad = rel && typeof rel === 'object' && !HOLDERS.includes(rel.holder);
  const strayAbout = 'holder' in a || (a.relayed !== undefined && 'kind' in a) || (a.lapsed === true && 'relayed' in a);
  if (holderBad || strayAbout) return { status: 'miss' };
  if (a.ok === true && a.lapsed === true)
    return { status: 'answer-malformed', reason: `${url} answered ok and lapsed at once; no such answer is given` };
  if (a.ok !== true && a.lapsed !== true) return { status: 'miss' };
  if (typeof a.response_sig !== 'string')
    return {
      status: 'answer-unsigned',
      reason: `${url} answered without a response_sig; an unsigned answer is not believed`,
    };
  if (!(listed ? listed.believes(got.bytes) : await answerSigHolds(a, pinnedKey)))
    return {
      status: 'answer-forged',
      reason: "the answer's response_sig does not verify under the workshop verifier key; not believed",
    };
  if (a.fingerprint !== fingerprint)
    return {
      status: 'answer-malformed',
      reason: `${url} answered for another fingerprint than the one asked (a signed answer carried to another question?)`,
    };
  if (a.lapsed === true) return { status: 'lapsed' };
  if (!a.relayed || typeof a.relayed !== 'object' || a.relayed.root !== fingerprint)
    return {
      status: 'answer-malformed',
      reason: `${url} answered something that is not a relayed key list for this root`,
    };
  return { status: 'relayed', answer: a };
}
