// ---
// id: 01MAP8XV3E7D2J8BC3R8ZBPYG2
// title: test-key-v2-vectors — the shared vectors are what the generator makes, every signature in them holds where it should, and the trees walk
// type: script
// tended-by: baisai
// created: 2026-12-25
// updated: 2026-12-28
// ---
//
// test-key-v2-vectors.mjs — fixtures/key-v2-vectors.json held to itself and to the spec, by checks that do not reuse the
// code under test where it matters: the Merkle tree is recomputed here by an independent RFC 6962 walk, the canonical form
// of RFC 8785's own sorting example is written out here by hand, and every signature is checked against the public key the
// fixture list gives for its fingerprint.
//
//   node skills/bonsai-garden-keys/test-key-v2-vectors.mjs
//   KEY_V2_ONLY=rulings node …   runs only the mutants that carry a ruling, for a busy machine; it is no full run, says so, and ends with exit code 3
//
// V1 drift: the committed file is byte for byte what key-v2-vectors.mjs makes
// V2 canonical: J1 is RFC 8785 §3.2.3's sorted output, written out here; J2 reads back; J3-J7 are refused
// V3 documents: every signature holds, except on the tampered ones; each document names the others by their true hashes
// V4 seals and statements: every signature holds over its bytes, except the two planted bad; every file-hash is a file's
// V5 frozen sets: F1's root recomputed independently; the proofs that should walk do, the ones that should not do not
// V6 counter-signs, pins and answers: each holds under its own key
// V7 cases: ids unique, every reference resolves, every want is the whole verdict object, words from the closed lists
// V8 every fingerprint in the file belongs to a fixture key; the reserved garden id is on every signed document but the planted ones
// V11 part B's statements: each signature holds but the planted ones; the Bitcoin proof's header is written out here
// V9 the rules of references/key-ledger-format.md, written out below as judge(), give every case's `want` exactly
// V10 the weak public keys in the documents are what they are said to be, and no fixture key is one
// M  every guard, in the library and in judge(), broken in a copy and watched to turn its own case red

import { execFile, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// This script reads no argument, only the two variables above. A mistyped one would start the whole run: refused, before any work.
if (process.argv.length > 2) {
  console.error(`unknown argument: ${process.argv[2]}; this script takes none`);
  process.exit(2);
}

const HERE = path.dirname(fileURLToPath(import.meta.url));
const L = await import(pathToFileURL(path.join(HERE, 'lib', 'key-ledger.mjs')).href);
const { FIXTURE_GARDEN_ID } = await import(pathToFileURL(path.join(HERE, 'lib', 'fixture-keys.mjs')).href);
const FILE = path.join(HERE, 'fixtures', 'key-v2-vectors.json');

let failed = 0;
let skipped = 0;
const row = (id, ok, text) => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id} ${text}`);
};

// V1
// (a mutant's own run skips it: no mutant is held by V1, and it would start the generator once more for each)
const gen = process.env.KEY_V2_MUTANT ? null : spawnSync(process.execPath, [path.join(HERE, 'key-v2-vectors.mjs'), '--check'], { encoding: 'utf8' });
if (gen) row('V1', gen.status === 0, `the committed vectors are what the generator makes (${gen.stdout.trim()})`);

const V = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const PK = Object.fromEntries(Object.values(V.fixture.labels).map((l) => [l.fp, l.pk]));

// V2
const J1 =
  '{"\\r":"Carriage Return","1":"One","\u0080":"Control","\u00f6":"Latin Small Letter O With Diaeresis","\u20ac":"Euro Sign",' +
  '"\ud83d\ude00":"Emoji: Grinning Face","\ufb33":"Hebrew Letter Dalet With Dagesh"}';
const j1 = V.canonical.find((c) => c.id === 'J1');
const readAnyway = V.canonicalRefused.filter((c) => {
  try {
    L.canonical(JSON.parse(c.json));
    return true;
  } catch (e) {
    return !(e instanceof L.CanonicalError);
  }
});
row(
  'V2',
  j1.canonical === J1 && L.canonical(j1.input) === J1 && V.canonical.every((c) => L.canonical(JSON.parse(c.canonical)) === c.canonical) && !readAnyway.length,
  `canonical: RFC 8785's sorting example as written out by hand; the others read back; floats, big integers and lone surrogates refused${readAnyway.length ? `; not ${readAnyway.map((c) => `${c.id} (read)`).join(', ')}` : ''}`,
);

// V3
const allHold = (doc, body, format) => doc.signatures.every((s) => L.holds(PK[s.fp], L.signedBytes(format, body), s.sig));
const hashOf = (format, body) => L.sha256(L.signedBytes(format, body));
const [C, G, F] = [V.certificates, V.ledgers, V.frozen];
const entryIn = (ledger, label) => G[ledger].ledger.keys.find((e) => e.fp === V.fixture.labels[label].fp);
row(
  'V3',
  Object.entries(C).every(([k, d]) => allHold(d, d.certificate, L.CERTIFICATE_FORMAT) === (k !== 'C1_tampered') && (L.certificateProblem(d) === null) === (k !== 'C1_elsewhereNumberless')) &&
    Object.entries(G).every(([k, d]) => allHold(d, d.ledger, L.LEDGER_FORMAT) === !['L1_tampered', 'L1_badRootNoPerson', 'L1_noRootBadPerson'].includes(k) && L.ledgerProblem(d) === null) &&
    Object.entries(F).every(([k, d]) => (allHold(d, d.set, L.FROZEN_FORMAT) && L.frozenProblem(d) === null) === !['F1_loose', 'F1_windowBack', 'F1_noSigners'].includes(k)) &&
    G.L2.ledger.previous === hashOf(L.LEDGER_FORMAT, G.L1.ledger) &&
    G.L1.ledger.certificate === hashOf(L.CERTIFICATE_FORMAT, C.C1.certificate) &&
    G.L4.ledger.certificate === hashOf(L.CERTIFICATE_FORMAT, C.C2.certificate) &&
    C.C2.certificate.previous === hashOf(L.CERTIFICATE_FORMAT, C.C1.certificate) &&
    entryIn('L1', 'alpha1').frozen === hashOf(L.FROZEN_FORMAT, F.F1.set) &&
    entryIn('L2', 'beta2').frozen === null &&
    entryIn('L3', 'beta2').frozen === hashOf(L.FROZEN_FORMAT, F.F2.set),
  'certificates, ledgers and sets: signatures hold except on the tampered ones; previous, certificate and frozen are the true hashes',
);

// V4
const files = Object.fromEntries(Object.entries(V.files).map(([k, t]) => [k, L.fileHash(Buffer.from(t, 'utf8'))]));
row(
  'V4',
  Object.entries(V.seals).every(([k, s]) => L.holds(PK[s.fingerprint], L.sealPayload(s), s.signature) === (k !== 'aBadSig') && Object.values(files).includes(s['file-hash'])) &&
    Object.entries(V.statements).every(([k, st]) => st.signatures.every((s) => L.holds(PK[s.fp], Buffer.from(st.bytes, 'utf8'), s.sig) === (k !== 'badSig'))),
  "seals and statements: every signature holds but the two planted ones; every file-hash is a file's",
);

// V5, an independent RFC 6962 tree (not lib/key-ledger.mjs's)
const sha = (...b) => crypto.createHash('sha256').update(Buffer.concat(b)).digest();
const q = JSON.stringify;
const jcsLeaf = (l) =>
  l.kind === 'seal'
    ? `{"file":${q(l.file)},"kind":"seal","seal":${q(l.seal)},"signer":${q(l.signer)},"window":${l.window}}`
    : `{"format":${q(l.format)},"kind":"statement","signer":${q(l.signer)},"statement":${q(l.statement)},"window":${l.window}}`;
const order = (l) => (l.kind === 'seal' ? ['seal', l.file, l.signer, l.seal] : ['statement', l.format, l.signer, l.statement]).join('\0');
const mth = (h) => {
  if (h.length === 1) return h[0];
  let k = 1;
  while (k * 2 < h.length) k *= 2;
  return sha(Buffer.from([1]), mth(h.slice(0, k)), mth(h.slice(k)));
};
const IN_SET = ['a', 'd', 'e', 'h', 'consent', 'exitKin', 'exitGardener'];
const leaves = IN_SET.map((k) => V.proofs[k].leaf).sort((x, y) => (order(x) < order(y) ? -1 : 1));
const F1 = F.F1.set;
const walks = (k) => L.proofHolds(V.proofs[k], F1.root, F1.size);
row(
  'V5',
  mth(leaves.map((l) => sha(Buffer.from([l.kind === 'seal' ? 0 : 2]), Buffer.from(jcsLeaf(l), 'utf8')))).toString('hex') === F1.root &&
    F1.size === IN_SET.length &&
    IN_SET.every(walks) &&
    L.proofHolds(V.proofs.lost, F.F2.set.root, F.F2.set.size) &&
    ['forged', 'oversized', 'eUnmarked', 'pathUpper', 'pathTail', 'sizeTooBig'].every((k) => !walks(k)) &&
    L.proofProblem({ ...V.proofs.consent, leaf: { ...V.proofs.consent.leaf, format: L.SEAL_DOMAIN } }) === 'leaf' &&
    ['a', 'd', 'e', 'h'].every((k) => V.proofs[k].leaf.seal === L.sealHash(V.seals[k])),
  `frozen set: the root recomputed by an independent tree; its ${IN_SET.length} proofs walk to it; the forged, oversized, unmarked and loosely written ones do not`,
);

// V6
row(
  'V6',
  Object.entries(V.countersigns).every(([k, c]) =>
    (L.countersignProblem(c) === null) === !['sortedByPoints', 'noArtifact', 'emptyName'].includes(k) && (c.signature === null ? k === 'none' : L.holds(PK[c.signature.fp], L.signedBytes(L.COUNTERSIGN_FORMAT, c.statement), c.signature.sig) === (k !== 'badSig'))) &&
    Object.entries(V.pins).every(([k, p]) => !p.site || ((L.rootPinProblem(p.site) === null) === !['siteTooLong', 'siteEndsFirst'].includes(k) && L.holds(PK[p.site.signature.fp], L.signedBytes(L.ROOT_PIN_FORMAT, p.site.pin), p.site.signature.sig) === (k !== 'siteForged'))) &&
    Object.entries(V.answers).every(([k, { response_sig, ...a }]) => L.holds(V.fixture.labels[k === 'nested' ? 'verifier1' : k].pk, Buffer.from(L.canonical(a), 'utf8'), response_sig)) &&
    // those given as text or bytes: signed by a good key over what a loose reader makes of them, and one over its text as it stands
    [...Object.entries(V.answersAsText), ...Object.entries(V.answersAsBytes).map(([k, h]) => [k, Buffer.from(h, 'hex').toString('utf8').replace(/^\ufeff/, '').replace(/[\uff10-\uff19]/g, (d) => d.normalize('NFKC'))])].every(([k, t]) => {
      const { response_sig, ...a } = JSON.parse(t);
      const read = k === 'bigExact' ? t.replace(`,"response_sig":"${response_sig}"`, '') : JSON.stringify(a);
      return L.holds(V.fixture.labels.verifier1.pk, Buffer.from(read, 'utf8'), response_sig);
    }),
  'counter-signs, site pins and answers: each holds under its own key; the planted ones do not; none has none',
);

// V11
const heldBy = (format, body, s) => L.holds(PK[s.fp], L.signedBytes(format, body), s.sig);
const ots = Buffer.from(V.anchors.F1.opentimestamps, 'base64').toString('hex');
row(
  'V11',
  Object.entries(V.successions).every(([k, d]) => d.signatures.every((s) => heldBy(L.SUCCESSION_FORMAT, d.succession, s) === (k !== `bad${s.role === 'old' ? 'Old' : 'Certifier'}Sig`))) &&
    Object.entries(V.attestations).every(([k, d]) => heldBy(L.REATTESTATION_FORMAT, d.attestation, d.signature) === (k !== 'badSig')) &&
    // "\0OpenTimestamps\0\0Proof\0", eight bytes, version 1, 0x08 for sha256, the digest
    ots.startsWith(`004f70656e54696d657374616d7073000050726f6f6600bf89e2e884e892940108${hashOf(L.FROZEN_FORMAT, F.F1.set)}`),
  'part B: successions and re-attestations hold under their own keys but the planted ones; the anchor stamps the set’s own hash',
);

// ── judge(): the format document's order of checks, one line a rule ─────────────────────────────────────────────────
/** A paper from its table, or from its file's bytes (`papersAsBytes`), read strictly. A file that is there is there: when it cannot be read,
 * or holds only `null`, it is this text, which has no paper's form (R37). */
const UNREAD = 'a file that is no paper';
const paper = (table, name) => {
  const file = V.papersAsBytes[table][name ?? ''];
  if (file === undefined) return V[table][name] ?? null;
  return L.readDocument(Buffer.from(file, 'base64')) ?? UNREAD;
};
const NULLS = { until: null, since: null, 'revoked-since': null, successor: null, window: null, reason: null, note: null, pin: null };
const say = (verdict, over = {}) => ({ verdict, ...NULLS, ...over });
const refuse = (reason) => say('ledger-refused', { reason });
const inOffice = (certificate, role) => certificate.keys.find((e) => e.role === role && e.status === 'active');
const signature = (doc, role) => doc.signatures.find((s) => s.role === role) ?? null;

/** Does this verifier hold a good root pin from the site? Anything less is no pin. */
function sitePin(site, verifiers, garden, at) {
  if (!site || L.rootPinProblem(site) || site.pin.garden !== garden) return null;
  const pk = verifiers.find((v) => L.fpOf(v) === site.signature.fp);
  if (!pk) return null;
  if (!L.holds(pk, L.signedBytes(L.ROOT_PIN_FORMAT, site.pin), site.signature.sig)) return null;
  if (L.notYetValid(site.pin.issued, at)) return null;
  if (at >= site.pin.expires) return null;
  return site.pin;
}

/** The pinned root for this garden: {root, pin} or {reason}. `at` is always the verifier's own clock. */
function rootFor(garden, { release, site, verifiers }, at) {
  const own = release && release.garden === garden ? release : null;
  const told = sitePin(site, verifiers, garden, at);
  if (own && told && own.root !== told.root) return { reason: 'root-pin-conflict' };
  if (own) return { root: own.root, pin: 'release' };
  return told ? { root: told.root, pin: 'site' } : { reason: 'no-root-pin' };
}

/** What a later document of one kind may not be, next to the last one accepted. */
function sequence(body, hash, was, wasHash) {
  if (body.seq < was.seq) return refuse('seq-behind');
  if (body.seq === was.seq && hash !== wasHash) return refuse('seq-fork');
  if (body.seq === was.seq + 1 && body.previous !== wasHash) return refuse('chain-broken');
  if (body.seq > was.seq && body.previous === null) return refuse('chain-broken');
  return null;
}

/** Has a release replaced the root that signed the last accepted certificate? Then that certificate is not compared: whoever had
 * the old root's key could have given it any number and any key. The site's word for a new root is not enough. */
const rootReplaced = (certificate, seen, pin) => pin === 'release' && inOffice(certificate, 'garden-root').fp !== inOffice(seen, 'garden-root').fp;

/** The certificate: {pin} when it is accepted, else {stop: the verdict}. It is judged as of `at`; the pins as of `now`, because a
 * pin says which root this verifier trusts today. The two differ only for a certificate shipped with a release. */
function readCertificate(doc, pins, at, seen, now) {
  if (L.certificateProblem(doc)) return { stop: refuse('malformed') };
  const c = doc.certificate;
  const { root, pin, reason } = rootFor(c.garden, pins, now);
  if (reason) return { stop: refuse(reason) };
  const key = inOffice(c, 'garden-root');
  if (key.fp !== root) return { stop: refuse('root-not-pinned') };
  const s = signature(doc, 'garden-root');
  if (!s || s.fp !== root) return { stop: refuse('garden-root-signature') };
  if (!L.holds(key.pk, L.signedBytes(L.CERTIFICATE_FORMAT, c), s.sig)) return { stop: refuse('bad-signature') };
  if (L.notYetValid(c.issued, at)) return { stop: refuse('not-yet-valid') };
  if (at >= c.expires) return { stop: say('lapsed', { reason: 'certificate' }) };
  const stop = seen && !rootReplaced(c, seen.certificate, pin) && sequence(c, L.certificateHash(doc), seen.certificate, L.certificateHash(seen));
  return stop ? { stop } : { pin };
}

/** A ledger under an accepted certificate: null, or the verdict that stops here. `seen` is {certificate, ledger} or null. */
function readLedger(doc, certificate, pin, at, seen) {
  if (L.ledgerProblem(doc)) return refuse('malformed');
  const l = doc.ledger;
  const c = certificate.certificate;
  if (l.garden !== c.garden || l.certificate !== L.certificateHash(certificate)) return refuse('certificate-mismatch');
  if (L.pairProblem(c, l)) return refuse('malformed');
  if (pin === 'site' && l.epoch > L.SITE_PIN_MAX_EPOCH) return refuse('no-root-pin');
  const bytes = L.signedBytes(L.LEDGER_FORMAT, l);
  const [root, person] = ['garden-root', 'person'].map((role) => signature(doc, role));
  // one after the other: the root's completely, if there is one, then the person's, and only then whether the root had to sign
  if (root && root.fp !== inOffice(c, 'garden-root').fp) return refuse('garden-root-signature');
  if (root && !L.holds(inOffice(c, 'garden-root').pk, bytes, root.sig)) return refuse('bad-signature');
  if (!person || person.fp !== inOffice(c, 'person').fp) return refuse('person-signature');
  if (!L.holds(inOffice(c, 'person').pk, bytes, person.sig)) return refuse('bad-signature');
  if (l.previous === null && !root) return refuse('garden-root-signature');
  if (L.notYetValid(l.issued, at)) return refuse('not-yet-valid');
  if (at >= l.expires) return say('lapsed', { reason: 'ledger' });
  if (!seen?.ledger) return null; // only the held ledger's signer shows a repair (ruling R34)
  const was = seen.ledger.ledger;
  // another person key than the one that signed the last accepted ledger: the root has replaced it, in a certificate that
  // passed its own checks, so what the old key had listed is not compared. This may be a later ledger than the repair itself,
  // so the root's signature is asked for only where this verifier can see that it is the first one
  if (person.fp !== signature(seen.ledger, 'person').fp)
    return !root && l.previous === L.ledgerHash(seen.ledger) ? refuse('garden-root-signature') : null;
  const stop = sequence(l, L.ledgerHash(doc), was, L.ledgerHash(seen.ledger));
  if (stop) return stop;
  if (l.epoch < was.epoch) return refuse('epoch-behind');
  if (l.previous === L.ledgerHash(seen.ledger) && !root) {
    // the root signs with the person when an epoch opens or a set is first named; only the ledger right after shows that
    if (l.epoch > was.epoch) return refuse('garden-root-signature');
    const named = new Set(was.keys.filter((e) => e.frozen).map((e) => e.fp));
    if (l.keys.some((e) => e.frozen && !named.has(e.fp))) return refuse('garden-root-signature');
  }
  const offices = rootReplaced(c, seen.certificate.certificate, pin) ? [] : seen.certificate.certificate.keys;
  const changed = L.historyProblem([...offices, ...was.keys], [...c.keys, ...l.keys]);
  return changed ? refuse(changed) : null;
}

/** Is `leaf` (its window aside) proved to be in the set this ended key's entry names? {window}, or {reason}, with `missing`
 * when something was not to hand rather than wrong. */
function inSet(entry, keys, set, proof, leaf, garden) {
  if (entry.frozen === null) return { reason: 'no-set-named' };
  if (!set) return { reason: 'no-frozen-set', missing: true };
  if (L.frozenProblem(set)) return { reason: 'frozen-set-malformed' };
  if (set.set.garden !== garden) return { reason: 'frozen-set-not-named' };
  if (L.frozenHash(set) !== entry.frozen) return { reason: 'frozen-set-not-named' };
  for (const role of ['garden-root', 'person']) {
    const s = signature(set, role);
    // a key in office, or one that ended later; never a key of the derived era
    const key = s && keys.find((e) => e.fp === s.fp && e.role === role && e.epoch !== 1);
    if (!key || !L.holds(key.pk, L.signedBytes(L.FROZEN_FORMAT, set.set), s.sig)) return { reason: 'frozen-set-unsigned' };
  }
  if (!set.set.signers.includes(entry.fp)) return { reason: 'signer-not-covered' };
  if (!proof) return { reason: 'no-proof', missing: true };
  if (L.proofProblem(proof)) return { reason: 'proof-malformed' };
  if (L.leafKey(proof.leaf) !== L.leafKey(leaf)) return { reason: 'proof-other-leaf' };
  if (proof.size !== set.set.size) return { reason: 'proof-size' };
  if (!L.proofHolds(proof, set.set.root, set.set.size)) return { reason: 'proof-root' };
  return { window: proof.leaf.window };
}

/** What a signature by `fp`, already known to hold, is worth under accepted documents. */
function standing(keys, fp, holder, set, proof, leaf, garden) {
  const e = keys.find((k) => k.fp === fp);
  if (!e) return say('unknown-signer');
  if (!L.SEALING_ROLES.includes(e.role)) return say('rejected', { reason: 'role' });
  if (holder !== null && holder !== e.holder) return say('rejected', { reason: 'holder' });
  if (e.status === 'active') return say(e.bond ? 'bond-unproven' : 'ok');
  const { until, since, successor } = e;
  const found = inSet(e, keys, set, proof, leaf, garden);
  if (e.status === 'revoked') {
    if (found.reason) return say('revoked', { until, since, successor, reason: found.reason });
    if (found.window) return say('revoked', { until, since, successor, window: true, reason: 'needs-re-attestation' });
    return say('retired', { until, successor, window: false, 'revoked-since': since });
  }
  if (found.missing) return say('proof-unavailable', { until, successor, reason: found.reason });
  return found.reason ? say('retired-unproven', { until, successor, reason: found.reason }) : say('retired', { until, successor, window: found.window });
}

/** Whose signature on a site's answer is believed. */
function answerKeys(certificate, pin, builtIn, use) {
  const listed = certificate ? certificate.keys.filter((e) => e.role === 'verifier') : [];
  if (pin !== 'release' || !listed.length) return builtIn;
  const good = use === 'receipt' ? ['active', 'retired'] : ['active'];
  return listed.filter((e) => good.includes(e.status)).map((e) => e.pk);
}

/** An answer as it arrives, in bytes. */
const answerBytes = (name) =>
  Object.hasOwn(V.answersAsBytes, name) ? Buffer.from(V.answersAsBytes[name], 'hex') : Buffer.from(V.answersAsText[name] ?? JSON.stringify(V.answers[name]), 'utf8');

/** Its text, or null when the bytes are not valid UTF-8. A byte order mark stays where it is, and JSON has no place for one. */
function answerText(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    return null;
  }
}

/** The object in the text, or null when it is none or can be read in two ways: a number not spelled as its value is, a key twice in one
 * object. What has no canonical form, a lone surrogate or 1.5, is refused where the signed bytes are made. */
function readAnswer(text) {
  let answer;
  try {
    answer = JSON.parse(text);
  } catch {
    return null;
  }
  const open = []; // the keys of every object that is open
  const tokens = text.match(/"(?:[^"\\]|\\.)*"|[{}[\],:]|[^\s{}[\],:"]+/g);
  for (const [i, t] of tokens.entries()) {
    if (t === '{') open.push([]);
    if (t === '}') open.pop();
    if (/^[-\d]/.test(t) && String(Number(t)) !== t) return null;
    if (tokens[i + 1] !== ':') continue;
    const key = JSON.parse(t);
    if (open.at(-1).includes(key)) return null;
    open.at(-1).push(key);
  }
  return tokens[0] === '{' ? answer : null;
}

function judgeAnswer(c, certificate, pin) {
  const believed = answerKeys(certificate, pin, V.pins[c.pins].verifiers, c.use);
  const text = answerText(answerBytes(c.answer));
  const read = text === null ? null : readAnswer(text);
  const { response_sig, ...answer } = read ?? {};
  let bytes = null;
  try {
    bytes = read && Buffer.from(L.canonical(answer), 'utf8');
  } catch (e) {
    if (!(e instanceof L.CanonicalError)) throw e; // no canonical form: there are no bytes a signature could hold over
  }
  const good = bytes !== null && believed.some((pk) => L.holds(pk, bytes, response_sig));
  return good ? say('answer-believed') : say('answer-refused', { reason: 'verifier-key' });
}

function judgeCountersign(c, certificate, ledger, pins) {
  const missing = (reason) => say('countersign-missing', { reason });
  const doc = paper('countersigns', c.countersign);
  const isObject = doc !== UNREAD && doc !== null && typeof doc === 'object' && !Array.isArray(doc);
  if (doc === null || (isObject && (doc.signature ?? null) === null)) return missing('no-signature');
  if (L.countersignProblem(doc)) return missing('malformed');
  const { statement, signature: mark } = doc;
  if (statement.garden !== ledger.ledger.garden) return missing('other-ledger');
  const names = [L.ledgerHash(ledger)];
  if (c.shipped) {
    // the shipped documents are judged as they stood when the statement was made, and never newer than the ones in force
    const [sc, sl] = [C[c.shipped.certificate], G[c.shipped.ledger]];
    const read = readCertificate(sc, pins, statement.issued, null, c.at);
    const good = !read.stop && !readLedger(sl, sc, read.pin, statement.issued, null);
    if (good && sl.ledger.seq <= ledger.ledger.seq) names.push(L.ledgerHash(sl));
  }
  if (!names.includes(statement.ledger)) return missing('other-ledger');
  const key = inOffice(certificate, 'person');
  if (mark.fp !== key.fp) return missing('not-the-person-key');
  if (!L.holds(key.pk, L.signedBytes(L.COUNTERSIGN_FORMAT, statement), mark.sig)) return missing('bad-signature');
  const listed = statement.artifacts.some((a) => a.name === c.artifact.name && a.sha256 === c.artifact.sha256);
  return listed ? say('countersigned') : say('not-in-release');
}

function judgeSigned(c, keys, garden) {
  const set = paper('frozen', c.frozen);
  const proof = paper('proofs', c.proof);
  const pkOf = (fp) => keys.find((e) => e.fp === fp)?.pk;
  if (c.kind === 'statement') {
    const st = V.statements[c.statement];
    const bytes = Buffer.from(st.bytes, 'utf8');
    const { fp, sig } = st.signatures[c.signature];
    if (L.statementFormat(bytes) === null) return say('rejected', { reason: 'format-line' });
    if (pkOf(fp) && !L.holds(pkOf(fp), bytes, sig)) return say('rejected', { reason: 'bad-signature' });
    return standing(keys, fp, null, set, proof, L.statementLeafOf(bytes, fp, false), garden);
  }
  const seal = V.seals[c.seal];
  if (seal['file-hash'] !== files[c.file]) return say('rejected', { reason: 'file-hash' });
  if (pkOf(seal.fingerprint) && !L.holds(pkOf(seal.fingerprint), L.sealPayload(seal), seal.signature)) return say('rejected', { reason: 'bad-signature' });
  return standing(keys, seal.fingerprint, seal.signer, set, proof, L.leafOf(seal, false), garden);
}

/** May this key's word stand behind another's? In office, or ended with a proof in its set that the sweep has not marked. Never
 * a key of the derived era: whoever holds the leaked master could have signed with it before the set was built. */
function vouches(by, worth) {
  if (by.epoch === 1) return false;
  if (worth.window) return false;
  return ['ok', 'retired'].includes(worth.verdict);
}

/** A succession statement, held to the ledger: the ledger names the successor, the statement shows who said so. */
function judgeSuccession(c, keys, garden) {
  const no = (reason) => say('succession-refused', { reason });
  const doc = paper('successions', c.succession);
  if (L.successionProblem(doc)) return no('malformed');
  const s = doc.succession;
  if (s.garden !== garden) return no('other-garden');
  const old = keys.find((e) => e.fp === s.from);
  if (!old) return no('not-listed');
  if (old.successor !== s.to || old.holder !== s.holder || old.role !== s.role) return no('ledger-disagrees');
  // planned: the old key was still good when it signed. After a revoke: the ledger says it was revoked
  if (s.form === 'planned' ? old.since !== null && old.since <= s.issued : old.status !== 'revoked') return no('ledger-disagrees');
  const bytes = L.signedBytes(L.SUCCESSION_FORMAT, s);
  if (s.form === 'planned') {
    const mine = signature(doc, 'old');
    if (!mine || mine.fp !== old.fp) return no('old-key-signature');
    if (!L.holds(old.pk, bytes, mine.sig)) return no('bad-signature');
  }
  const mark = signature(doc, 'certifier');
  const by = mark && keys.find((e) => e.fp === mark.fp);
  if (!by || by.role !== L.CERTIFIER_OF[s.role]) return no('certifier-signature');
  if (!L.holds(by.pk, bytes, mark.sig)) return no('bad-signature');
  const worth = standing(keys, by.fp, null, F[c.frozen], V.proofs[c.proof], L.statementLeafOf(bytes, by.fp, false), garden);
  return vouches(by, worth) ? say('succession-confirmed', { successor: s.to }) : no('certifier-standing');
}

/** Does the owner of a revoked key's marked seal confirm it? `leaf` is the leaf that was proved, its window mark with it. */
function confirmed({ attestation, frozen, proof }, entry, keys, garden, leaf) {
  const doc = paper('attestations', attestation);
  if (L.reattestationProblem(doc)) return false;
  const a = doc.attestation;
  if (a.garden !== garden) return false;
  if (a.holder !== entry.holder) return false;
  if (!a.leaves.includes(L.leafHash(leaf).toString('hex'))) return false;
  const { fp, sig } = doc.signature;
  const by = keys.find((e) => e.fp === fp);
  const bytes = L.signedBytes(L.REATTESTATION_FORMAT, a);
  if (!by || !L.holds(by.pk, bytes, sig)) return false;
  if (by.bond) return false; // until S55 is answered, active or ended
  const worth = standing(keys, fp, entry.holder, F[frozen], V.proofs[proof], L.statementLeafOf(bytes, fp, false), garden);
  return vouches(by, worth);
}

/** A set's anchor record: is it this set's? Whether its proofs hold, and for when, is not asked here. */
function judgeAnchor(c) {
  const no = (reason) => say('anchor-refused', { reason });
  const set = paper('frozen', c.frozen);
  if (set?.set?.garden === FIXTURE_GARDEN_ID && c.mode !== 'test') return say('fixture-refused');
  const doc = paper('anchors', c.anchor);
  if (L.anchorProblem(doc)) return no('malformed');
  if (!set || L.frozenProblem(set)) return no('other-set'); // a set that cannot be read has no hash
  if (doc.set !== L.frozenHash(set)) return no('other-set');
  return L.otsDigest(Buffer.from(doc.opentimestamps, 'base64')) === doc.set ? say('anchor-names-set') : no('other-digest');
}

function judge(c) {
  if (c.kind === 'anchor') return judgeAnchor(c);
  const pins = Object.hasOwn(V.papersAsBytes.pins, c.pins) ? { ...V.pins[c.pins], site: paper('pins', c.pins) } : V.pins[c.pins];
  const seen = c.seen ? { certificate: C[V.seen[c.seen].certificate], ledger: G[V.seen[c.seen].ledger] ?? null } : null; // the ledger may be null: a certificate alone
  let certificate = c.certificate ? C[c.certificate] : null;
  // a site's answer asks the certificate alone, never the ledger, handed over or held
  let ledger = c.ledger && c.kind !== 'answer' ? G[c.ledger] : null;
  // what this verifier holds is used when nothing is handed over
  if (seen && !ledger && c.kind !== 'document') {
    certificate ??= seen.certificate;
    if (c.kind !== 'answer') ledger = seen.ledger;
  }
  if (c.mode !== 'test' && [certificate?.certificate, ledger?.ledger].some((b) => b?.garden === FIXTURE_GARDEN_ID)) return say('fixture-refused');
  // a counter-sign or a succession that is being judged is itself checked, so its garden is asked too
  const judged = c.kind === 'countersign' ? paper('countersigns', c.countersign).statement : c.kind === 'succession' ? paper('successions', c.succession).succession : null;
  if (c.mode !== 'test' && judged?.garden === FIXTURE_GARDEN_ID) return say('fixture-refused');
  let kind = null;
  if (c.kind === 'document') {
    const given = V.documents[c.document];
    const file = Buffer.from(given.bytes, 'base64');
    if (file.toString('utf8') === 'null') return refuse('malformed'); // it is its own canonical form, and the library’s null means that there is none (R37)
    const doc = L.readDocument(file);
    if (!doc) return refuse('not-canonical');
    if (c.mode !== 'test' && (doc.certificate ?? doc.ledger)?.garden === FIXTURE_GARDEN_ID) return say('fixture-refused');
    kind = given.kind;
    if (kind === 'ledger') ledger = doc;
    else certificate = doc;
  }
  if (ledger && !certificate) return refuse('no-certificate');
  let pin = null;
  if (certificate) {
    const read = readCertificate(certificate, pins, c.at, seen?.certificate, c.at);
    if (read.stop) return read.stop;
    pin = read.pin;
  }
  const stop = ledger && readLedger(ledger, certificate, pin, c.at, seen);
  if (stop) return stop;
  if (kind) return say(`${kind}-accepted`, { pin });
  if (c.kind === 'answer') return { ...judgeAnswer(c, certificate?.certificate, pin), pin };
  if (c.kind === 'countersign' && !certificate) return say('not-required'); // neither document, and none held
  if (!ledger) throw new Error('no-ledger: outside this format'); // a named error, and no verdict
  if (c.kind === 'countersign') return { ...judgeCountersign(c, certificate.certificate, ledger, pins), pin };
  const keys = [...certificate.certificate.keys, ...ledger.ledger.keys];
  const garden = ledger.ledger.garden;
  if (c.kind === 'succession') return { ...judgeSuccession(c, keys, garden), pin };
  const said = judgeSigned(c, keys, garden);
  if (said.reason !== 'needs-re-attestation' || !c.attest) return { ...said, pin };
  const { leaf } = V.proofs[c.proof]; // it was proved, or the verdict would be another
  const entry = keys.find((e) => e.fp === leaf.signer);
  const { until, since, successor } = said;
  return confirmed(c.attest, entry, keys, garden, leaf)
    ? say('retired', { until, successor, window: true, 'revoked-since': since, pin })
    : { ...said, reason: 're-attestation-refused', pin };
}

// V7
const VERDICTS = ['ok', 'unknown-signer', 'rejected', 'retired', 'retired-unproven', 'proof-unavailable', 'revoked', 'bond-unproven', 'certificate-accepted', 'ledger-accepted', 'ledger-refused', 'lapsed', 'fixture-refused', 'answer-believed', 'answer-refused', 'countersigned', 'countersign-missing', 'not-in-release', 'not-required', 'succession-confirmed', 'succession-refused', 'anchor-names-set', 'anchor-refused'];
const UNPROVEN = ['no-set-named', 'frozen-set-malformed', 'frozen-set-not-named', 'frozen-set-unsigned', 'signer-not-covered', 'proof-malformed', 'proof-other-leaf', 'proof-size', 'proof-root'];
const REASONS = {
  rejected: ['bad-signature', 'file-hash', 'format-line', 'holder', 'role'],
  'ledger-refused': [
    ...['not-canonical', 'malformed', 'no-certificate', 'certificate-mismatch', 'root-pin-conflict', 'no-root-pin', 'root-not-pinned', 'garden-root-signature', 'person-signature', 'bad-signature'],
    ...['seq-behind', 'seq-fork', 'chain-broken', 'epoch-behind', 'key-dropped', 'key-returned', 'frozen-changed', 'key-changed', 'not-yet-valid'],
  ],
  lapsed: ['certificate', 'ledger'],
  'retired-unproven': UNPROVEN,
  revoked: [...UNPROVEN, 'no-frozen-set', 'no-proof', 'needs-re-attestation', 're-attestation-refused'],
  'proof-unavailable': ['no-frozen-set', 'no-proof'],
  'answer-refused': ['verifier-key'],
  'succession-refused': ['malformed', 'other-garden', 'not-listed', 'ledger-disagrees', 'old-key-signature', 'certifier-signature', 'certifier-standing', 'bad-signature'],
  'anchor-refused': ['malformed', 'other-set', 'other-digest'],
  'countersign-missing': ['no-signature', 'malformed', 'other-ledger', 'not-the-person-key', 'bad-signature'],
};
const has = (table, name, nullable = false) => (name === null || name === undefined ? nullable : Object.hasOwn(table, name));
/** In the parsed table or among the files, and never in both. */
const there = (table, name, nullable = false) => (has(V[table], name, nullable) || has(V.papersAsBytes[table], name)) && !(table !== 'pins' && has(V[table], name) && has(V.papersAsBytes[table], name));
const pair = (p) => p === null || (has(C, p.certificate) && has(G, p.ledger));
const proving = (c) => there('frozen', c.frozen, true) && there('proofs', c.proof, true);
const refs = {
  seal: (c) => has(V.seals, c.seal) && has(V.files, c.file) && proving(c) && (!c.attest || (there('attestations', c.attest.attestation) && proving(c.attest))),
  succession: (c) => there('successions', c.succession) && proving(c),
  anchor: (c) => there('anchors', c.anchor) && there('frozen', c.frozen),
  statement: (c) => has(V.statements, c.statement) && !!V.statements[c.statement].signatures[c.signature] && proving(c) && (!c.attest || (there('attestations', c.attest.attestation) && proving(c.attest))),
  answer: (c) => [V.answers, V.answersAsText, V.answersAsBytes].filter((table) => has(table, c.answer)).length === 1 && ['answer', 'receipt'].includes(c.use),
  document: (c) => has(V.documents, c.document),
  countersign: (c) => pair(c.shipped) && there('countersigns', c.countersign),
};
const wantOk = (w) =>
  Object.keys(w).sort().join() === ['verdict', ...Object.keys(NULLS)].sort().join() &&
  VERDICTS.includes(w.verdict) &&
  // a verdict that has reasons always gives one, and the others never do
  (Object.hasOwn(REASONS, w.verdict) ? REASONS[w.verdict].includes(w.reason) : w.reason === null) &&
  // reserved: what is said of a bond waits for the gardener
  w.note === null &&
  [null, 'release', 'site'].includes(w.pin) &&
  // Mori-shin, 25 Dec: a retired verdict always says whether it is in the window; `since` is a revoked key's alone
  (w.verdict !== 'retired' || typeof w.window === 'boolean') &&
  (w.verdict === 'revoked') === (w.since !== null) &&
  (w['revoked-since'] === null || w.verdict === 'retired');
const ids = V.cases.map((c) => c.id);
row(
  'V7',
  new Set(ids).size === ids.length && V.cases.every((c) => refs[c.kind](c) && has(C, c.certificate, true) && has(G, c.ledger, true) && has(V.pins, c.pins) && has(V.seen, c.seen, true) && L.isTime(c.at) && wantOk(c.want) && /§\d|seal v2/.test(c.spec)),
  `cases: ${ids.length} ids unique, references resolve, every want is the whole verdict object in the closed words`,
);

// V8
const fps = new Set(Object.keys(PK));
const seenFps = JSON.stringify({ ...V, documents: null }).match(/"(?:fp|fingerprint|signer|successor|root)":"[0-9a-f]{32}"/g) || [];
const gardens = [[C, 'certificate'], [G, 'ledger'], [F, 'set'], [V.countersigns, 'statement']].flatMap(([table, body]) => Object.entries(table).map(([k, e]) => [`${body} ${k}`, e[body].garden]));
const elsewhere = gardens.filter(([, g]) => g !== FIXTURE_GARDEN_ID).map(([k]) => k).join();
row(
  'V8',
  seenFps.length > 0 && seenFps.every((m) => fps.has(m.slice(-33, -1))) && elsewhere === 'certificate C1_elsewhere,certificate C1_elsewhereNumberless,ledger L1_otherGarden,ledger L1_elsewhere,set F1_otherGarden,statement otherGarden',
  `every fingerprint (${seenFps.length}) is a fixture key's; every certificate, ledger, set and counter-sign names the reserved garden but the planted ones`,
);

// V10, by curve arithmetic written here: x² = (y² - 1) / (d·y² + 1), and three doublings
const P = 2n ** 255n - 19n;
const m = (v) => ((v % P) + P) % P;
const pow = (b, e) => (e === 0n ? 1n : m(pow(m(b * b), e >> 1n) * (e & 1n ? b : 1n)));
const inv = (v) => pow(m(v), P - 2n);
const d = m(-121665n * inv(121666n));
const root = (v) => [pow(v, (P + 3n) / 8n)].flatMap((r) => [r, m(r * pow(2n, (P - 1n) / 4n))]).find((r) => m(r * r) === m(v));
const pointOf = (pk) => {
  const y = m(BigInt(`0x${Buffer.from(pk, 'hex').reverse().toString('hex')}`) & (2n ** 255n - 1n));
  const x = root(m((y * y - 1n) * inv(d * y * y + 1n)));
  return x === undefined ? null : [x, y];
};
const twice = ([x, y]) => {
  const t = m(d * x * x * y * y);
  return [m(2n * x * y * inv(1n + t)), m((y * y + x * x) * inv(1n - t))];
};
const small = (pk) => {
  const at = pointOf(pk);
  const [x, y] = at ? twice(twice(twice(at))) : [1n, 0n];
  return x === 0n && y === 1n;
};
const listed = (c) => L.readDocument(Buffer.from(V.documents[c.id].bytes, 'base64')).ledger.keys.find((e) => e.role === 'principal').pk;
const weak = V.cases.filter((c) => /^D[56]\d$/.test(c.id)).map(listed);
const ONE = Buffer.from(`01${'00'.repeat(31)}`, 'hex');
const anyMessage = Buffer.concat([ONE, Buffer.alloc(32)]).toString('base64');
row(
  'V10',
  weak.length === 16 &&
    new Set(weak).size === 16 &&
    weak.slice(0, 14).every(small) &&
    new Set(weak.slice(0, 14).map((pk) => pointOf(pk)[1])).size === L.SMALL_ORDER_Y.length &&
    !small(weak[14]) && pointOf(weak[14]) !== null && pointOf(weak[15]) === null &&
    Object.values(PK).every((pk) => !small(pk) && pointOf(pk) !== null && L.strongKey(pk)) &&
    ['one', 'two', 'three'].every((t) => L.holds(ONE.toString('hex'), Buffer.from(t), anyMessage)),
  'weak keys: the fourteen are of small order by arithmetic done here, one is a good point ill spelled, one no point; under the first, one signature holds over any message',
);

// V9
const wrong = V.cases
  .map((c) => {
    let got;
    try {
      got = judge(c);
    } catch (e) {
      got = { threw: e.message };
    }
    return L.canonical(got) === L.canonical(c.want) ? null : `${c.id} (${got.verdict ?? got.threw}${got.reason ? `: ${got.reason}` : ''})`;
  })
  .filter(Boolean);
row('V9', wrong.length === 0, `the format's rules give every case's want${wrong.length ? `; not ${wrong.join(', ')}` : ''}`);

// V12
const spoke = V.noVerdict
  .map((c) => {
    try {
      return `${c.id} (${judge(c).verdict})`;
    } catch (e) {
      return e.message.startsWith('no-ledger') ? null : `${c.id} (${e.message})`;
    }
  })
  .filter(Boolean);
row('V12', V.noVerdict.length === 5 && !spoke.length, `a good certificate and no ledger, with none held: a named error and no verdict${spoke.length ? `; not ${spoke.join(', ')}` : ''}`);

// Every guard broken in a copy (skipped inside a mutant's own run): [name, find, replace, the case or row that must go red, the ruling it takes out].
if (!process.env.KEY_V2_MUTANT) {
  const LIB = 'lib/key-ledger.mjs';
  const ME = 'test-key-v2-vectors.mjs';
  const off = (line) => [line, ''];
  const MUTANTS = [
    [LIB, 'keys not sorted', 'const keys = Object.keys(v).sort();', 'const keys = Object.keys(v);', 'V2'],
    [LIB, 'floats let through', 'if (!Number.isSafeInteger(v) || Object.is(v, -0)) throw', 'if (Number.isNaN(v)) throw', 'V2'],
    [LIB, 'the leaf prefix is the node’s', 'seal: 0x00', 'seal: 0x01', 'V5'],
    [LIB, 'a statement’s leaf hashed as a seal’s', 'statement: 0x02', 'statement: 0x00', 'V5'],
    [LIB, 'a proof’s own size is believed', ...off('  if (size !== setSize) return false;\n'), 'V5'],
    [LIB, 'a proof’s shape is not read', ...off('  if (proofProblem(proof)) return false;\n'), 'V5'],
    [LIB, 'the seal payload drops its domain', 'return signedBytes(SEAL_DOMAIN, rest);', "return Buffer.from(canonical(rest), 'utf8');", 'V4'],
    [LIB, 'a document need not be its canonical form', "return Buffer.from(canonical(doc), 'utf8').equals(Buffer.from(bytes)) ? doc : null;", 'return doc;', 'D02'],
    [LIB, 'base64 read loosely', "return b.length === 64 && b.toString('base64') === v;", 'return b.length === 64;', 'D10'],
    [LIB, 'a signature’s length not held', "if (typeof v !== 'string' || v.length !== 88) return false;\n  const b = Buffer.from(v, 'base64');\n  return b.length === 64 && b.toString('base64') === v;", "return Buffer.from(v, 'base64').length === 64;", 'D11'],
    [LIB, 'upper-case fingerprints let through', 'const HEX32 = /^[0-9a-f]{32}$/;', 'const HEX32 = /^[0-9a-f]{32}$/i;', 'D13'],
    [LIB, 'short fingerprints let through', 'const HEX32 = /^[0-9a-f]{32}$/;', 'const HEX32 = /^[0-9a-f]{31,32}$/;', 'D14'],
    [LIB, 'upper-case hashes let through', 'const HEX64 = /^[0-9a-f]{64}$/;', 'const HEX64 = /^[0-9a-f]{64}$/i;', 'D16'],
    [LIB, 'a proof step with a tail let through', 'const HEX64 = /^[0-9a-f]{64}$/;', 'const HEX64 = /^[0-9a-f]{64}/;', 'S65'],
    [LIB, 'one role may sign twice', "return ascending(list, (s) => order.indexOf(s.role)) ? null : 'signatures';", 'return null;', 'D15'],
    [LIB, 'a key need not be its fingerprint’s', ' || fpOf(e.pk) !== e.fp', '', 'D17'],
    [LIB, 'entry fields not held', "if (!exactly(e, fields)) return 'entry-fields';", '', 'D18'],
    [LIB, 'unknown roles let through', '!roles.includes(e.role) || ', '', 'D20'],
    [LIB, 'points of small order let through', 'if (SMALL_ORDER_Y.includes(y)) return false;', '', 'D56'],
    [LIB, 'a public key need not be canonical', 'if (y >= P) return false;', '', 'D64'],
    [LIB, 'a public key need not be a point', '(P - 1n) / 2n) === 1n', '(P - 1n) / 2n) !== 0n', 'D65'],
    [LIB, 'weak keys let through in a certificate', "if (!strongKey(e.pk)) return 'entry-weak-key';", '', 'D46'],
    [LIB, 'a list sorted any way', 'if (!ascending(s.artifacts, (a) => a.name)) return', 'if (false) return', 'C15'],
    [LIB, 'a seal’s bytes pass as a statement', ' && v !== SEAL_DOMAIN', '', 'T10'],
    [LIB, 'a ledger may name an answer key', "LEDGER_ROLES = Object.freeze(['garden-root', 'person', 'kin', 'principal'])", "LEDGER_ROLES = Object.freeze(['garden-root', 'person', 'kin', 'principal', 'verifier'])", 'D22'],
    [LIB, 'key order not held', 'b.keys.every(isObject) && ascending(b.keys, (e) => e.fp)', 'b.keys.every(isObject)', 'D21'],
    [LIB, 'a ledger need not expire', '!isTime(b.expires) || b.expires <= b.issued', 'false', 'D23'],
    [LIB, 'a certificate need not expire', '!isTime(b.expires) || b.expires <= b.issued', 'false', 'D45'],
    [LIB, 'days that do not exist let through', " && new Date(v).toISOString() === v.replace('Z', '.000Z')", '', 'D24'],
    [LIB, 'a ledger may end before it starts', ' || b.expires <= b.issued', '', 'D25'],
    [LIB, 'the first ledger may name a previous one', 'b.previous !== null && (b.seq === 1 || !isHash(b.previous))', 'b.previous !== null && !isHash(b.previous)', 'D26'],
    [LIB, 'a previous that is no hash', 'b.previous !== null && (b.seq === 1 || !isHash(b.previous))', 'b.previous !== null && b.seq === 1', 'D27'],
    [LIB, 'an active key may have ended', 'active: e.until === null && e.since === null', 'active: true', 'D28'],
    [LIB, 'a revoked key may have no since', 'revoked: e.until !== null && e.since !== null', 'revoked: true', 'D29'],
    [LIB, 'a successor need not be listed', "if (!next || next === e || next.holder !== e.holder || next.role !== e.role) return 'entry-successor';", '', 'D30'],
    [LIB, 'any key may ask for a bond', " || (e.bond && e.role !== 'kin')", '', 'D31'],
    [LIB, 'a key may be of a later epoch', 'e.epoch > l.epoch || ', '', 'D32'],
    [LIB, 'the derived era may have a ledger', ' || l.epoch < 2', '', 'D33'],
    [LIB, 'a derived key may stay active', " || (e.epoch === 1 && e.status === 'active')", '', 'D34'],
    [LIB, 'an active key may have a set', "e.status === 'active' || !isHash(e.frozen)", '!isHash(e.frozen)', 'D35'],
    [LIB, 'a ledger may put a person key in office', "if (['garden-root', 'person'].includes(e.role) && e.status === 'active') return 'entry-status';", '', 'D36'],
    [LIB, 'a key may stand in both documents', "if (all.has(e.fp)) return 'key-twice';", '', 'D37'],
    [LIB, 'two person keys in office', "c.keys.filter((e) => e.role === role).length !== 1", "c.keys.filter((e) => e.role === role).length < 1", 'D42'],
    [LIB, 'a certificate may list a kin', "CERTIFICATE_ROLES = Object.freeze(['garden-root', 'person', 'verifier', 'recovery'])", "CERTIFICATE_ROLES = Object.freeze(['garden-root', 'person', 'verifier', 'recovery', 'kin'])", 'D43'],
    [LIB, 'an ended person key in the certificate', "if (['garden-root', 'person'].includes(e.role) && e.status !== 'active') return 'entry-status';", '', 'D44'],
    [LIB, 'a key may be left out', "return 'key-dropped';", 'return historyProblem(earlier.filter((e) => now.has(e.fp)), later);', 'S90'],
    [LIB, 'an ended key may come back', "if (any((was, is) => STATUSES.indexOf(is.status) < STATUSES.indexOf(was.status))) return 'key-returned';", '', 'S88'],
    [LIB, 'a revoked key may become retired', 'STATUSES.indexOf(is.status) < STATUSES.indexOf(was.status)', "is.status === 'active' && was.status !== 'active'", 'S89'],
    [LIB, 'a named set may change', "if (any((was, is) => (was.frozen ?? null) !== null && is.frozen !== was.frozen)) return 'frozen-changed';", '', 'S86'],
    [LIB, 'a named set may be dropped', 'is.frozen !== was.frozen', 'is.frozen !== null && is.frozen !== was.frozen', 'S87'],
    [LIB, 'a key’s end may move', "['until', 'successor'].some", "['successor'].some", 'S103'],
    [LIB, 'a successor may change', "['until', 'successor'].some", "['until'].some", 'S108'],
    [LIB, 'a first successor is refused', 'was[f] !== null && is[f] !== was[f]', 'is[f] !== was[f]', 'S109'],
    [LIB, 'a key’s start may move', 'is.from !== was.from || ', '', 'S104'],
    [LIB, 'a key’s epoch may move', ' || (was.epoch !== undefined && is.epoch !== was.epoch)', '', 'S105'],
    [LIB, 'trust may be given back', "if (any((was, is) => was.since !== null && is.since > was.since)) return 'key-changed';", '', 'S106'],
    [LIB, 'distrust may not start earlier', 'is.since > was.since', 'is.since !== was.since', 'S107'],
    [LIB, 'a ledger may run longer', 'LEDGER_MAX_DAYS = 200;', 'LEDGER_MAX_DAYS = 201;', 'D71'],
    [LIB, 'a ledger must run shorter', 'LEDGER_MAX_DAYS = 200;', 'LEDGER_MAX_DAYS = 199;', 'D70'],
    [LIB, 'a certificate may run longer', 'CERTIFICATE_MAX_DAYS = 1900;', 'CERTIFICATE_MAX_DAYS = 1901;', 'D73'],
    [LIB, 'a certificate must run shorter', 'CERTIFICATE_MAX_DAYS = 1900;', 'CERTIFICATE_MAX_DAYS = 1899;', 'D72'],
    [LIB, 'no day is allowed for a wrong clock', 'Date.parse(at) > DAY', 'Date.parse(at) > 0', 'S101'],
    [ME, 'a ledger may be dated ahead', "if (L.notYetValid(l.issued, at)) return refuse('not-yet-valid');", '', 'S100'],
    [ME, 'a certificate may be dated ahead', "if (L.notYetValid(c.issued, at)) return { stop: refuse('not-yet-valid') };", '', 'S102'],
    [ME, 'no repair after a stolen person key', "if (person.fp !== signature(seen.ledger, 'person').fp)", 'if (false)', 'S113'],
    [ME, 'a repair only with the root’s signature on this very ledger', "if (person.fp !== signature(seen.ledger, 'person').fp)", "if (root && person.fp !== signature(seen.ledger, 'person').fp)", 'S127'],
    [ME, 'any ledger the root signs is a repair', "if (person.fp !== signature(seen.ledger, 'person').fp)", 'if (root)', 'S118'],
    [ME, 'the repair is held against the accepted certificate', "signature(seen.ledger, 'person').fp)\n", "inOffice(seen.certificate.certificate, 'person').fp)\n", 'S120'],
    [ME, 'a new person key’s first ledger needs no root', "return !root && l.previous === L.ledgerHash(seen.ledger) ? refuse('garden-root-signature') : null;", 'return null;', 'S129'],
    [ME, 'a new person key’s first ledger is refused with the root too', 'return !root && l.previous ===', 'return l.previous ===', 'S130'],
    [LIB, 'a site pin may run longer', 'SITE_PIN_MAX_DAYS = 200;', 'SITE_PIN_MAX_DAYS = 201;', 'S124'],
    [LIB, 'a site pin must run shorter', 'SITE_PIN_MAX_DAYS = 200;', 'SITE_PIN_MAX_DAYS = 199;', 'S123'],
    [ME, 'a site pin may be dated ahead', 'if (L.notYetValid(site.pin.issued, at)) return null;', '', 'S126'],
    [LIB, 'a statement needs no format line', 'return isStatementFormat(line) ? line : null;', "return line || 'none';", 'T08'],
    [ME, 'a set’s shape is not read', "if (L.frozenProblem(set)) return { reason: 'frozen-set-malformed' };", '', 'S66'],
    [ME, 'the fixture garden in production', "c.mode !== 'test' && [certificate", 'false && [certificate', 'P1', 'R6'],
    [ME, 'a site pin’s signature not checked', 'if (!L.holds(pk, L.signedBytes(L.ROOT_PIN_FORMAT, site.pin), site.signature.sig)) return null;', '', 'S32'],
    [ME, 'a site pin by any key', 'if (!pk) return null;\n  if (!L.holds(pk, L.signedBytes(L.ROOT_PIN_FORMAT, site.pin), site.signature.sig)) return null;', '', 'S33'],
    [ME, 'a lapsed site pin counts', 'if (at >= site.pin.expires) return null;', '', 'S34'],
    [ME, 'a pin for another garden counts', 'release && release.garden === garden ? release : null', 'release', 'S36'],
    [ME, 'the release’s pin wins a conflict', "if (own && told && own.root !== told.root) return { reason: 'root-pin-conflict' };", '', 'S30'],
    [ME, 'a site pin is not said', "pin: 'site' } : {", "pin: 'release' } : {", 'S35'],
    [ME, 'the certificate’s own root is believed', "if (key.fp !== root) return { stop: refuse('root-not-pinned') };", '', 'S24'],
    [ME, 'an unsigned certificate counts', "if (!s || s.fp !== root) return { stop: refuse('garden-root-signature') };\n  if (!L.holds(key.pk, L.signedBytes(L.CERTIFICATE_FORMAT, c), s.sig)) return { stop: refuse('bad-signature') };", '', 'S20'],
    [ME, 'the certificate’s signature not checked', "if (!L.holds(key.pk, L.signedBytes(L.CERTIFICATE_FORMAT, c), s.sig)) return { stop: refuse('bad-signature') };", '', 'S27'],
    [ME, 'a lapsed certificate counts', "if (at >= c.expires) return { stop: say('lapsed', { reason: 'certificate' }) };", '', 'S48'],
    [ME, 'a certificate’s number is not held', "const stop = seen && !rootReplaced(c, seen.certificate, pin) && sequence(c, L.certificateHash(doc), seen.certificate, L.certificateHash(seen));", 'const stop = null;', 'S47'],
    [ME, 'a ledger needs no certificate', "if (ledger && !certificate) return refuse('no-certificate');", '', 'S71', 'R21'],
    [ME, 'a ledger under any certificate', "if (l.garden !== c.garden || l.certificate !== L.certificateHash(certificate)) return refuse('certificate-mismatch');", '', 'S72'],
    [ME, 'another root’s signature on a ledger is passed over', "if (root && root.fp !== inOffice(c, 'garden-root').fp) return refuse('garden-root-signature');", '', 'S29'],
    [ME, 'any person key signs a ledger', "if (!person || person.fp !== inOffice(c, 'person').fp) return refuse('person-signature');", '', 'S25'],
    [ME, 'the person’s signature on a ledger not checked', "if (!L.holds(inOffice(c, 'person').pk, bytes, person.sig)) return refuse('bad-signature');", '', 'S143'],
    [ME, 'the root’s signature on a ledger not checked', "if (root && !L.holds(inOffice(c, 'garden-root').pk, bytes, root.sig)) return refuse('bad-signature');", '', 'S142'],
    [ME, 'the first ledger needs no root', "if (l.previous === null && !root) return refuse('garden-root-signature');", '', 'S91'],
    [ME, 'only number 1 is the first ledger', 'if (l.previous === null && !root)', 'if (l.seq === 1 && !root)', 'S98'],
    [ME, 'a second first ledger counts', "if (body.seq > was.seq && body.previous === null) return refuse('chain-broken');", '', 'S99'],
    [ME, 'a skipped number drops the root', 'if (l.previous === L.ledgerHash(seen.ledger) && !root)', 'if (l.seq === was.seq + 1 && !root)', 'S96'],
    [ME, 'the site may name any era', "if (pin === 'site' && l.epoch > L.SITE_PIN_MAX_EPOCH) return refuse('no-root-pin');", '', 'S94'],
    [ME, 'a gap hides what changed', 'const changed = L.historyProblem(', 'const changed = l.seq === was.seq + 1 && L.historyProblem(', 'S92'],
    [ME, 'a lapsed ledger counts', "if (at >= l.expires) return say('lapsed', { reason: 'ledger' });", '', 'S40'],
    [ME, 'a lower number counts', "if (body.seq < was.seq) return refuse('seq-behind');", '', 'S41'],
    [ME, 'a fork counts', "if (body.seq === was.seq && hash !== wasHash) return refuse('seq-fork');", '', 'S43'],
    [ME, 'the chain is not followed', "if (body.seq === was.seq + 1 && body.previous !== wasHash) return refuse('chain-broken');", '', 'S45'],
    [ME, 'an epoch may go back', "if (l.epoch < was.epoch) return refuse('epoch-behind');", '', 'S85'],
    [ME, 'the person alone opens an epoch', "if (l.epoch > was.epoch) return refuse('garden-root-signature');", '', 'S84'],
    [ME, 'the person alone names a set', "if (l.keys.some((e) => e.frozen && !named.has(e.fp))) return refuse('garden-root-signature');", '', 'S81'],
    [ME, 'an ended key with no set is only unproven yet', "if (entry.frozen === null) return { reason: 'no-set-named' };", '', 'S68'],
    [ME, 'a set not to hand is called a refusal', "'no-frozen-set', missing: true", "'no-frozen-set'", 'S63'],
    [ME, 'a proof not to hand is called a refusal', "'no-proof', missing: true", "'no-proof'", 'S12'],
    [ME, 'a missing proof hides a revocation', "if (e.status === 'revoked') {", "if (e.status === 'revoked' && !found.missing) {", 'S16'],
    [ME, 'any signed set counts', "if (L.frozenHash(set) !== entry.frozen) return { reason: 'frozen-set-not-named' };", '', 'S60'],
    [ME, 'a set covers any signer', "if (!set.set.signers.includes(entry.fp)) return { reason: 'signer-not-covered' };", '', 'S61'],
    [ME, 'a set needs no person key', "for (const role of ['garden-root', 'person']) {", "for (const role of ['garden-root']) {", 'S15'],
    [ME, 'a set needs no root', "for (const role of ['garden-root', 'person']) {", "for (const role of ['person']) {", 'S67'],
    [ME, 'the old gardener key signs a set', ' && e.epoch !== 1);', ');', 'S62'],
    [ME, 'a proof of another leaf counts', "if (L.leafKey(proof.leaf) !== L.leafKey(leaf)) return { reason: 'proof-other-leaf' };", '', 'S14'],
    [ME, 'a proof that does not walk counts', "if (!L.proofHolds(proof, set.set.root, set.set.size)) return { reason: 'proof-root' };", '', 'S13'],
    [ME, 'any listed key may seal', "if (!L.SEALING_ROLES.includes(e.role)) return say('rejected', { reason: 'role' });", '', 'S53'],
    [ME, 'a key speaks under any name', "if (holder !== null && holder !== e.holder) return say('rejected', { reason: 'holder' });", '', 'S52'],
    [ME, 'a companion needs no bond', "say(e.bond ? 'bond-unproven' : 'ok')", "say('ok')", 'S55', 'R4'],
    [ME, 'a revoked key’s seal in the window counts', "if (found.window) return say('revoked', { until, since, successor, window: true, reason: 'needs-re-attestation' });", '', 'S17'],
    [ME, 'the later revocation is not said', "window: false, 'revoked-since': since }", 'window: false }', 'S18'],
    [ME, 'the window is not said', 'successor, window: found.window }', 'successor, window: false }', 'S50'],
    [ME, 'a retired answer key still answers', "['active', 'retired'] : ['active']", "['active', 'retired'] : ['active', 'retired']", 'A05'],
    [ME, 'a retired answer key’s receipts refused', "['active', 'retired'] : ['active']", "['active'] : ['active']", 'A06'],
    [ME, 'a revoked answer key’s receipts believed', "['active', 'retired'] : ['active']", "['active', 'retired', 'revoked'] : ['active']", 'A07'],
    [ME, 'any key in office signs answers', "certificate.keys.filter((e) => e.role === 'verifier')", 'certificate.keys', 'A08'],
    [ME, 'the site adds its own answer key', "pin !== 'release' || !listed.length", '!listed.length', 'A09'],
    [ME, 'an empty list takes the built-in keys away', "pin !== 'release' || !listed.length", "pin !== 'release'", 'A10'],
    [ME, 'a statement read under any ledger', "if (!names.includes(statement.ledger)) return missing('other-ledger');", '', 'C7'],
    [ME, 'a stranger’s shipped ledger counts', '!read.stop && !readLedger(sl, sc, read.pin, statement.issued, null)', 'true', 'C10'],
    [ME, 'any key counter-signs', "if (mark.fp !== key.fp) return missing('not-the-person-key');", '', 'C2'],
    [ME, 'a counter-signature not checked', "if (!L.holds(key.pk, L.signedBytes(L.COUNTERSIGN_FORMAT, statement), mark.sig)) return missing('bad-signature');", '', 'C12'],
    [ME, 'an artifact’s bytes not held', ' && a.sha256 === c.artifact.sha256', '', 'C11'],
    [LIB, 'a succession of the root', "person: 'garden-root', kin: 'person', principal: 'person' }", "person: 'garden-root', kin: 'person', principal: 'person', 'garden-root': 'person' }", 'N22'],
    [LIB, 'a revoked key may co-sign', "s.form === 'planned' ? ['old', 'certifier'] : ['certifier']", "['old', 'certifier']", 'N23'],
    [ME, 'a succession of another garden', "if (s.garden !== garden) return no('other-garden');", '', 'N15'],
    [ME, 'a succession names any successor', 'old.successor !== s.to || ', '', 'N17'],
    [ME, 'a succession names any holder', "old.holder !== s.holder || ", '', 'N18'],
    [ME, 'a succession names any role', " || old.role !== s.role) return no('ledger-disagrees')", ") return no('ledger-disagrees')", 'N19'],
    [ME, 'after a revoke, said of a retired key', "old.since <= s.issued : old.status !== 'revoked')", 'old.since <= s.issued : false)', 'N20'],
    [ME, 'planned, said by a revoked key', "s.form === 'planned' ? old.since !== null && old.since <= s.issued", "s.form === 'planned' ? false", 'N21'],
    [ME, 'a later revocation undoes a planned succession', 'old.since !== null && old.since <= s.issued', 'old.since !== null', 'N04'],
    [ME, 'the old key need not sign', "if (!mine || mine.fp !== old.fp) return no('old-key-signature');", 'if (!mine) return say(\'succession-confirmed\', { successor: s.to });', 'N07'],
    [ME, 'any key signs as the old one', "if (!mine || mine.fp !== old.fp)", 'if (!mine)', 'N08'],
    [ME, 'the old key’s signature not checked', "if (!L.holds(old.pk, bytes, mine.sig)) return no('bad-signature');", '', 'N09'],
    [ME, 'any key certifies a kin’s succession', "if (!by || by.role !== L.CERTIFIER_OF[s.role])", 'if (!by)', 'N11'],
    [ME, 'the gardener certifies their own', "by.role !== L.CERTIFIER_OF[s.role]", "by.role !== 'person' && by.role !== 'garden-root'", 'N12'],
    [ME, 'the certifier’s signature not checked', "if (!L.holds(by.pk, bytes, mark.sig)) return no('bad-signature');", '', 'N13'],
    [ME, 'a re-attestation of another garden', 'if (a.garden !== garden) return false;', '', 'R11'],
    [ME, 'a re-attestation under any name', 'if (a.holder !== entry.holder) return false;', '', 'R07'],
    [ME, 'a re-attestation of any seal', "if (!a.leaves.includes(L.leafHash(leaf).toString('hex'))) return false;", '', 'R08'],
    [ME, 'the window mark left out of what is confirmed', 'L.leafHash(leaf)', 'L.leafHash({ ...leaf, window: false })', 'R09'],
    [ME, 'a re-attestation’s signature not checked', 'if (!by || !L.holds(by.pk, bytes, sig)) return false;', 'if (!by) return false;', 'R12'],
    [ME, 'any kin confirms', 'standing(keys, fp, entry.holder,', 'standing(keys, fp, null,', 'R06'],
    [ME, 'a set by a root that has ended no longer counts', 'e.role === role && e.epoch !== 1)', "e.role === role && e.epoch !== 1 && (role === 'person' || e.status === 'active'))", 'G02'],
    [ME, 'a key of the derived era certifies', 'if (by.epoch === 1) return false;', '', 'N26'],
    [ME, 'a key of the derived era confirms', 'if (by.epoch === 1) return false;', '', 'R15'],
    [ME, 'a marked signature certifies', 'if (worth.window) return false;', '', 'N24'],
    [ME, 'a marked re-attestation confirms', 'if (worth.window) return false;', '', 'R04'],
    [ME, 'an ended certifier needs no proof', "return ['ok', 'retired'].includes(worth.verdict);", 'return true;', 'N06'],
    [ME, 'an ended key’s re-attestation needs no proof', "return ['ok', 'retired'].includes(worth.verdict);", 'return true;', 'R03'],
    [ME, 'an ended certifier never counts', "return ['ok', 'retired'].includes(worth.verdict);", "return worth.verdict === 'ok';", 'N05'],
    [ME, 'an ended key’s re-attestation never counts', "return ['ok', 'retired'].includes(worth.verdict);", "return worth.verdict === 'ok';", 'R02'],
    [ME, 'an anchor of the fixture garden in production', "if (set?.set?.garden === FIXTURE_GARDEN_ID && c.mode !== 'test')", 'if (false)', 'K10', 'R6'],
    [ME, 'a stolen root keeps the new one out', '!rootReplaced(c, seen.certificate, pin) && ', '', 'G11'],
    [ME, 'a stolen root’s keys are held against the new ledger', 'rootReplaced(c, seen.certificate.certificate, pin) ? [] : ', '', 'G12'],
    [ME, 'the site’s word for a new root frees the comparison', "pin === 'release' && inOffice(certificate, 'garden-root')", "inOffice(certificate, 'garden-root')", 'G13'],
    [ME, 'a site that agrees takes the release’s word away', "if (own) return { root: own.root, pin: 'release' };", "if (own) return { root: own.root, pin: told ? 'site' : 'release' };", 'G14'],
    [ME, 'an anchor of any set', "if (doc.set !== L.frozenHash(set)) return no('other-set');", '', 'K02'],
    [ME, 'a Bitcoin proof of anything', "L.otsDigest(Buffer.from(doc.opentimestamps, 'base64')) === doc.set", 'true', 'K03'],
    [LIB, 'one authority is enough', '|| tokens.length < 2)', '|| tokens.length < 1)', 'K04'],
    [LIB, 'one authority counted twice', "return ascending(tokens, (t) => t.authority) ? null : 'tokens';", 'return null;', 'K05'],
    [LIB, 'a token without its chain', ' && t.chain.length > 0', '', 'K06'],
    [LIB, 'no Bitcoin proof needed', ' || !isB64(doc.opentimestamps) || otsDigest(', ' || doc.opentimestamps !== null && otsDigest(', 'K07'],
    [LIB, 'the proof file’s magic not read', '!bytes.subarray(0, at).equals(OTS_HEADER) || bytes[at] !== 0x08', 'false', 'K08'],
    [LIB, 'a proof file that stamps nothing', 'bytes.length <= at + 33', 'bytes.length < at + 33', 'K09'],
    [LIB, '2^53 let through', '!Number.isSafeInteger(v) ||', '!Number.isInteger(v) || Math.abs(v) > 2 ** 53 ||', 'V2', 'R5'],
    [LIB, 'a key may succeed itself', 'next === e || ', '', 'D74', 'R8'],
    [LIB, 'a set’s window may end before it begins', ' || s.window.until < s.window.from', '', 'S137', 'R9'],
    [LIB, 'a set may have no signers', ' || !s.signers.length', '', 'S138', 'R9'],
    [LIB, 'a counter-sign may list nothing', '!s.artifacts.length || ', '', 'C20', 'R10'],
    [LIB, 'an artifact’s name may be empty', ' && text(a.name)', '', 'C21', 'R10'],
    [LIB, 'a site pin may end before it starts', ' || p.expires <= p.issued', '', 'S139', 'R11'],
    [LIB, 'an authority’s name may be empty', 'text(t.authority) && ', '', 'K11', 'R12'],
    [LIB, 'an index may be past the last leaf', ' || index >= size', '', 'S140', 'R13'],
    [LIB, 'a leaf’s fields are not read', '!/^[0-9a-f]{128}$/.test(leaf.file) || ', '', 'S141', 'R13'],
    [ME, 'the person is asked about before the root’s signature is judged', "if (root && !L.holds(inOffice(c, 'garden-root').pk", "if (!person) return refuse('person-signature');\n  if (root && !L.holds(inOffice(c, 'garden-root').pk", 'S142', 'R14'],
    [ME, 'a first ledger’s missing root is asked about first', "if (root && root.fp !== inOffice(c, 'garden-root').fp)", "if (l.previous === null && !root) return refuse('garden-root-signature');\n  if (root && root.fp !== inOffice(c, 'garden-root').fp)", 'S144', 'R14'],
    [ME, 'an open seal vouches for the changed file', "if (seal['file-hash'] !== files[c.file])", "if (seal['file-hash'] !== files[c.file] && seal.open?.['open-hash'] !== files[c.file])", 'S136', 'R7'],
    [ME, 'an unsigned certificate brings the built-in answer keys back', 'if (read.stop) return read.stop;', "if (read.stop) return c.kind === 'answer' && read.stop.verdict === 'ledger-refused' ? judgeAnswer(c, null, null) : read.stop;", 'A13', 'R15'],
    [ME, 'a lapsed certificate brings them back', 'if (read.stop) return read.stop;', "if (read.stop) return c.kind === 'answer' && read.stop.verdict === 'lapsed' ? judgeAnswer(c, null, null) : read.stop;", 'A14', 'R15'],
    [ME, 'an answer’s inner keys as they arrive', "Buffer.from(L.canonical(answer), 'utf8')", "Buffer.from(`{${Object.keys(answer).sort().map((k) => `${JSON.stringify(k)}:${JSON.stringify(answer[k])}`).join(',')}}`, 'utf8')", 'A15', 'R19'],
    [ME, 'an answer with no canonical form is read as a careless program writes it', 'if (!(e instanceof L.CanonicalError)) throw e;', "bytes = Buffer.from(JSON.stringify(answer), 'utf8');", 'A18', 'R19'],
    [ME, 'an answer with no canonical form stops the verifier', 'if (!(e instanceof L.CanonicalError)) throw e;', 'throw e;', 'A18', 'R19'],
    [ME, 'a held certificate is not used for an answer', "c.kind !== 'document') {", "c.kind !== 'document' && c.kind !== 'answer') {", 'A16', 'R16'],
    [ME, 'an answer asks the held ledger too', "if (c.kind !== 'answer') ledger = seen.ledger;", 'ledger = seen.ledger;', 'A16', 'R18'],
    [ME, 'nothing handed over, nothing asked for', "c.kind !== 'document') {", "c.kind !== 'document' && c.kind !== 'countersign') {", 'C19', 'R16'],
    [ME, 'a held ledger is not used for a statement', "c.kind !== 'document') {", "c.kind !== 'document' && c.kind !== 'statement') {", 'T11', 'R16'],
    [ME, 'a held ledger is not used for a succession', "c.kind !== 'document') {", "c.kind !== 'document' && c.kind !== 'succession') {", 'N27', 'R16'],
    [ME, 'a newer certificate is ignored for the pair held', 'certificate ??= seen.certificate;', 'certificate = seen.certificate;', 'S145', 'R20'],
    [ME, 'a held ledger is not used for a seal', "c.kind !== 'document') {", "c.kind !== 'document' && c.kind !== 'seal') {", 'S135', 'R16'],
    [ME, 'a fixture document is checked in production', "if (c.mode !== 'test' && (doc.certificate ?? doc.ledger)?.garden === FIXTURE_GARDEN_ID) return say('fixture-refused');", '', 'P2', 'R6'],
    [ME, 'a stray fixture paper refuses a good seal', '[certificate?.certificate, ledger?.ledger].some(', '[certificate?.certificate, ledger?.ledger, F[c.frozen]?.set].some(', 'P3', 'R6'],
    [ME, 'a ledger counts at its very end', 'if (at >= l.expires)', 'if (at > l.expires)', 'S40', 'R3'],
    [ME, 'a certificate counts at its very end', 'if (at >= c.expires)', 'if (at > c.expires)', 'S48', 'R3'],
    [ME, 'an answer asks a ledger handed over', "c.ledger && c.kind !== 'answer' ?", 'c.ledger ?', 'A17', 'R18'],
    [ME, 'a certificate and no ledger: nothing asked for', "throw new Error('no-ledger: outside this format');", "return say('not-required');", 'V12', 'R17'],
    [LIB, 'the first key in the list gives the reason', '  const any = (broken) =>', '  if (earlier.length > 1) return earlier.map((e) => historyProblem([e], later)).find(Boolean) ?? null;\n  const any = (broken) =>', 'S134'],
    [LIB, 'a certificate may carry a second signature', "return signaturesProblem(doc.signatures, ['garden-root']);", 'return signaturesProblem(doc.signatures);', 'D47'],
    [LIB, 'a ledger may name a recovery key', "LEDGER_ROLES = Object.freeze(['garden-root', 'person', 'kin', 'principal'])", "LEDGER_ROLES = Object.freeze(['garden-root', 'person', 'kin', 'principal', 'recovery'])", 'D38'],
    [LIB, 'a holder may be empty', '!text(e.holder) || ', '', 'D39'],
    [ME, 'the counter-signer is asked about before the ledger', "if (statement.garden !== ledger.ledger.garden) return", "if (mark.fp !== inOffice(certificate, 'person').fp) return missing('not-the-person-key');\n  if (statement.garden !== ledger.ledger.garden) return", 'C18'],
    [ME, 'a ledger of another garden', 'l.garden !== c.garden || ', '', 'S131', 'R1'],
    [ME, 'a set of another garden', "if (set.set.garden !== garden) return { reason: 'frozen-set-not-named' };", '', 'S132', 'R1'],
    [ME, 'a counter-sign of another garden', "if (statement.garden !== ledger.ledger.garden) return missing('other-ledger');", '', 'C16', 'R1'],
    [ME, 'a pin is judged on the release’s day', 'readCertificate(sc, pins, statement.issued, null, c.at)', 'readCertificate(sc, pins, statement.issued, null, statement.issued)', 'C17', 'R2'],
    [ME, 'a shipped ledger is judged by today’s clock', 'readLedger(sl, sc, read.pin, statement.issued, null)', 'readLedger(sl, sc, read.pin, c.at, null)', 'C22', 'R2'],
    [ME, 'an ended companion’s key is asked for its bond', "if (e.status === 'active') return say(", "if (e.status === 'active' || e.bond) return say(", 'S147', 'R4'],
    [LIB, '-2^53 let through', '!Number.isSafeInteger(v) ||', '!(Number.isSafeInteger(v) || v === -(2 ** 53)) ||', 'V2', 'R5'],
    [ME, 'a fixture ledger that is itself checked is let through', '(doc.certificate ?? doc.ledger)?.garden', 'doc.certificate?.garden', 'P4', 'R6'],
    [ME, 'a held ledger that has run out is passed over', "if (c.kind !== 'answer') ledger = seen.ledger;", "if (c.kind !== 'answer' && c.at < seen.ledger.ledger.expires) ledger = seen.ledger;", 'S146', 'R16'],
    [ME, 'the held certificate steps in beside a ledger', "if (seen && !ledger && c.kind !== 'document') {", "if (seen && ledger && c.kind !== 'document') certificate ??= seen.certificate;\n  if (seen && !ledger && c.kind !== 'document') {", 'S148', 'R21'],
    [ME, 'a certificate and no ledger: no counter-sign asked for', "c.kind === 'countersign' && !certificate) return say('not-required')", "c.kind === 'countersign' && !ledger) return say('not-required')", 'V12', 'R22'],
    [ME, 'no ledger: the certificate beside a counter-sign is not judged', "if (ledger && !certificate) return refuse('no-certificate');", "if (ledger && !certificate) return refuse('no-certificate');\n  if (c.kind === 'countersign' && !ledger) return say('not-required');", 'C23', 'R22'],
    [ME, 'a fixture counter-sign is judged in production', "c.kind === 'countersign' ? paper('countersigns', c.countersign).statement : ", '', 'P5', 'R23'],
    [ME, 'a fixture succession is judged in production', "c.kind === 'succession' ? paper('successions', c.succession).succession : null", 'null', 'P6', 'R23'],
    [ME, 'loose bytes are searched for a garden', "if (!doc) return refuse('not-canonical');", "if (!doc) return c.mode !== 'test' ? say('fixture-refused') : refuse('not-canonical');", 'P8', 'R23'],
    [ME, 'what stands inside a statement is asked for its garden', "paper('successions', c.succession).succession : null;", "paper('successions', c.succession).succession : c.mode !== 'test' && c.kind === 'statement' ? JSON.parse(V.statements[c.statement].bytes.split('\\n')[1]) : null;", 'P9', 'R23'],
    [ME, 'a ledger beside an answer is asked for its garden', '[certificate?.certificate, ledger?.ledger].some(', '[certificate?.certificate, G[c.ledger]?.ledger].some(', 'P7', 'R24'],
    [ME, 'a site pin counts at its very end', 'if (at >= site.pin.expires)', 'if (at > site.pin.expires)', 'S133', 'R3'],
    [ME, 'an ended companion’s key confirms', 'if (by.bond) return false;', '', 'R16', 'R4'],
    [ME, 'an active companion’s key confirms', 'if (by.bond) return false;', "if (by.bond) return by.status === 'active';", 'R17', 'R4'],
    [LIB, 'the year 0000 is let through', " && !v.startsWith('0000')", '', 'D75', 'R28'],
    [ME, "a number may be written any way", " && String(Number(t)) !== t) return null;", " && Number.isNaN(Number(t))) return null;", 'A19', 'R26'],
    [ME, "the last of two equal keys is kept", "    if (open.at(-1).includes(key)) return null;\n", "", 'A20', 'R26'],
    [ME, "an ordinary reader, and the JSON it writes", "  const read = text === null ? null : readAnswer(text);\n  const { response_sig, ...answer } = read ?? {};\n  let bytes = null;\n  try {\n    bytes = read && Buffer.from(L.canonical(answer), 'utf8');\n  } catch (e) {\n    if (!(e instanceof L.CanonicalError)) throw e;", "  let read = null;\n  try {\n    read = JSON.parse(text);\n  } catch {}\n  const { response_sig, ...answer } = read ?? {};\n  let bytes = null;\n  try {\n    bytes = read && Buffer.from(L.canonical(answer), 'utf8');\n  } catch {\n    bytes = Buffer.from(JSON.stringify(answer), 'utf8');", 'A21', 'R26'],
    [ME, "an ordinary reader, and the text as it came", "  const read = text === null ? null : readAnswer(text);\n  const { response_sig, ...answer } = read ?? {};\n  let bytes = null;\n  try {\n    bytes = read && Buffer.from(L.canonical(answer), 'utf8');\n  } catch (e) {\n    if (!(e instanceof L.CanonicalError)) throw e;", "  let read = null;\n  try {\n    read = JSON.parse(text);\n  } catch {}\n  const { response_sig, ...answer } = read ?? {};\n  let bytes = null;\n  try {\n    bytes = read && Buffer.from(L.canonical(answer), 'utf8');\n  } catch {\n    bytes = Buffer.from(text.replace(/,\"response_sig\":\"[^\"]*\"/, ''), 'utf8');", 'A22', 'R26'],
    [ME, "bad bytes are replaced", "fatal: true", "fatal: false", 'A23', 'R27'],
    [ME, "a byte order mark is passed over", "ignoreBOM: true", "ignoreBOM: false", 'A24', 'R27'],
    [ME, "the answer is opened before the certificate is judged", "  let certificate = c.certificate ? C[c.certificate] : null;", "  if (c.kind === 'answer' && answerText(answerBytes(c.answer)) === null) return say('answer-refused', { reason: 'verifier-key' });\n  let certificate = c.certificate ? C[c.certificate] : null;", 'A25', 'R27'],
    [ME, "a malformed set is hashed as it is", "if (!set || L.frozenProblem(set)) return no('other-set');", "", 'K12', 'R29'],
    [ME, "the set’s form is asked about before the record’s", "if (L.anchorProblem(doc)) return no('malformed');", "if (L.frozenProblem(set)) return no('other-set');\n  if (L.anchorProblem(doc)) return no('malformed');", 'K13', 'R29'],
    [ME, "a shipped ledger may be newer than the one in force", "if (good && sl.ledger.seq <= ledger.ledger.seq)", "if (good)", 'C24', 'R30'],
    [LIB, 'a verifier stops where a day more is no legal time', '=> Date.parse(issued) - Date.parse(at) > DAY;', "=> { if (!isTime(new Date(Date.parse(at) + DAY).toISOString().replace('.000Z', 'Z'))) throw new RangeError('past the last time'); return Date.parse(issued) - Date.parse(at) > DAY; };", 'C25', 'R31'],
    [LIB, 'a proof’s size may be a number that two are read as', '!count(size) ||', '!(Number.isInteger(size) && size >= 1) ||', 'S149', 'R32'],
    [ME, 'the keys of a held certificate are compared without a held ledger', "  if (!seen?.ledger) return null;", "  if (seen && !seen.ledger) return seen.certificate.certificate.keys.every((k) => [...certificate.certificate.keys, ...doc.ledger.keys].some((e) => e.fp === k.fp)) ? null : refuse('key-dropped');\n  if (!seen) return null;", 'S150', 'R34'],
    [ME, 'a certificate that is only held is not asked', "if (seen && !ledger && c.kind !== 'document') {", "if (seen?.ledger && !ledger && c.kind !== 'document') {", 'V12', 'R22'],
    [ME, 'a certificate that is only held has no dates', 'readCertificate(certificate, pins, c.at, seen?.certificate, c.at);', "readCertificate(certificate, pins, c.certificate || seen?.ledger || c.kind === 'document' ? c.at : certificate.certificate.issued, seen?.certificate, c.at);", 'C26', 'R22'],
    [ME, 'a held ledger that stands in is not asked for its garden', '[certificate?.certificate, ledger?.ledger].some(', '[certificate?.certificate, c.ledger && ledger?.ledger].some(', 'P10', 'R35'],
    [LIB, 'any number of objects and lists inside one another', "  if (typeof v === 'object' && level > MAX_LEVELS) throw new CanonicalError(`more than ${MAX_LEVELS} levels`);\n", '', 'D77', 'R36'],
    [ME, 'a paper’s file is read loosely', "return L.readDocument(Buffer.from(file, 'base64')) ?? UNREAD;", "return JSON.parse(Buffer.from(file, 'base64').toString('utf8')) ?? UNREAD;", 'S153', 'R37'],
    [ME, 'a file that cannot be read is no file', "return L.readDocument(Buffer.from(file, 'base64')) ?? UNREAD;", "return L.readDocument(Buffer.from(file, 'base64'));", 'C29', 'R37'],
    [ME, 'a certificate or ledger that holds only `null` is not canonical', "if (file.toString('utf8') === 'null') return refuse('malformed');", '', 'D78', 'R37'],
    [LIB, 'a format line’s number is read as one', '(\\/[0-9]+)?$/.test(v)', '(\\/(0|[1-9][0-9]*))?$/.test(v)', 'T12', 'R39'],
    [LIB, 'a byte order mark before a format line is passed over', "bytes.subarray(0, at).toString('utf8') : '';", "bytes.subarray(0, at).toString('utf8').replace(/^\\ufeff/, '') : '';", 'T13', 'R39'],
    [ME, 'names that look the same are one holder', 'holder !== null && holder !== e.holder', "holder !== null && holder.normalize() !== e.holder.normalize()", 'S158', 'R40'],
    [LIB, 'the same between two ledgers', 'is.holder !== was.holder || is.role', 'is.holder.normalize() !== was.holder.normalize() || is.role', 'S159', 'R40'],
    [ME, 'an answer is normalized before it is read', '    answer = JSON.parse(text);', '    text = text.normalize();\n    answer = JSON.parse(text);', 'A28', 'R40'],
    [ME, 'full-width digits are digits in an answer', '    answer = JSON.parse(text);', "    text = text.replace(/[\uff10-\uff19]/g, (d) => d.normalize('NFKC'));\n    answer = JSON.parse(text);", 'A29', 'R41'],
    [LIB, 'and in a document', "    const doc = JSON.parse(Buffer.from(bytes).toString('utf8'));", "    bytes = Buffer.from(Buffer.from(bytes).toString('utf8').replace(/\\\\u([\uff10-\uff19]{4})/g, (m, d) => String.fromCharCode(parseInt(d.normalize('NFKC'), 16))));\n    const doc = JSON.parse(Buffer.from(bytes).toString('utf8'));", 'D80', 'R41'],
    [ME, 'whatever is no signature is a missing one', "(isObject && (doc.signature ?? null) === null)", "(typeof doc === 'object' && !doc.signature)", 'C32', 'R42'],
    [ME, 'a field that is not there is a wrong form', '(doc.signature ?? null) === null)', 'doc.signature === null)', 'C30', 'R42'],
    [ME, 'a seal beside other bytes', "if (seal['file-hash'] !== files[c.file]) return say('rejected', { reason: 'file-hash' });", '', 'S04'],
  ];
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'key-v2-mutants-'));
  const SOURCES = ['key-v2-vectors.mjs', ME, 'lib/fixture-keys.mjs', LIB, 'fixtures/key-v2-vectors.json'];
  // in this file the anchor also stands in the table above: only the code before the table is changed
  const HEAD = 'if (!process.env.KEY_V2_MUTANT) {';
  const run = (dir) =>
    new Promise((done) =>
      execFile(process.execPath, [path.join(dir, ME)], { encoding: 'utf8', maxBuffer: 1 << 24, env: { ...process.env, KEY_V2_MUTANT: '1' } }, (err, stdout, stderr) => done({ code: err ? err.code : 0, stdout, stderr })));
  const SOME = process.env.KEY_V2_ONLY === 'rulings';
  const without = {}; // ruling: every vector that failed with a part of it taken out
  const one = async ([file, name, find, repl, red, ruling]) => {
    const src = fs.readFileSync(path.join(HERE, file), 'utf8');
    const cut = file === ME ? src.indexOf(HEAD) : src.length;
    const head = src.slice(0, cut);
    const n = head.split(find).length - 1;
    if (n !== 1) return [false, `${name}: anchor found ${n} times, not once`];
    if (SOME && !ruling) return null; // it still finds its line, and it was not run
    const dir = fs.mkdtempSync(path.join(tmp, 'm-'));
    for (const d of ['lib', 'fixtures']) fs.mkdirSync(path.join(dir, d));
    for (const f of SOURCES) fs.copyFileSync(path.join(HERE, f), path.join(dir, f));
    fs.writeFileSync(path.join(dir, file), head.replace(find, () => repl) + src.slice(cut));
    const r = await run(dir);
    const hit = /^V\d+$/.test(red) ? new RegExp(`^FAIL  ${red} `, 'm') : new RegExp(`^FAIL  V9 .*[ ,]${red} \\(`, 'm');
    if (ruling) (without[ruling] ??= new Set()), [...r.stdout.matchAll(/^FAIL  .*$/gm)].forEach((l) => [...l[0].matchAll(/([A-Z]\d+) \(/g)].forEach((m) => without[ruling].add(m[1])));
    const why = r.stdout ? '' : ` ${r.stderr.split('\n').find((l) => /Error/.test(l))}`;
    return [r.code === 1 && hit.test(r.stdout), `${name}: ${red} red (watched to fail)${why}`];
  };
  // each mutant has a folder of its own, so they run side by side, at most half the machine's cores (KEY_V2_JOBS sets another number); the rows keep their order
  const results = [];
  let next = 0;
  const worker = async () => {
    for (let i = next++; i < MUTANTS.length; i = next++) results[i] = await one(MUTANTS[i]);
  };
  await Promise.all(Array.from({ length: Number(process.env.KEY_V2_JOBS) || Math.max(1, Math.min(8, os.availableParallelism() >> 1)) }, worker));
  for (const r of results) if (r) row('M', ...r);
  skipped = results.filter((r) => !r).length;
  // V13: the format's table of rulings says what these runs have just shown, no vector more and none fewer
  const doc = fs.readFileSync(path.join(HERE, 'references', 'key-ledger-format.md'), 'utf8');
  const table = doc.split('\n## Which vector shows which ruling\n')[1]?.split('\n## ')[0] ?? '';
  const told = Object.fromEntries([...table.matchAll(/^\| (R\d+) \|[^|]*\|([^|]*)\|/gm)].map((m) => [m[1], m[2].match(/[A-Z]\d+/g) ?? []]));
  const rulings = Array.from({ length: 42 }, (_, i) => `R${i + 1}`).filter((r) => !['R25', 'R33', 'R38'].includes(r)); // no vector shows these three
  const apart = rulings.filter((r) => !without[r]?.size || [...without[r]].sort().join() !== [...(told[r] ?? [])].sort().join());
  row('V13', !apart.length && Object.keys(told).length === rulings.length, `the document's table: each of R1 to R42 but R25, R33 and R38 with exactly the vectors that fail without it${apart.map((r) => `; ${r}: table ${told[r] ?? 'none'}, runs ${[...(without[r] ?? [])].sort()}`).join('')}`);
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log(failed ? `\n${failed} FAILED` : skipped ? `\nPASS, BUT NOT A FULL RUN: ${skipped} mutants were not run` : '\nALL PASS');
process.exit(failed ? 1 : skipped ? 3 : 0); // 3: nothing failed, and mutants were left out, so no gate takes it for a full run
