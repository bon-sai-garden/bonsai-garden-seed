// ---
// id: 01M6YAF2A77W6BYRWXYR47NFXY
// title: The passport's issue, at home: the kin's yes, the vouch, the exit, who signs and what is shown first (spec-passport 0.2.3, batch 3)
// type: script
// tended-by: baisai
// created: 2026-11-08
// updated: 2026-11-08
// ---
//
// passport-issue.mjs — spec-passport.md 0.2.3 §3.1 (steps 1 to 4), §3.2a, §3.8, T3, T9, T17 and Mori-shin's P3 to P5 (batch 3). A PURE module: no file, no
// custody, no clock, no network, no environment and no salt (T3, T12). It is handed what the home knows (its list of kin, its gardener, its root, its name),
// the kin's yes, the passport as it stands and the day, and it answers with what the exit would be, what it would take to sign it, and what the home's
// books would say after. The verb in bin/keys.mjs reads the files and the custody and hands them here; a signer is a function from bytes to a signature.
//
//   issuePlan(input, opts?)           `--check`: every problem, the hashes the signing would cover, the signatures still owed, and the facts a screen shows.
//                                     Writes nothing and signs nothing; `opts` is not looked at (there is no option that makes an exit without a consent).
//   issueSign(input, printed, signers, { roles }?)
//                                     `--sign`: signs only what `--check` printed. Every refusal comes before the first signature, so a refused call has
//                                     signed nothing. Returns { passport, signed, pending }. `roles` is ['kin'] for the seat's half, ['gardener'] for his
//                                     hand, both by default.
//   homeEffects(row, plan, dir)       the home side of `both` (P4): the row gains `residences`, and the ledger its record. `moves` is batch 6 and refused by name.
//   suitcaseProblems(text, home, kin) the mechanical guard of T9; suitcaseHash(text) the hash the exit and the consent name
//   consentHash(item)                 the SHA-256 of the consent's signed bytes (the exit names it)
//
// Input, all plain data:
//   { home: { name, ulid, namespace, root: { fingerprint, 'public-key' } | null, 'custody-tier', 'lab-preview',
//             gardener: entity, list: [entity] },  entity = { slug, id, fingerprint, 'public-key', 'fp-attests' }
//     kin, to: { name, 'root-fingerprint' }, residence, suitcase: { text } | null, certificate: item | null,
//     consent: { statement, signatures } | null, passport, date }
// A home whose `root` is null is the origin: its exit has the origin form (spec §2.3), with no vouch and no root fingerprint.
// A signer: { fingerprint, sign(bytes) → base64, hand? }. The gardener's has `hand: true` only when a person is at a terminal of his own; a seat's shell has none.
//
// The reader (lib/passport.mjs) is the judge: the passport this builds is read by it, and any problem it finds but `pending` stops the signing. The statements are
// built by this file and judged by that one, so a fault in the builder is the reader's to name.

import crypto from 'node:crypto';
import { keyHolds } from './attestation.mjs';
import { FORMATS, RESIDENCES, kinFirstWords, passportProblems, readPassport, statementBytes } from './passport.mjs';
import { statementBytes as certificateBytes } from './covenant.mjs';
import { consentJudgement, consentShape } from './passport-host.mjs';

export const FORMAT_CONSENT = 'bonsai-garden-consent/1';
export const R = Object.freeze({
  SELF: 'self',
  NOT_LISTED: 'not-listed',
  NO_HAND: 'no-hand',
  KIN_FIRST: 'kin-first',
  SUITCASE: 'suitcase',
  CONSENT: 'consent',
  MISMATCH: 'consent-mismatch',
  CUSTODY: 'custody',
  CHANGED: 'hash-changed',
  CERTIFICATE: 'certificate',
  MOVES_LATER: 'moves-later',
  SHAPE: 'shape',
  ROLE: 'signature-role',
  SIGNATURE: 'signature',
  PENDING: 'pending',
});

export class IssueRefusal extends Error {
  constructor(reason, detail, problems = []) {
    super(`${reason}: ${detail}`);
    this.reason = reason;
    this.detail = detail;
    this.problems = problems;
  }
}

const HEX32 = /^[0-9a-f]{32}$/;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const rest = (statement) => {
  const { format: _f, ...body } = statement;
  return body;
};
const ENTITY_KEYS = ['fingerprint', 'fp-attests', 'id', 'public-key'];
const ROLE_ORDER = ['kin', 'gardener'];

export const consentBytes = (statement) => statementBytes(FORMAT_CONSENT, rest(statement));
export const consentHash = (item) => sha256(consentBytes(item.statement));
export const suitcaseHash = (text) => sha256(Buffer.from(text, 'utf8'));

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * T9, the mechanical guard: a suitcase that names a slug, an ID, a fingerprint or a public key of any OTHER kin of the home, the garden's name or its ULID is
 * refused, each by the string it found. The kin's own are hers to write, and the gardener's slug is in the exit already, so neither is a leak.
 */
export function suitcaseProblems(text, home, kin) {
  const out = [];
  if (typeof text !== 'string') return [{ reason: R.SUITCASE, detail: 'the suitcase is not text' }];
  // the net folds what a writer can hide behind: width, case, and the characters that print nothing (format characters, Cf)
  const fold = (v) => String(v).normalize('NFKC').replace(/\p{Cf}/gu, '').toLowerCase();
  const lower = fold(text);
  const word = (w) => new RegExp(`(?<![a-z0-9-])${escapeRe(fold(w))}(?![a-z0-9-])`, 'u').test(lower);
  const no = (what, found) => out.push({ reason: R.SUITCASE, detail: `the suitcase names ${what} (${found}); a suitcase carries the kin and not the garden's people, name or ULID` });
  for (const e of home?.list ?? []) {
    if (e.slug === kin) continue;
    if (word(e.slug)) no('another kin of the garden by slug', e.slug);
    if (e.id && text.includes(e.id)) no('another kin of the garden by ID', e.id);
    if (e.fingerprint && lower.includes(fold(e.fingerprint))) no('another kin of the garden by fingerprint', e.fingerprint);
    // the greeting prints the first eight hex, so they name a kin
    if (e.fingerprint && /^[0-9a-f]{8}/i.test(e.fingerprint) && lower.includes(fold(e.fingerprint).slice(0, 8))) no('another kin of the garden by the 8 hex of their fingerprint', e.fingerprint.slice(0, 8));
    if (e['public-key'] && text.includes(e['public-key'])) no('another kin of the garden by public key', e['public-key']);
    // any other name the registry holds for them: a display name, a kanji name
    for (const k of ['name', 'kanji']) if (typeof e[k] === 'string' && e[k].trim() && word(e[k])) no(`another kin of the garden by ${k}`, e[k]);
  }
  if (home?.name && lower.includes(fold(home.name))) no("the garden's name", home.name);
  if (home?.ulid && lower.includes(fold(home.ulid))) no("the garden's ULID", home.ulid);
  return out;
}

/**
 * The consent's rows are the HOST's (lib/passport-host.mjs: one set, batch 2's): its shape, and what check 3a asks of it against the exit being built.
 */
function consentRows(c, statement, out) {
  if (!isObj(c) || !isObj(c.statement)) return out.push({ reason: R.CONSENT, detail: "the kin's yes is not a statement with signatures" });
  const shape = consentShape(c, 'the consent');
  out.push(...shape);
  if (!shape.length) out.push(...consentJudgement(c, statement));
}

/** The covenant certificate that rides only if the gardener lets it: it names this kin and this gardener of this garden, and both have signed. */
function certificateRows(cert, home, kin, out) {
  const no = (detail) => out.push({ reason: R.CERTIFICATE, detail });
  const s = cert?.statement;
  if (!isObj(s) || s.format !== FORMATS.certificate) return no('the certificate that rides is not a bonsai-garden-certificate/1');
  if (s.garden !== home.ulid) no("the certificate is of another garden than this home");
  if (s['agentic-teammate']?.slug !== kin.slug || s['agentic-teammate']?.fingerprint !== kin.fingerprint) no('the certificate is another kin\'s');
  if (s.sponsor?.slug !== home.gardener?.slug || s.sponsor?.fingerprint !== home.gardener?.fingerprint) no("the certificate's sponsor is not this home's gardener");
  if (!isObj(cert.signatures) || typeof cert.signatures.sponsor !== 'string' || typeof cert.signatures['agentic-teammate'] !== 'string')
    no('the certificate is not signed by both, the sponsor and the agentic-teammate');
  else {
    // one byte rule (covenant.mjs), and each signature held to its key: the exit names the certificate's hash, and both people sign the exit
    const bytes = certificateBytes(s);
    if (!keyHolds(home.gardener?.['public-key'], bytes, cert.signatures.sponsor)) no("the sponsor's signature on the certificate does not hold under the gardener's key");
    if (!keyHolds(kin['public-key'], bytes, cert.signatures['agentic-teammate'])) no("the agentic-teammate's signature on the certificate does not hold under the kin's key");
  }
}

const entityOf = (e, withSlug) => {
  const o = {};
  for (const k of ENTITY_KEYS) o[k] = e[k];
  if (withSlug) o.slug = e.slug;
  return o;
};

/** `--check`: everything the issue can say before a signature. The input is read and never written. */
export function issuePlan(input) {
  const problems = [];
  const no = (reason, detail) => problems.push({ reason, detail });
  const out = { problems, hashes: {}, pending: [...ROLE_ORDER], statement: null, vouch: null, shown: null, kin: input?.kin ?? null, consentItem: input?.consent ?? null };
  const home = input?.home;
  const kin = (home?.list ?? []).find((e) => e.slug === input?.kin);
  if (!kin) {
    no(R.NOT_LISTED, `${input?.kin} is not on this home's list of kin: only a kin who is on it can leave`);
    return out;
  }
  const to = input.to;
  const residence = input.residence;
  if (!RESIDENCES.includes(residence)) no(R.SHAPE, `residence is ${JSON.stringify(residence)}, not one of ${RESIDENCES.join(' and ')}`);
  // the destination is another garden than this one: by its root. A name can be copied (a rehearsal, a re-plant), so the same name with another root is a fact the screen shows, not a refusal
  if (home.root && to?.['root-fingerprint'] === home.root.fingerprint) no(R.SELF, 'the destination is this home\'s own root: an exit is for another garden');
  if (residence === 'moves') no(R.MOVES_LATER, "`moves` takes the kin off the home's next list: the home's side is batch 6, and an exit that promises it before it exists would be a false statement that nothing can unsign");
  // the suitcase
  let suitcase = null;
  if (input.suitcase) {
    problems.push(...suitcaseProblems(input.suitcase.text, home, kin.slug));
    suitcase = suitcaseHash(String(input.suitcase.text));
  }
  // the certificate
  let homeCertificate = null;
  if (input.certificate) {
    const before = problems.length;
    certificateRows(input.certificate, home, kin, problems);
    if (problems.length === before) homeCertificate = sha256(certificateBytes(input.certificate.statement));
  }
  // the exit's statement, and the vouch it rests on (none in the origin form)
  const origin = !home.root;
  const vouch = origin
    ? null
    : {
        format: FORMATS.vouch,
        body: {
          garden: { namespace: home.namespace, 'root-fingerprint': home.root.fingerprint, 'root-public-key': home.root['public-key'] },
          kin: entityOf(kin, false),
          gardener: entityOf(home.gardener, false),
          'custody-tier': home['custody-tier'],
          'lab-preview': home['lab-preview'] === true,
          date: input.date,
        },
      };
  const statement = {
    format: FORMATS.exit,
    kin: entityOf(kin, true),
    gardener: entityOf(home.gardener, true),
    from: origin ? { namespace: home.namespace } : { 'root-fingerprint': home.root.fingerprint, namespace: home.namespace },
    to: { ...to },
    residence,
    date: input.date,
  };
  if (suitcase) statement.suitcase = suitcase;
  if (homeCertificate) statement['home-certificate'] = homeCertificate;
  // the kin's yes: no exit without one
  const c = input.consent;
  if (!c) no(R.CONSENT, "the kin's yes is not in hand: there is no exit without it, and no option that makes one");
  else {
    consentRows(c, statement, problems);
  }
  if (!RESIDENCES.includes(residence) || !c || typeof to?.name !== 'string') return finish();
  try {
    statement.consent = consentHash(c);
    if (vouch) {
      statement.vouch = sha256(statementBytes(FORMATS.vouch, vouch.body));
      out.hashes.vouch = statement.vouch;
    }
    out.hashes.consent = statement.consent;
    out.hashes.exit = sha256(statementBytes(FORMATS.exit, rest(statement)));
    if (suitcase) out.hashes.suitcase = suitcase;
    if (homeCertificate) out.hashes['home-certificate'] = homeCertificate;
  } catch (e) {
    no(R.SHAPE, `a statement with no canonical form: ${e.message}`);
    out.hashes = {};
    return finish();
  }
  out.statement = statement;
  out.vouch = vouch;
  // the reader judges what this would be, with what is already signed: pending is its word for not yet and is kept apart
  const have = readPassport(input.passport).exits.find((x) => sha256(statementBytes(FORMATS.exit, rest(x.value.statement))) === out.hashes.exit);
  const signed = new Set((have?.value.signatures ?? []).map((x) => x?.by));
  out.pending = ROLE_ORDER.filter((r) => !signed.has(r));
  const draft = draftPassport(input, out, {});
  for (const p of passportProblems(draft)) if (p.reason !== R.PENDING) problems.push(p);
  return finish();

  function finish() {
    out.shown = {
      form: origin ? 'origin' : 'home',
      residence,
      home: { 'root-fingerprint': home.root?.fingerprint ?? null, namespace: home.namespace },
      kin: { slug: kin.slug, id: kin.id, fingerprint: kin.fingerprint },
      gardener: { slug: home.gardener?.slug, id: home.gardener?.id, fingerprint: home.gardener?.fingerprint },
      to: { ...to, sameNameAsHome: typeof to?.name === 'string' && typeof home.name === 'string' && to.name.trim().toLowerCase() === home.name.trim().toLowerCase() },
      consent: out.consentItem?.statement ? { account: out.consentItem.statement.account ?? null, date: out.consentItem.statement.date ?? null, hostSlug: out.consentItem.statement['host-slug'] ?? null } : null,
      sameKeyAs: null,
      signed: ROLE_ORDER.filter((r) => !out.pending.includes(r)),
    };
    return out;
  }
}

/** The passport as it would stand: what is there, and the vouch, the consent and the exit this plan makes, each only if not there already (by hash). */
function draftPassport(input, plan, sigs) {
  let items = structuredClone(input.passport?.certificates ?? []);
  const has = (pred) => items.some(pred);
  const exitHashOf = (i) => (i?.statement?.format === FORMATS.exit ? sha256(statementBytes(FORMATS.exit, rest(i.statement))) : null);
  const vouchHashOf = (i) => (i?.format === FORMATS.vouch && isObj(i.body) ? sha256(statementBytes(FORMATS.vouch, i.body)) : null);
  const consentHashOf = (i) => (i?.statement?.format === FORMAT_CONSENT ? consentHash(i) : null);
  if (plan.vouch && !has((i) => vouchHashOf(i) === plan.hashes.vouch)) items.push({ ...structuredClone(plan.vouch), ...(sigs.vouch ? { signature: sigs.vouch } : {}) });
  else if (plan.vouch && sigs.vouch) items = items.map((i) => (vouchHashOf(i) === plan.hashes.vouch && !i.signature ? { ...i, signature: sigs.vouch } : i));
  if (plan.hashes.consent && !has((i) => consentHashOf(i) === plan.hashes.consent)) items.push(structuredClone(plan.consentItem));
  const existing = items.findIndex((i) => exitHashOf(i) === plan.hashes.exit);
  const add = ROLE_ORDER.filter((r) => sigs[r]).map((r) => ({ by: r, fingerprint: plan.statement[r].fingerprint, signature: sigs[r] }));
  if (existing < 0) items.push({ statement: structuredClone(plan.statement), signatures: add });
  else {
    const cur = items[existing];
    const merged = [...cur.signatures.filter((x) => !add.some((a) => a.by === x.by)), ...add];
    merged.sort((a, b) => ROLE_ORDER.indexOf(a.by) - ROLE_ORDER.indexOf(b.by));
    items[existing] = { ...cur, signatures: merged };
  }
  return { ...structuredClone(input.passport), certificates: items };
}

/** The kin's half comes first: the words of the refusal when the gardener's hand is asked alone and the kin's half is owed, else null. The terminal calls this too. */
export const kinFirst = (plan, roles) => kinFirstWords(plan.pending, roles, 'exit');

/** `--sign`: signs only what `--check` printed. Every refusal is before the first signature. */
export async function issueSign(input, printed, signers, { roles = ROLE_ORDER } = {}) {
  const plan = issuePlan(input);
  if (plan.problems.length) throw new IssueRefusal(plan.problems[0].reason, plan.problems[0].detail, plan.problems);
  // 1. the hashes the check printed are the hashes this would sign
  for (const k of new Set([...Object.keys(plan.hashes), ...Object.keys(printed ?? {})]))
    if (printed?.[k] !== plan.hashes[k]) throw new IssueRefusal(R.CHANGED, `the ${k} hash is ${plan.hashes[k] ?? 'not one of this issue'}, the check printed ${printed?.[k] ?? 'none'}: a byte changed between the two, so nothing is signed`);
  const wantRoles = ROLE_ORDER.filter((r) => roles.includes(r));
  // 2. each hand is there, is the right one, and (the gardener's) is a person at a terminal
  const rootNeeded = plan.vouch && wantRoles.includes('kin') && !hasSigned(input, plan);
  const need = [...wantRoles.map((r) => [r, plan.statement[r].fingerprint]), ...(rootNeeded ? [['root', input.home.root.fingerprint]] : [])];
  for (const [r, fp] of need) {
    const s = signers?.[r];
    if (r === 'gardener' && s && s.hand !== true) throw new IssueRefusal(R.NO_HAND, "the gardener signs by hand at a terminal of his own; a seat's shell is not one, and nothing is signed");
    if (!s || typeof s.sign !== 'function' || s.fingerprint !== fp) throw new IssueRefusal(R.CUSTODY, `no custody for the ${r}'s key ${fp.slice(0, 12)}: ${s ? 'the signer holds another key' : 'no signer'}; nothing is signed`);
  }
  // the kin's half comes first (after the hand is the right one, as the terminal asks it): the same rule and the same sentence as the entry
  const early = kinFirst(plan, roles);
  if (early) throw new IssueRefusal(R.KIN_FIRST, early);
  // 3. sign, and hold each signature to its key before it is kept
  const sigs = {};
  const bytes = statementBytes(FORMATS.exit, rest(plan.statement));
  for (const r of wantRoles) {
    if (!plan.pending.includes(r)) continue;
    const sig = await signers[r].sign(bytes);
    if (!keyHolds(plan.statement[r]['public-key'], bytes, sig)) throw new IssueRefusal(R.SIGNATURE, `the ${r}'s signature does not hold under the key the exit names`);
    sigs[r] = sig;
  }
  if (rootNeeded) {
    const vb = statementBytes(FORMATS.vouch, plan.vouch.body);
    const sig = await signers.root.sign(vb);
    if (!keyHolds(input.home.root['public-key'], vb, sig)) throw new IssueRefusal(R.SIGNATURE, "the root's signature does not hold under the root key");
    sigs.vouch = { by: 'root', fingerprint: input.home.root.fingerprint, signature: sig };
  }
  const passport = draftPassport(input, plan, sigs);
  const after = passportProblems(passport).filter((p) => p.reason !== R.PENDING);
  if (after.length) throw new IssueRefusal(after[0].reason, after[0].detail, after);
  const ex = readPassport(passport).exits.find((x) => sha256(statementBytes(FORMATS.exit, rest(x.value.statement))) === plan.hashes.exit);
  const left = ROLE_ORDER.filter((r) => !(ex?.value.signatures ?? []).some((x) => x.by === r));
  return { passport, signed: wantRoles.filter((r) => sigs[r]), pending: left, hashes: plan.hashes };
}

/** Whether the vouch this plan rests on is already in the passport with the root's signature. */
function hasSigned(input, plan) {
  return readPassport(input.passport).vouches.some((v) => v.value.signature && sha256(statementBytes(FORMATS.vouch, v.value.body)) === plan.hashes.vouch);
}

/**
 * The home side (P4, `both`): the kin's row gains a `residences` entry { root, exit, residence, date }, and the ledger gets a record of what was issued.
 * `moves` leaves the next list and tombstones the body, which is batch 6: refused by name here, the row untouched.
 */
export function homeEffects(row, plan, dir) {
  if (!plan?.statement || !plan.hashes?.exit) throw new IssueRefusal(R.SHAPE, 'no plan to take effect: the check did not give an exit');
  if (row?.slug !== plan.kin) throw new IssueRefusal(R.NOT_LISTED, `the row is ${row?.slug}'s, the exit is ${plan.kin}'s`);
  const s = plan.statement;
  if (s.residence === 'moves') throw new IssueRefusal(R.MOVES_LATER, "`moves` takes the kin off the home's next list and tombstones the body: that is batch 6, and nothing is written");
  const entry = { root: s.to['root-fingerprint'], exit: plan.hashes.exit, residence: s.residence, date: s.date };
  const have = Array.isArray(row.residences) ? row.residences : [];
  const next = have.some((x) => x.exit === entry.exit) ? have : [...have, entry];
  return {
    row: { ...row, residences: next.map((x) => ({ ...x })) },
    record: {
      path: `${dir}/${plan.hashes.exit}.json`,
      json: {
        exit: plan.hashes.exit,
        consent: plan.hashes.consent,
        kin: s.kin.slug,
        to: { ...s.to },
        residence: s.residence,
        form: plan.vouch ? 'home' : 'origin',
        date: s.date,
      },
    },
  };
}
