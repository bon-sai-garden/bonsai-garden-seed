#!/usr/bin/env node
// ---
// id: 01M6YQC9SGP58RK9AMYW2XQ0K3
// title: The passport's verbs, watched to fail: a home pot and a host pot on disk, the kin's yes, the issue, the enter, the books, the lineage first and the link last (spec-passport 0.2.3, §3.8)
// type: script
// tended-by: baisai
// created: 2026-11-09
// updated: 2026-11-09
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


let failed = 0;
for (const r of rows) {
  if (only && !only.some((o) => r.name.startsWith(`${o}-`))) continue;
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
console.log(`\n${rows.length - failed} of ${rows.length} rows pass`);
process.exit(failed ? 1 : 0);
