#!/usr/bin/env node
// ---
// id: 01MA71DZGK07JD3CKPB46K718Z
// ---
/**
 * test-published-retry.mjs — the published-keys check retries what is transient, and only that.
 *
 * lib/published-keys.mjs asks bon-sai.garden/verify. A single slow or garbled answer used to stop a kin from
 * waking (the gardener, 2026-12-19: "Yes, add a retry"). This harness stands up a LOCAL stub server and asserts, per
 * case, the verdict AND how many requests the site saw:
 *   transient (timeout, connection error, 5xx, 429, malformed or truncated answer) -> up to 3 attempts in all, inside a
 *   wall-clock cap; a definitive answer (unknown signer, forged, unsigned, a 4xx) -> ONE attempt, never retried;
 *   fail closed: after the last attempt the same status as before, the reason naming the attempts.
 * A mutant (a copy of the lib that treats the definitive `rejected` as transient) must be CAUGHT by the one-attempt case.
 *
 * Usage:  node test-published-retry.mjs      (no network beyond 127.0.0.1)
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { webcrypto, createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { findSidecar, readSidecar } from './lib/sidecar-format.mjs';
import { V2_FORMAT, v2Payload } from './lib/seal-v2.mjs';
import * as real from './lib/published-keys.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const subtle = webcrypto.subtle;
const seal = readSidecar(findSidecar(path.join(HERE, 'SKILL.md')).path).data;
const payloadSha = createHash('sha256').update(v2Payload(seal)).digest('hex');

const kp = await subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
const pinned = Buffer.from(await subtle.exportKey('raw', kp.publicKey)).toString('base64');
async function signed(answer) {
  const sig = await subtle.sign('Ed25519', kp.privateKey, new TextEncoder().encode(real.canonicalAnswer(answer)));
  return { ...answer, response_sig: Buffer.from(sig).toString('base64') };
}
const goodV2 = await signed({
  ok: true, format: V2_FORMAT, signer: seal.signer, fingerprint: seal.fingerprint, role: seal.role,
  payload_sha256: payloadSha, kanji: '守身', verified_at: '2026-12-19T00:00:00.000Z',
});
const unknown = { ok: false };

// the stub: a script of behaviours, one per request, the last repeating
let script = [], hits = 0;
const server = http.createServer((req, res) => {
  req.resume();
  req.on('end', () => {
    const b = script[Math.min(hits, script.length - 1)];
    hits++;
    if (b === 'hang') return; // never answers; the client's timeout is the test
    if (b === 'reset') return req.socket.destroy();
    if (b === 'truncated') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end('{"ok":tr'); }
    if (typeof b === 'number') { res.writeHead(b); return res.end('x'); }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(b));
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/verify`;

const FAST = { delaysMs: [10, 20], jitter: 0, timeoutMs: 300, capMs: 5000 };
let pass = 0, fail = 0;
function check(ok, label) { ok ? pass++ : fail++; console.log(`  ${ok ? 'ok  ' : 'FAIL'}  ${label}`); }

async function run(lib, label, behaviours, want, wantHits, { retry = FAST, maxMs } = {}) {
  script = behaviours; hits = 0;
  const t0 = Date.now();
  const r = await lib.adjudicatePublishedV2({ data: seal, fetchImpl: fetch, pinnedKey: pinned, url, retry });
  const ms = Date.now() - t0;
  check(r.status === want && hits === wantHits && (maxMs === undefined || ms <= maxMs),
    `${label}: ${r.status} after ${hits} request(s) in ${ms} ms (want ${want}, ${wantHits})`);
  return r;
}

console.log('transient: retried, then the answer is believed');
await run(real, 'times out once, then answers', ['hang', goodV2], 'signature-vouched', 2);
await run(real, 'malformed (not JSON) once, then good', ['truncated', goodV2], 'signature-vouched', 2);
await run(real, 'not the /verify contract once, then good', [{ nope: 1 }, goodV2], 'signature-vouched', 2);
await run(real, 'connection reset once, then good', ['reset', goodV2], 'signature-vouched', 2);
await run(real, '503 twice, then good (third attempt)', [503, 503, goodV2], 'signature-vouched', 3);
await run(real, '429 once, then good', [429, goodV2], 'signature-vouched', 2);

console.log('transient all the way: fail closed, the same status, attempts named, inside the cap');
let r = await run(real, 'always times out', ['hang'], 'keys-unreachable', 3, { maxMs: 5000 });
check(/3 attempts/.test(r.reason) && /timed out/.test(r.reason), `  reason names the last error and 3 attempts: ${r.reason}`);
r = await run(real, 'always 503', [503], 'keys-unreachable', 3);
check(/503/.test(r.reason) && /3 attempts/.test(r.reason), `  reason names HTTP 503 and 3 attempts: ${r.reason}`);
r = await run(real, 'always malformed', ['truncated'], 'answer-malformed', 3);
check(/3 attempts/.test(r.reason), `  reason names 3 attempts: ${r.reason}`);
// the wall-clock cap: no attempt starts that cannot finish inside it, and none runs past it
const t0 = Date.now();
r = await run(real, 'cap 700 ms, 400 ms timeouts: stops early', ['hang'], 'keys-unreachable', 2, {
  retry: { ...FAST, timeoutMs: 400, capMs: 700 }, maxMs: 1000,
});
check(Date.now() - t0 < 1000, '  never past the cap');

console.log('definitive: ONE attempt, never retried');
await run(real, 'unknown key (ok:false)', [unknown], 'rejected', 1);
await run(real, 'forged answer', [{ ...goodV2, response_sig: Buffer.alloc(64, 1).toString('base64') }], 'answer-forged', 1);
await run(real, 'unsigned ok answer', [{ ...goodV2, response_sig: undefined }], 'answer-unsigned', 1);
await run(real, 'HTTP 404', [404], 'keys-unreachable', 1);
await run(real, 'HTTP 403', [403], 'keys-unreachable', 1);
await run(real, 'fingerprint mismatch', [await signed({ ...goodV2, fingerprint: 'f'.repeat(32) })], 'bad-signature', 1);
r = await run(real, 'unknown key reason is today\'s, with no attempts note', [unknown], 'rejected', 1);
check(!/attempts/.test(r.reason), '  no attempts suffix on a first-try verdict');

console.log('lookupFingerprint shares the rule');
const fp = 'a'.repeat(32);
async function look(label, behaviours, want, wantHits) {
  script = behaviours; hits = 0;
  const x = await real.lookupFingerprint({ fingerprint: fp, fetchImpl: fetch, pinnedKey: pinned, url, retry: FAST });
  check(x.status === want && hits === wantHits, `${label}: ${x.status} after ${hits} (want ${want}, ${wantHits})`);
}
await look('500 once, then the miss', [500, unknown], 'miss', 2);
await look('the miss is definitive', [unknown], 'miss', 1);
await look('always 500', [500], 'keys-unreachable', 3);

console.log('the mutants: a definitive answer made retryable must be caught (each by its own one-attempt case)');
async function mutate(label, anchor, replacement, behaviours) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'published-retry-mutant-'));
  fs.cpSync(path.join(HERE, 'lib'), path.join(tmp, 'lib'), { recursive: true });
  const mp = path.join(tmp, 'lib', 'published-keys.mjs');
  const src = fs.readFileSync(mp, 'utf8');
  check(src.includes(anchor), `${label}: the mutation anchor exists in the lib`);
  fs.writeFileSync(mp, src.replace(anchor, replacement));
  const mutant = await import(pathToFileURL(mp).href);
  script = behaviours; hits = 0;
  await mutant.adjudicatePublishedV2({ data: seal, fetchImpl: fetch, pinnedKey: pinned, url, retry: FAST });
  check(hits > 1, `${label}: the mutant made ${hits} requests for a definitive answer (a one-attempt case fails on it)`);
  fs.rmSync(tmp, { recursive: true, force: true });
}
await mutate('4xx counted as transient', 'const transientStatus = (s) => s === 429 || (s >= 500 && s <= 599);', 'const transientStatus = () => true;', [404]);
await mutate('the loop never stops on a definitive answer', 'if (!last.transient) break;', 'if (false) break;', [unknown]);

server.closeAllConnections?.();
server.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
