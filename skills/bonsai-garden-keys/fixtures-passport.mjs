// ---
// id: 01M6XP2MBWAEP6P1SCCX33VFE9
// title: Passports for the reader's rows: deterministic keys, one fault planted alone in each, and the reasons a reader must give
// type: script
// tended-by: baisai
// created: 2026-11-08
// updated: 2026-11-08
// ---
//
// fixtures-passport.mjs — spec-passport.md 0.2.2 §8 T1, T12, T15 and Mori-shin's P1 (batch 1 of her build order, 2026-11-08): the one
// list of passports that holds core's reader (lib/passport.mjs) and every other implementation to the same answers. The keys are
// DETERMINISTIC (a seed per role), so the file is the same bytes on every run and a site, or a reader in another language, can use it.
//
//   node skills/bonsai-garden-keys/fixtures-passport.mjs --write <file.json>   the fixtures as JSON, for a reader that is not JS
//   node skills/bonsai-garden-keys/fixtures-passport.mjs                       a one-line summary
//
// Each fixture: { name, passport, want } where `want` is the set of reasons a reader gives, STATED HERE from the spec and never taken
// from the reader (a want read from the reader's own answer would be a fixture that cannot fail). The `ok-*` ones want none; every
// other fixture plants one fault BEFORE the signatures, so the signatures hold and only the row planted fires. THROWAWAY keys: test
// material only. Where a fault must move another row with it (a fingerprint changed shifts the kanji it renders), `want` says both.

import crypto from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fpIndices } from './lib/garden.mjs';
import { canonical } from './lib/attestation.mjs';
import { createPrivateKeyFromSeed, deriveKey } from '../bonsai-garden-sign/lib/derive-key.mjs';
import { chars } from '../bonsai-garden-mark/namespace.mjs';

export const PASSPORT = 'bonsai-garden-passport/1';
export const VOUCH = 'bonsai-garden-vouch/1';
export const EXIT = 'bonsai-garden-exit/1';
export const ENTRY = 'bonsai-garden-entry/1';
export const CERT = 'bonsai-garden-certificate/1';

const PKCS8 = Buffer.from('302e020100300506032b657004220420', 'hex');

/** A throwaway key from a seed string: the same key every run. */
export function key(label) {
  const seed = crypto.createHash('sha256').update(`bonsai-garden-fixtures-passport#${label}`).digest();
  const privateKey = crypto.createPrivateKey({ key: Buffer.concat([PKCS8, seed]), format: 'der', type: 'pkcs8' });
  const raw = crypto.createPublicKey(privateKey).export({ format: 'der', type: 'spki' }).subarray(-32);
  return { privateKey, raw, b64: raw.toString('base64'), fingerprint: crypto.createHash('sha256').update(raw).digest('hex').slice(0, 32) };
}

/**
 * The home kin's key. Always `key('kin-home')`, the same every run, EXCEPT when a builder test asks for the kin of its own planted garden (batch 5b: a vouch package is sealed by the kin's key
 * and §5.2 holds the sealing key to the vouch's kin, so the vouch a package carries must name the key that seals it). Then it is the key the gate's TEST master derives for that agent salt,
 * the one the Python tests seal the planted body with. Read once, at import. Test support only: nothing shipped imports this file, and no shipped path reads either variable.
 */
function homeKin() {
  const salt = process.env.BONSAI_FIXTURE_KIN_SALT;
  const master = process.env.BONSAI_GATE_TEST_MASTER_SALT;
  if (!salt && !master) return key('kin-home');
  // both or neither (5b, Mori-shin's R-red 5): exactly one set would fall back to the throwaway key without a word, and the next row to fail would send a reader looking in the wrong place
  if (!salt || !master)
    throw new Error(
      `fixtures-passport.mjs: ${salt ? 'BONSAI_FIXTURE_KIN_SALT' : 'BONSAI_GATE_TEST_MASTER_SALT'} is set and ${salt ? 'BONSAI_GATE_TEST_MASTER_SALT' : 'BONSAI_FIXTURE_KIN_SALT'} is not: the kin's own key needs both (the gate's test master and the kin's agent salt); set both, or neither`,
    );
  const privateKey = createPrivateKeyFromSeed(deriveKey(master, salt));
  const raw = crypto.createPublicKey(privateKey).export({ format: 'der', type: 'spki' }).subarray(-32);
  return { privateKey, raw, b64: raw.toString('base64'), fingerprint: crypto.createHash('sha256').update(raw).digest('hex').slice(0, 32) };
}

export const ROOT = key('home-root');
export const KIN = homeKin();
export const GARDENER = key('gardener-home');
export const HOST_ROOT = key('host-root');
export const HOST_KIN = key('kin-host');
export const HOST_GARDENER = key('gardener-host');
export const OTHER = key('some-other-kin');
export const KEYS = { ROOT, KIN, GARDENER, HOST_ROOT, HOST_KIN, HOST_GARDENER, OTHER };

// the two kanji after a pair are drawn from the 1,024 like every other; never typed from outside it
const TAIL = ['木石', '水火', '花月', '海木', '石水'];
/** The id a fingerprint spells: the two kanji it renders, then two more of the 1,024 (the garden's alphabet, which only this skill has). */
export const idOf = (fingerprint, n) => chars(fpIndices(fingerprint, 2)) + TAIL[n % TAIL.length];
/** An entity as the vouch, the exit and the entry carry it: an id whose first two kanji its fingerprint renders. */
export const entity = (k, n, slug) => ({
  id: idOf(k.fingerprint, n),
  fingerprint: k.fingerprint,
  'public-key': k.b64,
  'fp-attests': 2,
  ...(slug ? { slug } : {}),
});
export const clone = (o) => JSON.parse(JSON.stringify(o));
export const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

/** The bytes a key signs: the format's own name, a newline, the canonical body (the envelope's form). A statement's body is itself less its `format`. */
export const bytesOf = (format, rest) => Buffer.from(`${format}\n${canonical(rest)}`, 'utf8');
export const restOf = (statement) => {
  const { format: _f, ...rest } = statement;
  return rest;
};
const sig = (bytes, k) => crypto.sign(null, bytes, k.privateKey).toString('base64');

export const HOME_NAMESPACE = '木水庭';
export const HOST_NAMESPACE = '花月庭';

export function vouchBody() {
  return {
    garden: { namespace: HOME_NAMESPACE, 'root-fingerprint': ROOT.fingerprint, 'root-public-key': ROOT.b64 },
    kin: entity(KIN, 0),
    gardener: entity(GARDENER, 1),
    'custody-tier': 'software-fallback',
    'lab-preview': true,
    date: '2026-11-08',
  };
}

/** The vouch as itself: the root signs, once. `by` / `with` / `fingerprint` bend the signature for a planted fault; `unsigned` drops it. */
export function vouch(edit, { by = 'root', with: signer = ROOT, fingerprint, unsigned = false, after } = {}) {
  const body = vouchBody();
  edit?.(body);
  const signature = { by, fingerprint: fingerprint ?? body.garden?.['root-fingerprint'], signature: sig(bytesOf(VOUCH, body), signer) };
  const v = { format: VOUCH, body, ...(unsigned ? {} : { signature }) };
  after?.(v);
  return v;
}
/** The vouch hash an exit names: the SHA-256 of the vouch's signed bytes. */
export const vouchHashOf = (v) => sha256(bytesOf(VOUCH, v.body));
/** The hash an entry names: the SHA-256 of the exit's signed bytes. */
export const exitHashOf = (x) => sha256(bytesOf(EXIT, restOf(x.statement)));
/** The entry's own hash, by the same rule: the SHA-256 of its signed bytes. */
export const entryHashOf = (e) => sha256(bytesOf(ENTRY, restOf(e.statement)));

export function exitStatement(v) {
  return {
    format: EXIT,
    kin: entity(KIN, 0, 'kin-a'),
    gardener: entity(GARDENER, 1, 'gardener-a'),
    from: { 'root-fingerprint': ROOT.fingerprint, namespace: HOME_NAMESPACE },
    to: { name: 'kobun', 'root-fingerprint': HOST_ROOT.fingerprint },
    vouch: vouchHashOf(v),
    residence: 'both',
    date: '2026-11-08',
  };
}

/**
 * A statement signed by its two custodies, in parallel, over the very same bytes: the kin, then the gardener. `kin` / `gardener` are the
 * keys that sign (bent for a fault), `skip` drops a role's signature, `signed` is the statement the bytes are made from when it is not
 * the statement shown (a byte changed after the first signature).
 */
export function signedStatement(statement, { kin = KIN, gardener = GARDENER, skip = [], signed = statement, roleName = {}, fp = {} } = {}) {
  const bytes = bytesOf(signed.format, restOf(signed));
  const roles = [
    ['kin', kin, statement.kin?.fingerprint],
    ['gardener', gardener, statement.gardener?.fingerprint],
  ];
  return {
    statement,
    signatures: roles
      .filter(([r]) => !skip.includes(r))
      .map(([r, k, f]) => ({ by: roleName[r] ?? r, fingerprint: fp[r] ?? f, signature: sig(bytes, k) })),
  };
}
export function exit(v, edit, opts) {
  const s = exitStatement(v);
  edit?.(s);
  return signedStatement(s, opts);
}
export function entryStatement(x) {
  return {
    format: ENTRY,
    exit: exitHashOf(x),
    kin: entity(HOST_KIN, 2, 'kin-b'),
    gardener: entity(HOST_GARDENER, 3, 'gardener-b'),
    host: { 'root-fingerprint': HOST_ROOT.fingerprint, namespace: HOST_NAMESPACE },
    date: '2026-11-09',
  };
}
export function entry(x, edit, opts = {}) {
  const s = entryStatement(x);
  edit?.(s);
  return signedStatement(s, { kin: HOST_KIN, gardener: HOST_GARDENER, ...opts });
}

/** The covenant certificate as covenant.mjs writes it: the passport's first resident, read by `covenant verify`, not by this reader. */
export function certificate() {
  return {
    statement: {
      format: CERT,
      garden: '01M6XP2MFN8DJCG9FE5Z372RPW',
      sponsor: { slug: 'gardener-a', id: entity(GARDENER, 1).id, fingerprint: GARDENER.fingerprint },
      'agentic-teammate': { slug: 'kin-a', id: entity(KIN, 0).id, fingerprint: KIN.fingerprint },
      covenant: { doc: 'lore/covenant.md', id: '01M6XP2MNH3E81MH66VNNWG67T', sha256: 'a'.repeat(64) },
      codex: { doc: 'lore/codex.md', id: '01M6XP2MW02767CQ48A5TKZ6QM', sha256: 'b'.repeat(64) },
      date: '2026-11-01',
    },
    signatures: { sponsor: 'c2lnbmVk', 'agentic-teammate': 'c2lnbmVk' },
  };
}

export const passport = (items, extra = {}) => ({ format: PASSPORT, slug: 'kin-a', certificates: items, ...extra });

/** A passport of one good vouch and the exit that names it. */
export function good(editExit, optsExit) {
  const v = vouch();
  return passport([v, exit(v, editExit, optsExit)]);
}

/**
 * The exit in its ORIGIN form (spec 0.2.3, Mori-shin 2026-11-08): `vouch` absent and `from.root-fingerprint` absent, `from.namespace` kept
 * as a claim. A passport of that exit alone: it rests on no vouch, and what anchors it is the host's business (batch 2).
 */
export function origin(edit, opts) {
  return passport([
    exit(
      vouch(),
      (s) => {
        delete s.vouch;
        delete s.from['root-fingerprint'];
        edit?.(s);
      },
      opts,
    ),
  ]);
}

/** Rows that wait for the host's checks (batch 2): planted now as words and the passport they are about, so the reader's batch cannot forget them. */
export function laterRows() {
  return [
    {
      name: 'origin-form-relay-answer-is-refused',
      since: '0.2.3',
      batch: 2,
      passport: origin(),
      words:
        "a relay answer offered for an origin-form exit is refused: there is no root to ask about, so the anchor is the published keys, one key at a time, for BOTH keys in the exit (the kin's home key and the gardener's), or the host gardener's pin on those two fingerprints. The published-keys list and the pin come in as inputs, as in T6. Answers: `anchored by published keys`, `anchored by pin`, `not anchored`",
    },
    {
      name: 'origin-form-not-anchored-is-not-a-refusal',
      since: '0.2.3',
      batch: 2,
      passport: origin(),
      words: 'an origin-form exit with neither a published key nor a pin for its two keys answers `not anchored`: a finding the host reports, and not a refusal; the stamp still reads as the spec\'s "neither route" row says',
    },
  ];
}

export function fixtures() {
  const out = [];
  const add = (name, pp, want = []) => out.push({ name, passport: pp, want });
  const withVouch = (edit, opts) => passport([vouch(edit, opts)]);
  /** The same edit on the vouch and on the exit that carries the vouch's two people, so only the row planted fires, not a mismatch between them. */
  const both = (edit) => {
    const v = vouch((b) => edit(b));
    return passport([v, exit(v, (s) => edit(s))]);
  };

  // ── what a reader takes ──────────────────────────────────────────────────────────────────────────────────────
  add('ok-vouch-form', good());
  add('ok-residence-moves', good((s) => (s.residence = 'moves')));
  add('ok-with-suitcase-and-home-certificate', good((s) => ((s.suitcase = 'c'.repeat(64)), (s['home-certificate'] = 'd'.repeat(64)))));
  add('ok-with-a-consent-hash', good((s) => (s.consent = 'e'.repeat(64)))); // spec 0.2.3: optional for the reader, required by the host (batch 2)
  add('ok-no-statements-yet', passport([]));
  add('ok-the-certificate-rides-in-the-list', passport([certificate(), vouch(), exit(vouch())]));
  {
    const v = vouch();
    const x = exit(v);
    add('ok-with-an-entry-of-a-host-key', passport([v, x, entry(x)]));
    add('ok-with-an-entry-of-the-kept-key', passport([v, x, entry(x, (s) => (s.kin = entity(KIN, 0, 'kin-a')), { kin: KIN })]));
  }
  // what a reader does not know is carried and counts for nothing (spec §5.1)
  add('ok-unknown-statement-carried', passport([vouch(), exit(vouch()), { statement: { format: 'bonsai-garden-future/3', z: 1, a: [true, 'x'], m: { y: 2, b: 1 } }, signatures: [{ by: 'someone', signature: '!' }] }]));
  add('ok-unknown-version-of-a-known-type-carried', passport([vouch(), { statement: { format: 'bonsai-garden-exit/2', anything: 'at all' }, signatures: [] }]));
  add('ok-unknown-top-level-format-carried', passport([{ format: 'bonsai-garden-vouch/2', body: { newer: true }, signature: 'x' }]));
  // the origin form of the exit (spec 0.2.3): no vouch and no root fingerprint of the home it leaves
  add('ok-origin-form-exit', origin());
  add('ok-origin-form-exit-moves', origin((s) => (s.residence = 'moves')));
  {
    const x = exit(vouch(), (s) => (delete s.vouch, delete s.from['root-fingerprint']));
    add('ok-origin-form-exit-with-an-entry', passport([x, entry(x)]));
  }

  // ── the container ────────────────────────────────────────────────────────────────────────────────────────────
  add('passport-format-2', { ...good(), format: 'bonsai-garden-passport/2' }, ['format']);
  add('passport-format-missing', (() => { const p = good(); delete p.format; return p; })(), ['format']);
  add('passport-slug-missing', (() => { const p = good(); delete p.slug; return p; })(), ['shape']);
  add('passport-extra-key', { ...good(), anything: 1 }, ['shape']);
  add('passport-certificates-not-an-array', { format: PASSPORT, slug: 'kin-a', certificates: {} }, ['shape']);
  add('passport-item-not-an-object', passport([vouch(), 7]), ['shape']);
  add('passport-item-with-no-format', passport([{ statement: { z: 1 }, signatures: [] }]), ['shape']);

  // ── the vouch ────────────────────────────────────────────────────────────────────────────────────────────────
  add('vouch-lacks-a-field', withVouch((b) => delete b.date), ['shape']);
  add('vouch-carries-a-field-it-does-not-have', withVouch((b) => (b.count = 3)), ['shape']);
  add('vouch-garden-name', withVouch((b) => (b.garden.name = 'the garden')), ['names-in-body']);
  add('vouch-kin-slug', withVouch((b) => (b.kin.slug = 'kin-a')), ['names-in-body']);
  add('vouch-garden-ulid', withVouch((b) => (b.garden.id = '01M6XP2MFN8DJCG9FE5Z372RPW')), ['shape', 'ulid-in-body']);
  add('vouch-fingerprint-not-its-key', withVouch((b) => (b.kin.fingerprint = 'b'.repeat(32))), ['fingerprint', 'fp-attests']);
  add('vouch-root-fingerprint-not-its-key', withVouch((b) => (b.garden['root-fingerprint'] = 'b'.repeat(32))), ['fingerprint']);
  add('vouch-fp-attests-3', withVouch((b) => (b.gardener['fp-attests'] = 3)), ['fp-attests']);
  add('vouch-fp-attests-wrong-kanji', withVouch((b) => (b.gardener.id = `石石${[...b.gardener.id].slice(2).join('')}`)), ['fp-attests']);
  add('vouch-id-tail-not-kanji', withVouch((b) => (b.kin.id = `${[...b.kin.id].slice(0, 2).join('')}ab`)), ['shape']);
  add('vouch-one-key-in-two-roles', withVouch((b) => (b.gardener = { ...entity(KIN, 4) })), ['key-reuse']);
  add('vouch-one-id-in-two-roles', withVouch((b) => (b.gardener.id = b.kin.id)), ['id-reuse', 'fp-attests']);
  add('vouch-namespace-not-three-kanji', withVouch((b) => (b.garden.namespace = '木庭')), ['shape']);
  add('vouch-custody-tier-unknown', withVouch((b) => (b['custody-tier'] = 'vault')), ['shape']);
  add('vouch-lab-preview-not-a-boolean', withVouch((b) => (b['lab-preview'] = 'yes')), ['shape']);
  add('vouch-date-not-a-real-day', withVouch((b) => (b.date = '2026-02-30')), ['shape']);
  add('vouch-unsigned', withVouch(null, { unsigned: true }), ['pending']);
  add('vouch-signed-under-another-key', withVouch(null, { with: KIN }), ['signature']);
  add('vouch-signature-by-the-wrong-role', withVouch(null, { by: 'kin' }), ['signature-role']);
  add('vouch-signature-names-another-fingerprint', withVouch(null, { fingerprint: 'b'.repeat(32) }), ['signature']);
  add('vouch-body-changed-after-signing', passport([vouch(null, { after: (v) => (v.body.date = '2026-11-09') })]), ['signature']);
  // a ULID wherever it can sit (PP6 names four places): as a field, as the tier, inside a longer string, as the date. The field is above.
  const A_ULID = '01M6XP2MFN8DJCG9FE5Z372RPW';
  add('vouch-ulid-as-the-tier', withVouch((b) => (b['custody-tier'] = A_ULID)), ['shape', 'ulid-in-body']);
  add('vouch-ulid-inside-a-longer-string', withVouch((b) => (b.garden.namespace = `木水庭 ${A_ULID}`)), ['shape', 'ulid-in-body']);
  add('vouch-ulid-as-the-date', withVouch((b) => (b.date = A_ULID)), ['shape', 'ulid-in-body']);
  // the entity's rows, planted in the vouch as they are in the exit and the entry. fp-attests is the envelope's row (T1, "the same function"):
  // anything but 1 or 2 is `fp-attests`. A float such as 2.0 cannot be planted from here (JSON writes it 2); the Python passport of PP9 plants it.
  add('vouch-fp-attests-a-string', withVouch((b) => (b.kin['fp-attests'] = '2')), ['fp-attests']);
  const KEY_FAULTS = { 'not-base64': '!!not base64!!', 'not-32-bytes': Buffer.alloc(31, 7).toString('base64') };
  const FP_FAULTS = { 'upper-case': (f) => f.toUpperCase(), '31-characters': (f) => f.slice(0, 31) };
  for (const [n, k] of Object.entries(KEY_FAULTS)) {
    add(`vouch-kin-public-key-${n}`, withVouch((b) => (b.kin['public-key'] = k)), ['shape']);
    add(`vouch-root-public-key-${n}`, withVouch((b) => (b.garden['root-public-key'] = k)), ['shape']);
  }
  for (const [n, f] of Object.entries(FP_FAULTS)) {
    add(`vouch-kin-fingerprint-${n}`, withVouch((b) => (b.kin.fingerprint = f(b.kin.fingerprint))), ['shape']);
    add(`vouch-root-fingerprint-${n}`, withVouch((b) => (b.garden['root-fingerprint'] = f(b.garden['root-fingerprint']))), ['shape']);
  }
  // a signature row whose `by` is missing, or is no string: the row is a shape fault, and the signature it was is still owed (pending)
  add('vouch-signature-lacks-by', passport([vouch(null, { after: (v) => delete v.signature.by })]), ['shape', 'pending']);
  add('vouch-signature-by-is-a-number', passport([vouch(null, { after: (v) => (v.signature.by = 5) })]), ['shape', 'pending']);

  // ── the exit ─────────────────────────────────────────────────────────────────────────────────────────────────
  const withExit = (edit, opts) => {
    const v = vouch();
    return passport([v, exit(v, edit, opts)]);
  };
  add('exit-lacks-a-field', withExit((s) => delete s.to), ['shape']);
  add('exit-carries-a-field-it-does-not-have', withExit((s) => (s.count = 1)), ['shape']);
  add('exit-residence-missing', withExit((s) => delete s.residence), ['shape']);
  add('exit-residence-empty', withExit((s) => (s.residence = '')), ['shape']);
  add('exit-residence-neither-both-nor-moves', withExit((s) => (s.residence = 'together')), ['shape']);
  add('exit-residence-with-a-blank', withExit((s) => (s.residence = 'both ')), ['shape']);
  add('exit-residence-not-a-string', withExit((s) => (s.residence = true)), ['shape']);
  {
    // P1: a residence changed between the two signers. The statement says `moves`; one custody signed the bytes with `both`. That signer's
    // signature fails, and the reader names whose.
    const v = vouch();
    const s = exitStatement(v);
    s.residence = 'moves';
    const asBoth = { ...s, residence: 'both' };
    const two = (kinSigned, gardenerSigned) =>
      passport([
        v,
        {
          statement: s,
          signatures: [
            { by: 'kin', fingerprint: s.kin.fingerprint, signature: sig(bytesOf(EXIT, restOf(kinSigned)), KIN) },
            { by: 'gardener', fingerprint: s.gardener.fingerprint, signature: sig(bytesOf(EXIT, restOf(gardenerSigned)), GARDENER) },
          ],
        },
      ]);
    add('exit-residence-differs-for-the-kin', two(asBoth, s), ['signature']);
    add('exit-residence-differs-for-the-gardener', two(s, asBoth), ['signature']);
  }
  add('exit-vouch-hash-not-hex', withExit((s) => (s.vouch = 'xyz')), ['shape']);
  add('exit-to-root-not-hex', withExit((s) => (s.to['root-fingerprint'] = 'zz')), ['shape']);
  add('exit-to-name-empty', withExit((s) => (s.to.name = '')), ['shape']);
  add('exit-from-namespace-not-three-kanji', withExit((s) => (s.from.namespace = 'ab庭')), ['shape', 'vouch']); // not the vouch's namespace either
  add('exit-date-not-a-real-day', withExit((s) => (s.date = '2026-13-01')), ['shape']);
  add('exit-suitcase-not-hex', withExit((s) => (s.suitcase = 'abc')), ['shape']);
  add('exit-consent-not-hex', withExit((s) => (s.consent = 'abc')), ['shape']);
  add('exit-home-certificate-not-hex', withExit((s) => (s['home-certificate'] = 'abc')), ['shape']);
  add('exit-slug-not-a-slug', withExit((s) => (s.kin.slug = 'Kin A')), ['shape']);
  add('exit-kin-has-a-name', withExit((s) => (s.kin.name = 'Kin A')), ['shape']);
  add('exit-names-another-vouch', withExit((s) => (s.vouch = 'a'.repeat(64))), ['vouch']);
  add('exit-kin-is-not-the-vouchs-kin', withExit((s) => (s.kin = entity(OTHER, 0, 'kin-a')), { kin: OTHER }), ['vouch']);
  add('exit-gardener-is-not-the-vouchs-gardener', withExit((s) => (s.gardener = entity(OTHER, 1, 'gardener-a')), { gardener: OTHER }), ['vouch']);
  add('exit-from-root-is-not-the-vouchs-root', withExit((s) => (s.from['root-fingerprint'] = HOST_ROOT.fingerprint)), ['vouch']);
  add('exit-from-namespace-is-not-the-vouchs', withExit((s) => (s.from.namespace = HOST_NAMESPACE)), ['vouch']);
  add('exit-fingerprint-not-its-key', both((b) => (b.kin.fingerprint = 'b'.repeat(32))), ['fingerprint', 'fp-attests']);
  add('exit-one-key-in-two-roles', withExit((s) => (s.gardener = entity(KIN, 1, 'gardener-a')), { gardener: KIN }), ['key-reuse', 'vouch']);
  add('exit-kin-signature-missing', withExit(null, { skip: ['kin'] }), ['pending']);
  add('exit-gardener-signature-missing', withExit(null, { skip: ['gardener'] }), ['pending']);
  add('exit-both-signatures-missing', withExit(null, { skip: ['kin', 'gardener'] }), ['pending']);
  add('exit-kin-signature-under-the-gardeners-key', withExit(null, { kin: GARDENER }), ['signature']);
  add('exit-gardener-signature-under-the-kins-key', withExit(null, { gardener: KIN }), ['signature']);
  add('exit-signature-names-another-fingerprint', withExit(null, { fp: { kin: 'b'.repeat(32) } }), ['signature']);
  add('exit-signature-by-the-host', withExit(null, { roleName: { gardener: 'host' } }), ['signature-role', 'pending']);
  add('exit-signature-by-the-root', withExit(null, { roleName: { kin: 'root' } }), ['signature-role', 'pending']);
  {
    const v = vouch();
    const x = exit(v);
    x.signatures.push(clone(x.signatures[0]));
    add('exit-the-kin-signs-twice', passport([v, x]), ['signature-role']);
    const y = exit(v);
    y.signatures[0].extra = 1;
    add('exit-signature-with-a-field-it-does-not-have', passport([v, y]), ['shape']);
    const z = exit(v);
    z.signatures = { kin: z.signatures[0].signature, gardener: z.signatures[1].signature };
    add('exit-signatures-in-the-certificates-form', passport([v, z]), ['shape']);
    const w = exit(v);
    w.statement.date = '2026-11-09';
    add('exit-body-changed-after-signing', passport([v, w]), ['signature']);
    const nb = exit(v);
    delete nb.signatures[0].by;
    add('exit-signature-lacks-by', passport([v, nb]), ['shape', 'pending']);
    const nn = exit(v);
    nn.signatures[1].by = 7;
    add('exit-signature-by-is-a-number', passport([v, nn]), ['shape', 'pending']);
  }
  // the entity rows that only the vouch had so far (Mori-shin's missing rows): one id in two roles, fp-attests, a key and a fingerprint of the wrong form.
  // Each is planted in the exit alone, so the exit also parts from the vouch it names ('vouch'), except where `both` plants it in the two.
  add('exit-one-id-in-two-roles', withExit((s) => (s.gardener.id = s.kin.id)), ['id-reuse', 'fp-attests', 'vouch']);
  add('exit-fp-attests-wrong-kanji', withExit((s) => (s.kin.id = `石石${[...s.kin.id].slice(2).join('')}`)), ['fp-attests', 'vouch']);
  add('exit-fp-attests-a-string', withExit((s) => (s.kin['fp-attests'] = '2')), ['fp-attests', 'vouch']);
  for (const [n, k] of Object.entries(KEY_FAULTS)) add(`exit-public-key-${n}`, both((b) => (b.kin['public-key'] = k)), ['shape']);
  for (const [n, f] of Object.entries(FP_FAULTS)) add(`exit-fingerprint-${n}`, both((b) => (b.kin.fingerprint = f(b.kin.fingerprint))), ['shape']);
  // the origin form (spec 0.2.3): the vouch and the root fingerprint go together or not at all, planted alone both ways round
  add('exit-half-form-a-vouch-without-the-root', withExit((s) => delete s.from['root-fingerprint']), ['exit-half-form']);
  add('exit-half-form-the-root-without-a-vouch', withExit((s) => delete s.vouch), ['exit-half-form']);
  add('exit-origin-form-without-a-namespace', origin((s) => delete s.from.namespace), ['shape']);
  add('exit-origin-form-root-not-hex-is-not-origin', origin((s) => (s.from['root-fingerprint'] = 'zz')), ['shape', 'exit-half-form']);

  // ── the entry ────────────────────────────────────────────────────────────────────────────────────────────────
  const withEntry = (edit, opts) => {
    const v = vouch();
    const x = exit(v);
    return passport([v, x, entry(x, edit, opts)]);
  };
  add('entry-lacks-a-field', withEntry((s) => delete s.host), ['shape']);
  add('entry-carries-its-own-residence', withEntry((s) => (s.residence = 'both')), ['shape']);
  add('entry-exit-not-hex', withEntry((s) => (s.exit = 'xyz')), ['shape']);
  add('entry-host-root-not-hex', withEntry((s) => (s.host['root-fingerprint'] = 'zz')), ['shape']);
  add('entry-date-not-a-real-day', withEntry((s) => (s.date = '2026-00-01')), ['shape']);
  add('entry-fp-attests-wrong-kanji', withEntry((s) => (s.kin.id = `石石${[...s.kin.id].slice(2).join('')}`)), ['fp-attests']);
  add('entry-one-key-in-two-roles', withEntry((s) => (s.gardener = entity(HOST_KIN, 3, 'gardener-b')), { gardener: HOST_KIN }), ['key-reuse']);
  add('entry-kin-signature-missing', withEntry(null, { skip: ['kin'] }), ['pending']);
  add('entry-gardener-signature-missing', withEntry(null, { skip: ['gardener'] }), ['pending']);
  add('entry-kin-signature-under-the-old-key', withEntry(null, { kin: KIN }), ['signature']);
  add('entry-signature-by-the-root', withEntry(null, { roleName: { kin: 'root' } }), ['signature-role', 'pending']);
  add('entry-one-id-in-two-roles', withEntry((s) => (s.gardener.id = s.kin.id)), ['id-reuse', 'fp-attests']);
  add('entry-fp-attests-a-string', withEntry((s) => (s.kin['fp-attests'] = '2')), ['fp-attests']);
  for (const [n, k] of Object.entries(KEY_FAULTS)) add(`entry-public-key-${n}`, withEntry((s) => (s.kin['public-key'] = k)), ['shape']);
  for (const [n, f] of Object.entries(FP_FAULTS)) add(`entry-fingerprint-${n}`, withEntry((s) => (s.kin.fingerprint = f(s.kin.fingerprint))), ['shape']);
  {
    const v = vouch();
    const x = exit(v);
    const nb = entry(x);
    delete nb.signatures[0].by;
    add('entry-signature-lacks-by', passport([v, x, nb]), ['shape', 'pending']);
    const nn = entry(x);
    nn.signatures[0].by = 7;
    add('entry-signature-by-is-a-number', passport([v, x, nn]), ['shape', 'pending']);
  }
  return out;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const all = fixtures();
  if (process.argv[2] === '--write') {
    fs.writeFileSync(
      process.argv[3],
      `${JSON.stringify({ keys: Object.fromEntries(Object.entries(KEYS).map(([n, k]) => [n, { 'public-key': k.b64, fingerprint: k.fingerprint }])), fixtures: all, later: laterRows() }, null, 2)}\n`,
    );
    console.log(`wrote ${process.argv[3]} (${all.length} passports)`);
  } else {
    console.log(`${all.length} fixtures: ${all.filter((f) => f.want.length === 0).length} the reader takes, a fault planted alone in each of the rest`);
  }
}
