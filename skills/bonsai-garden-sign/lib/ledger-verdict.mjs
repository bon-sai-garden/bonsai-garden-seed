// ---
// id: 01MAW2KJT13FAJCNK0A8483HS8
// title: ledger-verdict — what a verifier says, under a root certificate, a key ledger and a frozen set (key v2, lane L3)
// type: script
// tended-by: baisai
// created: 2026-12-27
// updated: 2026-12-28
// ---
/**
 * ledger-verdict.mjs — all the decisions of key architecture v2, in one pure function: ledgerVerdict(question) → verdict.
 *
 * Written from skills/bonsai-garden-keys/references/key-ledger-format.md (frozen since 0.10.3), section by section, and held
 * to its vectors by ../test-ledger-verdict.mjs. The section names in the comments below are that document's; R1 to R27 and A1
 * to B14 are Mori-shin's rulings after the freeze (27 Dec 2026), which bind before the document carries them. The formats
 * themselves (canonical JSON, the shape checks, the tree) are key-ledger-reader.mjs, generated from the keys skill.
 *
 * PURE: it reads no file, no clock, no network and no environment. The caller brings the documents, the time and the pins.
 *
 * WHAT GOES IN. Every signed document is its exact BYTES, never a parsed object: a parsed one has already lost the duplicate key
 * or the trailing byte that must refuse it. An object in their place throws.
 *
 *   kind         'seal' · 'statement' · 'answer' · 'countersign' · 'succession' · 'anchor' · 'certificate' · 'ledger'
 *   mode         'test' reads the fixture garden; anything else, or nothing, is production and refuses it by name
 *   at           the verifier's clock, `YYYY-MM-DDTHH:MM:SSZ`
 *   pins         { release: { garden, root } | null, site: bytes | null, verifiers: [public key hex, …] }
 *   seen         { certificate: bytes, ledger: bytes | null } | null: the last ones this verifier accepted, whole. A verifier
 *                that ever held a ledger, bundled or accepted, brings it here: with none handed over, that one is used (A11, R16)
 *   certificate, ledger, frozen      bytes, or null when not to hand
 *   proof        the proof: its file's bytes, read strictly here, or parsed by a caller that has read them so; or null
 *   attest       { attestation: bytes, frozen, proof } | null: the owner's re-attestation, for a marked seal or statement
 *   seal: `seal` (the sidecar, parsed, its schema already checked) and `fileHash` (blake2b-512 of the file, hex)
 *   statement: `statement` (the exact signed bytes) and `signature` { fp, sig }
 *   answer: `answer` (its BYTES as they arrived, R26 and R27; its text or an object only where the bytes are gone) and `use`, 'receipt' or 'answer'
 *   countersign: `countersign` (bytes | null), `artifact` { name, sha256 }, `shipped` { certificate, ledger } | null
 *   succession: `succession` (bytes); anchor: `anchor` (bytes)
 *
 * WHAT COMES OUT. The nine-field verdict, null where a field does not apply. Or null itself, for a seal, a statement or a
 * succession when neither a certificate nor a ledger was handed over or ever held: this module has nothing to say, and the caller
 * goes on as it did before key v2 (B13). With a good certificate and no ledger it throws LedgerMissing (R17, and R22 for a
 * counter-sign), which every caller treats as a refusal. A statement's verdict says what the key's word is worth; whether the statement needed THAT key's word is the
 * caller's to check, since a statement names no signer (B12).
 *
 * NOT BUILT: the bond (S55, the gardener's question H17). An active key whose entry has `bond: true` throws BondNotBuilt, so
 * that nothing is said of it and it can never read as `ok`. Every caller treats that error as a refusal (R4).
 */

import * as F from './key-ledger-reader.mjs';

/** The reserved id of the fixture garden (keys/lib/fixture-keys.mjs; the test holds the two equal). */
export const FIXTURE_GARDEN = '00000000000000000000000000';

export class BondNotBuilt extends Error {
  constructor(fp) {
    super(`the key ${fp} speaks only with a bond, and no verifier reads bonds yet: nothing is said of what it signed`);
    this.code = 'BOND_NOT_BUILT';
  }
}

const say = (verdict, fields = {}) =>
  Object.freeze({
    verdict,
    until: null,
    since: null,
    'revoked-since': null,
    successor: null,
    window: null,
    reason: null,
    note: null,
    pin: null,
    ...fields,
  });
export const refused = (reason) => say('ledger-refused', { reason });

// ── reading ───────────────────────────────────────────────────────────────────────────────────────────────────────────

const given = (v) => v !== null && v !== undefined;
const isRecord = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
function bytesOf(v, name) {
  if (!(v instanceof Uint8Array)) throw new TypeError(`${name}: a signed document is given as its exact bytes`);
  return v;
}

/** A file that holds only `null` is its own canonical form, and only its shape is wrong (R37). `readDocument` says null for both. */
const NULL = Buffer.from('null');

/** { doc } or { problem }: the document's exact bytes, then its shape. */
function read(v, name, shapeProblem) {
  const doc = F.readDocument(bytesOf(v, name));
  if (doc === null) return { problem: Buffer.from(v).equals(NULL) ? 'malformed' : 'not-canonical' };
  return shapeProblem(doc) ? { problem: 'malformed' } : { doc };
}

/** Does the signature hold over `body` in the format's domain, under the key of this entry? */
const heldBy = (entry, format, body, sig) => F.holds(entry.pk, F.signedBytes(format, body), sig);
const signatureOf = (doc, role) => doc.signatures.find((s) => s.role === role) ?? null;
/** The certificate's one key in office of this role. */
const inOffice = (certificate, role) => certificate.keys.find((e) => e.role === role && e.status === 'active');

// ── 1. the fixture garden ─────────────────────────────────────────────────────────────────────────────────────────────

/** A garden id is a ULID, and Crockford base32 reads O as 0, I and L as 1, in either case. */
const isFixture = (id) =>
  typeof id === 'string' && id.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1') === FIXTURE_GARDEN;
/** The garden a document names, or null. R23: bytes that are not a canonical document name none; reading them says what is wrong. */
const gardenNamed = (bytes) =>
  Object.values(F.readDocument(bytes) ?? {}).find((v) => given(v?.garden))?.garden ?? null;

/**
 * R25: the documents this question is judged by, and no other, decide `fixture-refused`. What is held is one of them only where it
 * stands in for what was not handed over (pairFor). A paper laid beside them (a set, a re-attestation, a shipped pair, a pin), a held
 * pair that is only compared with, and what stands inside a signed statement (R23) are not asked, or a stray one could turn a good
 * seal's `ok` into a refusal: the comparison of gardens (R1) refuses it if it is ever read.
 */
function judgedBy(q) {
  const { kind, certificate, ledger, seen } = q;
  if (kind === 'anchor') return [q.frozen];
  if (kind === 'answer') return [certificate ?? seen?.certificate]; // R24: beside an answer no ledger is looked at
  const itself = ['countersign', 'succession'].includes(kind) ? [q[kind]] : [];
  const heldLedger = kind === 'certificate' ? null : seen?.ledger;
  if (given(certificate)) return [certificate, ledger ?? heldLedger, ...itself];
  if (given(ledger)) return [ledger, ...itself]; // R21: no held certificate stands in beside it
  return [seen?.certificate, heldLedger, ...itself];
}
const namesFixture = (q) => judgedBy(q).some((d) => d instanceof Uint8Array && isFixture(gardenNamed(d)));

// ── 2. the certificate ────────────────────────────────────────────────────────────────────────────────────────────────

/** *Where the root pin comes from*, source 2: the root the site names, or null when what it sent is no pin. */
function siteRoot(site, verifiers, garden, at) {
  if (!given(site)) return null;
  const { doc } = read(site, 'pins.site', F.rootPinProblem);
  if (!doc || doc.pin.garden !== garden) return null;
  // only an answer key this verifier was BUILT with: one the certificate being judged lists does not count
  const pk = verifiers.find((k) => F.isHash(k) && F.fpOf(k) === doc.signature.fp);
  if (!pk || !F.holds(pk, F.signedBytes(F.ROOT_PIN_FORMAT, doc.pin), doc.signature.sig)) return null;
  if (F.notYetValid(doc.pin.issued, at) || at >= doc.pin.expires) return null;
  return doc.pin.root;
}

/** { root, pin } or { problem }. */
function pinnedRoot(pins, garden, at) {
  const release = pins.release?.garden === garden && F.isFp(pins.release.root) ? pins.release.root : null;
  const site = siteRoot(pins.site, pins.verifiers ?? [], garden, at);
  if (release && site && release !== site) return { problem: 'root-pin-conflict' };
  if (release) return { root: release, pin: 'release' };
  return site ? { root: site, pin: 'site' } : { problem: 'no-root-pin' };
}

/** W16: two pins for this garden that name different roots stop a check before any pair is looked at. */
export const pinsConflict = (pins, garden, at) => pinnedRoot(pins, garden, at).problem === 'root-pin-conflict';

/** *Freshness*, the rules that are the same for either document. */
function sequenceProblem(body, hash, was, wasHash) {
  if (body.seq < was.seq) return 'seq-behind';
  if (body.seq === was.seq) return hash === wasHash ? null : 'seq-fork';
  if (body.previous === null) return 'chain-broken';
  return body.seq === was.seq + 1 && body.previous !== wasHash ? 'chain-broken' : null;
}

/** The certificate's shape, and R8: a key is never its own successor, also when no ledger came with it. */
function certificateProblem(doc) {
  const problem = F.certificateProblem(doc);
  if (problem) return problem;
  return doc.certificate.keys.some((e) => e.successor === e.fp) ? 'entry-successor' : null;
}

/** The ledger's shape, and the same rule: it is read before the certificate the ledger names. */
function ledgerProblem(doc) {
  const problem = F.ledgerProblem(doc);
  if (problem) return problem;
  return doc.ledger.keys.some((e) => e.successor === e.fp) ? 'entry-successor' : null;
}

/** { certificate, hash, pin, comparable } or { verdict }. `comparable`: may the last accepted one be held against it? */
function openCertificate(bytes, seen, pins, { at, now }) {
  const { doc, problem } = read(bytes, 'certificate', certificateProblem);
  if (problem) return { verdict: refused(problem) };
  const certificate = doc.certificate;
  const root = inOffice(certificate, 'garden-root');

  const pinned = pinnedRoot(pins, certificate.garden, now);
  if (pinned.problem) return { verdict: refused(pinned.problem) };
  if (root.fp !== pinned.root) return { verdict: refused('root-not-pinned') };

  const signed = signatureOf(doc, 'garden-root');
  if (signed?.fp !== root.fp) return { verdict: refused('garden-root-signature') };
  if (!heldBy(root, F.CERTIFICATE_FORMAT, certificate, signed.sig)) return { verdict: refused('bad-signature') };

  if (F.notYetValid(certificate.issued, at)) return { verdict: refused('not-yet-valid') };
  if (at >= certificate.expires) return { verdict: say('lapsed', { reason: 'certificate' }) };

  const hash = F.certificateHash(doc);
  // *Replacing the garden root*: a root that a release pins is not held to what the root before it said. The site's word is not enough
  const comparable =
    seen !== null && !(pinned.pin === 'release' && inOffice(seen.certificate, 'garden-root').fp !== root.fp);
  if (comparable) {
    const p = sequenceProblem(certificate, hash, seen.certificate, seen.certificateHash);
    if (p) return { verdict: refused(p) };
  }
  return { certificate, hash, pin: pinned.pin, comparable };
}

// ── 3. the ledger ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** Does `ledger` name a frozen set for a key that had none in `was`? */
function namesNewSet(ledger, was) {
  const had = new Set(was.keys.filter((e) => e.frozen !== null).map((e) => e.fp));
  return ledger.keys.some((e) => e.frozen !== null && !had.has(e.fp));
}

/** { ledger, hash } or { verdict }. */
function openLedger(bytes, opened, seen, at) {
  const { certificate } = opened;
  const { doc, problem } = read(bytes, 'ledger', ledgerProblem);
  if (problem) return { verdict: refused(problem) };
  const ledger = doc.ledger;
  if (ledger.garden !== certificate.garden) return { verdict: refused('certificate-mismatch') };
  if (ledger.certificate !== opened.hash) return { verdict: refused('certificate-mismatch') };
  if (F.pairProblem(certificate, ledger)) return { verdict: refused('malformed') };
  if (opened.pin === 'site' && ledger.epoch > F.SITE_PIN_MAX_EPOCH) return { verdict: refused('no-root-pin') };

  const byRoot = signatureOf(doc, 'garden-root');
  const root = inOffice(certificate, 'garden-root');
  if (byRoot && byRoot.fp !== root.fp) return { verdict: refused('garden-root-signature') };
  if (byRoot && !heldBy(root, F.LEDGER_FORMAT, ledger, byRoot.sig)) return { verdict: refused('bad-signature') };
  const byPerson = signatureOf(doc, 'person');
  const person = inOffice(certificate, 'person');
  if (byPerson?.fp !== person.fp) return { verdict: refused('person-signature') };
  if (!heldBy(person, F.LEDGER_FORMAT, ledger, byPerson.sig)) return { verdict: refused('bad-signature') };
  // *When the root must sign a ledger too*, 1: the first one published
  if (ledger.previous === null && !byRoot) return { verdict: refused('garden-root-signature') };

  if (F.notYetValid(ledger.issued, at)) return { verdict: refused('not-yet-valid') };
  if (at >= ledger.expires) return { verdict: say('lapsed', { reason: 'ledger' }) };

  const hash = F.ledgerHash(doc);
  const keys = [...certificate.keys, ...ledger.keys];
  const was = seen?.ledger ?? null;
  const next = was !== null && ledger.previous === seen.ledgerHash;

  // *The repair*: under another person key than signed the last accepted ledger, only the root's signature is asked for
  if (was !== null && seen.ledgerSigner !== person.fp) {
    if (next && !byRoot) return { verdict: refused('garden-root-signature') }; // …too, 3
    return { ledger, hash };
  }
  if (was !== null) {
    const p = sequenceProblem(ledger, hash, was, seen.ledgerHash);
    if (p) return { verdict: refused(p) };
    if (ledger.epoch < was.epoch) return { verdict: refused('epoch-behind') };
    if (next && !byRoot && (ledger.epoch > was.epoch || namesNewSet(ledger, was)))
      return { verdict: refused('garden-root-signature') }; // …too, 2
  }
  // *What may not change*, across any gap: every key of the last accepted ledger, and of the certificate if that one counts. R34: with no
  // ledger held nothing is compared, because only that ledger's signer shows a repair, which may leave a stolen key out
  const earlier = was ? [...was.keys, ...(opened.comparable ? seen.certificate.keys : [])] : [];
  const p = F.historyProblem(earlier, keys);
  return p ? { verdict: refused(p) } : { ledger, hash };
}

/** The last accepted pair, read back. It is this verifier's own record: one that cannot be read stops the check, never frees it. */
function openSeen(seen) {
  if (!given(seen)) return null;
  const c = read(seen.certificate, 'seen.certificate', certificateProblem);
  const l = given(seen.ledger) ? read(seen.ledger, 'seen.ledger', ledgerProblem) : { doc: null };
  if (c.problem || l.problem)
    throw new Error('the last accepted certificate or ledger, as kept here, cannot be read: nothing was checked');
  return {
    certificate: c.doc.certificate,
    certificateHash: F.certificateHash(c.doc),
    ledger: l.doc?.ledger ?? null,
    ledgerHash: l.doc && F.ledgerHash(l.doc),
    ledgerSigner: l.doc && signatureOf(l.doc, 'person')?.fp,
  };
}

/**
 * Both documents, in *The order of checks*, 2 and 3. One of:
 *   { verdict }   they are refused, or have run out
 *   { none }      no certificate and no ledger: as before key v2
 *   { certificate, ledger | null, ledgerHash, pin, garden, keys: Map fp → entry }
 * The documents are judged as of `at`, the pins as of `now`, the verifier's own clock: they differ for a shipped pair only (R2).
 */
function openPair({ certificate, ledger, seen = null, pins, at, now = at }) {
  if (!given(certificate)) return given(ledger) ? { verdict: refused('no-certificate') } : { none: true };
  const kept = openSeen(seen);
  const c = openCertificate(certificate, kept, pins, { at, now });
  if (c.verdict) return c;
  const l = given(ledger) ? openLedger(ledger, c, kept, at) : { ledger: null, hash: null };
  if (l.verdict) return l;
  const keys = new Map([...c.certificate.keys, ...(l.ledger?.keys ?? [])].map((e) => [e.fp, e]));
  return {
    certificate: c.certificate,
    ledger: l.ledger,
    ledgerHash: l.hash,
    pin: c.pin,
    garden: c.certificate.garden,
    keys,
  };
}

// ── 6 and 7. the set and the proof ────────────────────────────────────────────────────────────────────────────────────

/** *Which set is the set*, 2: signed by a garden root and by a person key that either document lists, neither of epoch 1. */
const setSigned = (doc, keys) =>
  ['garden-root', 'person'].every((role) => {
    const s = signatureOf(doc, role);
    const by = s && keys.get(s.fp);
    return !!by && by.role === role && by.epoch !== 1 && heldBy(by, F.FROZEN_FORMAT, doc.set, s.sig);
  });

/** Was this (`leafWith(window)`) in the set that the ended key's own entry names? { leaf } or { problem }. */
function provedInSet(entry, { garden, keys }, frozen, proof, leafWith) {
  if (entry.frozen === null) return { problem: 'no-set-named' };
  if (!given(frozen)) return { problem: 'no-frozen-set' };
  const { doc, problem } = read(frozen, 'frozen', F.frozenProblem);
  if (problem) return { problem: 'frozen-set-malformed' };
  if (doc.set.garden !== garden || F.frozenHash(doc) !== entry.frozen) return { problem: 'frozen-set-not-named' };
  if (!setSigned(doc, keys)) return { problem: 'frozen-set-unsigned' };
  if (!doc.set.signers.includes(entry.fp)) return { problem: 'signer-not-covered' };
  if (!given(proof)) return { problem: 'no-proof' };
  if (proof instanceof Uint8Array) proof = F.readDocument(proof); // a file is read strictly (R32, R37)
  if (F.proofProblem(proof)) return { problem: 'proof-malformed' };
  if (F.canonical(proof.leaf) !== F.canonical(leafWith(proof.leaf.window))) return { problem: 'proof-other-leaf' };
  if (proof.size !== doc.set.size) return { problem: 'proof-size' };
  return F.proofHolds(proof, doc.set.root, doc.set.size) ? { leaf: proof.leaf } : { problem: 'proof-root' };
}

/**
 * May this key confirm or certify a statement of `format` over `body`? In office, or ended with the statement proved in its set and
 * not marked by the sweep. A key of epoch 1 never may, with or without a proof: whoever held the leaked master could have signed.
 */
function stands(entry, pair, format, body, { frozen, proof }) {
  if (entry.epoch === 1) return false;
  if (entry.bond === true) return false; // R4: a bond is not read yet, so such a key confirms nothing, active or ended
  if (entry.status === 'active') return true;
  const { leaf } = provedInSet(entry, pair, frozen, proof, (w) =>
    F.statementLeafOf(F.signedBytes(format, body), entry.fp, w),
  );
  return leaf?.window === false;
}

/** *The owner's re-attestation*: does it count for this very leaf of this entry's holder? */
function reattested({ attestation, frozen = null, proof = null }, entry, leaf, pair) {
  const { garden, keys } = pair;
  const { doc } = read(attestation, 'attest.attestation', F.reattestationProblem);
  if (!doc) return false;
  const { attestation: said, signature } = doc;
  if (said.garden !== garden || said.holder !== entry.holder) return false;
  if (!said.leaves.includes(F.leafHash(leaf).toString('hex'))) return false;
  const by = keys.get(signature.fp);
  if (!by || by.holder !== entry.holder || !F.SEALING_ROLES.includes(by.role)) return false;
  if (!heldBy(by, F.REATTESTATION_FORMAT, said, signature.sig)) return false;
  return stands(by, pair, F.REATTESTATION_FORMAT, said, { frozen, proof });
}

// ── 4 and 5. a seal or a statement ────────────────────────────────────────────────────────────────────────────────────

/** What the key's entry makes of something it truly signed. */
function underEntry(entry, q, pair, leafWith) {
  const { pin } = pair;
  if (entry.status === 'active') {
    if (entry.bond === true) throw new BondNotBuilt(entry.fp);
    return say('ok', { pin });
  }
  const { until, since, successor } = entry;
  const { leaf, problem } = provedInSet(entry, pair, q.frozen, q.proof, leafWith);

  if (entry.status === 'retired') {
    if (leaf) return say('retired', { until, successor, window: leaf.window, pin });
    const notToHand = problem === 'no-frozen-set' || problem === 'no-proof';
    return say(notToHand ? 'proof-unavailable' : 'retired-unproven', { until, successor, reason: problem, pin });
  }
  // revoked: a missing or failed proof never hides it
  if (!leaf) return say('revoked', { until, since, successor, reason: problem, pin });
  const stood = say('retired', { until, 'revoked-since': since, successor, window: leaf.window, pin });
  if (!leaf.window) return stood;
  if (given(q.attest) && reattested(q.attest, entry, leaf, pair)) return stood;
  const reason = given(q.attest) ? 're-attestation-refused' : 'needs-re-attestation';
  return say('revoked', { until, since, successor, window: true, reason, pin });
}

function judgeSeal(q, pair) {
  const { pin, keys } = pair;
  const { seal } = q;
  const rejected = (reason) => say('rejected', { reason, pin });
  if (typeof q.fileHash !== 'string' || seal['file-hash'] !== q.fileHash) return rejected('file-hash');
  const entry = keys.get(seal.fingerprint);
  if (!entry) return say('unknown-signer', { pin });
  let payload;
  try {
    payload = F.sealPayload(seal);
  } catch {
    return rejected('bad-signature'); // no canonical form, so no bytes a signature could cover
  }
  if (!F.holds(entry.pk, payload, seal.signature)) return rejected('bad-signature');
  if (!F.SEALING_ROLES.includes(entry.role)) return rejected('role');
  if (seal.signer !== entry.holder) return rejected('holder');
  return underEntry(entry, q, pair, (w) => F.leafOf(seal, w));
}

function judgeStatement(q, pair) {
  const { pin, keys } = pair;
  const bytes = Buffer.from(bytesOf(q.statement, 'statement'));
  const rejected = (reason) => say('rejected', { reason, pin });
  if (F.statementFormat(bytes) === null) return rejected('format-line');
  const entry = keys.get(q.signature.fp);
  if (!entry) return say('unknown-signer', { pin });
  if (!F.holds(entry.pk, bytes, q.signature.sig)) return rejected('bad-signature');
  if (!F.SEALING_ROLES.includes(entry.role)) return rejected('role');
  return underEntry(entry, q, pair, (w) => F.statementLeafOf(bytes, entry.fp, w));
}

// ── the site's answers ────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The bytes the site signs (R19): the canonical JSON of the answer without `response_sig`, inner objects sorted too. The live client
 * (published-keys.mjs `canonicalAnswer`) sorts the outer keys alone until the site has changed. The two agree on a flat answer, so
 * no live answer with an object inside is judged here before that.
 */
export function answerBytes(answer) {
  const { response_sig: _left, ...signed } = answer;
  return Buffer.from(F.canonical(signed), 'utf8');
}

/** The same, or null for an answer that has no canonical form: nobody can have signed it. */
function answerBytesOrNull(answer) {
  try {
    return answerBytes(answer);
  } catch (e) {
    if (e instanceof F.CanonicalError) return null;
    throw e;
  }
}

/**
 * R26 and R27: the answer in these bytes, or in a text, or null when it can be read in two ways: bytes that are not UTF-8, a byte order mark
 * (it stays in the text, and no JSON begins with one), a number that is not written as a plain whole number, or a key twice
 * in one object. JSON.parse says neither. Spaces and the order of keys are free. The rest of the ruling needs no text: -0, a number of
 * 2^53 or more and a lone surrogate have no canonical form, so `answerBytesOrNull` refuses them.
 */
function readAnswer(came) {
  try {
    const text = typeof came === 'string' ? came : new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(came);
    const answer = JSON.parse(text);
    return isRecord(answer) && readOneWay(text) ? answer : null;
  } catch {
    return null; // a text too long for the tokens below ends here too: R36 asks for a verdict on every answer
  }
}

/** Is every number in this JSON a plain whole one, and every key once in its object? A colon stands only after a key. */
function readOneWay(text) {
  const open = [];
  let last = null;
  for (const [token] of text.matchAll(/"(?:[^"\\]|\\.)*"|[{}[\]:]|-?\d[\d.eE+-]*/g)) {
    if (token === '{' || token === '[') open.push(new Set());
    else if (token === '}' || token === ']') open.pop();
    else if (token === ':') {
      const name = JSON.parse(last);
      if (open.at(-1).has(name)) return false;
      open.at(-1).add(name);
    } else if (token[0] !== '"' && !/^-?\d+$/.test(token)) return false;
    last = token;
  }
  return true;
}

/** *The site's answers*: the public keys whose answers, or whose receipts, are believed. */
function answerKeys(pair, builtIn, use) {
  const listed = pair.pin === 'release' ? pair.certificate.keys.filter((e) => e.role === 'verifier') : [];
  if (!listed.length) return builtIn;
  const good = use === 'receipt' ? ['active', 'retired'] : ['active'];
  return listed.filter((e) => good.includes(e.status)).map((e) => e.pk);
}

function judgeAnswer(q, pair) {
  const pin = pair.pin ?? null;
  const answer = typeof q.answer === 'string' || q.answer instanceof Uint8Array ? readAnswer(q.answer) : q.answer;
  const signed = answer && answerBytesOrNull(answer);
  const keys = signed ? answerKeys(pair, q.pins.verifiers ?? [], q.use) : [];
  const believed = keys.some((pk) => F.holds(pk, signed, answer.response_sig));
  return believed ? say('answer-believed', { pin }) : say('answer-refused', { reason: 'verifier-key', pin });
}

// ── the counter-sign ──────────────────────────────────────────────────────────────────────────────────────────────────

/** Is `named` the ledger in force, or one shipped with the release that was good when the statement was issued and is no newer? */
function ledgerCounts(named, issued, q, pair) {
  if (named === pair.ledgerHash) return true;
  if (!given(q.shipped?.certificate) || !given(q.shipped?.ledger)) return false;
  const { certificate, ledger } = q.shipped;
  const then = openPair({ certificate, ledger, pins: q.pins, at: issued, now: q.at });
  return then.garden === pair.garden && then.ledgerHash === named && then.ledger.seq <= pair.ledger.seq; // one that was refused has no hash
}

function judgeCountersign(q, pair) {
  const { pin, certificate } = pair;
  const missing = (reason) => say('countersign-missing', { reason, pin });
  if (!given(q.countersign)) return missing('no-signature');
  const raw = F.readDocument(bytesOf(q.countersign, 'countersign'));
  if (isRecord(raw) && (raw.signature ?? null) === null) return missing('no-signature'); // before its form: the format's order of reasons
  const { doc } = read(q.countersign, 'countersign', F.countersignProblem);
  if (!doc) return missing('malformed');
  const { statement, signature } = doc;
  if (statement.garden !== pair.garden) return missing('other-ledger');
  if (!ledgerCounts(statement.ledger, statement.issued, q, pair)) return missing('other-ledger');
  const person = inOffice(certificate, 'person');
  if (signature.fp !== person.fp) return missing('not-the-person-key');
  if (!heldBy(person, F.COUNTERSIGN_FORMAT, statement, signature.sig)) return missing('bad-signature');
  const listed = statement.artifacts.some((a) => a.name === q.artifact.name && a.sha256 === q.artifact.sha256);
  return say(listed ? 'countersigned' : 'not-in-release', { pin });
}

// ── the succession statement ──────────────────────────────────────────────────────────────────────────────────────────

/** What the ledger must say of the key that ended, for each form. */
const endedAs = {
  planned: (entry, issued) => entry.status === 'retired' || (entry.status === 'revoked' && entry.since > issued),
  'after-revoke': (entry) => entry.status === 'revoked',
};

function judgeSuccession(q, pair) {
  const { pin, keys, garden } = pair;
  const no = (reason) => say('succession-refused', { reason, pin });
  const { doc } = read(q.succession, 'succession', F.successionProblem);
  if (!doc) return no('malformed');
  const s = doc.succession;
  if (s.garden !== garden) return no('other-garden');
  const from = keys.get(s.from);
  if (!from) return no('not-listed');
  if (from.holder !== s.holder || from.role !== s.role || from.successor !== s.to || !endedAs[s.form](from, s.issued))
    return no('ledger-disagrees');

  if (s.form === 'planned') {
    const old = signatureOf(doc, 'old');
    if (old?.fp !== from.fp) return no('old-key-signature');
    if (!heldBy(from, F.SUCCESSION_FORMAT, s, old.sig)) return no('bad-signature');
  }
  const signed = signatureOf(doc, 'certifier');
  const certifier = signed && keys.get(signed.fp);
  if (!certifier || certifier.role !== F.CERTIFIER_OF[s.role]) return no('certifier-signature');
  if (!heldBy(certifier, F.SUCCESSION_FORMAT, s, signed.sig)) return no('bad-signature');
  if (!stands(certifier, pair, F.SUCCESSION_FORMAT, s, q)) return no('certifier-standing');
  return say('succession-confirmed', { successor: s.to, pin });
}

// ── the anchor record ─────────────────────────────────────────────────────────────────────────────────────────────────

/** Does the record belong to this set? It says nothing of WHEN: no token is read here (*The anchor record*). */
function judgeAnchor(q) {
  const no = (reason) => say('anchor-refused', { reason });
  const { doc } = read(q.anchor, 'anchor', F.anchorProblem);
  if (!doc) return no('malformed');
  const set = given(q.frozen) ? read(q.frozen, 'frozen', F.frozenProblem).doc : null;
  if (!set || doc.set !== F.frozenHash(set)) return no('other-set');
  if (F.otsDigest(Buffer.from(doc.opentimestamps, 'base64')) !== doc.set) return no('other-digest');
  return say('anchor-names-set');
}

// ── the one function ──────────────────────────────────────────────────────────────────────────────────────────────────

/** What each question asks of the pair: `ledger`, that there be one, else this module has nothing to say. */
const JUDGES = {
  seal: { judge: judgeSeal, ledger: true },
  statement: { judge: judgeStatement, ledger: true },
  succession: { judge: judgeSuccession, ledger: true },
  countersign: { judge: judgeCountersign, ledger: true },
  answer: { judge: judgeAnswer },
  certificate: { judge: (_q, pair) => say('certificate-accepted', { pin: pair.pin }) },
  ledger: { judge: (_q, pair) => say('ledger-accepted', { pin: pair.pin }), ledger: true },
};

/**
 * The documents the question is judged by. A11 and R16: with none handed over, the ones this verifier holds, for every kind of
 * question, or leaving them out would be a way round them. An answer needs the certificate alone, and so does a question about a
 * certificate. For an answer a ledger is not looked at, handed over or held (R18): one that has run out or is broken blocks no
 * answer. What was handed over is judged first: a certificate that is refused stays refused, whatever is held. R20: a good
 * certificate handed over alone is used, with the ledger held. It may be there because the person key was stolen, so going back to
 * the pair held would be to go on believing the thief's ledger against the root's word.
 */
function pairFor(asked) {
  const q = asked.kind === 'answer' ? { ...asked, ledger: null } : asked;
  const pair = openPair(q);
  if (pair.verdict || !given(q.seen)) return pair;
  if (q.kind === 'answer' || q.kind === 'certificate')
    return pair.none ? openPair({ ...q, certificate: q.seen.certificate }) : pair;
  if (pair.none) return openPair({ ...q, ...q.seen });
  return pair.ledger || !given(q.seen.ledger) ? pair : openPair({ ...q, ledger: q.seen.ledger });
}

/** R17 and R22: a good certificate and no ledger, handed over or held. Nothing that asks a ledger can be judged by that, and a
 * counter-sign least of all: `not-required` is a word that lets a release out, so it is only for one that has neither document. */
export class LedgerMissing extends Error {
  code = 'LEDGER_MISSING';
}

/** The verdict for one question (see the header), or null when there is neither document to say anything by. */
export function ledgerVerdict(q) {
  if (q.kind !== 'anchor' && !Object.hasOwn(JUDGES, q.kind)) throw new TypeError(`no such question: ${q.kind}`);
  if (!F.isTime(q.at)) throw new TypeError('at: the time is given as YYYY-MM-DDTHH:MM:SSZ');
  if (q.mode !== 'test' && namesFixture(q)) return say('fixture-refused');
  if (q.kind === 'anchor') return judgeAnchor(q);

  const { judge, ledger: needsLedger } = JUDGES[q.kind];
  const asked = { ...q, pins: q.pins ?? {} };
  const pair = pairFor(asked);
  if (pair.verdict) return pair.verdict;
  if (needsLedger && !pair.ledger) {
    if (pair.none) return q.kind === 'countersign' ? say('not-required') : null;
    throw new LedgerMissing(`a certificate and no ledger: a ${q.kind} is not judged by that`);
  }
  if (q.kind === 'certificate' && pair.none) throw new TypeError('certificate: none was given');
  return judge(asked, pair);
}

// ── whose garden ──────────────────────────────────────────────────────────────────────────────────────────────────────

const ULID = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/;

/**
 * W7: a ledger speaks only for its own garden. Is this pair to be asked about a seal by the key `fp`, found in a pot or a bundle that
 * says it is of the garden `named` (a garden's id, or its root's fingerprint for a vouch)? No only when that is clearly another
 * garden and no document lists the key: a name is a claim, and one of our ended keys gets past our ledger under no name. It is
 * read before any signature is checked, which is safe because a listing only makes the check stricter. What cannot be read is
 * asked, and so refused.
 */
export function speaksFor({ certificate, ledger, seen }, named, fp) {
  // the newest whole pair alone says it; what is kept counts only beside half a pair, or none (ruling W34)
  const beside = given(certificate) && given(ledger) ? null : seen;
  const certificates = [certificate, beside?.certificate].filter(given).map((b) => read(b, 'certificate', certificateProblem).doc);
  const ledgers = [ledger, beside?.ledger].filter(given).map((b) => read(b, 'ledger', ledgerProblem).doc);
  if (![...certificates, ...ledgers].every(Boolean)) return true;
  const bodies = [...certificates.map((d) => d.certificate), ...ledgers.map((d) => d.ledger)];
  const lists = (k) => bodies.some((b) => b.keys.some((e) => e.fp === k));
  if (!bodies.length || lists(fp)) return true;
  if (typeof named === 'string' && ULID.test(named)) return bodies.some((b) => b.garden === named);
  if (F.isFp(named) && certificates.length > 0) return lists(named);
  return true;
}

// ── the words shown ───────────────────────────────────────────────────────────────────────────────────────────────────

const REFUSED_REVOKED = (v) => `refused: the key was revoked (since ${v.since})`;
const CARE = 'this comes from a period the gardener has marked to read with care';
const MARKED = 'The gardener has marked the period it comes from as one to read with care.';
const LOST_RECORD = ['frozen-set-malformed', 'frozen-set-not-named'];

/** *The words shown*: the trust-keeper's sentence for a verdict, or null where the document gives none. */
export function ledgerWords(v) {
  switch (v.verdict) {
    case 'retired': {
      const later = v['revoked-since'];
      if (later && v.window)
        return `retired; the key was revoked later (since ${later}). This comes from a period the gardener has marked to read with care, and its owner has since confirmed it.`;
      if (later)
        return `retired; the key was revoked later (since ${later}); this seal predates that, by the gardener's review.`;
      const said = `retired: this existed then, under a key that ended on ${v.until}.`;
      return v.window ? `${said} ${MARKED}` : said;
    }
    case 'retired-unproven':
      if (LOST_RECORD.includes(v.reason))
        return 'Nothing could be confirmed: the record given from the change cannot be relied on.';
      if (v.reason === 'frozen-set-unsigned')
        return 'Nothing could be confirmed: the record made at the change does not carry the signatures it needs.';
      return 'refused: made with a retired key, and not in the record kept at the change.';
    case 'proof-unavailable':
      return 'not confirmed: the proof that this was recorded at the change is not to hand; fetch it and check again.';
    case 'revoked':
      if (v.reason === 'needs-re-attestation')
        return `${REFUSED_REVOKED(v)}; ${CARE}, and its owner has not confirmed it.`;
      if (v.reason === 're-attestation-refused')
        return `${REFUSED_REVOKED(v)}; ${CARE}, and the confirmation given for it does not count.`;
      if (v.reason === 'no-proof' || v.reason === 'no-frozen-set')
        return `${REFUSED_REVOKED(v)}, and the record or the proof from the change is not to hand, so this could not be checked against it.`;
      if (LOST_RECORD.includes(v.reason))
        return `${REFUSED_REVOKED(v)}, and the record given from the change cannot be relied on.`;
      if (v.reason === 'frozen-set-unsigned')
        return `${REFUSED_REVOKED(v)}, and the record made at the change does not carry the signatures it needs.`;
      return `${REFUSED_REVOKED(v)}, and this is not in the record kept at the change.`;
    case 'lapsed':
      return 'Nothing was confirmed either way: the list of keys is out of date, so fetch a newer one and check again.';
    case 'ledger-refused':
      return v.reason === 'not-yet-valid'
        ? "Nothing was checked: the list of keys is dated later than this device's clock; check that the clock is right, and try again."
        : 'Nothing was checked: the list of keys this check depends on cannot be believed.';
    case 'succession-confirmed':
      return 'the key has changed, and the garden confirms that the name goes on under the new one.';
    case 'succession-refused':
      return 'Not confirmed: this statement does not show that the name goes on under the new key.';
    case 'anchor-refused':
      return 'Nothing was confirmed: this timestamp record does not fit the record kept at the change.';
    default:
      return null;
  }
}
