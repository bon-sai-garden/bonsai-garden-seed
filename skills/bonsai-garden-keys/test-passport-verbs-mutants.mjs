#!/usr/bin/env node
// ---
// id: 01M6YQCA003T6EFXY6ANZG7BFE
// title: test-passport-verbs-mutants: each guard of the passport's verbs watched to fail, one planted fault at a time
// type: script
// tended-by: baisai
// created: 2026-11-09
// updated: 2026-12-27
// ---
//
// test-passport-verbs-mutants.mjs: "a row no mutant can break is not a row" (Mori-shin's build order). The same method as test-passport-mutants.mjs: a scratch
// copy of the three skills with ONE fault planted in ONE file (an anchor in the real file, replaced), test-passport-verbs.mjs run against it, and every row the
// mutant names must go red. The control (an unbroken copy) runs first and must be green on every row. An anchor not in its file exactly once is refused by name.
//
//   node skills/bonsai-garden-keys/test-passport-verbs-mutants.mjs [--list | --anchors | --only a,b]

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// An argument this script does not read would start the whole suite: refused, before any work (27 Dec).
{
const a = process.argv.slice(2);
if (!(a.length === 0 || (a.length === 1 && ['--list', '--anchors'].includes(a[0])) || (a.length === 2 && a[0] === '--only' && !a[1].startsWith('--')))) {
  console.error(`unknown argument or missing value: ${a.join(' ')}; known: --list | --anchors | --only a,b`);
  process.exit(2);
}
}

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILLS = path.dirname(HERE);
const TESTS = path.join(HERE, 'test-passport-verbs.mjs');
const VERBS = 'bonsai-garden-keys/lib/passport-verbs.mjs';
const FILL = 'bonsai-garden-keys/lib/fill-bodies.mjs';
const KEYS = 'bonsai-garden-keys/bin/keys.mjs';

const M = (name, file, from, to, rows) => ({ name, file, edits: Array.isArray(from) ? from.map((f, i) => [f, to[i]]) : [[from, to]], rows });
const MUTANTS = [
  // the kin's yes
  M('the-yes-is-signed-against-no-printed-hash', VERBS, 'if (changed) no(changed);', 'if (false) no(changed);', ['PV1']),
  M('the-yes-is-signed-with-another-key', VERBS, "keyOf(hex, salt).b64 !== plan.kin['public-key']", 'false', ['PV1']),
  M('the-yes-is-signed-as-the-gardener', VERBS, "signatures: [{ by: 'kin', fingerprint: plan.kin.fingerprint", "signatures: [{ by: 'gardener', fingerprint: plan.kin.fingerprint", ['PV1']),
  M('a-second-sign-writes-again', VERBS, 'if (held?.signatures?.some((s) => s.by === \'kin\')) return { wrote: false', 'if (false) return { wrote: false', ['PV1']),
  M('a-kin-off-the-list-says-yes', VERBS, 'if (!kin) no(`${flags.kin} is not on this home', 'if (false) no(`${flags.kin} is not on this home', ['PV1']),
  // the issue
  M('the-books-take-an-exit-with-a-half-missing', VERBS, 'if (!result.pending.length) out.books = writeBooks', 'out.books = writeBooks', ['PV2']),
  M('a-seat-is-a-hand', VERBS, 'input.home.gardener.fingerprint, { hand })', 'input.home.gardener.fingerprint, { hand: true })', ['PV2']),
  M('a-books-failure-forgets-the-exit', VERBS, '`the exit ${plan.hashes.exit} is signed and in', '`the exit is signed and in', ['PV4']),
  M('a-books-failure-is-swallowed', VERBS, 'return { failed: `the exit', 'return { paths: [], failed: undefined, was: `the exit', ['PV4']),
  M('the-passport-is-not-written-after-the-sign', VERBS, 'putPassport(home, flags.kin, result.passport);\n  const plan = I.issuePlan', 'const plan = I.issuePlan', ['PV2']),
  // the enter
  M('the-mark-is-not-made', VERBS, 'reg.agents[i] = E.beginEntry(reg.agents[i], exit, hostReg);', 'void 0;', ['PV5']),
  M('the-link-is-written-with-a-half-missing', VERBS, "if (!result.pending.length && !reg.agents[i]['carried-from']) {", "if (!reg.agents[i]['carried-from']) {", ['PV5']),
  M('the-hosts-own-passport-is-not-kept', VERBS, '    passport = mergeCarried(passportOf(pot, slugOf), passport);', '    void 0;', ['PV5', 'PV37']),
  M('the-hosts-refusals-are-not-heard', VERBS, 'problems: r.refusals ?? []', 'problems: []', ['PV5']),
  // F4-1: the attestation against an anchor the host holds for another reason; three states
  M('the-attestation-anchor-is-back-to-nothing', VERBS, 'v = verify(file, { pot: potTrust(hostPot) });', 'v = verify(file, {});', ['PV9']),
  M('the-attestation-is-attested-unverified', VERBS, "const yes = v.status === 'ok' && v.accepted !== false;", 'const yes = true;', ['PV9']),
  M('a-pots-yes-is-counted-verified', VERBS, "anchor === 'pot' ? { state: 'held', anchor: name, status: 'pot-ok', ...by }", "anchor === 'pot' ? { state: 'verified', anchor: name, status: 'ok', ...by }", ['PV9']),
  M('held-is-keyed-to-the-status-word-not-the-anchor', VERBS, "return { attestation: anchor === 'pot' ? { state: 'held'", "return { attestation: v.status === 'pot-ok' ? { state: 'held'", ['PV9']),
  M('a-pots-word-is-borrowed-by-the-published-keys', VERBS, "const yes = v.status === 'ok' && v.accepted !== false;", "const yes = (v.status === 'ok' || v.status === 'pot-ok') && v.accepted !== false;", ['PV9']),
  M('held-falls-to-not-checked', VERBS, "['verified', 'held', 'unverified'].includes(r.state)", "['verified', 'unverified'].includes(r.state)", ['PV9']),
  M('the-signer-is-dropped-from-the-line', VERBS, "const who = r.signer ?", "const who = false ?", ['PV9']),
  M('another-kins-attestation-is-attested', VERBS, "if (about.fingerprint !== kin) return", "if (false) return", ['PV14']),
  M('the-missing-block-is-attested', VERBS, "if (about.why) return nc(about.why);", "", ['PV14']),
  M('the-seal-link-is-read-through', VERBS, "if (seal.why) return nc(", "if (false) return nc(", ['PV14']),
  M('could-not-ask-is-unverified', VERBS, "['keys-unreachable', 'answer-malformed', 'answer-unsigned'].includes(v.status)", "false", ['PV9']),
  M('a-throw-is-unverified-not-unchecked', VERBS, "return nc(String(e?.message ?? e));", "return { attestation: { state: 'unverified', anchor: 'x', status: String(e?.message ?? e) } };", ['PV9']),
  M('no-reading-handed-in-is-unverified', VERBS, "readings?.attestation ?? { state: 'not checked', reason: 'no check was run' }", "readings?.attestation ?? { state: 'unverified', status: 'no check was run' }", ['PV9', 'PV5']),
  M('the-exit-kin-is-the-slug-not-the-fingerprint', VERBS, "statement.kin?.fingerprint ?? null", "statement.kin?.slug ?? null", ['PV15']),
  M('the-first-of-two-child-lines-is-read', VERBS, "fps.length !== 1", "fps.length < 1", ['PV16']),
  M('a-made-up-anchor-is-an-anchor', VERBS, "} else return nc(`${anchor} is no anchor (published, pot or garden)`);", "} else return { attestation: { state: 'verified', anchor } };", ['PV9']),
  M('a-symlink-in-the-package-is-read', VERBS, 'st = fs.lstatSync(f);', 'st = fs.statSync(f);', ['PV10']),
  M('a-record-has-no-size-cap', VERBS, 'if (st.size > RECORD_CAP)', 'if (false)', ['PV10']),
  M('a-record-is-rewritten-though-not-utf-8', VERBS, 'if (!Buffer.from(text, \'utf8\').equals(buf))', 'if (false)', ['PV10']),
  M('the-slug-ignores-the-consents-host-slug', VERBS, 'const slugOf = flags.slug ?? chosen ?? exitKin?.slug;', 'const slugOf = flags.slug ?? exitKin?.slug;', ['PV11']),
  M('a-missing-salt-is-a-stack', VERBS, 'if (!salt) no(`custody: ${slug} has no signing salt', 'if (false) no(`custody: ${slug} has no signing salt', ['PV13']),
  // F4 S1, S2, S3, S6: the terminal's order
  M('enter-kin-first-is-not-called', KEYS, 'const early = PV.kinFirstEnter(chk.plan, roles);\n    if (early) throw refuse(early);', 'const early = null;', ['PV12']),
  M('enter-kin-first-comes-after-the-screen', KEYS, 'const early = PV.kinFirstEnter(chk.plan, roles);\n    if (early) throw refuse(early);\n    const stale = PV.expectChanged(chk.plan.hashes, expect);\n    if (stale) throw refuse(stale);\n    for (const l of chk.screen) term.say(l);', 'for (const l of chk.screen) term.say(l);\n    const early = PV.kinFirstEnter(chk.plan, roles);\n    if (early) throw refuse(early);\n    const stale = PV.expectChanged(chk.plan.hashes, expect);\n    if (stale) throw refuse(stale);', ['PV12']),
  M('enter-kin-first-comes-after-custody', KEYS, 'const early = PV.kinFirstEnter(chk.plan, roles);\n    if (early) throw refuse(early);\n    const stale = PV.expectChanged(chk.plan.hashes, expect);\n    if (stale) throw refuse(stale);\n', 'const stale = PV.expectChanged(chk.plan.hashes, expect);\n    if (stale) throw refuse(stale);\n', ['PV12']),
  M('enter-expect-is-not-held-before-the-screen', KEYS, 'const stale = PV.expectChanged(chk.plan.hashes, expect);\n    if (stale) throw refuse(stale);\n    for (const l of chk.screen) term.say(l);', 'for (const l of chk.screen) term.say(l);', ['PV12']),
  M('issue-kin-first-is-not-called', KEYS, 'const early = PV.kinFirstIssue(chk.plan, roles);\n      if (early) throw refuse(early);', 'const early = null;', ['PV12']),
  M('issue-expect-is-not-held-before-the-screen', KEYS, 'const stale = PV.expectChanged(chk.plan.hashes, expect);\n      if (stale) throw refuse(stale);\n      // the screen and the hashes come BEFORE', '// the screen and the hashes come BEFORE', ['PV12']),
  M('the-consent-asks-custody-before-it-plans', KEYS, 'const cplan = PV.consentPlan(ctx.pot, c, ctx.f);\n      if (cplan.problems.length) throw refuse(', 'if (!origin) await readMaster(ctx, g);\n      const cplan = PV.consentPlan(ctx.pot, c, ctx.f);\n      if (cplan.problems.length) throw refuse(', ['PV12']),
  M('a-kept-key-kin-reads-the-hosts-custody', KEYS, "if (roles.includes('gardener') || (roles.includes('kin') && !kept)) {", "if (roles.includes('gardener') || roles.includes('kin')) {", ['PV12']),
  M('the-enter-signers-need-no-salt', KEYS, "if (roles.includes('gardener') && !gs) throw refuse(", "if (false) throw refuse(", ['PV12']),
  M('the-lineage-is-not-written-into-the-pot', VERBS, '    fs.writeFileSync(abs, f.note ? noteText(f.note, slug, f.text) : f.text);\n  }\n  const reg = ctx.reg;', '  }\n  const reg = ctx.reg;', ['PV5']),
  // the three wirings
  M('staging-asks-nothing-of-a-carried-slug', VERBS, "if (!row || (!row.incoming && !row['carried-from'])) return [];", 'return [];', ['PV6']),
  M('a-link-is-never-asked-for-its-stamp', VERBS, "if (!row['carried-from'] && !row.incoming) continue;", 'continue;', ['PV6', 'PV8']),
  M('fill-bodies-stages-a-slug-without-its-records', FILL, 'if (sp.length) throw refuse(', 'if (false) throw refuse(', ['PV8']),
  M('certificate-verify-does-not-ask-the-links', KEYS, 'for (const x of PV.linkProblems(ctx.pot, reg, { passports }))', 'for (const x of [])', ['PV8']),
  // the binary
  M('check-and-sign-may-be-both-or-neither', KEYS, 'if (checking === signing) throw usage(', 'if (false) throw usage(', ['PV7']),
  M('a-seat-signs-as-the-gardener-at-the-binary', KEYS, '      if (gardenerHand && !term.interactive)\n        throw refuse("the gardener signs by hand', '      if (false)\n        throw refuse("the gardener signs by hand', ['PV7']),
  M('check-exits-clean-on-a-problem', KEYS, "console.log(`still owed: ${chk.plan.pending.join(', ') || 'nothing'}; nothing signed, nothing written`);\n        if (chk.plan.problems.length) throw new Exit(1, null);\n        return;\n      }\n      const expect = PV.parseExpect(ctx.f.expect);\n      if (chk.plan.problems.length) throw refuse(`${chk.plan.problems[0]", "console.log(`still owed: ${chk.plan.pending.join(', ') || 'nothing'}; nothing signed, nothing written`);\n        return;\n      }\n      const expect = PV.parseExpect(ctx.f.expect);\n      if (chk.plan.problems.length) throw refuse(`${chk.plan.problems[0]", ['PV7']),
  // the origin form's two anchor routes at the CLI
  M('a-pin-need-not-be-hex', VERBS, "!HEX32.test(fp ?? '') || more.length", 'more.length', ['PV19']),
  M('a-slug-may-be-pinned-twice', VERBS, 'if (Object.hasOwn(pins, slug)) no(', 'if (false) no(', ['PV19']),
  M('the-pins-are-dropped', VERBS, '    out.pins = pins;\n', '', ['PV19']),
  M('the-published-list-is-dropped', VERBS, 'if (published.length) out.published = published;', '', ['PV19']),
  M('the-home-forms-pin-root-is-dropped', VERBS, "if (flags['pin-root']) out.pinnedRoot = flags['pin-root'];", '', ['PV19']),
  M('a-key-need-not-hash-to-its-fingerprint', VERBS, 'if (fingerprintOf(b64) !== fp) {', 'if (false) {', ['PV18']),
  M('a-refusal-from-the-site-is-read-as-a-key', VERBS, 'if (resp.status !== 200) {', 'if (false) {', ['PV18']),
  M('a-malformed-fingerprint-is-sent', VERBS, "if (typeof fp !== 'string' || !HEX32.test(fp)) {", 'if (false) {', ['PV18']),
  M('the-published-route-posts-the-fingerprint', VERBS, "{ method: 'GET', redirect: 'error'", "{ method: 'POST', body: fp, redirect: 'error'", ['PV18']),
  M('the-flags-are-not-known-to-the-binary', KEYS, "  'pin-root',\n  'pins',\n  'published-keys',\n", "  'pin-root',\n", ['PV17']),
  M('the-published-route-is-never-asked', KEYS, "if (ctx.f['published-keys']) {", 'if (false) {', ['PV17']),
  M('the-signing-run-forgets-the-published-list', KEYS, 'opts: { keptFrom: kept, readings, published } });', 'opts: { keptFrom: kept, readings } });', ['PV17']),
  // the origin garden as a home: the root guard lifted for the origin only, the read of its layout, and no signing
  M('the-root-guard-is-gone', KEYS, 'if (!origin) needRoot(g);', 'void 0;', ['PV23']),
  M('the-enter-is-let-past-the-root-guard', KEYS, "origin = sub === 'enter' ? null : PV.originHomeOf(ctx.pot, g, ctx.f);", 'origin = PV.originHomeOf(ctx.pot, g, ctx.f);', ['PV23']),
  M('any-pot-without-a-root-is-the-origin', VERBS, "pj?.role === 'origin' && typeof pj.garden === 'string' && pj.garden !== '' && pj.garden === g?.garden", 'true', ['PV23']),
  M('the-origin-need-not-say-so', VERBS, "pj?.role === 'origin' && typeof pj.garden", "typeof pj?.garden", ['PV23']),
  M('the-pot-may-name-another-garden', VERBS, "&& pj.garden === g?.garden;", '&& true;', ['PV23']),
  M('a-rooted-garden-that-says-origin-is-the-origin', VERBS, "  if (g?.['root-fingerprint'] || ", '  if (', ['PV27']),
  // the origin's signers (15 Dec): the gate's statement verb, never a master salt; what the gate answers is checked; both ends of the passport are the tree's
  M('the-origin-takes-a-master-salt', VERBS, '  if (hex !== null && hex !== undefined) no(ORIGIN_HEX_REFUSAL);\n', '', ['PV22']),
  M('the-origin-needs-no-gate', VERBS, "  if (hex !== null && hex !== undefined) no(ORIGIN_HEX_REFUSAL);\n  if (typeof ask !== 'function') no(ORIGIN_SIGN_REFUSAL);\n", "  if (hex !== null && hex !== undefined) no(ORIGIN_HEX_REFUSAL);\n", ['PV22']),
  M('the-gates-signature-is-believed', VERBS, "!/^[A-Za-z0-9+/]{86}==$/.test(signature) || pub.length !== 32 || !verifySignature(pub.toString('hex'), bytes, signature)", 'false', ['PV39', 'PV31']),
  M('the-gates-signature-is-checked-for-shape-alone', VERBS, " || pub.length !== 32 || !verifySignature(pub.toString('hex'), bytes, signature)", '', ['PV31']),
  M('the-gates-refusal-is-swallowed', VERBS, "no(`${String(e?.message ?? e).split('\\n')[0]}; nothing written`);", "signature = '';", ['PV31']),
  M('the-yes-goes-into-the-pot', VERBS, 'const home = viaGate ? ctx.origin.root : pot;\n  putPassport(home, plan.kin.slug', 'const home = pot;\n  putPassport(home, plan.kin.slug', ['PV22']),
  M('the-exit-goes-into-the-pot', VERBS, 'const home = viaGate ? ctx.origin.root : pot;\n  putPassport(home, flags.kin', 'const home = pot;\n  putPassport(home, flags.kin', ['PV30']),
  M('the-kin-signs-in-the-gardeners-role', VERBS, "{ slug: flags.kin, role: 'kin', entity: kinEntity }", "{ slug: flags.kin, role: 'gardener', entity: kinEntity }", ['PV30']),
  M('the-origin-gardener-is-a-hand-without-one', VERBS, "{ slug: g.gardener, role: 'gardener', entity: input.home.gardener, hand }", "{ slug: g.gardener, role: 'gardener', entity: input.home.gardener, hand: true }", ['PV30']),
  M('the-gardener-signs-with-the-kins-salt', VERBS, "originSigner(ask, ctx.origin, { slug: g.gardener,", "originSigner(ask, ctx.origin, { slug: flags.kin,", ['PV30']),
  M('the-gate-is-handed-another-slugs-salt', VERBS, 'const s = ring?.agents?.[slug]?.signing_salt;', 'const s = Object.values(ring?.agents ?? {})[0]?.signing_salt;', ['PV22']),
  M('a-salt-of-any-shape-goes-to-the-gate', VERBS, " || !/^[\\x21-\\x7e]{1,256}$/.test(s)", '', ['PV32']),
  M('the-gate-is-handed-this-processs-levers', KEYS, 'const env = gateEnv(process.env);\n  return (args, stdin) => askGate(', 'const env = process.env;\n  return (args, stdin) => askGate(', ['PV22']),
  M('the-gate-is-not-pinned', KEYS, "askGate(args, stdin, env, { bin: ctx.gateBin, caller: 'keys passport (bonsai-garden-keys)' })", "askGate(args, stdin, env, { caller: 'keys passport (bonsai-garden-keys)' })", ['PV22']),
  M('the-yes-at-the-binary-asks-no-gate', KEYS, 'PV.consentSign(ctx.pot, c, ctx.f, expect, null, { ask: originAsk(ctx) })', 'PV.consentSign(ctx.pot, c, ctx.f, expect, null, {})', ['PV22']),
  M('the-origin-tree-need-not-be-named', VERBS, "if (typeof given !== 'string' || !given) no(", "if (false) no(", ['PV24']),
  M('the-origin-tree-need-be-no-directory', VERBS, "if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) no(", "if (false) no(", ['PV24']),
  M('the-keyring-path-may-leave-the-tree', VERBS, "!rel || path.isAbsolute(rel) || rel.split('/').includes('..')", 'false', ['PV24']),
  M('a-missing-keyring-is-no-refusal', VERBS, 'if (!fs.existsSync(keyring)) no(', 'if (false) no(', ['PV24']),
  M('a-keyring-that-does-not-parse-is-no-refusal', VERBS, "no(`the origin's keyring (${origin.keyring}) cannot be read", "void (`the origin's keyring (${origin.keyring}) cannot be read", ['PV24']),
  M('the-bodies-are-read-from-the-pot', VERBS, 'signingKin(reg, g, origin ? origin.root : pot)', 'signingKin(reg, g, pot)', ['PV20', 'PV25']),
  M('the-passport-is-read-from-the-pot', VERBS, 'passportOf(origin ? origin.root : pot, flags.kin)', 'passportOf(pot, flags.kin)', ['PV21']),
  M('the-id-is-three-kanji', VERBS, 'fpIndices(sha256(Buffer.from(identitySalt, \'utf8\')), 4)', 'fpIndices(sha256(Buffer.from(identitySalt, \'utf8\')), 3)', ['PV20', 'PV25']),
  M('a-key-that-attests-nothing-is-listed', VERBS, '  if (!attests) return null;\n', '', ['PV25']),
  M('one-kanji-attested-reads-as-two', VERBS, "renders(2) === id.slice(0, 2).join('') ? 2 : renders(1) === id[0] ? 1 : 0", "renders(2) === id.slice(0, 2).join('') ? 2 : renders(1) === id[0] ? 2 : 0", ['PV25']),
  M('two-keys-for-one-kin-are-read', VERBS, "if (fs.existsSync(body) && !fs.readFileSync(body).equals(on.raw)) {", 'if (false) {', ['PV25']),
  M('a-drift-in-another-kin-blocks', VERBS, "slug === g.gardener || focus.includes(slug)", 'true', ['PV25']),
  M('a-drift-in-the-kin-asked-about-is-let-by', VERBS, "slug === g.gardener || focus.includes(slug)", 'false', ['PV25']),
  M('the-origin-flag-is-not-known', KEYS, "  'published-keys',\n  'origin-root',\n", "  'published-keys',\n", ['PV26', 'PV20']),
  M('a-keyring-with-no-agents-is-let-by', VERBS, "if (!ring || typeof ring !== 'object' || !ring.agents || typeof ring.agents !== 'object') no(", 'if (false) no(', ['PV24']),
  // the follow-up after the independent read (2 Dec): the root asked before the pot.json, the origin's marks, the keyring held as identity salts alone, the home read's guards, the screen's words
  // the first commit's order: the pot.json read and parsed first and the root asked last (with the guarded read alone the order is no behaviour, so both faults go in together)
  M('the-origin-test-reads-the-pot-before-the-root', VERBS, ["  if (g?.['root-fingerprint'] || g?.['root-public-key'] || (g?.['custody-tier'] ?? null) !== null) return false;\n", "pj.garden === g?.garden;","  try {\n    pj = readJson(P.pot(pot));\n  } catch {\n    return false;\n  }\n"], ['', "pj.garden === g?.garden && !g?.['root-fingerprint'];", '  pj = readJson(P.pot(pot));\n'], ['PV27']),
  M('a-pot-json-that-is-not-json-halts-a-rootless-garden', VERBS, "  try {\n    pj = readJson(P.pot(pot));\n  } catch {\n    return false;\n  }\n", '  pj = readJson(P.pot(pot));\n', ['PV27']),
  M('an-empty-garden-id-is-an-origin', VERBS, " && pj.garden !== ''", '', ['PV27']),
  M('a-garden-id-that-is-no-string-is-an-origin', VERBS, "typeof pj.garden === 'string' && ", '', ['PV27']),
  M('a-keyring-is-held-whole', VERBS, "return { agents: Object.fromEntries(Object.entries(ring.agents).map(([slug, a]) => [slug, { identity_salt: a?.identity_salt }])) };", 'return ring;', ['PV28']),
  M('an-identity-salt-that-is-no-string-is-read', VERBS, "typeof l?.identity_salt !== 'string' || ", '', ['PV28']),
  M('a-keyring-path-that-is-no-string-is-read', VERBS, "typeof rel !== 'string' || ", '', ['PV28']),
  M('an-agents-map-that-is-no-object-is-let-by', VERBS, " || typeof ring.agents !== 'object'", '', ['PV28']),
  M('a-kin-with-no-key-in-the-pot-is-read', VERBS, 'if (!on || typeof l', 'if (typeof l', ['PV28']),
  M('a-drift-in-the-gardener-is-let-by', VERBS, "slug === g.gardener || focus.includes(slug)", 'focus.includes(slug)', ['PV28']),
  M('a-drifted-kin-stays-on-the-list', VERBS, "    return null;\n  }\n  const id = [...originIdOf", "  }\n  const id = [...originIdOf", ['PV28']),
  M('the-issue-takes-no-focus', VERBS, "origin, [flags.kin]);\n  if (!flags.kin) no('passport issue needs --kin; nothing done');", "origin);\n  if (!flags.kin) no('passport issue needs --kin; nothing done');", ['PV28']),
  M('the-origin-screen-says-no-more-than-no-root', VERBS, "\"(no root: the origin garden's published keys)\"", "'root none'", ['PV21']),
  // the second follow-up, after the reader's read of the first: the half-minted garden, the home line, the held entry, the parse error, the consent plan's passport
  M('an-origin-may-hold-a-root-public-key', VERBS, " || g?.['root-public-key']", '', ['PV27']),
  M('an-origin-may-hold-a-custody-tier', VERBS, " || (g?.['custody-tier'] ?? null) !== null", '', ['PV27']),
  M('the-home-line-hides-a-root-the-exit-names', VERBS, 'const behind = root ? ', 'const behind = false ? ', ['PV29']),
  M('the-home-line-says-the-origin-for-every-home-without-a-root', VERBS, " : shown.form === 'origin' ? ", ' : true ? ', ['PV29']),
  M('a-keyring-parse-error-is-quoted', VERBS, "${e?.code ? ` (${e.code})` : ' as JSON'}", ': ${e.message}', ['PV24']),
  M('the-held-entry-inherits-the-keyring-entry', VERBS, '[slug, { identity_salt: a?.identity_salt }]', '[slug, Object.assign(Object.create(a ?? null), { identity_salt: a?.identity_salt })]', ['PV28']),
  M('the-consent-plan-takes-the-passport-from-the-pot', VERBS, 'passport: passportOf(origin ? origin.root : pot, kin.slug) };', 'passport: passportOf(pot, kin.slug) };', ['PV28']),
  // the keyring's declared home (Mori-shin's ruling of 2026-12-19, 01MA6TKC0X5N4WG8QX88TWN6CV)
  // one body, one passport (Mori-shin, 2026-12-19, 01MA76M7M6B50JK25BTYZ2JP2A §1). The guard in enterSignRun alone is an equivalent mutant while the merge works
  // (nothing reaches it to drop), so it is watched with the merge off: the-hosts-own-passport-is-not-kept goes red on the guard's refusal.
  M('the-arriving-passport-is-written-over-the-hosts', VERBS, ['  if (slugOf && fs.existsSync(path.join(pot, passportAt(pot, slugOf)))) {', '    if (dropped) no(`${dropped}; nothing written`);'], ['  if (false) {', '    if (false) no(`${dropped}; nothing written`);'], ['PV37']),
  M('a-dropped-item-is-not-seen', VERBS, '    if (!n) return `the write would drop certificates', '    if (false) return `the write would drop certificates', ['PV38']),
  M('a-dropped-signature-is-not-seen', VERBS, '    for (const [k, v] of sigsOf(it)) if (ns.get(k) !== v) return', '    for (const [k, v] of sigsOf(it)) if (false) return', ['PV38']),
  M('a-carried-signature-goes-into-any-item', VERBS, '    if ((fmt === FORMATS.exit || fmt === FORMATS.entry) && Array.isArray(items[i]?.signatures)', '    if (Array.isArray(items[i]?.signatures)', ['PV38']),
  M('a-carried-signature-is-not-added', VERBS, '      if (add.length) items[i] = { ...items[i], signatures:', '      if (false) items[i] = { ...items[i], signatures:', ['PV38']),
  // debt B2 (2026-12-19): an origin kin's half of an entry on the kept key signs through the gate
  M('the-kept-origin-key-reads-custody', KEYS, 'signers.kin = PV.keptOriginSigner(kept, hg, ctx.f, chk.input.kin, originAsk(ctx)) ?? undefined;', 'signers.kin = undefined;', ['PV35', 'PV36']),
  M('a-kept-origin-key-needs-no-gate', VERBS, "  if (!origin) return null;\n  if (typeof ask !== 'function') no(ORIGIN_SIGN_REFUSAL);\n", '  if (!origin) return null;\n', ['PV36']),
  M('every-kept-home-is-the-gates', VERBS, 'const origin = originHomeOf(kept, hg, flags);\n  if (!origin) return null;', 'const origin = originHomeOf(kept, hg, flags) ?? { root: kept, keyring: kept };\n  if (!origin) return null;', ['PV36']),
  // a closed origin goes to its own gate (the security ruling of 22 Dec 2026, which turned these two around): the closed list put back in front of it is caught
  M('the-closed-origin-is-stopped-before-its-gate-at-the-enter', KEYS, "      if (!hg) throw refuse(`no garden.json in ${kept}; nothing signed`);\n      signers.kin = PV.keptOriginSigner(", "      if (!hg) throw refuse(`no garden.json in ${kept}; nothing signed`);\n      ctx.stopIfClosed(hg.garden);\n      signers.kin = PV.keptOriginSigner(", ['PV36']),
  M('the-closed-origin-is-stopped-before-its-gate-at-the-certificate', KEYS, '  const on = keyOnFile(ctx.pot, slug);\n  if (!on) throw refuse(`no key on file for ${slug} in this pot; nothing written`);\n  const kin = { slug,', '  ctx.stopIfClosed(hg.garden);\n  const on = keyOnFile(ctx.pot, slug);\n  if (!on) throw refuse(`no key on file for ${slug} in this pot; nothing written`);\n  const kin = { slug,', ['PV40']),
  // a closed home that is not the origin has no gate route and is stopped twice over, by readMaster and by every backend (PV41): only both gone lets it through
  M('a-closed-home-that-is-not-the-origin-reaches-its-custody', KEYS, ['  ctx.stopIfClosed(g.garden); // readMaster\n', '        if (garden) stopIfClosed(garden); // every backend\n'], ['', ''], ['PV41']),
  M('the-sponsor-is-asked-custody-before-the-order', KEYS, '    if (keptKin && who.role === \'sponsor\') {\n      let d;', '    if (false) {\n      let d;', ['PV40']),
  M('the-kept-origin-kin-signs-in-the-gardeners-role', VERBS, "return originSigner(ask, origin, { slug: kin?.slug, role: 'kin', entity: kin });", "return originSigner(ask, origin, { slug: kin?.slug, role: 'gardener', entity: kin });", ['PV35']),
  // PV39: crossings that name --keyring-root wait on a --sign row through it (Mori-shin). The sign side reads its salt from the keyring home, never the bodies' tree.
  M('the-signing-salt-is-read-from-the-bodies-tree', VERBS, "    ring = JSON.parse(fs.readFileSync(origin.keyring, 'utf8'));\n  } catch (e) {\n    no(`at --sign", "    ring = JSON.parse(fs.readFileSync(path.join(origin.root, 'tools', 'keyring', 'locked-salts.json'), 'utf8'));\n  } catch (e) {\n    no(`at --sign", ['PV39']),
  M('the-keyring-home-is-ignored', VERBS, '    ringRoot = path.resolve(ringGiven);\n', '    void path.resolve(ringGiven);\n', ['PV39', 'PV33']),
  M('a-keyring-home-need-be-no-directory', VERBS, 'if (!fs.existsSync(ringRoot) || !fs.statSync(ringRoot).isDirectory()) no(', 'if (false) no(', ['PV33']),
  M('an-empty-keyring-home-is-the-origin-root', VERBS, "if (typeof ringGiven !== 'string' || !ringGiven) no(", 'if (false) no(', ['PV33']),
  M('the-refusal-names-the-origin-root-for-the-keyring-home', VERBS, "    ringFlag = '--keyring-root';\n", '', ['PV33']),
  M('the-keyring-flag-is-not-known', KEYS, "  'keyring-root',\n", '', ['PV34', 'PV33']),
  // seal-staged on a kept origin key (Fuji-shin's S1, 27 Dec 2026): each refusal of the route taken out. A wrong key or signature is caught again further on,
  // so what the rows hold is WHERE it stops: before the gate is asked, or before a seal is on disk
  M('the-key-on-file-is-not-held-to-the-registry', KEYS, "  if (!on || crypto.createHash('sha256').update(on.raw).digest('hex').slice(0, 32) !== entry.fingerprint)\n    throw halt(`${slug}'s public key in the home pot", "  if (false)\n    throw halt(`${slug}'s public key in the home pot", ['PV44']),
  M('the-gates-fingerprint-is-not-held-to-the-registry', KEYS, "  if (fp !== entry.fingerprint)\n    throw halt(`${slug}'s key from the origin's gate", "  if (false)\n    throw halt(`${slug}'s key from the origin's gate", ['PV45']),
  M('a-seal-the-gate-signed-is-believed', KEYS, "    if (!/^[A-Za-z0-9+/]{86}==$/.test(signature) || !verifySignature(on.raw.toString('hex'), payload, signature))\n", '    if (false)\n', ['PV46']),
  M('the-file-is-not-looked-at-again-after-the-gate', KEYS, '    hold();\n    return writeSealSidecar(file, { ...obj, signature });', '    return writeSealSidecar(file, { ...obj, signature });', ['PV47']),
  // before the gate is asked the staged bytes are held three times over; only all three gone lets the changed file reach the gate
  M('the-file-is-not-held-to-the-staged-bytes-before-the-gate', KEYS, [
    '    if (sealer || take) stillStaged(pot, rel, bytes);\n',
    '    hold();\n    const fields = {',
    "    if (bytes && obj['file-hash'] !== crypto.createHash('blake2b512').update(bytes).digest('hex'))\n",
  ], ['', '    const fields = {', '    if (false)\n'], ['PV47']),
  M('a-missing-signing-salt-reaches-the-gate', VERBS, "  if (typeof s !== 'string' || !/^[\\x21-\\x7e]{1,256}$/.test(s)) no(`the origin's keyring holds no signing salt", "  if (false) no(`the origin's keyring holds no signing salt", ['PV48']),
];

const onlyNames = process.argv[2] === '--only' ? process.argv[3].split(',') : null;
const occurrences = (text, piece) => text.split(piece).length - 1;

// --list: every mutant's name, one a line; nothing is run (the usage line named it before it existed, and a --list then
// ran the whole suite: 25 Dec)
if (process.argv[2] === '--list') {
  for (const m of MUTANTS) console.log(m.name);
  process.exit(0);
}

// --anchors: no suite is run; only that every anchor is in its file exactly once (fast, for after an edit)
if (process.argv[2] === '--anchors') {
  let bad = 0;
  for (const m of MUTANTS) {
    const n = m.edits.map(([f]) => occurrences(fs.readFileSync(path.join(SKILLS, m.file), 'utf8'), f)).find((k) => k !== 1) ?? 1;
    if (n !== 1) {
      bad++;
      console.log(`FAIL  ${m.name}: its anchor is in ${m.file} ${n} times`);
    }
  }
  console.log(bad ? `${bad} anchor(s) not found exactly once` : `all ${MUTANTS.length} anchors found exactly once`);
  process.exit(bad ? 1 : 0);
}

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'passport-mutants-'));
const copy = (name) => {
  const dir = path.join(TMP, name);
  for (const s of ['bonsai-garden-keys', 'bonsai-garden-sign', 'bonsai-garden-mark'])
    fs.cpSync(path.join(SKILLS, s), path.join(dir, s), { recursive: true, filter: (p) => !p.includes('node_modules') });
  return dir;
};
const run = (dir) => {
  const r = spawnSync(process.execPath, [TESTS], { encoding: 'utf8', env: { ...process.env, PASSPORT_TEST_SKILLS: dir } });
  const rows = {};
  for (const line of r.stdout.split('\n')) {
    const m = /^(PASS|FAIL)\s+(PV\d+)\b/.exec(line);
    if (m) rows[m[2]] = m[1];
  }
  return { rows, status: r.status, stderr: r.stderr };
};

let failed = 0;
const say = (ok, text) => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${text}`);
};

// the control first: an unbroken copy must be green on every row, or a red below proves nothing
const control = run(copy('control'));
const every = Object.keys(control.rows);
say(control.status === 0 && every.length >= 9 && every.every((k) => control.rows[k] === 'PASS'), `control: an unbroken copy is green on all ${every.length} rows`);
fs.rmSync(path.join(TMP, 'control'), { recursive: true, force: true });

const picked = onlyNames ? MUTANTS.filter((x) => onlyNames.includes(x.name)) : MUTANTS;
for (const n of onlyNames ?? []) if (!MUTANTS.some((x) => x.name === n)) say(false, `${n}: no such mutant (a name that is not in the list runs nothing)`);
for (const m of picked) {
  const real = path.join(SKILLS, m.file);
  const source = fs.readFileSync(real, 'utf8');
  const n = m.edits.map(([f]) => occurrences(source, f)).find((k) => k !== 1) ?? 1;
  if (n !== 1) {
    say(false, `${m.name}: its anchor is in ${m.file} ${n} times, not once: the mutant would be inert or wrong, so it is refused`);
    continue;
  }
  const dir = copy(m.name);
  fs.writeFileSync(path.join(dir, m.file), m.edits.reduce((t, [f, to]) => t.replace(f, () => to), source));
  const r = run(dir);
  if (!m.rows.length) {
    say(false, `${m.name}: names no row it must turn red`);
    fs.rmSync(dir, { recursive: true, force: true });
    continue;
  }
  const still = m.rows.filter((row) => r.rows[row] !== 'FAIL');
  say(!still.length, `${m.name}: ${m.rows.join(', ')} red${still.length ? `, but ${still.map((x) => `${x} stayed ${r.rows[x] || 'unread'}`).join(', ')}` : ''}`);
  fs.rmSync(dir, { recursive: true, force: true });
}

fs.rmSync(TMP, { recursive: true, force: true });
console.log(`\n${failed ? `${failed} guard(s) NOT watched to fail` : `all ${picked.length} planted faults that ran were caught${onlyNames ? ` (of ${MUTANTS.length}; --only)` : ''}, the control green`}`);
process.exit(failed ? 1 : 0);
