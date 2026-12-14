// ---
// id: 01M6YB14G10SPPRQGEVWNP8QM5
// title: A host garden, a passport that arrives, a kin who takes a key of their own or keeps the original: the enter's inputs and the faults planted alone
// type: script
// tended-by: baisai
// created: 2026-11-08
// updated: 2026-11-08
// ---
//
// fixtures-passport-enter.mjs — spec-passport.md 0.2.3 §3.1 (steps 5 to 8), §3.4, §3.5, §3.7, §3.8, T8, T10, T11, T18, T20, T21 and Mori-shin's P6 to P9, P15
// (batch 4 of her build order, 2026-11-08): the inputs of `passport enter`, at the host. The keys are the reader's fixtures' (fixtures-passport.mjs), and the passport
// that arrives is the reader's own `good()` with the kin's yes added, so nothing here is made by the code under test.
//
// `world()` is a host garden (its name, root, gardener, registry), the passport that reached it, the kin's host entity (a key of the host's own, or the original),
// what the pot holds of the lineage, and the host's checks (batch 2) as an injected stand-in that says what the fixture says (the real ones are an integration row).
// `faults()` plant ONE fault each with `want` STATED HERE from the spec. THROWAWAY keys: test material only.

import crypto from 'node:crypto';
import {
  GARDENER,
  HOME_NAMESPACE,
  HOST_GARDENER,
  HOST_KIN,
  HOST_NAMESPACE,
  HOST_ROOT,
  KIN,
  OTHER,
  ROOT,
  bytesOf,
  clone,
  entity,
  exit as readerExit,
  passport as readerPassport,
  sha256,
  vouch as readerVouch,
} from './fixtures-passport.mjs';
import { consent, DATE as HOME_DATE, world as homeWorld, signer } from './fixtures-passport-issue.mjs';

export { signer };
export const HOST_DATE = '2026-11-09';
export const HOST_NAME = 'kobun';
const sign = (bytes, k) => crypto.sign(null, bytes, k.privateKey).toString('base64');
export const restOf = (statement) => {
  const { format: _f, ...rest } = statement;
  return rest;
};
export const exitHashOf = (x) => sha256(bytesOf('bonsai-garden-exit/1', restOf(x.statement)));
export const entryHashOf = (e) => sha256(bytesOf('bonsai-garden-entry/1', restOf(e.statement)));

/** The passport that arrives: the vouch, the kin's yes, the exit (home form), or the origin form with neither vouch nor root. */
export function arrived({ residence = 'both', origin = false, hostSlug = null, editExit, keepConsent = true } = {}) {
  const hw = homeWorld({ residence, consent: undefined });
  const c = consent(hw, (s) => {
    if (hostSlug) s['host-slug'] = hostSlug;
  });
  const v = readerVouch();
  const x = readerExit(v, (s) => {
    s.residence = residence;
    s.consent = sha256(bytesOf('bonsai-garden-consent/1', restOf(c.statement)));
    if (origin) {
      delete s.vouch;
      delete s.from['root-fingerprint'];
    }
    editExit?.(s);
  });
  const items = origin ? [c, x] : [v, c, x];
  return readerPassport(keepConsent ? items : items.filter((i) => i !== c));
}

/** The host's checks as a stand-in: no problems, an anchor word; a fixture may state problems for them to give. */
export const standIn = (problems = [], anchor = 'not anchored', seen = null) => (passport, ctx) => {
  seen?.push(structuredClone(ctx));
  return { problems: problems.map((p) => ({ ...p })), anchor };
};

/** The lineage a package carries, as text: the bunshin attestation and lineage.md; either may be absent. */
export const PACKAGE = {
  attestation: '---\ntype: attestation\n---\nFrom Eisai, with a hand, to this kin.\n',
  lineage: '---\ntype: lineage\n---\nMade by a rite in the garden of the moon.\n',
  // each record travels with its seal (a detached sidecar), byte for byte; the verb reads the seal and hands the reading
  attestationSeal: '{"seal":"attestation-as-the-home-sealed-it"}\n',
  lineageSeal: '{"seal":"lineage-as-the-home-sealed-it"}\n',
  reading: { attestation: 'verified' },
};

export const hostEntity = () => entity(HOST_KIN, 2, 'kin-a');
export const keptEntity = () => entity(KIN, 0, 'kin-a');

/** A host: kobun, a root, a gardener, a registry with one other kin; a mode (a key of its own, or the kept one). */
export function world(over = {}) {
  const w = {
    host: {
      name: HOST_NAME,
      namespace: HOST_NAMESPACE,
      root: { fingerprint: HOST_ROOT.fingerprint, 'public-key': HOST_ROOT.b64 },
      gardener: entity(HOST_GARDENER, 3, 'gardener-b'),
      registry: [{ slug: 'kin-c', id: entity(OTHER, 2).id, fingerprint: OTHER.fingerprint }],
    },
    passport: arrived(),
    kin: hostEntity(),
    package: { ...PACKAGE },
    anchors: {},
    date: HOST_DATE,
    ...over,
  };
  w.deps = { checkEntry: standIn() };
  return w;
}
export const keptWorld = (over = {}) => world({ kin: keptEntity(), ...over });

/** The entry as the reader's fixtures make it, with the entities this world names. */
export function readerEntry(w, { skip = [], kin = HOST_KIN } = {}) {
  const x = w.passport.certificates.find((i) => i.statement?.format === 'bonsai-garden-exit/1');
  const s = {
    format: 'bonsai-garden-entry/1',
    exit: exitHashOf(x),
    kin: { ...w.kin },
    gardener: { ...w.host.gardener },
    host: { 'root-fingerprint': w.host.root.fingerprint, namespace: w.host.namespace },
    date: w.date,
  };
  const bytes = bytesOf('bonsai-garden-entry/1', restOf(s));
  return { statement: s, signatures: [['kin', kin, s.kin.fingerprint], ['gardener', HOST_GARDENER, s.gardener.fingerprint]].filter(([r]) => !skip.includes(r)).map(([by, k, fingerprint]) => ({ by, fingerprint, signature: sign(bytes, k) })) };
}

export const signers = (kept = false) => ({ kin: signer(kept ? KIN : HOST_KIN), gardener: signer(HOST_GARDENER, { hand: true }) });

/** Inputs a good enter takes: each named, none wants a problem. */
export function goods() {
  const out = [];
  const add = (name, w, kept = false) => out.push({ name, world: w, kept });
  add('ok-host-key-both', world());
  add('ok-host-key-moves', world({ passport: arrived({ residence: 'moves' }) }));
  add('ok-host-key-origin-form', world({ passport: arrived({ origin: true }) }));
  add('ok-kept-key-both', keptWorld(), true);
  add('ok-kept-key-moves', keptWorld({ passport: arrived({ residence: 'moves' }) }), true);
  add('ok-kept-key-origin-form', keptWorld({ passport: arrived({ origin: true }) }), true);
  add('ok-a-slug-the-kin-chose', world({ passport: arrived({ hostSlug: 'kin-a-red' }), kin: { ...hostEntity(), slug: 'kin-a-red' } }));
  add('ok-the-same-slug-under-the-same-key-is-a-kin-already-there', (() => { const w = world(); w.host.registry.push({ slug: 'kin-a', id: hostEntity().id, fingerprint: hostEntity().fingerprint }); return w; })());
  add('ok-the-registry-row-has-the-same-key-and-no-id', (() => { const w = world(); w.host.registry.push({ slug: 'kin-a', fingerprint: hostEntity().fingerprint }); return w; })());
  add('ok-no-lineage-in-the-package-is-a-reading-not-a-refusal', world({ package: { attestation: null, lineage: null } }));
  return out;
}

/** Faults, planted alone. `want` is the reasons the plan gives; the host's own checks are the stand-in's unless the fixture states some. */
export function faults() {
  const out = [];
  const add = (name, w, want) => out.push({ name, world: w, want });
  // the slug (T18)
  add('slug-taken-under-another-fingerprint', (() => { const w = world(); w.host.registry.push({ slug: 'kin-a', id: entity(OTHER, 2).id, fingerprint: OTHER.fingerprint }); return w; })(), ['slug-taken']);
  add('slug-taken-by-the-home-key-when-a-host-key-enters', (() => { const w = world(); w.host.registry.push({ slug: 'kin-a', id: keptEntity().id, fingerprint: KIN.fingerprint }); return w; })(), ['slug-taken']);
  add('slug-differs-and-the-consent-chose-none', world({ kin: { ...hostEntity(), slug: 'kin-a-red' } }), ['slug-unchosen']);
  add('slug-differs-from-the-one-the-consent-chose', world({ passport: arrived({ hostSlug: 'kin-a-blue' }), kin: { ...hostEntity(), slug: 'kin-a-red' } }), ['slug-unchosen']);
  add('slug-is-the-exits-but-the-consent-chose-another', world({ passport: arrived({ hostSlug: 'kin-a-blue' }) }), ['slug-unchosen']);
  // a kept key is the exit's whole (T8): one field differing while another is equal, each planted alone
  const keptEdit = (edit) => keptWorld({ kin: edit(keptEntity()) });
  add('kept-key-id-differs-alone', keptEdit((e) => ({ ...e, id: `${[...e.id].slice(0, 2).join('')}石火` })), ['identity']);
  add('kept-key-fp-attests-differs-alone', keptEdit((e) => ({ ...e, 'fp-attests': 1 })), ['identity']);
  add('kept-key-fingerprint-differs-alone', keptEdit((e) => ({ ...e, fingerprint: HOST_KIN.fingerprint })), ['identity', 'fingerprint', 'fp-attests']);
  add('kept-key-public-key-differs-alone', keptEdit((e) => ({ ...e, 'public-key': HOST_KIN.b64 })), ['identity', 'fingerprint']);
  add('host-key-claims-the-homes-id', world({ kin: { ...hostEntity(), id: keptEntity().id } }), ['identity', 'fp-attests']);
  // F2: one key is one kin here; a kept key entered under a second slug is the same fingerprint in two rows
  add('kept-key-already-here-under-another-slug', (() => { const w = keptWorld(); w.host.registry.push({ slug: 'kin-z', id: keptEntity().id, fingerprint: KIN.fingerprint }); return w; })(), ['key-twice']);
  // the host's own checks speak through: whatever the stand-in states is in the plan, under its own name
  add('the-hosts-checks-refuse-the-destination', (() => { const w = world(); w.deps.checkEntry = standIn([{ reason: 'destination', detail: 'an exit for another garden' }]); return w; })(), ['destination']);
  add('the-hosts-checks-refuse-and-the-slug-is-taken-too', (() => { const w = world(); w.deps.checkEntry = standIn([{ reason: 'spent', detail: 'used' }]); w.host.registry.push({ slug: 'kin-a', id: entity(OTHER, 2).id, fingerprint: OTHER.fingerprint }); return w; })(), ['spent', 'slug-taken']);
  // a consent the exit does not name chooses nothing
  add('slug-chosen-by-a-consent-the-exit-does-not-name', world({ passport: arrived({ hostSlug: 'kin-a-red', editExit: (st) => (st.consent = 'a'.repeat(64)) }), kin: { ...hostEntity(), slug: 'kin-a-red' } }), ['slug-unchosen']);
  // which exit is being entered
  add('no-exit-in-the-passport', world({ passport: readerPassport([readerVouch()]) }), ['exit']);
  add('two-exits-and-none-named', (() => { const a = arrived(); const b = arrived({ residence: 'moves' }); return world({ passport: readerPassport([...a.certificates, ...b.certificates.filter((i) => i.statement?.format === 'bonsai-garden-exit/1' || i.statement?.format === 'bonsai-garden-consent/1')]) }); })(), ['exit']);
  // the entry's own rows are the reader's
  add('the-host-key-is-the-gardeners-key', world({ kin: { ...entity(HOST_GARDENER, 3, 'kin-a') } }), ['key-reuse', 'id-reuse']);
  return out;
}

export const frozen = (o) => {
  const f = (v) => (v && typeof v === 'object' && !Object.isFrozen(v) ? (Object.values(v).forEach(f), Object.freeze(v)) : v);
  return f(o);
};
export { HOME_DATE, HOME_NAMESPACE, GARDENER, ROOT, clone };
