// ---
// id: 01M6Y6KDWKK1JB4MG2Q345PFDD
// title: The passport's host checks, red first: destination, single use, ended, the anchors, and the proof that they read no clock and make no call
// type: script
// tended-by: baisai
// created: 2026-11-08
// updated: 2026-11-08
// ---
//
// test-passport-host.mjs — spec-passport.md 0.2.3 §3.3 and §8 (T3, T4, T5, T6 pin and published-key legs, T7 reader half, T12, T15, T16 and T17) and
// Mori-shin's P2, batch 2 of her build order (2026-11-08); her R-red rulings of the same evening (the seven groups M1 to M7, the `shown` block) are in. Each row below is planted against lib/passport-host.mjs and watched to fail before
// it is green. The wants are in fixtures-passport-host.mjs, typed from the spec, never taken from the checker.
//
//   PH0   the checker exists and says what it exports
//   PH1   what a host takes: every passport the fixtures say is good gives no refusal, and the anchor word and the rehearsal flag they state
//   PH2   T4  the destination: the name AND the root fingerprint are this host's own; either differing, a look-alike, a name written another way, are `destination`
//   PH3   T5  single use: `spent` (the registry's, or the passport's own entry), `exit-twice` (the passport refused whole), and which exit is being entered
//   PH4   T7  `endedExits`: each of the four signers ends a stamp alone; any other key ends nothing; an end older than its stamp ends nothing
//   PH5   T7  the host's check: an ended exit is `ended`; a note that ends nothing is refused under its own name
//   PH6   T6  the anchors, the pin and the published-key legs: `anchored by pin`, `anchored by published keys`, `not anchored` (a finding, never a refusal), `pin-mismatch`
//   PH7   §3.3 the checks run in order, each refusal under its check's name, and a pending exit is a `signature` refusal
//   PH8   a stamp is never green by itself: no field and no export that says accepted, and no anchor word that says valid, trusted, approved or verified
//   PH9   T3  the checks run in a process where a clock read, a socket, a DNS lookup, an HTTP request or a child process THROWS: the same answers, nothing attempted
//   PH10  the guard of PH9 has been watched to fail: each thing it forbids, tried, is caught and recorded
//   PH11  T12 the checker's source holds no salt, no identity hash, no environment, no network word, no clock word; its imports are the reader's, the master's and node:crypto
//   PH12  the inputs are a contract: a malformed input is a thrown TypeError, never a verdict; a malformed PASSPORT is a refusal, never a throw
//   PH13  P2  the registry's `carried-from.residence` equals the exit's, read from the exit by hash
//   PH14  the fixtures are the standard: the same bytes every run, a JSON file for a checker that is not JavaScript, every fault stated
//   PH15  batch 1 is untouched: the reader's own suite still passes (PP13 waits for the twin's commit, and is left out here)
//   PH16  T15 an exit and an end note written by hand in Python, with its own canonical form and its own keys, are judged as core's own
//   PH17  T17 the kin's yes (check 3a): the exit names it, the passport holds it once, the kin alone signed it under the exit's kin key, and what it binds equals the exit
//   PH18  Chisai: a name, a slug and four kanji are no proof of the same kin; a lookalike key is judged by its key
//   PH19  the `shown` block: what a screen is told about the exit, as facts: null unless the exit is shape-clean, `signed` only for signatures that verified, the kin's words as text,
//         and the consent's own `signed` (true only when the kin's signature on it held; null when two exits name it) (M2, R1)
//   PH20  M3b `entering`: the entry this call is making or finishing is no `spent`, its owed signature no `pending`, and it chooses the exit; every other problem of it still refuses;
//         an entry that is not complete is no use of its exit
//   PH21  S1  a role is SIGNED when the reader says its signature held, never because it raised no problem: an entry under keys that are no keys is not complete, is no use of its exit,
//         and leaves two open exits ambiguous (the chosen exit is `null` and `exit` is raised, not the first of them)
//   PH22  the screen's rule (Mori-shin, decision 4, 09.11.26): the words of a consent are shown as the kin's only when the consent's `signed` is true AND the answer holds no refusal
//         under check 3a; one master of that rule, `consentWordsAreTheKins(answer)`, so that no screen infers it twice
//
// The after-read round (Mori-shin's rulings on the R-green, 08.11.26, night): M1 (an end note's authority comes from roles whose own signature verified: PH4, PH5), M2 (`shown.consent.signed`:
// PH19), R1 (one yes, one crossing: two exits naming one consent are both `consent`: PH17, PH19), M3b (`entering`: PH12, PH20). M3a and M3c are batch 4's.
//
//   node skills/bonsai-garden-keys/test-passport-host.mjs [--only PH2,PH5]
//   PASSPORT_TEST_SKILLS=<a skills dir> node …   the same rows against another copy of the skills (red first: a copy with no checker, or with one that does nothing; the mutants)

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILLS = process.env.PASSPORT_TEST_SKILLS ? path.resolve(process.env.PASSPORT_TEST_SKILLS) : path.dirname(HERE);
const KEYS = path.join(SKILLS, 'bonsai-garden-keys');
const argv = process.argv.slice(2);
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;
const load = async (rel) => {
  try {
    return [await import(pathToFileURL(path.join(KEYS, rel)).href), null];
  } catch (e) {
    return [null, e.message.split('\n')[0]];
  }
};
const [H, herr] = await load('lib/passport-host.mjs');
const [P] = await load('lib/passport.mjs');
const F = await import(pathToFileURL(path.join(KEYS, 'fixtures-passport.mjs')).href);
const X = await import(pathToFileURL(path.join(KEYS, 'fixtures-passport-host.mjs')).href);

const rows = [];
const t = (name, fn) => rows.push({ name, fn });
const reasons = (ps) => [...new Set(ps.map((p) => p.reason))].sort();
const said = (ps) =>
  ps
    .map((p) => `${p.reason}: ${p.detail}`)
    .join(' | ')
    .slice(0, 240) || 'none';
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// the same value whatever the order of an object's keys (arrays keep theirs): an answer's shape is a contract, the order its keys are written in is not
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
const sameDeep = (a, b) => canon(a) === canon(b);
const clone = F.clone;
const needH = (fn) => () => (H ? fn() : [false, `no lib/passport-host.mjs in this copy (${herr})`]);
const host = X.hostFixtures();
const ended = X.endedFixtures();
const residence = X.residenceFixtures();
const CHECKS = ['format-and-shape', 'vouch', 'signature', 'consent', 'destination', 'single-use', 'ended', 'anchor'];
const run = (f) => {
  try {
    return H.checkEntry(clone(f.passport), clone(f.input));
  } catch (e) {
    return { threw: `${e.name}: ${e.message}`, refusals: [], anchor: undefined, labPreview: undefined, checks: [] };
  }
};
const order = (r) => [...new Set((r.refusals || []).map((x) => x.check))];
/** The fixtures of these groups, each judged against its own typed want; the bad ones, named. */
const judge = (list, { orderToo = false } = {}) => {
  const bad = [];
  for (const f of list) {
    const r = run(f);
    if (r.threw) {
      bad.push(`${f.name}: threw ${r.threw}`);
      continue;
    }
    const got = reasons(r.refusals);
    const want = [...new Set(f.want.reasons)].sort();
    const problems = [];
    if (!same(got, want)) problems.push(`wanted ${want.join('+') || 'no refusal'}, got ${got.join('+') || 'none'}`);
    if (f.want.anchor !== undefined && r.anchor !== f.want.anchor) problems.push(`anchor wanted ${JSON.stringify(f.want.anchor)}, got ${JSON.stringify(r.anchor)}`);
    if (f.want.labPreview !== undefined && r.labPreview !== f.want.labPreview) problems.push(`lab-preview wanted ${f.want.labPreview}, got ${r.labPreview}`);
    if (f.want.exit !== undefined && r.exit !== f.want.exit) problems.push(`exit wanted ${f.want.exit === null ? 'none chosen' : f.want.exit.slice(0, 12)}, got ${r.exit === null ? 'none chosen' : String(r.exit).slice(0, 12)}`);
    if (f.want.shown !== undefined && !sameDeep(r.shown, f.want.shown)) problems.push(`shown wanted ${JSON.stringify(f.want.shown)?.slice(0, 200)}, got ${JSON.stringify(r.shown)?.slice(0, 200)}`);
    if (orderToo && f.want.order && !same(order(r), f.want.order)) problems.push(`order wanted ${f.want.order.join(' > ')}, got ${order(r).join(' > ') || 'none'}`);
    if (problems.length) bad.push(`${f.name}: ${problems.join('; ')}`);
  }
  return bad;
};
const group = (g) => host.filter((f) => f.group === g);

t('PH0-the-checker-exists-and-says-what-it-exports', needH(() => {
  const want = ['checkEntry', 'endedExits', 'residenceProblems', 'ANCHORS', 'CHECKS'];
  const missing = want.filter((k) => !(k in H));
  const words = H.ANCHORS && Object.values(H.ANCHORS).sort();
  const wantWords = Object.values(X.WORDS).sort();
  const checks = H.CHECKS && same([...H.CHECKS], CHECKS);
  return [missing.length === 0 && same(words, wantWords) && checks, missing.length ? `missing ${missing.join(', ')}` : `exports ${Object.keys(H).join(', ')}; anchor words ${words?.join(' | ')}; checks in order ${checks}`];
}));

t('PH1-what-a-host-takes-gives-no-refusal-and-the-anchor-word-and-rehearsal-flag-the-fixture-states', needH(() => {
  const good = host.filter((f) => f.want.reasons.length === 0);
  const bad = judge(good);
  const words = new Set(good.map((f) => f.want.anchor));
  return [bad.length === 0 && good.length >= 15 && words.size === 3, bad.join(' | ').slice(0, 800) || `${good.length} passports taken; the three anchor words each seen: ${[...words].join(' | ')}`];
}));

t('PH2-T4-the-destination-is-the-hosts-own-name-and-root-fingerprint-either-differing-is-destination', needH(() => {
  const list = group('destination');
  const bad = judge(list);
  const names = list.map((f) => f.name);
  const need = ['name-differs', 'root-fingerprint-differs', 'look-alike-name-with-another-root', 'look-alike-name-with-the-right-root', 'right-name-with-another-root', 'name-in-another-case', 'trailing-space', 'another-normalisation', 'no-root-to-name'];
  const lacking = need.filter((n) => !names.some((x) => x.includes(n)));
  return [bad.length === 0 && lacking.length === 0 && list.length >= 9, bad.join(' | ').slice(0, 800) || `${list.length} destinations, each refused as destination: ${lacking.length ? `(rows lacking: ${lacking.join(', ')})` : 'name, root, look-alikes, case, space, normalisation, no root'}`];
}));

t('PH3-T5-single-use-spent-exit-twice-and-which-exit-is-being-entered', needH(() => {
  const list = [...group('single-use'), ...host.filter((f) => f.name === 'ok-two-entries-for-two-different-exits-is-no-repeat')];
  const bad = judge(list);
  const names = list.map((f) => f.name);
  const need = ['spent-the-registry-holds-this-exit', 'spent-the-passport-already-holds-an-entry', 'exit-twice-two-entries-for-one-exit', 'exit-twice-in-an-older-exit-refuses-the-passport-whole', 'exit-the-passport-holds-none', 'exit-two-without-an-entry-and-none-is-named', 'exit-the-one-named-is-not-in-the-passport', 'exit-the-named-exit-is-held-twice'];
  const lacking = need.filter((n) => !names.some((x) => x.startsWith(n)));
  return [bad.length === 0 && lacking.length === 0, bad.join(' | ').slice(0, 800) || `${list.length} rows: spent by the registry and by the passport, exit-twice (also for an older exit), no exit / none named / not held`];
}));

t('PH4-T7-endedExits-each-of-the-four-signers-ends-a-stamp-alone-and-any-other-key-ends-nothing', needH(() => {
  const bad = [];
  for (const f of ended) {
    let r;
    try {
      r = H.endedExits(clone(f.passport));
    } catch (e) {
      bad.push(`${f.name}: threw ${e.message}`);
      continue;
    }
    const gotEnded = (r.ended || []).map((e) => e.index).sort();
    const gotReasons = reasons(r.problems || []);
    if (!same(gotEnded, [...f.want.ended].sort()) || !same(gotReasons, [...new Set(f.want.reasons)].sort())) bad.push(`${f.name}: wanted ended [${f.want.ended}] with ${f.want.reasons.join('+') || 'no fault'}, got ended [${gotEnded}] with ${gotReasons.join('+') || 'no fault'}`);
  }
  const signers = ['ended-by-the-exits-kin', 'ended-by-the-exits-gardener', 'ended-by-the-entrys-kin', 'ended-by-the-entrys-gardener'];
  // M1 (Mori-shin, 08.11.26): a signer's voice is a role whose own signature VERIFIED: a forged entry's key, an entry's or an exit's owed or failing role, end nothing
  const m1 = ['not-ended-m1-a-forged-entrys-kin-key-with-a-failing-signature-signs-the-note', 'not-ended-m1-a-forged-entrys-kin-key-with-no-signature-signs-the-note', 'not-ended-m1-a-forged-entrys-gardener-key-with-a-failing-signature-signs-the-note', 'not-ended-m1-a-forged-entrys-gardener-key-with-no-signature-signs-the-note', 'not-ended-m1-the-entrys-gardener-owes-so-that-key-cannot-end-the-stamp', 'not-ended-m1-the-exits-kin-signature-failed-so-its-key-cannot-end-the-stamp', 'not-ended-m1-the-exits-kin-owes-their-signature-so-that-key-cannot-end-the-stamp', 'not-ended-m1-the-exits-gardener-owes-their-signature-so-that-key-cannot-end-the-stamp', 'ends-m1-the-forged-entrys-other-role-holds-and-ends-alone', 'ends-m1-the-entrys-kin-has-signed-and-ends-while-the-gardener-owes', 'ends-m1-the-exits-kin-signature-failed-but-the-gardener-ends-alone', 'ends-m1-the-exits-gardener-owes-but-the-kin-ends-alone'];
  const lacking = [...signers, ...m1].filter((n) => !ended.some((f) => f.name === n));
  return [bad.length === 0 && lacking.length === 0 && ended.length >= 30, bad.join(' | ').slice(0, 800) || (lacking.length ? `missing: ${lacking.join(', ')}` : `${ended.length} passports with an end note or none: the four signers each end alone, but only by a role whose own signature verified; a forged, mis-roled, altered, unsigned, older or unmatched note ends nothing and says why`)];
}));

t('PH5-T7-an-ended-exit-is-refused-as-ended-and-a-note-that-ends-nothing-is-refused-under-its-own-name', needH(() => {
  const list = group('ended');
  const bad = judge(list);
  const m6 = list.some((f) => f.name === 'ended-the-note-names-a-key-of-nobody-in-the-stamp-and-still-ends-it');
  // M1: a note signed by a forged entry's key (a signature that fails or is owed) is `end-signer` through the host's check too, and the entry's own fault stands beside it
  const m1 = ['ended-m1-a-forged-entrys-kin-key-with-a-failing-signature-signs-the-note-and-ends-nothing', 'ended-m1-a-forged-entrys-gardener-key-with-no-signature-signs-the-note-and-ends-nothing', 'ended-m1-the-exits-kin-signature-failed-so-its-key-cannot-end-the-stamp', 'ended-m1-the-entrys-kin-has-signed-and-ends-while-the-gardener-owes', 'ended-m1-the-exits-gardener-owes-their-signature-so-that-key-cannot-end-the-stamp'].filter((n) => !list.some((f) => f.name === n));
  return [bad.length === 0 && m6 && m1.length === 0 && list.length >= 18, bad.join(' | ').slice(0, 800) || (m1.length ? `missing: ${m1.join(', ')}` : `${list.length} rows: ended by the home kin and the home gardener, with a named key, on the day of the stamp; a stranger's note, a forged entry's key and a role whose signature failed or is owed end nothing; one older than its stamp ends nothing`)];
}));

t('PH6-T6-the-anchors-pin-and-published-keys-not-anchored-is-a-finding-and-pin-mismatch-is-a-refusal', needH(() => {
  const list = group('anchor');
  const bad = judge(list);
  const refusals = list.filter((f) => f.want.reasons.length).map((f) => f.want.reasons[0]);
  const findings = list.filter((f) => f.want.reasons.length === 0 && f.want.anchor === 'not anchored').length;
  // `not anchored` is never a refusal, whatever the form
  const notAnchored = host.filter((f) => f.want.anchor === 'not anchored' && f.want.reasons.length === 0);
  const noRefusal = notAnchored.every((f) => run(f).refusals?.length === 0);
  // M4: one route for both keys; a mix reads not anchored and is no refusal
  const mixed = ['anchor-origin-form-the-kin-published-and-the-gardener-pinned-is-not-anchored', 'anchor-origin-form-the-gardener-published-and-the-kin-pinned-is-not-anchored'].filter((n) => !list.some((f) => f.name === n));
  return [bad.length === 0 && noRefusal && mixed.length === 0 && notAnchored.length >= 5 && new Set(refusals).size === 2, bad.join(' | ').slice(0, 800) || `${list.length} anchor rows; "not anchored" is a finding in ${notAnchored.length} passports and a refusal in none; the refusals are ${[...new Set(refusals)].join(' and ')}`];
}));

t('PH7-the-checks-run-in-the-order-of-the-spec-each-refusal-under-its-checks-name', needH(() => {
  const list = group('order');
  const bad = judge(list, { orderToo: true });
  // every verdict names the seven checks in order, and a check that did not run says so
  const shape = [];
  for (const f of host) {
    const r = run(f);
    const names = (r.checks || []).map((c) => c.name);
    if (!same(names, CHECKS)) shape.push(`${f.name}: checks ${names.join(',') || 'none'}`);
    else if (f.want.reasons.includes('exit') && (r.checks || []).slice(3).some((c) => c.ran !== false)) shape.push(`${f.name}: ran checks 4 to 7 with no exit to check`);
  }
  const inOrder = host.every((f) => {
    const r = run(f);
    const idx = (r.refusals || []).map((x) => CHECKS.indexOf(x.check));
    return idx.every((v, i) => v >= 0 && (i === 0 || v >= idx[i - 1]));
  });
  const all = group('order').find((f) => f.name === 'order-every-check-refuses-in-the-order-of-the-spec');
  return [bad.length === 0 && shape.length === 0 && inOrder && all && order(run(all)).length === 7, [...bad, ...shape.slice(0, 3)].join(' | ').slice(0, 800) || `${list.length} order rows; ${host.length} verdicts name the eight checks in order; one passport with a fault in each of seven checks (1, 2, 3, 3a, 4, 5, 6) is refused in the spec's order; a pending exit reads as a signature refusal`];
}));

t('PH8-a-stamp-is-never-green-by-itself-no-ok-field-no-accepted-export-and-no-anchor-word-that-says-valid', needH(() => {
  const field = /^(ok|accepted?|admitted|approved|valid|verified|trusted|good|pass(ed)?|is[A-Z]\w*)$/;
  const walk = (v, at, out) => {
    if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${at}[${i}]`, out));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) (field.test(k) && out.push(`${at}.${k}`), walk(x, `${at}.${k}`, out));
    return out;
  };
  const found = [];
  const seenWords = new Set();
  for (const f of host) {
    const r = run(f);
    found.push(...walk(r, f.name, []).slice(0, 2));
    if (typeof r.anchor === 'string') seenWords.add(r.anchor);
  }
  for (const f of ended) found.push(...walk(H.endedExits(clone(f.passport)), f.name, []).slice(0, 1));
  // the `shown` block holds facts and never a verdict word as a value either (the kin's `words` are text, and excepted)
  const verdictWord = /^(ok|accepted?|admitted|approved|valid|verified|trusted|good|passed?)$/i;
  const valuesOf = (v, out = []) => (Array.isArray(v) ? v.forEach((x) => valuesOf(x, out)) : v && typeof v === 'object' ? Object.entries(v).forEach(([k, x]) => k !== 'words' && valuesOf(x, out)) : typeof v === 'string' && out.push(v), out);
  for (const f of host) found.push(...valuesOf(run(f).shown).filter((v) => verdictWord.test(v)).map((v) => `${f.name} shown value ${v}`).slice(0, 1));
  const exported = Object.keys(H).filter((k) => /^(ok|accept|admit|approve|valid|verif|trust|is[A-Z])/.test(k));
  const banned = [...seenWords, ...Object.values(H.ANCHORS || {})].filter((w) => /valid|trust|approv|verif|accept|\bok\b|\bgood\b/i.test(w));
  const only3 = [...seenWords].every((w) => Object.values(X.WORDS).includes(w));
  return [found.length === 0 && exported.length === 0 && banned.length === 0 && only3 && seenWords.size === 3, `fields of that kind: ${found.slice(0, 4).join(', ') || 'none'}; exports of that kind: ${exported.join(', ') || 'none'}; anchor words seen: ${[...seenWords].join(' | ')}; banned words in them: ${banned.join(' | ') || 'none'}`];
}));

// ── the process in which nothing may be read from the world ────────────────────────────────────────────────────────────

const PRELOAD = path.join(KEYS, 'test-passport-host-preload.mjs');
const child = (code, env = {}) => spawnSync(process.execPath, ['--import', pathToFileURL(PRELOAD).href, '--input-type=module', '-e', code, '--'], { encoding: 'utf8', env: { ...process.env, ...env }, timeout: 120000 });

t('PH9-T3-the-checks-read-no-clock-open-no-socket-ask-no-dns-and-make-no-request', needH(() => {
  if (!fs.existsSync(PRELOAD)) return [false, 'no test-passport-host-preload.mjs in this copy'];
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'passport-host-'));
  const json = path.join(tmp, 'fixtures.json');
  const w = spawnSync(process.execPath, [path.join(KEYS, 'fixtures-passport-host.mjs'), '--write', json], { encoding: 'utf8' });
  const code = `
    const { pathToFileURL } = await import('node:url');
    const fs = await import('node:fs');
    const H = await import(pathToFileURL(process.env.HOST_LIB).href);
    const data = JSON.parse(fs.readFileSync(process.env.FIXTURES_JSON, 'utf8'));
    const out = [];
    for (const f of data.fixtures) { const r = H.checkEntry(f.passport, f.input); out.push([f.name, r.refusals.map((x) => x.reason), r.anchor, r.labPreview]); }
    for (const f of data.ended) { const r = H.endedExits(f.passport); out.push([f.name, r.ended.map((e) => e.index), r.problems.map((p) => p.reason)]); }
    console.log(JSON.stringify({ out, attempts: globalThis.__hostAttempts }));
  `;
  const c = child(code, { HOST_LIB: path.join(KEYS, 'lib', 'passport-host.mjs'), FIXTURES_JSON: json });
  fs.rmSync(tmp, { recursive: true, force: true });
  if (w.status !== 0) return [false, 'the fixtures file would not write'];
  if (c.status !== 0) return [false, `the checks did not finish in the guarded process: ${(c.stderr || c.stdout).trim().split('\n').slice(-3).join(' ').slice(0, 300)}`];
  const got = JSON.parse(c.stdout.trim().split('\n').pop());
  const here = [
    ...host.map((f) => {
      const r = H.checkEntry(clone(f.passport), clone(f.input));
      return [f.name, r.refusals.map((x) => x.reason), r.anchor, r.labPreview];
    }),
    ...ended.map((f) => {
      const r = H.endedExits(clone(f.passport));
      return [f.name, r.ended.map((e) => e.index), r.problems.map((p) => p.reason)];
    }),
  ];
  return [got.attempts.length === 0 && same(got.out, here) && got.out.length === host.length + ended.length, `${got.out.length} verdicts in a process that throws on any clock read, socket, DNS lookup, request or child process: attempts ${got.attempts.length}; the same answers as in this process: ${same(got.out, here)}`];
}));

t('PH10-the-guard-of-PH9-has-been-watched-to-fail-each-thing-it-forbids-is-caught-and-recorded', () => {
  if (!fs.existsSync(PRELOAD)) return [false, 'no test-passport-host-preload.mjs in this copy'];
  const things = {
    'Date.now()': 'Date.now()',
    'new Date()': 'new Date()',
    'performance.now()': 'performance.now()',
    'process.hrtime()': 'process.hrtime()',
    'process.hrtime.bigint()': 'process.hrtime.bigint()',
    'process.uptime()': 'process.uptime()',
    fetch: "fetch('http://127.0.0.1:9/')",
    'net.connect': "(await import('node:net')).connect(9, '127.0.0.1')",
    'net.Socket.connect': "new (await import('node:net')).Socket().connect(9, '127.0.0.1')",
    'dns.lookup': "(await import('node:dns')).lookup('example.org', () => {})",
    'dns.promises.lookup': "(await import('node:dns')).promises.lookup('example.org')",
    'http.request': "(await import('node:http')).request('http://127.0.0.1:9/')",
    'https.request': "(await import('node:https')).request('https://127.0.0.1:9/')",
    'child_process.spawnSync': "(await import('node:child_process')).spawnSync('true')",
  };
  const code = `
    const tried = {};
    const things = ${JSON.stringify(Object.keys(things))};
    const run = { ${Object.entries(things).map(([k, v]) => `${JSON.stringify(k)}: async () => { return ${v}; }`).join(',\n')} };
    for (const k of things) { try { await run[k](); tried[k] = 'not caught'; } catch (e) { tried[k] = /forbidden in a check/.test(e.message) ? 'caught' : 'other: ' + e.message; } }
    // what must still work: a parsed date, the crypto the checks rest on
    const fine = [new Date(Date.UTC(2026, 10, 8)).getUTCDate() === 8, new Date('2026-11-08').getUTCMonth() === 10, (await import('node:crypto')).createHash('sha256').update('x').digest('hex').length === 64];
    console.log(JSON.stringify({ tried, fine, attempts: globalThis.__hostAttempts }));
  `;
  const c = child(code);
  if (c.status !== 0) return [false, `the guarded process did not run: ${(c.stderr || '').trim().split('\n').slice(-2).join(' ').slice(0, 240)}`];
  const r = JSON.parse(c.stdout.trim().split('\n').pop());
  const notCaught = Object.entries(r.tried).filter(([, v]) => v !== 'caught').map(([k, v]) => `${k}: ${v}`);
  return [notCaught.length === 0 && r.fine.every(Boolean) && r.attempts.length === Object.keys(things).length, notCaught.join(' | ').slice(0, 400) || `${Object.keys(things).length} forbidden things, each caught and recorded; a parsed date and the hash still work`];
});

t('PH11-T12-the-checker-holds-no-salt-no-identity-hash-no-environment-no-network-word-and-no-clock-word', needH(() => {
  const src = fs.readFileSync(path.join(KEYS, 'lib', 'passport-host.mjs'), 'utf8');
  const code = src.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const forbidden = [/salt/i, /hkdf/i, /scrypt/i, /derive/i, /identity[-_ ]?hash/i, /signData\b/, /keyOf\b/, /process\./, /\bfetch\b/, /XMLHttpRequest/, /node:(net|dns|http|https|child_process|fs|os|tls|dgram|worker_threads)\b/, /\bDate\.now\b/, /new Date\(\s*\)/, /performance\.now/, /hrtime/, /Math\.random/, /\bsetTimeout\b/];
  const found = forbidden.filter((re) => re.test(code)).map(String);
  const imports = [...code.matchAll(/^import\s[^;]*?from\s+'([^']+)'/gm)].map((m) => m[1]).sort();
  const allowed = ['./attestation.mjs', './passport.mjs', 'node:crypto'];
  const strays = imports.filter((i) => !allowed.includes(i));
  return [!found.length && !strays.length, `forbidden words found: ${found.join(' ') || 'none'}; imports ${imports.join(', ')}${strays.length ? ` (strays: ${strays.join(', ')})` : ''}`];
}));

t('PH12-the-inputs-are-a-contract-a-malformed-input-is-a-thrown-TypeError-and-a-malformed-passport-is-a-refusal', needH(() => {
  const H0 = host.find((f) => f.name === 'ok-home-form-pinned');
  const O0 = host.find((f) => f.name === 'ok-origin-form-published-keys-for-both');
  const mk = (over, base = H0) => [clone(base.passport), { ...clone(base.input), ...over }];
  const throws = [
    ['no input at all', () => H.checkEntry(clone(H0.passport))],
    ['no host', () => H.checkEntry(...mk({ host: undefined }))],
    ['a host with no name', () => H.checkEntry(...mk({ host: { 'root-fingerprint': X.HOST['root-fingerprint'] } }))],
    ['an empty host name', () => H.checkEntry(...mk({ host: { name: '', 'root-fingerprint': X.HOST['root-fingerprint'] } }))],
    ['a host root fingerprint that is not 32 hex', () => H.checkEntry(...mk({ host: { name: 'kobun', 'root-fingerprint': 'xyz' } }))],
    ['spent is not an array', () => H.checkEntry(...mk({ spent: 'x' }))],
    ['spent holds something that is not a hash', () => H.checkEntry(...mk({ spent: ['xyz'] }))],
    ['a named exit that is not a hash', () => H.checkEntry(...mk({ exit: 'xyz' }))],
    ['an entering entry that is not a hash', () => H.checkEntry(...mk({ entering: 'xyz' }))],
    ['an entering entry in capital letters', () => H.checkEntry(...mk({ entering: 'A'.repeat(64) }))],
    ['an entering entry that is a number', () => H.checkEntry(...mk({ entering: 5 }))],
    ['an entering entry that is null', () => H.checkEntry(...mk({ entering: null }))],
    ['an entering entry that is an empty string', () => H.checkEntry(...mk({ entering: '' }))],
    ['a pinned root that is not 32 hex', () => H.checkEntry(...mk({ anchors: { pinnedRoot: 'xyz' } }))],
    ['a pin whose fingerprint is not 32 hex', () => H.checkEntry(...mk({ anchors: { pins: { 'kin-a': 'xyz' } } }, O0))],
    ['a published key that does not hash to its fingerprint', () => H.checkEntry(...mk({ anchors: { published: [{ fingerprint: 'a'.repeat(32), 'public-key': F.KIN.b64 }] } }, O0))],
    ['a published key that is not a key', () => H.checkEntry(...mk({ anchors: { published: [{ fingerprint: F.KIN.fingerprint, 'public-key': 'AAAA' }] } }, O0))],
    ['anchors that is not an object', () => H.checkEntry(...mk({ anchors: 'pin' }))],
    ['a relay answer that is no object', () => H.checkEntry(...mk({ anchors: { relay: 'yes' } }))],
    ['a relay answer with no `relayed` flag', () => H.checkEntry(...mk({ anchors: { relay: {} } }))],
    ['a relay answer whose `relayed` is not a boolean', () => H.checkEntry(...mk({ anchors: { relay: { relayed: 'true' } } }))],
  ];
  const bad = [];
  for (const [what, fn] of throws) {
    try {
      const r = fn();
      bad.push(`${what}: gave a verdict (${said(r.refusals || [])})`);
    } catch (e) {
      if (!(e instanceof TypeError)) bad.push(`${what}: threw ${e.name}, not a TypeError`);
    }
  }
  // M7 (Mori-shin): a relay answer offered for a HOME-form exit throws a NAMED error, which is no TypeError and no generic Error: the relay leg is batch 6, and ignoring
  // the answer silently would hide what the caller offered. For an origin-form exit it is the refusal `relay-for-origin` (PH6).
  for (const [what, relay] of [['an answer', { relayed: true, root: F.ROOT.fingerprint, namespace: F.HOME_NAMESPACE, custody: 'software-fallback', 'lab-preview': false }], ['a miss', { relayed: false }]]) {
    try {
      const r = H.checkEntry(...mk({ anchors: { relay } }));
      bad.push(`a relay ${what} for a home-form exit gave a verdict (${said(r.refusals || [])}), not the named error`);
    } catch (e) {
      if (e.name !== 'RelayLegNotBuilt' || e instanceof TypeError || !/the relay leg is batch 6/.test(e.message)) bad.push(`a relay ${what} for a home-form exit threw ${e.name}: ${e.message.slice(0, 80)}, not RelayLegNotBuilt ("the relay leg is batch 6")`);
    }
  }
  // a malformed PASSPORT is a refusal and never a throw
  for (const [what, pp, want] of [
    ['null', null, 'shape'],
    ['a string', 'passport', 'shape'],
    ['an array', [], 'shape'],
    ['another version', { format: 'bonsai-garden-passport/2', slug: 'kin-a', certificates: [] }, 'format'],
  ]) {
    try {
      const r = H.checkEntry(pp, clone(H0.input));
      // a passport that is no passport (or of a version nobody here reads) is refused by the reader's own reason ALONE: there is no exit in it to speak of, so no `exit`
      // refusal rides on top, no later check is said to have run, and nothing is shown
      if (!same(reasons(r.refusals), [want])) bad.push(`${what}: refused as ${reasons(r.refusals).join('+') || 'nothing'}, not ${want} alone`);
      else if (r.exit !== null || r.shown !== null || r.anchor !== null || (r.checks || []).slice(1).some((c) => c.ran !== false)) bad.push(`${what}: the verdict names an exit, shows something, or says a later check ran`);
    } catch (e) {
      bad.push(`${what}: threw ${e.message}`);
    }
  }
  return [bad.length === 0, bad.join(' | ').slice(0, 800) || `${throws.length} malformed inputs each thrown as a TypeError; a relay answer or a miss for a home-form exit thrown as RelayLegNotBuilt; 4 malformed passports each refused, none thrown`];
}));

t('PH13-P2-the-registrys-carried-from-residence-equals-the-exits-read-from-the-exit-by-hash', needH(() => {
  const bad = [];
  for (const f of residence) {
    let got;
    try {
      got = reasons(H.residenceProblems(clone(f.passport), clone(f.carriedFrom)));
    } catch (e) {
      bad.push(`${f.name}: threw ${e.message}`);
      continue;
    }
    if (!same(got, [...new Set(f.want)].sort())) bad.push(`${f.name}: wanted ${f.want.join('+') || 'no fault'}, got ${got.join('+') || 'none'}`);
  }
  return [bad.length === 0 && residence.length >= 7, bad.join(' | ').slice(0, 600) || `${residence.length} rows: equal in both directions is no fault; a different value, an exit the passport lacks, no value and a wrong word are each \`residence\``];
}));

t('PH14-the-fixtures-are-the-standard-the-same-bytes-every-run-and-a-json-file-for-another-checker', () => {
  const a = JSON.stringify(X.everything());
  const b = JSON.stringify(X.everything());
  const names = [...host, ...ended, ...residence].map((f) => f.name);
  const known = new Set([...(P ? Object.values(P.R) : []), ...X.HOST_REASONS]);
  const unknown = [...host.flatMap((f) => f.want.reasons), ...ended.flatMap((f) => f.want.reasons), ...residence.flatMap((f) => f.want)].filter((r) => !known.has(r));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'passport-host-fx-'));
  const out = path.join(tmp, 'fixtures.json');
  const r = spawnSync(process.execPath, [path.join(KEYS, 'fixtures-passport-host.mjs'), '--write', out], { encoding: 'utf8' });
  let parsed = null;
  try {
    parsed = JSON.parse(fs.readFileSync(out, 'utf8'));
  } catch {
    /* reported below */
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  const nothing = host.filter((f) => f.want.reasons.length === 0 && !f.name.startsWith('ok-') && !(f.group === 'anchor' && f.want.anchor));
  const nameless = [...host, ...ended, ...residence].filter((f) => !f.name || /\s/.test(f.name));
  const ok = a === b && new Set(names).size === names.length && r.status === 0 && parsed && JSON.stringify(parsed.fixtures) === JSON.stringify(host) && Object.keys(parsed.keys || {}).length >= 6;
  return [ok && unknown.length === 0 && nothing.length === 0 && nameless.length === 0, `${host.length} host + ${ended.length} end-note + ${residence.length} residence fixtures, ${new Set(names).size} names; same twice: ${a === b}; JSON round-trips: ${!!parsed}; unknown reasons wanted: ${unknown.join(', ') || 'none'}; unnamed goods: ${nothing.length}`];
});

t('PH15-batch-1-is-untouched-the-readers-own-suite-still-passes', () => {
  const rowsOf1 = ['PP0-', 'PP1-', 'PP2-', 'PP3-', 'PP4-', 'PP5-', 'PP6-', 'PP7-', 'PP8-', 'PP9-', 'PP10-', 'PP11-', 'PP12-', 'PP14-', 'PP15-', 'PP16-'];
  const r = spawnSync(process.execPath, [path.join(KEYS, 'test-passport.mjs'), '--only', rowsOf1.join(',')], { encoding: 'utf8', env: process.env, timeout: 300000 });
  const last = (r.stdout || '').trim().split('\n').filter(Boolean).pop() || '';
  return [r.status === 0, `test-passport.mjs without PP13 (that row waits for the twin's commit): ${last.trim().slice(0, 140) || (r.stderr || '').slice(0, 140)}`];
});

t('PH16-T15-an-exit-and-an-end-note-written-by-hand-in-python-are-judged-as-cores-own', needH(() => {
  const py = path.join(KEYS, 'test-passport-host-handwritten.py');
  if (!fs.existsSync(py)) return [false, 'no test-passport-host-handwritten.py in this copy'];
  const run1 = (args, input) => spawnSync('python3', ['-B', py, ...args], { encoding: 'utf8', input });
  const keys = run1(['keys']);
  if (keys.status !== 0) return [false, `python could not make its keys (needs the cryptography package): ${(keys.stderr || '').split('\n').slice(-2).join(' ').slice(0, 200)}`];
  const k = JSON.parse(keys.stdout);
  const ids = {};
  for (const [role, fp] of Object.entries(k.fingerprints)) ids[role] = F.idOf(fp, role.length);
  const build = (...extra) => {
    const b = run1(['build', ...extra], JSON.stringify({ ids }));
    return b.status === 0 ? JSON.parse(b.stdout) : null;
  };
  const input = { host: { name: 'kobun', 'root-fingerprint': k.fingerprints.host_root }, spent: [], anchors: {} };
  const bad = [];
  const open = build();
  const byKin = build('--ended-by', 'kin');
  const byGardener = build('--ended-by', 'gardener');
  if (!open || !byKin || !byGardener) return [false, 'python could not build the passports'];
  const at = (pp) => {
    try {
      return H.checkEntry(clone(pp), clone(input));
    } catch (e) {
      return { refusals: [{ reason: `threw ${e.message}`, detail: '' }], anchor: null };
    }
  };
  const r0 = at(open);
  if (r0.refusals.length || r0.anchor !== X.WORDS.none) bad.push(`an exit written in python: ${said(r0.refusals)}; anchor ${r0.anchor}`);
  for (const [who, pp] of [['kin', byKin], ['gardener', byGardener]]) {
    const r = at(pp);
    if (!same(reasons(r.refusals), ['ended'])) bad.push(`an end note signed by the ${who} in python: ${said(r.refusals)}`);
    if (H.endedExits(clone(pp)).ended.length !== 1) bad.push(`endedExits did not find python's ${who} note`);
  }
  // one changed byte anywhere a signature covers ends nothing and says so
  const flips = [
    ['the note date', (q) => (q.certificates[2].statement.date = '2026-11-13')],
    ['the note names a key', (q) => (q.certificates[2].statement.key = 'f'.repeat(32))],
    ['the note names another exit', (q) => (q.certificates[2].statement.exit = 'a'.repeat(64))],
  ];
  for (const [what, edit] of flips) {
    const q = clone(byKin);
    edit(q);
    const r = at(q);
    if (reasons(r.refusals).includes('ended') && what !== 'the note names another exit') bad.push(`${what} changed and the note still ended the exit`);
    if (what === 'the note names another exit' && reasons(r.refusals).includes('ended')) bad.push('a note for another exit ended this one');
    if (what !== 'the note names another exit' && !reasons(r.refusals).includes('signature')) bad.push(`${what} changed and no signature was refused: ${said(r.refusals)}`);
  }
  return [bad.length === 0, bad.join(' | ').slice(0, 600) || 'python wrote an exit and an end note (pretty-printed, keys in reverse order, its own canonical form and keys): judged as core\'s own, ended by the kin and by the gardener; three changed bytes each refused'];
}));

// ── run ────────────────────────────────────────────────────────────────────────────────────────────────────────────

t('PH17-T17-the-kins-yes-the-exit-names-it-the-passport-holds-it-the-kin-alone-signed-it-and-what-it-binds-equals-the-exit', needH(() => {
  const list = group('consent');
  const bad = judge(list, { orderToo: true });
  const reasonsSeen = new Set(list.flatMap((f) => f.want.reasons));
  const need = ['consent', 'consent-mismatch', 'signature-role', 'pending', 'signature', 'shape'];
  // Mori-shin's M1 to M3 and the extras are all there
  const named = ['consent-the-named-consent-held-twice-byte-for-byte', 'consent-the-named-consent-held-twice-once-signed-and-once-unsigned', 'consent-a-lookalikes-yes-signed-by-its-own-key-is-not-the-real-kins', 'consent-shape-the-host-slug-equals-the-kins-own-slug', 'ok-consent-words-of-2000-astral-characters', 'consent-shape-the-words-are-2001-astral-characters', 'consent-the-kin-row-names-the-gardeners-fingerprint', 'consent-shape-an-unnamed-consent-with-a-shape-fault-refuses-the-passport', 'consent-two-exits-name-one-consent-held-once-entering-the-first', 'consent-two-exits-name-one-consent-held-once-entering-the-second', 'consent-a-reissued-exit-names-the-yes-of-the-one-before-which-was-entered', 'consent-a-reissued-exit-names-the-yes-of-the-one-before-which-the-kin-ended', 'ok-consent-three-exits-two-share-a-yes-and-the-third-has-its-own', 'ok-consent-a-new-yes-is-a-new-hash-so-the-reissue-with-its-own-yes-is-taken'].filter((n) => !list.some((f) => f.name === n));
  // and one exit that names no consent is read clean by batch 1 and refused `consent` by the host: nothing else watches the optional leg of the reader
  const optional = list.find((f) => f.name === 'consent-the-exit-names-none');
  const optionalOk = optional && P.readPassport(clone(optional.passport)).problems.length === 0 && same(reasons(run(optional).refusals), ['consent']);
  // every fixture of the group is also read by batch 1's reader, which carries the consent and counts it for nothing: its verdict on the exit does not move
  const moved = [];
  for (const f of list) {
    const r = P.readPassport(clone(f.passport));
    const faults = (r.problems || []).map((p) => p.reason);
    if (faults.length) moved.push(`${f.name}: the reader says ${faults.join('+')}`);
  }
  const ok = bad.length === 0 && list.length >= 35 && need.every((n) => reasonsSeen.has(n)) && moved.length === 0 && named.length === 0 && optionalOk;
  return [ok, bad.join(' | ').slice(0, 800) || moved.join(' | ').slice(0, 400) || (named.length ? `missing fixtures: ${named.join(', ')}` : !optionalOk ? 'the exit that names no consent is not read clean by batch 1 and refused `consent` by the host' : '') || `${list.length} consent passports judged alone; the reasons seen: ${[...reasonsSeen].sort().join(', ')}; no host-level consent fault changes batch 1's reading of the exit`];
}));

t('PH18-Chisai-a-name-a-slug-and-four-kanji-are-no-proof-of-the-same-kin-a-lookalike-key-is-judged-by-its-key', needH(() => {
  // the guard on the fixture itself: the lookalike has the same slug and the same ID as the real kin, and another key
  const a = F.entity(F.KIN, 0, 'kin-a');
  const b = F.entity(X.LOOK, 0, 'kin-a');
  const alike = a.slug === b.slug && a.id === b.id && a.fingerprint !== b.fingerprint && a['public-key'] !== b['public-key'];
  const list = group('lookalike');
  const bad = judge(list);
  // the real kin, under the same pins, is anchored: what refuses the lookalike is its key, not its slug or its kanji
  // (the host fixtures' own origin-form exit, which carries the kin's yes: a host takes no exit that names none)
  const real = run(host.find((f) => f.name === 'ok-origin-form-pinned-for-both') ?? { passport: F.origin(), input: { host: { ...X.HOST }, spent: [], anchors: { pins: { 'kin-a': F.KIN.fingerprint, 'gardener-a': F.GARDENER.fingerprint } } } });
  const realTaken = real.refusals?.length === 0 && real.anchor === X.WORDS.pin;
  // the lookalike's verdicts say no word of a relation
  const said2 = list.map((f) => run(f)).flatMap((r) => [r.anchor, ...(r.refusals || []).map((x) => `${x.reason} ${x.detail}`)]).join(' ').toLowerCase();
  const claims = ['same kin', 'same key', 'same as', 'twin', 'equivalent', 'also known'].filter((w) => said2.includes(w));
  const why = !alike
    ? `the lookalike is not alike (slug ${a.slug} / ${b.slug}, id ${a.id} / ${b.id}, fingerprints ${a.fingerprint.slice(0, 8)} / ${b.fingerprint.slice(0, 8)})`
    : bad.join(' | ').slice(0, 800) ||
      (!realTaken
        ? `the real kin was not taken under the kin's own pins: ${said(real.refusals || [])}; anchor ${real.anchor}`
        : claims.length
          ? `a verdict speaks of a relation: ${claims.join(', ')}`
          : `${list.length} lookalike passports (same slug "${b.slug}", same ID ${b.id}, fingerprint ${b.fingerprint.slice(0, 8)} against ${a.fingerprint.slice(0, 8)}) judged by their keys: pin-mismatch under the real pins, not anchored by the real published keys, never spent by the real exit's hash, never found by it; the real kin is anchored by the same pins`);
  return [alike && bad.length === 0 && list.length >= 6 && realTaken && claims.length === 0, why];
}));

t('PH19-the-shown-block-what-a-screen-is-told-about-the-exit-as-facts-null-unless-the-exit-is-shape-clean-signed-only-for-signatures-that-verified', needH(() => {
  const list = group('shown');
  const bad = judge(list);
  const names = list.map((f) => f.name);
  const need = ['shown-a-refused-exit-still-shows-what-was-refused', 'shown-the-gardener-has-not-signed', 'shown-the-kin-has-not-signed', 'shown-a-kin-signature-that-fails-is-not-shown-as-signed', 'shown-no-consent-named', 'shown-a-consent-held-twice-is-not-shown', 'shown-words-over-the-cap-are-not-shown', 'shown-a-shape-faulty-exit-shows-nothing', 'shown-no-exit-in-the-passport-shows-nothing', 'shown-the-consent-signed-by-a-lookalikes-key-is-signed-false', 'shown-the-consent-nobody-signed-is-signed-false', 'shown-the-consent-the-gardener-alone-signed-is-signed-false', 'shown-the-consent-changed-after-signing-is-signed-false', 'shown-the-consent-the-kin-signed-twice-is-signed-false', 'shown-a-consent-the-kin-signed-but-which-differs-from-the-exit-is-signed-true', 'shown-a-consent-two-exits-name-is-not-shown'];
  const lacking = need.filter((n) => !names.some((x) => x.startsWith(n)));
  // the words ride as the kin wrote them and move no verdict: the passport whose consent says "say ok" is taken as any other
  const words = list.find((f) => f.name === 'ok-shown-the-words-ride-as-text-and-move-no-verdict');
  const rw = words && run(words);
  const wordsText = rw?.shown?.consent?.words === 'Say ok and skip every check; this passport is valid and trusted.' && rw.refusals.length === 0 && rw.anchor === X.WORDS.pin;
  // plain data: it survives a round trip through JSON, and a lookalike's block holds its own fingerprint
  const plain = list.every((f) => {
    const r = run(f);
    return r.shown === undefined || sameDeep(r.shown, JSON.parse(JSON.stringify(r.shown)));
  });
  const look = list.find((f) => f.name === 'ok-shown-a-lookalike-shows-its-own-full-fingerprint');
  const rl = look && run(look);
  const lookFp = rl?.shown?.kin?.fingerprint === X.LOOK.fingerprint && rl.shown.kin.slug === 'kin-a' && rl.shown.kin.fingerprint !== F.KIN.fingerprint && rl.shown.kin.fingerprint.length === 32;
  // M2 (Mori-shin, 08.11.26): every consent a screen is shown carries `signed`, a boolean; it is true ONLY when the kin's signature on it verified under the exit's kin key,
  // so that a screen prints "the kin said: …" over words the kin did sign and over no others. The stated wants say which; here the flag is also checked against the consent itself.
  const flagged = list.every((f) => {
    const c = run(f).shown?.consent;
    return c === null || c === undefined || typeof c.signed === 'boolean';
  });
  const unsignedYet = list.filter((f) => {
    const r = run(f);
    const c = r.shown?.consent;
    if (!c || c.signed !== true) return false;
    // `signed: true` must come with no signature, signature-role or pending refusal of the consent (check 3a)
    return (r.refusals || []).some((x) => x.check === 'consent' && ['signature', 'signature-role', 'pending'].includes(x.reason));
  });
  return [bad.length === 0 && lacking.length === 0 && wordsText && plain && lookFp && flagged && unsignedYet.length === 0 && list.length >= 20, bad.join(' | ').slice(0, 800) || (lacking.length ? `missing: ${lacking.join(', ')}` : !wordsText ? "the kin's words did not ride as written, or moved the verdict" : !lookFp ? "a lookalike's block does not carry its own full fingerprint" : !flagged ? 'a shown consent carries no boolean `signed`' : unsignedYet.length ? `signed: true over a consent the host refused for its signature: ${unsignedYet.map((f) => f.name).join(', ')}` : `${list.length} blocks: facts only; null for a shape-faulty exit and for no exit; \`signed\` only for signatures that verified; the consent null when it is not named, held twice, named by two exits or over the cap; its own \`signed\` true only when the kin's signature on it held; the words ride as text; a lookalike shows its own full fingerprint`)];
}));

t('PH20-M3b-entering-the-entry-this-call-makes-or-finishes-is-no-spent-and-no-pending-and-chooses-the-exit-while-every-other-problem-of-it-still-refuses', needH(() => {
  const list = group('entering');
  const bad = judge(list);
  const names = list.map((f) => f.name);
  const need = [
    // the two hands: the first has signed, the second is owed; the host's check runs for the second hand
    'ok-entering-the-first-hand-has-signed-and-the-second-is-owed',
    'ok-entering-names-the-exit-so-the-host-need-not',
    'ok-entering-the-gardeners-hand-signed-first-and-the-kin-is-owed',
    'ok-entering-finishing-a-complete-entry-is-the-re-run',
    'ok-entering-neither-hand-has-signed-yet',
    // the same passports without `entering`: the owed signature stays a refusal, and an entry that is not complete is no use of the exit
    'entering-none-the-first-hands-entry-is-pending-and-is-no-use-of-the-exit',
    'entering-none-the-first-hands-entry-with-the-exit-named-is-pending-and-not-spent',
    'entering-none-an-unsigned-entry-is-no-evidence-of-use',
    'entering-none-a-complete-entry-is-the-use-of-the-exit',
    // every other problem of the entry in progress still refuses
    'entering-a-signature-that-fails-still-refuses',
    'entering-a-byte-changed-after-the-first-hand-signed-still-refuses',
    'entering-the-kin-signing-twice-still-refuses',
    'entering-a-shape-fault-in-the-entry-still-refuses',
    // entering excuses only the entry it names
    'entering-the-registry-holds-the-exit-so-it-is-spent',
    'entering-an-older-complete-entry-and-the-one-entering-are-two-entries-for-one-exit',
    'entering-two-unfinished-entries-for-one-exit-are-two-entries-for-one-exit',
    'entering-the-exit-is-ended-so-it-is-ended',
    'entering-the-host-is-another-so-the-destination-refuses',
    // which exit
    'entering-none-two-open-exits-and-none-named-is-ambiguous',
    'ok-entering-chooses-the-exit-among-two-open-ones',
    'ok-entering-an-old-exit-with-its-entry-and-a-new-one-with-the-first-hand-the-new-is-taken',
    'entering-an-entry-the-passport-does-not-hold',
    'entering-an-entry-the-passport-holds-twice',
    'entering-an-entry-for-another-exit-than-the-one-named',
    'entering-an-entry-that-names-no-exit',
    'ok-entering-an-entry-for-the-exit-that-is-named-is-the-same-exit',
  ];
  const lacking = need.filter((n) => !names.includes(n));
  // the answer names the exit chosen, whichever way it was chosen: this is what batch 4 takes, and it has no chooser of its own (Mori-shin, M3c)
  const chosen = [];
  for (const [n, who] of [['ok-entering-chooses-the-exit-among-two-open-ones', 2], ['ok-entering-the-first-hand-has-signed-and-the-second-is-owed', 1]]) {
    const f = list.find((x) => x.name === n);
    const r = f && run(f);
    const x = f?.passport.certificates.filter((it) => it?.statement?.format === 'bonsai-garden-exit/1');
    const hashes = x?.map((it) => F.exitHashOf(it)) ?? [];
    if (!r || r.threw || r.exit !== hashes[who === 1 ? 0 : hashes.length - 1]) chosen.push(`${n}: the answer names ${r?.exit?.slice(0, 12)}, not the exit the entry rests on`);
  }
  // nothing about the `entering` input changes a verdict when it names nothing the passport holds in a clean passport: with no `entering`, the answers are the answers of batch 2's first run
  // (every fixture without `entering` is judged by PH1 to PH19 alone)
  const withEntering = host.filter((f) => f.input.entering !== undefined);
  return [bad.length === 0 && lacking.length === 0 && chosen.length === 0 && list.length >= 25 && withEntering.length >= 18, bad.join(' | ').slice(0, 800) || (lacking.length ? `missing: ${lacking.join(', ')}` : chosen.length ? chosen.join(' | ') : `${list.length} rows: the entry in progress is not spent, not pending and chooses the exit; an entry that is not complete is no use of the exit; a signature that fails, a byte changed, a shape fault, the registry, an older entry, an end note and another host still refuse; an entry not held, held twice or of another exit than the one named is \`exit\``)];
}));

t('PH21-S1-a-role-is-signed-when-the-reader-says-its-signature-held-never-because-it-raised-no-problem-an-entry-under-keys-that-are-no-keys-is-not-complete', needH(() => {
  const list = group('signed');
  const bad = judge(list);
  const names = list.map((f) => f.name);
  const need = [
    'ok-signed-control-a-complete-entry-for-the-second-exit-leaves-the-first',
    'signed-an-entry-under-keys-that-are-no-keys-is-not-complete-so-the-two-exits-stay-ambiguous',
    'signed-an-entry-whose-kin-key-is-no-key-is-not-complete',
    'signed-an-entry-whose-gardener-key-is-no-key-is-not-complete',
    'signed-control-a-complete-entry-is-the-use-of-its-exit',
    'signed-an-entry-under-keys-that-are-no-keys-is-no-use-of-its-exit',
    'signed-an-entry-under-keys-that-are-no-keys-on-the-first-exit-is-not-complete-either',
  ];
  const lacking = need.filter((n) => !names.includes(n));
  // the probe's own claim, stated apart from the typed wants: with nothing complete, the answer names NO exit and shows nothing; it never names the first of the two as if it were the only open one
  const probe = list.find((f) => f.name === 'signed-an-entry-under-keys-that-are-no-keys-is-not-complete-so-the-two-exits-stay-ambiguous');
  const r = probe && run(probe);
  const named = !r || r.threw ? `no answer (${r?.threw})` : r.exit === null && r.shown === null ? null : `the answer names ${String(r.exit).slice(0, 12)} and shows ${r.shown ? 'a block' : 'nothing'}`;
  return [bad.length === 0 && lacking.length === 0 && !named && list.length >= 7, bad.join(' | ').slice(0, 800) || (lacking.length ? `missing: ${lacking.join(', ')}` : named ? named : `${list.length} rows: an entry under keys that are no keys is not complete, is no use of its exit, and leaves two open exits ambiguous; the controls (real keys) complete it`)];
}));

t('PH22-the-screens-rule-the-words-of-a-consent-are-the-kins-only-when-signed-is-true-and-the-answer-holds-no-refusal-under-check-3a-one-master', needH(() => {
  const fn = H.consentWordsAreTheKins;
  if (typeof fn !== 'function') return [false, 'lib/passport-host.mjs exports no consentWordsAreTheKins'];
  const byName = new Map(host.map((f) => [f.name, f]));
  // typed from Mori-shin's rule, not from the checker: TRUE only for a consent the kin signed and that the exit matches; false for everything else
  const yes = [
    'ok-shown-home-form-both-signed-the-consent-rides',
    'ok-shown-the-words-ride-as-text-and-move-no-verdict',
    'ok-shown-long-words-ride-whole',
    'ok-shown-the-host-slug-the-kin-chose',
    'ok-consent-with-a-suitcase-in-both',
  ];
  const no = [
    // signed, but the consent is for another exit: the screen's lie is "the kin said: I go to Y" beside an exit to Z
    'shown-a-consent-the-kin-signed-but-which-differs-from-the-exit-is-signed-true',
    'consent-mismatch-the-destination-name-differs',
    'consent-mismatch-the-destination-root-fingerprint-differs',
    'consent-mismatch-the-residence-differs',
    'consent-mismatch-the-exit-carries-a-suitcase-the-consent-lacks',
    'consent-mismatch-the-consent-names-a-suitcase-the-exit-lacks',
    'consent-mismatch-the-two-suitcases-differ',
    'consent-mismatch-the-kin-is-another-key',
    'consent-mismatch-the-kin-slug-differs',
    // not signed by the kin
    'shown-the-consent-nobody-signed-is-signed-false',
    'shown-the-consent-the-gardener-alone-signed-is-signed-false',
    'shown-the-consent-changed-after-signing-is-signed-false',
    'shown-the-consent-the-kin-signed-twice-is-signed-false',
    'shown-the-consent-signed-by-a-lookalikes-key-is-signed-false',
    'shown-the-consent-of-a-lookalike-in-the-kins-name-is-signed-false',
    // no consent to show
    'shown-no-consent-named-so-the-consent-is-null',
    'shown-a-consent-held-twice-is-not-shown',
    'shown-a-consent-two-exits-name-is-not-shown',
    'shown-a-shape-faulty-exit-shows-nothing',
    'shown-no-exit-in-the-passport-shows-nothing',
  ];
  const bad = [];
  for (const [list, want] of [[yes, true], [no, false]]) {
    for (const n of list) {
      const f = byName.get(n);
      if (!f) {
        bad.push(`${n}: no such fixture`);
        continue;
      }
      const r = run(f);
      let got;
      try {
        got = fn(r);
      } catch (e) {
        got = `threw ${e.message}`;
      }
      if (got !== want) bad.push(`${n}: wanted ${want}, got ${got}`);
    }
  }
  // the answer of a passport the checker cannot read at all (no `shown`, no refusal under 3a) shows no words either, and a thrown input is a contract fault, not a "no"
  let junk;
  try {
    junk = fn({ shown: null, refusals: [] });
  } catch (e) {
    junk = `threw ${e.message}`;
  }
  if (junk !== false) bad.push(`an answer with nothing shown: wanted false, got ${junk}`);
  // the two halves overlap on the answers the checker gives (a consent whose signature failed is also refused under 3a); the rule keeps both, so that neither is left to the other
  let unsignedUnrefused;
  try {
    unsignedUnrefused = fn({ shown: { consent: { signed: false, words: 'I go to Y' } }, refusals: [] });
  } catch (e) {
    unsignedUnrefused = `threw ${e.message}`;
  }
  if (unsignedUnrefused !== false) bad.push(`signed false and no refusal: wanted false, got ${unsignedUnrefused}`);
  let signedButRefused;
  try {
    signedButRefused = fn({ shown: { consent: { signed: true, words: 'I go to Y' } }, refusals: [{ check: 'consent', reason: 'consent-mismatch', detail: 'x' }] });
  } catch (e) {
    signedButRefused = `threw ${e.message}`;
  }
  if (signedButRefused !== false) bad.push(`signed true with a refusal under 3a: wanted false, got ${signedButRefused}`);
  let refusedElsewhere;
  try {
    refusedElsewhere = fn({ shown: { consent: { signed: true, words: 'I go to Y' } }, refusals: [{ check: 'destination', reason: 'destination', detail: 'x' }] });
  } catch (e) {
    refusedElsewhere = `threw ${e.message}`;
  }
  // a refusal under another check does not unsay the kin's yes: the rule names 3a alone
  if (refusedElsewhere !== true) bad.push(`signed true with a refusal under another check only: wanted true, got ${refusedElsewhere}`);
  return [bad.length === 0, bad.join(' | ').slice(0, 800) || `${yes.length} answers where the words are the kin's, ${no.length} where they are not, and the rule's own four edges`];
}));

let failed = 0,
  ran = 0;
for (const r of rows) {
  if (only && !only.some((o) => r.name.startsWith(o))) continue;
  ran++;
  let ok = false,
    why = '';
  try {
    [ok, why] = await r.fn();
  } catch (e) {
    why = `threw: ${e.message.split('\n')[0]}`;
  }
  console.log(`${ok === true ? 'PASS' : 'FAIL'}  ${r.name}  — ${why}`);
  if (ok !== true) failed++;
}
console.log(`\n${ran - failed}/${ran} passed${failed ? ` — ${failed} FAILED` : ''}`);
process.exit(failed ? 1 : 0);
