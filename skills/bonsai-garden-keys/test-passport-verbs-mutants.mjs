#!/usr/bin/env node
// ---
// id: 01M6YQCA003T6EFXY6ANZG7BFE
// title: test-passport-verbs-mutants: each guard of the passport's verbs watched to fail, one planted fault at a time
// type: script
// tended-by: baisai
// created: 2026-11-09
// updated: 2026-11-09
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
  M('the-passport-is-not-written-after-the-sign', VERBS, 'putPassport(pot, flags.kin, result.passport);\n  const plan = I.issuePlan', 'const plan = I.issuePlan', ['PV2']),
  // the enter
  M('the-mark-is-not-made', VERBS, 'reg.agents[i] = E.beginEntry(reg.agents[i], exit, hostReg);', 'void 0;', ['PV5']),
  M('the-link-is-written-with-a-half-missing', VERBS, "if (!result.pending.length && !reg.agents[i]['carried-from']) {", "if (!reg.agents[i]['carried-from']) {", ['PV5']),
  M('the-hosts-own-passport-is-not-kept', VERBS, '      passport = own;', '      void 0;', ['PV5']),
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
  M('the-consent-asks-custody-before-it-plans', KEYS, 'const cplan = PV.consentPlan(ctx.pot, c, ctx.f);\n      if (cplan.problems.length) throw refuse(`${cplan.problems[0].reason}: ${cplan.problems[0].detail}; nothing signed`);\n      const stale = PV.consentChanged(cplan, expect);\n      if (stale) throw refuse(stale);\n      const { hex } = await readMaster(ctx, g);', 'const { hex } = await readMaster(ctx, g);', ['PV12']),
  M('a-kept-key-kin-reads-the-hosts-custody', KEYS, "if (roles.includes('gardener') || (roles.includes('kin') && !kept)) {", "if (roles.includes('gardener') || roles.includes('kin')) {", ['PV12']),
  M('the-enter-signers-need-no-salt', KEYS, "if (roles.includes('gardener') && !gs) throw refuse(", "if (false) throw refuse(", ['PV12']),
  M('the-lineage-is-not-written-into-the-pot', VERBS, '    fs.writeFileSync(abs, f.text);\n  }\n  const reg = ctx.reg;', '  }\n  const reg = ctx.reg;', ['PV5']),
  // the three wirings
  M('staging-asks-nothing-of-a-carried-slug', VERBS, "if (!row || (!row.incoming && !row['carried-from'])) return [];", 'return [];', ['PV6']),
  M('a-link-is-never-asked-for-its-stamp', VERBS, "if (!row['carried-from'] && !row.incoming) continue;", 'continue;', ['PV6', 'PV8']),
  M('fill-bodies-stages-a-slug-without-its-records', FILL, 'if (sp.length) throw refuse(', 'if (false) throw refuse(', ['PV8']),
  M('certificate-verify-does-not-ask-the-links', KEYS, 'for (const x of PV.linkProblems(ctx.pot, reg))', 'for (const x of [])', ['PV8']),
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
];

const onlyNames = process.argv[2] === '--only' ? process.argv[3].split(',') : null;
const occurrences = (text, piece) => text.split(piece).length - 1;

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

for (const m of onlyNames ? MUTANTS.filter((x) => onlyNames.includes(x.name)) : MUTANTS) {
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
console.log(`\n${failed ? `${failed} guard(s) NOT watched to fail` : `all ${MUTANTS.length} planted faults caught, the control green`}`);
process.exit(failed ? 1 : 0);
