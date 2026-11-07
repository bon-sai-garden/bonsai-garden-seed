// ---
// id: 01M498HDB7Y03D801KWN24NFXE
// title: The call home's one HTTP POST, and the question that asks the origin one thing about one root
// type: script
// tended-by: baisai
// created: 2026-10-06
// updated: 2026-10-30
// ---
//
// call-home.mjs — spec-gardeners-keys.md 0.9.4 §10, *Sending*. The envelope is fixed by lib/attestation.mjs; this file
// is the wire. It holds no address of its own: the one file that pins the origin is bonsai-garden-sign's
// published-keys.mjs (PUBLISHED_ATTEST_URL), and nothing here, no flag, no file and no environment variable, moves it.
//
//   httpPost(url, bytes, opts)     ONE attempt: POST, `Content-Type: application/json` and no other header, the bytes as
//                                  given and nothing beside them, a 20-second timeout, no retry. It returns
//                                  { ok, status, text } or { ok: false, why }; it believes nothing it is told.
//   sendEnvelope(bytes, expect)    the POST to PUBLISHED_ATTEST_URL, then the receipt's adjudicator (published-keys.mjs):
//                                  { ok: true, receipt, text } or { ok: false, why } where nothing was believed
//   sendWithdrawal(bytes, expect)  the same, to PUBLISHED_WITHDRAW_URL, for bonsai-garden-withdrawal/1
//
// `fetchImpl` and `pinnedKey` exist for a caller in process (the suites' fake door), as in published-keys.mjs: there is
// deliberately no environment variable that redirects either one.

import {
  PUBLISHED_ATTEST_URL,
  PUBLISHED_WITHDRAW_URL,
  WORKSHOP_VERIFY_PK,
  adjudicateReceipt,
} from '../../bonsai-garden-sign/lib/published-keys.mjs';

export const TIMEOUT_MS = 20000;

/** One POST of `bytes` (a Buffer: the file's exact bytes) and nothing else; no retry. */
export async function httpPost(url, bytes, { fetchImpl = fetch, timeoutMs = TIMEOUT_MS } = {}) {
  let resp;
  try {
    resp = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: bytes,
      // the bytes go to the address the constant names and to no other: a 307 or a 308 would send them, whole, to a host it never
      // named (a 301 would turn them into a GET); a redirect is an error here, never followed (the P7 read, should 1)
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const timedOut = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    const redirected = /redirect/i.test(String(err?.cause?.message ?? err?.message ?? ''));
    return {
      ok: false,
      why: timedOut
        ? `no answer within ${timeoutMs / 1000} seconds`
        : redirected
          ? `${url} answered with a redirect, which a call home never follows; nothing was sent on`
          : `cannot reach ${url} (${String(err?.message || err).split('\n')[0]})`,
    };
  }
  let text = '';
  try {
    text = await resp.text();
  } catch {
    return { ok: false, why: `${url} answered HTTP ${resp.status} and the answer could not be read` };
  }
  if (resp.status !== 200) {
    // a refusal at the door is one byte-identical {ok:false} and says no more; so does this
    return { ok: false, status: resp.status, why: `${url} answered HTTP ${resp.status}${resp.status === 400 ? ' (the door refused it, and says no more than that)' : ''}` };
  }
  return { ok: true, status: 200, text };
}

async function post(url, bytes, expect, { fetchImpl, pinnedKey, format }) {
  const r = await httpPost(url, bytes, { fetchImpl });
  if (!r.ok) return { ok: false, why: r.why };
  const a = await adjudicateReceipt({ text: r.text, expect, format, pinnedKey });
  return a.ok ? { ok: true, receipt: a.receipt, text: r.text } : { ok: false, why: a.reason, status: a.status };
}

/**
 * Send the envelope's bytes to the origin and believe the receipt only when it is signed under the verifier key, in its
 * own format, and for this envelope. `expect`: { envelopeSha256, rootFingerprint, sequence }.
 */
export function sendEnvelope(bytes, expect, { fetchImpl = fetch, pinnedKey = WORKSHOP_VERIFY_PK } = {}) {
  return post(PUBLISHED_ATTEST_URL, bytes, expect, { fetchImpl, pinnedKey, format: 'bonsai-garden-attestation-receipt/1' });
}

/** The root's own signed note that leaves the origin (spec §10, *Leaving*); `expect`: { envelopeSha256, rootFingerprint }. */
export function sendWithdrawal(bytes, expect, { fetchImpl = fetch, pinnedKey = WORKSHOP_VERIFY_PK } = {}) {
  return post(PUBLISHED_WITHDRAW_URL, bytes, expect, { fetchImpl, pinnedKey, format: 'bonsai-garden-withdrawal-receipt/1' });
}
