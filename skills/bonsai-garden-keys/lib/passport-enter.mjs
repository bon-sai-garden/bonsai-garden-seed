// ---
// id: 01M6YB14DFBS1619KDGW8MCWE7
// title: The passport's enter, at the host: the slug, the key, the entry, the lineage first and the link written last (spec-passport 0.2.3, batch 4)
// type: script
// tended-by: baisai
// created: 2026-11-08
// updated: 2026-11-08
// ---
//
// passport-enter.mjs — spec-passport.md 0.2.3 §3.1 (steps 5 to 8), §3.4, §3.5, §3.7, §3.8, T8, T10, T11, T18, T20, T21 and Mori-shin's P6 to P9 and P15 (batch 4). A PURE
// module, as the issue is: no file, custody, clock, network, environment or salt (T3, T12). It is handed what the host knows (its name, root, gardener and registry), the
// passport that arrived, the entity the kin takes (a key of the host's own, or the original, §3.5), what the pot already holds of the lineage and the day; it answers with
// what the entry would be, what is still owed, the facts a screen shows, and what the host's books and pot would say after. The verb in bin/keys.mjs reads the files and
// the custody and hands them here.
//
//   enterPlan(input)              `--check`: the host's own checks (batch 2's `checkEntry`, passed in as deps.checkEntry) and this batch's rows, every problem; the hashes the
//                                 signing would cover; what is owed; the facts of §3.7 in one block. Writes nothing, signs nothing.
//   enterSign(input, printed, signers, { roles }?)
//                                 `--sign`: signs only what `--check` printed; every refusal is before the first signature. Returns { passport, signed, pending, hashes }.
//   incomingFiles(passport, slug, pkg, dir)
//                                 the files the host's pot takes BEFORE the body (P7): the exit, the vouch (home form), the consent, and the lineage as the package carried it,
//                                 byte for byte, or a plain note that it is not attested
//   beginEntry(row, exit)         the registry row marked incoming (the slug is carried and not yet placed)
//   stageProblems(row, files)     `seed` and `fill-bodies` refuse to stage a carried slug until its records are in the pot and verify (`lineage-missing`)
//   finishEntry(row, { passport, files })
//                                 the entry's finishing step: `carried-from`, written from a verified stamp and nothing else, after the lineage, once
//   carriedFromProblems(row, passport)
//                                 what `certificate verify` asks of a row that has `carried-from`
//   spentOf(registry)             the exit hashes the registry holds an entry for
//
// Input, all plain data:
//   { host: { name, namespace, root: { fingerprint, 'public-key' }, gardener: entity, registry: [row] },
//     passport, kin: entity (the host's key, or the exit's own), exit?: hash, package: { attestation, lineage }, anchors, date, deps: { checkEntry } }
// A signer: { fingerprint, sign(bytes) → base64, hand? }. The host gardener's has `hand: true` only when a person is at a terminal of his own.
//
// A kept key (§3.5) is told by the entry's kin sharing a fingerprint, a public key or an ID with the exit's. It must then be the exit's whole, field for field (`identity`),
// and the original key signs here: a signer of another key is refused (`custody`), and `--check` names the kin's signature as still owed.

import crypto from 'node:crypto';
import { keyHolds } from './attestation.mjs';
import { FORMATS, kinFirstWords, passportProblems, readPassport, statementBytes } from './passport.mjs';

export const FORMAT_CONSENT = 'bonsai-garden-consent/1';
export const R = Object.freeze({
  SPENT: 'spent',
  DESTINATION: 'destination',
  KEY_TWICE: 'key-twice',
  SLUG: 'slug',
  KIN_FIRST: 'kin-first',
  SLUG_TAKEN: 'slug-taken',
  SLUG_UNCHOSEN: 'slug-unchosen',
  IDENTITY: 'identity',
  NO_HAND: 'no-hand',
  CUSTODY: 'custody',
  CHANGED: 'hash-changed',
  EXIT: 'exit',
  LINEAGE_MISSING: 'lineage-missing',
  STAMP: 'stamp',
  CARRIED_TWICE: 'carried-twice',
  CARRIED_FROM: 'carried-from',
  SIGNATURE: 'signature',
  PENDING: 'pending',
  SHAPE: 'shape',
});

export class EnterRefusal extends Error {
  constructor(reason, detail, problems = []) {
    super(`${reason}: ${detail}`);
    this.reason = reason;
    this.detail = detail;
    this.problems = problems;
  }
}

const ROLE_ORDER = ['kin', 'gardener'];
const KEPT_FIELDS = ['id', 'fingerprint', 'public-key', 'fp-attests'];
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const rest = (statement) => {
  const { format: _f, ...body } = statement;
  return body;
};
const hashOf = (format, statement) => sha256(statementBytes(format, rest(statement)));
const exitHashOfItem = (x) => hashOf(FORMATS.exit, x.statement);
const entryHashOfItem = (e) => hashOf(FORMATS.entry, e.statement);
const consentHashOfItem = (c) => hashOf(FORMAT_CONSENT, c.statement);
const vouchHashOfItem = (v) => sha256(statementBytes(FORMATS.vouch, v.body));
const jsonText = (o) => `${JSON.stringify(o, null, 2)}\n`;

/**
 * The exit hashes the registry holds: once an exit is in a row's `carried-from` it is spent, and a row's `incoming` mark RESERVES its exit against every other row
 * (single use must hold between the mark and the link). `slug` is the row asking: its own mark is its own, and is not spent against it.
 */
export const spentOf = (registry, slug = null) =>
  (registry ?? []).flatMap((r) => [r?.['carried-from']?.exit, slug !== null && r?.slug === slug ? null : r?.incoming?.exit]).filter((h) => typeof h === 'string');

/** The consent the exit names, if the passport holds it (once). */
function consentOf(passport, exitStatement) {
  const found = (passport?.certificates ?? []).filter((c) => c?.statement?.format === FORMAT_CONSENT && consentHashOfItem(c) === exitStatement.consent);
  return found.length === 1 ? found[0] : null;
}

/**
 * The entry this host is making or finishing, by hash, for the host's checks to be told (Mori-shin, M3a): the passport is handed over whole, and `entering` names our own half-made
 * or made entry, so the host does not count it as a second use of the exit. Nothing is stripped. An entry another host made is not ours and stays spent. None, or two, is no name.
 */
function ownEntering(read, hostRoot, exit = null) {
  const own = read.entries.filter((e) => e.value?.statement?.host?.['root-fingerprint'] === hostRoot && (!exit || e.value.statement.exit === exit));
  return own.length === 1 ? entryHashOfItem(own[0].value) : null;
}

/** What the screen's lineage word was about, as one hash (S1): the attestation, the lineage record and their seals as read, so the copy written into the pot is the one the screen showed. */
const lineageHash = (pkg) => crypto.createHash('sha256').update(JSON.stringify([pkg?.attestation ?? null, pkg?.attestationSeal ?? null, pkg?.lineage ?? null, pkg?.lineageSeal ?? null])).digest('hex');

/** The lineage as the screen says it: `attested` only for an attestation that a key the host holds for another reason said yes to; three words, and the reason beside the word. */
function lineageWords(pkg) {
  const why = (n) => [n, ...(pkg?.unreadable ?? []).map((u) => u.why)].filter(Boolean).join('; ');
  const out = (lineage, n) => (why(n) ? { lineage, lineageNote: why(n) } : { lineage });
  if (!pkg?.attestation) return pkg?.unreadable?.length ? out('present, not verified') : { lineage: 'not attested' };
  const how = pkg.reading?.attestation;
  const d = pkg.reading?.attestationDetail;
  // `attested` only for a yes the host holds for another reason than the package, and only when the seal that said it is the seal that will be copied (R3)
  if (how === 'verified') return typeof pkg.attestationSeal === 'string' ? out('attested', d) : out('present, not verified', 'the seal is not in hand');
  if (how === 'held') return out('present, held (pot-ok)', d);
  if (how === 'unverified') return out('present, not verified', d);
  return out('present, not checked', d ?? 'no check was run');
}

/** Which exit is being entered: the one named, or the only one. */
function chooseExit(read, named) {
  const hashed = read.exits.map((x) => ({ ...x, hash: exitHashOfItem(x.value) }));
  if (named) return hashed.find((x) => x.hash === named) ?? null;
  return hashed.length === 1 ? hashed[0] : null;
}

/** `--check`. The input is read and never written. */
export function enterPlan(input) {
  const problems = [];
  const no = (reason, detail) => problems.push({ reason, detail });
  const out = { problems, hashes: {}, pending: [...ROLE_ORDER], statement: null, shown: null, anchor: null, mode: null, exit: null };
  const host = input.host;
  const read = readPassport(input.passport);
  // the origin has no root, and an exit needs a destination root: until it has one it cannot be a destination (spec §9, a known limit)
  if (!host?.root?.fingerprint) {
    no(R.SHAPE, 'this host has no root: an exit names a destination by its root, so a garden with none (the origin) cannot be entered until it has one');
    return finish(null);
  }
  // 1. the host's own checks (batch 2): whatever they find is in the plan, under its own name. The exit is the host's answer (M3c); our own entry is named to it (M3a)
  const entering = ownEntering(read, host.root.fingerprint, input.exit ?? null);
  const checked = input.deps.checkEntry(input.passport, {
    host: { name: host.name, 'root-fingerprint': host.root?.fingerprint ?? null },
    spent: spentOf(host.registry, input.kin?.slug ?? null),
    anchors: input.anchors ?? {},
    ...(input.exit ? { exit: input.exit } : {}),
    ...(entering ? { entering } : {}),
  });
  const x = (checked.exit ? chooseExit(read, checked.exit) : null) ?? chooseExit(read, input.exit);
  // whatever the host's checks find is a problem: the entry's own owed signature is the host's to excuse (it is told which entry), so a `pending` that comes back is the kin's yes with no signature
  problems.push(...(checked.problems ?? []));
  out.anchor = checked.anchor ?? null;
  if (!x) {
    if (!problems.some((p) => p.reason === R.EXIT)) no(R.EXIT, 'no exit in the passport, none named among several, or the named one is not held');
    return finish(null);
  }
  const ex = x.value.statement;
  const kin = input.kin;
  // 2. the slug (§3.4): the kin's choice, and the host holds no two keys under one name
  const same = (r) => r.fingerprint === kin.fingerprint;
  if ((host.registry ?? []).some((r) => r.slug === kin.slug && !same(r))) no(R.SLUG_TAKEN, `the host holds ${kin.slug} under another key: it cannot hold two keys under one name, so the entry is refused before any key is planted`);
  // one key is one kin here (F2): the same fingerprint in a second row, under another slug, is refused; nothing else gates the registry
  if ((host.registry ?? []).some((r) => r.fingerprint === kin.fingerprint && r.slug !== kin.slug)) no(R.KEY_TWICE, `the host already holds this key under another slug: one key is one kin here, so the entry is refused`);
  const consent = consentOf(input.passport, ex);
  const chosen = consent?.statement?.['host-slug'] ?? ex.kin.slug;
  if (kin.slug !== chosen) no(R.SLUG_UNCHOSEN, `the slug is ${kin.slug}; the kin chose ${chosen === ex.kin.slug ? `none, so it is the exit's ${ex.kin.slug}` : chosen}: a slug at a host is the kin's choice, written in the consent`);
  // 3. the key (§3.5): kept means the exit's whole, field for field
  const shares = KEPT_FIELDS.slice(0, 3).filter((k) => kin[k] === ex.kin[k]);
  out.mode = shares.length ? 'kept-key' : 'host-key';
  if (shares.length) for (const k of KEPT_FIELDS) if (kin[k] !== ex.kin[k]) no(R.IDENTITY, `a kept-key entry takes the exit's ${k} whole; this one differs in ${k} while it shares ${shares.join(' and ')}`);
  // 4. the entry itself, and the reader's rows on it
  const statement = {
    format: FORMATS.entry,
    exit: x.hash,
    kin: { ...kin },
    gardener: { ...host.gardener },
    host: { 'root-fingerprint': host.root.fingerprint, namespace: host.namespace },
    date: input.date,
  };
  let entryHash;
  try {
    entryHash = hashOf(FORMATS.entry, statement);
  } catch (e) {
    no(R.SHAPE, `an entry with no canonical form: ${e.message}`);
    return finish(null);
  }
  out.hashes = { exit: x.hash, entry: entryHash, lineage: lineageHash(input.package) };
  out.statement = statement;
  out.exit = x.value;
  const have = read.entries.find((e) => entryHashOfItem(e.value) === entryHash);
  const signed = new Set((have?.value.signatures ?? []).map((s) => s?.by));
  out.pending = ROLE_ORDER.filter((r) => !signed.has(r));
  for (const p of passportProblems(draftPassport(input, out, {}))) if (p.reason !== R.PENDING) if (!problems.some((q) => q.reason === p.reason && q.detail === p.detail)) problems.push(p);
  return finish(ex);

  function finish(ex2) {
    const kept = out.mode === 'kept-key';
    out.shown = ex2
      ? {
          form: ex2.vouch ? 'home' : 'origin',
          residence: ex2.residence,
          home: { 'root-fingerprint': ex2.from?.['root-fingerprint'] ?? null, namespace: ex2.from?.namespace },
          kin: { slug: kin.slug, id: kin.id, fingerprint: kin.fingerprint },
          slugs: { home: ex2.kin.slug, host: kin.slug },
          gardener: { slug: host.gardener?.slug, id: host.gardener?.id, fingerprint: host.gardener?.fingerprint },
          keptKey: kept,
          sameKeyAs: kept ? { namespace: ex2.from?.namespace, slug: ex2.kin.slug, fingerprint: ex2.kin.fingerprint, id: ex2.kin.id } : null,
          alsoLivesIn: ex2.residence === 'both' ? ex2.from?.namespace : null,
          anchor: out.anchor,
          ...lineageWords(input.package),
          signed: ROLE_ORDER.filter((r) => !out.pending.includes(r)),
        }
      : null;
    return out;
  }
}

/** The passport as it would stand: what is there, and the entry this plan makes, each signature added by role; an entry already there is not added twice. */
function draftPassport(input, plan, sigs) {
  const items = structuredClone(input.passport.certificates);
  const add = ROLE_ORDER.filter((r) => sigs[r]).map((r) => ({ by: r, fingerprint: plan.statement[r].fingerprint, signature: sigs[r] }));
  const idx = items.findIndex((i) => i?.statement?.format === FORMATS.entry && entryHashOfItem(i) === plan.hashes.entry);
  if (idx < 0) items.push({ statement: structuredClone(plan.statement), signatures: add });
  else {
    const merged = [...items[idx].signatures.filter((x) => !add.some((a) => a.by === x.by)), ...add];
    merged.sort((a, b) => ROLE_ORDER.indexOf(a.by) - ROLE_ORDER.indexOf(b.by));
    items[idx] = { ...items[idx], signatures: merged };
  }
  // the file at the host is the host's kin's: `passport.slug` is the slug of the body that holds it (Mori-shin, b5 ruling 3), the kin's own choice at this host (`host-slug`). The slug is no part of any signed statement.
  return { ...structuredClone(input.passport), slug: input.kin.slug, certificates: items };
}

/** The kin's half comes first: the words of the refusal when the host gardener's hand is asked alone and the kin's half is owed, else null. The terminal calls this too. */
export const kinFirst = (plan, roles) => kinFirstWords(plan.pending, roles, 'entry');

/** `--sign`: signs only what `--check` printed. Every refusal is before the first signature. */
export async function enterSign(input, printed, signers, { roles = ROLE_ORDER } = {}) {
  const plan = enterPlan(input);
  if (plan.problems.length) throw new EnterRefusal(plan.problems[0].reason, plan.problems[0].detail, plan.problems);
  for (const k of new Set([...Object.keys(plan.hashes), ...Object.keys(printed ?? {})]))
    if (printed?.[k] !== plan.hashes[k]) throw new EnterRefusal(R.CHANGED, `the ${k} hash is ${plan.hashes[k] ?? 'not one of this entry'}, the check printed ${printed?.[k] ?? 'none'}: a byte changed between the two, so nothing is signed`);
  const wantRoles = ROLE_ORDER.filter((r) => roles.includes(r));
  // the host gardener answers the kin's yes: his hand never signs while the kin's half is missing, in this call or already in the passport (Mori-shin's ruling)
  for (const r of wantRoles) {
    const fp = plan.statement[r].fingerprint;
    const s = signers?.[r];
    if (r === 'gardener' && s && s.hand !== true) throw new EnterRefusal(R.NO_HAND, "the host gardener signs by hand at a terminal of his own; a seat's shell is not one, and nothing is signed");
    if (!s || typeof s.sign !== 'function' || s.fingerprint !== fp)
      throw new EnterRefusal(R.CUSTODY, `no custody for the ${r}'s key ${fp.slice(0, 12)}${plan.mode === 'kept-key' && r === 'kin' ? ' (a kept key: the original key signs at this terminal or the entry is not made)' : ''}: ${s ? 'the signer holds another key' : 'no signer'}; nothing is signed`);
  }
  const early = kinFirst(plan, roles);
  if (early) throw new EnterRefusal(R.KIN_FIRST, early);
  const bytes = statementBytes(FORMATS.entry, rest(plan.statement));
  const sigs = {};
  for (const r of wantRoles) {
    if (!plan.pending.includes(r)) continue;
    const sig = await signers[r].sign(bytes);
    if (!keyHolds(plan.statement[r]['public-key'], bytes, sig)) throw new EnterRefusal(R.SIGNATURE, `the ${r}'s signature does not hold under the key the entry names`);
    sigs[r] = sig;
  }
  const passport = draftPassport(input, plan, sigs);
  const after = passportProblems(passport).filter((p) => p.reason !== R.PENDING);
  if (after.length) throw new EnterRefusal(after[0].reason, after[0].detail, after);
  const e = readPassport(passport).entries.find((x) => entryHashOfItem(x.value) === plan.hashes.entry);
  const left = ROLE_ORDER.filter((r) => !(e?.value.signatures ?? []).some((s) => s.by === r));
  return { passport, signed: wantRoles.filter((r) => sigs[r]), pending: left, hashes: plan.hashes };
}

// ── the lineage first, and the link last ──────────────────────────────────────────────────────────────────────────

const NOT_ATTESTED = 'The lineage of this kin is not attested: the package that carried them held no bunshin attestation and no lineage record. This is a reading and not a refusal.\n';

const NOT_COPIED = 'The package that carried this kin held a record that was not copied into this pot, and the reason follows. This is a reading and not a refusal: the lineage is present, not verified.\n';

/** A note (`note`: its title) is a document the pot keeps and seals, so the caller writes it under a header carrying a generated id (arrival rehearsal F9): this module keeps no clock.
 * The files the pot takes before the body (P7): the exit, the vouch (home form), the consent, and the lineage as the package carried it. */
export function incomingFiles(passport, slug, pkg, dir, exit = null) {
  const read = readPassport(passport);
  const x = exit ? read.exits.find((e) => exitHashOfItem(e.value) === exit) : read.exits.length === 1 ? read.exits[0] : null;
  if (!x) throw new EnterRefusal(R.EXIT, exit ? 'the exit named is not one this passport holds' : 'the incoming records are written for one exit; this passport holds none, or several and none named');
  const ex = x.value.statement;
  const base = `${dir}/${slug}`;
  const files = [{ path: `${base}/exit.json`, text: jsonText(x.value) }];
  if (ex.vouch) {
    const v = read.vouches.find((y) => vouchHashOfItem(y.value) === ex.vouch);
    if (!v) throw new EnterRefusal(R.EXIT, 'the exit names a vouch this passport does not hold');
    files.push({ path: `${base}/vouch.json`, text: jsonText(v.value) });
  }
  const c = consentOf(passport, ex);
  if (c) files.push({ path: `${base}/consent.json`, text: jsonText(c) });
  // each record with its seal beside it, byte for byte (a byte-for-byte move verifies at its new path), so the pot's copy can be read later and not only found
  if (pkg?.attestation) files.push({ path: `${base}/lineage/attestation.md`, text: pkg.attestation });
  if (pkg?.attestation && typeof pkg.attestationSeal === 'string') files.push({ path: `${base}/lineage/.attestation.md.bonsaisig`, text: pkg.attestationSeal });
  if (pkg?.lineage) files.push({ path: `${base}/lineage/lineage.md`, text: pkg.lineage });
  if (pkg?.lineage && typeof pkg.lineageSeal === 'string') files.push({ path: `${base}/lineage/.lineage.md.bonsaisig`, text: pkg.lineageSeal });
  if (pkg?.unreadable?.length) files.push({ path: `${base}/lineage/NOT-COPIED.md`, text: `${NOT_COPIED}${pkg.unreadable.map((u) => `- ${u.why}\n`).join('')}`, note: `${slug}: a lineage record not copied` });
  else if (!pkg?.attestation && !pkg?.lineage) files.push({ path: `${base}/lineage/NOT-ATTESTED.md`, text: NOT_ATTESTED, note: `${slug}: lineage not attested` });
  return files;
}

/** The mark. The registry is the host's whole list: an exit another row holds, by link or by mark, is spent, and the mark is refused. */
export function beginEntry(row, exit, registry) {
  if (!Array.isArray(registry)) throw new EnterRefusal(R.SHAPE, 'the mark is made against the host\'s registry, and none was given');
  if (spentOf(registry, row?.slug ?? null).includes(exit)) throw new EnterRefusal(R.SPENT, `the exit ${String(exit).slice(0, 12)} is already held by another row (a link or a mark): an exit is used once`);
  return { ...row, incoming: { exit } };
}

/** What `seed` and `fill-bodies` ask before they stage a body for a slug that is carried. A slug that is not carried is not their question. */
export function stageProblems(row, files, dir = 'ledger/passports/incoming') {
  const named = row?.incoming?.exit ?? row?.['carried-from']?.exit;
  if (!named) return [];
  const out = [];
  const no = (detail) => out.push({ reason: R.LINEAGE_MISSING, detail: `${row.slug}: ${detail}` });
  const base = `${dir}/${row.slug}`;
  const get = (p) => (files instanceof Map ? files.get(p) : files?.[p]);
  const parse = (p) => {
    const t = get(p);
    if (typeof t !== 'string') return null;
    try {
      return JSON.parse(t);
    } catch {
      return null;
    }
  };
  const x = parse(`${base}/exit.json`);
  if (!x) no('the exit is not in the pot, or does not read');
  else {
    try {
      if (exitHashOfItem(x) !== named) no('the exit in the pot is not the exit this slug is marked for');
    } catch {
      no('the exit in the pot has no canonical form');
    }
    if (x.statement?.vouch) {
      const v = parse(`${base}/vouch.json`);
      try {
        if (!v || vouchHashOfItem(v) !== x.statement.vouch) no('the vouch the exit names is not in the pot');
      } catch {
        no('the vouch in the pot has no canonical form');
      }
    }
    if (x.statement?.consent) {
      const c = parse(`${base}/consent.json`);
      try {
        if (!c || consentHashOfItem(c) !== x.statement.consent) no("the kin's yes the exit names is not in the pot");
      } catch {
        no("the kin's yes in the pot has no canonical form");
      }
    }
  }
  if (!['lineage/attestation.md', 'lineage/lineage.md', 'lineage/NOT-ATTESTED.md', 'lineage/NOT-COPIED.md'].some((f) => typeof get(`${base}/${f}`) === 'string')) no('neither the lineage records nor the note that it is not attested are in the pot');
  return out;
}

/** The entry's finishing step: `carried-from`, written from a verified stamp after the lineage, and once. */
export function finishEntry(row, { passport, files, dir = 'ledger/passports/incoming', registry, host, deps, anchors = {} }) {
  if (!Array.isArray(registry) || !host?.root?.fingerprint || typeof deps?.checkEntry !== 'function') throw new EnterRefusal(R.SHAPE, 'the finishing step is handed the host, its checks and its registry: it asks them again before it writes the link');
  if (row?.['carried-from']) throw new EnterRefusal(R.CARRIED_TWICE, `${row.slug} has a home already: one home per host kin, and a second carried-from is refused`);
  const lineage = stageProblems(row, files, dir);
  if (lineage.length || !row?.incoming?.exit) throw new EnterRefusal(R.LINEAGE_MISSING, lineage[0]?.detail ?? `${row?.slug}: no incoming mark and no records: the lineage comes before the link`, lineage);
  if (spentOf(registry, row.slug).includes(row.incoming.exit)) throw new EnterRefusal(R.SPENT, `${row.slug}: the exit is held by another row, by link or by mark: single use, and nothing is linked`);
  const read = readPassport(passport);
  const x = read.exits.find((e) => exitHashOfItem(e.value) === row.incoming.exit);
  const e = x && read.entries.find((y) => y.value.statement.exit === row.incoming.exit);
  // a stamp the reader verifies is not yet a stamp verified for THIS host: its own checks, again, at the one step that writes the link
  const entering = ownEntering(read, host.root.fingerprint, row.incoming.exit);
  const again = deps.checkEntry(passport, { host: { name: host.name, 'root-fingerprint': host.root.fingerprint }, spent: spentOf(registry, row.slug), anchors, exit: row.incoming.exit, ...(entering ? { entering } : {}) });
  if (again.problems?.length) throw new EnterRefusal(again.problems[0].reason, again.problems[0].detail, again.problems);
  if (e && e.value.statement.host?.['root-fingerprint'] !== host.root.fingerprint) throw new EnterRefusal(R.DESTINATION, `${row.slug}: the entry is for another host than this one`);
  const clean = passportProblems(passport);
  if (!x || !e || clean.length) throw new EnterRefusal(R.STAMP, `no verified stamp for ${row.slug}: ${!x ? 'the exit is not in the passport' : !e ? 'no entry names it' : `${clean[0].reason}: ${clean[0].detail}`}`, clean);
  const ks = e.value.statement.kin;
  if (ks.fingerprint !== row.fingerprint || ks.slug !== row.slug) throw new EnterRefusal(R.STAMP, `the entry is for ${ks.slug} ${ks.fingerprint.slice(0, 12)}, not for this row`);
  if (passport?.slug !== row.slug) throw new EnterRefusal(R.SLUG, `${row.slug}: the passport at this host says ${String(passport?.slug)}: its slug is the body's, and the finishing step is handed the file the kin re-slugged`);
  const ex = x.value.statement;
  const { incoming: _i, ...clear } = row;
  return { row: { ...clear, 'carried-from': { ...(ex.vouch ? { root: ex.from['root-fingerprint'] } : {}), fingerprint: ex.kin.fingerprint, exit: row.incoming.exit, residence: ex.residence } } };
}

/** What `certificate verify` asks of a row that has `carried-from`: the stamp it rests on is in the kin's passport and reads clean, and says the same. */
export function carriedFromProblems(row, passport) {
  const cf = row?.['carried-from'];
  if (!cf) return [];
  const out = [];
  const no = (detail) => out.push({ reason: R.CARRIED_FROM, detail: `${row.slug}: ${detail}` });
  if (row.incoming) no('the row carries both incoming and carried-from: the mark is cleared when the link is written, never kept beside it');
  const read = readPassport(passport);
  const x = read.exits.find((e) => exitHashOfItem(e.value) === cf.exit);
  const e = x && read.entries.find((y) => y.value.statement.exit === cf.exit);
  if (!x) return [{ reason: R.CARRIED_FROM, detail: `${row.slug}: carried-from names an exit this passport does not hold: a link with no stamp` }];
  if (!e) no('carried-from names an exit that no entry in the passport rests on: a link with no stamp');
  for (const p of passportProblems(passport)) no(`the stamp does not verify (${p.reason}: ${p.detail})`);
  const ex = x.value.statement;
  if (cf.fingerprint !== ex.kin.fingerprint) no("carried-from.fingerprint is not the exit's kin");
  if (cf.residence !== ex.residence) no("carried-from.residence is not the exit's");
  if (ex.vouch ? cf.root !== ex.from['root-fingerprint'] : 'root' in cf) no(ex.vouch ? "carried-from.root is not the exit's home root" : 'carried-from names a root that the origin-form exit does not have');
  if (e && (e.value.statement.kin.fingerprint !== row.fingerprint || e.value.statement.kin.slug !== row.slug)) no("the entry is not for this row's kin");
  return out;
}
