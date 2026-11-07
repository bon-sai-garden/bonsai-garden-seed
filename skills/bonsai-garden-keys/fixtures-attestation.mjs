// ---
// id: 01M67K9Z35F4M9FTTEKJF10PKR
// title: Envelopes for the reader's two copies: deterministic keys, one fault planted alone in each, and what core's reader says of it
// type: script
// tended-by: baisai
// created: 2026-10-31
// updated: 2026-10-31
// ---
//
// fixtures-attestation.mjs — the one list of envelopes that holds core's reader (lib/attestation.mjs) and every copy of it to
// the same answers: the emission in bonsai-garden-sign (lib/attestation-reader.mjs, test-reader-emitted.mjs), and the origin's
// door, which emits the same reader into the worker and must answer each of these as core does (spec-gardeners-keys §10, A14
// and A16). The keys are DETERMINISTIC (a seed per role), so the file is the same bytes on every run and a site can commit it.
//
//   node skills/bonsai-garden-keys/fixtures-attestation.mjs --write <file.json>   the fixtures as JSON, for a copy that is not JS
//   node skills/bonsai-garden-keys/fixtures-attestation.mjs                       a one-line summary
//
// Each fixture: { name, parent, envelope, want } where `want` is the reader's reasons in order, taken from core's own reader at
// the time it is made; the two `ok-*` bodies want none, and every other fixture wants at least one: a planted fault that the
// reader did not see would be a fixture proving nothing, and the suite refuses it. THROWAWAY keys: test material only.

import crypto from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { fpIndices } from './lib/garden.mjs';
import * as A from './lib/attestation.mjs';
import { chars } from '../bonsai-garden-mark/namespace.mjs';

const PKCS8 = Buffer.from('302e020100300506032b657004220420', 'hex');
const SPKI_TAIL = 32;

/** A throwaway key from a seed string: the same key every run. */
function key(label) {
  const seed = crypto.createHash('sha256').update(`bonsai-garden-fixtures-attestation#${label}`).digest();
  const privateKey = crypto.createPrivateKey({ key: Buffer.concat([PKCS8, seed]), format: 'der', type: 'pkcs8' });
  const raw = crypto.createPublicKey(privateKey).export({ format: 'der', type: 'spki' }).subarray(-SPKI_TAIL);
  return { privateKey, raw, b64: raw.toString('base64'), fingerprint: crypto.createHash('sha256').update(raw).digest('hex').slice(0, 32) };
}

// the two kanji after a pair are drawn from the 1,024 like every other (0.10.3: the reader checks that); never typed from outside it
const TAIL = ['木石', '水火', '花月', '海木', '石水'];
const entity = (k, n) => ({ id: chars(fpIndices(k.fingerprint, 2)) + TAIL[n % TAIL.length], fingerprint: k.fingerprint, 'public-key': k.b64, 'fp-attests': 2 });
const clone = (o) => JSON.parse(JSON.stringify(o));
const GARDEN_ID = '01M67M1ETWE9PA505AB46WJP5X'; // a well-formed ULID, made by tools/ulid.py; the reader asks no clock for it
const sign = (body, k) => crypto.sign(null, A.signedBytes(body), k.privateKey).toString('base64');

const ROOT = key('root');
const GUARD = key('guardian');
const ME = key('gardener');
const BONSAI = key('bonsai');
const SHINS = ['a', 'b', 'c'].map((s) => key(`shin-${s}`));
const KEYS = new Map([ROOT, GUARD, ME, BONSAI, ...SHINS].map((k) => [k.fingerprint, k]));

function body(shin = SHINS.slice(0, 1)) {
  return {
    garden: { id: GARDEN_ID, namespace: '木水庭', 'root-fingerprint': ROOT.fingerprint, 'root-public-key': ROOT.b64 },
    guardian: { ...entity(GUARD, 0), parent: BONSAI.fingerprint, picked: 'default' },
    gardener: entity(ME, 1),
    shin: A.shinOrder(shin.map((k, i) => entity(k, i + 2))),
    'custody-tier': 'software-fallback',
    'lab-preview': true,
    rite: 'bunshin',
    created: '2026-10-30',
    sequence: 1,
    release: '0.9.4-rc',
  };
}

/** Sign as 0.9.4 does: root, guardian, gardener, then each shin in the body's order; `skip` drops a role's signature. */
function signed(b, { skip = [], wrong = {} } = {}) {
  const roles = [
    ['root', ROOT, b.garden?.['root-fingerprint']],
    ['guardian', GUARD, b.guardian?.fingerprint],
    ['gardener', ME, b.gardener?.fingerprint],
  ];
  const sigs = roles
    .filter(([r]) => !skip.includes(r))
    .map(([by, k, fp]) => ({ by, fingerprint: fp, signature: sign(b, wrong[by] || k) }));
  for (const [i, e] of (Array.isArray(b.shin) ? b.shin : []).entries())
    sigs.push({ by: 'shin', fingerprint: e.fingerprint, signature: sign(b, wrong[`shin${i}`] || KEYS.get(e.fingerprint) || key('nobody')) });
  return { format: A.FORMAT, body: b, signatures: sigs };
}

function planted(edit, opts) {
  const b = body(opts?.shin);
  edit(b);
  return signed(b, opts);
}

export function fixtures() {
  const out = [];
  const add = (name, envelope, parent = BONSAI.fingerprint) => out.push({ name, parent, envelope });
  add('ok-no-shin', signed(body([])));
  add('ok-one-shin', signed(body()));
  add('ok-three-shin', signed(body(SHINS)));
  add('ok-with-an-end-date', planted((b) => (b.expires = '2027-10-30')));
  add('ok-second-envelope', planted((b) => ((b.sequence = 2), (b.previous = 'a'.repeat(64)))));
  add('sequence-0', planted((b) => (b.sequence = 0)));
  add('release-empty', planted((b) => (b.release = '')));
  add('release-with-a-space', planted((b) => (b.release = '0.9.4 rc')));
  add('previous-at-1', planted((b) => (b.previous = 'a'.repeat(64))));
  add('previous-absent-at-2', planted((b) => (b.sequence = 2)));
  add('previous-upper-case', planted((b) => ((b.sequence = 2), (b.previous = 'A'.repeat(64)))));
  add('expires-not-a-day', planted((b) => (b.expires = '2027-02-30')));
  add('expires-not-after-created', planted((b) => (b.expires = b.created)));
  add('name-in-body', planted((b) => (b.guardian.name = 'x')));
  add('slug-in-body', planted((b) => (b.shin[0].slug = 'x')));
  add('fingerprint-not-its-key', planted((b) => (b.gardener.fingerprint = 'b'.repeat(32))));
  add('fp-attests-not-1-or-2', planted((b) => (b.gardener['fp-attests'] = 3)));
  add('fp-attests-wrong-kanji', planted((b) => (b.gardener.id = `石石${[...b.gardener.id].slice(2).join('')}`)));
  add('shin-out-of-order', planted((b) => b.shin.reverse(), { shin: SHINS.slice(0, 2) }));
  add('shin-key-is-the-guardians', planted((b) => (b.shin = [{ ...b.guardian, id: b.shin[0].id }])));
  add('two-entities-one-id', planted((b) => (b.gardener.id = b.guardian.id)));
  add('parent-not-the-registrys', signed(body()), 'c'.repeat(32));
  add('namespace-not-three-kanji', planted((b) => (b.garden.namespace = '木庭')));
  // four characters or three, and not kanji (0.10.3): the reader counted characters, and a page would have drawn them
  const pair = (id) => [...id].slice(0, 2).join('');
  add('id-tail-not-kanji', planted((b) => (b.guardian.id = `${pair(b.guardian.id)}ab`)));
  add('id-tail-markup', planted((b) => (b.gardener.id = `${pair(b.gardener.id)}<>`)));
  add('id-tail-bidi-override', planted((b) => (b.guardian.id = `${pair(b.guardian.id)}\u202e山`)));
  add('id-tail-zero-width', planted((b) => (b.guardian.id = `${pair(b.guardian.id)}\u200b\u200b`)));
  add('namespace-markup', planted((b) => (b.garden.namespace = '<b庭')));
  add('namespace-circles', planted((b) => (b.garden.namespace = '○○庭')));
  add('custody-tier-unknown', planted((b) => (b['custody-tier'] = 'vault')));
  add('rite-not-bunshin', planted((b) => (b.rite = 'seed')));
  add('signature-of-the-gardener-missing', signed(body(), { skip: ['gardener'] }));
  add('signature-of-the-guardian-under-another-key', signed(body(), { wrong: { guardian: ME } }));
  add('shin-signature-under-another-key', signed(body(SHINS.slice(0, 2)), { wrong: { shin0: SHINS[2] } }));
  const dup = signed(body());
  dup.signatures.push(clone(dup.signatures[0]));
  add('signature-twice', dup);
  const bad = clone(signed(body()));
  bad.body.release = '0.9.5';
  add('body-changed-after-signing', bad);
  add('envelope-format-wrong', { ...signed(body()), format: 'bonsai-garden-attestation/2' });
  add('envelope-extra-key', { ...signed(body()), extra: 1 });
  for (const f of out) f.want = A.envelopeProblems(f.envelope, { parent: f.parent }).map((p) => p.reason);
  return out;
}

/** The suite's own refusal: a fixture that proves nothing. */
export function meaningless(list = fixtures()) {
  return list.filter((f) => (f.name.startsWith('ok-') ? f.want.length !== 0 : f.want.length === 0)).map((f) => f.name);
}

const real = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) {
  const list = fixtures();
  const w = process.argv.indexOf('--write');
  if (w > 0 && process.argv[w + 1]) {
    fs.writeFileSync(process.argv[w + 1], `${JSON.stringify({ format: 'bonsai-garden-attestation-fixtures/1', about: 'throwaway deterministic keys; want = the reasons core\'s reader gives, in order', fixtures: list }, null, 2)}\n`);
    console.log(`wrote ${list.length} fixtures to ${process.argv[w + 1]}`);
  } else console.log(`${list.length} fixtures; meaningless: ${meaningless(list).join(', ') || 'none'}`);
}
