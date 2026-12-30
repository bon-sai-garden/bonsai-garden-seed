// ---
// id: 01M6YQC9H02CM75347AXRH980J
// title: The passport's verbs, the impure half: a pot read into the issue's and the enter's plain data, the custody asked for the keys, the files written in the order the spec gives (spec-passport 0.2.3, §3.8)
// type: script
// tended-by: baisai
// created: 2026-11-09
// updated: 2026-12-19
// ---
//
// passport-verbs.mjs — what `keys.mjs passport consent|issue|enter` does with a pot. The rules are the pure modules' (passport-issue.mjs, passport-enter.mjs, passport-host.mjs); this file reads a
// pot into their plain data, asks custody for a key only at `--sign`, and writes what they return, in the spec's order. It holds no rule of its own.
//
//   consent  check|sign   the kin's yes (§3.2a): a statement signed by the kin's home key through the custody that holds it; it joins the kin's passport
//   issue    check|sign   steps 1 to 4 (§3.1): the vouch (the root), the exit (the kin and the gardener); at both signed, the home's books (homeEffects)
//   enter    check|sign   §3.4: the lineage first (incomingFiles, the mark), the entry (the kin and the host gardener), the link last (finishEntry)
//
// `check` reads and writes nothing. `sign` takes the hashes `check` printed (`expect`) and signs nothing if one differs. A function here that signs is handed `hex`, the master salt, already read by
// the caller from custody ONCE; it derives each key in memory and keeps none. The gardener's hand is `terminal.interactive`, and a seat's shell is not one.
// The ORIGIN is the exception: it is never handed `hex`. Its keys sign through the signing gate's `statement` verb (runtime, bonsai-gate.swift, passport part B), handed here as `ask`; the master
// salt never enters this process, and every signature the gate returns is verified under the key on file before it is written.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { P, readJson, jsonText, writeJson, readLocks, keyOnFile, keyOf, rootSalt, fpIndices } from './garden.mjs';
import { chars } from '../../bonsai-garden-mark/namespace.mjs';
import { signingKin, passportRel, passportAt as passportAtFor, CovenantRefusal } from './covenant.mjs';
import { signData, verifySignature } from '../../bonsai-garden-sign/lib/derive-key.mjs';
import { verifySidecarFile, verifySidecarFilePublished } from '../../bonsai-garden-sign/lib/verify.mjs';
import { potTrust } from '../../bonsai-garden-sign/lib/pot-keys.mjs';
import { newUlid } from '../../bonsai-garden-sign/lib/ulid-rule.mjs';
import * as I from './passport-issue.mjs';
import * as E from './passport-enter.mjs';
import { checkEntry, consentShape } from './passport-host.mjs';
import { TOO_DEEP, fingerprintOf, tooDeep } from './attestation.mjs';
import { PUBLISHED_VERIFY_URL } from '../../bonsai-garden-sign/lib/published-keys.mjs';
import { FORMATS, exitHash, readPassport, statementBytes, vouchHash } from './passport.mjs';
import { verifyRegisteredPackage } from './published-package.mjs';

export class VerbRefusal extends CovenantRefusal {}
const no = (m) => {
  throw new VerbRefusal(m);
};

export const INCOMING_DIR = 'ledger/passports/incoming';
export const ISSUED_DIR = 'ledger/passports/issued';
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const HEX32 = /^[0-9a-f]{32}$/;

/** `consent=ab…,exit=cd…` into { consent, exit }. A malformed list is a refusal: nothing is signed against a guess. */
export function parseExpect(text) {
  if (typeof text !== 'string' || !text) no('--sign takes --expect <name=hash,...>, the hashes --check printed; nothing signed');
  const out = {};
  for (const part of text.split(',')) {
    const [k, v, ...more] = part.split('=');
    if (!k || !/^[0-9a-f]{64}$/.test(v ?? '') || more.length) no(`--expect ${JSON.stringify(part)} is not name=<64 hex>; nothing signed`);
    out[k] = v;
  }
  return out;
}
export const expectText = (hashes) => Object.entries(hashes).map(([k, v]) => `${k}=${v}`).join(',');

// ── reading a pot ────────────────────────────────────────────────────────────────────────────────────

// ── the origin garden as a home (spec-passport §2.3) ──────────────────────────────────────────────────
// The origin has no root, and keeps what a planted garden keeps in its pot somewhere else: its keyring (the older shape: an identity salt and a signing salt per slug, no `identity_kanji_full`)
// and its bodies are in a tree beside the pot, which the caller names (`--origin-root`). `consent --check` and `issue --check` read it. Its keys sign only through the signing gate's `statement`
// verb (`originSigner` below): the caller hands `ask`, one question to the gate, and never `hex`. Both ends of the passport are the tree's: the plans READ the kin's passport from it
// (`passportOf(origin.root, …)`), and `consentSign` and `issueSignRun` WRITE it there (`putPassport(origin.root, …)`); the home's books (the registry row, the ledger) stay the pot's.

/** Said when the origin is asked to sign without the gate. */
export const ORIGIN_SIGN_REFUSAL =
  "this is the origin garden: its keys sign only through the signing gate's statement verb, and none was handed to this call; nothing signed";
/** Said when the origin is handed a master salt: the origin's is the gate's alone, and a call that holds one is not the origin's route. */
export const ORIGIN_HEX_REFUSAL = "this is the origin garden: its master salt is read by the signing gate and nothing else, and this call was handed one; nothing signed";
const KEYRING_FILE = 'locked-salts.json';

/**
 * Is this pot the origin garden's? Its pot.json says `role: "origin"` for the garden its garden.json names (a real id, not an empty one), and that garden has no root. A planted garden that has not
 * minted is not this, nor one that has begun to (a root public key or a custody tier with no root fingerprint yet: spec §2.3 gives the origin none of them). A garden WITH a root is asked first and never
 * has its pot.json read, so a pot.json that is damaged changes nothing for it; and a pot.json that cannot be read is no origin's.
 */
export function isOriginPot(pot, g) {
  if (g?.['root-fingerprint'] || g?.['root-public-key'] || (g?.['custody-tier'] ?? null) !== null) return false;
  let pj;
  try {
    pj = readJson(P.pot(pot));
  } catch {
    return false;
  }
  return pj?.role === 'origin' && typeof pj.garden === 'string' && pj.garden !== '' && pj.garden === g?.garden;
}

/** The origin's layout for this call: null when the pot is not the origin's; a refusal when it is and the tree is not named, or does not hold the keyring. */
export function originHomeOf(pot, g, flags) {
  if (!isOriginPot(pot, g)) return null;
  const given = flags?.['origin-root'];
  if (typeof given !== 'string' || !given) no('this pot is the origin garden: its bodies and its keyring are outside the pot, so name the tree that holds them with --origin-root <dir>; nothing done');
  const root = path.resolve(given);
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) no(`--origin-root ${given} is not a directory; nothing done`);
  const rel = g.keyring?.path ?? 'tools/keyring';
  if (typeof rel !== 'string' || !rel || path.isAbsolute(rel) || rel.split('/').includes('..'))
    no(`garden.json's keyring path (${JSON.stringify(rel)}) is not a path inside the origin's tree; nothing done`);
  // The keyring may keep a declared home of its own (Mori-shin, 2026-12-19, 01MA6TKC0X5N4WG8QX88TWN6CV): the bodies left for the pot, the keyring
  // stays where the signing gate reads it until its own move. --keyring-root names that tree; without it the keyring is read from --origin-root,
  // as before. Never guessed, never a sibling found by name: a home that is not named is the origin-root.
  const ringGiven = flags?.['keyring-root'];
  let ringRoot = root;
  let ringFlag = '--origin-root';
  if (ringGiven !== undefined) {
    if (typeof ringGiven !== 'string' || !ringGiven) no('--keyring-root names no tree; nothing done');
    ringRoot = path.resolve(ringGiven);
    ringFlag = '--keyring-root';
    if (!fs.existsSync(ringRoot) || !fs.statSync(ringRoot).isDirectory()) no(`--keyring-root ${ringGiven} is not a directory; nothing done`);
  }
  const keyring = path.join(ringRoot, rel, KEYRING_FILE);
  if (!fs.existsSync(keyring)) no(`the origin's keyring (${keyring}) is not there: ${ringFlag} names the tree that holds ${rel}/${KEYRING_FILE}; nothing done`);
  return { root, keyring };
}

/**
 * The origin's keyring, read for what the check uses: each slug's identity salt, and nothing else. The signing salts are dropped the moment the file is parsed, so the check side never holds one and
 * a call that is later allowed to sign has to ask the gate (a salt is never one master-hex away from a signature here). Nothing from the file is printed; a parse error says so without quoting it.
 */
export function originLocks(origin) {
  let ring;
  try {
    ring = JSON.parse(fs.readFileSync(origin.keyring, 'utf8'));
  } catch (e) {
    no(`the origin's keyring (${origin.keyring}) cannot be read${e?.code ? ` (${e.code})` : ' as JSON'}; nothing done`);
  }
  if (!ring || typeof ring !== 'object' || !ring.agents || typeof ring.agents !== 'object') no(`the origin's keyring (${origin.keyring}) holds no agents; nothing done`);
  return { agents: Object.fromEntries(Object.entries(ring.agents).map(([slug, a]) => [slug, { identity_salt: a?.identity_salt }])) };
}

/**
 * One slug's signing salt from the origin's keyring, read at the moment its signature is asked for and handed to the gate as `--signing-salt` (the salt names a key; the master that makes it one is
 * the gate's). Nothing else of the file is kept; a salt that is not one printable line is no salt.
 */
export function originSigningSalt(origin, slug) {
  let ring;
  try {
    ring = JSON.parse(fs.readFileSync(origin.keyring, 'utf8'));
  } catch (e) {
    no(`at --sign, the keyring of the origin (${origin.keyring}) does not read${e?.code ? `: ${e.code}` : ', not JSON'}; nothing signed`);
  }
  const s = ring?.agents?.[slug]?.signing_salt;
  if (typeof s !== 'string' || !/^[\x21-\x7e]{1,256}$/.test(s)) no(`the origin's keyring holds no signing salt for ${slug}; nothing signed`);
  return s;
}

/**
 * A signer for the issue (passport-issue.mjs: `{ fingerprint, sign(bytes) → base64, hand? }`) that is the signing gate's: `ask(args, stdin)` is one question to it and returns what it printed. The
 * gate decides the role from the key and asks the person for the gardener's (Touch ID or his password, with its own sentence); this side checks what comes back: one base64 signature that verifies
 * over exactly `bytes` under `entity`'s public key on file. Anything else is a refusal and nothing is written.
 */
export function originSigner(ask, origin, { slug, role, entity, hand }) {
  return {
    fingerprint: entity?.fingerprint,
    hand,
    sign: (bytes) => {
      if (!entity?.['public-key']) no(`${slug} has no key on file to check the gate's signature against; nothing signed`);
      const salt = originSigningSalt(origin, slug);
      let signature;
      try {
        signature = String(ask(['statement', '--role', role, '--signing-salt', salt], bytes)).trim();
      } catch (e) {
        no(`${String(e?.message ?? e).split('\n')[0]}; nothing written`);
      }
      const pub = Buffer.from(entity['public-key'], 'base64');
      if (!/^[A-Za-z0-9+/]{86}==$/.test(signature) || pub.length !== 32 || !verifySignature(pub.toString('hex'), bytes, signature))
        no(`the gate's ${role} signature for ${slug} does not verify under the key on file; nothing written`);
      return signature;
    },
  };
}

/**
 * The kin's signer for an entry on a kept key (§3.5) whose home is the origin (debt B2, 2026-12-19): the kept key is the origin's, so it signs through the gate's statement verb, as the
 * consent and the issue do, with the kin's signing salt read from the origin's keyring (`--origin-root`, `--keyring-root`) and the signature checked under the exit's key before it is used.
 * null when the kept home is not the origin's: its own custody signs, as before. The origin with no gate handed is refused; the home's master salt is never read for it.
 */
export function keptOriginSigner(kept, hg, flags, kin, ask) {
  const origin = originHomeOf(kept, hg, flags);
  if (!origin) return null;
  if (typeof ask !== 'function') no(ORIGIN_SIGN_REFUSAL);
  return originSigner(ask, origin, { slug: kin?.slug, role: 'kin', entity: kin });
}

/** The origin's guard at the top of a signing call: never a master salt, always the gate. */
function originRoute(ctx, hex, ask) {
  if (!ctx.origin) return false;
  if (hex !== null && hex !== undefined) no(ORIGIN_HEX_REFUSAL);
  if (typeof ask !== 'function') no(ORIGIN_SIGN_REFUSAL);
  return true;
}

/** The full ID an origin identity salt makes: the first four ten-bit groups of its sha256, as kanji (the identity search's own rule; that the pair comes first is the search's doing, not the reader's). */
export function originIdOf(identitySalt) {
  if (typeof identitySalt !== 'string' || !identitySalt) return null;
  return chars(fpIndices(sha256(Buffer.from(identitySalt, 'utf8')), 4));
}

/**
 * An origin kin as the statements carry them. The ID is the identity salt's own and `fp-attests` is as many of its first two kanji as the fingerprint renders; a key that renders none is no key of
 * that ID, and the kin is not on the list. The key is the pot's; a body that holds its own copy must hold the same bytes (two masters of one key are refused for the kin asked about and the gardener,
 * and left off the list for any other).
 */
function originEntity(pot, l, on, slug, origin, strict) {
  if (!on || typeof l?.identity_salt !== 'string' || !l.identity_salt) return null;
  const body = path.join(origin.root, 'agents', slug, 'identity', `${slug}-public-key.bin`);
  if (fs.existsSync(body) && !fs.readFileSync(body).equals(on.raw)) {
    if (strict) no(`${slug}'s public key in the pot and in the origin's body differ: two masters of one key; nothing done`);
    return null;
  }
  const id = [...originIdOf(l.identity_salt)];
  const renders = (n) => chars(fpIndices(on.fingerprint, n));
  const attests = renders(2) === id.slice(0, 2).join('') ? 2 : renders(1) === id[0] ? 1 : 0;
  if (!attests) return null;
  return { slug, id: id.join(''), fingerprint: on.fingerprint, 'public-key': on.raw.toString('base64'), 'fp-attests': attests };
}

/** An entity as the statements carry it, from the pot's locks and the key on file (the origin's: from its keyring and its tree, `origin`). */
function entityIn(pot, locks, slug, origin = null, strict = true) {
  const l = locks.agents?.[slug];
  const on = keyOnFile(pot, slug);
  if (origin) return originEntity(pot, l, on, slug, origin, strict);
  if (!l?.identity_kanji_full || !on) return null;
  return { slug, id: l.identity_kanji_full, fingerprint: on.fingerprint, 'public-key': on.raw.toString('base64'), 'fp-attests': l.fp_attests };
}

/** The home as the issue reads it. The list is the kin of this garden with a body of their own and a key on file; a kin with no ID yet is simply not on it. For the origin, the bodies are the tree's and `focus` names the kin the call is about. */
export function homeOf(pot, g, reg, locks, origin = null, focus = []) {
  const entity = (slug) => entityIn(pot, locks, slug, origin, slug === g.gardener || focus.includes(slug));
  const gardener = entity(g.gardener);
  if (!gardener) no(`the gardener ${g.gardener} has no ID or no key on file in this pot; nothing done`);
  const list = [];
  for (const a of signingKin(reg, g, origin ? origin.root : pot)) {
    const e = entity(a.slug);
    if (e) list.push({ ...e, ...(a.name ? { name: a.name } : {}), ...(a.kanji ? { kanji: a.kanji } : {}) });
  }
  return {
    name: g.name,
    ulid: g.garden,
    namespace: g.namespace?.kanji ?? null,
    root: g['root-fingerprint'] ? { fingerprint: g['root-fingerprint'], 'public-key': g['root-public-key'] } : null,
    'custody-tier': g['custody-tier'] ?? null,
    'lab-preview': g['lab-preview'] === true,
    gardener,
    list,
  };
}

/**
 * Where a pot keeps a kin's passport. A body that is a sealed package (a MANIFEST.json at its root) is never written into: its passport at a host is the ledger's accepted
 * passport, `ledger/passports/incoming/<slug>/passport.json`, the one `seal-staged --check` and `certificate verify` read (arrival rehearsal F11, with F3; 22 Dec 2026).
 * Any other body keeps its passport in `identity/passport.json` as before.
 */
export const passportAt = (pot, slug) => passportAtFor(pot, { slug }); // one place for it: covenant's

const passportOf = (pot, slug) => {
  const f = path.join(pot, passportAt(pot, slug));
  const p = readJson(f);
  if (!p) return { format: FORMATS.passport, slug, certificates: [] };
  if (p.format !== FORMATS.passport || p.slug !== slug || !Array.isArray(p.certificates)) no(`${path.relative(pot, f)} is not ${slug}'s passport; nothing done`);
  return p;
};
const putPassport = (pot, slug, passport) => {
  const rel = passportAt(pot, slug);
  fs.mkdirSync(path.dirname(path.join(pot, rel)), { recursive: true });
  writeJson(path.join(pot, rel), passport);
  return rel;
};

const readText = (file, what) => {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return no(`${what} (${file}) cannot be read; nothing done`);
  }
};

/** The kin's covenant certificate that rides if the gardener lets it: the current one for this garden in the kin's own passport. */
const certificateOf = (passport, g) => [...passport.certificates].reverse().find((c) => c?.statement?.format === 'bonsai-garden-certificate/1' && c.statement.garden === g.garden) ?? null;

const show = (lines, say) => lines.forEach((l) => say(l));

/** What a screen of `--check` says, in the order of the spec's six lines (§3.7): facts, never a verdict. */
export function screenLines(shown, extra = []) {
  if (!shown) return ['  (nothing to show: the plan stops before it has an exit)'];
  // spec §3.7 line 2: the home by its root and, in the origin form (it has none), "the origin garden's published keys", in those words. The words follow the root the exit names, not the form it claims:
  // an exit that says origin and names a root is half-formed (the check lists it), and its screen shows the root it names.
  const root = shown.home?.['root-fingerprint'];
  const behind = root ? `root ${root}` : shown.form === 'origin' ? "(no root: the origin garden's published keys)" : 'root none';
  const out = [`  form       ${shown.form}, residence ${shown.residence}`, `  home       ${shown.home?.namespace ?? '?'}  ${behind}`];
  out.push(`  kin        ${shown.kin?.slug}  ${shown.kin?.id}  ${shown.kin?.fingerprint}`);
  if (shown.slugs) out.push(`  slugs      home ${shown.slugs.home}, here ${shown.slugs.host}`);
  out.push(`  gardener   ${shown.gardener?.slug}  ${shown.gardener?.id}  ${shown.gardener?.fingerprint}`);
  if (shown.to) out.push(`  to         ${shown.to.name}  root ${shown.to['root-fingerprint']}${shown.to.sameNameAsHome ? '  (THIS GARDEN HAS YOUR OWN NAME; the root is another)' : ''}`);
  if (shown.consent) out.push(`  the yes    account ${shown.consent.account?.slice(0, 12)}  ${shown.consent.date}${shown.consent.hostSlug ? `  host slug ${shown.consent.hostSlug}` : ''}`);
  if (shown.keptKey !== undefined) out.push(`  key        ${shown.keptKey ? `the same key as ${shown.sameKeyAs?.namespace}'s ${shown.sameKeyAs?.slug} (${shown.sameKeyAs?.fingerprint})` : 'a key of this garden'}`);
  if (shown.anchor !== undefined) out.push(`  anchor     ${shown.anchor}`);
  if (shown.lineage !== undefined) out.push(`  lineage    ${shown.lineage}`);
  if (shown.alsoLivesIn) out.push(`  also lives in ${shown.alsoLivesIn}`);
  out.push(`  signed     ${(shown.signed ?? []).join(', ') || 'no one yet'}`);
  return [...out, ...extra];
}

// ── the kin's yes ────────────────────────────────────────────────────────────────────────────────────

/** The consent statement `flags` ask for, unsigned, with its hash. */
export function consentPlan(pot, { g, reg, locks, date, origin = null }, flags) {
  const home = homeOf(pot, g, reg, locks, origin, [flags.kin]);
  const kin = home.list.find((e) => e.slug === flags.kin);
  if (!kin) no(`${flags.kin} is not on this home's list of kin; only a kin who is on it can say yes; nothing done`);
  for (const k of ['to', 'to-root', 'residence', 'account', 'words']) if (!flags[k]) no(`passport consent needs --${k}; nothing done`);
  if (!HEX32.test(flags['to-root'])) no('--to-root is not 32 lowercase hex; nothing done');
  const suitcase = flags.suitcase ? sha256(Buffer.from(readText(flags.suitcase, 'the suitcase'), 'utf8')) : null;
  const statement = {
    format: I.FORMAT_CONSENT,
    kin: { slug: kin.slug, id: kin.id, fingerprint: kin.fingerprint, 'public-key': kin['public-key'], 'fp-attests': kin['fp-attests'] },
    to: { name: flags.to, 'root-fingerprint': flags['to-root'] },
    residence: flags.residence,
    ...(flags['host-slug'] ? { 'host-slug': flags['host-slug'] } : {}),
    ...(suitcase ? { suitcase } : {}),
    account: sha256(fs.readFileSync(flags.account)),
    words: flags.words,
    date,
  };
  const item = { statement, signatures: [] };
  // the host's rows on a consent (one set, passport-host.mjs): its shape, asked here before the kin's signature is made
  const problems = consentShape(item, 'the consent');
  return { kin, statement, item, hash: problems.length ? null : I.consentHash(item), problems, passport: passportOf(origin ? origin.root : pot, kin.slug) };
}

/** The refusal's words when the hash the check printed is not the one this would sign (the terminal asks this before custody, and `consentSign` asks it again), else null. */
export function consentChanged(plan, expect) {
  return expect?.consent !== plan.hash ? `the consent hash is ${plan.hash}, the check printed ${expect?.consent ?? 'none'}: a byte changed between the two, so nothing is signed` : null;
}

/** The same for an exit or an entry: every hash the plan prints must be the one the check printed, and none more. → words or null. The terminal asks this before the screen is shown (S1). */
export function expectChanged(hashes, expect) {
  for (const k of new Set([...Object.keys(hashes ?? {}), ...Object.keys(expect ?? {})]))
    if (expect?.[k] !== hashes?.[k]) return `the ${k} hash is ${hashes?.[k] ?? 'not one of these'}, the check printed ${expect?.[k] ?? 'none'}: a byte changed between the two, so nothing is signed`;
  return null;
}

/** Sign the yes with the kin's key and add it to the kin's passport. `expect.consent` is the hash `--check` printed. */
export function consentSign(pot, ctx, flags, expect, hex, { ask } = {}) {
  const viaGate = originRoute(ctx, hex, ask);
  const plan = consentPlan(pot, ctx, flags);
  if (plan.problems.length) no(`${plan.problems[0].reason}: ${plan.problems[0].detail}; nothing signed`);
  const changed = consentChanged(plan, expect);
  if (changed) no(changed);
  const salt = viaGate ? null : ctx.locks.agents[plan.kin.slug]?.signing_salt;
  if (!viaGate && (!salt || keyOf(hex, salt).b64 !== plan.kin['public-key'])) no(`the key on file for ${plan.kin.slug} does not derive from this garden's salt; nothing signed`);
  const held = plan.passport.certificates.find((c) => c?.statement?.format === I.FORMAT_CONSENT && I.consentHash(c) === plan.hash);
  if (held?.signatures?.some((s) => s.by === 'kin')) return { wrote: false, hash: plan.hash };
  const bytes = I.consentBytes(plan.statement);
  const signature = viaGate
    ? originSigner(ask, ctx.origin, { slug: plan.kin.slug, role: 'kin', entity: plan.kin }).sign(bytes)
    : signData(hex, salt, bytes).toString('base64');
  const item = { statement: plan.statement, signatures: [{ by: 'kin', fingerprint: plan.kin.fingerprint, signature }] };
  const certificates = [...plan.passport.certificates.filter((c) => c !== held), item];
  const home = viaGate ? ctx.origin.root : pot;
  putPassport(home, plan.kin.slug, { ...plan.passport, certificates });
  return { wrote: true, hash: plan.hash, rel: passportRel({ slug: plan.kin.slug }), root: home };
}

// ── the issue, at home ───────────────────────────────────────────────────────────────────────────────

/** The issue's input for `flags`, read from the pot. The consent is the kin's: the one named by `--consent`, or the only one the passport holds that no exit names yet. */
export function issueInput(pot, { g, reg, locks, date, origin = null }, flags) {
  const home = homeOf(pot, g, reg, locks, origin, [flags.kin]);
  if (!flags.kin) no('passport issue needs --kin; nothing done');
  const passport = passportOf(origin ? origin.root : pot, flags.kin);
  const named = new Set(readPassport(passport).exits.map((x) => x.value.statement.consent));
  // the yes for THIS crossing: the terms are the flags'; of several, the ones no exit names yet (a kin who says yes again signs a new statement)
  const terms = (c) => c.statement.to?.name === flags.to && c.statement.to?.['root-fingerprint'] === flags['to-root'] && c.statement.residence === flags.residence;
  let consents = passport.certificates.filter((c) => c?.statement?.format === I.FORMAT_CONSENT && (flags.consent || terms(c)));
  if (flags.consent) consents = consents.filter((c) => I.consentHash(c).startsWith(flags.consent));
  else if (consents.length > 1) consents = consents.filter((c) => !named.has(I.consentHash(c)));
  if (consents.length > 1) no(`${flags.kin}'s passport holds ${consents.length} yeses for this crossing; say which with --consent <hash>; nothing done`);
  const consent = consents[0] ?? null;
  const suitcase = flags.suitcase ? { text: readText(flags.suitcase, 'the suitcase') } : null;
  return {
    home,
    kin: flags.kin,
    to: { name: flags.to, 'root-fingerprint': flags['to-root'] },
    residence: flags.residence,
    suitcase,
    certificate: flags.certificate ? certificateOf(passport, g) : null,
    consent,
    passport,
    date,
  };
}

export function issueCheck(pot, ctx, flags) {
  const input = issueInput(pot, ctx, flags);
  const plan = I.issuePlan(input);
  return { input, plan, screen: screenLines(plan.shown) };
}

/**
 * `--sign`. `roles` is who signs in this call; the root signs the vouch with the kin's half through the same custody read. The gardener's hand is `hand`: the caller says whether a person is at
 * a terminal of his own. At both signed, the home's books take the exit (`homeEffects`); a re-run with nothing left to sign repairs the books (F3).
 */
export async function issueSignRun(pot, ctx, flags, expect, { roles, hex, hand, ask }) {
  const viaGate = originRoute(ctx, hex, ask);
  const input = issueInput(pot, ctx, flags);
  const { g, locks } = ctx;
  const mk = (slug, salt, fingerprint, extra = {}) => ({
    fingerprint,
    hand: extra.hand,
    sign: (bytes) => {
      if (!salt) no(`custody: ${slug} has no signing salt in this pot; nothing signed`);
      return signData(hex, salt, bytes).toString('base64');
    },
  });
  const kinEntity = input.home.list.find((e) => e.slug === flags.kin);
  // the origin has no root, so no vouch: its two hands are the gate's, the kin's key and the gardener's (the gate asks the person for his)
  const signers = viaGate
    ? {
        kin: originSigner(ask, ctx.origin, { slug: flags.kin, role: 'kin', entity: kinEntity }),
        gardener: originSigner(ask, ctx.origin, { slug: g.gardener, role: 'gardener', entity: input.home.gardener, hand }),
      }
    : {
        kin: mk(flags.kin, locks.agents[flags.kin]?.signing_salt, kinEntity?.fingerprint),
        gardener: mk(g.gardener, locks.agents[g.gardener]?.signing_salt, input.home.gardener.fingerprint, { hand }),
        root: input.home.root ? mk('root', rootSalt(g.garden), input.home.root.fingerprint) : undefined,
      };
  let result;
  try {
    result = await I.issueSign(input, expect, signers, { roles });
  } catch (e) {
    if (e instanceof I.IssueRefusal) no(`${e.reason}: ${e.detail}`);
    throw e;
  }
  const home = viaGate ? ctx.origin.root : pot;
  putPassport(home, flags.kin, result.passport);
  const plan = I.issuePlan({ ...input, passport: result.passport });
  const out = { ...result, plan, rel: passportRel({ slug: flags.kin }), root: home, books: null };
  if (!result.pending.length) out.books = writeBooks(pot, ctx, flags.kin, plan);
  return out;
}

/** The home's books (P4): the row gains `residences`, the ledger its record. A failure after the exit is signed is said loudly, with the exit's hash (F3). */
function writeBooks(pot, { reg }, slug, plan) {
  const i = reg.agents.findIndex((a) => a.slug === slug);
  const row = reg.agents[i];
  try {
    const eff = I.homeEffects(row, plan, ISSUED_DIR);
    reg.agents[i] = eff.row;
    writeJson(P.registry(pot), reg);
    const rec = path.join(pot, eff.record.path);
    fs.mkdirSync(path.dirname(rec), { recursive: true });
    fs.writeFileSync(rec, jsonText(eff.record.json));
    return { paths: ['agents/registry.json', eff.record.path] };
  } catch (e) {
    return { failed: `the exit ${plan.hashes.exit} is signed and in ${slug}'s passport, and the home's books did not take it (${e.message}); run the same --sign again, which writes the books and signs nothing twice` };
  }
}

// ── the enter, at the host ───────────────────────────────────────────────────────────────────────────

/** The host as the enter reads it. */
export function hostOf(pot, g, reg, locks) {
  const gardener = entityIn(pot, locks, g.gardener);
  if (!gardener) no(`the gardener ${g.gardener} has no ID or no key on file in this pot; nothing done`);
  return {
    name: g.name,
    namespace: g.namespace?.kanji ?? null,
    root: g['root-fingerprint'] ? { fingerprint: g['root-fingerprint'], 'public-key': g['root-public-key'] } : null,
    gardener,
    registry: (reg.agents ?? []).filter((a) => !a.origin).map((a) => ({ slug: a.slug, ...(a.kanji ? { id: a.kanji } : {}), fingerprint: a.fingerprint, ...(a['carried-from'] ? { 'carried-from': a['carried-from'] } : {}), ...(a.incoming ? { incoming: a.incoming } : {}) })),
  };
}

const RECORD_CAP = 1024 * 1024;

/**
 * One record of a package, read as a stranger's file (Mori-shin, F4 S5): a regular file only (a link to a file of this host's is not read), within a size, and only if its text survives a
 * UTF-8 round trip (else the copy would not be byte for byte and the seal would no longer hold on it). → { text } or { text: null, why }.
 */
function recordOf(dir, name) {
  const f = path.join(dir, name);
  let st;
  try {
    st = fs.lstatSync(f);
  } catch {
    return { text: null };
  }
  if (!st.isFile()) return { text: null, why: `${name} is not a regular file (a link or a folder is not read)` };
  if (st.size > RECORD_CAP) return { text: null, why: `${name} is over ${RECORD_CAP} bytes` };
  const buf = fs.readFileSync(f);
  const text = buf.toString('utf8');
  if (!Buffer.from(text, 'utf8').equals(buf)) return { text: null, why: `${name} is not valid UTF-8: it would not be copied byte for byte` };
  return { text };
}

/**
 * The package a kin arrives with: attestation.md and lineage.md, each with its seal beside it. The reading of the attestation's seal is NOT made here: it needs an anchor the host holds
 * for a reason other than the package (F4-1), and the terminal makes it (`attestationReadings`, async) and hands it in as `readings`. Three states: verified, unverified (with the verifier's
 * status), not checked (with the reason). With no reading handed in, the state is `not checked`, never `unverified`.
 */
/**
 * Where a package keeps its lineage. The builder places a bunshin's attestation at `identity/bunshin-attestation.md` and a lineage record at `references/lineage.md` (spec-passport
 * §3.4: "as the package carries them"); a hand-made package may hold them at its root. The builder's place wins when both exist, since the move-in check (`checkCarriedLineage`)
 * compares the pot's copy with `identity/bunshin-attestation.md`, and the two readers must read the same file (arrival rehearsal F8, 22 Dec 2026).
 */
export const ATTESTATION_AT = ['identity/bunshin-attestation.md', 'attestation.md'];
export const LINEAGE_AT = ['references/lineage.md', 'lineage.md'];
const sealOf = (rel) => path.posix.join(path.posix.dirname(rel), `.${path.posix.basename(rel)}.bonsaisig`);
function firstPresent(dir, rels) {
  for (const rel of rels) {
    try {
      fs.lstatSync(path.join(dir, rel));
      return rel;
    } catch {}
  }
  return rels[rels.length - 1];
}

export function packageOf(dir, readings = {}) {
  if (!dir) return { attestation: null, lineage: null };
  const unreadable = [];
  const read = (name) => {
    const r = recordOf(dir, name);
    if (r.why) unreadable.push({ name, why: r.why });
    return r.text;
  };
  const seal = (rel) => read(sealOf(rel));
  const att = firstPresent(dir, ATTESTATION_AT);
  const lin = firstPresent(dir, LINEAGE_AT);
  const pkg = { attestation: read(att), attestationSeal: seal(att) ?? undefined, lineage: read(lin), lineageSeal: seal(lin) ?? undefined, reading: {} };
  if (unreadable.length) pkg.unreadable = unreadable;
  if (pkg.attestation) {
    const r = readings?.attestation ?? { state: 'not checked', reason: 'no check was run' };
    const who = r.signer ? `by ${r.signer}${r.role ? ` (${r.role})` : ''} · ` : '';
    pkg.reading.attestation = ['verified', 'held', 'unverified'].includes(r.state) ? r.state : 'not checked';
    pkg.reading.attestationDetail =
      r.state === 'verified' ? `${who}${r.anchor}` : r.state === 'held' ? `${who}${r.anchor}: a rehearsal; nobody outside has checked it` : r.state === 'unverified' ? r.status : r.reason ?? 'no check was run';
  }
  return pkg;
}

/**
 * The attestation's seal against an anchor the host holds for a reason other than the package: the published keys (the default), this host pot's own keys (a declared rehearsal, or a pot
 * the gardener pinned), or a garden root the host gardener pins (`--attest-keys garden --attest-root <dir>`). The package's own say-so is never an anchor. FOUR states (Mori-shin, re-read):
 *   verified     a key the published keys or the pinned root hold sealed these bytes;
 *   held         the host pot's own keys said yes: a rehearsal's word, nobody outside has checked it. Decided by the ANCHOR the terminal used, never by the status word (the library says `ok`
 *                for a pot; `pot-ok` is the CLI's word and is set here). A reading, not a refusal, and never counted as verified;
 *   unverified   the verifier ran and said no (its status), or the seal is about another kin;
 *   not checked  the verifier did not run, could not ask, or the text names no kin to read (the reason).
 * `kin` is the entering kin's fingerprint in the exit (the attestation's `child_fingerprint` is the home key). The reading carries the signer and the role.
 */
export async function attestationReadings(dir, { anchor = 'published', hostPot = null, root = null, kin = null, deps = {} } = {}) {
  const att = dir ? firstPresent(dir, ATTESTATION_AT) : null;
  const file = att ? path.join(dir, att) : null;
  const text = file ? recordOf(dir, att).text : null;
  if (!file || !text) return {};
  const nc = (reason) => ({ attestation: { state: 'not checked', reason } });
  // the seal is read as the pot will copy it: a link is not read through, or the screen would speak of a seal that is not coming (R3)
  const seal = recordOf(dir, sealOf(att));
  if (seal.why) return nc(`the seal is not a regular file (${seal.why})`);
  const verify = deps.verifySidecarFile ?? verifySidecarFile;
  const published = deps.verifySidecarFilePublished ?? verifySidecarFilePublished;
  try {
    let v;
    let name;
    if (anchor === 'published') {
      v = await published(file);
      name = 'the published keys';
    } else if (anchor === 'pot') {
      if (!hostPot) return nc('the host pot was not named for the check');
      v = verify(file, { pot: potTrust(hostPot) });
      name = "this host pot's own keys";
    } else if (anchor === 'garden') {
      if (!root) return nc('no garden root was pinned (--attest-root)');
      v = verify(file, { root: path.resolve(root) });
      name = `the gardener's pin (${path.resolve(root)})`;
    } else return nc(`${anchor} is no anchor (published, pot or garden)`);
    // could not ask is not was told no (R4)
    if (['keys-unreachable', 'answer-malformed', 'answer-unsigned'].includes(v.status)) return nc(`${v.status}${v.reason ? `: ${v.reason}` : ''}`);
    const yes = v.status === 'ok' && v.accepted !== false;
    if (!yes) return { attestation: { state: 'unverified', anchor: name, status: v.status } };
    // about whom (R2): the block names the child by the child's home fingerprint; the entering kin must be that child
    const about = childOf(text);
    if (about.why) return nc(about.why);
    if (!kin) return nc('the entering kin was not named for the check');
    if (about.fingerprint !== kin) return { attestation: { state: 'unverified', anchor: name, status: `attests ${about.slug ?? about.fingerprint.slice(0, 12)}, not this kin` } };
    const by = { signer: v.meta?.signer, role: v.meta?.role };
    return { attestation: anchor === 'pot' ? { state: 'held', anchor: name, status: 'pot-ok', ...by } : { state: 'verified', anchor: name, status: v.status, ...by } };
  } catch (e) {
    return nc(String(e?.message ?? e));
  }
}

/** The child an attestation names, from its block: strict one-line reads of `child_fingerprint:` (32 hex) and `child:`; none or two is not read (a format this does not know is `not checked`). */
function childOf(text) {
  const fps = [...text.matchAll(/^[ \t]*child_fingerprint:[ \t]*([0-9a-f]{32})[ \t]*$/gm)].map((m) => m[1]);
  if (fps.length !== 1) return { why: fps.length ? 'the attestation names more than one child_fingerprint' : 'the attestation names no child_fingerprint block to read: about whom it speaks is not known' };
  const slug = [...text.matchAll(/^[ \t]*child:[ \t]*([a-z0-9][a-z0-9-]{0,62})[ \t]*$/gm)].map((m) => m[1]);
  return { fingerprint: fps[0], slug: slug.length === 1 ? slug[0] : null };
}

/** The entering kin's fingerprint in the exit the passport file holds (the named one, or the only one): what an attestation's child is read against. null when it cannot be told. */
export function exitKinFingerprint(passportFile, exit = null) {
  try {
    const read = readPassport(JSON.parse(fs.readFileSync(passportFile, 'utf8')));
    const x = exit ? read.exits.find((e) => exitHash(e.value) === exit) : read.exits.length === 1 ? read.exits[0] : null;
    return x?.value.statement.kin?.fingerprint ?? null;
  } catch {
    return null;
  }
}

// ── one body, one passport (Mori-shin, 2026-12-19, 01MA76M7M6B50JK25BTYZ2JP2A §1) ──────────────────────────────────────
// At a host the body's own passport is the base, whenever it exists: what the kin carried is added to it, each item once, and the entry after. Nothing the
// host's file held is ever dropped, and a write that would drop an item or a signature on one is refused by name, before anything is written.

/** One key per passport item: a statement by its format and canonical bytes, a vouch by its hash, anything else by its exact text. */
function itemKey(item) {
  try {
    if (item?.statement && typeof item.statement.format === 'string') {
      const { format, ...body } = item.statement;
      return `s:${crypto.createHash('sha256').update(statementBytes(format, body)).digest('hex')}`;
    }
    if (item?.format === FORMATS.vouch) return `v:${vouchHash(item)}`;
  } catch {
    // no canonical form: keyed by its text below, so it is still kept and still compared
  }
  return `x:${crypto.createHash('sha256').update(jsonText(item)).digest('hex')}`;
}
/** An item's signatures as name → text: a statement's list by `by`, a certificate's object by its key, a vouch's one by `vouch`. */
function sigsOf(item) {
  const out = new Map();
  if (Array.isArray(item?.signatures)) for (const x of item.signatures) out.set(`by:${x?.by}`, jsonText(x));
  else if (item?.signatures && typeof item.signatures === 'object') for (const [k, v] of Object.entries(item.signatures)) out.set(`key:${k}`, jsonText(v));
  if (item?.signature !== undefined) out.set('vouch', jsonText(item.signature));
  return out;
}
/** The host's own passport with what the kin carried added: each carried item once, by its key; an exit or an entry both hold keeps the host's signatures and gains a carried signature only for a role it lacks (the draft is then read, so a carried signature that does not verify is a refusal); any other held item stays as the host holds it. */
export function mergeCarried(own, carried) {
  const items = structuredClone(own.certificates);
  const at = new Map(items.map((it, i) => [itemKey(it), i]));
  for (const c of carried?.certificates ?? []) {
    const k = itemKey(c);
    if (!at.has(k)) {
      at.set(k, items.length);
      items.push(structuredClone(c));
      continue;
    }
    const i = at.get(k);
    // a carried signature is taken only into what the reader verifies (an exit, an entry): every other held item stays as the host holds it
    const fmt = items[i]?.statement?.format;
    if ((fmt === FORMATS.exit || fmt === FORMATS.entry) && Array.isArray(items[i]?.signatures) && Array.isArray(c?.signatures)) {
      const add = c.signatures.filter((x) => !items[i].signatures.some((h) => h?.by === x?.by));
      if (add.length) items[i] = { ...items[i], signatures: [...items[i].signatures, ...structuredClone(add)] };
    }
  }
  return { ...structuredClone(own), certificates: items };
}
/** The words of the refusal when `next` would drop an item `held` holds, or a signature on one; null when every one is still there, byte for byte. */
export function droppedFrom(held, next) {
  const there = new Map((next?.certificates ?? []).map((it) => [itemKey(it), it]));
  for (const [i, it] of (held?.certificates ?? []).entries()) {
    const n = there.get(itemKey(it));
    const what = it?.statement?.format ?? it?.format ?? 'an item';
    if (!n) return `the write would drop certificates[${i}] (${what}) of the passport this host holds for the body: one body has one passport, and an entry is added beside what it holds, never in place of it`;
    const ns = sigsOf(n);
    for (const [k, v] of sigsOf(it)) if (ns.get(k) !== v) return `the write would drop or change a signature (${k}) on certificates[${i}] (${what}) of the passport this host holds for the body`;
  }
  return null;
}

export function enterInput(pot, { g, reg, locks, date }, flags, { keptFrom = null, readings = {}, published = [] } = {}) {
  const host = hostOf(pot, g, reg, locks);
  if (!flags.passport) no('passport enter needs --passport <the file the kin arrived with>; nothing done');
  let passport = JSON.parse(readText(flags.passport, 'the passport'));
  let read = readPassport(passport);
  const named = flags.exit ? read.exits.find((x) => exitHash(x.value) === flags.exit) : read.exits.length === 1 ? read.exits[0] : null;
  const exitKin = named?.value.statement.kin;
  // the passport this host already keeps for the kin, once it holds the same exit, is where the signatures accumulate (the kin's half, then the host gardener's)
  // the slug at this host: the one given, else the one the kin chose in the consent the exit names (`host-slug`, R-red 8), else the exit's own
  const consentHash = named?.value.statement.consent;
  const chosen = consentHash ? passport.certificates?.find((i) => i?.statement?.format === I.FORMAT_CONSENT && I.consentHash(i) === consentHash)?.statement?.['host-slug'] : undefined;
  const slugOf = flags.slug ?? chosen ?? exitKin?.slug;
  // the host's own passport for the slug is the base whenever it exists (one body, one passport); what the kin carried is added to it, each item once
  if (slugOf && fs.existsSync(path.join(pot, passportAt(pot, slugOf)))) {
    passport = mergeCarried(passportOf(pot, slugOf), passport);
    read = readPassport(passport);
  }
  let kin = null;
  if (keptFrom) kin = exitKin ? { ...exitKin } : null; // a kept key is the exit's whole (§3.5)
  else {
    const slug = slugOf;
    kin = slug ? entityIn(pot, locks, slug) : null;
    if (!kin) no(`${slug ?? 'the kin'} has no ID or no key of their own in this pot: derive a key for the slug first, or enter with the kept key (--home-pot); nothing done`);
  }
  if (!kin) no('no exit in the passport, or none named among several; nothing done');
  return { host, passport, kin, ...(flags.exit ? { exit: flags.exit } : {}), package: packageOf(flags.package, readings), anchors: anchorsFor(flags, published), date, deps: { checkEntry: hostChecks } };
}
/** The host's checks (passport-host.mjs) as the enter takes them: its `refusals` are the enter's `problems`, the anchor word is its own. */
export const hostChecks = (passport, input) => {
  const r = checkEntry(passport, input);
  return { problems: r.refusals ?? [], anchor: r.anchor ?? null, exit: r.exit ?? null };
};
/**
 * The anchors a host is handed (passport-host.mjs): the home form's `--pin-root`, and the origin form's two routes (spec §2.3), the host gardener's `--pins <slug>=<32 hex>,<slug>=<32 hex>`
 * and the published keys the caller got (`publishedKeysFor`, `--published-keys`). A `--pins` that is not a list of slug=32-hex with each slug once is refused here, before anything is read.
 * Both keys by one route is the host's rule, and a half is `not anchored`; this builds the inputs and decides nothing.
 */
export function anchorsFor(flags, published = []) {
  const out = {};
  if (flags['pin-root']) out.pinnedRoot = flags['pin-root'];
  if (flags.pins !== undefined) {
    const pins = {};
    for (const part of String(flags.pins).split(',')) {
      const [slug, fp, ...more] = part.split('=');
      if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug) || !HEX32.test(fp ?? '') || more.length) no(`--pins ${JSON.stringify(part)} is not <slug>=<32 lowercase hex>; nothing done`);
      if (Object.hasOwn(pins, slug)) no(`--pins names ${slug} twice; nothing done`);
      pins[slug] = fp;
    }
    out.pins = pins;
  }
  if (published.length) out.published = published;
  return out;
}
const anchorsOf = anchorsFor;

/** The site's key route, by fingerprint, one key at a time (`GET /keys/<fp>.hex`: the raw key as 64 hex and a newline). Built from the published verify address, so there is one address in the code. */
export const PUBLISHED_KEYS_BASE = new URL('/keys/', PUBLISHED_VERIFY_URL).href;

/**
 * The published list for the origin form's anchor (spec §2.3): ask the site's key route once per fingerprint and take a key only when it hashes to the fingerprint asked. A refusal, a body that
 * is not a key, a key of another fingerprint or a dead network leaves the key off the list and says why in `notes`; nothing throws, since "not anchored" is a reading and not a refusal.
 * A fingerprint that is not 32 lowercase hex is never sent. Nothing of the exit goes out: the site is told one fingerprint, as /verify is.
 *   { list: [{ fingerprint, 'public-key' }], notes: [string] }
 */
export async function publishedKeysFor(fingerprints, { fetchImpl = fetch } = {}) {
  const list = [];
  const notes = [];
  for (const fp of [...new Set(fingerprints ?? [])]) {
    if (typeof fp !== 'string' || !HEX32.test(fp)) {
      notes.push(`${String(fp).slice(0, 12)} is not a fingerprint; not asked`);
      continue;
    }
    try {
      const resp = await fetchImpl(`${PUBLISHED_KEYS_BASE}${fp}.hex`, { method: 'GET', redirect: 'error', signal: AbortSignal.timeout(15000) });
      if (resp.status !== 200) {
        notes.push(`${fp.slice(0, 12)}: the published keys answered HTTP ${resp.status}`);
        continue;
      }
      const text = await resp.text();
      if (!/^[0-9a-f]{64}\n?$/.test(text)) {
        notes.push(`${fp.slice(0, 12)}: the answer is not a key (64 lowercase hex)`);
        continue;
      }
      const b64 = Buffer.from(text.trim(), 'hex').toString('base64');
      if (fingerprintOf(b64) !== fp) {
        notes.push(`${fp.slice(0, 12)}: the key the site gave does not hash to this fingerprint; not taken`);
        continue;
      }
      list.push({ fingerprint: fp, 'public-key': b64 });
    } catch (e) {
      notes.push(`${fp.slice(0, 12)}: cannot reach the published keys (${String(e?.message ?? e).split('\n')[0]})`);
    }
  }
  return { list, notes };
}

/** The fingerprints of the exit's two keys, the kin's and the gardener's (the named exit, or the only one): what the published route asks for. [] when it cannot be told. */
export function exitKeyFingerprints(passportFile, exit = null) {
  try {
    const read = readPassport(JSON.parse(fs.readFileSync(passportFile, 'utf8')));
    const x = exit ? read.exits.find((e) => exitHash(e.value) === exit) : read.exits.length === 1 ? read.exits[0] : null;
    return [x?.value.statement.kin?.fingerprint, x?.value.statement.gardener?.fingerprint].filter((f) => typeof f === 'string');
  } catch {
    return [];
  }
}

/** A note the enter leaves in the pot, under a header with a generated id, so the pot can seal it (arrival rehearsal F9, 22 Dec 2026). The id is generated, never typed. */
export const noteText = (title, slug, body) =>
  `---\nid: ${newUlid()}\ntitle: "${title}"\ntype: note\nabout: ${slug}\ncreated: ${new Date().toISOString().slice(0, 10)}\n---\n\n${body}`;

export function enterCheck(pot, ctx, flags, opts) {
  const input = enterInput(pot, ctx, flags, opts);
  const plan = E.enterPlan(input);
  return { input, plan, screen: screenLines(plan.shown) };
}

/**
 * `--sign`: the lineage first (the incoming files, then the mark), then the signatures, then, once both are there, the link, last. Each step is the pure module's; this writes what it returns.
 * `hands` = { kin: signer|undefined, gardener: signer|undefined }.
 */
/**
 * The host's row for a kin who keeps their key (§3.5), written by the enter and by nothing else (arrival rehearsal F10, 22 Dec 2026; the first such row was written by hand).
 * The key fields are the exit's whole, field for field (the identity rule): `kanji` (the ID), `fingerprint`, `fp-attests`. Only display fields come from the package's own
 * `identity/registry-entry.json`, which the builder writes and the manifest seals, and only once the whole package is verified under the published keys as the kin's own
 * (verifyRegisteredPackage, the check the host's startup runs): it is the arrival's word about themself, never a key source and never the host's word. The authority
 * fields are the host's (the security ruling of 22 Dec 2026): `guardian` and `principal` are null, `status` is the host's own for an arrival, `type` must be one of the
 * kin types. An entry that names another fingerprint or another slug is refused. A row of the host's that already holds this key under another slug is refused: one key,
 * one row. Nothing is written here; the caller writes the registry.
 */
const DISPLAY_FIELDS = ['name', 'pronouns', 'shintai', 'element', 'accent-rgba', 'mark-url', 'one-line', 'tagline'];
const KIN_TYPES = new Set(['sai', 'shin', 'scout-shin', 'companion-shin']);
export const ARRIVAL_STATUS = 'active';
export function keptRow(reg, slug, kin, pkgDir, { pot = null, verify = verifyRegisteredPackage } = {}) {
  if (!kin?.fingerprint || !kin?.id) no('the exit names no key and no ID for the kin; nothing written');
  const holder = (reg.agents ?? []).find((a) => a.fingerprint === kin.fingerprint && a.slug !== slug);
  if (holder) no(`slug-taken: this pot holds ${kin.fingerprint.slice(0, 8)} as ${holder.slug}; one key, one row; nothing written`);
  let entry = null;
  if (pkgDir) {
    // the package is read only as the verified whole, where the host keeps it: agents/<slug> of this pot, its manifest sealed by the kin under the published keys
    const at = `agents/${slug}`;
    if (!pot || path.resolve(pkgDir) !== path.join(path.resolve(pot), at))
      no(`--package ${pkgDir} is not the body at ${at} in this pot: the host reads a package only where it keeps it, verified; nothing written`);
    try {
      verify(pot, { slug, path: at, shintai: 'own', fingerprint: kin.fingerprint, 'carried-from': { fingerprint: kin.fingerprint } });
    } catch (e) {
      no(`the package at ${at} is not verified as ${slug}'s own (${String(e?.message ?? e).split('\n')[0]}); its entry is not read; nothing signed, nothing written`);
    }
    const f = path.join(pkgDir, 'identity', 'registry-entry.json');
    const r = readJson(f);
    if (tooDeep(r)) no(`${f}: ${TOO_DEEP}; nothing written`);
    const rows = Array.isArray(r?.agents) ? r.agents.filter((a) => a?.slug === kin.slug || a?.slug === slug) : [];
    if (r && rows.length !== 1) no(`${f} does not hold one row for ${slug}; nothing written`);
    entry = rows[0] ?? null;
    if (entry && entry.fingerprint !== kin.fingerprint) no(`the package's own entry names ${String(entry.fingerprint).slice(0, 8)}, the exit ${kin.fingerprint.slice(0, 8)}: the key is the exit's, and the two disagree; nothing written`);
  }
  if (!entry) no(`the kin's package carries no identity/registry-entry.json: enter with --package <the body> so the host's row can say who they are; nothing written`);
  if (!KIN_TYPES.has(entry.type)) no(`the package's own entry gives type ${JSON.stringify(entry.type)}: not a kin type (${[...KIN_TYPES].join(', ')}); nothing written`);
  const row = { slug };
  for (const k of DISPLAY_FIELDS) row[k] = entry[k] ?? null;
  row.type = entry.type;
  // the host's word, never the package's
  row.principal = null;
  row.guardian = null;
  row.status = ARRIVAL_STATUS;
  row.direction = null;
  // the parent lives in the lineage the pot keeps (ledger/passports/incoming/<slug>/lineage), not in the host's roster: a parent is a kin of the home
  row.parent = null;
  row.kanji = kin.id;
  row['kanji-chars'] = [...kin.id];
  row.fp8 = kin.fingerprint.slice(0, 8);
  row.fingerprint = kin.fingerprint;
  row['fp-attests'] = kin['fp-attests'] ?? null;
  row.path = `agents/${slug}`;
  return row;
}

export async function enterSignRun(pot, ctx, flags, expect, { roles, signers, opts }) {
  const input = enterInput(pot, ctx, flags, opts);
  // a kept-key arrival's row is built first, before anything is signed or written: it verifies the whole package, so a package that does not verify
  // is refused with nothing signed and no record in the pot (the security ruling of 22 Dec 2026; a refusal after the records were written left them)
  const pre = ctx.reg.agents.findIndex((a) => a.slug === input.kin.slug);
  const kept = pre < 0 && opts?.keptFrom ? keptRow(ctx.reg, input.kin.slug, input.kin, flags.package ? path.resolve(flags.package) : null, { pot, verify: opts?.verifyPackage }) : null;
  let result;
  try {
    result = await E.enterSign(input, expect, signers, { roles });
  } catch (e) {
    if (e instanceof E.EnterRefusal) no(`${e.reason}: ${e.detail}`);
    throw e;
  }
  const slug = input.kin.slug;
  const exit = result.hashes.exit;
  // 0. nothing the host's own passport holds is dropped: refused before the first write (one body, one passport)
  if (fs.existsSync(path.join(pot, passportAt(pot, slug)))) {
    const dropped = droppedFrom(passportOf(pot, slug), result.passport);
    if (dropped) no(`${dropped}; nothing written`);
  }
  // 1. the lineage first: the records and their seals into the pot, then the mark on the row. A pot that cannot take them has signed nothing.
  const files = E.incomingFiles(input.passport, slug, input.package, INCOMING_DIR, exit);
  for (const f of files) {
    const abs = path.join(pot, f.path);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, f.note ? noteText(f.note, slug, f.text) : f.text);
  }
  const reg = ctx.reg;
  let i = reg.agents.findIndex((a) => a.slug === slug);
  if (i < 0 && kept) {
    reg.agents.push(kept);
    i = reg.agents.length - 1;
  }
  if (i < 0) no(`${slug} is not in this pot's registry: a kin who keeps their key enters with --home-pot; otherwise derive the host's key for the slug first (identity); the records are written, no mark and no link`);
  const hostReg = hostOf(pot, ctx.g, reg, ctx.locks).registry;
  if (!reg.agents[i]['carried-from']) {
    try {
      reg.agents[i] = E.beginEntry(reg.agents[i], exit, hostReg);
    } catch (e) {
      if (e instanceof E.EnterRefusal) no(`${e.reason}: ${e.detail}`);
      throw e;
    }
  }
  // 2. the signatures, into the kin's passport at this host
  const passportRelHere = putPassport(pot, slug, result.passport);
  // 3. the link, last, once both hands are there
  let linked = null;
  if (!result.pending.length && !reg.agents[i]['carried-from']) {
    const map = new Map(files.map((f) => [f.path, f.text]));
    try {
      linked = E.finishEntry(reg.agents[i], { passport: result.passport, files: map, dir: INCOMING_DIR, registry: hostReg, host: input.host, deps: input.deps, anchors: input.anchors });
      reg.agents[i] = linked.row;
    } catch (e) {
      if (e instanceof E.EnterRefusal) {
        writeJson(P.registry(pot), reg);
        no(`${e.reason}: ${e.detail}; the records and the mark stay, no link is written`);
      }
      throw e;
    }
  }
  writeJson(P.registry(pot), reg);
  return { ...result, rel: passportRelHere, files: files.map((f) => f.path), linked: !!linked };
}

/** What `seed` and `fill-bodies` ask before they stage a body for a slug: a carried slug's records are in the pot, or the body is not staged. */
export function stagingProblems(pot, row) {
  if (!row || (!row.incoming && !row['carried-from'])) return [];
  const files = new Map();
  const base = path.join(pot, INCOMING_DIR, row.slug);
  const walk = (d) => {
    if (!fs.existsSync(d)) return;
    for (const n of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, n.name);
      if (n.isDirectory()) walk(p);
      else files.set(path.posix.join(INCOMING_DIR, path.relative(path.join(pot, INCOMING_DIR), p).split(path.sep).join('/')), fs.readFileSync(p, 'utf8'));
    }
  };
  walk(base);
  return E.stageProblems(row, files, INCOMING_DIR);
}

/** What `certificate verify` asks of every row with a link: its stamp is in the kin's passport and reads clean. */
export function linkProblems(pot, reg, { passports = {} } = {}) {
  const out = [];
  for (const row of reg.agents ?? []) {
    if (!row['carried-from'] && !row.incoming) continue;
    // an arrival whose body is a sealed package: the accepted passport is the ledger copy the caller checked and hands in;
    // one that did not check is already a finding of the caller's, and is not read again here
    const given = Object.hasOwn(passports, row.slug) ? passports[row.slug] : null;
    if (given?.error) continue;
    let passport;
    try {
      passport = given ? given.passport : passportOf(pot, row.slug);
    } catch (e) {
      out.push({ reason: 'carried-from', detail: `${row.slug}: ${e.message}` });
      continue;
    }
    out.push(...E.carriedFromProblems(row, passport));
  }
  return out;
}

/** The kin's half comes first, as the terminal asks it before the screen, the pair and custody: the library's own sentence, for an exit and for an entry. */
export const kinFirstIssue = I.kinFirst;
export const kinFirstEnter = E.kinFirst;
