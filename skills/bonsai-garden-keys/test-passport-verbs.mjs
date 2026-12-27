#!/usr/bin/env node
// ---
// id: 01M6YQC9SGP58RK9AMYW2XQ0K3
// title: The passport's verbs, watched to fail: a home pot and a host pot on disk, the kin's yes, the issue, the enter, the books, the lineage first and the link last (spec-passport 0.2.3, §3.8)
// type: script
// tended-by: baisai
// created: 2026-11-09
// updated: 2026-12-27
// ---
//
// test-passport-verbs.mjs — lib/passport-verbs.mjs and the `passport` verbs of bin/keys.mjs. Every pot here is scratch, every key a THROWAWAY derived from a random master salt made for this run.
//
//   PV0   the verbs exist: lib/passport-verbs.mjs exports them, keys.mjs dispatches `passport`, and the usage names consent, issue and enter
//   PV1   the kin's yes: `--check` writes nothing and prints the hash; `--sign` with a hash that is not the printed one signs nothing; with it, the kin signs and the yes joins the kin's passport; once
//   PV2   the issue at home: `--check` writes nothing; the kin's half (with the root's vouch) signs in a seat; the gardener's half is refused without a hand and signs with one; both: the books take it
//   PV3   `moves` is refused at `--check` and at `--sign`, and the files are as they were
//   PV4   the books: `residences` on the row and the ledger's record; a books failure after the exit is signed is said loudly with the exit's hash, and a re-run repairs it
//   PV5   the enter at the host: the lineage first (records and seals into the pot, then the mark), the entry signed, the link last; the exit is spent and a second row cannot take it
//   PV6   `stagingProblems` (seed, fill-bodies): a carried slug with its records is clean, with one record changed or missing it is `lineage-missing`; `linkProblems` (certificate verify) refuses a link with no stamp
//   PV8   fill-bodies refuses a carried slug without its records (writes nothing); certificate verify names a link with no stamp
//   PV7   the binary: `passport issue --check` reads and writes nothing and exits 1 on a problem; `--sign --as gardener` without an interactive terminal refuses before custody is read
//   PV20  the origin garden as a home (spec §2.3): a rootless pot whose keyring (the older shape) and bodies are outside it reaches `consent --check` at the binary, prints the yes and its hash, writes nothing and prints no salt
//   PV21  `issue --check` in the origin form prints the six lines (form, home with no root, kin, gardener, destination, the yes, who signed) and the exit and consent hashes, no vouch; a missing yes is a problem
//   PV22  the origin signs only through the gate: the library refuses a master salt and refuses a call with no gate (consentSign, issueSignRun), nothing written; at the binary, `consent --sign` asks a
//         STAND-IN gate's `statement` verb (role kin, the kin's own signing salt, a --reason, no test lever), reads no custody, prints no salt, and the yes lands in the TREE's passport, verifying
//   PV30  the origin's exit at the binary through the stand-in gate: the kin's half in a seat, the gardener's only at his own terminal (refused before the gate is asked without one), both verify over
//         the exit's bytes, the passport is the tree's, the books the pot's, no custody read; the gate is asked kin first, then gardener
//   PV31  what the gate answers is checked, never believed: a refusal (its words, nothing written), a signature by another key, one over other bytes, and a line that is no signature are each refused
//         and write nothing; a gardener's half that fails writes nothing, the kin's half of that run included
//   PV32  a keyring with no signing salt for the kin, or one that does not parse at --sign, is refused before the gate is asked
//   PV23  only the origin is let past the root guard: a planted garden with no root, and an origin short of any of its marks, are refused; a garden with a root reads as before byte for byte; the enter keeps the guard
//   PV24  the origin names where it keeps its bodies and its keyring (--origin-root); a missing flag, tree, keyring, an escaping keyring path and an unreadable keyring are each refused by name
//   PV25  the origin's home read: the ID is the salt's own (known answers), a key that attests none of it, a body only in the pot, two keys for one kin and a gardener with no ID are each refused; the yes reads clean
//   PV26  the binary takes --origin-root and the usage names it
//   PV27  a garden with a root never reads its pot.json (a damaged one changes nothing); a rootless garden with an unreadable pot.json is refused as having no root; an empty or numeric garden id is no origin; a root fingerprint alone (no key, no tier) is a garden with a root
//   PV29  the home line of a screen prints the root the exit names (also on an origin-form exit that names one); the origin's words only with no root and the origin form
//   PV28  the origin home read holds the identity salts alone (no signing salt), and each guard of it is watched: a salt of the wrong type, a keyring path or agents map of the wrong type, a kin with no key in the pot, a drift in the gardener, in another kin, in the kin an issue is about
//   PV33  the origin may keep its keyring in a declared home (--keyring-root) apart from its bodies (--origin-root): it reads as the whole tree does; a missing, file, keyless or empty keyring home, and one without --origin-root, are each refused by name; another kin's identity salt is not read as the kin's (Mori-shin, 2026-12-19)
//   PV34  the binary takes --keyring-root and the usage names it
//   PV35  an origin kin entering on the kept key (--home-pot the origin's pot): the kin's half signs through the gate (statement, role kin, the kin's own salt), over the entry's bytes, no custody read; it verifies under the key on file (debt B2, 2026-12-19)
//   PV36  ... refused by name with no --origin-root before the gate is asked; a closed origin goes to the gate, no custody read; a gate's wrong key, no signature or refusal writes nothing at the host; a planted kept home is not the gate's; the origin with no gate is refused
//   PV37  one body, one passport: the host's own passport is the base; a certificate it holds stays, byte for byte, beside the carried consent, exit and the entry (Mori-shin, 01MA76M7M6B50JK25BTYZ2JP2A)
//   PV40  a closed origin signs a kept kin's certificate half through its gate, not stopped by the closed list first, no custody read; the sponsor first is
//         refused before any custody or gate is asked
//   PV41  a closed kept home that is not the origin is stopped at the certificate by readMaster's closed check: no gate, no custody read, nothing written
//   PV44  seal-staged on a kept origin key: a public key in the home pot that is not the registry's is refused before the gate is asked anything
//   PV45  ... a gate whose fingerprint is not the registry's is refused before it is asked to sign
//   PV46  ... a signature by another key, one over other bytes, or an answer that is no signature: refused, no seal on disk
//   PV47  ... a file that changes while the gate is asked, before or during the signature: refused, no seal on disk
//   PV48  ... no usable signing salt in the origin's keyring: refused before the gate is asked anything
//   PV49  this file's own --only: a name that matches no row is refused, never `0 of 0 rows pass` and exit 0
//   PV42  only with PV_REAL_GATE (a test build of the gate): the kept kin's certificate half through the real binary, end to end
//   PV38  a write that would drop a held item or a signature on one is refused by name; the merge adds each carried item once and a missing signature by role
//   PV39  the origin signs through a keyring kept apart from its bodies (--keyring-root): the yes, the exit's two halves and the entry's kin half, each checked under the key on file; a gate of another key writes nothing (Mori-shin: crossings that name --keyring-root wait on this row)
//
//   node skills/bonsai-garden-keys/test-passport-verbs.mjs [--only PV2]
//   PASSPORT_TEST_SKILLS=<a skills dir> node …    the same rows against another copy (the mutants)

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILLS = process.env.PASSPORT_TEST_SKILLS ? path.resolve(process.env.PASSPORT_TEST_SKILLS) : path.dirname(HERE);
const KEYS = path.join(SKILLS, 'bonsai-garden-keys');
const argv = process.argv.slice(2);
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;
const imp = async (rel) => {
  try {
    return [await import(pathToFileURL(path.join(KEYS, rel)).href), null];
  } catch (e) {
    return [null, e.message.split('\n')[0]];
  }
};
const [V, verr] = await imp('lib/passport-verbs.mjs');
const [G] = await imp('lib/garden.mjs');
const [D] = await imp('../bonsai-garden-sign/lib/derive-key.mjs');
const [PS] = await imp('lib/passport.mjs');
const [SV2] = await imp('../bonsai-garden-sign/lib/seal-v2.mjs');
const [EF] = await imp('../bonsai-garden-sign/lib/embedded-format.mjs');
const [FP] = await imp('fixtures-passport.mjs');
const [E_] = await imp('lib/passport-enter.mjs');
const [UL] = await imp('../bonsai-garden-sign/lib/ulid-rule.mjs');
const [FH] = await imp('fixtures-passport-host.mjs');
const [CV] = await imp('lib/covenant.mjs');
const SCRATCH = fs.mkdtempSync(path.join(process.env.KEYS_TEST_TMP || os.tmpdir(), 'passport-verbs-'));

const rows = [];
const t = (name, fn) => rows.push({ name, fn });
const needV = (fn) => async () => (V && G && D && PS && FP ? fn() : [false, `no lib/passport-verbs.mjs in this copy (${verr})`]);
const fail = async (fn) => {
  try {
    await fn();
    return null;
  } catch (e) {
    return e.message;
  }
};

// ── two pots on disk: THROWAWAY keys only ───────────────────────────────────────────────────────────
const HEX = crypto.randomBytes(32).toString('hex'); // the home's master salt, this run only
const HOST_HEX = crypto.randomBytes(32).toString('hex'); // the host's
let n = 0;
function pot({ name, garden, gardener, hex, namespace, kin = [], originRoot = false }) {
  const dir = path.join(SCRATCH, `pot${++n}`);
  fs.mkdirSync(dir, { recursive: true });
  const salts = { [gardener]: `throwaway-${gardener}` };
  for (const k of kin) salts[k] = `throwaway-${k}-${name}`;
  const locks = { schema_version: 2, agents: {} };
  const agents = [{ slug: name, type: 'garden', shintai: 'none', fingerprint: '0'.repeat(32) }];
  const make = (slug, type, shintai, display) => {
    const k = G.keyOf(hex, salts[slug]);
    G.writeKey(dir, slug, k.raw, k.fingerprint);
    locks.agents[slug] = { identity_kanji_full: FP.idOf(k.fingerprint, slug.length), signing_salt: salts[slug], fp_attests: 2 };
    agents.push({ slug, name: display, type, shintai, kanji: locks.agents[slug].identity_kanji_full, fingerprint: k.fingerprint, path: `agents/${slug}` });
    return k;
  };
  make(gardener, 'gardener', 'none', gardener);
  for (const k of kin) {
    make(k, 'shin', 'own', k === 'kin-b' ? 'Bee' : k);
    fs.mkdirSync(path.join(dir, 'agents', k), { recursive: true });
    fs.writeFileSync(path.join(dir, 'agents', k, 'SKILL.md'), `---\nname: ${k}\nversion: '1.0.0'\n---\n# ${k}\n`);
  }
  const root = G.keyOf(hex, G.rootSalt(garden));
  G.writeJson(path.join(dir, 'garden.json'), {
    garden,
    name,
    gardener,
    'root-fingerprint': root.fingerprint,
    'root-public-key': root.b64,
    namespace: { kanji: namespace },
    'custody-tier': 'software-fallback',
    'lab-preview': true,
  });
  G.writeJson(path.join(dir, 'locked-salts.json'), locks);
  G.writeJson(path.join(dir, 'agents', 'registry.json'), { garden, agents });
  return { dir, hex, salts, g: G.readJson(path.join(dir, 'garden.json')) };
}
const ctxOf = (p, date = '2026-11-08') => ({ g: G.readJson(path.join(p.dir, 'garden.json')), reg: G.readJson(path.join(p.dir, 'agents', 'registry.json')), locks: G.readLocks(p.dir), date });
const slugKey = (p, slug) => G.keyOf(p.hex, p.salts[slug]);

const HOME_ULID = '01M6XP2MFN8DJCG9FE5Z372RPW';
const home = () => pot({ name: 'moon-garden', garden: HOME_ULID, gardener: 'gardener-a', hex: HEX, namespace: '木水庭', kin: ['kin-a', 'kin-b'] });
const host = () => pot({ name: 'kobun', garden: '01M6XP2MNH3E81MH66VNNWG67T', gardener: 'gardener-b', hex: HOST_HEX, namespace: '花月庭', kin: ['kin-a'] });
const ACCOUNT = path.join(SCRATCH, 'account.md');
fs.writeFileSync(ACCOUNT, 'A second house and a second custody. An empty lived memory. No suitcase unless you chose one.\n');
const flagsFor = (h, over = {}) => ({ kin: 'kin-a', to: 'kobun', 'to-root': G.keyOf(HOST_HEX, G.rootSalt('01M6XP2MNH3E81MH66VNNWG67T')).fingerprint, residence: 'both', account: ACCOUNT, words: 'I will go, and I will stay at home too.', ...over });
const passportFile = (p, slug) => path.join(p.dir, 'agents', slug, 'identity', 'passport.json');
const snapshot = (dir) => {
  const out = {};
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) walk(f);
      else out[path.relative(dir, f)] = fs.readFileSync(f, 'utf8');
    }
  };
  walk(dir);
  return JSON.stringify(out);
};
/** The home with the kin's yes signed, ready for the issue. */
function withYes(over = {}) {
  const h = home();
  const f = flagsFor(h, over);
  const plan = V.consentPlan(h.dir, ctxOf(h), f);
  V.consentSign(h.dir, ctxOf(h), f, { consent: plan.hash }, HEX);
  return { h, f };
}
const hashesOf = (h, f) => V.issueCheck(h.dir, ctxOf(h), f).plan.hashes;

t('PV0-the-verbs-exist', needV(() => {
  const want = ['consentPlan', 'consentSign', 'issueCheck', 'issueSignRun', 'enterCheck', 'enterSignRun', 'stagingProblems', 'linkProblems', 'parseExpect', 'expectText', 'homeOf', 'hostOf'];
  const missing = want.filter((k) => typeof V[k] !== 'function');
  const keys = fs.readFileSync(path.join(KEYS, 'bin/keys.mjs'), 'utf8');
  const bad = [...missing.map((k) => `no ${k}`)];
  if (!/case 'passport':/.test(keys) || !/passport consent/.test(keys) || !/passport issue/.test(keys) || !/passport enter/.test(keys)) bad.push('keys.mjs does not dispatch or document passport');
  return [bad.length === 0, bad.join(' | ') || 'the lib exports them, keys.mjs dispatches passport and documents the three'];
}));

t('PV1-the-kins-yes', needV(async () => {
  const bad = [];
  const h = home();
  const f = flagsFor(h);
  const before = snapshot(h.dir);
  const plan = V.consentPlan(h.dir, ctxOf(h), f);
  if (plan.problems.length || !/^[0-9a-f]{64}$/.test(plan.hash)) bad.push(`--check gave ${JSON.stringify(plan.problems)} ${plan.hash}`);
  if (snapshot(h.dir) !== before) bad.push('--check wrote something');
  const wrong = await fail(() => V.consentSign(h.dir, ctxOf(h), f, { consent: 'e'.repeat(64) }, HEX));
  if (!/a byte changed/.test(wrong ?? '') || snapshot(h.dir) !== before) bad.push(`a hash that is not the printed one: ${wrong}`);
  const noExpect = await fail(() => V.parseExpect(undefined));
  if (!noExpect) bad.push('--sign with no --expect was taken');
  const bent = await fail(() => V.consentSign(h.dir, ctxOf(h), { ...f, words: 'other words' }, { consent: plan.hash }, HEX));
  if (!/a byte changed/.test(bent ?? '')) bad.push(`other words under the printed hash: ${bent}`);
  const wrongSalt = await fail(() => V.consentSign(h.dir, ctxOf(h), f, { consent: plan.hash }, crypto.randomBytes(32).toString('hex')));
  if (!/does not derive/.test(wrongSalt ?? '') || snapshot(h.dir) !== before) bad.push(`another master salt: ${wrongSalt}`);
  const r = V.consentSign(h.dir, ctxOf(h), f, { consent: plan.hash }, HEX);
  const pp = JSON.parse(fs.readFileSync(passportFile(h, 'kin-a'), 'utf8'));
  const c = pp.certificates.find((x) => x.statement?.format === 'bonsai-garden-consent/1');
  if (!r.wrote || !c || c.signatures.length !== 1 || c.signatures[0].by !== 'kin') bad.push(`the yes is not in the passport signed by the kin alone: ${JSON.stringify(c?.signatures?.map((s) => s.by))}`);
  const k = slugKey(h, 'kin-a');
  if (c && !crypto.verify(null, V.parseExpect && Buffer.from(`bonsai-garden-consent/1\n${canonicalOf(c.statement)}`), crypto.createPublicKey({ key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), k.raw]), format: 'der', type: 'spki' }), Buffer.from(c.signatures[0].signature, 'base64'))) bad.push("the kin's signature does not hold");
  const again = V.consentSign(h.dir, ctxOf(h), f, { consent: plan.hash }, HEX);
  if (again.wrote) bad.push('a second --sign wrote again');
  const nonKin = await fail(() => V.consentPlan(h.dir, ctxOf(h), { ...f, kin: 'kin-z' }));
  if (!/not on this home/.test(nonKin ?? '')) bad.push(`a kin off the list: ${nonKin}`);
  return [bad.length === 0, bad.join(' | ') || 'check writes nothing; a changed byte, another salt and no --expect sign nothing; the kin alone signs, once'];
}));
function canonicalOf(statement) {
  const { format: _f, ...rest } = statement;
  return PS.statementBytes('x', rest).toString('utf8').slice(2);
}

t('PV2-the-issue-at-home', needV(async () => {
  const bad = [];
  const { h, f } = withYes();
  const before = snapshot(h.dir);
  const chk = V.issueCheck(h.dir, ctxOf(h), f);
  if (chk.plan.problems.length) bad.push(`check: ${JSON.stringify(chk.plan.problems)}`);
  if (snapshot(h.dir) !== before) bad.push('--check wrote something');
  const hashes = chk.plan.hashes;
  // the gardener's hand: a seat is refused, nothing written
  const noHand = await fail(() => V.issueSignRun(h.dir, ctxOf(h), f, hashes, { roles: ['gardener'], hex: HEX, hand: false }));
  if (!/no-hand/.test(noHand ?? '') || snapshot(h.dir) !== before) bad.push(`a seat signed as the gardener: ${noHand}`);
  // the kin's half in a seat, with the root's vouch
  const r1 = await V.issueSignRun(h.dir, ctxOf(h), f, hashes, { roles: ['kin'], hex: HEX, hand: false });
  if (JSON.stringify(r1.signed) !== '["kin"]' || JSON.stringify(r1.pending) !== '["gardener"]' || r1.books) bad.push(`the kin's half: ${JSON.stringify([r1.signed, r1.pending, r1.books])}`);
  const reg1 = G.readJson(path.join(h.dir, 'agents', 'registry.json'));
  if (reg1.agents.find((a) => a.slug === 'kin-a').residences) bad.push('the books took an exit with a half missing');
  const pp1 = JSON.parse(fs.readFileSync(passportFile(h, 'kin-a'), 'utf8'));
  const vouch = pp1.certificates.find((x) => x.format === 'bonsai-garden-vouch/1');
  if (!vouch?.signature || vouch.signature.by !== 'root') bad.push('the root did not sign the vouch with the kin half');
  // the gardener's hand
  const r2 = await V.issueSignRun(h.dir, ctxOf(h), f, hashes, { roles: ['gardener'], hex: HEX, hand: true });
  if (JSON.stringify(r2.pending) !== '[]' || !r2.books?.paths) bad.push(`the gardener's half: ${JSON.stringify([r2.pending, r2.books])}`);
  const problems = PS.passportProblems(JSON.parse(fs.readFileSync(passportFile(h, 'kin-a'), 'utf8')));
  if (problems.length) bad.push(`the passport does not read clean: ${problems[0].reason}`);
  // a changed byte between the check and the sign: nothing signed
  const hs = hashesOf(h, f);
  const { h: h2, f: f2 } = withYes();
  const snap2 = snapshot(h2.dir);
  const changed = await fail(() => V.issueSignRun(h2.dir, ctxOf(h2), f2, { ...hashesOf(h2, f2), exit: 'd'.repeat(64) }, { roles: ['kin'], hex: HEX, hand: false }));
  if (!/hash-changed/.test(changed ?? '') || snapshot(h2.dir) !== snap2) bad.push(`a changed exit hash: ${changed}`);
  void hs;
  return [bad.length === 0, bad.join(' | ') || 'check writes nothing; a seat is no hand; the kin half with the root vouch; the gardener half; the books only when both are there; a changed hash signs nothing'];
}));

t('PV3-moves-is-refused-at-check-and-sign', needV(async () => {
  const bad = [];
  const { h, f } = withYes({ residence: 'moves' });
  const before = snapshot(h.dir);
  const chk = V.issueCheck(h.dir, ctxOf(h), f);
  if (!chk.plan.problems.some((p) => p.reason === 'moves-later')) bad.push(`check: ${JSON.stringify(chk.plan.problems)}`);
  const e = await fail(() => V.issueSignRun(h.dir, ctxOf(h), f, chk.plan.hashes, { roles: ['kin', 'gardener'], hex: HEX, hand: true }));
  if (!/moves-later/.test(e ?? '') || snapshot(h.dir) !== before) bad.push(`sign: ${e}`);
  return [bad.length === 0, bad.join(' | ') || 'moves is refused by name at both, the files as they were'];
}));

t('PV4-the-books-and-a-books-failure', needV(async () => {
  const bad = [];
  const { h, f } = withYes();
  const hashes = hashesOf(h, f);
  await V.issueSignRun(h.dir, ctxOf(h), f, hashes, { roles: ['kin'], hex: HEX, hand: false });
  // the ledger path is a file where a directory should be: the books fail after the exit is signed
  fs.mkdirSync(path.join(h.dir, 'ledger', 'passports'), { recursive: true });
  fs.writeFileSync(path.join(h.dir, 'ledger', 'passports', 'issued'), 'in the way');
  const r = await V.issueSignRun(h.dir, ctxOf(h), f, hashes, { roles: ['gardener'], hex: HEX, hand: true });
  if (!r.books?.failed || !r.books.failed.includes(hashes.exit)) bad.push(`a books failure is not loud, with the exit hash: ${JSON.stringify(r.books)}`);
  if (JSON.stringify(r.pending) !== '[]') bad.push('the exit was not signed before the books failed');
  fs.rmSync(path.join(h.dir, 'ledger', 'passports', 'issued'));
  // a re-run signs nothing twice and repairs the books
  const again = await V.issueSignRun(h.dir, ctxOf(h), f, hashes, { roles: ['kin', 'gardener'], hex: HEX, hand: true });
  if (again.signed.length || !again.books?.paths) bad.push(`the re-run: ${JSON.stringify([again.signed, again.books])}`);
  const reg = G.readJson(path.join(h.dir, 'agents', 'registry.json'));
  const row = reg.agents.find((a) => a.slug === 'kin-a');
  const rec = path.join(h.dir, 'ledger', 'passports', 'issued', `${hashes.exit}.json`);
  if (row.residences?.length !== 1 || row.residences[0].exit !== hashes.exit || row.residences[0].residence !== 'both' || !fs.existsSync(rec)) bad.push(`the books: ${JSON.stringify(row.residences)} ${fs.existsSync(rec)}`);
  const third = await V.issueSignRun(h.dir, ctxOf(h), f, hashes, { roles: ['kin', 'gardener'], hex: HEX, hand: true });
  if (G.readJson(path.join(h.dir, 'agents', 'registry.json')).agents.find((a) => a.slug === 'kin-a').residences.length !== 1 || third.signed.length) bad.push('a third run changed the books');
  return [bad.length === 0, bad.join(' | ') || 'residences on the row and a record in the ledger, once; a failure names the exit; a re-run repairs'];
}));

// the kin arrives: the home's passport, complete, taken to the host
async function arrived() {
  const { h, f } = withYes();
  const hashes = hashesOf(h, f);
  await V.issueSignRun(h.dir, ctxOf(h), f, hashes, { roles: ['kin', 'gardener'], hex: HEX, hand: true });
  const file = path.join(SCRATCH, `arrived-${++n}.json`);
  fs.copyFileSync(passportFile(h, 'kin-a'), file);
  return { h, file, exit: hashes.exit };
}
function packageDir(sealed = true) {
  const d = path.join(SCRATCH, `pkg-${++n}`);
  fs.mkdirSync(d);
  fs.writeFileSync(path.join(d, 'attestation.md'), '---\ntype: attestation\n---\nFrom Eisai, with a hand.\n');
  fs.writeFileSync(path.join(d, 'lineage.md'), '---\ntype: lineage\n---\nMade by a rite.\n');
  if (sealed) {
    fs.writeFileSync(path.join(d, '.attestation.md.bonsaisig'), '{"seal":"a"}\n');
    fs.writeFileSync(path.join(d, '.lineage.md.bonsaisig'), '{"seal":"l"}\n');
  }
  return d;
}
const signersFor = (p, slug) => ({
  kin: { fingerprint: slugKey(p, slug).fingerprint, sign: (b) => D.signData(p.hex, p.salts[slug], b).toString('base64') },
  gardener: { fingerprint: slugKey(p, 'gardener-b').fingerprint, hand: true, sign: (b) => D.signData(p.hex, p.salts['gardener-b'], b).toString('base64') },
});

t('PV5-the-enter-lineage-first-link-last', needV(async () => {
  const bad = [];
  const a = await arrived();
  const x = host();
  const flags = { passport: a.file, package: packageDir(), exit: a.exit, slug: 'kin-a' };
  const before = snapshot(x.dir);
  const chk = V.enterCheck(x.dir, ctxOf(x, '2026-11-09'), flags);
  if (snapshot(x.dir) !== before) bad.push('--check wrote something');
  if (chk.plan.problems.length) bad.push(`check: ${JSON.stringify(chk.plan.problems)}`);
  if (chk.plan.shown?.lineage !== 'present, not checked') bad.push(`the lineage reading is ${chk.plan.shown?.lineage}: with no anchor checked, the word is not checked (never verified, never attested)`);
  // the kin's half: the lineage and the mark are in, the link is not
  const r1 = await V.enterSignRun(x.dir, ctxOf(x, '2026-11-09'), flags, chk.plan.hashes, { roles: ['kin'], signers: signersFor(x, 'kin-a') });
  const base = path.join(x.dir, 'ledger', 'passports', 'incoming', 'kin-a');
  for (const rel of ['exit.json', 'vouch.json', 'consent.json', 'lineage/attestation.md', 'lineage/lineage.md', 'lineage/.attestation.md.bonsaisig', 'lineage/.lineage.md.bonsaisig'])
    if (!fs.existsSync(path.join(base, rel))) bad.push(`not in the pot: ${rel}`);
  let row = G.readJson(path.join(x.dir, 'agents', 'registry.json')).agents.find((q) => q.slug === 'kin-a');
  if (row.incoming?.exit !== a.exit || row['carried-from'] || r1.linked) bad.push(`after the kin's half: ${JSON.stringify([row.incoming, row['carried-from'], r1.linked])}`);
  // the host gardener's half: the link, last
  const r2 = await V.enterSignRun(x.dir, ctxOf(x, '2026-11-09'), flags, chk.plan.hashes, { roles: ['gardener'], signers: signersFor(x, 'kin-a') });
  row = G.readJson(path.join(x.dir, 'agents', 'registry.json')).agents.find((q) => q.slug === 'kin-a');
  if (!r2.linked || row.incoming || row['carried-from']?.exit !== a.exit || row['carried-from']?.residence !== 'both') bad.push(`after both: ${JSON.stringify([row.incoming, row['carried-from']])}`);
  if (V.stagingProblems(x.dir, row).length || V.linkProblems(x.dir, G.readJson(path.join(x.dir, 'agents', 'registry.json'))).length) bad.push(`the records or the stamp do not verify: ${JSON.stringify(V.linkProblems(x.dir, G.readJson(path.join(x.dir, 'agents', 'registry.json'))))}`);
  // the exit is spent: a second row cannot take it (ruling 9a), and nothing is written for it
  const y = host();
  const reg = G.readJson(path.join(y.dir, 'agents', 'registry.json'));
  reg.agents.push({ slug: 'kin-q', type: 'shin', shintai: 'own', fingerprint: 'c'.repeat(32), incoming: { exit: a.exit } });
  G.writeJson(path.join(y.dir, 'agents', 'registry.json'), reg);
  const second = V.enterCheck(y.dir, ctxOf(y, '2026-11-09'), flags);
  void second;
  const pre = snapshot(y.dir);
  const e = await fail(() => V.enterSignRun(y.dir, ctxOf(y, '2026-11-09'), flags, chk.plan.hashes, { roles: ['kin'], signers: signersFor(y, 'kin-a') }));
  if (!/spent/.test(e ?? '') || snapshot(y.dir) !== pre) bad.push(`an exit another row holds a mark on: ${e}`);
  return [bad.length === 0, bad.join(' | ') || 'the records and their seals, then the mark, then the signatures, the link last; an exit held by another row is spent and nothing is written'];
}));

t('PV6-staging-and-link-questions', needV(async () => {
  const bad = [];
  const a = await arrived();
  const x = host();
  const flags = { passport: a.file, package: packageDir(), exit: a.exit, slug: 'kin-a' };
  const chk = V.enterCheck(x.dir, ctxOf(x, '2026-11-09'), flags);
  await V.enterSignRun(x.dir, ctxOf(x, '2026-11-09'), flags, chk.plan.hashes, { roles: ['kin', 'gardener'], signers: signersFor(x, 'kin-a') });
  const regPath = path.join(x.dir, 'agents', 'registry.json');
  const row = () => G.readJson(regPath).agents.find((q) => q.slug === 'kin-a');
  if (V.stagingProblems(x.dir, row()).length) bad.push('a complete pot was refused');
  if (V.stagingProblems(x.dir, { slug: 'kin-z' }).length) bad.push('a slug that is not carried was asked');
  const rec = path.join(x.dir, 'ledger', 'passports', 'incoming', 'kin-a', 'consent.json');
  const keep = fs.readFileSync(rec, 'utf8');
  fs.writeFileSync(rec, keep.replace('I will go', 'I was told to go'));
  if (V.stagingProblems(x.dir, row()).map((p) => p.reason).join() !== 'lineage-missing') bad.push('a changed record was taken');
  fs.rmSync(rec);
  if (V.stagingProblems(x.dir, row()).map((p) => p.reason).join() !== 'lineage-missing') bad.push('a missing record was taken');
  // a link with no stamp: the passport at the host is gone
  fs.rmSync(passportFile(x, 'kin-a'));
  const lp = V.linkProblems(x.dir, G.readJson(regPath));
  if (!lp.some((p) => p.reason === 'carried-from')) bad.push(`a link with no stamp: ${JSON.stringify(lp)}`);
  return [bad.length === 0, bad.join(' | ') || 'a complete pot is clean; a changed or missing record, and a link with no stamp, are named'];
}));

t('PV7-the-binary', needV(() => {
  const bad = [];
  const { h, f } = withYes();
  const run = (args, extra = {}) =>
    spawnSync(process.execPath, [path.join(KEYS, 'bin/keys.mjs'), 'passport', ...args], { encoding: 'utf8', timeout: 60000, input: '', env: { ...process.env, ...extra } });
  const flagList = (over = {}) => Object.entries({ ...f, ...over }).flatMap(([k, v]) => [`--${k}`, String(v)]);
  const before = snapshot(h.dir);
  const ok = run(['issue', '--pot', h.dir, '--check', ...flagList()]);
  if (ok.status !== 0 || !/expect: .*exit=/.test(ok.stdout) || snapshot(h.dir) !== before) bad.push(`check: ${ok.status} ${(ok.stderr || ok.stdout).slice(0, 200)}`);
  const moves = run(['issue', '--pot', h.dir, '--check', ...flagList({ residence: 'moves' })]);
  if (moves.status !== 1 || !/moves-later/.test(moves.stdout)) bad.push(`moves: ${moves.status} ${moves.stdout.slice(0, 200)}`);
  const hashes = /expect: (\S+)/.exec(ok.stdout)?.[1] ?? 'exit=' + 'a'.repeat(64);
  const seat = run(['issue', '--pot', h.dir, '--sign', '--as', 'gardener', '--expect', hashes, ...flagList()]);
  if (seat.status !== 2 || !/interactive terminal/.test(seat.stderr) || snapshot(h.dir) !== before) bad.push(`a seat's shell as the gardener: ${seat.status} ${seat.stderr.slice(0, 200)}`);
  const both = run(['issue', '--pot', h.dir, '--check', '--sign', ...flagList()]);
  if (both.status !== 64) bad.push(`--check and --sign together: ${both.status}`);
  const none = run(['issue', '--pot', h.dir, ...flagList()]);
  if (none.status !== 64) bad.push(`neither --check nor --sign: ${none.status}`);
  return [bad.length === 0, bad.join(' | ') || 'check reads and writes nothing and exits 1 on a problem; a seat is refused the gardener before custody; check and sign are one of two'];
}));

// ── F4-1: the attestation against an anchor the host holds for another reason; S5: the package is a stranger's file ──────────
/** A package whose attestation is sealed (seal v2) by `signer`'s key in the pot `p`, about `child` (a fingerprint and a slug in the block); `mutate` changes the text after sealing. */
function sealedPackage(p, { signer = 'kin-a', child = { slug: 'kin-a', fingerprint: slugKey(home0(), 'kin-a').fingerprint }, block = true, mutate = null, withKeyFile = false, sealLink = false } = {}) {
  const d = path.join(SCRATCH, `apkg-${++n}`);
  fs.mkdirSync(d);
  const f = path.join(d, 'attestation.md');
  const id = UL.newUlid();
  const body = block ? `\n\`\`\`\nbunshin-attestation:\n  parent: eisai\n  child: ${child.slug}\n  child_fingerprint: ${child.fingerprint}\n\`\`\`\n` : '\nFrom Eisai, with a hand.\n';
  const text = `---\nid: ${id}\ntype: attestation\n---\n${body}`;
  fs.writeFileSync(f, text);
  const known = p.salts[signer];
  const k = known ? slugKey(p, signer) : G.keyOf(crypto.randomBytes(32).toString('hex'), 'throwaway-stranger');
  const data = SV2.buildV2({ id, signer, role: 'owner', fingerprint: k.fingerprint, timestamp: '2026-10-11T12:00:00Z', target: 'attestation.md', fileHash: EF.blake2b512Hex(fs.readFileSync(f)), custody: null });
  data.signature = known ? D.signData(p.hex, p.salts[signer], SV2.v2Payload(data)).toString('base64') : crypto.sign(null, SV2.v2Payload(data), crypto.generateKeyPairSync('ed25519').privateKey).toString('base64');
  const sealText = `${JSON.stringify(data, null, 2)}\n`;
  const sealFile = path.join(d, '.attestation.md.bonsaisig');
  if (sealLink) {
    const real = path.join(SCRATCH, `realseal-${n}`);
    fs.writeFileSync(real, sealText);
    fs.symlinkSync(real, sealFile);
  } else fs.writeFileSync(sealFile, sealText);
  if (mutate) fs.writeFileSync(f, mutate(text));
  if (withKeyFile && known) fs.writeFileSync(path.join(d, `${signer}-public-key.bin`), Buffer.from(k.raw));
  fs.writeFileSync(path.join(d, 'lineage.md'), '---\ntype: lineage\n---\nMade by a rite.\n');
  return d;
}
let HOME0 = null;
const home0 = () => (HOME0 ??= home());

t('PV9-f4-1-the-attestation-is-read-against-an-anchor-and-says-four-things', needV(async () => {
  const bad = [];
  const x = host();
  const KIN = slugKey(home0(), 'kin-a').fingerprint;
  const reading = async (d, o = {}) => (await V.attestationReadings(d, { anchor: 'pot', hostPot: x.dir, kin: KIN, ...o })).attestation;
  const line = async (d, o = {}) => {
    const a = await arrived();
    const rd = await V.attestationReadings(d, { anchor: 'pot', hostPot: x.dir, kin: KIN, ...o });
    return V.enterCheck(x.dir, ctxOf(x, '2026-11-09'), { passport: a.file, package: d, exit: a.exit, slug: 'kin-a' }, { readings: rd }).plan.shown;
  };
  // (a) under a pot a good seal is HELD, never verified (R1): the fourth word, a reading and not a refusal
  const good = sealedPackage(x);
  const a = await reading(good);
  if (a?.state !== 'held' || a?.status !== 'pot-ok' || !/pot/.test(a?.anchor ?? '')) bad.push(`(a)/(f) a good seal under a rehearsal pot: ${JSON.stringify(a)}`);
  const sa = await line(good);
  if (!/^present, held \(pot-ok\)$/.test(sa?.lineage ?? '') || /attested/.test(sa?.lineage ?? '') || !/rehearsal/.test(sa?.lineageNote ?? '') || !/kin-a \(owner\)/.test(sa?.lineageNote ?? '')) bad.push(`(f) the screen: ${sa?.lineage} / ${sa?.lineageNote}`);
  // (g) the published anchor and the garden pin answer `ok` and read verified; the screen says attested, by whom, and the anchor
  const stub = (status) => ({ verifySidecarFile: () => ({ status, accepted: true, meta: { signer: 'chisai', role: 'owner' } }), verifySidecarFilePublished: async () => ({ status, accepted: true, meta: { signer: 'chisai', role: 'owner' } }) });
  const root = path.join(SCRATCH, 'a-root');
  fs.mkdirSync(root, { recursive: true });
  for (const [anchor, o] of [['published', {}], ['garden', { root }]]) {
    const g = (await V.attestationReadings(good, { anchor, kin: KIN, deps: stub('ok'), ...o })).attestation;
    if (g?.state !== 'verified' || g?.signer !== 'chisai' || g?.role !== 'owner') bad.push(`(g) ${anchor} with ok: ${JSON.stringify(g)}`);
    const sh = (await V.attestationReadings(good, { anchor, kin: KIN, deps: stub('ok'), ...o }));
    const arr = await arrived();
    const shown = V.enterCheck(x.dir, ctxOf(x, '2026-11-09'), { passport: arr.file, package: good, exit: arr.exit, slug: 'kin-a' }, { readings: sh }).plan.shown;
    if (shown?.lineage !== 'attested' || !/by chisai \(owner\)/.test(shown?.lineageNote ?? '')) bad.push(`(g) the screen under ${anchor}: ${shown?.lineage} / ${shown?.lineageNote}`);
  }
  // (h) a stub that answers the string pot-ok under the published or garden anchor is not verified: a pot's word is not borrowed
  for (const [anchor, o] of [['published', {}], ['garden', { root }]]) {
    const h = (await V.attestationReadings(good, { anchor, kin: KIN, deps: stub('pot-ok'), ...o })).attestation;
    if (h?.state === 'verified' || h?.state === 'held') bad.push(`(h) ${anchor} borrowed a pot's word: ${JSON.stringify(h)}`);
  }
  // and a pot's `ok` is held by the ANCHOR, whatever the status word: a stub `ok` under pot reads held, never verified
  const hs = (await V.attestationReadings(good, { anchor: 'pot', hostPot: x.dir, kin: KIN, deps: { verifySidecarFile: () => ({ status: 'ok', accepted: true, meta: { signer: 'kin-a', role: 'owner' } }) } })).attestation;
  if (hs?.state !== 'held') bad.push(`a pot's ok read as ${hs?.state}`);
  // a pot that is not a declared rehearsal and not pinned is not checked, with potTrust's own words
  const real = path.join(SCRATCH, `notlab-${++n}`);
  fs.cpSync(x.dir, real, { recursive: true });
  const gj = G.readJson(path.join(real, 'garden.json'));
  delete gj['lab-preview'];
  G.writeJson(path.join(real, 'garden.json'), gj);
  const nl = await reading(good, { hostPot: real });
  if (nl?.state !== 'not checked' || !/rehearsal|pinned/.test(nl?.reason ?? '')) bad.push(`a pot neither rehearsal nor pinned: ${JSON.stringify(nl)}`);
  // (b) one byte changed: unverified, hash-mismatch
  const b = await reading(sealedPackage(x, { mutate: (t0) => t0.replace('eisai', 'eisau') }));
  if (b?.state !== 'unverified' || b?.status !== 'hash-mismatch') bad.push(`(b) one byte changed: ${JSON.stringify(b)}`);
  // (c) a signer the anchor does not hold: unverified, unknown-signer
  const c = await reading(sealedPackage(x, { signer: 'stranger' }));
  if (c?.state !== 'unverified' || c?.status !== 'unknown-signer') bad.push(`(c) a signer the anchor does not hold: ${JSON.stringify(c)}`);
  // (d) the package carries a key file of its own for that signer beside the attestation: no change, and not verified
  const d = await reading(sealedPackage(x, { signer: 'stranger', withKeyFile: true }));
  if (d?.state === 'verified' || d?.state === 'held') bad.push(`(d) the package's own key file anchored its own attestation: ${JSON.stringify(d)}`);
  // (e) the verifier throws: not checked, with the message; never unverified
  const e = await reading(good, { deps: { verifySidecarFile: () => { throw new Error('the verifier could not run'); } } });
  if (e?.state !== 'not checked' || !/could not run/.test(e?.reason ?? '')) bad.push(`(e) a throwing verifier: ${JSON.stringify(e)}`);
  const noPot = (await V.attestationReadings(good, { anchor: 'pot', kin: KIN })).attestation;
  if (noPot?.state !== 'not checked') bad.push(`an anchor that was not named is not a check: ${JSON.stringify(noPot)}`);
  const odd = (await V.attestationReadings(good, { anchor: 'the-package', kin: KIN })).attestation;
  if (odd?.state !== 'not checked') bad.push(`a made-up anchor: ${JSON.stringify(odd)}`);
  // R4: could not ask is not the same as was told no
  for (const status of ['keys-unreachable', 'answer-malformed', 'answer-unsigned']) {
    const u = (await V.attestationReadings(good, { anchor: 'published', kin: KIN, deps: { verifySidecarFilePublished: async () => ({ status, reason: `the site said ${status}` }) } })).attestation;
    if (u?.state !== 'not checked' || !u.reason?.includes(status)) bad.push(`R4 ${status}: ${JSON.stringify(u)}`);
  }
  // no reading handed in: not checked, never unverified
  const bare = V.packageOf(good);
  if (bare.reading.attestation !== 'not checked' || !bare.reading.attestationDetail) bad.push(`no reading handed in: ${bare.reading.attestation}`);
  if (JSON.stringify(await V.attestationReadings(null)) !== '{}') bad.push('no package, a reading anyway');
  return [bad.length === 0, bad.join(' | ') || 'a pot\'s yes is held (present, held (pot-ok), a rehearsal, never attested); the published keys and a pinned root say verified (attested, by whom); a pot\'s word is not borrowed; a changed byte and a stranger are unverified; the package anchors nothing; a throw, no anchor, or an unasked site is not checked'];
}));

t('PV14-f4-r2-attested-is-about-this-kin-r3-the-seal-must-be-the-one-copied', needV(async () => {
  const bad = [];
  const x = host();
  const KIN = slugKey(home0(), 'kin-a').fingerprint;
  const OTHER = { slug: 'kin-q', fingerprint: 'd'.repeat(32) };
  const rd = async (d, kin = KIN) => (await V.attestationReadings(d, { anchor: 'pot', hostPot: x.dir, kin })).attestation;
  // R2: the signer is in the reading; the child must be the entering kin
  const mine = await rd(sealedPackage(x));
  if (mine?.signer !== 'kin-a' || mine?.role !== 'owner') bad.push(`the signer is not in the reading: ${JSON.stringify(mine)}`);
  const other = await rd(sealedPackage(x, { child: OTHER }));
  if (other?.state !== 'unverified' || !/kin-q/.test(other?.status ?? '') || !/not this kin/.test(other?.status ?? '')) bad.push(`another kin's genuine attestation: ${JSON.stringify(other)}`);
  const noBlock = await rd(sealedPackage(x, { block: false }));
  if (noBlock?.state !== 'not checked' || !/child_fingerprint/.test(noBlock?.reason ?? '')) bad.push(`an attestation with no block: ${JSON.stringify(noBlock)}`);
  const noKin = (await V.attestationReadings(sealedPackage(x), { anchor: 'pot', hostPot: x.dir })).attestation;
  if (noKin?.state !== 'not checked') bad.push(`no entering kin named: ${JSON.stringify(noKin)}`);
  // the control: one well-formed child block reads held under a pot (the two-child case is PV16)
  const dbl = await rd(sealedPackage(x, { mutate: null, block: true, child: { slug: 'kin-a', fingerprint: KIN } }));
  if (dbl?.state !== 'held') bad.push(`the control: ${JSON.stringify(dbl)}`);
  // R3: a seal that is a link is not read through, and the screen does not say attested for a seal that is not coming
  const link = sealedPackage(x, { sealLink: true });
  const lr = await rd(link);
  if (lr?.state !== 'not checked' || !/regular file/.test(lr?.reason ?? '')) bad.push(`a symlinked seal: ${JSON.stringify(lr)}`);
  const a = await arrived();
  const pkgs = V.packageOf(link, { attestation: { state: 'verified', anchor: 'the published keys', signer: 'chisai', role: 'owner' } });
  const shown = V.enterCheck(x.dir, ctxOf(x, '2026-11-09'), { passport: a.file, package: link, exit: a.exit, slug: 'kin-a' }, { readings: { attestation: { state: 'verified', anchor: 'the published keys', signer: 'chisai', role: 'owner' } } }).plan.shown;
  if (shown?.lineage === 'attested' || !/regular file/.test(shown?.lineageNote ?? '')) bad.push(`attested for a seal that is not copied: ${shown?.lineage} / ${shown?.lineageNote}`);
  if (pkgs.attestationSeal !== undefined) bad.push('a symlinked seal was copied');
  return [bad.length === 0, bad.join(' | ') || 'the signer is in the reading; another kin\'s attestation, a missing block and an unnamed kin are not attested; a symlinked seal is not checked and the screen never says attested for a seal that is not copied'];
}));

t('PV10-f4-s5-the-package-is-a-strangers-file', needV(async () => {
  const bad = [];
  const mk = () => {
    const d = path.join(SCRATCH, `spkg-${++n}`);
    fs.mkdirSync(d);
    fs.writeFileSync(path.join(d, 'lineage.md'), '---\ntype: lineage\n---\nMade by a rite.\n');
    return d;
  };
  // a link to a file of the host's is not read
  const secret = path.join(SCRATCH, 'host-secret.md');
  fs.writeFileSync(secret, 'a file of this host');
  const d1 = mk();
  fs.symlinkSync(secret, path.join(d1, 'attestation.md'));
  const p1 = V.packageOf(d1);
  if (p1.attestation !== null || !p1.unreadable?.some((u) => /regular file/.test(u.why))) bad.push(`a symlink was read: ${JSON.stringify(p1.attestation)}`);
  // a record over the cap is not read
  const d2 = mk();
  fs.writeFileSync(path.join(d2, 'attestation.md'), 'x'.repeat(1024 * 1024 + 1));
  const p2 = V.packageOf(d2);
  if (p2.attestation !== null || !p2.unreadable?.some((u) => /over/.test(u.why))) bad.push('an oversize record was read');
  // bytes that are not UTF-8 would be rewritten: not copied
  const d3 = mk();
  fs.writeFileSync(path.join(d3, 'attestation.md'), Buffer.from([0x66, 0xff, 0xfe, 0x66]));
  const p3 = V.packageOf(d3);
  if (p3.attestation !== null || !p3.unreadable?.some((u) => /UTF-8/.test(u.why))) bad.push('a non-UTF-8 record was taken');
  // the screen says present, not verified with the reason, and the pot's note does not claim "not attested"
  const a = await arrived();
  const x = host();
  const chk = V.enterCheck(x.dir, ctxOf(x, '2026-11-09'), { passport: a.file, package: d3, exit: a.exit, slug: 'kin-a' });
  const f = E_.incomingFiles(JSON.parse(fs.readFileSync(a.file, 'utf8')), 'kin-a', chk.input.package, 'ledger/passports/incoming', a.exit);
  const note = f.find((q) => /NOT-COPIED/.test(q.path));
  if (chk.plan.shown?.lineage !== 'present, not verified' || !/UTF-8/.test(chk.plan.shown?.lineageNote ?? '')) bad.push(`the screen: ${chk.plan.shown?.lineage} / ${chk.plan.shown?.lineageNote}`);
  if (!note || !/not copied/.test(note.text)) bad.push('the pot\'s note does not say a record was not copied');
  // an ordinary package is read byte for byte
  const d4 = mk();
  const p4 = V.packageOf(d4);
  if (p4.lineage !== fs.readFileSync(path.join(d4, 'lineage.md'), 'utf8') || p4.unreadable) bad.push('an ordinary record was not read as it is');
  return [bad.length === 0, bad.join(' | ') || 'a link, an oversize file and non-UTF-8 bytes are not copied, are said on the screen with the reason, and the note does not call the lineage "not attested"; an ordinary record is read as it is'];
}));

t('PV11-f4-the-re-slug-through-the-verbs-the-kins-half-then-the-gardeners-and-the-slug-defaults-to-the-consents', needV(async () => {
  const bad = [];
  // the kin chose kin-a-red at the host, in the consent
  const { h, f } = withYes({ 'host-slug': 'kin-a-red' });
  await V.issueSignRun(h.dir, ctxOf(h), f, hashesOf(h, f), { roles: ['kin', 'gardener'], hex: HEX, hand: true });
  const file = path.join(SCRATCH, `arrived-${++n}.json`);
  fs.copyFileSync(passportFile(h, 'kin-a'), file);
  const exit = JSON.parse(fs.readFileSync(file, 'utf8')).certificates.find((i) => i?.statement?.format === 'bonsai-garden-exit/1');
  const exitHash = PS.exitHash(exit);
  const x = pot({ name: 'kobun', garden: '01M6XP2MNH3E81MH66VNNWG67T', gardener: 'gardener-b', hex: HOST_HEX, namespace: '花月庭', kin: ['kin-a-red'] });
  const flags = { passport: file, package: packageDir(), exit: exitHash }; // no --slug: the consent's host-slug is the default
  const chk = V.enterCheck(x.dir, ctxOf(x, '2026-11-09'), flags);
  if (chk.plan.problems.length) return [false, `the check with no --slug: ${JSON.stringify(chk.plan.problems)}`];
  if (chk.input.kin.slug !== 'kin-a-red') bad.push(`the slug defaulted to ${chk.input.kin.slug}, not the consent's kin-a-red`);
  // the gardener alone, on a host that holds no kin's half yet: refused kin-first, nothing written
  const before = snapshot(x.dir);
  const early = await fail(() => V.enterSignRun(x.dir, ctxOf(x, '2026-11-09'), flags, chk.plan.hashes, { roles: ['gardener'], signers: signersFor(x, 'kin-a-red') }));
  if (!/kin-first/.test(early ?? '') || snapshot(x.dir) !== before) bad.push(`the gardener first: ${early}`);
  // the kin's half in one call, the gardener's in a second; the second finds the first
  const r1 = await V.enterSignRun(x.dir, ctxOf(x, '2026-11-09'), flags, chk.plan.hashes, { roles: ['kin'], signers: signersFor(x, 'kin-a-red') });
  const mine = JSON.parse(fs.readFileSync(passportFile(x, 'kin-a-red'), 'utf8'));
  if (r1.rel !== 'agents/kin-a-red/identity/passport.json' || mine.slug !== 'kin-a-red') bad.push(`after the kin's half: ${r1.rel} says ${mine.slug}`);
  const chk2 = V.enterCheck(x.dir, ctxOf(x, '2026-11-09'), flags);
  const r2 = await V.enterSignRun(x.dir, ctxOf(x, '2026-11-09'), flags, chk2.plan.hashes, { roles: ['gardener'], signers: signersFor(x, 'kin-a-red') });
  const row = G.readJson(path.join(x.dir, 'agents', 'registry.json')).agents.find((q) => q.slug === 'kin-a-red');
  if (!r2.linked || row['carried-from']?.exit !== exitHash || row.incoming) bad.push(`after both: ${JSON.stringify([row.incoming, row['carried-from']])}`);
  if (JSON.parse(fs.readFileSync(passportFile(x, 'kin-a-red'), 'utf8')).slug !== 'kin-a-red') bad.push('the slug changed back');
  return [bad.length === 0, bad.join(' | ') || 'the slug defaults to the consent\'s host-slug; the gardener first is refused kin-first and nothing is written; the kin\'s half and the gardener\'s, in two calls, share one re-slugged file and the link is last'];
}));

t('PV12-f4-s6-the-terminals-checks-come-before-the-screen-the-pair-and-custody-in-source-order', needV(() => {
  // a spawned binary has no terminal, so `no-hand` answers first and these lines are unreachable in a test: the rows are the source's order (the planner's PK7 form)
  const bad = [];
  const src = fs.readFileSync(path.join(KEYS, 'bin/keys.mjs'), 'utf8');
  const cut = (from, to) => {
    const a = src.indexOf(from);
    const b = src.indexOf(to, a + 1);
    return a < 0 || b < 0 ? null : src.slice(a, b);
  };
  const enter = cut("    // enter\n    const kept", "    unsealedNote(ctx.pot, [r.rel, 'agents/registry.json'");
  const issue = cut("    if (sub === 'issue') {", '    // enter\n');
  const consent = cut("    if (sub === 'consent') {", "    if (sub === 'issue') {");
  if (!enter || !issue || !consent) return [false, 'a branch of cmdPassport was not found'];
  const first = (text, needles) => Math.min(...needles.map((q) => (text.indexOf(q) < 0 ? Infinity : text.indexOf(q))));
  const before = (text, name, call, late) => {
    const c = text.indexOf(call);
    if (c < 0) return bad.push(`${name}: ${call} is not called`);
    const l = first(text, late);
    if (!(c < l)) bad.push(`${name}: ${call} comes after ${late.find((q) => text.indexOf(q) === l)}`);
  };
  const LATE = ['term.say(', 'term.ask(', 'readMaster('];
  before(enter, 'enter', 'PV.kinFirstEnter(', LATE);
  before(enter, 'enter', 'PV.expectChanged(', LATE);
  before(issue, 'issue', 'PV.kinFirstIssue(', LATE);
  before(issue, 'issue', 'PV.expectChanged(', LATE);
  before(consent.slice(consent.indexOf('const expect')), 'consent', 'PV.consentChanged(', ['readMaster(']);
  before(consent.slice(consent.indexOf('const expect')), 'consent', 'PV.consentPlan(', ['readMaster(']);
  // S3: the host's custody is read for the kin only when the kin's own key signs here (not a kept key)
  const hostRead = enter.indexOf('readMaster(ctx, g)');
  const guard = enter.lastIndexOf("roles.includes('kin') && !kept", hostRead);
  if (hostRead < 0 || guard < 0 || hostRead - guard > 200) bad.push("enter: the host's custody is read for a kept-key kin");
  // S4: a missing signing salt is a refusal in the terminal's signers and in the library's
  for (const k of ['gs', 'ks', 'hs']) if (!new RegExp(`!${k}\\) throw refuse\\(\`custody: `).test(enter)) bad.push(`enter: the ${k} signer is not held to a salt`);
  if (!/has no signing salt/.test(fs.readFileSync(path.join(KEYS, 'lib/passport-verbs.mjs'), 'utf8'))) bad.push('verbs: mk is not held to a salt');
  return [bad.length === 0, bad.join(' | ') || 'in source order: the kin-first and the expect checks come before the screen, the pair and custody (enter and issue); the consent plans before it reads custody; the host\'s custody is not read for a kept-key kin; every signer is held to a salt'];
}));

t('PV13-f4-s4-a-missing-signing-salt-is-a-custody-refusal-not-a-stack', needV(async () => {
  const bad = [];
  const { h, f } = withYes();
  const hashes = hashesOf(h, f);
  const ctx = ctxOf(h);
  ctx.locks = structuredClone(ctx.locks);
  delete ctx.locks.agents['kin-a'].signing_salt;
  const before = snapshot(h.dir);
  const e = await fail(() => V.issueSignRun(h.dir, ctx, f, hashes, { roles: ['kin'], hex: HEX, hand: false }));
  if (!/custody/.test(e ?? '') || !/no signing salt/.test(e ?? '') || snapshot(h.dir) !== before) bad.push(`the kin without a salt: ${e}`);
  const ctx2 = ctxOf(h);
  ctx2.locks = structuredClone(ctx2.locks);
  delete ctx2.locks.agents['gardener-a'].signing_salt;
  const e2 = await fail(() => V.issueSignRun(h.dir, ctx2, f, hashes, { roles: ['gardener'], hex: HEX, hand: true }));
  if (!/custody|kin-first/.test(e2 ?? '') || snapshot(h.dir) !== before) bad.push(`the gardener without a salt: ${e2}`);
  return [bad.length === 0, bad.join(' | ') || 'a kin or a gardener with no signing salt is refused as custody, nothing written'];
}));

t('PV8-fill-bodies-and-certificate-verify-ask-the-two-questions', needV(async () => {
  const bad = [];
  const a = await arrived();
  const x = host();
  const flags = { passport: a.file, package: packageDir(), exit: a.exit, slug: 'kin-a' };
  const chk = V.enterCheck(x.dir, ctxOf(x, '2026-11-09'), flags);
  await V.enterSignRun(x.dir, ctxOf(x, '2026-11-09'), flags, chk.plan.hashes, { roles: ['kin'], signers: signersFor(x, 'kin-a') });
  const run = (verb, args) => spawnSync(process.execPath, [path.join(KEYS, 'bin/keys.mjs'), ...verb, '--pot', x.dir, ...args], { encoding: 'utf8', timeout: 60000, input: '' });
  const choices = path.join(SCRATCH, `choices-${++n}.json`);
  fs.writeFileSync(choices, JSON.stringify({ garden: x.g.garden, kin: {} }));
  // a marked slug whose records are in the pot: fill-bodies does not refuse for the lineage
  const ok = run(['fill-bodies'], ['--choices', choices, '--check']);
  if (/lineage comes before the body/.test(ok.stderr)) bad.push(`fill-bodies refused a slug whose records are in the pot: ${ok.stderr.slice(0, 200)}`);
  // one record gone: fill-bodies refuses, writes nothing
  const rec = path.join(x.dir, 'ledger', 'passports', 'incoming', 'kin-a', 'vouch.json');
  const keep = fs.readFileSync(rec, 'utf8');
  fs.rmSync(rec);
  const before = snapshot(x.dir);
  const no = run(['fill-bodies'], ['--choices', choices]);
  if (no.status !== 2 || !/lineage comes before the body/.test(no.stderr) || snapshot(x.dir) !== before) bad.push(`fill-bodies with a record gone: ${no.status} ${no.stderr.slice(0, 200)}`);
  fs.writeFileSync(rec, keep);
  // certificate verify: a mark with no signed link yet has a stamp in the passport (the kin's half) but not the link; a link with no stamp is a finding
  const cv = run(['certificate', 'verify'], []);
  if (/carried-from/.test(cv.stdout)) bad.push(`a mark with its stamp was a finding: ${cv.stdout.slice(0, 300)}`);
  await V.enterSignRun(x.dir, ctxOf(x, '2026-11-09'), flags, chk.plan.hashes, { roles: ['gardener'], signers: signersFor(x, 'kin-a') });
  fs.rmSync(passportFile(x, 'kin-a'));
  const cv2 = run(['certificate', 'verify'], []);
  if (!/FAIL\s+carried-from/.test(cv2.stdout)) bad.push(`a link with no stamp was not a finding: ${cv2.stdout.slice(0, 300)}`);
  return [bad.length === 0, bad.join(' | ') || 'fill-bodies refuses a carried slug without its records and writes nothing; certificate verify names a link with no stamp'];
}));

t('PV15-r5-exitKinFingerprint-reads-the-exit-kin-from-the-passport-file', needV(async () => {
  const bad = [];
  const a = await arrived();
  const KIN = slugKey(home0(), 'kin-a').fingerprint;
  if (V.exitKinFingerprint(a.file, a.exit) !== KIN) bad.push('the named exit');
  if (V.exitKinFingerprint(a.file, null) !== KIN) bad.push('the only exit');
  if (V.exitKinFingerprint(a.file, 'f'.repeat(64)) !== null) bad.push('an unknown exit');
  if (V.exitKinFingerprint(path.join(SCRATCH, 'no-such.json'), null) !== null) bad.push('a missing file');
  return [bad.length === 0, bad.join(' | ') || 'the kin fingerprint is read for the named and the only exit, null otherwise'];
}));

t('PV16-r5-two-child-fingerprints-are-not-read', needV(async () => {
  const KIN = slugKey(home0(), 'kin-a').fingerprint;
  const d = path.join(SCRATCH, `two-${++n}`);
  fs.mkdirSync(d);
  fs.writeFileSync(path.join(d, 'attestation.md'), `---\ntype: attestation\n---\n  child: kin-a\n  child_fingerprint: ${KIN}\n  child_fingerprint: ${'d'.repeat(32)}\n`);
  fs.writeFileSync(path.join(d, '.attestation.md.bonsaisig'), '{"seal":"a"}\n');
  const stub = { verifySidecarFilePublished: async () => ({ status: 'ok', accepted: true, meta: { signer: 'chisai', role: 'owner' } }) };
  const r = (await V.attestationReadings(d, { anchor: 'published', kin: KIN, deps: stub })).attestation;
  return [r?.state === 'not checked' && /more than one/.test(r?.reason ?? ''), JSON.stringify(r)];
}));

// ── the origin form's two anchor routes, wired to the CLI (spec §2.3, Mori-shin's read of b744b62): `--published-keys` and `--pins` ────────────────────────
// The reader takes the published list and the pins as INPUTS and fetches nothing; the verbs are where they are got. The fetch is the site's key route, by fingerprint, one key at a time
// (`GET /keys/<fp>.hex`, the key's 64 hex): a key that does not hash to the fingerprint asked is no key of that list, and a refusal or a dead network leaves the key off the list (`not anchored`, never a throw).
const originCase = () => {
  const fx = FH?.hostFixtures?.().find((x) => x.name === 'ok-origin-form-published-keys-for-both');
  const st = fx ? PS.readPassport(fx.passport).exits[0].value.statement : null;
  return fx && st ? { fx, kin: st.kin, gardener: st.gardener } : null;
};
const hexOfB64 = (b64) => Buffer.from(b64, 'base64').toString('hex');
/** A fetch that serves the site's key route for the given { fp: hex } and records what it was asked. */
const siteFor = (keys, { status = 200, throws = false, body = null } = {}) => {
  const asked = [];
  const fetchImpl = async (url, init = {}) => {
    asked.push({ url: String(url), method: init.method ?? 'GET', body: init.body ?? null });
    if (throws) throw new Error('network is down');
    const m = /\/keys\/([0-9a-f]{32})\.hex$/.exec(String(url));
    const hex = m && keys[m[1]];
    if (!hex) return new Response('not found\n', { status: 404 });
    return new Response(body ?? `${hex}\n`, { status });
  };
  return { fetchImpl, asked };
};
const anchorWord = (c, anchors) => {
  const r = V.hostChecks(c.fx.passport, { ...c.fx.input, anchors });
  return { word: r.anchor, problems: (r.problems ?? []).map((p) => p.reason) };
};

t('PV17-the-flags-exist-the-binary-takes-them-and-the-usage-names-them', needV(() => {
  const bad = [];
  if (typeof V.publishedKeysFor !== 'function') bad.push('lib/passport-verbs.mjs exports no publishedKeysFor');
  if (typeof V.anchorsFor !== 'function') bad.push('lib/passport-verbs.mjs exports no anchorsFor');
  const r = spawnSync(process.execPath, [path.join(KEYS, 'bin/keys.mjs'), 'passport', 'enter', '--check', '--pot', path.join(SCRATCH, 'no-such-pot'), '--passport', path.join(SCRATCH, 'none.json'), '--pins', `kin-a=${'a'.repeat(32)}`, '--published-keys'], { encoding: 'utf8', timeout: 60000, input: '' });
  if (r.status === 64 || /unknown|not a flag|needs a value/i.test(r.stderr)) bad.push(`the binary refuses the flags as usage: ${r.status} ${r.stderr.slice(0, 160)}`);
  const usage = spawnSync(process.execPath, [path.join(KEYS, 'bin/keys.mjs'), '--help'], { encoding: 'utf8', timeout: 60000, input: '' });
  const text = usage.stdout + usage.stderr;
  if (!/--pins/.test(text) || !/--published-keys/.test(text)) bad.push('the usage names neither or only one of --pins and --published-keys');
  // the wiring itself (no network in a test): the published route is asked only when the flag is given, from the exit's two fingerprints, and what it got reaches both the check and the signing run
  const src = fs.readFileSync(path.join(KEYS, 'bin/keys.mjs'), 'utf8');
  if (!/if \(ctx\.f\['published-keys'\]\) \{[^}]{0,200}PV\.publishedKeysFor\(PV\.exitKeyFingerprints\(ctx\.f\.passport/.test(src)) bad.push('keys.mjs asks the published keys only under --published-keys, for the exit\'s two fingerprints: not found');
  if (!/PV\.enterCheck\(ctx\.pot, c, ctx\.f, \{[^}]*published[^}]*\}\)/.test(src) || !/PV\.enterSignRun\([^\n]*opts: \{[^}]*published[^}]*\}/.test(src)) bad.push('the published list does not reach both the check and the signing run');
  return [bad.length === 0, bad.join(' | ') || 'both helpers exist, the binary takes both flags, the usage names them, the published list reaches the check and the signing run'];
}));

t('PV18-the-published-route-asks-the-key-route-by-fingerprint-and-believes-only-a-key-that-hashes-to-it', needV(async () => {
  const c = originCase();
  if (!c || !V.publishedKeysFor) return [false, 'no origin-form fixture or no publishedKeysFor'];
  const bad = [];
  const keys = { [c.kin.fingerprint]: hexOfB64(c.kin['public-key']), [c.gardener.fingerprint]: hexOfB64(c.gardener['public-key']) };
  const site = siteFor(keys);
  const got = await V.publishedKeysFor([c.kin.fingerprint, c.gardener.fingerprint], { fetchImpl: site.fetchImpl });
  const fps = (got.list ?? []).map((k) => k.fingerprint).sort().join();
  if (fps !== [c.kin.fingerprint, c.gardener.fingerprint].sort().join()) bad.push(`the list holds ${fps}`);
  if (site.asked.length !== 2 || site.asked.some((a) => a.method !== 'GET' || a.body !== null || !/^https:\/\/bon-sai\.garden\/keys\/[0-9a-f]{32}\.hex$/.test(a.url))) bad.push(`the site was asked ${JSON.stringify(site.asked)}`);
  // the word, through the host's own check
  const w = anchorWord(c, { published: got.list });
  if (w.word !== 'anchored by the published keys' || w.problems.length) bad.push(`both keys on the list read ${w.word} ${w.problems}`);
  // a key that is not the key of the fingerprint asked: dropped, said
  const other = { ...keys, [c.kin.fingerprint]: hexOfB64(c.gardener['public-key']) };
  const wrong = await V.publishedKeysFor([c.kin.fingerprint, c.gardener.fingerprint], { fetchImpl: siteFor(other).fetchImpl });
  if ((wrong.list ?? []).some((k) => k.fingerprint === c.kin.fingerprint) || !(wrong.notes ?? []).length) bad.push(`a key that does not hash to its fingerprint was believed or not said: ${JSON.stringify(wrong)}`);
  // a body that is not 64 hex, a refusal, a dead network: none believed, none thrown
  for (const [label, opts] of [['a body that is not a key', { body: 'hello\n' }], ['a 500', { status: 500 }], ['a dead network', { throws: true }]]) {
    const r = await V.publishedKeysFor([c.kin.fingerprint, c.gardener.fingerprint], { fetchImpl: siteFor(keys, opts).fetchImpl }).catch((e) => ({ threw: e.message }));
    if (r.threw || (r.list ?? []).length || !(r.notes ?? []).length) bad.push(`${label}: ${JSON.stringify(r)}`);
    else if (anchorWord(c, { published: r.list }).word !== 'not anchored') bad.push(`${label} did not read not anchored`);
  }
  // a fingerprint that is not 32 hex is not asked at all
  const s2 = siteFor(keys);
  await V.publishedKeysFor(['../../etc', 'ABCDEF'], { fetchImpl: s2.fetchImpl });
  if (s2.asked.length) bad.push(`a malformed fingerprint was sent: ${JSON.stringify(s2.asked)}`);
  return [bad.length === 0, bad.join(' | ') || 'two GETs by fingerprint and nothing else; a key must hash to its fingerprint; a wrong key, a bad body, a 500, a dead network and a malformed fingerprint leave the key off the list and read not anchored'];
}));

t('PV19-the-pin-route-and-one-route-for-both-keys', needV(async () => {
  const c = originCase();
  if (!c || !V.anchorsFor || !V.publishedKeysFor) return [false, 'no origin-form fixture or no anchorsFor'];
  const bad = [];
  const pinFlag = (kin = c.kin.fingerprint, gard = c.gardener.fingerprint) => `${c.kin.slug}=${kin},${c.gardener.slug}=${gard}`;
  const word = (anchors) => anchorWord(c, anchors);
  const pins = word(V.anchorsFor({ pins: pinFlag() }, []));
  if (pins.word !== 'anchored by pin' || pins.problems.length) bad.push(`both keys pinned read ${pins.word} ${pins.problems}`);
  const keys = { [c.kin.fingerprint]: hexOfB64(c.kin['public-key']), [c.gardener.fingerprint]: hexOfB64(c.gardener['public-key']) };
  const both = (await V.publishedKeysFor([c.kin.fingerprint, c.gardener.fingerprint], { fetchImpl: siteFor(keys).fetchImpl })).list;
  const pub = word(V.anchorsFor({}, both));
  if (pub.word !== 'anchored by the published keys') bad.push(`both keys published read ${pub.word}`);
  // a key on only one route reads not anchored, and is no refusal
  const kinOnly = (await V.publishedKeysFor([c.kin.fingerprint], { fetchImpl: siteFor(keys).fetchImpl })).list;
  const half = [
    ['the kin published, the gardener nowhere', V.anchorsFor({}, kinOnly)],
    ['the gardener pinned, the kin nowhere', V.anchorsFor({ pins: `${c.gardener.slug}=${c.gardener.fingerprint}` }, [])],
    ['the kin published and the gardener pinned', V.anchorsFor({ pins: `${c.gardener.slug}=${c.gardener.fingerprint}` }, kinOnly)],
    ['the kin pinned and the gardener published', V.anchorsFor({ pins: `${c.kin.slug}=${c.kin.fingerprint}` }, both.filter((k) => k.fingerprint === c.gardener.fingerprint))],
  ];
  for (const [label, a] of half) {
    const w = word(a);
    if (w.word !== 'not anchored' || w.problems.length) bad.push(`${label}: ${w.word} ${w.problems}`);
  }
  // a pin that names another fingerprint is the host's own refusal; a pin flag that is not slug=32hex is the tool's, before anything is read
  const mism = word(V.anchorsFor({ pins: pinFlag('b'.repeat(32)) }, []));
  if (!mism.problems.includes('pin-mismatch')) bad.push(`a pin for another fingerprint: ${mism.word} ${mism.problems}`);
  for (const junk of ['kin-a', 'kin-a=zz', `kin-a=${'a'.repeat(32)},kin-a=${'b'.repeat(32)}`, '']) {
    const e = await fail(() => V.anchorsFor({ pins: junk }, []));
    if (!e) bad.push(`--pins ${JSON.stringify(junk)} was taken`);
  }
  // the home form's pin-root still works and the new inputs add nothing to it
  const home = V.anchorsFor({ 'pin-root': 'c'.repeat(32) }, []);
  if (home.pinnedRoot !== 'c'.repeat(32) || home.pins || (home.published ?? []).length) bad.push(`the home form's pin-root changed: ${JSON.stringify(home)}`);
  return [bad.length === 0, bad.join(' | ') || 'both pinned: by pin; both published: by the published keys; one key on a route, or the two on different routes: not anchored, no refusal; a wrong pin is pin-mismatch; a bad --pins is refused before anything is read'];
}));

// ── the origin garden as a home (spec-passport §2.3): no root; its keyring (the older shape) and its bodies are outside its pot ──────────────────────────────
// A pot with `role: "origin"` in pot.json, a garden.json whose root-fingerprint is null, the public keys under agents/<slug>/identity/, and NO locked-salts.json and NO SKILL.md in it; the tree beside it
// holds tools/keyring/locked-salts.json (identity_salt and signing_salt per slug, no identity_kanji_full) and agents/<slug>/SKILL.md. Every key is a THROWAWAY from a random master salt.
const [I_] = await imp('lib/passport-issue.mjs');
const [NS] = await imp('../bonsai-garden-mark/namespace.mjs');
const needO = (fn) => needV(() => (V.originHomeOf && NS && I_ ? fn() : [false, 'no originHomeOf in this copy of lib/passport-verbs.mjs']));
const sha256hex = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');
/** A salt whose sha256 makes an ID the fingerprint attests to the extent asked: n = 2, the first two kanji (about a million tries); n = 1, the first and not the second; n = 0, not even the first. */
function identitySaltFor(slug, fpHex, n) {
  const fb = Buffer.from(fpHex, 'hex');
  for (let i = 0; ; i++) {
    const salt = `${slug}-id#${i}`;
    const d = crypto.createHash('sha256').update(salt, 'utf8').digest();
    const first = d[0] === fb[0] && d[1] >> 6 === fb[1] >> 6; // bits 0 to 9
    const second = (d[1] & 63) === (fb[1] & 63) && d[2] >> 4 === fb[2] >> 4; // bits 10 to 19
    if (n === 2 ? first && second : n === 1 ? first && !second : !first) return salt;
  }
}
let ON = 0;
const GARDENER_O = 'gardener-o';
function originFixture({ kin = ['kin-a', 'kin-b'], attests = { 'kin-b': 1 } } = {}) {
  const dir = path.join(SCRATCH, `origin${++ON}`);
  const pot = path.join(dir, 'pot');
  const tree = path.join(dir, 'tree');
  const hex = crypto.randomBytes(32).toString('hex');
  const garden = UL.newUlid();
  const salts = {};
  const idSalts = {};
  const ids = {};
  const keyring = { schema_version: 1, agents: {} };
  const agents = [{ slug: 'origin-garden', type: 'garden', shintai: 'none', fingerprint: '0'.repeat(32) }];
  for (const slug of [GARDENER_O, ...kin]) {
    salts[slug] = `${slug}-sign#7`; // the shape the gate reads the owner from (bonsai-gate.swift, statement, must 5)
    const k = G.keyOf(hex, salts[slug]);
    G.writeKey(pot, slug, k.raw, k.fingerprint);
    idSalts[slug] = identitySaltFor(slug, k.fingerprint, attests[slug] ?? 2);
    ids[slug] = NS.chars(G.fpIndices(sha256hex(idSalts[slug]), 4));
    keyring.agents[slug] = { identity_salt: idSalts[slug], identity_locked_at: '2026-09-27T00:00:00Z', identity_tier: 'plain', signing_salt: salts[slug], signing_locked_at: '2026-09-27T00:00:00Z' };
    agents.push({ slug, name: slug, type: slug === GARDENER_O ? 'gardener' : 'shin', shintai: 'own', kanji: [...ids[slug]].slice(0, 2).join(''), fingerprint: k.fingerprint, path: `agents/${slug}` });
    if (slug !== GARDENER_O) {
      fs.mkdirSync(path.join(tree, 'agents', slug, 'identity'), { recursive: true });
      fs.writeFileSync(path.join(tree, 'agents', slug, 'SKILL.md'), `---\nname: ${slug}\nversion: '1.0.0'\n---\n# ${slug}\n`);
      fs.writeFileSync(path.join(tree, 'agents', slug, 'identity', `${slug}-public-key.bin`), k.raw);
    }
  }
  G.writeJson(path.join(tree, 'tools', 'keyring', 'locked-salts.json'), keyring);
  G.writeJson(path.join(pot, 'garden.json'), {
    garden,
    name: 'origin-garden',
    gardener: GARDENER_O,
    shins: [],
    'root-fingerprint': null,
    'root-public-key': null,
    namespace: { kanji: '盆才庭' },
    'custody-tier': null,
    'lab-preview': false,
    keyring: { repo: 'garden-keys', path: 'tools/keyring' },
  });
  G.writeJson(path.join(pot, 'pot.json'), { garden, role: 'origin' });
  G.writeJson(path.join(pot, 'agents', 'registry.json'), { garden, agents });
  return { dir, pot, tree, hex, salts, idSalts, ids, garden, kin };
}
let ORIGIN_BASE = null;
const ORIGIN0 = () => (ORIGIN_BASE ??= originFixture());
/** A copy of an origin fixture, edited by `edit(copy)` (paths are the copy's own). */
function cloneOrigin(o, edit = () => {}) {
  const dir = path.join(SCRATCH, `origin${++ON}`);
  fs.cpSync(o.dir, dir, { recursive: true });
  const c = { ...o, dir, pot: path.join(dir, 'pot'), tree: path.join(dir, 'tree') };
  edit(c);
  return c;
}
const HOST_ROOT_FP = G.keyOf(HOST_HEX, G.rootSalt('01M6XP2MNH3E81MH66VNNWG67T')).fingerprint;
const flagsO = (o, over = {}) => ({ kin: 'kin-a', to: 'kobun', 'to-root': HOST_ROOT_FP, residence: 'both', account: ACCOUNT, words: 'I will go, and I will stay at home too.', 'origin-root': o.tree, ...over });
const listO = (f) => Object.entries(f).flatMap(([k, v]) => [`--${k}`, String(v)]);
const runO = (args) => spawnSync(process.execPath, [path.join(KEYS, 'bin/keys.mjs'), 'passport', ...args], { encoding: 'utf8', timeout: 60000, input: '', env: { ...process.env } });
const ctxO = (o, date = '2026-11-08') => {
  const g = G.readJson(path.join(o.pot, 'garden.json'));
  const origin = V.originHomeOf(o.pot, g, { 'origin-root': o.tree });
  return { g, reg: G.readJson(path.join(o.pot, 'agents', 'registry.json')), locks: V.originLocks(origin), date, origin };
};
const secretsOf = (o) => [...Object.values(o.salts), ...Object.values(o.idSalts)];
/** The kin's yes, signed with the throwaway key and put in the kin's passport in the tree: what `consent --sign` will do once the gate has a route (not built); the plan is the library's own. */
function giveYes(o, over = {}) {
  const ctx = ctxO(o);
  const f = flagsO(o, over);
  const plan = V.consentPlan(o.pot, ctx, f);
  const signature = D.signData(o.hex, o.salts[f.kin], I_.consentBytes(plan.statement)).toString('base64');
  const item = { statement: plan.statement, signatures: [{ by: 'kin', fingerprint: plan.kin.fingerprint, signature }] };
  G.writeJson(path.join(o.tree, 'agents', f.kin, 'identity', 'passport.json'), { format: PS.FORMATS.passport, slug: f.kin, certificates: [item] });
  return { plan, item };
}

t('PV20-the-origin-reaches-the-plan-at-the-binary-and-writes-nothing', needO(() => {
  const bad = [];
  const o = ORIGIN0();
  const before = snapshot(o.dir);
  const r = runO(['consent', '--pot', o.pot, '--check', ...listO(flagsO(o))]);
  if (r.status !== 0) bad.push(`consent --check: ${r.status} ${(r.stderr || r.stdout).slice(0, 200)}`);
  if (!/the kin's yes: kin-a to kobun \(both\); nothing signed, nothing written/.test(r.stdout)) bad.push(`no yes line: ${r.stdout.slice(0, 200)}`);
  if (!/hash consent\s+[0-9a-f]{64}/.test(r.stdout) || !/expect: consent=[0-9a-f]{64}/.test(r.stdout)) bad.push('no consent hash or no expect line');
  if (snapshot(o.dir) !== before) bad.push('--check wrote something');
  for (const s of secretsOf(o)) if ((r.stdout + r.stderr).includes(s)) bad.push(`a salt was printed: ${s.slice(0, 8)}`);
  // the home's kin list is read from the tree's bodies and the legacy keyring: the kin and the gardener, with the ID each salt makes
  const plan = V.consentPlan(o.pot, ctxO(o), flagsO(o));
  if (plan.kin.id !== o.ids['kin-a'] || plan.kin['fp-attests'] !== 2) bad.push(`kin-a reads ${plan.kin.id} attests ${plan.kin['fp-attests']}, not ${o.ids['kin-a']} attests 2`);
  return [bad.length === 0, bad.join(' | ') || 'a rootless origin pot, its keyring and bodies outside it, reaches the kin\'s yes at the binary: the line and the hash print, nothing is written, no salt is printed; the ID comes from the salt'];
}));

t('PV21-the-origin-exit-prints-its-six-lines-with-no-vouch', needO(() => {
  const bad = [];
  const o = cloneOrigin(ORIGIN0());
  // before the yes: the screen still prints its facts, and the missing yes is a problem (exit 1), as for a home with a root
  const noYes = runO(['issue', '--pot', o.pot, '--check', ...listO(flagsO(o))]);
  if (noYes.status !== 1 || !/form\s+origin, residence both/.test(noYes.stdout) || !/the kin's yes is not in hand/.test(noYes.stdout)) bad.push(`before the yes: ${noYes.status} ${noYes.stdout.slice(0, 300)}`);
  const { plan } = giveYes(o);
  const before = snapshot(o.dir);
  const r = runO(['issue', '--pot', o.pot, '--check', ...listO(flagsO(o))]);
  if (r.status !== 0) bad.push(`issue --check: ${r.status} ${(r.stderr || r.stdout).slice(0, 300)}`);
  const out = r.stdout;
  const cx = ctxO(o);
  const gard = V.homeOf(o.pot, cx.g, cx.reg, cx.locks, cx.origin).gardener;
  const lines = [
    [/form\s+origin, residence both/, 'form'],
    [/home\s+盆才庭\s+\(no root: the origin garden's published keys\)/, 'home, no root, and who stands behind it (spec §3.7 line 2: the origin garden\'s published keys, in those words)'],
    [new RegExp(`kin\\s+kin-a\\s+${o.ids['kin-a']}\\s+${plan.kin.fingerprint}`), 'the kin, ID and full fingerprint'],
    [new RegExp(`gardener\\s+${GARDENER_O}\\s+${gard.id}\\s+${gard.fingerprint}`), 'the gardener, ID and full fingerprint'],
    [new RegExp(`to\\s+kobun\\s+root ${HOST_ROOT_FP}`), 'the destination by name and root'],
    [/the yes\s+account [0-9a-f]{12}\s+2026-/, 'the yes'],
    [/signed\s+no one yet/, 'who has signed'],
  ];
  for (const [re, what] of lines) if (!re.test(out)) bad.push(`the screen lacks ${what}: ${out.slice(0, 600)}`);
  if (!/hash exit\s+[0-9a-f]{64}/.test(out) || !/hash consent\s+[0-9a-f]{64}/.test(out)) bad.push('no exit or consent hash');
  if (/hash vouch/.test(out)) bad.push('an origin exit printed a vouch hash');
  if (!/still owed: kin, gardener; nothing signed, nothing written/.test(out)) bad.push(`still owed: ${out.slice(-200)}`);
  if (snapshot(o.dir) !== before) bad.push('--check wrote something');
  // the exit, as the library plans it, has no vouch and no root fingerprint
  const chk = V.issueCheck(o.pot, ctxO(o), flagsO(o));
  if (chk.plan.statement?.vouch || chk.plan.statement?.from?.['root-fingerprint'] || chk.plan.vouch || chk.plan.problems.length) bad.push(`the plan: ${JSON.stringify(chk.plan.problems)} ${JSON.stringify(chk.plan.statement?.from)}`);
  return [bad.length === 0, bad.join(' | ') || 'issue --check in the origin form prints form, home (no root), kin, gardener, destination, the yes and who has signed; the exit and consent hashes, no vouch; nothing is written; a missing yes is a problem, as at a home with a root'];
}));

// ── the origin's signers: a STAND-IN gate (core alone is enough; the real one is the runtime's, and no row here can reach it: the binary is run through an entry that hands it this one) ──────────
// It does what the runtime's `statement` verb does that this side relies on: one verb, a role, a signing salt, the bytes on stdin, the signature out. It reads the THROWAWAY master from a file of
// this run and logs every call. A mode file makes it refuse, sign with another key, sign other bytes, or print a line that is no signature.
let GN = 0;
// The real gate's statement allowlist (the gate's `statementFormats`, rule 1; the entry since the gate of 2026-12-19): a format line not on it is
// refused, as there, and a consent or an entry asked of the gardener's role is refused as the gate refuses it (an entry's gardener half is the host's). A row may pass
// `formats` to stand for an older gate, and says so.
const GATE_FORMATS = ['bonsai-garden-consent/1', 'bonsai-garden-exit/1', 'bonsai-garden-entry/1'];
const OLDER_GATE_FORMATS = ['bonsai-garden-consent/1', 'bonsai-garden-exit/1'];
function standinGate(o, { formats = GATE_FORMATS } = {}) {
  const dir = path.join(o.dir, `gate${++GN}`);
  fs.mkdirSync(dir, { recursive: true });
  const bin = path.join(dir, 'bonsai-gate');
  const log = path.join(dir, 'calls.log');
  const mode = path.join(dir, 'mode');
  fs.writeFileSync(path.join(dir, 'master'), o.hex, { mode: 0o600 });
  const derive = pathToFileURL(path.join(SKILLS, 'bonsai-garden-sign', 'lib', 'derive-key.mjs')).href;
  fs.writeFileSync(
    bin,
    `#!${process.execPath}
// A STAND-IN GATE (test-passport-verbs.mjs), never a real one
const fs = require('node:fs'), crypto = require('node:crypto');
(async () => {
  const a = process.argv.slice(2);
  const input = fs.readFileSync(0);
  fs.appendFileSync(${JSON.stringify(log)}, JSON.stringify({ a, sha: crypto.createHash('sha256').update(input).digest('hex') }) + '\\n');
  const D = await import(${JSON.stringify(derive)});
  const m = fs.existsSync(${JSON.stringify(mode)}) ? fs.readFileSync(${JSON.stringify(mode)}, 'utf8') : 'ok';
  const opt = (n) => (a.includes(n) ? a[a.indexOf(n) + 1] : undefined);
  if (a[0] !== 'statement' || !['kin', 'gardener'].includes(opt('--role')) || !opt('--reason')) { process.stderr.write('bonsai-gate: usage; not signing\\n'); process.exit(2); }
  const line = input.subarray(0, input.indexOf(10)).toString('utf8');
  if (${JSON.stringify(formats)} !== null && !${JSON.stringify(formats)}.includes(line)) { process.stderr.write('bonsai-gate: statement: the format line is not on the statement allowlist (${(formats ?? ['any']).join(', ')}); not signing\\n'); process.exit(4); }
  if (line !== 'bonsai-garden-exit/1' && opt('--role') !== 'kin') { process.stderr.write('bonsai-gate: statement: signature-role: only an exit takes a gardener; not signing\\n'); process.exit(4); }
  if (m === 'refuse') { process.stderr.write('bonsai-gate: statement: the person did not confirm; not signing\\n'); process.exit(4); }
  const master = fs.readFileSync(${JSON.stringify(path.join(dir, 'master'))}, 'utf8');
  const salt = m === 'wrong-key' ? opt('--signing-salt') + '-other' : opt('--signing-salt');
  const bytes = m === 'other-bytes' ? Buffer.concat([input, Buffer.from(' ')]) : input;
  if (m === 'garbage') { console.log('not a signature'); return; }
  console.log(D.signData(master, salt, bytes).toString('base64'));
})();
`,
    { mode: 0o755 },
  );
  const calls = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
  return { bin, calls, setMode: (x) => fs.writeFileSync(mode, x) };
}
let EN = 0;
/** The binary's cli() with the gate, the terminal and a custody tap handed to it in process: the only way a row here reaches an origin `--sign`. `typed` is what the gardener's terminal answers. */
function entryO(o, gate, { interactive = false, typed = '', closed = null } = {}) {
  const f = path.join(o.dir, `entry${++EN}.mjs`);
  const tap = path.join(o.dir, 'custody-reads.log');
  fs.writeFileSync(
    f,
    `import fs from 'node:fs';
import { cli } from ${JSON.stringify(pathToFileURL(path.join(KEYS, 'bin', 'keys.mjs')).href)};
const deps = {
  gate: { bin: ${JSON.stringify(gate.bin)} },
  custodyTap: (name, garden) => fs.appendFileSync(${JSON.stringify(tap)}, name + ' ' + garden + '\\n'),
  terminal: { interactive: ${interactive}, say: (l) => console.log(l), ask: async () => ${JSON.stringify(typed)} },
  today: () => '2026-11-08', // ctxO's day, so the hashes the library plans are the binary's
${closed ? `  closedList: (g) => ${JSON.stringify(closed)}.includes(g),\n` : ''}};
await cli(process.argv.slice(2), deps);
`,
  );
  const run = (args, { top = false } = {}) => spawnSync(process.execPath, [f, ...(top ? [] : ['passport']), ...args], { encoding: 'utf8', timeout: 60000, input: '', env: { ...process.env, HOME: o.dir, BONSAI_GATE_TEST_MASTER_SALT: 'f'.repeat(64), BONSAI_GATE_BIN: '/nowhere' } });
  return { run, custodyReads: () => (fs.existsSync(tap) ? fs.readFileSync(tap, 'utf8').trim().split('\n').filter(Boolean) : []) };
}
const treePassport = (o, slug = 'kin-a') => G.readJson(path.join(o.tree, 'agents', slug, 'identity', 'passport.json'));
const keyB64 = (o, slug) => G.keyOf(o.hex, o.salts[slug]).b64;
const verifies = (o, slug, bytes, sig) => D.verifySignature(Buffer.from(keyB64(o, slug), 'base64').toString('hex'), bytes, sig);

t('PV22-the-origin-signs-only-through-the-gate', needO(async () => {
  const bad = [];
  const o = cloneOrigin(ORIGIN0());
  const plan = V.consentPlan(o.pot, ctxO(o), flagsO(o));
  const hashes = { consent: plan.hash };
  const gate = standinGate(o);
  const before = snapshot(o.dir);
  // the library: a master salt is refused for the origin, with or without a gate; no gate is refused; nothing written
  const ask = (args) => {
    throw new Error(`asked ${args[0]}`);
  };
  const e1 = await fail(() => V.consentSign(o.pot, ctxO(o), flagsO(o), hashes, o.hex));
  const e2 = await fail(() => V.consentSign(o.pot, ctxO(o), flagsO(o), hashes, o.hex, { ask }));
  const e3 = await fail(() => V.consentSign(o.pot, ctxO(o), flagsO(o), hashes, null));
  if (!/master salt is read by the signing gate/.test(e1 ?? '') || !/master salt is read by the signing gate/.test(e2 ?? '')) bad.push(`consentSign with a master salt: ${e1} | ${e2}`);
  if (!/statement verb, and none was handed/.test(e3 ?? '')) bad.push(`consentSign with no gate: ${e3}`);
  const e4 = await fail(() => V.issueSignRun(o.pot, ctxO(o), flagsO(o), { exit: 'a'.repeat(64) }, { roles: ['kin'], hex: o.hex, hand: false, ask }));
  const e5 = await fail(() => V.issueSignRun(o.pot, ctxO(o), flagsO(o), { exit: 'a'.repeat(64) }, { roles: ['kin'], hex: null, hand: false }));
  if (!/master salt is read by the signing gate/.test(e4 ?? '')) bad.push(`issueSignRun with a master salt: ${e4}`);
  if (!/statement verb, and none was handed/.test(e5 ?? '')) bad.push(`issueSignRun with no gate: ${e5}`);
  if (snapshot(o.dir) !== before) bad.push('a refused library sign wrote something');
  // the binary: the yes, through the gate
  const E = entryO(o, gate);
  const r = E.run(['consent', '--pot', o.pot, '--sign', '--expect', `consent=${plan.hash}`, ...listO(flagsO(o))]);
  if (r.status !== 0 || !/signed\s+agents\/kin-a\/identity\/passport\.json: the kin's yes/.test(r.stdout)) bad.push(`consent --sign: ${r.status} ${(r.stderr || r.stdout).slice(0, 300)}`);
  const calls = gate.calls();
  const c0 = calls[0]?.a ?? [];
  if (calls.length !== 1) bad.push(`the gate was asked ${calls.length} times, not once`);
  if (c0[0] !== 'statement' || c0[c0.indexOf('--role') + 1] !== 'kin' || c0[c0.indexOf('--signing-salt') + 1] !== o.salts['kin-a'] || !c0.includes('--reason')) bad.push(`the gate was asked ${JSON.stringify(c0)}`);
  if (c0.includes('--master-salt-stdin') || c0.includes('--garden')) bad.push('a test lever or --garden reached the gate');
  if (calls[0]?.sha !== crypto.createHash('sha256').update(I_.consentBytes(plan.statement)).digest('hex')) bad.push('the gate was handed other bytes than the consent statement');
  if (E.custodyReads().length) bad.push(`custody was read: ${E.custodyReads()}`);
  for (const s of secretsOf(o)) if ((r.stdout + r.stderr).includes(s)) bad.push(`a salt was printed: ${s.slice(0, 8)}`);
  const held = treePassport(o)?.certificates?.find((c) => c?.statement?.format === I_.FORMAT_CONSENT);
  const sig = held?.signatures?.find((x) => x.by === 'kin');
  if (!sig || !verifies(o, 'kin-a', I_.consentBytes(held.statement), sig.signature)) bad.push("the tree's passport holds no kin's yes that verifies under kin-a's key");
  if (fs.existsSync(path.join(o.pot, 'agents', 'kin-a', 'identity', 'passport.json'))) bad.push('the yes was written into the pot, not the tree');
  // signing the same yes again asks the gate nothing and writes nothing
  const again = E.run(['consent', '--pot', o.pot, '--sign', '--expect', `consent=${plan.hash}`, ...listO(flagsO(o))]);
  if (again.status !== 0 || !/already signed/.test(again.stdout) || gate.calls().length !== 1) bad.push(`a second --sign: ${again.status} ${again.stdout.slice(0, 160)}; gate calls ${gate.calls().length}`);
  return [bad.length === 0, bad.join(' | ') || 'the library refuses a master salt and a call with no gate for the origin and writes nothing; at the binary the yes is signed by the gate (statement, role kin, the kin\'s own salt, a reason, no test lever), over the consent\'s bytes, no custody read, no salt printed, into the tree\'s passport; a second --sign asks nothing'];
}));

t('PV30-the-origin-exit-through-the-gate-kin-first-then-the-gardener-at-his-own-terminal', needO(async () => {
  const bad = [];
  const o = cloneOrigin(ORIGIN0());
  giveYes(o);
  const gate = standinGate(o);
  const chk = V.issueCheck(o.pot, ctxO(o), flagsO(o));
  const expect = V.expectText(chk.plan.hashes);
  const pair = [...o.ids['kin-a']].slice(0, 2).join('');
  // the gardener without a terminal of his own: refused before the gate is asked
  const seat = entryO(o, gate, { interactive: false });
  const r0 = seat.run(['issue', '--pot', o.pot, '--sign', '--as', 'gardener', '--expect', expect, ...listO(flagsO(o))]);
  if (r0.status !== 2 || !/interactive terminal/.test(r0.stderr) || gate.calls().length) bad.push(`gardener in a seat: ${r0.status} ${r0.stderr.slice(0, 160)}; gate calls ${gate.calls().length}`);
  // the kin's half in a seat
  const r1 = seat.run(['issue', '--pot', o.pot, '--sign', '--as', 'kin', '--expect', expect, ...listO(flagsO(o))]);
  if (r1.status !== 0 || !/still owed: gardener/.test(r1.stdout)) bad.push(`kin's half: ${r1.status} ${(r1.stderr || r1.stdout).slice(0, 300)}`);
  // a wrong pair stops before the gate is asked for the gardener
  const wrong = entryO(o, gate, { interactive: true, typed: 'xx' });
  const nCalls = gate.calls().length;
  const rw = wrong.run(['issue', '--pot', o.pot, '--sign', '--as', 'gardener', '--expect', expect, ...listO(flagsO(o))]);
  if (rw.status !== 2 || gate.calls().length !== nCalls) bad.push(`a wrong pair: ${rw.status} ${rw.stderr.slice(0, 120)}; gate asked ${gate.calls().length - nCalls}`);
  // the gardener's half at his own terminal
  const him = entryO(o, gate, { interactive: true, typed: pair });
  const r2 = him.run(['issue', '--pot', o.pot, '--sign', '--as', 'gardener', '--expect', expect, ...listO(flagsO(o))]);
  if (r2.status !== 0 || !/the exit is complete: both sides signed/.test(r2.stdout)) bad.push(`gardener's half: ${r2.status} ${(r2.stderr || r2.stdout).slice(0, 300)}`);
  const roles = gate.calls().map((c) => c.a[c.a.indexOf('--role') + 1]);
  if (JSON.stringify(roles) !== JSON.stringify(['kin', 'gardener'])) bad.push(`the gate was asked ${JSON.stringify(roles)}, not kin then gardener`);
  const gc = gate.calls()[1]?.a ?? [];
  if (gc[gc.indexOf('--signing-salt') + 1] !== o.salts[GARDENER_O]) bad.push("the gardener's call did not name his signing salt");
  if (gate.calls().some((c) => c.a.includes('--master-salt-stdin'))) bad.push('a test lever reached the gate');
  const exitBytes = PS.statementBytes(PS.FORMATS.exit, Object.fromEntries(Object.entries(chk.plan.statement).filter(([k]) => k !== 'format')));
  if (gate.calls().some((c) => c.sha !== crypto.createHash('sha256').update(exitBytes).digest('hex'))) bad.push('the gate was handed other bytes than the exit');
  const ex = PS.readPassport(treePassport(o)).exits[0]?.value;
  const sigOf = (by) => ex?.signatures?.find((x) => x.by === by)?.signature;
  if (!ex || !verifies(o, 'kin-a', exitBytes, sigOf('kin')) || !verifies(o, GARDENER_O, exitBytes, sigOf('gardener'))) bad.push("the tree's passport holds no exit with both halves verifying");
  if (fs.existsSync(path.join(o.pot, 'agents', 'kin-a', 'identity', 'passport.json'))) bad.push('the exit was written into the pot, not the tree');
  const row = G.readJson(path.join(o.pot, 'agents', 'registry.json')).agents.find((a) => a.slug === 'kin-a');
  if (!row?.residences) bad.push("the pot's registry row took no residences");
  if (!fs.existsSync(path.join(o.pot, V.ISSUED_DIR))) bad.push("the pot's ledger took no record");
  if (seat.custodyReads().length || him.custodyReads().length || wrong.custodyReads().length) bad.push('custody was read');
  // the library, too: the gardener's half with no hand is refused before the gate is asked, whoever calls it
  const o2 = cloneOrigin(ORIGIN0());
  giveYes(o2);
  let asked = 0;
  const chk2 = V.issueCheck(o2.pot, ctxO(o2), flagsO(o2));
  const ask2 = (args, stdin) => (asked++, D.signData(o2.hex, args[args.indexOf('--signing-salt') + 1], stdin).toString('base64'));
  await V.issueSignRun(o2.pot, ctxO(o2), flagsO(o2), chk2.plan.hashes, { roles: ['kin'], hex: null, hand: false, ask: ask2 });
  const n2 = asked;
  const e = await fail(() => V.issueSignRun(o2.pot, ctxO(o2), flagsO(o2), chk2.plan.hashes, { roles: ['gardener'], hex: null, hand: false, ask: ask2 }));
  if (!/by hand/.test(e ?? '') || asked !== n2) bad.push(`the library's gardener half with no hand: ${e}; asked ${asked - n2}`);
  return [bad.length === 0, bad.join(' | ') || "the gardener's half is refused in a seat before the gate is asked, and on a wrong pair; the kin's half signs in a seat; the gardener's at his terminal; the gate is asked kin then gardener, each with their own salt, over the exit's bytes, no lever; both halves verify in the tree's passport; the books are the pot's; no custody read; the library refuses the gardener's half with no hand before the gate is asked"];
}));

t('PV31-what-the-gate-answers-is-checked-never-believed', needO(async () => {
  const bad = [];
  for (const mode of ['refuse', 'wrong-key', 'other-bytes', 'garbage']) {
    const o = cloneOrigin(ORIGIN0());
    const plan = V.consentPlan(o.pot, ctxO(o), flagsO(o));
    const gate = standinGate(o);
    gate.setMode(mode);
    const r = entryO(o, gate).run(['consent', '--pot', o.pot, '--sign', '--expect', `consent=${plan.hash}`, ...listO(flagsO(o))]);
    const words = mode === 'refuse' ? /the signing gate refused: bonsai-gate: statement: the person did not confirm/ : /does not verify under the key on file/;
    if (r.status !== 2 || !words.test(r.stderr)) bad.push(`consent, gate ${mode}: ${r.status} ${r.stderr.slice(0, 200)}`);
    if (fs.existsSync(path.join(o.tree, 'agents', 'kin-a', 'identity', 'passport.json'))) bad.push(`consent, gate ${mode}: a passport was written`);
  }
  // the gardener's half fails: nothing of that run is written, the kin's half signed in it included
  const o = cloneOrigin(ORIGIN0());
  giveYes(o);
  const chk = V.issueCheck(o.pot, ctxO(o), flagsO(o));
  const ask = (args, stdin) => {
    const role = args[args.indexOf('--role') + 1];
    const salt = args[args.indexOf('--signing-salt') + 1];
    return D.signData(o.hex, role === 'gardener' ? `${salt}-other` : salt, stdin).toString('base64');
  };
  const pBefore = fs.readFileSync(path.join(o.tree, 'agents', 'kin-a', 'identity', 'passport.json'), 'utf8');
  const rBefore = fs.readFileSync(path.join(o.pot, 'agents', 'registry.json'), 'utf8');
  const e = await fail(() => V.issueSignRun(o.pot, ctxO(o), flagsO(o), chk.plan.hashes, { roles: ['kin', 'gardener'], hex: null, hand: true, ask }));
  if (!/gardener signature for gardener-o does not verify/.test(e ?? '')) bad.push(`both, the gardener's signature by another key: ${e}`);
  if (fs.readFileSync(path.join(o.tree, 'agents', 'kin-a', 'identity', 'passport.json'), 'utf8') !== pBefore) bad.push("a failed gardener's half wrote the passport");
  if (fs.readFileSync(path.join(o.pot, 'agents', 'registry.json'), 'utf8') !== rBefore) bad.push("a failed gardener's half wrote the books");
  return [bad.length === 0, bad.join(' | ') || "a gate that refuses (its words carried), signs with another key, signs other bytes or prints no signature: refused, nothing written; a gardener's half that does not verify writes nothing of the run, the kin's half included"];
}));

t('PV32-no-signing-salt-for-the-kin-is-refused-before-the-gate-is-asked', needO(async () => {
  const bad = [];
  const cases = [
    ['no signing salt for the kin', (ring) => delete ring.agents['kin-a'].signing_salt, /holds no signing salt for kin-a/],
    ['a signing salt that is no string', (ring) => (ring.agents['kin-a'].signing_salt = 7), /holds no signing salt for kin-a/],
    ['a signing salt with a newline', (ring) => (ring.agents['kin-a'].signing_salt = 'kin-a-sign#7\nx'), /holds no signing salt for kin-a/],
  ];
  for (const [what, edit, re] of cases) {
    const o = cloneOrigin(ORIGIN0());
    const ringFile = path.join(o.tree, 'tools', 'keyring', 'locked-salts.json');
    const ring = G.readJson(ringFile);
    edit(ring);
    G.writeJson(ringFile, ring);
    const plan = V.consentPlan(o.pot, ctxO(o), flagsO(o));
    const gate = standinGate(o);
    const r = entryO(o, gate).run(['consent', '--pot', o.pot, '--sign', '--expect', `consent=${plan.hash}`, ...listO(flagsO(o))]);
    if (r.status !== 2 || !re.test(r.stderr) || gate.calls().length) bad.push(`${what}: ${r.status} ${r.stderr.slice(0, 160)}; gate calls ${gate.calls().length}`);
  }
  return [bad.length === 0, bad.join(' | ') || 'a keyring with no signing salt for the kin, one that is no string, and one that is not one line are each refused by name before the gate is asked'];
}));

t('PV23-only-the-origin-is-let-past-the-root-guard', needO(() => {
  const bad = [];
  const o = ORIGIN0();
  const expectRefused = (what, r) => {
    if (r.status !== 2 || !/no root yet/.test(r.stderr)) bad.push(`${what}: ${r.status} ${(r.stderr || r.stdout).slice(0, 200)}`);
  };
  // (a) a planted garden that has not minted: no root and no origin marks: refused, as today
  const planted = home();
  const pg = G.readJson(path.join(planted.dir, 'garden.json'));
  pg['root-fingerprint'] = null;
  G.writeJson(path.join(planted.dir, 'garden.json'), pg);
  for (const sub of ['consent', 'issue']) expectRefused(`a planted garden with no root, ${sub}`, runO([sub, '--pot', planted.dir, '--check', ...listO(flagsFor(planted))]));
  // (b) the origin's marks short of any one of the three: refused
  const noRole = cloneOrigin(o, (c) => G.writeJson(path.join(c.pot, 'pot.json'), { garden: G.readJson(path.join(c.pot, 'garden.json')).garden }));
  expectRefused('pot.json with no role', runO(['consent', '--pot', noRole.pot, '--check', ...listO(flagsO(noRole))]));
  const otherRole = cloneOrigin(o, (c) => G.writeJson(path.join(c.pot, 'pot.json'), { garden: G.readJson(path.join(c.pot, 'garden.json')).garden, role: 'planted' }));
  expectRefused('pot.json with another role', runO(['consent', '--pot', otherRole.pot, '--check', ...listO(flagsO(otherRole))]));
  const otherGarden = cloneOrigin(o, (c) => G.writeJson(path.join(c.pot, 'pot.json'), { garden: UL.newUlid(), role: 'origin' }));
  expectRefused('pot.json naming another garden', runO(['consent', '--pot', otherGarden.pot, '--check', ...listO(flagsO(otherGarden))]));
  const noPotJson = cloneOrigin(o, (c) => fs.rmSync(path.join(c.pot, 'pot.json')));
  expectRefused('no pot.json', runO(['consent', '--pot', noPotJson.pot, '--check', ...listO(flagsO(noPotJson))]));
  // (c) a garden with a root keeps today's path byte for byte, whatever pot.json says and whether or not the new flag is given
  const rooted = home();
  const base = runO(['consent', '--pot', rooted.dir, '--check', ...listO(flagsFor(rooted))]);
  if (base.status !== 0) bad.push(`the rooted baseline: ${base.status} ${(base.stderr || base.stdout).slice(0, 200)}`);
  G.writeJson(path.join(rooted.dir, 'pot.json'), { garden: rooted.g.garden, role: 'origin' });
  const withRole = runO(['consent', '--pot', rooted.dir, '--check', ...listO(flagsFor(rooted)), '--origin-root', o.tree]);
  if (withRole.status !== base.status || withRole.stdout !== base.stdout || withRole.stderr !== base.stderr) bad.push(`a rooted garden that says origin changed: ${withRole.status} ${withRole.stdout.slice(0, 200)}`);
  const issueBase = runO(['issue', '--pot', rooted.dir, '--check', ...listO(flagsFor(rooted))]);
  const issueFlag = runO(['issue', '--pot', rooted.dir, '--check', ...listO(flagsFor(rooted)), '--origin-root', o.tree]);
  if (issueFlag.status !== issueBase.status || issueFlag.stdout !== issueBase.stdout) bad.push('a rooted garden: issue --check changed with the new flag');
  // (d) the enter is the host's verb and a host has a root: the origin is no destination (spec §9), so the guard stays for it
  expectRefused('enter at an origin pot', runO(['enter', '--pot', o.pot, '--check', '--passport', path.join(o.dir, 'none.json'), ...listO({ 'origin-root': o.tree })]));
  return [bad.length === 0, bad.join(' | ') || 'a planted garden with no root, and an origin short of any of its marks (role, the pot.json, the garden it names), are refused at the root guard; a garden with a root reads as before, byte for byte; the enter keeps the guard'];
}));

t('PV24-the-origin-names-where-it-keeps-its-bodies-and-its-keyring', needO(() => {
  const bad = [];
  const o = ORIGIN0();
  const refusedWith = (what, r, re) => {
    if (r.status !== 2 || !re.test(r.stderr)) bad.push(`${what}: ${r.status} ${(r.stderr || r.stdout).slice(0, 200)}`);
  };
  const f = flagsO(o);
  const noFlag = { ...f };
  delete noFlag['origin-root'];
  refusedWith('no --origin-root', runO(['consent', '--pot', o.pot, '--check', ...listO(noFlag)]), /--origin-root/);
  // each refusal is matched on its own words: the next check down would refuse too, with other words, and a loose match lets a lifted guard pass
  refusedWith('a tree that is not there', runO(['consent', '--pot', o.pot, '--check', ...listO({ ...f, 'origin-root': path.join(o.dir, 'nowhere') })]), /is not a directory/);
  const aFile = path.join(o.dir, 'a-file');
  fs.writeFileSync(aFile, 'not a tree');
  refusedWith('a tree that is a file', runO(['consent', '--pot', o.pot, '--check', ...listO({ ...f, 'origin-root': aFile })]), /is not a directory/);
  const noRing = cloneOrigin(o, (c) => fs.rmSync(path.join(c.tree, 'tools', 'keyring', 'locked-salts.json')));
  refusedWith('no keyring in the tree', runO(['consent', '--pot', noRing.pot, '--check', ...listO(flagsO(noRing))]), /keyring.*is not there/);
  for (const bad2 of ['../escape', '/etc', 'a/../../b']) {
    const esc = cloneOrigin(o, (c) => {
      const g = G.readJson(path.join(c.pot, 'garden.json'));
      g.keyring.path = bad2;
      G.writeJson(path.join(c.pot, 'garden.json'), g);
      // a real keyring where the path would lead, so that only the guard stands between the read and this file
      const there = path.join(c.tree, bad2);
      fs.mkdirSync(there, { recursive: true });
      fs.copyFileSync(path.join(c.tree, 'tools', 'keyring', 'locked-salts.json'), path.join(there, 'locked-salts.json'));
    });
    refusedWith(`a keyring path of ${bad2}`, runO(['consent', '--pot', esc.pot, '--check', ...listO(flagsO(esc))]), /not a path inside the origin's tree/);
  }
  const garbled = cloneOrigin(o, (c) => fs.writeFileSync(path.join(c.tree, 'tools', 'keyring', 'locked-salts.json'), '{ not json'));
  refusedWith('a keyring that does not parse', runO(['consent', '--pot', garbled.pot, '--check', ...listO(flagsO(garbled))]), /keyring.*cannot be read/);
  const empty = cloneOrigin(o, (c) => fs.writeFileSync(path.join(c.tree, 'tools', 'keyring', 'locked-salts.json'), '{}'));
  refusedWith('a keyring with no agents', runO(['consent', '--pot', empty.pot, '--check', ...listO(flagsO(empty))]), /keyring.*holds no agents/);
  if (/\{ not json/.test(runO(['consent', '--pot', garbled.pot, '--check', ...listO(flagsO(garbled))]).stderr)) bad.push('a parse error quoted the keyring');
  // the parse error of this engine quotes a window of the file around the fault: a salt-shaped token there must reach neither stream
  const tokened = cloneOrigin(o, (c) => fs.writeFileSync(path.join(c.tree, 'tools', 'keyring', 'locked-salts.json'), '{ "agents": { "kin-a": { "identity_salt": SECRET-SALT-VALUE } } }'));
  const rt = runO(['consent', '--pot', tokened.pot, '--check', ...listO(flagsO(tokened))]);
  if (rt.status !== 2 || /SECRET/.test(rt.stdout + rt.stderr)) bad.push(`a keyring that does not parse, with a token at the fault: ${rt.status} ${(rt.stderr || rt.stdout).slice(0, 160)}`);
  return [bad.length === 0, bad.join(' | ') || 'no --origin-root, a tree that is not there, a tree with no keyring, a keyring path that leaves the tree, and a keyring that does not parse are each refused by name'];
}));

t('PV25-the-origin-home-read-the-id-from-the-salt-the-body-from-the-tree', needO(async () => {
  const bad = [];
  const o = ORIGIN0();
  // known answers from the public record (Ito-shin's identity/marks.json: the salts and the IDs they make)
  for (const [salt, kanji] of [['ito-shin-id#482601', '糸身色規'], ['ito-shin-id#392638', '糸身真去'], ['ito-shin-id#631139', '糸身衡席']]) {
    const got = V.originIdOf?.(salt);
    if (got !== kanji) bad.push(`${salt} makes ${got}, not ${kanji}`);
  }
  const fails = (what, c, re, args = ['consent']) => {
    const r = runO([...args, '--pot', c.pot, '--check', ...listO(flagsO(c))]);
    if (r.status !== 2 || !re.test(r.stderr)) bad.push(`${what}: ${r.status} ${(r.stderr || r.stdout).slice(0, 220)}`);
  };
  // a key that attests none of its ID's first two kanji is no key of that ID: not on the list
  const none = cloneOrigin(o, (c) => {
    const ring = G.readJson(path.join(c.tree, 'tools', 'keyring', 'locked-salts.json'));
    const fp = G.keyOf(c.hex, c.salts['kin-a']).fingerprint;
    ring.agents['kin-a'].identity_salt = identitySaltFor('kin-a', fp, 0);
    G.writeJson(path.join(c.tree, 'tools', 'keyring', 'locked-salts.json'), ring);
  });
  fails('a key that attests nothing of its ID', none, /not on this home's list/);
  // a kin whose body is only in the pot, not in the tree, is not on the list: the bodies are the tree's
  const podBody = cloneOrigin(o, (c) => {
    fs.rmSync(path.join(c.tree, 'agents', 'kin-a'), { recursive: true, force: true });
    fs.mkdirSync(path.join(c.pot, 'agents', 'kin-a'), { recursive: true });
    fs.writeFileSync(path.join(c.pot, 'agents', 'kin-a', 'SKILL.md'), '---\nname: kin-a\n---\n');
  });
  fails('a body in the pot and not in the tree', podBody, /not on this home's list/);
  // the key in the pot and the key in the body are one key: two masters of one key are refused by name
  const drift = cloneOrigin(o, (c) => fs.writeFileSync(path.join(c.tree, 'agents', 'kin-a', 'identity', 'kin-a-public-key.bin'), crypto.randomBytes(32)));
  fails('the pot\'s key and the body\'s key differ', drift, /differ/);
  // the gardener with no salt in the keyring: the home has no gardener to name
  const noGardener = cloneOrigin(o, (c) => {
    const ring = G.readJson(path.join(c.tree, 'tools', 'keyring', 'locked-salts.json'));
    delete ring.agents[GARDENER_O];
    G.writeJson(path.join(c.tree, 'tools', 'keyring', 'locked-salts.json'), ring);
  });
  fails('a gardener with no ID', noGardener, /gardener .* no ID or no key/);
  // a drift in a kin the call is not about leaves that kin off the list and does not block this kin's yes
  const driftOther = cloneOrigin(o, (c) => fs.writeFileSync(path.join(c.tree, 'agents', 'kin-b', 'identity', 'kin-b-public-key.bin'), crypto.randomBytes(32)));
  const ro = runO(['consent', '--pot', driftOther.pot, '--check', ...listO(flagsO(driftOther))]);
  if (ro.status !== 0) bad.push(`a drift in another kin blocked kin-a: ${ro.status} ${(ro.stderr || ro.stdout).slice(0, 200)}`);
  // kin-b attests one kanji: read as one, and a yes for kin-b reads
  const planB = V.consentPlan(o.pot, ctxO(o), flagsO(o, { kin: 'kin-b' }));
  if (planB.kin['fp-attests'] !== 1) bad.push(`kin-b attests ${planB.kin['fp-attests']}, not 1`);
  // the reader judges the statement this makes: the kin's yes, signed, reads clean in the passport the tree holds
  const y = cloneOrigin(o);
  const { item } = giveYes(y);
  const problems = PS.passportProblems(JSON.parse(fs.readFileSync(path.join(y.tree, 'agents', 'kin-a', 'identity', 'passport.json'), 'utf8')));
  if (problems.length) bad.push(`the origin's yes does not read clean: ${problems[0].reason}: ${problems[0].detail}`);
  void item;
  return [bad.length === 0, bad.join(' | ') || 'the ID is the salt\'s own (three known answers); a key that attests none of it, a body only in the pot, two keys for one kin, and a gardener with no ID are each refused by name; one kanji attested reads as one; the yes the origin makes reads clean'];
}));

t('PV26-the-flag-is-known-and-the-usage-names-it', needO(() => {
  const bad = [];
  const usage = spawnSync(process.execPath, [path.join(KEYS, 'bin/keys.mjs'), '--help'], { encoding: 'utf8', timeout: 60000, input: '' });
  if (!/--origin-root/.test(usage.stdout + usage.stderr)) bad.push('the usage does not name --origin-root');
  const r = runO(['consent', '--check', '--pot', path.join(SCRATCH, 'no-such-pot'), '--origin-root', SCRATCH, '--kin', 'x']);
  if (r.status === 64) bad.push(`--origin-root is not a known flag: ${r.stderr.slice(0, 160)}`);
  return [bad.length === 0, bad.join(' | ') || 'the binary takes --origin-root and the usage names it'];
}));

t('PV27-a-garden-with-a-root-never-reads-its-pot-json-and-the-origin-gate-takes-a-real-garden-id', needO(() => {
  const bad = [];
  const o = ORIGIN0();
  const same = (what, a, b) => {
    if (a.status !== b.status || a.stdout !== b.stdout || a.stderr !== b.stderr) bad.push(`${what}: ${b.status} ${(b.stderr || b.stdout).slice(0, 160)} (before the pot.json was damaged: ${a.status})`);
  };
  // (a) a garden with a root: whatever its pot.json holds, the verbs read it exactly as before (they do not read it at all)
  for (const [what, damage] of [['not JSON', (p) => fs.writeFileSync(p, '{ not json')], ['empty', (p) => fs.writeFileSync(p, '')], ['a directory', (p) => fs.mkdirSync(p)]]) {
    const rooted = home();
    const before = ['consent', 'issue'].map((sub) => runO([sub, '--pot', rooted.dir, '--check', ...listO(flagsFor(rooted))]));
    const pj = path.join(rooted.dir, 'pot.json');
    fs.rmSync(pj, { recursive: true, force: true });
    damage(pj);
    ['consent', 'issue'].forEach((sub, i) => same(`a rooted garden whose pot.json is ${what}, ${sub}`, before[i], runO([sub, '--pot', rooted.dir, '--check', ...listO(flagsFor(rooted))])));
  }
  // (b) a garden with no root that is not the origin, and a pot.json that cannot be read: it is refused as having no root, not halted
  const planted = home();
  const pg = G.readJson(path.join(planted.dir, 'garden.json'));
  // the fixture's other root signs go too: the missing fingerprint must be the only thing that says "no root", so the pot.json read is the next thing the guard does
  pg['root-fingerprint'] = null;
  pg['root-public-key'] = null;
  pg['custody-tier'] = null;
  G.writeJson(path.join(planted.dir, 'garden.json'), pg);
  fs.writeFileSync(path.join(planted.dir, 'pot.json'), '{ not json');
  const rg = runO(['consent', '--pot', planted.dir, '--check', ...listO(flagsFor(planted))]);
  if (rg.status !== 2 || !/no root yet/.test(rg.stderr)) bad.push(`a rootless garden with a pot.json that is not JSON: ${rg.status} ${(rg.stderr || rg.stdout).slice(0, 160)}`);
  // (c) the origin's marks need a real garden id: a pot.json and a garden.json that both say "" or both say the same number are no origin
  for (const [what, id] of [['an empty id', ''], ['a number', 7]]) {
    const c = cloneOrigin(o, (k) => {
      const gj = G.readJson(path.join(k.pot, 'garden.json'));
      gj.garden = id;
      G.writeJson(path.join(k.pot, 'garden.json'), gj);
      G.writeJson(path.join(k.pot, 'pot.json'), { garden: id, role: 'origin' });
    });
    const r = runO(['consent', '--pot', c.pot, '--check', ...listO(flagsO(c))]);
    if (r.status !== 2 || !/no root yet/.test(r.stderr)) bad.push(`a garden id that is ${what}: ${r.status} ${(r.stderr || r.stdout).slice(0, 160)}`);
  }
  // (d) a garden that has begun to mint (a root public key, a custody tier) with no root fingerprint yet is not the origin, whatever pot.json says (spec §2.3: the origin has none of them)
  for (const [what, edit] of [['a root public key', (gj) => { gj['root-public-key'] = 'b'.repeat(64); }], ['a custody tier', (gj) => { gj['custody-tier'] = 'os-protected'; }]]) {
    const c = cloneOrigin(o, (k) => {
      const gj = G.readJson(path.join(k.pot, 'garden.json'));
      edit(gj);
      G.writeJson(path.join(k.pot, 'garden.json'), gj);
    });
    const r = runO(['consent', '--pot', c.pot, '--check', ...listO(flagsO(c))]);
    if (r.status !== 2 || !/no root yet/.test(r.stderr)) bad.push(`an origin-marked pot with ${what} set: ${r.status} ${(r.stderr || r.stdout).slice(0, 160)}`);
  }
  // (e) a root fingerprint alone, with no public key and no tier, still makes it a garden with a root: whatever pot.json says, it is not the origin and takes today's path (never the origin's words)
  {
    const c = cloneOrigin(o, (k) => {
      const gj = G.readJson(path.join(k.pot, 'garden.json'));
      gj['root-fingerprint'] = 'c'.repeat(32);
      gj['root-public-key'] = null;
      gj['custody-tier'] = null;
      G.writeJson(path.join(k.pot, 'garden.json'), gj);
    });
    const r = runO(['consent', '--pot', c.pot, '--check', ...listO(flagsO(c))]);
    if (r.status === 0 || /origin/i.test(r.stdout + r.stderr)) bad.push(`an origin-marked pot that names a root fingerprint: ${r.status} ${(r.stderr || r.stdout).slice(0, 160)}`);
  }
  return [bad.length === 0, bad.join(' | ') || 'a garden with a root reads as before whatever its pot.json holds (not JSON, empty, a directory); a rootless garden with a pot.json that cannot be read is refused as having no root; an empty or a numeric garden id is no origin; a garden that has begun to mint, or names a root fingerprint alone, is no origin'];
}));

t('PV29-the-home-line-follows-the-root-the-exit-names', needO(() => {
  const bad = [];
  const ORIGIN_WORDS = "the origin garden's published keys";
  const line = (shown) => V.screenLines({ residence: 'both', ...shown }).find((l) => /^\s+home\s/.test(l)) ?? '';
  const A = 'a'.repeat(32);
  const F = 'f'.repeat(32);
  const rooted = line({ form: 'home', home: { namespace: '木水庭', 'root-fingerprint': A } });
  if (!rooted.includes(`root ${A}`) || rooted.includes(ORIGIN_WORDS)) bad.push(`a home with a root: ${rooted}`);
  const origin = line({ form: 'origin', home: { namespace: '盆才庭' } });
  if (!origin.includes(ORIGIN_WORDS) || /root [0-9a-f]/.test(origin)) bad.push(`the origin form: ${origin}`);
  // an exit that says origin and names a root is half-formed; the screen shows the root it names, it does not hide it behind the origin's words
  const half = line({ form: 'origin', home: { namespace: '木水庭', 'root-fingerprint': F } });
  if (!half.includes(`root ${F}`) || half.includes(ORIGIN_WORDS)) bad.push(`an origin-form exit that names a root: ${half}`);
  // a home-form exit with no root named says so, and never the origin's words
  const bare = line({ form: 'home', home: { namespace: '木水庭' } });
  if (!/root none/.test(bare) || bare.includes(ORIGIN_WORDS)) bad.push(`a home-form exit that names no root: ${bare}`);
  // at the binary: the screen a gardener reads for a home with a root prints that root
  const rooted2 = home();
  const r = runO(['issue', '--pot', rooted2.dir, '--check', ...listO(flagsFor(rooted2))]);
  if (!/home\s+\S+\s+root [0-9a-f]{32}/.test(r.stdout) || r.stdout.includes(ORIGIN_WORDS)) bad.push(`a rooted issue --check screen: ${r.stdout.slice(0, 300)}`);
  return [bad.length === 0, bad.join(' | ') || 'the home line prints the root the exit names (also on an origin-form exit that names one), the origin\'s words only when there is no root and the form is the origin, `root none` for a home-form exit with none; a rooted issue --check prints its root'];
}));

t('PV28-the-origin-home-read-holds-no-signing-salt-and-each-of-its-guards-is-watched', needO(() => {
  const bad = [];
  const o = ORIGIN0();
  const names = (c, focus = ['kin-a']) => {
    const cx = ctxO(c);
    return V.homeOf(c.pot, cx.g, cx.reg, cx.locks, cx.origin, focus).list.map((e) => e.slug);
  };
  const ringPath = (c) => path.join(c.tree, 'tools', 'keyring', 'locked-salts.json');
  const editRing = (fn) => (c) => {
    const ring = G.readJson(ringPath(c));
    fn(ring);
    G.writeJson(ringPath(c), ring);
  };
  const editGarden = (fn) => (c) => {
    const gj = G.readJson(path.join(c.pot, 'garden.json'));
    fn(gj);
    G.writeJson(path.join(c.pot, 'garden.json'), gj);
  };
  const refused = (what, c, re, args = ['consent'], over = {}) => {
    const r = runO([...args, '--pot', c.pot, '--check', ...listO(flagsO(c, over))]);
    if (r.status !== 2 || !re.test(r.stderr)) bad.push(`${what}: ${r.status} ${(r.stderr || r.stdout).slice(0, 200)}`);
  };
  // (a) the check side reads the keyring for its identity salts and holds nothing else of it: no signing salt is in the object the plan is made from
  const held = JSON.stringify(ctxO(o).locks);
  for (const s of Object.values(o.salts)) if (held.includes(s)) bad.push(`a signing salt is held: ${s.slice(0, 8)}`);
  // the property, not the shape: no signing salt as an own key, an inherited one or a hidden one
  for (const [slug, l] of Object.entries(ctxO(o).locks.agents)) {
    if (Reflect.ownKeys(l).join() !== 'identity_salt') bad.push(`${slug}: ${Reflect.ownKeys(l).join()} is held, not the identity salt alone`);
    if (l.signing_salt !== undefined || 'signing_salt' in l) bad.push(`${slug}: a signing salt is reachable on the held entry`);
  }
  // (b) an identity salt that is no string puts that kin off the list and blocks no other; for the gardener it is no ID
  for (const v of [5, {}, [], true]) {
    const c = cloneOrigin(o, editRing((ring) => {
      ring.agents['kin-b'].identity_salt = v;
    }));
    const r = runO(['consent', '--pot', c.pot, '--check', ...listO(flagsO(c))]);
    if (r.status !== 0) bad.push(`kin-b's identity salt ${JSON.stringify(v)} blocked kin-a: ${r.status} ${(r.stderr || r.stdout).slice(0, 160)}`);
    else if (names(c).includes('kin-b')) bad.push(`kin-b with an identity salt of ${JSON.stringify(v)} is on the list`);
  }
  refused('a gardener whose identity salt is a number', cloneOrigin(o, editRing((ring) => {
    ring.agents[GARDENER_O].identity_salt = 5;
  })), /gardener .* no ID or no key/);
  // (c) a keyring path or an agents map of the wrong type is refused by name
  for (const p of [5, ['a']]) refused(`a keyring path of ${JSON.stringify(p)}`, cloneOrigin(o, editGarden((gj) => {
    gj.keyring.path = p;
  })), /not a path inside the origin's tree/);
  refused('an agents map that is a number', cloneOrigin(o, (c) => G.writeJson(ringPath(c), { agents: 5 })), /holds no agents/);
  // (d) a kin with a salt and a body but no key in the pot is off the list, and does not stop another's yes
  const noKey = cloneOrigin(o, (c) => fs.rmSync(path.join(G.P.idDir(c.pot, 'kin-b'), 'kin-b-public-key.bin')));
  const rk = runO(['consent', '--pot', noKey.pot, '--check', ...listO(flagsO(noKey))]);
  if (rk.status !== 0) bad.push(`a kin with no key in the pot blocked another's yes: ${rk.status} ${(rk.stderr || rk.stdout).slice(0, 160)}`);
  refused('a yes for a kin with no key in the pot', noKey, /not on this home's list/, ['consent'], { kin: 'kin-b' });
  // (e) the gardener's key in the pot and in a body of his are one key, like a kin's: a drift is refused, not dropped
  refused('a gardener whose body key differs', cloneOrigin(o, (c) => {
    fs.mkdirSync(path.join(c.tree, 'agents', GARDENER_O, 'identity'), { recursive: true });
    fs.writeFileSync(path.join(c.tree, 'agents', GARDENER_O, 'identity', `${GARDENER_O}-public-key.bin`), crypto.randomBytes(32));
  }), /differ/);
  // (f) a drift in a kin the call is not about leaves that kin off the list; for the kin it is about it is a refusal at the issue too
  const driftB = cloneOrigin(o, (c) => fs.writeFileSync(path.join(c.tree, 'agents', 'kin-b', 'identity', 'kin-b-public-key.bin'), crypto.randomBytes(32)));
  if (names(driftB).includes('kin-b')) bad.push('kin-b, whose body key differs, is on the list');
  refused('issue --check for a kin whose body key differs', cloneOrigin(o, (c) => fs.writeFileSync(path.join(c.tree, 'agents', 'kin-a', 'identity', 'kin-a-public-key.bin'), crypto.randomBytes(32))), /differ/, ['issue']);
  // (g) the consent's plan carries the kin's passport as the tree holds it (the tree is where the origin keeps it), not an empty one from the pot
  const yes = cloneOrigin(o);
  giveYes(yes);
  const held1 = V.consentPlan(yes.pot, ctxO(yes), flagsO(yes)).passport?.certificates?.length;
  if (held1 !== 1) bad.push(`the consent plan holds ${held1} certificate(s) of the kin's passport, not the 1 the tree holds`);
  return [bad.length === 0, bad.join(' | ') || 'the keyring is held as identity salts alone; a salt that is no string, a keyring path or agents map of the wrong type, a kin with no key in the pot, a drift in the gardener, in another kin, and in the kin an issue is about are each read as they should be'];
}));

t('PV33-the-origin-may-keep-its-keyring-in-a-declared-home-apart-from-its-bodies', needO(() => {
  // Mori-shin's ruling of 2026-12-19 (01MA6TKC0X5N4WG8QX88TWN6CV): the bodies moved to the pot, the keyring stays where the gate reads it
  // until its own move. --keyring-root names the tree that holds <keyring.path>/locked-salts.json; without it, --origin-root does, as before.
  const bad = [];
  const o = ORIGIN0();
  const split = cloneOrigin(o, (c) => {
    c.ring = path.join(c.dir, 'ring');
    fs.mkdirSync(path.join(c.ring, 'tools'), { recursive: true });
    fs.renameSync(path.join(c.tree, 'tools', 'keyring'), path.join(c.ring, 'tools', 'keyring'));
  });
  const f = { ...flagsO(split), 'keyring-root': split.ring };
  // (a) the bodies alone in --origin-root: refused, as before; the keyring named apart: the yes reads, as the whole tree's did
  const alone = runO(['consent', '--pot', split.pot, '--check', ...listO(flagsO(split))]);
  if (alone.status !== 2 || !/keyring.*is not there/.test(alone.stderr)) bad.push(`bodies alone, no --keyring-root: ${alone.status} ${(alone.stderr || alone.stdout).slice(0, 160)}`);
  const before = snapshot(split.dir);
  const r = runO(['consent', '--pot', split.pot, '--check', ...listO(f)]);
  const whole = runO(['consent', '--pot', o.pot, '--check', ...listO(flagsO(o))]);
  if (r.status !== 0 || r.stdout !== whole.stdout) bad.push(`split tree: ${r.status} ${(r.stderr || r.stdout).slice(0, 200)} (the whole tree printed ${whole.stdout.slice(0, 80)})`);
  if (snapshot(split.dir) !== before) bad.push('--check wrote something');
  for (const s of secretsOf(o)) if ((r.stdout + r.stderr).includes(s)) bad.push(`a salt was printed: ${s.slice(0, 8)}`);
  const ri = runO(['issue', '--pot', split.pot, '--check', ...listO(f)]);
  if (/not-listed/.test(ri.stdout + ri.stderr)) bad.push(`issue --check reads the kin as not listed: ${(ri.stdout + ri.stderr).slice(0, 200)}`);
  // (b) the library reads the same IDs through the split as through the whole tree
  const g = G.readJson(path.join(split.pot, 'garden.json'));
  const origin = V.originHomeOf(split.pot, g, f);
  if (origin.root !== path.resolve(split.tree) || origin.keyring !== path.join(path.resolve(split.ring), 'tools', 'keyring', 'locked-salts.json')) bad.push(`originHomeOf: ${JSON.stringify(origin)}`);
  // (c) each refusal by its own words: a keyring home that is not there, that is a file, that holds no keyring, a flag with no tree
  const refusedWith = (what, rr, re) => {
    if (rr.status !== 2 || !re.test(rr.stderr)) bad.push(`${what}: ${rr.status} ${(rr.stderr || rr.stdout).slice(0, 200)}`);
  };
  refusedWith('a keyring home that is not there', runO(['consent', '--pot', split.pot, '--check', ...listO({ ...f, 'keyring-root': path.join(split.dir, 'nowhere') })]), /--keyring-root .* is not a directory/);
  const aFile = path.join(split.dir, 'a-file');
  fs.writeFileSync(aFile, 'not a tree');
  refusedWith('a keyring home that is a file', runO(['consent', '--pot', split.pot, '--check', ...listO({ ...f, 'keyring-root': aFile })]), /--keyring-root .* is not a directory/);
  refusedWith('a keyring home with no keyring (the bodies tree)', runO(['consent', '--pot', split.pot, '--check', ...listO({ ...f, 'keyring-root': split.tree })]), /keyring.*is not there.*--keyring-root/);
  // (d) the keyring home never stands in for the bodies: --origin-root is still required, and named
  const noOrigin = { ...f };
  delete noOrigin['origin-root'];
  refusedWith('--keyring-root without --origin-root', runO(['consent', '--pot', split.pot, '--check', ...listO(noOrigin)]), /--origin-root/);
  for (const empty of ['', true]) {
    let said = '';
    try {
      V.originHomeOf(split.pot, g, { ...f, 'keyring-root': empty });
    } catch (e) {
      said = String(e.message);
    }
    if (!/--keyring-root names no tree/.test(said)) bad.push(`a keyring home of ${JSON.stringify(empty)}: ${said.slice(0, 160) || 'read, not refused'}`);
  }
  // (e) a keyring whose identity salt is another kin's: the ID it makes is not the one the key attests, and the kin is not read as listed
  const wrong = cloneOrigin(split, (c) => {
    c.ring = path.join(c.dir, 'ring');
    const p = path.join(c.ring, 'tools', 'keyring', 'locked-salts.json');
    const ring = JSON.parse(fs.readFileSync(p, 'utf8'));
    ring.agents['kin-a'].identity_salt = ring.agents['kin-b'].identity_salt;
    fs.writeFileSync(p, JSON.stringify(ring));
  });
  const rw = runO(['consent', '--pot', wrong.pot, '--check', ...listO({ ...flagsO(wrong), 'keyring-root': wrong.ring })]);
  if (rw.status !== 2 || !/kin-a is not on this home's list/.test(rw.stderr)) bad.push(`a keyring with kin-b's identity salt for kin-a: ${rw.status} ${(rw.stderr || rw.stdout).slice(0, 200)} (wanted: refused, kin-a not on this home's list)`);
  return [bad.length === 0, bad.join(' | ') || "bodies in --origin-root and the keyring in --keyring-root read as the whole tree does, and nothing is written or printed; the bodies alone are refused; a keyring home that is missing, a file or keyless, and a keyring home without --origin-root, are each refused by name; another kin's identity salt is not read as the kin's"];
}));

t('PV34-the-binary-takes-keyring-root-and-the-usage-names-it', needO(() => {
  const bad = [];
  const usage = spawnSync(process.execPath, [path.join(KEYS, 'bin/keys.mjs'), '--help'], { encoding: 'utf8', timeout: 60000, input: '' });
  if (!/--keyring-root/.test(usage.stdout + usage.stderr)) bad.push('the usage does not name --keyring-root');
  const r = runO(['consent', '--check', '--pot', path.join(SCRATCH, 'no-such-pot'), '--origin-root', SCRATCH, '--keyring-root', SCRATCH, '--kin', 'x']);
  if (r.status === 64) bad.push(`--keyring-root is not a known flag: ${r.stderr.slice(0, 160)}`);
  return [bad.length === 0, bad.join(' | ') || 'the binary takes --keyring-root and the usage names it'];
}));

// ── the entry on a kept key whose home is the origin (debt B2, 2026-12-19): the kin's half of the entry is the origin's key, so it signs through the gate as consent and issue do ──────────
/** An origin exit, both halves signed through a library gate, carried to a host (kobun) that holds no key of its own for kin-a: the shape of an entry on the kept key. */
async function originArrived() {
  const o = cloneOrigin(ORIGIN0());
  giveYes(o);
  const chk = V.issueCheck(o.pot, ctxO(o), flagsO(o));
  const ask = (args, stdin) => D.signData(o.hex, args[args.indexOf('--signing-salt') + 1], stdin).toString('base64');
  await V.issueSignRun(o.pot, ctxO(o), flagsO(o), chk.plan.hashes, { roles: ['kin', 'gardener'], hex: null, hand: true, ask });
  const file = path.join(o.dir, 'arrived.json');
  fs.copyFileSync(path.join(o.tree, 'agents', 'kin-a', 'identity', 'passport.json'), file);
  const x = pot({ name: 'kobun', garden: '01M6XP2MNH3E81MH66VNNWG67T', gardener: 'gardener-b', hex: HOST_HEX, namespace: '花月庭', kin: [] });
  const reg = G.readJson(path.join(x.dir, 'agents', 'registry.json'));
  reg.agents.push({ slug: 'kin-a', name: 'kin-a', type: 'shin', shintai: 'own', fingerprint: keyOfO(o, 'kin-a').fingerprint, path: 'agents/kin-a' });
  G.writeJson(path.join(x.dir, 'agents', 'registry.json'), reg);
  const pins = `kin-a=${keyOfO(o, 'kin-a').fingerprint},${GARDENER_O}=${keyOfO(o, GARDENER_O).fingerprint}`;
  const flags = { passport: file, exit: chk.plan.hashes.exit, slug: 'kin-a', 'home-pot': o.pot, 'origin-root': o.tree, pins };
  return { o, x, file, exit: chk.plan.hashes.exit, flags };
}
const keyOfO = (o, slug) => G.keyOf(o.hex, o.salts[slug]);
const listE = (f) => Object.entries(f).flatMap(([k, v]) => [`--${k}`, String(v)]);

t('PV35-the-origin-kins-half-of-an-entry-on-the-kept-key-signs-through-the-gate', needO(async () => {
  const bad = [];
  const { o, x, flags } = await originArrived();
  // a gate older than 2026-12-19 takes consent and exit only: the entry is refused there, its words passed on, and nothing is written at the host
  const today = standinGate(o, { formats: OLDER_GATE_FORMATS });
  const T = entryO(o, today);
  const ck = T.run(['enter', '--pot', x.dir, '--check', ...listE(flags)]);
  const expect = (ck.stdout.match(/^expect: (\S+)$/m) ?? [])[1];
  if (ck.status !== 0 || !expect) return [false, `enter --check on the kept key: ${ck.status} ${(ck.stderr || ck.stdout).slice(0, 400)}`];
  const before = snapshot(x.dir);
  const r0 = T.run(['enter', '--pot', x.dir, '--sign', '--as', 'kin', '--expect', expect, ...listE(flags)]);
  if (r0.status === 0 || !/not on the statement allowlist/.test(r0.stderr) || snapshot(x.dir) !== before) bad.push(`a gate without the entry: ${r0.status} ${r0.stderr.slice(0, 200)}`);
  // the gate as installed (since 2026-12-19): the kin's half is the gate's
  const gate = standinGate(o);
  const E = entryO(o, gate);
  const r = E.run(['enter', '--pot', x.dir, '--sign', '--as', 'kin', '--expect', expect, ...listE(flags)]);
  if (r.status !== 0 || !/still owed: gardener/.test(r.stdout)) bad.push(`enter --sign --as kin: ${r.status} ${(r.stderr || r.stdout).slice(0, 300)}`);
  const calls = gate.calls();
  const c0 = calls[0]?.a ?? [];
  if (calls.length !== 1) bad.push(`the gate was asked ${calls.length} times, not once`);
  if (c0[0] !== 'statement' || c0[c0.indexOf('--role') + 1] !== 'kin' || c0[c0.indexOf('--signing-salt') + 1] !== o.salts['kin-a'] || !c0.includes('--reason')) bad.push(`the gate was asked ${JSON.stringify(c0)}`);
  if (c0.includes('--master-salt-stdin') || c0.includes('--garden')) bad.push('a test lever or --garden reached the gate');
  if (E.custodyReads().length) bad.push(`custody was read: ${E.custodyReads()}`);
  for (const s of secretsOf(o)) if ((r.stdout + r.stderr).includes(s)) bad.push(`a salt was printed: ${s.slice(0, 8)}`);
  const held = G.readJson(path.join(x.dir, 'agents', 'kin-a', 'identity', 'passport.json'));
  const entry = PS.readPassport(held).entries?.[0]?.value;
  const sig = entry?.signatures?.find((s) => s.by === 'kin')?.signature;
  if (!sig) bad.push(`the host's passport holds no kin's half of the entry: ${JSON.stringify(Object.keys(PS.readPassport(held)))}`);
  else {
    const bytes = PS.statementBytes(PS.FORMATS.entry, Object.fromEntries(Object.entries(entry.statement).filter(([k]) => k !== 'format')));
    if (!verifies(o, 'kin-a', bytes, sig)) bad.push("the kin's half does not verify under kin-a's key on file");
    if (calls[0]?.sha !== crypto.createHash('sha256').update(bytes).digest('hex')) bad.push('the gate was handed other bytes than the entry');
  }
  return [bad.length === 0, bad.join(' | ') || "an origin kin entering on the kept key: the kin's half is the gate's (statement, role kin, the kin's own salt from the origin's keyring, a reason, no lever), over the entry's bytes, no custody read, no salt printed; it verifies under the kin's key on file; the gardener is still owed; a gate older than the entry format refuses it and nothing is written"];
}));

t('PV36-the-origin-kins-entry-half-is-refused-before-the-gate-and-checked-after-it', needO(async () => {
  const bad = [];
  // the origin's tree not named: refused by name before the gate is asked, nothing written at the host
  {
    const { o, x, flags } = await originArrived();
    const gate = standinGate(o);
    const E = entryO(o, gate);
    const ck = E.run(['enter', '--pot', x.dir, '--check', ...listE(flags)]);
    const expect = (ck.stdout.match(/^expect: (\S+)$/m) ?? [])[1];
    const { 'origin-root': _drop, ...noTree } = flags;
    const before = snapshot(x.dir);
    const r = E.run(['enter', '--pot', x.dir, '--sign', '--as', 'kin', '--expect', String(expect), ...listE(noTree)]);
    if (r.status === 0 || !/--origin-root/.test(r.stderr) || gate.calls().length || snapshot(x.dir) !== before) bad.push(`no --origin-root: ${r.status} ${r.stderr.slice(0, 200)}; gate asked ${gate.calls().length}; host changed ${snapshot(x.dir) !== before}`);
    if (E.custodyReads().length) bad.push(`no --origin-root read custody: ${E.custodyReads()}`);
  }
  // what the gate answers is checked: another key, or no signature, and nothing is written at the host
  for (const mode of ['wrong-key', 'garbage', 'refuse']) {
    const { o, x, flags } = await originArrived();
    const gate = standinGate(o);
    const E = entryO(o, gate);
    const ck = E.run(['enter', '--pot', x.dir, '--check', ...listE(flags)]);
    const expect = (ck.stdout.match(/^expect: (\S+)$/m) ?? [])[1];
    gate.setMode(mode);
    const before = snapshot(x.dir);
    const r = E.run(['enter', '--pot', x.dir, '--sign', '--as', 'kin', '--expect', String(expect), ...listE(flags)]);
    if (r.status === 0 || snapshot(x.dir) !== before) bad.push(`a gate in ${mode}: ${r.status} ${r.stderr.slice(0, 160)}; host changed ${snapshot(x.dir) !== before}`);
    if (mode !== 'refuse' && !/does not verify under the key on file/.test(r.stderr)) bad.push(`a gate in ${mode} was not refused for its signature: ${r.stderr.slice(0, 160)}`);
  }
  // a closed origin: its key is the gate's, and the closed list means "read by its own signing gate and by nothing else", so the gate is asked and
  // no custody is read (the security ruling of 22 Dec 2026, which turns this block around: it once asserted a refusal before the gate). A closed
  // home that is not the origin has no gate route here and is stopped by readMaster's own closed check, first (test-declared-custody DC6).
  {
    const { o, x, flags } = await originArrived();
    const gate = standinGate(o);
    const ck = entryO(o, gate).run(['enter', '--pot', x.dir, '--check', ...listE(flags)]);
    const expect = (ck.stdout.match(/^expect: (\S+)$/m) ?? [])[1];
    const og = G.readJson(path.join(o.pot, 'garden.json')).garden;
    const E = entryO(o, gate, { closed: [og] });
    const r = E.run(['enter', '--pot', x.dir, '--sign', '--as', 'kin', '--expect', String(expect), ...listE(flags)]);
    if (r.status !== 0 || /is closed/.test(r.stderr) || gate.calls().length !== 1 || E.custodyReads().length)
      bad.push(`a closed origin: ${r.status} ${r.stderr.slice(0, 160)}; gate asked ${gate.calls().length}; custody ${E.custodyReads()}`);
  }
  // the library: a kept home that is not the origin's is no gate's (its own custody signs, as before); the origin's with no gate is refused
  const h = home();
  if (V.keptOriginSigner?.(h.dir, G.readJson(path.join(h.dir, 'garden.json')), {}, { slug: 'kin-a' }, () => 'x') !== null) bad.push('a planted kept home was handed a gate signer');
  const o = cloneOrigin(ORIGIN0());
  const og = G.readJson(path.join(o.pot, 'garden.json'));
  const noGate = await fail(() => V.keptOriginSigner(o.pot, og, { 'origin-root': o.tree }, { slug: 'kin-a', fingerprint: keyOfO(o, 'kin-a').fingerprint, 'public-key': keyOfO(o, 'kin-a').b64 }, undefined));
  if (!/statement verb, and none was handed/.test(noGate ?? '')) bad.push(`the origin with no gate: ${noGate}`);
  return [bad.length === 0, bad.join(' | ') || "the origin's tree not named is refused before the gate is asked, and a closed origin goes to the gate with no custody read; a gate's wrong key, no signature or refusal writes nothing at the host; a planted kept home is not the gate's; the origin with no gate is refused"];
}));

// ── the certificate's kin half on a kept origin key, with the origin closed (the security ruling of 22 Dec 2026): keptSigner asks the gate, never the closed list first ──
t('PV40-a-closed-origin-signs-the-kept-kins-certificate-half-through-its-gate', needO(async () => {
  const bad = [];
  const { o, x } = await originArrived();
  const k = keyOfO(o, 'kin-a');
  G.writeKey(x.dir, 'kin-a', k.raw, k.fingerprint);
  fs.mkdirSync(path.join(x.dir, 'agents', 'kin-a'), { recursive: true });
  fs.writeFileSync(path.join(x.dir, 'agents', 'kin-a', 'SKILL.md'), `---\nname: kin-a\nversion: '1.0.0'\n---\n# kin-a\n`);
  const regf = path.join(x.dir, 'agents', 'registry.json');
  const reg = G.readJson(regf);
  const row = reg.agents.find((a) => a.slug === 'kin-a');
  row['carried-from'] = { fingerprint: k.fingerprint, exit: 'e'.repeat(64), residence: 'both' };
  G.writeJson(regf, reg);
  // a stand-in that signs any format line: what is held here is the route to the gate, not the gate's allowlist (today's real gate does not yet take a
  // certificate, whose bytes are one canonical JSON line, covenant.mjs statementBytes; that is the gate's own change)
  const gate = standinGate(o, { formats: null });
  const og = G.readJson(path.join(o.pot, 'garden.json')).garden;
  const E = entryO(o, gate, { closed: [og] });
  // the host's two texts, laid here so the row needs nothing outside the skills it is run against (covenant write keeps what a pot holds)
  fs.mkdirSync(path.join(x.dir, 'lore'), { recursive: true });
  for (const [rel, title] of [['lore/covenant.md', 'the covenant'], ['lore/codex.md', 'the codex']])
    fs.writeFileSync(path.join(x.dir, rel), `---\nid: ${UL.newUlid()}\ntitle: ${title}\n---\n\n# ${title}\n`);
  const cw = E.run(['covenant', 'write', '--pot', x.dir], { top: true });
  if (cw.status !== 0) return [false, `covenant write at the host: ${cw.status} ${(cw.stderr || cw.stdout).slice(0, 300)}`];
  // the sponsor first is refused by the order before this garden's custody or any gate is asked: a refusal never asks for the gardener's hand
  const s0 = E.run(['certificate', 'sign', '--pot', x.dir, '--for', 'kin-a', '--as', 'gardener-b'], { top: true });
  if (s0.status === 0 || !/sign their certificate here first/.test(`${s0.stdout}${s0.stderr}`) || E.custodyReads().length || gate.calls().length)
    bad.push(`the sponsor first: ${s0.status} ${(s0.stdout + s0.stderr).slice(0, 200)}; custody reads ${E.custodyReads().length}, gate asked ${gate.calls().length}`);
  const r = E.run(['certificate', 'sign', '--pot', x.dir, '--for', 'kin-a', '--as', 'kin-a', '--home-pot', o.pot, '--origin-root', o.tree], { top: true });
  const out = `${r.stdout}${r.stderr}`;
  if (/is closed/.test(out)) bad.push(`the closed list stopped the origin before its gate: ${out.slice(0, 200)}`);
  const calls = gate.calls();
  if (calls.length !== 1 || calls[0].a[0] !== 'statement' || calls[0].a[calls[0].a.indexOf('--role') + 1] !== 'kin') bad.push(`the gate was asked ${JSON.stringify(calls.map((c) => c.a))}`);
  if (E.custodyReads().length) bad.push(`custody was read: ${E.custodyReads()}`);
  if (r.status !== 0 || !/agentic-teammate/.test(out)) bad.push(`certificate sign: ${r.status} ${out.slice(0, 300)}`);
  const held = G.readJson(path.join(x.dir, 'agents', 'kin-a', 'identity', 'passport.json'));
  const cert = held?.certificates?.at(-1);
  const half = cert?.signatures?.['agentic-teammate'];
  if (!half || !verifies(o, 'kin-a', Buffer.from(CV.statementBytes(cert.statement)), half)) bad.push("the kin's half is not there, or does not verify under kin-a's key");
  if (calls[0]?.sha && cert && calls[0].sha !== crypto.createHash('sha256').update(CV.statementBytes(cert.statement)).digest('hex')) bad.push('the gate was handed other bytes than the certificate');
  return [bad.length === 0, bad.join(' | ') || "a closed origin: the kept kin's certificate half is signed by its gate (statement, role kin), the closed list does not stop it first, no custody is read"];
}));

// ── seal-staged on a kept origin key (an arrival, 23 Dec 2026): the origin's gate signs a seal through `sign`, no `--garden` and no `built-for:`
// line asked of it; a planted gate is refused before it signs; the `built-for:` check of a planted garden's own route is untouched ──
// `item`, when given, is what the stand-in's `item` verb prints; by default the real gate's three lines for the origin's legacy item
// (runtime signing-gate/bonsai-gate.swift: keychainService and keychainAccount with no --garden), so the match is held to what the real gate says
// `says`, `signs` and `during` make it answer wrongly, one thing at a time: another fingerprint; a signature by another salt's key ('salt'), over other
// bytes ('bytes') or none at all ('words'); and a file written while one verb is being asked ({ verb, file, text })
function originSealGate(o, { plantedFor = null, item = null, says = null, signs = null, during = null } = {}) {
  const dir = path.join(o.dir, `sgate${++GN}`);
  fs.mkdirSync(dir, { recursive: true });
  const bin = path.join(dir, 'bonsai-gate');
  const log = path.join(dir, 'calls.log');
  fs.writeFileSync(path.join(dir, 'master'), o.hex, { mode: 0o600 });
  const derive = pathToFileURL(path.join(SKILLS, 'bonsai-garden-sign', 'lib', 'derive-key.mjs')).href;
  fs.writeFileSync(bin, `#!${process.execPath}
// A STAND-IN GATE (test-passport-verbs.mjs, PV43), never a real one: persons, item, fingerprint and sign, as an origin's or a planted garden's
const fs = require('node:fs');
(async () => {
  const a = process.argv.slice(2);
  const input = fs.readFileSync(0);
  fs.appendFileSync(${JSON.stringify(log)}, JSON.stringify({ a }) + '\\n');
  const D = await import(${JSON.stringify(derive)});
  const planted = ${JSON.stringify(plantedFor)};
  const opt = (n) => (a.includes(n) ? a[a.indexOf(n) + 1] : undefined);
  if (a[0] === 'persons') { console.log('injected: true'); if (planted) console.log('built-for: ' + planted); return; }
  if (a[0] === 'item') { console.log(${JSON.stringify(item)} ?? (planted ? 'service: bon-sai.garden\\naccount: ' + planted + '/master-salt\\ngarden:  ' + planted : 'service: Bonsai Garden Master Salt\\naccount: bonsai-master-salt\\ngarden:  origin (the legacy item, until the origin garden is re-provisioned)')); return; }
  if (planted && opt('--garden') !== planted) { process.stderr.write('bonsai-gate: this gate is built for garden ' + planted + ' alone; not reading\\n'); process.exit(4); }
  const master = fs.readFileSync(${JSON.stringify(path.join(dir, 'master'))}, 'utf8');
  const salt = opt('--signing-salt');
  const during = ${JSON.stringify(during)};
  if (during && a[0] === during.verb) fs.writeFileSync(during.file, during.text);
  if (a[0] === 'fingerprint' && ${JSON.stringify(says)}) { console.log(${JSON.stringify(says)}); return; }
  const signs = ${JSON.stringify(signs)};
  if (a[0] === 'sign' && signs) { console.log(signs.words ?? D.signData(master, signs.salt ?? salt, signs.bytes ? Buffer.concat([input, Buffer.from('x')]) : input).toString('base64')); return; }
  if (a[0] === 'fingerprint') { console.log(require('node:crypto').createHash('sha256').update(Buffer.from(D.derivePublicKey(master, salt).publicKeyHex, 'hex')).digest('hex').slice(0, 32)); return; }
  if (a[0] === 'sign') { if (!input.subarray(0, 15).equals(Buffer.from('bonsai-seal-v2\\n'))) process.exit(2); console.log(D.signData(master, salt, input).toString('base64')); return; }
  process.exit(2);
})();
`, { mode: 0o755 });
  const calls = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
  return { bin, calls };
}

/** A host with one staged note of kin-a's, whose kept key is the origin's: what seal-staged is asked to seal, and where the seal would land. */
async function originNote() {
  const { o, x } = await originArrived();
  const k = keyOfO(o, 'kin-a');
  G.writeKey(x.dir, 'kin-a', k.raw, k.fingerprint);
  const regf = path.join(x.dir, 'agents', 'registry.json');
  const reg = G.readJson(regf);
  reg.agents.find((a) => a.slug === 'kin-a')['carried-from'] = { fingerprint: k.fingerprint, exit: 'e'.repeat(64), residence: 'both' };
  G.writeJson(regf, reg);
  const git = (...a) => spawnSync('git', ['-C', x.dir, ...a], { encoding: 'utf8' });
  if (!fs.existsSync(path.join(x.dir, '.git'))) git('init', '-q');
  const rel = 'home/kin-a/working/note.md';
  fs.mkdirSync(path.join(x.dir, 'home', 'kin-a', 'working'), { recursive: true });
  fs.writeFileSync(path.join(x.dir, rel), `---\nid: ${UL.newUlid()}\ntitle: a note\n---\n\nkin-a's own.\n`);
  git('add', '--', rel);
  const sidecar = path.join(x.dir, 'home', 'kin-a', 'working', '.note.md.bonsaisig');
  const args = ['seal-staged', '--pot', x.dir, '--as', 'kin-a', '--home-pot', o.pot, '--origin-root', o.tree, '--', rel];
  return { o, x, k, file: path.join(x.dir, rel), sidecar, args };
}
/** One refusal of that route: run it with this gate, and say what is wrong unless it is refused in these words, no seal is on disk, and the gate was asked no verb of `never`. */
function refusedNote(n, gate, what, words, never) {
  const r = entryO(n.o, gate).run(n.args, { top: true });
  const out = `${r.stdout}${r.stderr}`;
  const asked = gate.calls().map((c) => c.a[0]);
  const wrong = [];
  if (r.status === 0 || !words.test(out)) wrong.push(`exit ${r.status}, ${out.slice(0, 300)}`);
  if (fs.existsSync(n.sidecar)) wrong.push('a seal is on disk');
  if (asked.some((v) => never === 'any' || never.includes(v))) wrong.push(`the gate was asked ${asked}`);
  return wrong.length ? [`${what}: ${wrong.join('; ')}`] : [];
}

t('PV43-seal-staged-on-a-kept-origin-key-signs-through-the-origins-gate', needO(async () => {
  const bad = [];
  const { o, k, sidecar, args } = await originNote();
  // a planted gate handed for the origin: refused before it signs, nothing written
  const pg = originSealGate(o, { plantedFor: '01M6XP2MNH3E81MH66VNNWG67T' });
  const r0 = entryO(o, pg).run(args, { top: true });
  if (r0.status === 0 || !/planted garden's/.test(`${r0.stdout}${r0.stderr}`) || fs.existsSync(sidecar) || pg.calls().some((c) => c.a[0] === 'sign'))
    bad.push(`a planted gate for the origin: ${r0.status} ${(r0.stdout + r0.stderr).slice(0, 300)}`);
  // an item that is not the origin's, read whole (Mori-shin's read, 24 Dec): each refused before any key is asked, nothing written
  for (const [why, item] of [
    ['origin-x', 'service: Bonsai Garden Master Salt\naccount: bonsai-master-salt\ngarden:  origin-x'],
    ['another account', 'service: Bonsai Garden Master Salt\naccount: bonsai-master-salt-2\ngarden:  origin (the legacy item)'],
    ['another service', 'service: bon-sai.garden\naccount: bonsai-master-salt\ngarden:  origin (the legacy item)'],
    ['the garden word alone, no names', 'garden:  origin (the legacy item)'],
    ['two account lines', 'service: Bonsai Garden Master Salt\naccount: bonsai-master-salt\naccount: other\ngarden:  origin'],
  ]) {
    const ig = originSealGate(o, { item });
    const ri = entryO(o, ig).run(args, { top: true });
    if (ri.status === 0 || !/does not read the origin's item/.test(`${ri.stdout}${ri.stderr}`) || fs.existsSync(sidecar) || ig.calls().some((c) => c.a[0] === 'fingerprint' || c.a[0] === 'sign'))
      bad.push(`an item that is not the origin's (${why}): ${ri.status} ${(ri.stdout + ri.stderr).slice(0, 300)}`);
  }
  // the origin's gate: sealed through `sign`, never with --garden, and the seal verifies under kin-a's key
  const og = originSealGate(o);
  const E = entryO(o, og);
  const r = E.run(args, { top: true });
  const out = `${r.stdout}${r.stderr}`;
  const calls = og.calls();
  if (r.status !== 0 || !fs.existsSync(sidecar)) bad.push(`seal-staged through the origin's gate: ${r.status} ${out.slice(0, 400)}`);
  if (calls.some((c) => c.a.includes('--garden'))) bad.push(`the origin's gate was asked with --garden: ${JSON.stringify(calls.map((c) => c.a))}`);
  if (!calls.some((c) => c.a[0] === 'sign') || calls.some((c) => c.a[0] === 'statement')) bad.push(`the gate was asked ${JSON.stringify(calls.map((c) => c.a[0]))}`);
  if (E.custodyReads().length) bad.push(`custody was read: ${E.custodyReads()}`);
  if (fs.existsSync(sidecar)) {
    const sc = G.readJson(sidecar);
    if (sc.signer !== 'kin-a' || sc.fingerprint !== k.fingerprint) bad.push(`the seal names ${sc.signer} ${sc.fingerprint}`);
  }
  return [bad.length === 0, bad.join(' | ') || "a kept origin key seals at the host through the origin's gate (sign, no --garden, no custody read); a planted gate handed for the origin is refused before it signs, nothing written"];
}));

t('PV44-a-public-key-on-file-that-is-not-the-registrys-is-refused-before-the-gate-is-asked', needO(async () => {
  const n = await originNote();
  const other = keyOfO(n.o, GARDENER_O);
  G.writeKey(n.o.pot, 'kin-a', other.raw, other.fingerprint);
  const bad = refusedNote(n, originSealGate(n.o), "the home pot holds another key as kin-a's", /public key in the home pot is not the one the registry records/, 'any');
  return [bad.length === 0, bad.join(' | ') || "a public key in the home pot that is not the registry's is refused by name, the gate asked nothing, no seal on disk"];
}));

t('PV45-a-gate-with-another-fingerprint-is-refused-before-it-signs', needO(async () => {
  const n = await originNote();
  const bad = refusedNote(n, originSealGate(n.o, { says: keyOfO(n.o, GARDENER_O).fingerprint }), "a gate that answers with another key's fingerprint", /from the origin's gate is not the fingerprint the registry records/, ['sign']);
  return [bad.length === 0, bad.join(' | ') || "a gate whose fingerprint is not the registry's is refused by name before it is asked to sign, no seal on disk"];
}));

t('PV46-a-signature-that-does-not-verify-leaves-no-seal', needO(async () => {
  const bad = [];
  const n = await originNote();
  for (const [what, signs] of [
    ["a signature by another kin's key", { salt: n.o.salts[GARDENER_O] }],
    ['a signature over other bytes', { bytes: true }],
    ['an answer that is no signature', { words: 'signed' }],
  ])
    bad.push(...refusedNote(n, originSealGate(n.o, { signs }), what, /signature for kin-a does not verify under the key the registry records/, []));
  return [bad.length === 0, bad.join(' | ') || "a signature by another key, one over other bytes, and an answer that is no signature are each refused by name, no seal on disk"];
}));

t('PV47-a-file-that-changes-while-the-gate-is-asked-leaves-no-seal', needO(async () => {
  const bad = [];
  for (const [what, verb, never] of [
    ['changed before the signature is asked', 'fingerprint', ['sign']],
    ['changed while the signature is asked', 'sign', []],
  ]) {
    const n = await originNote();
    const text = `${fs.readFileSync(n.file, 'utf8')}another line, never staged\n`;
    bad.push(...refusedNote(n, originSealGate(n.o, { during: { verb, file: n.file, text } }), what, /changed since/, never));
  }
  return [bad.length === 0, bad.join(' | ') || 'a file that changes after it was staged is refused by name, whether before the signature is asked (then it is not asked) or while it is; no seal on disk'];
}));

t('PV48-no-usable-signing-salt-in-the-origins-keyring-is-refused-before-the-gate-is-asked', needO(async () => {
  const bad = [];
  for (const [what, edit] of [
    ['no signing salt', (row) => delete row.signing_salt],
    ['a signing salt that is not one line', (row) => (row.signing_salt = 'kin-a-sign#7\nx')],
  ]) {
    const n = await originNote();
    const ringFile = path.join(n.o.tree, 'tools', 'keyring', 'locked-salts.json');
    const ring = G.readJson(ringFile);
    edit(ring.agents['kin-a']);
    G.writeJson(ringFile, ring);
    bad.push(...refusedNote(n, originSealGate(n.o), what, /holds no signing salt for kin-a/, 'any'));
  }
  return [bad.length === 0, bad.join(' | ') || "a keyring with no signing salt for the kin, or one that is not one line, is refused by name, the gate asked nothing, no seal on disk"];
}));

t('PV49-only-refuses-a-name-that-matches-no-row', async () => {
  const bad = [];
  for (const names of ['nothing', 'PV45,nothing']) {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--only', names], { encoding: 'utf8', timeout: 60000 });
    if (r.status !== 2 || !/--only nothing matches no row/.test(r.stderr) || /rows pass/.test(r.stdout)) bad.push(`--only ${names}: ${r.status} ${(r.stderr || r.stdout).slice(0, 200)}`);
  }
  return [bad.length === 0, bad.join(' | ') || '--only with a name that matches no row exits 2 and names it, also beside one that does; no row is run'];
});

// ── the counterpart (the security ruling of 22 Dec 2026): a closed kept home that is NOT the origin has no gate route; readMaster's own closed check stops it, nothing asked ──
t('PV41-a-closed-home-that-is-not-the-origin-is-stopped-at-the-certificate-nothing-asked', needO(async () => {
  const bad = [];
  const { o, x } = await originArrived();
  const k = keyOfO(o, 'kin-a');
  G.writeKey(x.dir, 'kin-a', k.raw, k.fingerprint);
  fs.mkdirSync(path.join(x.dir, 'agents', 'kin-a'), { recursive: true });
  fs.writeFileSync(path.join(x.dir, 'agents', 'kin-a', 'SKILL.md'), `---\nname: kin-a\nversion: '1.0.0'\n---\n# kin-a\n`);
  const regf = path.join(x.dir, 'agents', 'registry.json');
  const reg = G.readJson(regf);
  reg.agents.find((a) => a.slug === 'kin-a')['carried-from'] = { fingerprint: k.fingerprint, exit: 'e'.repeat(64), residence: 'both' };
  G.writeJson(regf, reg);
  // the same home made a planted garden: it declares a custody tier (so it is no origin) and keeps its salts in the pot
  const gf = path.join(o.pot, 'garden.json');
  G.writeJson(gf, { ...G.readJson(gf), 'custody-tier': 'os-protected' });
  G.writeJson(path.join(o.pot, 'locked-salts.json'), G.readJson(path.join(o.tree, 'tools', 'keyring', 'locked-salts.json')));
  const gate = standinGate(o, { formats: null });
  const og = G.readJson(gf).garden;
  fs.mkdirSync(path.join(x.dir, 'lore'), { recursive: true });
  for (const [rel, title] of [['lore/covenant.md', 'the covenant'], ['lore/codex.md', 'the codex']])
    fs.writeFileSync(path.join(x.dir, rel), `---\nid: ${UL.newUlid()}\ntitle: ${title}\n---\n\n# ${title}\n`);
  const E = entryO(o, gate, { closed: [og] });
  const cw = E.run(['covenant', 'write', '--pot', x.dir], { top: true });
  if (cw.status !== 0) return [false, `covenant write at the host: ${cw.status} ${(cw.stderr || cw.stdout).slice(0, 300)}`];
  const before = fs.readFileSync(regf);
  const r = E.run(['certificate', 'sign', '--pot', x.dir, '--for', 'kin-a', '--as', 'kin-a', '--home-pot', o.pot], { top: true });
  const out = `${r.stdout}${r.stderr}`;
  if (r.status === 0 || !/is closed/.test(out)) bad.push(`not stopped as closed: ${r.status} ${out.slice(0, 300)}`);
  if (gate.calls().length) bad.push(`the gate was asked: ${JSON.stringify(gate.calls().map((c) => c.a))}`);
  if (E.custodyReads().length) bad.push(`custody was read: ${E.custodyReads()}`);
  if (fs.existsSync(path.join(x.dir, 'agents', 'kin-a', 'identity', 'passport.json'))) bad.push('a passport was written');
  if (!fs.readFileSync(regf).equals(before)) bad.push('the registry changed');
  // control: the same home, not closed, goes past the closed check to its custody search (this world keeps no item, so the search finds none: that it
  // searched is what the control shows), and the gate is still not asked
  const E2 = entryO(o, gate, {});
  const r2 = E2.run(['certificate', 'sign', '--pot', x.dir, '--for', 'kin-a', '--as', 'kin-a', '--home-pot', o.pot], { top: true });
  const out2 = `${r2.stdout}${r2.stderr}`;
  if (/is closed/.test(out2) || !/cannot read garden \S+'s salt/.test(out2) || gate.calls().length) bad.push(`control, not closed: ${r2.status} ${out2.slice(0, 200)}`);
  return [bad.length === 0, bad.join(' | ') || 'a closed kept home that is not the origin: stopped as closed by readMaster, no gate, no custody read, nothing written; not closed, the same home goes on to its custody search'];
}));

// ── PV42, only when PV_REAL_GATE names a TEST build of the signing gate (build-gate.py --test-build; arrival rehearsal, 22 Dec 2026): the path from
// keptSigner to the real binary, end to end. A thin wrapper adds the test build's --master-salt-stdin and this world's throwaway master; no Keychain,
// no prompt. The sponsor first is refused before the gate is asked; the kin's half is the gate's and verifies; role gardener on a certificate is the
// gate's own refusal (exit 4). Without the variable the row is not registered, so a run never reports it passed. ──
function realGateWrapper(o, real) {
  const dir = path.join(o.dir, `realgate${++GN}`);
  fs.mkdirSync(path.join(dir, 'home'), { recursive: true });
  const bin = path.join(dir, 'bonsai-gate');
  const log = path.join(dir, 'calls.log');
  fs.writeFileSync(path.join(dir, 'master'), o.hex, { mode: 0o600 });
  fs.writeFileSync(
    bin,
    `#!${process.execPath}
// A WRAPPER around a TEST build of the gate (test-passport-verbs.mjs PV42): the master is this world's throwaway, handed on stdin
const fs = require('node:fs'), cp = require('node:child_process'), crypto = require('node:crypto');
const a = process.argv.slice(2);
const input = fs.readFileSync(0);
fs.appendFileSync(${JSON.stringify(log)}, JSON.stringify({ a, sha: crypto.createHash('sha256').update(input).digest('hex') }) + '\\n');
const master = fs.readFileSync(${JSON.stringify(path.join(dir, 'master'))}, 'utf8');
const r = cp.spawnSync(${JSON.stringify(real)}, [...a, '--master-salt-stdin'], { input: Buffer.concat([Buffer.from(master + '\\n'), input]),
  env: { PATH: '/usr/bin:/bin', HOME: ${JSON.stringify(path.join(dir, 'home'))}, BONSAI_GATE_LOG: ${JSON.stringify(path.join(dir, 'gate.log'))} } });
process.stdout.write(r.stdout ?? ''); process.stderr.write(r.stderr ?? ''); process.exit(r.status ?? 1);
`,
    { mode: 0o755 },
  );
  const calls = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
  return { bin, calls };
}
if (process.env.PV_REAL_GATE)
  t('PV42-the-kept-kins-certificate-half-through-the-real-gate-test-build', needO(async () => {
    const bad = [];
    const real = path.resolve(process.env.PV_REAL_GATE);
    const { o, x } = await originArrived();
    const k = keyOfO(o, 'kin-a');
    G.writeKey(x.dir, 'kin-a', k.raw, k.fingerprint);
    fs.mkdirSync(path.join(x.dir, 'agents', 'kin-a'), { recursive: true });
    fs.writeFileSync(path.join(x.dir, 'agents', 'kin-a', 'SKILL.md'), `---\nname: kin-a\nversion: '1.0.0'\n---\n# kin-a\n`);
    const regf = path.join(x.dir, 'agents', 'registry.json');
    const reg = G.readJson(regf);
    // a real arrival's row carries the kin's kanji id; the gate's grammar has no null, so a party with none is refused there (Mori-shin, 22 Dec)
    Object.assign(reg.agents.find((a) => a.slug === 'kin-a'), { kanji: o.ids['kin-a'] });
    reg.agents.find((a) => a.slug === 'kin-a')['carried-from'] = { fingerprint: k.fingerprint, exit: 'e'.repeat(64), residence: 'both' };
    G.writeJson(regf, reg);
    fs.mkdirSync(path.join(x.dir, 'lore'), { recursive: true });
    for (const [rel, title] of [['lore/covenant.md', 'the covenant'], ['lore/codex.md', 'the codex']])
      fs.writeFileSync(path.join(x.dir, rel), `---\nid: ${UL.newUlid()}\ntitle: ${title}\n---\n\n# ${title}\n`);
    const gate = realGateWrapper(o, real);
    const E = entryO(o, gate);
    const cw = E.run(['covenant', 'write', '--pot', x.dir], { top: true });
    if (cw.status !== 0) return [false, `covenant write at the host: ${cw.status} ${(cw.stderr || cw.stdout).slice(0, 300)}`];
    // the sponsor first: refused by the order, the gate never asked
    const s0 = E.run(['certificate', 'sign', '--pot', x.dir, '--for', 'kin-a', '--as', 'gardener-b'], { top: true });
    if (s0.status === 0 || !/sign their certificate here first/.test(`${s0.stdout}${s0.stderr}`) || gate.calls().length || E.custodyReads().length) bad.push(`the sponsor first: ${s0.status} ${(s0.stdout + s0.stderr).slice(0, 200)}; gate asked ${gate.calls().length}`);
    // the kin's half, through the real gate
    const r = E.run(['certificate', 'sign', '--pot', x.dir, '--for', 'kin-a', '--as', 'kin-a', '--home-pot', o.pot, '--origin-root', o.tree], { top: true });
    const out = `${r.stdout}${r.stderr}`;
    if (r.status !== 0 || !/agentic-teammate/.test(out)) bad.push(`certificate sign as the kin through the real gate: ${r.status} ${out.slice(0, 400)}`);
    const calls = gate.calls();
    if (calls.length !== 1 || calls[0].a[calls[0].a.indexOf('--role') + 1] !== 'kin') bad.push(`the gate was asked ${JSON.stringify(calls.map((c) => c.a))}`);
    if (E.custodyReads().length) bad.push(`custody was read: ${E.custodyReads()}`);
    const cert = G.readJson(path.join(x.dir, 'agents', 'kin-a', 'identity', 'passport.json'))?.certificates?.at(-1);
    const bytes = cert ? Buffer.from(CV.statementBytes(cert.statement)) : null;
    const half = cert?.signatures?.['agentic-teammate'];
    if (!half || !verifies(o, 'kin-a', bytes, half)) bad.push("the kin's half is not there, or does not verify under kin-a's key");
    // role gardener on a certificate: the gate's own refusal, before any key
    if (bytes) {
      const g = spawnSync(gate.bin, ['statement', '--role', 'gardener', '--signing-salt', o.salts[GARDENER_O], '--reason', 'PV42'], { input: bytes, encoding: 'utf8' });
      if (g.status !== 4 || g.stdout !== '') bad.push(`role gardener on a certificate at the real gate: ${g.status} ${JSON.stringify(g.stdout)} ${g.stderr.slice(-200)}`);
    }
    // then the sponsor is past the order and goes to the host's own custody (this world keeps none, so the call halts there; the rehearsal's certificate
    // probe signs it on real file custody), and the gate is not asked again
    const asked = gate.calls().length;
    const s1 = E.run(['certificate', 'sign', '--pot', x.dir, '--for', 'kin-a', '--as', 'gardener-b'], { top: true });
    const o1 = `${s1.stdout}${s1.stderr}`;
    if (/here first/.test(o1) || !/cannot read garden \S+'s salt/.test(o1) || gate.calls().length !== asked) bad.push(`the sponsor after the kin: ${s1.status} ${o1.slice(0, 300)}`);
    return [bad.length === 0, bad.join(' | ') || "the real gate (test build): the sponsor first is refused before any custody or gate; the kept kin's half is the gate's, role kin, and verifies; role gardener on a certificate is the gate's exit 4; the sponsor after is past the order, at the host's custody"];
  }));

// ── one body, one passport (Mori-shin, 2026-12-19, 01MA76M7M6B50JK25BTYZ2JP2A §1): at a host the body's own passport is the base, the carried items are added
// beside what it holds, and a write that would drop a held item is refused ──────────────────────────────────────────────────────────────────────────────────
const CERT = (x) => ({
  statement: { format: 'bonsai-garden-certificate/1', garden: x.g.garden, kin: 'kin-a', date: '2026-11-10' },
  signatures: { sponsor: 'c3BvbnNvcg==', 'agentic-teammate': 'dGVhbW1hdGU=' },
});

t('PV37-the-hosts-own-passport-is-the-base-and-nothing-it-holds-is-dropped', needV(async () => {
  const bad = [];
  const a = await arrived();
  const x = host();
  const cert = CERT(x);
  const own = { format: PS.FORMATS.passport, slug: 'kin-a', certificates: [cert] };
  G.writeJson(passportFile(x, 'kin-a'), own);
  const certText = JSON.stringify(cert);
  const flags = { passport: a.file, package: packageDir(), exit: a.exit, slug: 'kin-a' };
  const chk = V.enterCheck(x.dir, ctxOf(x, '2026-11-09'), flags);
  if (chk.plan.problems.length) return [false, `check: ${JSON.stringify(chk.plan.problems)}`];
  await V.enterSignRun(x.dir, ctxOf(x, '2026-11-09'), flags, chk.plan.hashes, { roles: ['kin'], signers: signersFor(x, 'kin-a') });
  const mid = G.readJson(passportFile(x, 'kin-a'));
  if (!mid.certificates.some((c) => JSON.stringify(c) === certText)) bad.push("after the kin's half the host's certificate is gone or changed");
  await V.enterSignRun(x.dir, ctxOf(x, '2026-11-09'), flags, chk.plan.hashes, { roles: ['gardener'], signers: signersFor(x, 'kin-a') });
  const after = G.readJson(passportFile(x, 'kin-a'));
  if (JSON.stringify(after.certificates[0]) !== certText) bad.push(`after both halves the host's certificate is not the first item, byte for byte: ${JSON.stringify(after.certificates[0]).slice(0, 160)}`);
  const read = PS.readPassport(after);
  if (read.exits.length !== 1 || read.entries.length !== 1 || !after.certificates.some((c) => c?.statement?.format === 'bonsai-garden-consent/1')) bad.push(`beside it: ${read.exits.length} exit(s), ${read.entries.length} entry(ies), consent ${after.certificates.some((c) => c?.statement?.format === 'bonsai-garden-consent/1')}`);
  const e = read.entries[0]?.value;
  if (JSON.stringify((e?.signatures ?? []).map((s) => s.by)) !== '["kin","gardener"]') bad.push(`the entry's halves: ${JSON.stringify(e?.signatures?.map((s) => s.by))}`);
  const keys = after.certificates.map((c) => JSON.stringify(c?.statement ?? c));
  if (new Set(keys).size !== keys.length) bad.push('an item was added twice');
  if (PS.passportProblems(after).length) bad.push(`the passport does not read clean: ${PS.passportProblems(after)[0].reason}`);
  const row = G.readJson(path.join(x.dir, 'agents', 'registry.json')).agents.find((q) => q.slug === 'kin-a');
  if (row['carried-from']?.exit !== a.exit) bad.push('no link after both halves');
  return [bad.length === 0, bad.join(' | ') || "a host passport holding a certificate, entered from an arriving passport without it: the certificate stays first, byte for byte, beside the consent, the exit and the entry; each once; both halves; the link"];
}));

t('PV38-a-write-that-would-drop-a-held-item-or-signature-is-refused', needV(async () => {
  const bad = [];
  if (typeof V.droppedFrom !== 'function' || typeof V.mergeCarried !== 'function') return [false, 'no droppedFrom or mergeCarried in this copy of lib/passport-verbs.mjs'];
  const x = host();
  const cert = CERT(x);
  const other = { statement: { format: 'bonsai-garden-unknown/1', n: 1 }, signatures: [{ by: 'kin', fingerprint: 'a'.repeat(32), signature: 'eA==' }] };
  const held = { format: PS.FORMATS.passport, slug: 'kin-a', certificates: [cert, other] };
  if (V.droppedFrom(held, held) !== null) bad.push('the same passport reads as dropping');
  if (!/would drop certificates\[0\]/.test(V.droppedFrom(held, { ...held, certificates: [other] }) ?? '')) bad.push('a dropped certificate is not named');
  if (!/would drop certificates\[1\]/.test(V.droppedFrom(held, { ...held, certificates: [cert] }) ?? '')) bad.push('a dropped statement is not named');
  const bent = structuredClone(cert);
  bent.signatures.sponsor = 'b3RoZXI=';
  if (!/signature \(key:sponsor\)/.test(V.droppedFrom(held, { ...held, certificates: [bent, other] }) ?? '')) bad.push("a changed sponsor's signature is not seen");
  const lost = structuredClone(other);
  lost.signatures = [];
  if (!/signature \(by:kin\)/.test(V.droppedFrom(held, { ...held, certificates: [cert, lost] }) ?? '')) bad.push("a lost kin's signature is not seen");
  // the merge: the host's items first, a carried item once; a carried signature only into an exit or an entry, for a role the host's copy lacks
  const half = structuredClone(other);
  half.signatures = [];
  const exitFull = { statement: { format: PS.FORMATS.exit, n: 3 }, signatures: [{ by: 'kin', fingerprint: 'a'.repeat(32), signature: 'eA==' }, { by: 'gardener', fingerprint: 'b'.repeat(32), signature: 'eQ==' }] };
  const exitHalf = { ...structuredClone(exitFull), signatures: [structuredClone(exitFull.signatures[0])] };
  const carried = { format: PS.FORMATS.passport, slug: 'kin-a-home', certificates: [structuredClone(other), { statement: { format: 'bonsai-garden-unknown/1', n: 2 }, signatures: [] }, structuredClone(exitFull)] };
  const base = { ...held, certificates: [cert, half, exitHalf] };
  const m = V.mergeCarried(base, carried);
  if (m.slug !== 'kin-a' || JSON.stringify(m.certificates[0]) !== JSON.stringify(cert) || m.certificates.length !== 4) bad.push(`the merge: ${JSON.stringify(m).slice(0, 200)}`);
  if (JSON.stringify(m.certificates[2].signatures) !== JSON.stringify(exitFull.signatures)) bad.push("the carried gardener's signature was not added to the exit the host held with the kin's alone");
  if (JSON.stringify(m.certificates[1]) !== JSON.stringify(half)) bad.push('a held item of a format nobody reads took a carried signature: it must stay as the host holds it');
  if (V.droppedFrom(base, m) !== null) bad.push('the merge reads as dropping');
  return [bad.length === 0, bad.join(' | ') || "a dropped item and a dropped or changed signature are each named; the merge keeps the host's items first, adds a carried item once, takes a missing signature by role only into an exit or an entry, leaves any other held item as the host holds it, and drops nothing"];
}));

// ── signing through --keyring-root (Mori-shin: crossings that name it stay closed until a --sign row runs through it) ──────────────────────────────────────
/** An origin fixture whose keyring is moved out of the tree of bodies into a home of its own (the 16 Dec shape: bodies in one repository, the keyring in another). */
const splitRing = (c) => {
  c.ring = path.join(c.dir, 'ring');
  fs.mkdirSync(path.join(c.ring, 'tools'), { recursive: true });
  fs.renameSync(path.join(c.tree, 'tools', 'keyring'), path.join(c.ring, 'tools', 'keyring'));
};

t('PV39-the-origin-signs-through-a-keyring-kept-apart-from-its-bodies', needO(async () => {
  const bad = [];
  // the consent and the exit, in the PV30 shape, with --origin-root the bodies and --keyring-root the keyring
  const o = cloneOrigin(ORIGIN0(), splitRing);
  const f = { ...flagsO(o), 'keyring-root': o.ring };
  const gate = standinGate(o);
  const seat = entryO(o, gate);
  const ck = seat.run(['consent', '--pot', o.pot, '--check', ...listO(f)]);
  const cexp = (ck.stdout.match(/^expect: (\S+)$/m) ?? [])[1];
  if (ck.status !== 0 || !cexp) return [false, `consent --check through the split: ${ck.status} ${(ck.stderr || ck.stdout).slice(0, 300)}`];
  // the gate's answer is checked against the key on file before anything is written: another key is refused, and neither tree, the keyring nor the pot changes
  gate.setMode('wrong-key');
  const held = () => [o.pot, o.tree, o.ring].map(snapshot).join('\n'); // the gate's own log lives beside them, not in them
  const pre = held();
  const rw = seat.run(['consent', '--pot', o.pot, '--sign', '--expect', cexp, ...listO(f)]);
  if (rw.status === 0 || !/does not verify under the key on file/.test(rw.stderr) || held() !== pre) bad.push(`a gate that signs with another key: ${rw.status} ${rw.stderr.slice(0, 160)}; changed ${held() !== pre}`);
  gate.setMode('ok');
  const rc = seat.run(['consent', '--pot', o.pot, '--sign', '--expect', cexp, ...listO(f)]);
  if (rc.status !== 0 || !/the kin's yes/.test(rc.stdout)) bad.push(`consent --sign through the split: ${rc.status} ${(rc.stderr || rc.stdout).slice(0, 300)}`);
  const ik = seat.run(['issue', '--pot', o.pot, '--check', ...listO(f)]);
  const xexp = (ik.stdout.match(/^expect: (\S+)$/m) ?? [])[1];
  const r1 = seat.run(['issue', '--pot', o.pot, '--sign', '--as', 'kin', '--expect', String(xexp), ...listO(f)]);
  if (r1.status !== 0 || !/still owed: gardener/.test(r1.stdout)) bad.push(`the exit's kin half through the split: ${r1.status} ${(r1.stderr || r1.stdout).slice(0, 300)}`);
  const pair = [...o.ids['kin-a']].slice(0, 2).join('');
  const r2 = entryO(o, gate, { interactive: true, typed: pair }).run(['issue', '--pot', o.pot, '--sign', '--as', 'gardener', '--expect', String(xexp), ...listO(f)]);
  if (r2.status !== 0 || !/the exit is complete: both sides signed/.test(r2.stdout)) bad.push(`the exit's gardener half through the split: ${r2.status} ${(r2.stderr || r2.stdout).slice(0, 300)}`);
  const asked = gate.calls().filter((c) => c.a[0] === 'statement');
  const saltOf = (c) => c.a[c.a.indexOf('--signing-salt') + 1];
  if (JSON.stringify(asked.map(saltOf)) !== JSON.stringify([o.salts['kin-a'], o.salts['kin-a'], o.salts['kin-a'], o.salts[GARDENER_O]])) bad.push(`the salts the gate was handed: ${JSON.stringify(asked.map(saltOf).map((s) => s?.slice(0, 10)))}`);
  const pp = treePassport(o);
  const yes = pp?.certificates?.find((c) => c?.statement?.format === I_.FORMAT_CONSENT);
  if (!yes || !verifies(o, 'kin-a', I_.consentBytes(yes.statement), yes.signatures.find((s) => s.by === 'kin')?.signature)) bad.push("the tree's passport holds no yes that verifies under kin-a's key");
  const ex = PS.readPassport(pp ?? {}).exits[0]?.value;
  if (!ex) bad.push('no exit in the tree');
  else {
    const xb = PS.statementBytes(PS.FORMATS.exit, Object.fromEntries(Object.entries(ex.statement).filter(([k]) => k !== 'format')));
    const sig = (by) => ex.signatures.find((s) => s.by === by)?.signature;
    if (!verifies(o, 'kin-a', xb, sig('kin')) || !verifies(o, GARDENER_O, xb, sig('gardener'))) bad.push('the exit does not verify under both keys on file');
  }
  if (fs.existsSync(path.join(o.ring, 'agents')) || fs.existsSync(path.join(o.tree, 'tools', 'keyring'))) bad.push('something was written into the keyring home, or a keyring into the bodies');
  if (seat.custodyReads().length) bad.push('custody was read');
  // the entry on the kept key, as Ito-shin's crossing runs it: --origin-root the bodies, --keyring-root the keyring
  const { o: e, x, flags } = await originArrived();
  splitRing(e);
  const ef = { ...flags, 'keyring-root': e.ring };
  const eg = standinGate(e);
  const E = entryO(e, eg);
  const ec = E.run(['enter', '--pot', x.dir, '--check', ...listE(ef)]);
  const eexp = (ec.stdout.match(/^expect: (\S+)$/m) ?? [])[1];
  const preX = snapshot(x.dir);
  eg.setMode('wrong-key');
  const ew = E.run(['enter', '--pot', x.dir, '--sign', '--as', 'kin', '--expect', String(eexp), ...listE(ef)]);
  if (ew.status === 0 || !/does not verify under the key on file/.test(ew.stderr) || snapshot(x.dir) !== preX) bad.push(`the entry with a gate of another key: ${ew.status} ${ew.stderr.slice(0, 160)}`);
  eg.setMode('ok');
  const es = E.run(['enter', '--pot', x.dir, '--sign', '--as', 'kin', '--expect', String(eexp), ...listE(ef)]);
  if (es.status !== 0 || !/still owed: gardener/.test(es.stdout)) bad.push(`the entry's kin half through the split: ${es.status} ${(es.stderr || es.stdout).slice(0, 300)}`);
  const ec0 = eg.calls().filter((c) => c.a[0] === 'statement').at(-1)?.a ?? [];
  if (ec0[ec0.indexOf('--signing-salt') + 1] !== e.salts['kin-a']) bad.push("the entry's gate call did not name kin-a's salt from the keyring home");
  return [bad.length === 0, bad.join(' | ') || "with the bodies in --origin-root and the keyring in --keyring-root: the yes, both halves of the exit and the kin's half of the entry are signed by the gate with the salts the keyring home holds; each verifies under the key on file; a gate signing with another key is refused and nothing in the pot, the trees or the host is written; nothing lands in the keyring home; no custody read"];
}));

for (const o of only ?? []) {
  if (rows.some((r) => r.name.startsWith(`${o}-`))) continue;
  console.error(`--only ${o} matches no row (a row is named by its number, as PV43); nothing was run`);
  fs.rmSync(SCRATCH, { recursive: true, force: true });
  process.exit(2);
}
let failed = 0;
let ran = 0;
for (const r of rows) {
  if (only && !only.some((o) => r.name.startsWith(`${o}-`))) continue;
  ran++;
  let ok;
  let why;
  try {
    [ok, why] = await r.fn();
  } catch (e) {
    ok = false;
    why = `threw: ${e.stack?.split('\n').slice(0, 3).join(' ')}`;
  }
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.name} — ${why}`);
}
fs.rmSync(SCRATCH, { recursive: true, force: true });
console.log(`\n${ran - failed} of ${ran} rows pass${only ? ` (--only ${only.join(',')}; the file holds ${rows.length})` : ''}`);
process.exit(failed ? 1 : 0);
