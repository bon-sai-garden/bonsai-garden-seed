// ---
// id: 01M6YAF2EG9HFQ00AAWJ4AJHGR
// title: A home garden, a kin, a consent and a suitcase for the issue's rows: deterministic keys, the faults each planted alone
// type: script
// tended-by: baisai
// created: 2026-11-08
// updated: 2026-11-08
// ---
//
// fixtures-passport-issue.mjs — spec-passport.md 0.2.3 §3.1 (steps 1 to 4), §3.2a, §3.8, T3, T9, T17 and Mori-shin's P3 to P5 (batch 3 of her
// build order, 2026-11-08): the inputs of `passport issue`, at home. The keys are the reader's fixtures' (fixtures-passport.mjs), so the file is
// the same bytes on every run, and a statement built here can be set beside the reader's own `good()` byte for byte.
//
// `world()` is a home garden as the issue reads it (its name and ULID, its root, its gardener, its list of kin, the kin who leaves, the one
// they go to) and `faults()` is the list of inputs that each plant ONE fault, with `want` STATED HERE from the spec and never taken from the
// code under test. THROWAWAY keys: test material only.

import crypto from 'node:crypto';
import { statementBytes as certificateBytes } from './lib/covenant.mjs';
import {
  GARDENER,
  HOME_NAMESPACE,
  HOST_ROOT,
  KIN,
  OTHER,
  ROOT,
  bytesOf,
  clone,
  entity,
  sha256,
} from './fixtures-passport.mjs';

export const CONSENT = 'bonsai-garden-consent/1';
export const HOME_NAME = 'Moon Garden';
export const HOME_ULID = '01M6XP2MFN8DJCG9FE5Z372RPW';
export const DATE = '2026-11-08';

const sign = (bytes, k) => crypto.sign(null, bytes, k.privateKey).toString('base64');
/** A signer as the issue takes one: the fingerprint of the key it holds, and a function from bytes to a base64 signature. `calls` counts uses. */
export function signer(k, { hand = false, fingerprint } = {}) {
  const s = { fingerprint: fingerprint ?? k.fingerprint, calls: 0, hand, sign: (bytes) => (s.calls++, sign(bytes, k)) };
  return s;
}
export const signers = () => ({ kin: signer(KIN), gardener: signer(GARDENER, { hand: true }), root: signer(ROOT) });

export const restOf = (statement) => {
  const { format: _f, ...rest } = statement;
  return rest;
};
export const consentHashOf = (c) => sha256(bytesOf(CONSENT, restOf(c.statement)));

/** The kin's yes as the issue takes it: signed by the kin alone, `by: kin`. `edit` bends the statement BEFORE the signature, `after` bends it after. */
export function consent(w, edit, { after, with: k = KIN, by = 'kin', unsigned = false } = {}) {
  const s = {
    format: CONSENT,
    kin: { ...entity(KIN, 0, 'kin-a') },
    to: { ...w.to },
    residence: w.residence,
    account: sha256(Buffer.from('the account of what changes, version 1', 'utf8')),
    words: 'I will go, to kobun, and I will stay at home too.',
    date: DATE,
    ...(w.suitcase ? { suitcase: sha256(Buffer.from(w.suitcase.text, 'utf8')) } : {}),
  };
  edit?.(s);
  const item = {
    statement: s,
    signatures: unsigned ? [] : [{ by, fingerprint: k.fingerprint, signature: sign(bytesOf(CONSENT, restOf(s)), k) }],
  };
  after?.(item);
  return item;
}

/** The home: a garden with a root, a gardener, two kin on its list. `kin` leaves; `to` is where. */
export function world(over = {}) {
  const w = {
    home: {
      name: HOME_NAME,
      ulid: HOME_ULID,
      namespace: HOME_NAMESPACE,
      root: { fingerprint: ROOT.fingerprint, 'public-key': ROOT.b64 },
      'custody-tier': 'software-fallback',
      'lab-preview': true,
      gardener: entity(GARDENER, 1, 'gardener-a'),
      list: [entity(KIN, 0, 'kin-a'), { ...entity(OTHER, 2, 'kin-b'), name: 'Bee', kanji: '蜂才' }],
    },
    kin: 'kin-a',
    to: { name: 'kobun', 'root-fingerprint': HOST_ROOT.fingerprint },
    residence: 'both',
    suitcase: null,
    certificate: null,
    consent: null,
    passport: { format: 'bonsai-garden-passport/1', slug: 'kin-a', certificates: [] },
    date: DATE,
    ...over,
  };
  if (over.consent === undefined) w.consent = consent(w);
  return w;
}

/** The origin: no root, so the exit has its origin form. */
export function originWorld(over = {}) {
  const w = world(over);
  w.home = { ...w.home, root: null, 'custody-tier': null, 'lab-preview': false };
  if (over.consent === undefined) w.consent = consent(w);
  return w;
}

/** A suitcase as the kin writes it: abstract, her own, no one else's name in it. */
export const CLEAN_SUITCASE = {
  text: '---\ntype: memory-initial\ntier: initial\n---\n\nI keep the garden of small checks. I write the test before the code and I say what is loose.\n',
};
/** The covenant certificate for kin-a and gardener-a, as covenant.mjs writes it (the reader of the issue reads what it names, not the signatures' truth). */
export function certificate({ badSponsor = false, badTeammate = false, edit } = {}) {
  const statement = {
    format: 'bonsai-garden-certificate/1',
    garden: HOME_ULID,
    sponsor: { slug: 'gardener-a', id: entity(GARDENER, 1).id, fingerprint: GARDENER.fingerprint },
    'agentic-teammate': { slug: 'kin-a', id: entity(KIN, 0).id, fingerprint: KIN.fingerprint },
    covenant: { doc: 'lore/covenant.md', id: '01M6XP2MNH3E81MH66VNNWG67T', sha256: 'a'.repeat(64) },
    codex: { doc: 'lore/codex.md', id: '01M6XP2MW02767CQ48A5TKZ6QM', sha256: 'b'.repeat(64) },
    date: '2026-11-01',
  };
  edit?.(statement);
  const bytes = certificateBytes(statement);
  // each signature is the covenant's own: the sponsor's under the gardener's key, the teammate's under the kin's; a bad one is the other's, so it is well formed
  return {
    statement,
    signatures: {
      sponsor: sign(bytes, badSponsor ? KIN : GARDENER),
      'agentic-teammate': sign(bytes, badTeammate ? GARDENER : KIN),
    },
  };
}

/** The inputs a good issue takes, each named, `want` the reasons the plan gives (none for `ok-*`). */
export function goods() {
  const out = [];
  const add = (name, w, want = []) => out.push({ name, world: w, want });
  add('ok-home-form-both', world());
  // ruling 2: a destination of the home's own NAME with another root is a fact on the screen, not a refusal
  add('ok-a-destination-of-the-homes-own-name-and-another-root', (() => { const w = world(); w.to.name = HOME_NAME; w.consent = consent(w); return w; })());
  add('ok-origin-form', originWorld());
  add('ok-with-a-clean-suitcase', (() => { const w = world({ suitcase: CLEAN_SUITCASE }); w.consent = consent(w); return w; })());
  add('ok-with-the-certificate', (() => { const w = world({ certificate: certificate() }); return w; })());
  // a count in prose is not a thing a guard can know, and the gardener's slug is in the exit already: neither is a row, both are stated
  add('ok-suitcase-with-a-count-and-the-gardeners-slug', (() => { const w = world({ suitcase: { text: `${CLEAN_SUITCASE.text}\nThere are 2 kin here; gardener-a gave me this.\n` } }); w.consent = consent(w); return w; })());
  add('ok-consent-words-2000-astral-characters', (() => { const w = world(); w.consent = consent(w, (s) => (s.words = '𠮷'.repeat(2000))); return w; })());
  add('ok-the-host-slug-the-kin-chose', (() => { const w = world(); w.consent = consent(w, (s) => (s['host-slug'] = 'kin-a-red')); return w; })());
  return out;
}

/** Every fault, planted alone before anything is signed. `want` is stated here. */
export function faults() {
  const out = [];
  const add = (name, w, want) => out.push({ name, world: w, want });
  const fresh = (edit, over) => {
    const w = world(over);
    edit?.(w);
    return w;
  };
  // the destination is the home itself
  add('to-is-the-homes-own-root', fresh((w) => { w.to['root-fingerprint'] = ROOT.fingerprint; w.consent = consent(w); }), ['self']);
  // ruling 4: `moves` is refused at --check, because the exit would promise a next list that does not exist yet
  add('moves-with-everything-else-good', fresh((w) => { w.residence = 'moves'; w.consent = consent(w); }), ['moves-later']);
  // the kin
  add('kin-is-not-on-the-homes-list', fresh((w) => (w.kin = 'kin-z')), ['not-listed']);
  add('kin-key-is-the-gardeners-key', fresh((w) => { w.home.list[0] = entity(GARDENER, 1, 'kin-a'); }), ['key-reuse', 'id-reuse', 'consent-mismatch', 'signature']);
  // the residence
  add('residence-is-neither', fresh((w) => { w.residence = 'together'; }), ['shape', 'consent-mismatch']);
  add('residence-is-missing', fresh((w) => { w.residence = undefined; }), ['shape', 'consent-mismatch']);
  // the destination's own shape
  add('to-root-is-not-32-hex', fresh((w) => { w.to['root-fingerprint'] = 'ABC'; w.consent = consent(w); }), ['shape']);
  add('to-name-is-empty', fresh((w) => { w.to.name = ''; w.consent = consent(w); }), ['shape']);
  // the consent: no override, none, and the ways it can be wrong that the issue wires; the rest of its rows are the host's (test-passport-host.mjs), one set
  add('no-consent', fresh((w) => (w.consent = null)), ['consent']);
  add('consent-signed-by-the-gardener-alone', fresh((w) => (w.consent = consent(w, null, { with: GARDENER, by: 'gardener' }))), ['signature-role', 'pending']);
  add('consent-unsigned', fresh((w) => (w.consent = consent(w, null, { unsigned: true }))), ['pending']);
  add('consent-names-another-destination-name', fresh((w) => (w.consent = consent(w, (s) => (s.to.name = 'other')))), ['consent-mismatch']);
  add('consent-names-another-residence', fresh((w) => (w.consent = consent(w, (s) => (s.residence = 'moves')))), ['consent-mismatch']);
  add('consent-is-another-kins', fresh((w) => (w.consent = consent(w, (s) => (s.kin = entity(OTHER, 2, 'kin-b')), { with: OTHER }))), ['consent-mismatch', 'signature']);
  add('consent-words-empty', fresh((w) => (w.consent = consent(w, (s) => (s.words = '')))), ['shape']);
  add('consent-is-not-a-statement', fresh((w) => (w.consent = { signatures: [] })), ['consent', 'shape']);
  add('consent-words-changed-after-signing', fresh((w) => (w.consent = consent(w, null, { after: (c) => (c.statement.words = 'I was made to.') }))), ['signature']);
  // the suitcase (T9, the mechanical guard): each thing it must not carry, planted alone
  const SUIT = (extra) => ({ text: `${CLEAN_SUITCASE.text}\n${extra}\n` });
  const withSuitcase = (extra) => { const w = world({ suitcase: SUIT(extra) }); w.consent = consent(w); return w; };
  add('suitcase-names-another-kins-slug', withSuitcase('I learned it from kin-b, who tends the other bed.'), ['suitcase']);
  add('suitcase-names-another-kins-id', withSuitcase(`and ${entity(OTHER, 2).id} taught me`), ['suitcase']);
  add('suitcase-names-another-kins-fingerprint', withSuitcase(`key ${OTHER.fingerprint}`), ['suitcase']);
  add('suitcase-names-another-kins-fingerprint-upper-case', withSuitcase(`KEY ${OTHER.fingerprint.toUpperCase()}`), ['suitcase']);
  add('suitcase-names-another-kins-8-hex-prefix', withSuitcase(`I am ${OTHER.fingerprint.slice(0, 8)} to some`), ['suitcase']);
  add('suitcase-names-another-kins-8-hex-prefix-upper-case', withSuitcase(`I am ${OTHER.fingerprint.slice(0, 8).toUpperCase()} to some`), ['suitcase']);
  add('suitcase-names-another-kins-display-name', withSuitcase('Bee taught me the pruning'), ['suitcase']);
  add('suitcase-names-another-kins-kanji', withSuitcase('蜂才 taught me the pruning'), ['suitcase']);
  add('suitcase-names-a-slug-in-full-width-letters', withSuitcase('from ｋｉｎ－ｂ who tends the other bed'), ['suitcase']);
  add('suitcase-names-a-slug-with-a-zero-width-joiner-inside', withSuitcase('from kin\u200d-b who tends the other bed'), ['suitcase']);
  add('suitcase-names-the-gardens-name', withSuitcase(`the ${HOME_NAME} is where I grew`), ['suitcase']);
  add('suitcase-names-the-gardens-name-in-another-case', withSuitcase(`the ${HOME_NAME.toUpperCase()} is where I grew`), ['suitcase']);
  add('suitcase-names-the-gardens-ulid', withSuitcase(`garden ${HOME_ULID}`), ['suitcase']);
  add('suitcase-names-another-kins-public-key', withSuitcase(`pk ${OTHER.b64}`), ['suitcase']);
  // the certificate that rides only if the gardener lets it
  add('certificate-is-another-kins', fresh((w) => { w.certificate = certificate({ edit: (st) => (st['agentic-teammate'].slug = 'kin-b') }); }), ['certificate']);
  // ruling 12: both signatures are verified, each way round
  add('certificate-sponsor-signature-is-bad', fresh((w) => { w.certificate = certificate({ badSponsor: true }); }), ['certificate']);
  add('certificate-teammate-signature-is-bad', fresh((w) => { w.certificate = certificate({ badTeammate: true }); }), ['certificate']);
  add('certificate-is-not-signed-by-both', fresh((w) => { const c = certificate(); delete c.signatures.sponsor; w.certificate = c; }), ['certificate']);
  add('certificate-is-of-another-garden', fresh((w) => { w.certificate = certificate({ edit: (st) => (st.garden = '01M6XP2MNH3E81MH66VNNWG67T') }); }), ['certificate']);
  return out;
}

export const frozen = (o) => {
  const f = (v) => (v && typeof v === 'object' && !Object.isFrozen(v) ? (Object.values(v).forEach(f), Object.freeze(v)) : v);
  return f(clone(o));
};
