#!/usr/bin/env node
// ---
// id: 01M6YADN9VAE5DWZJ0N6KFJ18J
// title: test-passport-host-mutants: each guard of the passport's host checks watched to fail, one planted fault at a time
// type: script
// tended-by: baisai
// created: 2026-11-08
// updated: 2026-11-08
// ---
//
// test-passport-host-mutants.mjs: "a guard is not trusted until it has been watched to fail" (Mori-shin's build order: "a row no mutant can
// break is not a row"). Each mutant is a scratch copy of the three skills (keys, sign, mark) with ONE fault planted in ONE file (an anchor
// in the real file, replaced); test-passport-host.mjs is run against that copy for the rows the mutant names (`--only`), and every row it
// names must go red. An unbroken copy runs first, on every row, as the control: it must be green on all of them, or a red proves nothing.
// An anchor that is not in its file exactly once is refused by name, so a mutant can never go quietly inert when the code is edited.
//
//   node skills/bonsai-garden-keys/test-passport-host-mutants.mjs             the control, then every mutant
//   node skills/bonsai-garden-keys/test-passport-host-mutants.mjs --list      the mutant names
//   node skills/bonsai-garden-keys/test-passport-host-mutants.mjs --anchors   only that every anchor is in its file exactly once (fast)
//   node skills/bonsai-garden-keys/test-passport-host-mutants.mjs --only a,b  just these mutants (the control still runs first)
//
// Nothing here touches the real tree: the copies live in a scratch directory made by this run, and are removed at the end. A mutant that
// makes a request or reads the clock does so only inside the guarded child of PH9, which throws on it; the one request planted points at
// the discard port of this machine.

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
const TESTS = path.join(HERE, 'test-passport-host.mjs');
const HOST = 'bonsai-garden-keys/lib/passport-host.mjs';
const READER = 'bonsai-garden-keys/lib/passport.mjs';

const M = (name, file, from, to, rows) => ({ name, file, from, to, rows });
const MUTANTS = [
  // T4 the destination: this host's own name AND root fingerprint
  M('the-destination-name-is-not-compared', HOST, "s.to?.name !== inp.host.name ||", "false ||", ['PH2']),
  M('the-destination-root-is-not-compared', HOST, "hostRoot === null || s.to?.['root-fingerprint'] !== hostRoot)", "false)", ['PH2']),
  M('the-destination-name-is-compared-loosely', HOST, "s.to?.name !== inp.host.name ||", "String(s.to?.name).normalize('NFC').toLowerCase() !== inp.host.name.normalize('NFC').toLowerCase() ||", ['PH2']),
  // T5 single use
  M('the-registrys-spent-list-is-not-read', HOST, "inp.spent.includes(chosen.hash) || used", "used", ['PH3']),
  M('the-passports-own-entry-is-not-read', HOST, "inp.spent.includes(chosen.hash) || used", "inp.spent.includes(chosen.hash)", ['PH3']),
  M('two-entries-for-one-exit-are-not-refused', HOST, "if ([...count.values()].some((n) => n > 1)) refuse(", "if (false) refuse(", ['PH3']),
  M('exit-twice-is-only-judged-for-the-exit-entered', HOST, "[...count.values()].some((n) => n > 1)", "(count.get(chosen.hash) ?? 0) > 1", ['PH3']),
  M('the-named-exit-held-twice-takes-the-first', HOST, "if (same.length === 1) return { chosen: same[0], entering };", "if (same.length >= 1) return { chosen: same[0], entering };", ['PH3']),
  M('of-many-open-exits-the-first-is-taken', HOST, "if (open.length === 1) return { chosen: open[0], entering };", "if (open.length >= 1) return { chosen: open[0], entering };", ['PH3']),
  // T7 ended: the four signers, and the notes that end nothing
  M('a-note-that-fails-still-ends', HOST, "if (signed && !early) for (const t of targets)", "if (!early) for (const t of targets)", ['PH4']),
  M('the-entrys-signers-do-not-end', HOST, "...entries.map((e) => ({ st: e.value.statement, roles: signedRoles(e.value, e.index, read) })),", "", ['PH4']),
  M('the-end-signers-fingerprint-is-not-compared', HOST, "candidates.find((c) => c.fingerprint === row.fingerprint)", "candidates.find(() => true)", ['PH4']),
  M('an-end-before-the-stamp-ends-it', HOST, "const early = typeof xs.date === 'string' && note.statement.date < xs.date;", "const early = false;", ['PH4']),
  M('an-end-notes-signature-is-not-verified', HOST, "else if (!keyHolds(who['public-key'], bytes, row.signature)) no(RR.SIGNATURE,", "else if (false) no(RR.SIGNATURE,", ['PH4']),
  M('an-unsigned-end-note-is-silent', HOST, "if (!note.signatures.length) no(RR.PENDING,", "if (false) no(RR.PENDING,", ['PH4']),
  M('the-ended-check-is-not-made', HOST, "if (ended.ended.some((e) => e.index === chosen.index)) refuse(", "if (false) refuse(", ['PH5']),
  M('an-end-note-for-another-exit-ends-this-one', HOST, "const targets = exits.filter((x) => x.hash === note.statement.exit);", "const targets = exits;", ['PH1', 'PH4']),
  M('an-end-notes-shape-is-not-read', HOST, "const shape = noteShape(note, where);", "const shape = [];", ['PH4']),
  M('the-end-bytes-carry-the-format-in-the-body', HOST, "const bytes = statementBytes(STAMP_END_FORMAT, bodyOf(note.statement));", "const bytes = statementBytes(STAMP_END_FORMAT, note.statement);", ['PH4', 'PH16']),
  M('the-end-key-is-not-shape-checked', HOST, "if ('key' in s && !isHex(s.key, HEX32)) no(", "if (false) no(", ['PH4']),
  M('an-end-key-of-nobody-stops-the-end', HOST, "const xs = targets[0].value.statement;", "const xs = targets[0].value.statement;\n    if ('key' in note.statement && ![xs.kin, xs.gardener].some((p) => p?.fingerprint === note.statement.key)) continue;", ['PH4', 'PH5']),
  M('an-end-notes-date-is-not-checked', HOST, "if (!isRealDay(s.date)) no(`${where}.statement.date is not a real YYYY-MM-DD day`);\n  if (!Array.isArray(note.signatures))", "if (!Array.isArray(note.signatures))", ['PH4']),
  // T6 the anchors: a pin, the published keys, and a finding that is never a refusal
  M('a-pin-of-another-root-is-anchored-by-pin', HOST, "if (inp.pinnedRoot !== root) {", "if (false) {", ['PH6']),
  M('a-pin-mismatch-is-no-refusal', HOST, "no(REASONS.PIN_MISMATCH, `the pin names root", "void (`the pin names root", ['PH6']),
  M('an-origin-pin-mismatch-is-no-refusal', HOST, "no(REASONS.PIN_MISMATCH, `the pin for ${e.slug}", "void (`the pin for ${e.slug}", ['PH6', 'PH18']),
  M('a-mix-of-pin-and-published-is-anchored-by-pin', HOST, "if (state.every((x) => x.pinned)) return", "if (state.some((x) => x.pinned)) return", ['PH6']),
  M('a-mix-of-published-and-nothing-is-published', HOST, "if (state.every((x) => x.published)) return", "if (state.some((x) => x.published)) return", ['PH6']),
  M('a-relay-answer-for-an-origin-exit-is-taken', HOST, "if (inp.relay !== undefined) no(REASONS.RELAY_FOR_ORIGIN,", "if (false) no(REASONS.RELAY_FOR_ORIGIN,", ['PH6']),
  M('no-pin-given-is-a-pin-mismatch', HOST, "if (inp.pinnedRoot === undefined) return { word: ANCHORS.none,", "if (false) return { word: ANCHORS.none,", ['PH1', 'PH6']),
  M('not-anchored-is-a-refusal', HOST, "for (const r of anchor.refusals) refuse('anchor', r.reason, r.detail);", "for (const r of anchor.refusals) refuse('anchor', r.reason, r.detail);\n  if (anchor.word === ANCHORS.none) refuse('anchor', 'not-anchored', 'a finding made into a refusal');", ['PH1', 'PH6']),
  M('the-anchor-word-says-valid', HOST, "published: 'anchored by the published keys',", "published: 'valid by the published keys',", ['PH0', 'PH8']),
  M('the-lab-preview-flag-is-never-set', HOST, "vouch?.value?.body?.['lab-preview'] === true : null;", "false : null;", ['PH1']),
  // the relay leg is batch 6: a relay answer for a home-form exit is a named throw
  M('a-relay-answer-for-a-home-exit-is-ignored', HOST, "if (inp.relay !== undefined) throw new RelayLegNotBuilt();", "if (false) throw new RelayLegNotBuilt();", ['PH12']),
  M('the-relay-error-is-a-type-error', HOST, "this.name = 'RelayLegNotBuilt';", "this.name = 'TypeError';", ['PH12']),
  // §3.3 the order of the checks, and the check each reason sits under
  M('the-checks-run-in-another-order', HOST, "['format-and-shape', 'vouch', 'signature', 'consent', 'destination', 'single-use', 'ended', 'anchor']", "['format-and-shape', 'vouch', 'signature', 'consent', 'single-use', 'destination', 'ended', 'anchor']", ['PH0', 'PH7']),
  M('a-pending-exit-is-a-shape-fault', HOST, "if (p.kind !== 'vouch' && SIGNING.has(p.reason)) return 'signature';", "if (p.kind !== 'vouch' && SIGNING.has(p.reason)) return 'format-and-shape';", ['PH7']),
  M('a-vouch-fault-is-a-signature-fault', HOST, "if (p.reason === RR.VOUCH) return 'vouch';", "if (p.reason === RR.VOUCH) return 'signature';", ['PH7']),
  M('a-vouchs-own-signature-is-check-three', HOST, "if (p.kind === 'vouch' && VOUCH_OWN.has(p.reason)) return 'vouch';", "if (false) return 'vouch';", ['PH7']),
  M('a-consent-shape-fault-is-a-consent-refusal', HOST, "for (const p of c.shape) refuse('format-and-shape', p.reason, p.detail, c.index);", "for (const p of c.shape) refuse('consent', p.reason, p.detail, c.index);", ['PH17']),
  M('the-named-consents-fault-is-check-three', HOST, "for (const p of judged) refuse('consent', p.reason, p.detail);", "for (const p of judged) refuse('signature', p.reason, p.detail);", ['PH17']),
  // T17 the kin's yes (check 3a)
  M('no-consent-named-is-taken', HOST, "if (!('consent' in s)) refuse('consent', REASONS.CONSENT,", "if (false) refuse('consent', REASONS.CONSENT,", ['PH17']),
  M('a-consent-the-passport-lacks-is-taken', HOST, "refuse('consent', REASONS.CONSENT, `the exit names consent", "void (`the exit names consent", ['PH17']),
  M('a-consent-held-twice-is-judged-once', HOST, "else if (held.length > 1) refuse('consent', REASONS.CONSENT,", "else if (held.length > 1) void (", ['PH17']),
  M('the-consent-needs-no-kin-signature', HOST, "if (!kinGave) no(RR.PENDING,", "if (false) no(RR.PENDING,", ['PH17']),
  M('the-gardeners-hand-gives-the-consent', HOST, "if (row.by !== 'kin') {", "if (false) {", ['PH17']),
  M('the-consents-signature-is-not-verified', HOST, "else if (!keyHolds(xk['public-key'], bytes, row.signature)) no(RR.SIGNATURE,", "else if (false) no(RR.SIGNATURE,", ['PH17']),
  M('the-consents-fingerprint-is-not-compared', HOST, "if (row.fingerprint !== xk?.fingerprint) no(RR.SIGNATURE,", "if (false) no(RR.SIGNATURE,", ['PH17']),
  M('the-kin-may-sign-the-consent-twice', HOST, "if (kinGave) {", "if (false) {", ['PH17']),
  M('the-consents-destination-name-is-not-compared', HOST, "if (c.to?.name !== xs.to?.name) differs.push('to.name');", ";", ['PH17']),
  M('the-consents-destination-root-is-not-compared', HOST, "if (c.to?.['root-fingerprint'] !== xs.to?.['root-fingerprint']) differs.push('to.root-fingerprint');", ";", ['PH17']),
  M('the-consents-residence-is-not-compared', HOST, "if (c.residence !== xs.residence) differs.push('residence');", ";", ['PH17']),
  M('the-consents-suitcase-is-not-compared', HOST, "if (c.suitcase !== xs.suitcase) differs.push('suitcase');", ";", ['PH17']),
  M('the-consents-kin-is-only-the-slug', HOST, "for (const f of ENTITY_FIELDS) if (ck[f] !== xk?.[f]) differs.push(", "for (const f of ['slug']) if (ck[f] !== xk?.[f]) differs.push(", ['PH17', 'PH18']),
  M('a-shape-faulty-consent-is-judged-on', HOST, "else if (!held[0].shape.length) {", "else {", ['PH17']),
  M('a-consents-shape-fault-is-silent', HOST, "for (const c of consents) for (const p of c.shape) refuse(", "for (const c of []) for (const p of c.shape) refuse(", ['PH17']),
  M('a-host-slug-may-be-the-kins-own', HOST, "else if (isObj(s.kin) && s['host-slug'] === s.kin.slug) no(", "else if (false) no(", ['PH17']),
  M('the-words-may-be-any-length', HOST, "|| [...s.words].length < 1 || [...s.words].length > 2000) no(", ") no(", ['PH17']),
  M('the-words-are-counted-in-utf-16-units', HOST, "[...s.words].length > 2000", "s.words.length > 2000", ['PH17']),
  M('a-consents-account-is-not-checked', HOST, "if (!isHex(s.account, HEX64)) no(", "if (false) no(", ['PH17']),
  M('a-consents-date-is-not-checked', HOST, "if (!isRealDay(s.date)) no(`${where}.statement.date is not a real YYYY-MM-DD day`);\n  if (!Array.isArray(item.signatures))", "if (!Array.isArray(item.signatures))", ['PH17']),
  M('a-consents-residence-word-is-not-checked', HOST, "if (!RESIDENCES.includes(s.residence)) no(`${where}.statement.residence", "if (false) no(`${where}.statement.residence", ['PH17']),
  M('a-consents-suitcase-is-not-checked', HOST, "if ('suitcase' in s && !isHex(s.suitcase, HEX64)) no(", "if (false) no(", ['PH17']),
  M('the-consent-bytes-carry-the-format-in-the-body', HOST, "const bytes = statementBytes(CONSENT_FORMAT, bodyOf(c));", "const bytes = statementBytes(CONSENT_FORMAT, c);", ['PH16', 'PH17']),
  // what a screen is shown (decision E)
  M('signed-lists-the-roles-present-not-the-roles-verified', HOST, "return ['kin', 'gardener'].filter((role) => read.held.some((h) => h.item === index && h.by === role));", "return ['kin', 'gardener'].filter((role) => Array.isArray(item?.signatures) && item.signatures.some((r) => isObj(r) && r.by === role));", ['PH19', 'PH21']),
  // S1 (Mori-shin, 09.11.26): the old inference, "no problem was raised for the role", planted back: it passes every row but the one for a key that is no key
  M('signed-is-the-absence-of-a-problem-not-a-signature-that-held', HOST, "return ['kin', 'gardener'].filter((role) => read.held.some((h) => h.item === index && h.by === role));", "return ['kin', 'gardener'].filter((role) => Array.isArray(item?.signatures) && item.signatures.some((r) => isObj(r) && r.by === role) && !read.problems.some((p) => p.item === index && p.by === role && (p.reason === RR.SIGNATURE || p.reason === RR.ROLE)));", ['PH21']),
  M('signed-reads-the-list-of-another-item', HOST, "read.held.some((h) => h.item === index && h.by === role)", "read.held.some((h) => h.by === role)", ['PH21']),
  // the screen's rule for a consent's words (Mori-shin, 09.11.26, spec 3.7)
  M('the-words-are-the-kins-though-check-3a-refused', HOST, "return isObj(c) && c.signed === true && !answer.refusals.some((x) => x?.check === 'consent');", "return isObj(c) && c.signed === true;", ['PH22']),
  M('the-words-are-the-kins-though-the-kin-did-not-sign', HOST, "return isObj(c) && c.signed === true && !answer.refusals.some((x) => x?.check === 'consent');", "return isObj(c) && !answer.refusals.some((x) => x?.check === 'consent');", ['PH22']),
  M('any-refusal-at-all-unsays-the-kins-yes', HOST, "return isObj(c) && c.signed === true && !answer.refusals.some((x) => x?.check === 'consent');", "return isObj(c) && c.signed === true && !answer.refusals.length;", ['PH22']),
  M('with-no-consent-shown-the-words-are-the-kins', HOST, "return isObj(c) && c.signed === true && !answer.refusals.some((x) => x?.check === 'consent');", "return !isObj(c) || (c.signed === true && !answer.refusals.some((x) => x?.check === 'consent'));", ['PH22']),
  M('the-rule-takes-a-refusal-of-the-signature-check-for-3a', HOST, "return isObj(c) && c.signed === true && !answer.refusals.some((x) => x?.check === 'consent');", "return isObj(c) && c.signed === true && !answer.refusals.some((x) => x?.check === 'signature');", ['PH22']),
  M('a-shape-faulty-exit-is-shown', HOST, "if (clean && form) {", "if (form) {", ['PH19']),
  M('a-consent-held-twice-is-shown', HOST, "const c = named.length === 1 && !named[0].shape.length && !reused ? named[0].value.statement : null;", "const c = named.length >= 1 ? named[0].value.statement : null;", ['PH19']),
  M('what-is-shown-carries-a-verdict', HOST, "signed: signedRoles(item, chosen.index, read),", "signed: signedRoles(item, chosen.index, read),\n      ok: true,", ['PH8']),
  M('the-fingerprint-shown-is-short', HOST, "const who = (e) => ({ slug: e.slug, id: e.id, fingerprint: e.fingerprint });", "const who = (e) => ({ slug: e.slug, id: e.id, fingerprint: e.fingerprint.slice(0, 12) });", ['PH19']),
  M('the-words-shown-are-cut', HOST, "signed: !judged.some((p) => SIGNING.has(p.reason)), words: c.words }", "signed: !judged.some((p) => SIGNING.has(p.reason)), words: c.words.slice(0, 100) }", ['PH19']),
  M('no-root-is-shown-as-empty', HOST, "'root-fingerprint': s.from['root-fingerprint'] ?? null", "'root-fingerprint': s.from['root-fingerprint'] ?? ''", ['PH19']),
  M('no-host-slug-is-shown-as-empty', HOST, "'host-slug': c['host-slug'] ?? null, signed:", "'host-slug': c['host-slug'] ?? '', signed:", ['PH19']),
  M('signed-lists-the-gardener-first', HOST, "return ['kin', 'gardener'].filter(", "return ['gardener', 'kin'].filter(", ['PH19']),
  M('a-refused-exit-shows-nothing', HOST, "labPreview, shown });", "labPreview, shown: checks.some((c) => c.refusals.length) ? null : shown });", ['PH19']),
  M('the-reader-tags-no-item', READER, "const tag = (ps) => ps.map((p) => ({ ...p, item: index, kind }));", "const tag = (ps) => ps.map((p) => ({ ...p, kind }));", ['PH19']),
  M('the-reader-tags-no-kind', READER, "const tag = (ps) => ps.map((p) => ({ ...p, item: index, kind }));", "const tag = (ps) => ps.map((p) => ({ ...p, item: index }));", ['PH7']),
  // M1 (Mori-shin, 08.11.26): an end note's authority comes from roles whose own signature verified
  M('the-exits-roles-are-not-held-to-their-signature', HOST, "{ st: xs, roles: signedRoles(targets[0].value, targets[0].index, read) },", "{ st: xs, roles: ['kin', 'gardener'] },", ['PH4', 'PH5']),
  M('the-entrys-roles-are-not-held-to-their-signature', HOST, "roles: signedRoles(e.value, e.index, read) })),", "roles: ['kin', 'gardener'] })),", ['PH4', 'PH5']),
  M('the-end-signers-role-is-not-compared-to-the-roles-that-verified', HOST, "speakers.filter((sp) => sp.roles.includes(row.by)).map(", "speakers.map(", ['PH4', 'PH5']),
  // M2: what a screen is told of the consent says whether the kin's signature on it verified
  M('the-shown-consent-carries-no-signed-flag', HOST, "signed: !judged.some((p) => SIGNING.has(p.reason)), words: c.words }", "words: c.words }", ['PH19']),
  M('the-shown-consent-is-always-signed', HOST, "!judged.some((p) => SIGNING.has(p.reason))", "true", ['PH19']),
  M('the-shown-consent-is-signed-though-the-kin-is-pending', HOST, "!judged.some((p) => SIGNING.has(p.reason))", "!judged.some((p) => p.reason === RR.SIGNATURE || p.reason === RR.ROLE)", ['PH19']),
  M('the-shown-consent-is-signed-though-the-kin-signed-twice', HOST, "!judged.some((p) => SIGNING.has(p.reason))", "!judged.some((p) => p.reason === RR.SIGNATURE || p.reason === RR.PENDING)", ['PH19']),
  M('the-shown-consent-is-signed-though-the-signature-fails', HOST, "!judged.some((p) => SIGNING.has(p.reason))", "!judged.some((p) => p.reason === RR.ROLE || p.reason === RR.PENDING)", ['PH19']),
  M('the-shown-consent-is-unsigned-for-any-fault-of-it', HOST, "!judged.some((p) => SIGNING.has(p.reason))", "judged.length === 0", ['PH19']),
  // R1: one yes, one crossing
  M('one-yes-may-cross-twice', HOST, "if (reused) refuse('consent', REASONS.CONSENT,", "if (false) refuse('consent', REASONS.CONSENT,", ['PH17']),
  M('an-exit-counts-as-reusing-its-own-yes', HOST, "e.index !== chosen.index && isObj(e.value?.statement)", "isObj(e.value?.statement)", ['PH1', 'PH17']),
  M('a-reused-consent-is-shown', HOST, "&& !reused ? named[0].value.statement : null;", "? named[0].value.statement : null;", ['PH19']),
  M('a-yes-is-reused-only-by-a-later-exit', HOST, "e.index !== chosen.index && isObj(e.value?.statement)", "e.index > chosen.index && isObj(e.value?.statement)", ['PH17']),
  M('a-yes-is-reused-only-by-an-earlier-exit', HOST, "e.index !== chosen.index && isObj(e.value?.statement)", "e.index < chosen.index && isObj(e.value?.statement)", ['PH17']),
  // M3b (Mori-shin, 08.11.26): `entering`, the entry this call is making or finishing
  M('the-entry-entering-counts-as-spent', HOST, "e !== picked.entering && e.value?.statement?.exit === chosen.hash", "e.value?.statement?.exit === chosen.hash", ['PH20']),
  M('an-entry-not-complete-counts-as-spent', HOST, "e.value?.statement?.exit === chosen.hash && completeEntry(e, read));", "e.value?.statement?.exit === chosen.hash);", ['PH20']),
  M('an-entry-signed-by-one-hand-is-complete', HOST, "signedRoles(e.value, e.index, read).length === 2", "signedRoles(e.value, e.index, read).length >= 1", ['PH20', 'PH21']),
  M('an-entry-not-complete-closes-its-exit', HOST, "read.entries.filter((e) => completeEntry(e, read)).map(", "read.entries.map(", ['PH20']),
  M('the-owed-signature-of-the-entry-entering-still-refuses', HOST, "if (!(owed !== null && p.item === owed && p.reason === RR.PENDING)) refuse(", "if (true) refuse(", ['PH20']),
  M('every-problem-of-the-entry-entering-is-dropped', HOST, "!(owed !== null && p.item === owed && p.reason === RR.PENDING)", "!(owed !== null && p.item === owed)", ['PH20']),
  M('every-owed-signature-is-dropped-when-an-entry-is-entering', HOST, "!(owed !== null && p.item === owed && p.reason === RR.PENDING)", "!(owed !== null && p.reason === RR.PENDING)", ['PH20']),
  M('the-entry-entering-does-not-choose-the-exit', HOST, "    want = named;", "    void named;", ['PH20']),
  M('an-entry-entering-that-the-passport-holds-twice-is-taken', HOST, "if (held.length !== 1) return { why:", "if (held.length < 1) return { why:", ['PH20']),
  M('an-entry-entering-that-the-passport-lacks-is-taken', HOST, "if (held.length !== 1) return { why:", "if (held.length > 1) return { why:", ['PH20']),
  M('an-entry-entering-for-another-exit-than-the-named-is-taken', HOST, "if (want !== undefined && want !== named) return { why:", "if (false) return { why:", ['PH20']),
  M('an-entry-entering-that-names-no-exit-is-taken', HOST, "if (!isHex(named, HEX64)) return { why:", "if (false) return { why:", ['PH20']),
  M('the-entry-entering-is-found-by-place-not-by-hash', HOST, "hashOf(entryHash, e.value) === inp.entering", "true", ['PH20']),
  M('exit-twice-does-not-count-the-entry-entering', HOST, "const entries = read.entries.map((e) => e.value?.statement?.exit)", "const entries = read.entries.filter((e) => e !== picked.entering).map((e) => e.value?.statement?.exit)", ['PH20']),
  M('a-malformed-entering-is-taken', HOST, "if (entering !== undefined && !isHex(entering, HEX64)) bad(", "if (false) bad(", ['PH12']),
  // the inputs are a contract
  M('a-malformed-host-is-taken', HOST, "if (!isObj(host) || typeof host.name !== 'string' || host.name.length < 1) bad(", "if (!isObj(host)) bad(", ['PH12']),
  M('a-malformed-spent-hash-is-taken', HOST, "spent.some((h) => !isHex(h, HEX64))", "false", ['PH12']),
  M('a-malformed-exit-hash-is-taken', HOST, "if (exit !== undefined && !isHex(exit, HEX64)) bad(", "if (false) bad(", ['PH12']),
  M('a-malformed-pin-is-taken', HOST, "if (pinnedRoot !== undefined && !isHex(pinnedRoot, HEX32)) bad(", "if (false) bad(", ['PH12']),
  M('a-published-key-that-is-not-its-fingerprint-is-taken', HOST, "|| fingerprintOf(k['public-key']) !== k.fingerprint) bad(", ") bad(", ['PH12']),
  M('a-malformed-relay-answer-is-taken', HOST, "if (relay !== undefined && (!isObj(relay) || typeof relay.relayed !== 'boolean')) bad(", "if (false) bad(", ['PH12']),
  M('a-malformed-passport-is-read-on', HOST, "if (!isObj(passport) || passport.format !== FORMATS.passport) {", "if (false) {", ['PH12']),
  // P2 the registry and the exit agree on the residence
  M('the-residence-is-not-compared', HOST, "else if (hit[0].value.statement?.residence !== carriedFrom.residence) no(", "else if (false) no(", ['PH13']),
  M('a-wrong-residence-word-in-the-registry-is-taken', HOST, "else if (!RESIDENCES.includes(carriedFrom.residence)) no(", "else if (false) no(", ['PH13']),
  M('an-exit-the-passport-lacks-is-read-on', HOST, "if (hit.length !== 1) no(", "if (hit.length > 1) no(", ['PH13']),
  M('the-exit-is-found-by-place-not-by-hash', HOST, "const hit = read.exits.filter((x) => hashOf(exitHash, x.value) === carriedFrom.exit);", "const hit = read.exits.slice(0, 1);", ['PH13']),
  // T3 and T12: the checks read no clock, ask no one, hold no salt
  M('the-checker-reads-the-clock', HOST, "const read = readPassport(passport);\n  ran('format-and-shape');", "const read = readPassport(passport);\n  void Date.now();\n  ran('format-and-shape');", ['PH9', 'PH11']),
  M('the-checker-reaches-for-a-salt', HOST, "import crypto from 'node:crypto';", "import crypto from 'node:crypto';\nimport { rootSalt } from './garden.mjs';", ['PH11']),
  M('the-checker-reads-the-environment', HOST, "const inp = inputOf(input);", "const inp = inputOf(input);\n  void process.env.HOME;", ['PH11']),
  M('the-checker-opens-a-socket', HOST, "import crypto from 'node:crypto';", "import crypto from 'node:crypto';\nimport net from 'node:net';", ['PH11']),
  M('the-checker-makes-a-request', HOST, "const inp = inputOf(input);", "const inp = inputOf(input);\n  void fetch('http://127.0.0.1:9/');", ['PH9', 'PH11']),
];

if (process.argv[2] === '--list') {
  for (const m of MUTANTS) console.log(m.name);
  process.exit(0);
}
const onlyNames = process.argv[2] === '--only' ? process.argv[3].split(',') : null;
if (onlyNames) {
  const known = new Set(MUTANTS.map((m) => m.name));
  const unknown = onlyNames.filter((n) => !known.has(n));
  if (unknown.length) {
    console.log(`FAIL  no such mutant: ${unknown.join(', ')}`);
    process.exit(1);
  }
}

const occurrences = (text, piece) => text.split(piece).length - 1;

if (process.argv[2] === '--anchors') {
  let bad = 0;
  for (const m of MUTANTS) {
    const n = occurrences(fs.readFileSync(path.join(SKILLS, m.file), 'utf8'), m.from);
    if (n !== 1) {
      bad++;
      console.log(`FAIL  ${m.name}: its anchor is in ${m.file} ${n} times`);
    }
  }
  const names = MUTANTS.map((m) => m.name);
  if (new Set(names).size !== names.length) {
    bad++;
    console.log('FAIL  two mutants share a name');
  }
  console.log(bad ? `${bad} anchor(s) not found exactly once` : `all ${MUTANTS.length} anchors found exactly once`);
  process.exit(bad ? 1 : 0);
}

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'passport-host-mutants-'));
const copy = (name) => {
  const dir = path.join(TMP, name);
  for (const s of ['bonsai-garden-keys', 'bonsai-garden-sign', 'bonsai-garden-mark'])
    fs.cpSync(path.join(SKILLS, s), path.join(dir, s), { recursive: true, filter: (p) => !p.includes('node_modules') });
  return dir;
};
const run = (dir, rows) => {
  const args = rows ? [TESTS, '--only', rows.join(',')] : [TESTS];
  const r = spawnSync(process.execPath, args, { encoding: 'utf8', env: { ...process.env, PASSPORT_TEST_SKILLS: dir }, timeout: 600000 });
  const seen = {};
  for (const line of (r.stdout || '').split('\n')) {
    const m = /^(PASS|FAIL)\s+(PH\d+)\b/.exec(line);
    if (m) seen[m[2]] = m[1];
  }
  return { rows: seen, status: r.status, stderr: r.stderr };
};

let failed = 0;
const say = (ok, text) => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${text}`);
};

// the control first: an unbroken copy must be green on every row, or a red below proves nothing
const control = run(copy('control'));
const every = Object.keys(control.rows);
const red = every.filter((k) => control.rows[k] !== 'PASS');
say(control.status === 0 && every.length >= 20 && !red.length, `control: an unbroken copy is green on all ${every.length} rows${red.length ? ` (red: ${red.join(', ')})` : ''}${control.status === 0 ? '' : ` (exit status ${control.status}${control.stderr ? `: ${control.stderr.slice(0, 200)}` : ''})`}`);
fs.rmSync(path.join(TMP, 'control'), { recursive: true, force: true });

for (const m of onlyNames ? MUTANTS.filter((x) => onlyNames.includes(x.name)) : MUTANTS) {
  const real = path.join(SKILLS, m.file);
  const source = fs.readFileSync(real, 'utf8');
  const n = occurrences(source, m.from);
  if (n !== 1) {
    say(false, `${m.name}: its anchor is in ${m.file} ${n} times, not once: the mutant would be inert or wrong, so it is refused`);
    continue;
  }
  const dir = copy(m.name);
  fs.writeFileSync(path.join(dir, m.file), source.replace(m.from, () => m.to));
  const r = run(dir, m.rows);
  const still = m.rows.filter((row) => r.rows[row] !== 'FAIL');
  say(!still.length, `${m.name}: ${m.rows.join(', ')} red${still.length ? `, but ${still.map((x) => `${x} stayed ${r.rows[x] || 'unread'}`).join(', ')}` : ''}`);
  fs.rmSync(dir, { recursive: true, force: true });
}

fs.rmSync(TMP, { recursive: true, force: true });
console.log(`\n${failed ? `${failed} guard(s) NOT watched to fail` : `all ${MUTANTS.length} planted faults caught, the control green`}`);
process.exit(failed ? 1 : 0);
