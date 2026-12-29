#!/usr/bin/env node
// ---
// id: 01M6YB14QD7G3A6BJXKWHNVR3J
// title: test-passport-enter-mutants: each guard of the passport's enter watched to fail, one planted fault at a time
// type: script
// tended-by: baisai
// created: 2026-11-08
// updated: 2026-11-08
// ---
//
// test-passport-enter-mutants.mjs: "a row no mutant can break is not a row" (Mori-shin's build order). The same method as test-passport-mutants.mjs: a scratch
// copy of the three skills with ONE fault planted in ONE file (an anchor in the real file, replaced), test-passport-enter.mjs run against it, and every row the
// mutant names must go red. The control (an unbroken copy) runs first and must be green on every row. An anchor not in its file exactly once is refused by name.
//
//   node skills/bonsai-garden-keys/test-passport-enter-mutants.mjs [--list | --anchors | --only a,b]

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
const TESTS = path.join(HERE, 'test-passport-enter.mjs');
const ENTER = 'bonsai-garden-keys/lib/passport-enter.mjs';
const KEYS = 'bonsai-garden-keys/bin/keys.mjs';

const M = (name, file, from, to, rows) => ({ name, file, edits: Array.isArray(from) ? from.map((f, i) => [f, to[i]]) : [[from, to]], rows });
const MUTANTS = [
  // the host's own checks and what they are handed
  M('the-hosts-checks-are-not-heard', ENTER, 'problems.push(...(checked.problems ?? []));', '', ['PE2']),
  M('the-pending-of-the-hosts-checks-is-dropped', ENTER, 'problems.push(...(checked.problems ?? []));', 'problems.push(...(checked.problems ?? []).filter((p) => p.reason !== R.PENDING));', ['PE21']),
  M('the-anchor-word-is-dropped', ENTER, 'out.anchor = checked.anchor ?? null;', 'out.anchor = null;', ['PE13']),
  M('the-checks-get-no-spent-list', ENTER, 'spent: spentOf(host.registry, input.kin?.slug ?? null),', 'spent: [],', ['PE19']),
  M('the-checks-get-no-anchors', ENTER, 'anchors: input.anchors ?? {},', 'anchors: {},', ['PE19']),
  M('the-checks-are-never-told-the-exit', ENTER, '...(input.exit ? { exit: input.exit } : {}),', '', ['PE19']),
  M('the-checks-get-the-hosts-name-as-the-homes', ENTER, "host: { name: host.name, 'root-fingerprint': host.root?.fingerprint ?? null },", "host: { name: host.namespace, 'root-fingerprint': host.root?.fingerprint ?? null },", ['PE19']),
  M('a-link-alone-is-spent', ENTER, "flatMap((r) => [r?.['carried-from']?.exit, slug !== null && r?.slug === slug ? null : r?.incoming?.exit])", "flatMap((r) => [r?.['carried-from']?.exit])", ['PE19', 'PE20']),
  M('a-row-s-own-mark-is-spent-against-it', ENTER, "slug !== null && r?.slug === slug ? null : r?.incoming?.exit", "r?.incoming?.exit", ['PE19', 'PE20']),
  M('the-mark-is-made-against-no-registry', ENTER, "if (spentOf(registry, row?.slug ?? null).includes(exit)) throw", "if (false) throw", ['PE20']),
  M('the-finish-does-not-ask-the-registry', ENTER, "if (spentOf(registry, row.slug).includes(row.incoming.exit)) throw", "if (false) throw", ['PE20']),
  M('the-finish-does-not-ask-the-hosts-checks', ENTER, "if (again.problems?.length) throw", "if (false) throw", ['PE20']),
  M('the-finish-does-not-hand-the-exit-to-the-checks', ENTER, "anchors, exit: row.incoming.exit, ...(entering", "anchors, ...(entering", ['PE20']),
  M('the-finish-takes-an-entry-for-another-host', ENTER, "if (e && e.value.statement.host?.['root-fingerprint'] !== host.root.fingerprint) throw", "if (false) throw", ['PE20']),
  M('incoming-and-carried-from-may-share-a-row', ENTER, "if (row.incoming) no('the row carries both", "if (false) no('the row carries both", ['PE20']),
  M('the-seals-are-not-copied-attestation', ENTER, "if (pkg?.attestation && typeof pkg.attestationSeal === 'string') files.push", "if (false) files.push", ['PE10', 'PE20']),
  M('the-seals-are-not-copied-lineage', ENTER, "if (pkg?.lineage && typeof pkg.lineageSeal === 'string') files.push", "if (false) files.push", ['PE10', 'PE20']),
  M('a-seal-is-invented', ENTER, "typeof pkg.attestationSeal === 'string') files.push", "true) files.push", ['PE20']),
  M('the-named-exit-is-ignored', ENTER, "const x = exit ? read.exits.find((e) => exitHashOfItem(e.value) === exit) : read.exits.length === 1 ? read.exits[0] : null;", "const x = read.exits.length === 1 ? read.exits[0] : null;", ['PE20']),
  M('the-passport-keeps-the-exits-slug-at-the-host', ENTER, "slug: input.kin.slug, certificates: items", "certificates: items", ['PE23']),
  M('the-passport-is-re-slugged-to-the-home-kin', ENTER, "slug: input.kin.slug, certificates: items", "slug: readPassport(input.passport).exits[0].value.statement.kin.slug, certificates: items", ['PE23']),
  M('the-finish-takes-a-passport-with-the-old-slug', ENTER, "if (passport?.slug !== row.slug) throw", "if (false) throw", ['PE23']),
  M('the-gardener-may-sign-with-the-kins-half-missing', 'bonsai-garden-keys/lib/passport.mjs', "return roles.includes('gardener') && !roles.includes('kin') && pending.includes('kin') ?", 'return false ?', ['PE24']),
  M('the-gardener-is-refused-though-the-kin-signed-already', 'bonsai-garden-keys/lib/passport.mjs', "roles.includes('gardener') && !roles.includes('kin') && pending.includes('kin')", "roles.includes('gardener') && !roles.includes('kin')", ['PE24']),
  M('a-held-lineage-is-said-attested', ENTER, "if (how === 'held') return out('present, held (pot-ok)', d);", "if (how === 'held') return out('attested', d);", ['PE13']),
  M('a-held-lineage-is-said-not-checked', ENTER, "if (how === 'held') return out('present, held (pot-ok)', d);", '', ['PE13']),
  M('attested-needs-no-seal-in-hand', ENTER, "if (how === 'verified') return typeof pkg.attestationSeal === 'string' ?", "if (how === 'verified') return true ?", ['PE13']),
  M('an-unreadable-record-is-not-said-beside-the-word', ENTER, "const why = (n) => [n, ...(pkg?.unreadable ?? []).map((u) => u.why)].filter(Boolean).join('; ');", "const why = (n) => n ?? '';", ['PE13']),
  M('the-lineage-hash-ignores-the-seals', ENTER, 'pkg?.attestationSeal ?? null, pkg?.lineage ?? null, pkg?.lineageSeal ?? null', 'pkg?.lineage ?? null', ['PE25']),
  M('the-lineage-hash-is-not-printed', ENTER, 'entry: entryHash, lineage: lineageHash(input.package) }', 'entry: entryHash }', ['PE25']),
  M('an-unchecked-attestation-is-said-attested', ENTER, "return out('present, not checked', d ?? 'no check was run');", "return out('attested', d);", ['PE13']),
  M('an-unchecked-attestation-is-said-not-verified', ENTER, "return out('present, not checked', d ?? 'no check was run');", "return out('present, not verified', d ?? 'no check was run');", ['PE13']),
  M('a-verified-lineage-names-no-anchor', ENTER, "? out('attested', d) :", "? out('attested') :", ['PE13']),
  M('enter-kin-first-is-not-held-in-the-library', ENTER, 'if (early) throw new EnterRefusal(R.KIN_FIRST, early);', '', ['PE24', 'PE7']),
  M('the-plan-does-not-name-its-own-entry', ENTER, "...(entering ? { entering } : {}),\n  });\n  const x", "});\n  const x", ['PE22']),
  M('the-plan-strips-nothing-is-undone-it-names-a-wrong-entry', ENTER, "const entering = ownEntering(read, host.root.fingerprint, input.exit ?? null);", "const entering = ownEntering(read, host.root.fingerprint, input.exit ?? null) && '0'.repeat(64);", ['PE22']),
  M('the-plan-ignores-the-hosts-exit', ENTER, "(checked.exit ? chooseExit(read, checked.exit) : null) ?? ", "", ['PE22']),
  M('the-finish-does-not-name-its-own-entry', ENTER, "exit: row.incoming.exit, ...(entering ? { entering } : {}) });", "exit: row.incoming.exit });", ['PE22']),
  M('an-own-entry-is-found-by-any-host-root', ENTER, "e.value?.statement?.host?.['root-fingerprint'] === hostRoot && (!exit", "(!exit", ['PE22']),
  M('a-key-may-be-two-kin-here', ENTER, "r.fingerprint === kin.fingerprint && r.slug !== kin.slug", 'false', ['PE2']),
  M('a-host-with-no-root-throws', ENTER, "if (!host?.root?.fingerprint) {\n    no(R.SHAPE,", "if (false) {\n    no(R.SHAPE,", ['PE20']),
  // which exit
  M('no-exit-is-no-problem', ENTER, 'if (!problems.some((p) => p.reason === R.EXIT)) no(R.EXIT,', 'if (false) no(R.EXIT,', ['PE2']),
  M('several-exits-pick-the-first', ENTER, 'return hashed.length === 1 ? hashed[0] : null;', 'return hashed[0] ?? null;', ['PE2']),
  // the slug
  M('slug-taken-is-not-checked', ENTER, "if ((host.registry ?? []).some((r) => r.slug === kin.slug && !same(r))) no(", 'if (false) no(', ['PE2']),
  M('the-same-slug-under-the-same-key-is-taken', ENTER, "r.slug === kin.slug && !same(r)", 'r.slug === kin.slug', ['PE1']),
  M('slug-taken-reads-the-id-not-the-key', ENTER, 'const same = (r) => r.fingerprint === kin.fingerprint;', 'const same = (r) => r.id === kin.id;', ['PE1']),
  M('a-slug-may-change-without-the-kins-word', ENTER, 'if (kin.slug !== chosen) no(', 'if (false) no(', ['PE2']),
  M('the-consent-host-slug-is-not-read', ENTER, "const chosen = consent?.statement?.['host-slug'] ?? ex.kin.slug;", 'const chosen = ex.kin.slug;', ['PE1', 'PE2']),
  M('the-consent-is-found-by-its-slug-not-its-hash', ENTER, "consentHashOfItem(c) === exitStatement.consent);", 'true);', ['PE2']),
  // the key
  M('a-kept-key-is-told-by-the-fingerprint-only', ENTER, 'KEPT_FIELDS.slice(0, 3).filter', "['fingerprint'].filter", ['PE2']),
  M('fp-attests-is-not-held-to-the-exits', ENTER, "const KEPT_FIELDS = ['id', 'fingerprint', 'public-key', 'fp-attests'];", "const KEPT_FIELDS = ['id', 'fingerprint', 'public-key'];", ['PE2']),
  M('a-kept-key-need-not-be-the-exits-whole', ENTER, 'if (shares.length) for (const k of KEPT_FIELDS) if (kin[k] !== ex.kin[k]) no(', 'if (false) no(', ['PE2']),
  M('every-entry-is-a-key-of-its-own', ENTER, "out.mode = shares.length ? 'kept-key' : 'host-key';", "out.mode = 'host-key';", ['PE1', 'PE13']),
  M('the-entry-names-the-wrong-host', ENTER, "host: { 'root-fingerprint': host.root.fingerprint, namespace: host.namespace },", "host: { 'root-fingerprint': host.root['public-key'], namespace: host.namespace },", ['PE1', 'PE6']),
  M('the-entry-names-another-exit', ENTER, '    exit: x.hash,\n    kin: { ...kin },', '    exit: out.hashes.exit ?? x.value.statement.consent,\n    kin: { ...kin },', ['PE1', 'PE6']),
  M('the-owed-signatures-are-always-both', ENTER, 'out.pending = ROLE_ORDER.filter((r) => !signed.has(r));', 'out.pending = [...ROLE_ORDER];', ['PE7']),
  // the signing
  M('sign-ignores-the-printed-hashes', ENTER, 'if (printed?.[k] !== plan.hashes[k]) throw', 'if (false) throw', ['PE4']),
  M('sign-takes-a-hash-that-is-not-one-of-this-entry', ENTER, 'for (const k of new Set([...Object.keys(plan.hashes), ...Object.keys(printed ?? {})]))', 'for (const k of Object.keys(plan.hashes))', ['PE4']),
  M('sign-takes-an-unprinted-hash', ENTER, 'for (const k of new Set([...Object.keys(plan.hashes), ...Object.keys(printed ?? {})]))', 'for (const k of Object.keys(printed ?? {}))', ['PE4']),
  M('a-seats-shell-may-sign-as-the-host-gardener', ENTER, "if (r === 'gardener' && s && s.hand !== true) throw", 'if (false) throw', ['PE5']),
  M('the-hand-is-any-truthy-thing', ENTER, 's.hand !== true) throw', 's.hand) throw', ['PE5']),
  M('a-signer-of-another-key-is-taken', ENTER, '|| s.fingerprint !== fp)', ')', ['PE5']),
  M('a-kept-key-is-signed-by-the-hosts-kin-key', ENTER, "if (!s || typeof s.sign !== 'function' || s.fingerprint !== fp)", "if (!s || typeof s.sign !== 'function' || (plan.mode === 'host-key' && s.fingerprint !== fp))", ['PE5']),
  M('the-kept-key-refusal-does-not-say-who-signs', ENTER, "(a kept key: the original key signs at this terminal or the entry is not made)", '', ['PE5']),
  M('a-signature-is-not-held-to-its-key', ENTER, ["if (!keyHolds(plan.statement[r]['public-key'], bytes, sig)) throw", 'const after = passportProblems(passport).filter((p) => p.reason !== R.PENDING);'], ['if (false) throw', 'const after = [];'], ['PE5']),
  M('roles-are-ignored-and-both-hands-sign', ENTER, 'const wantRoles = ROLE_ORDER.filter((r) => roles.includes(r));', 'const wantRoles = ROLE_ORDER;', ['PE7']),
  M('a-role-already-signed-signs-again', ENTER, 'if (!plan.pending.includes(r)) continue;', '', ['PE7']),
  M('a-changed-date-is-added-to-the-old-entry', ENTER, "const idx = items.findIndex((i) => i?.statement?.format === FORMATS.entry && entryHashOfItem(i) === plan.hashes.entry);", "const idx = items.findIndex((i) => i?.statement?.format === FORMATS.entry);", ['PE7']),
  M('the-items-before-the-entry-are-rewritten', ENTER, 'const items = structuredClone(input.passport.certificates);', 'const items = structuredClone(input.passport.certificates).reverse();', ['PE6']),
  // the lineage first
  M('the-vouch-is-written-in-the-origin-form-too', ENTER, 'if (ex.vouch) {\n    const v = read.vouches', 'if (true) {\n    const v = read.vouches', ['PE10']),
  M('the-consent-is-not-written', ENTER, "if (c) files.push({ path: `${base}/consent.json`, text: jsonText(c) });", '', ['PE10']),
  M('the-attestation-is-not-byte-for-byte', ENTER, 'text: pkg.attestation });', 'text: pkg.attestation.trim() });', ['PE10']),
  M('the-lineage-is-not-byte-for-byte', ENTER, 'text: pkg.lineage });', 'text: pkg.lineage.trim() });', ['PE10']),
  M('the-note-is-written-when-one-record-is-missing', ENTER, 'if (!pkg?.attestation && !pkg?.lineage) files.push', 'if (!pkg?.attestation || !pkg?.lineage) files.push', ['PE10']),
  M('no-note-is-written-for-a-kin-with-none', ENTER, 'if (!pkg?.attestation && !pkg?.lineage) files.push', 'if (false) files.push', ['PE10']),
  M('a-slug-with-a-mark-is-not-asked-for-records', ENTER, "const named = row?.incoming?.exit ?? row?.['carried-from']?.exit;\n  if (!named) return [];", 'const named = null;\n  if (!named) return [];', ['PE10']),
  M('a-linked-row-is-not-asked-for-records', ENTER, "const named = row?.incoming?.exit ?? row?.['carried-from']?.exit;", 'const named = row?.incoming?.exit;', ['PE10']),
  M('a-slug-with-no-mark-is-asked-for-records', ENTER, 'if (!named) return [];', 'if (!named && false) return [];', ['PE10']),
  M('the-exit-in-the-pot-need-not-be-the-marked-one', ENTER, 'if (exitHashOfItem(x) !== named) no(', 'if (false) no(', ['PE10']),
  M('the-vouch-in-the-pot-need-not-be-the-named-one', ENTER, 'if (!v || vouchHashOfItem(v) !== x.statement.vouch) no(', 'if (false) no(', ['PE10']),
  M('the-vouch-is-not-asked-for', ENTER, 'if (x.statement?.vouch) {\n      const v = parse', 'if (false) {\n      const v = parse', ['PE10']),
  M('the-consent-in-the-pot-need-not-be-the-named-one', ENTER, 'if (!c || consentHashOfItem(c) !== x.statement.consent) no(', 'if (false) no(', ['PE10']),
  M('the-lineage-need-not-be-in-the-pot', ENTER, "if (!['lineage/attestation.md', 'lineage/lineage.md', 'lineage/NOT-ATTESTED.md', 'lineage/NOT-COPIED.md'].some", "if (false && !['lineage/attestation.md', 'lineage/lineage.md', 'lineage/NOT-ATTESTED.md', 'lineage/NOT-COPIED.md'].some", ['PE10']),
  // the link last
  M('a-second-carried-from-is-taken', ENTER, "if (row?.['carried-from']) throw new EnterRefusal(R.CARRIED_TWICE,", 'if (false) throw new EnterRefusal(R.CARRIED_TWICE,', ['PE11']),
  M('carried-from-is-written-before-the-lineage', ENTER, "if (lineage.length || !row?.incoming?.exit) throw", 'if (false) throw', ['PE11']),
  M('carried-from-is-written-with-no-mark', ENTER, '|| !row?.incoming?.exit) throw', ') throw', ['PE11']),
  M('carried-from-is-written-with-no-entry', ENTER, "if (!x || !e || clean.length) throw", "if (!x || clean.length) throw", ['PE11']),
  M('carried-from-is-written-from-a-stamp-that-does-not-read', ENTER, "if (!x || !e || clean.length) throw", "if (!x || !e) throw", ['PE11']),
  M('carried-from-is-written-for-another-kin', ENTER, 'if (ks.fingerprint !== row.fingerprint || ks.slug !== row.slug) throw', 'if (false) throw', ['PE11']),
  M('carried-from-is-written-for-another-key', ENTER, 'if (ks.fingerprint !== row.fingerprint || ks.slug !== row.slug) throw', 'if (ks.slug !== row.slug) throw', ['PE11']),
  M('the-incoming-mark-stays-after-the-link', ENTER, 'const { incoming: _i, ...clear } = row;', 'const clear = row;', ['PE11']),
  M('the-origin-form-link-names-a-root', ENTER, "...(ex.vouch ? { root: ex.from['root-fingerprint'] } : {})", "root: ex.from['root-fingerprint'] ?? ex.from.namespace", ['PE11']),
  M('the-link-names-the-wrong-residence', ENTER, 'residence: ex.residence } } };', "residence: 'both' } } };", ['PE11']),
  M('the-link-names-the-wrong-exit', ENTER, "fingerprint: ex.kin.fingerprint, exit: row.incoming.exit, residence", "fingerprint: ex.kin.fingerprint, exit: ex.consent, residence", ['PE11']),
  M('the-link-names-the-hosts-key-as-the-homes', ENTER, "fingerprint: ex.kin.fingerprint, exit: row.incoming.exit", "fingerprint: row.fingerprint, exit: row.incoming.exit", ['PE11']),
  // certificate verify
  M('a-link-with-no-exit-in-the-passport-passes', ENTER, "if (!x) return [{ reason: R.CARRIED_FROM,", "if (false) return [{ reason: R.CARRIED_FROM,", ['PE12']),
  M('a-link-with-no-entry-passes', ENTER, "if (!e) no('carried-from names an exit that no entry", "if (false) no('carried-from names an exit that no entry", ['PE12']),
  M('a-link-on-a-stamp-that-does-not-verify-passes', ENTER, "for (const p of passportProblems(passport)) no(", "for (const p of []) no(", ['PE12']),
  M('the-links-fingerprint-is-not-held-to-the-exit', ENTER, "if (cf.fingerprint !== ex.kin.fingerprint) no(", 'if (false) no(', ['PE12']),
  M('the-links-residence-is-not-held-to-the-exit', ENTER, "if (cf.residence !== ex.residence) no(", 'if (false) no(', ['PE12']),
  M('the-links-root-is-not-held-to-the-exit', ENTER, "if (ex.vouch ? cf.root !== ex.from['root-fingerprint'] : 'root' in cf) no(", 'if (false) no(', ['PE12']),
  M('the-links-entry-may-be-another-kins', ENTER, "if (e && (e.value.statement.kin.fingerprint !== row.fingerprint || e.value.statement.kin.slug !== row.slug)) no(", 'if (false) no(', ['PE12']),
  M('a-row-without-a-link-is-asked-for-a-stamp', ENTER, 'if (!cf) return [];', 'if (!cf && false) return [];', ['PE12']),
  // the facts of the six lines
  M('shown-says-same-key-for-every-key', ENTER, 'sameKeyAs: kept ? {', 'sameKeyAs: true ? {', ['PE13']),
  M('shown-says-also-lives-in-at-moves', ENTER, "alsoLivesIn: ex2.residence === 'both' ? ex2.from?.namespace : null,", 'alsoLivesIn: ex2.from?.namespace,', ['PE13']),
  M('shown-never-says-also-lives-in', ENTER, "alsoLivesIn: ex2.residence === 'both' ? ex2.from?.namespace : null,", 'alsoLivesIn: null,', ['PE13']),
  M('shown-says-attested-for-a-kin-with-none', ENTER, "if (!pkg?.attestation) return pkg?.unreadable?.length ? out('present, not verified') :", "if (true) return { lineage: 'attested' };\n  if (!pkg?.attestation) return pkg?.unreadable?.length ? out('present, not verified') :", ['PE13']),
  M('shown-says-attested-for-a-seal-that-does-not-read', ENTER, "if (how === 'unverified') return out('present, not verified', d);", "if (how === 'unverified') return out('attested', d);", ['PE13']),
  M('shown-names-only-the-hosts-slug', ENTER, 'slugs: { home: ex2.kin.slug, host: kin.slug },', 'slugs: { home: kin.slug, host: kin.slug },', ['PE13']),
  M('shown-says-valid', ENTER, "anchor: out.anchor,", "anchor: out.anchor, verdict: 'valid',", ['PE13']),
  M('shown-names-the-origin-a-root', ENTER, "home: { 'root-fingerprint': ex2.from?.['root-fingerprint'] ?? null, namespace: ex2.from?.namespace },", "home: { 'root-fingerprint': ex2.from?.['root-fingerprint'] ?? kin.fingerprint, namespace: ex2.from?.namespace },", ['PE13']),
  // no clock, no environment, no salt, no file
  M('the-plan-reads-the-clock', ENTER, 'const problems = [];\n  const no = (reason, detail) => problems.push({ reason, detail });\n  const out = {', 'const problems = [];\n  Date.now();\n  const no = (reason, detail) => problems.push({ reason, detail });\n  const out = {', ['PE8', 'PE9']),
  M('the-plan-reads-the-environment', ENTER, 'const host = input.host;', 'const host = input.host;\n  void process.env.HOME;', ['PE9']),
  M('the-plan-asks-for-a-salt', ENTER, "import crypto from 'node:crypto';", "import crypto from 'node:crypto';\nimport { rootSalt } from './garden.mjs';", ['PE9']),
  M('the-enter-reads-a-file', ENTER, "import crypto from 'node:crypto';", "import crypto from 'node:crypto';\nimport fs from 'node:fs';", ['PE9']),
  M('the-plan-writes-into-its-input', ENTER, 'const host = input.host;', 'const host = input.host;\n  input.touched = 1;', ['PE3']),
  M('the-plan-differs-twice', ENTER, "const out = { problems, hashes: {}, pending: [...ROLE_ORDER],", "const out = { n: (globalThis.__n = (globalThis.__n || 0) + 1), problems, hashes: {}, pending: [...ROLE_ORDER],", ['PE3']),
  // the host's lists never name the link
  M('the-home-field-reaches-the-envelope', 'bonsai-garden-keys/bin/keys.mjs', "    rite: 'bunshin',", "    rite: 'bunshin',\n    link: reg.agents.map((a) => a['carried-from']),", ['PE17']),
  M('the-home-field-reaches-the-call-home', 'bonsai-garden-keys/lib/call-home.mjs', 'export const TIMEOUT_MS = 20000;', 'export const TIMEOUT_MS = 20000;\nexport const MARK = "incoming";', ['PE17']),
];


if (process.argv[2] === '--list') {
  for (const m of MUTANTS) console.log(m.name);
  process.exit(0);
}
// --only a,b: just these mutants (the control still runs first)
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
    const m = /^(PASS|FAIL)\s+(PE\d+)\b/.exec(line);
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
say(control.status === 0 && every.length >= 14 && every.every((k) => control.rows[k] === 'PASS'), `control: an unbroken copy is green on all ${every.length} rows`);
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
