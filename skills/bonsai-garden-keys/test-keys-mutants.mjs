// ---
// id: 01M49AB833SHNZY2A3X2QX1Z3Q
// title: Each guard of the gardener's keys broken on purpose, and watched to fail
// type: script
// tended-by: baisai
// created: 2026-10-06
// updated: 2026-12-28
// ---
//
// test-keys-mutants.mjs — a guard is not trusted until it has been watched to fail.
//
// For each guard: copy the three skills (keys, sign, mark) into a scratch directory, break that
// guard with one exact text replacement (or a few, where the refusal is held twice, in depth), and
// run the cases of test-keys.mjs that plant its condition against the broken copy (or, for the rows
// that need the whole arc under a release manifest, test-release-record.mjs against it, and for the call
// home's envelope, test-attestation.mjs, and for its sending, test-send.mjs). The mutant is
// KILLED when every named case FAILS. A mutant that survives is a guard nobody would miss: the
// harness fails. A replacement that does not match exactly once is a harness error, never a pass.
//
//   node skills/bonsai-garden-keys/test-keys-mutants.mjs            every mutant
//   node skills/bonsai-garden-keys/test-keys-mutants.mjs --only n,m  the named mutants
//   node skills/bonsai-garden-keys/test-keys-mutants.mjs --dry       every replacement matches once; nothing is run
//   node skills/bonsai-garden-keys/test-keys-mutants.mjs --shard k/n  only the mutants whose place in the whole list,
//        counted from 0, leaves k-1 over when divided by n; n runs of k = 1..n run every mutant exactly once (the whole
//        suite takes about two hours alone, so before a release the n shards run side by side)
//   node skills/bonsai-garden-keys/test-keys-mutants.mjs --list      every mutant's name, one a line, in the list's order
//   node skills/bonsai-garden-keys/test-keys-mutants.mjs --control   no mutant: every case any mutant names, run on an
//                                                                     unmutated copy, must print PASS (Fuji-shin's must of
//                                                                     25 Dec: a kill counts only against a green control;
//                                                                     a case that throws prints FAIL, so a red baseline
//                                                                     would read as every mutant killed). Last line:
//                                                                     `control: <g> of <t> cases green`; exit 0 only if g = t.
//
// Every run that is not --list ends with one line the gate reads: `mutants: ran <r> of <total>[ shard k/n]`.
//
// The real tree is never modified.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// An argument this script does not read would start the whole suite: refused, before any work (27 Dec).
const FLAGS = { '--only': 1, '--dry': 0, '--shard': 1, '--list': 0, '--control': 0 }; // how many values each takes
for (let i = 2; i < process.argv.length; i += 1 + FLAGS[process.argv[i]]) {
  const a = process.argv[i];
  if (!Object.hasOwn(FLAGS, a) || (FLAGS[a] && (process.argv[i + 1] ?? '--').startsWith('--'))) {
    console.error(`unknown argument or missing value: ${a}; known: --only <value> --dry --shard <value> --list --control`);
    process.exit(2);
  }
}

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILLS = path.dirname(HERE);
const TMP = fs.mkdtempSync(path.join(process.env.KEYS_TEST_TMP || os.tmpdir(), 'keys-mutants-'));
const argv = process.argv.slice(2);
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;
const dry = argv.includes('--dry');
const list = argv.includes('--list');
const control = argv.includes('--control');
let shard = null;
if (argv.includes('--shard')) {
  const m = /^([1-9][0-9]*)\/([1-9][0-9]*)$/.exec(argv[argv.indexOf('--shard') + 1] || '');
  if (!m || Number(m[1]) > Number(m[2])) {
    console.error('--shard takes k/n with 1 <= k <= n, as 2/4');
    fs.rmSync(TMP, { recursive: true, force: true }); // its own empty scratch directory, made above
    process.exit(2);
  }
  shard = { k: Number(m[1]), n: Number(m[2]) };
}

const K = 'bonsai-garden-keys/bin/keys.mjs';
const C = 'bonsai-garden-keys/lib/custody.mjs';
const E = 'bonsai-garden-keys/lib/envelope.mjs';
const N = 'bonsai-garden-mark/namespace.mjs';
const G = 'bonsai-garden-keys/lib/garden.mjs';
const RM = 'bonsai-garden-mark/reserved-marks.mjs'; // the floor and the rule moved here with the shipped reserved set
const PV = 'bonsai-garden-keys/lib/pot-verdict.mjs'; // the pot's verify moved here from keys.mjs (13b5672, 2026-10-11)
const RT = 'bonsai-garden-keys/lib/rt-manifest.mjs'; // the one order of versions: install-runtime, the doctor, rt's exec gate
const OR = 'bonsai-garden-mark/origin.mjs'; // the one question a stranger's tool asks the origin, and the count beside it
const PR = 'bonsai-garden-keys/lib/pair.mjs'; // identity's pair refusals moved here, shared with check-pair (2026-10-23)

// [name, [[file, find, replace], ...], [cases that must go red]]
const MUTANTS = [
  [
    'put-skips-exists',
    [
      [
        C,
        "  const st = await b.status(garden);\n  if (st.present)\n    throw new CustodyError(\n      'EXISTS',",
        "  const st = await b.status(garden);\n  if (false)\n    throw new CustodyError(\n      'EXISTS',",
      ],
    ],
    ['put-refuses-existing-before-a-byte'],
  ],
  [
    'mint-overwrites',
    [
      [K, "  if (d.verdict === 'derive') {\n    throw refuse(", '  if (false) {\n    throw refuse('],
      [
        C,
        "  const st = await b.status(garden);\n  if (st.present)\n    throw new CustodyError(\n      'EXISTS',",
        "  const st = await b.status(garden);\n  if (false)\n    throw new CustodyError(\n      'EXISTS',",
      ],
    ],
    ['mint-over-existing-item-refused'],
  ],
  [
    'mint-ignores-cannot-tell',
    [
      [
        K,
        "  if (d.verdict === 'cannot-tell') throw halt(d.reason);\n  if (d.verdict === 'derive')",
        "  if (d.verdict === 'derive')",
      ],
    ],
    ['mint-on-cannot-tell-halts'],
  ],
  [
    'detect-ignores-errors',
    [[C, "if (errored.length) return out('cannot-tell'", "if (false) return out('cannot-tell'"]],
    ['mint-on-erroring-backend-halts'],
  ],
  [
    'detect-steps-down-past-locked',
    [
      [
        C,
        'const usable = rows.filter((r) => r.available)',
        'const usable = rows.filter((r) => r.available && r.unlocked !== false)',
      ],
    ],
    ['detect-never-steps-down-past-a-locked-keystore'],
  ],
  [
    'no-floor',
    [[K, 'function floor(name, tier, labPreview) {', 'function floor(name, tier, labPreview) { return;']],
    ['floor-refuses-fallback-without-lab-preview'],
  ],
  [
    'floor-reads-env',
    [[K, '  if (labPreview) return;', '  if (labPreview || process.env.BONSAI_LAB_PREVIEW) return;']],
    ['floor-refuses-fallback-without-lab-preview'],
  ],
  [
    'no-readback-compare',
    [
      [
        C,
        "  }\n  if (back !== hex)\n    throw new CustodyError(\n      'CUSTODY_FAULT',",
        "  }\n  if (false)\n    throw new CustodyError(\n      'CUSTODY_FAULT',",
      ],
      [
        K,
        '  if (back !== hex)\n    throw halt(`custody fault: ${b.name} read back something other than what it was given; nothing was deleted`);',
        '  if (false)\n    throw halt(`custody fault: ${b.name} read back something other than what it was given; nothing was deleted`);',
      ],
    ],
    ['readback-mismatch-is-a-custody-fault'],
  ],
  [
    'tier-not-recorded',
    [
      [
        K,
        "    'custody-tier': d.tier,\n    'lab-preview': lab,",
        "    'custody-tier': 'os-protected',\n    'lab-preview': lab,",
      ],
    ],
    ['lab-preview-proceeds-and-names-the-tier'],
  ],
  [
    'short-passphrase-accepted',
    [
      [K, 'if ([...a].length < 12) throw refuse(', 'if (false) throw refuse('],
      [
        E,
        "if (typeof passphrase !== 'string' || [...passphrase].length < MIN_PASSPHRASE) {",
        "if (typeof passphrase !== 'string') {",
      ],
    ],
    ['export-refuses-short-passphrase-and-the-pot'],
  ],
  // F-17 of the outside review: the open no longer names the tag length, so Node before 26 takes a short tag
  [
    'envelope-tag-length-unpinned',
    [[E, "Buffer.from(env.nonce, 'base64'), { authTagLength: TAG_BYTES });", "Buffer.from(env.nonce, 'base64'));"]],
    ['envelope-refuses-a-shortened-tag'],
  ],
  [
    'export-into-the-pot',
    [[K, '    if (withinByInode(ctx.pot, path.dirname(out))) {', '    if (false) {']],
    ['export-refuses-short-passphrase-and-the-pot', 'export-refuses-the-pot-by-any-name'],
  ],
  // F1, both rounds: containment by spelling instead of identity, each way it was or could be spelled
  [
    'containment-by-path-string',
    [
      [
        G,
        '    if (s.dev === d.dev && s.ino === d.ino) return true;',
        '    if (p === fs.realpathSync(dir)) return true;',
      ],
    ],
    ['export-refuses-the-pot-by-another-spelling'],
  ], // red where the volume folds (APFS); see the case
  [
    'containment-lexical-climb',
    [[G, '  let p = fs.realpathSync(start);', '  let p = path.resolve(start);']],
    ['export-refuses-a-link-into-a-directory-inside-the-pot'],
  ],
  [
    'containment-skips-the-out-dir',
    [[G, '  let p = fs.realpathSync(start);', '  let p = path.dirname(fs.realpathSync(start));']],
    ['export-refuses-the-pot-by-any-name'],
  ],
  [
    'containment-too-wide',
    [[G, '    if (up === p) return false;', '    if (up === p) return true;']],
    ['export-outside-the-pot-still-works'],
  ],
  // Fuji-shin's second round: his two real survivors, and the two he called equivalent, made observable
  [
    'floor-b-drops-bon',
    [
      [
        RM,
        "export const B_CHARS = Object.freeze(['才', '身', '園', '技', '庭', '盆']);",
        "export const B_CHARS = Object.freeze(['才', '身', '園', '技', '庭']);",
      ],
    ],
    ['reserved-set-floor'],
  ],
  [
    'floor-wildcard-any',
    [
      [
        RM,
        '    if (!sets.wildcard.has(w)) out.push({ reason: R.FLOOR, detail: `the wildcard does not hold ${chars([w])} (${w})` });\n  for (const b of B0)',
        '    if (!sets.wildcard.size) out.push({ reason: R.FLOOR, detail: `the wildcard does not hold ${chars([w])} (${w})` });\n  for (const b of B0)',
      ],
    ],
    ['reserved-set-floor'],
  ],
  [
    'export-taken-by-exists',
    [
      [
        K,
        '    try {\n      fs.lstatSync(out);\n      taken = true;\n    } catch {\n      /* free */\n    }',
        '    taken = fs.existsSync(out);',
      ],
    ],
    ['export-refuses-a-dangling-link-at-the-out-path'],
  ], // 3 (EEXIST at the write) instead of 2
  [
    'salt-fragment-case-sensitive',
    [
      [
        G,
        '(doc.toLowerCase().includes(hex) || doc.toLowerCase().includes(hex.slice(0, 8)))',
        '(doc.includes(hex) || doc.includes(hex.slice(0, 8)))',
      ],
    ],
    ['attest-refuses-a-fragment-in-upper-case'],
  ],
  // the hidden prompt, on a pty
  [
    'prompt-echoes',
    [
      [
        K,
        "        if (c === '\\u007f') {\n          buf = buf.slice(0, -1);\n          continue;\n        }\n        buf += c;\n      }\n    };\n    s.on('data', on);\n  });\n}\n",
        "        if (c === '\\u007f') {\n          buf = buf.slice(0, -1);\n          continue;\n        }\n        buf += c;\n        process.stderr.write(c);\n      }\n    };\n    s.on('data', on);\n  });\n}\n",
      ],
    ],
    ['hidden-passphrase-prompt-on-a-tty'],
  ],
  [
    'drill-believes-anything',
    [
      [
        K,
        "    raw = openEnvelope(env, pass, g.garden);\n  } catch {\n    throw refuse('the drill FAILED: the passphrase does not open the export; nothing written');\n  }\n  try {",
        "    raw = openEnvelope(env, pass, g.garden);\n  } catch {\n    raw = Buffer.alloc(32);\n    if (false) throw refuse('the drill FAILED: the passphrase does not open the export; nothing written');\n  }\n  try {",
      ],
      [
        K,
        "    if (keyOf(hex, rootSalt(g.garden)).fingerprint !== g['root-fingerprint'])\n      throw refuse('the drill FAILED: the export derives another root; nothing written');",
        "    if (false) throw refuse('the drill FAILED: the export derives another root; nothing written');",
      ],
    ],
    ['drill-wrong-passphrase-fails-and-writes-nothing'],
  ],
  [
    'export-provenance-unchecked',
    [[K, '  if (!exportIsThisGardens(env, g))\n    throw refuse(', '  if (false)\n    throw refuse(']],
    ['drill-refuses-a-tampered-export'],
  ],
  // §6.1, 0.5.0: 盆 is never a first shown kanji, held twice (the search and the command)
  [
    'bon-first-allowed',
    [
      [PR, "  if (bon) return { kind: 'bon-first', words: bon };", '  if (false) return null;'],
      [N, '  chars(pair)[0] === BON', "  chars(pair)[0] === 'x'"],
    ],
    ['identity-refuses-bon-as-a-first-shown-kanji-for-every-entity'],
  ],
  // §7.3, §7.1: five attempts and the guardian's draw
  [
    'draw-keeps-the-wildcard-tail',
    [[N, 'if (!tailOk(idx)) continue;', 'if (false) continue;']],
    ['attempts-never-wear-the-wildcard-or-a-garden-third-kanji'],
  ],
  [
    'draw-takes-bon-first',
    [[N, 'if (exclude.reserved(p) || bonFirst(p)) continue;', 'if (exclude.reserved(p)) continue;']],
    ['the-draw-skips-a-taken-pair-the-namespaces-own-pair-and-a-bon-first-one'],
  ],
  [
    'draw-takes-a-taken-pair',
    [[N, 'if (takenS.has(p.join())) continue;', '']],
    ['the-draw-skips-a-taken-pair-the-namespaces-own-pair-and-a-bon-first-one'],
  ],
  [
    'draw-takes-the-namespaces-pair',
    [[N, 'if (nsFirstTwo && p[0] === nsFirstTwo[0] && p[1] === nsFirstTwo[1]) continue;', '']],
    ['the-draw-skips-a-taken-pair-the-namespaces-own-pair-and-a-bon-first-one'],
  ],
  [
    'guardian-may-choose-a-pair',
    [
      [
        K,
        "  if (guardian) {\n    if (ctx.f.pair !== undefined || ctx.f['pair-index'] !== undefined)\n      throw refuse(\n        `${GUARDIAN} does not choose a pair: the rite draws five allowed IDs and the gardener picks one (spec §7.1); run identity ${GUARDIAN} --candidates`,",
        '  if (guardian) {\n    if (false)\n      throw refuse(\n        `${GUARDIAN} does not choose a pair: the rite draws five allowed IDs and the gardener picks one (spec §7.1); run identity ${GUARDIAN} --candidates`,',
      ],
    ],
    ['guardian-pair-is-refused-the-rite-renders-the-slug-does-not-choose'],
  ],
  [
    'pick-range-unchecked',
    [[K, 'if (!/^[1-5]$/.test(String(ctx.f.pick)))', 'if (false)']],
    ['identity-pick-out-of-range-is-refused-and-nothing-is-written'],
  ],
  [
    'pick-ignored',
    [[K, 'const id = pick ? five[pick - 1] : five[0];', 'const id = five[0];']],
    ['identity-pick-locks-the-chosen-attempt-and-the-lock-rederives'],
  ],
  [
    'check-locks-believes-a-typed-bon-first-guardian',
    [[N, 'const why = bonFirst(four.slice(0, 2));\n      if (why)', 'const why = null;\n      if (why)']],
    ['guardian-pick-locks-the-draw-and-a-hand-typed-guardian-salt-fails-check-locks'],
  ],
  [
    'derive-all-stops-at-the-root',
    [
      [
        K,
        'const slugs = all ? [g.name, ...Object.keys(locks.agents)] : [slug];',
        'const slugs = all ? [g.name] : [slug];',
      ],
    ],
    ['derive-all-unlocks-custody-once-and-writes-every-key'],
  ],
  // the origin's registry shape (2026-10-11, option 2): key fields checked, display fields left alone
  [
    'seed-accepts-changed-key-fields',
    [[K, '    if (!same)\n      throw refuse(', '    if (false)\n      throw refuse(']],
    ['seed-refuses-a-registry-whose-key-field-was-changed-or-whose-roster-differs'],
  ],
  [
    'seed-rewrites-the-gardens-display-fields',
    [
      [
        K,
        "    keep = true; // display fields are the garden's: left exactly as they are",
        "    keep = false; // display fields are the garden's: left exactly as they are",
      ],
    ],
    ['seed-accepts-a-registry-whose-display-fields-were-filled-and-leaves-them'],
  ],
  [
    'seed-writes-the-old-shape',
    [
      [
        K,
        "  const reg = {\n    $schema: 'https://bon-sai.garden/schemas/agent-registry-v1.json',\n    _meta: {",
        "  const reg = {\n    schema: 'old',\n    _meta: {",
      ],
    ],
    ['seed-writes-the-origins-registry-shape-with-its-key-fields-inside'],
  ],
  [
    'namespace-before-drill',
    [[K, "  if (!g['recovery-drilled'])\n    throw refuse(", '  if (false)\n    throw refuse(']],
    ['namespace-refuses-before-the-drill'],
  ],
  // F2 and Fuji-shin's empty-rule survivor: the floor, whole and part by part
  [
    'no-reserved-floor',
    [[RM, 'export function floorProblems(sets) {', 'export function floorProblems(sets) { return [];']],
    ['reserved-set-floor', 'reserved-set-empty-rule-refused'],
  ],
  [
    'floor-without-wildcard',
    [
      [
        RM,
        '    if (!sets.wildcard.has(w)) out.push({ reason: R.FLOOR, detail: `the wildcard does not hold ${chars([w])} (${w})` });\n  for (const b of B0)',
        '    if (false) out.push({ reason: R.FLOOR, detail: `the wildcard does not hold ${chars([w])} (${w})` });\n  for (const b of B0)',
      ],
    ],
    ['reserved-set-floor'],
  ],
  [
    'floor-without-set-b',
    [
      [
        RM,
        '  for (const b of B0)\n    if (!sets.B.has(b))\n      out.push({',
        '  for (const b of B0)\n    if (false)\n      out.push({',
      ],
    ],
    ['reserved-set-floor'],
  ],
  [
    'floor-without-a-count',
    [[RM, '  if (sets.A.size < MIN_A)\n    out.push({', '  if (false)\n    out.push({']],
    ['reserved-set-floor'],
  ],
  [
    'pair-list-read-again',
    [[RM, "if ('pairs' in data) add(R.PAIRS", 'if (false) add(R.PAIRS']],
    ['reserved-set-floor', 'namespace-refuses-without-the-shipped-set'],
  ],
  [
    'namespace-ignores-exclusion',
    [[N, 'if (idx[2] === NIWA && !exclude.reserved(idx)) {', 'if (idx[2] === NIWA) {']],
    ['namespace-ends-in-niwa-and-skips-an-excluded-pair', 'reserved-rule-wildcard-and-sets'],
  ],
  [
    'rule-without-wildcard',
    [
      [
        RM,
        'if (w !== undefined) return `${chars([w])} is the wildcard',
        'if (false) return `${chars([w])} is the wildcard',
      ],
    ],
    ['reserved-rule-wildcard-and-sets'],
  ],
  [
    'rule-without-sets',
    [
      [
        RM,
        '      if (A.has(idx[0]) && B.has(idx[1]))\n        return `${chars(idx.slice(0, 2))} matches the reserved rule (first in set A, second in set B)`;',
        '      if (false) return `${chars(idx.slice(0, 2))} matches the reserved rule (first in set A, second in set B)`;',
      ],
    ],
    ['reserved-rule-wildcard-and-sets'],
  ],
  [
    'namespace-not-niwa',
    [[N, 'export const NIWA = 322;', 'export const NIWA = 321;']],
    ['namespace-ends-in-niwa-and-skips-an-excluded-pair'],
  ],
  [
    'identity-takes-reserved',
    [
      [K, '  if (why) throw refuse(`${chars(pair)}: ${why}', '  if (false) throw refuse(`${chars(pair)}: ${why}'],
      [
        N,
        '  if (why) {\n    throw Object.assign(new Error(`${chars(pair)}: ${why}',
        '  if (false) {\n    throw Object.assign(new Error(`${chars(pair)}: ${why}',
      ],
    ],
    ['identity-refuses-a-reserved-pair'],
  ],
  [
    'identity-takes-a-taken-pair',
    [
      [
        PR,
        '    if (JSON.stringify(e.identity_pair) === JSON.stringify(pair))\n      return { kind: \'taken\', words: `taken in this garden by ${other}` };',
        '    if (false)\n      return { kind: \'taken\', words: `taken in this garden by ${other}` };',
      ],
    ],
    ['identity-refuses-a-pair-taken-in-this-garden-and-a-bad-slug'],
  ],
  [
    'check-locks-trusts-the-lock',
    [
      [
        N,
        'if (JSON.stringify(idx) !== JSON.stringify(e.identity_pair) || chars(idx) !== e.identity_kanji) {',
        'if (false) {',
      ],
      [N, 'if (e.identity_kanji_full !== undefined && chars(four) !== e.identity_kanji_full) {', 'if (false) {'],
    ], // the lock's four kanji are held twice, in depth
    ['hand-edited-lock-fails-check-set'],
  ],
  [
    'seed-trusts-the-key-on-file',
    [
      [
        K,
        "    if (!on.raw.equals(k.raw))\n      throw refuse(`the key on file for ${slug} does not derive from this garden's salt; refusing to seed`);",
        "    if (false) throw refuse(`the key on file for ${slug} does not derive from this garden's salt; refusing to seed`);",
      ],
    ],
    ['seed-refuses-a-key-not-from-this-garden'],
  ],
  [
    'seed-overwrites-a-registry',
    [[K, '    if (!same)\n      throw refuse(', '    if (false)\n      throw refuse(']],
    ['seed-refuses-a-registry-with-other-content'],
  ],
  [
    'verify-walks-instead-of-naming-the-pot',
    [
      [
        PV,
        '{ root: pot, pot: potTrust(pot) } : { root: pot, ',
        '{ root: process.cwd(), pot: potTrust(pot) } : { root: process.cwd(), ',
      ],
    ],
    ['keys-pot-stale-seal-is-hash-mismatch'],
  ],
  [
    'verify-says-ok-to-anything',
    [[K, "if (v.status === 'ok' || v.accepted === true) {", 'if (true) {']],
    ['keys-pot-stale-seal-is-hash-mismatch', 'keys-pot-unknown-signer-is-never-ok'],
  ],
  // Fuji-shin's five survivors, each aimed at the case that now plants its condition
  [
    'attest-fields-check',
    [[G, '  if (fields.length)\n    out.push({', '  if (false)\n    out.push({']],
    ['attest-refuses-a-secret-shape-in-a-field'],
  ],
  [
    'attest-document-check',
    [
      [
        G,
        "  if (doc !== null && SECRET_SHAPE.test(doc))\n    out.push({ check: 'document', why: 'the attestation would carry a value shaped like a master salt' });",
        "  if (false) out.push({ check: 'document', why: 'the attestation would carry a value shaped like a master salt' });",
      ],
    ],
    ['attest-document-check-stands-alone'],
  ],
  [
    'attest-salt-check',
    [
      [
        G,
        '  if (doc !== null && hex && (doc.toLowerCase().includes(hex)',
        '  if (false && (doc.toLowerCase().includes(hex)',
      ],
    ],
    ['attest-refuses-a-fragment-of-the-salt'],
  ],
  [
    'attest-root-key-length',
    [
      // the rule's one place since 2026-10-22: attest's own copy was shadowed by it, and survived (Fuji-shin's round).
      // Since the passport's reader (2026-11-08) the key-and-fingerprint row is one exported function, keyProblems, that the
      // garden's call and every entity's call share; the garden's own call is the place held here, so the entity's keeps its row
      [
        'bonsai-garden-keys/lib/attestation.mjs',
        "'garden.root-fingerprint').out);",
        "'garden.root-fingerprint').out.filter((p) => !p.detail.endsWith('is not 32 bytes of base64')));",
      ],
    ],
    ['attest-refuses-a-root-key-that-is-not-32-bytes'],
  ],
  [
    'read-master-trusts-a-foreign-salt',
    [
      [
        K,
        "if (g['root-fingerprint'] && keyOf(hex, rootSalt(g.garden)).fingerprint !== g['root-fingerprint']) {\n    throw halt(`custody",
        'if (false) {\n    throw halt(`custody',
      ],
    ],
    ['a-foreign-salt-in-custody-halts'],
  ],
  [
    'detect-ignores-two-holders',
    [
      [
        C,
        "  if (garden && holders.length > 1)\n    return out('cannot-tell', `two custody items for garden ${garden} (${holders.map((r) => r.name).join(', ')})`);",
        "  if (false)\n    return out('cannot-tell', `two custody items for garden ${garden} (${holders.map((r) => r.name).join(', ')})`);",
      ],
    ],
    ['two-holders-halt'],
  ],
  [
    'seed-trusts-the-bonsai-fingerprint',
    [
      [
        K,
        "  if (\n    be.slug !== 'bonsai' ||\n    beRaw.length !== 32 ||\n    crypto.createHash('sha256').update(beRaw).digest('hex').slice(0, 32) !== be.fingerprint\n  ) {",
        "  if (be.slug !== 'bonsai' || beRaw.length !== 32 || false) {",
      ],
    ],
    ['seed-refuses-a-bonsai-entry-that-is-not-its-key'],
  ],
  // his two layers that held each other: each now has a case where it stands alone
  [
    'export-signature-unchecked',
    [[K, "  return verifySignature(pub.toString('hex'), envelopePayload(env), env.signature);", '  return true;']],
    ['drill-refuses-an-export-whose-root-signature-fails'],
  ],
  [
    'restore-holder-check-only',
    [[K, 'if (holder) throw refuse(', 'if (false) throw refuse(']],
    ['restore-refuses-an-existing-item-then-restores-and-drills-ok'],
  ],
  [
    'restore-overwrites',
    [
      [K, 'if (holder) throw refuse(', 'if (false) throw refuse('],
      [
        C,
        "  const st = await b.status(garden);\n  if (st.present)\n    throw new CustodyError(\n      'EXISTS',",
        "  const st = await b.status(garden);\n  if (false)\n    throw new CustodyError(\n      'EXISTS',",
      ],
    ],
    ['restore-refuses-an-existing-item-then-restores-and-drills-ok'],
  ],
  // the stuck state, and the second face
  [
    'mint-puts-before-proving-the-pot',
    [
      [
        K,
        "  // stuck garden (Fuji-shin, 2026-10-06). Rewrite garden.json as it is, through the same writer.\n  try {\n    writeJson(P.garden(ctx.pot), g);\n  } catch (e) {\n    throw refuse(\n      `cannot write ${P.garden(ctx.pot)} (${e.code || 'error'}); the pot must be writable before anything goes into custody. Nothing written.`,",
        "  // stuck garden (Fuji-shin, 2026-10-06). Rewrite garden.json as it is, through the same writer.\n  try {\n    /* skipped */\n  } catch (e) {\n    throw refuse(\n      `cannot write ${P.garden(ctx.pot)} (${e.code || 'error'}); the pot must be writable before anything goes into custody. Nothing written.`,",
      ],
    ],
    ['mint-refuses-an-unwritable-pot-before-custody'],
  ],
  [
    'a-second-face',
    [
      [
        K,
        '  const { pos, f } = parse(argv);',
        "  const { pos, f } = parse(argv);\n  if (process.env.BONSAI_AGENT_SLUG) console.log('(read aloud by a seat)');",
      ],
    ],
    ['same-sentences-from-a-seat-and-a-bare-shell'],
  ],
  [
    'one-item-for-every-garden',
    [
      [
        C,
        'export const account = (garden) => `${garden}/master-salt`;',
        "export const account = (garden) => 'master-salt';",
      ],
    ],
    ['two-gardens-side-by-side-and-the-legacy-item-untouched'],
  ],
  [
    'id-allows-a-seeded-name',
    [[K, 'if (seeded.includes(f.name)) {', 'if (false) {']],
    ['id-refuses-name-equal-to-seed-slug'],
  ],
  [
    'keychain-salt-on-argv',
    [
      [
        C,
        "const r = run(securityBin, ['-i'], { env, input: line });",
        "const r = run(securityBin, ['-i', hex], { env, input: line });",
      ],
    ],
    ['macos-keychain-backend-stub'],
  ],
  [
    'leak-on-stdout',
    [
      [
        K,
        'console.log(`root fingerprint: ${root.fingerprint}`);',
        'console.log(`root fingerprint: ${root.fingerprint} ${hex.slice(0, 8)}`);',
      ],
    ],
    ['the-arc-end-to-end-and-the-secret-never-leaks'],
  ],
  [
    'leak-into-a-file',
    [
      [
        K,
        '  writeJson(P.garden(ctx.pot), g);\n  sealRoot(hex, g, P.garden(ctx.pot));\n  console.log(`root fingerprint',
        "  writeJson(P.garden(ctx.pot), g);\n  fs.writeFileSync(path.join(ctx.pot, '.debug-salt'), Buffer.from(hex, 'hex'));\n  sealRoot(hex, g, P.garden(ctx.pot));\n  console.log(`root fingerprint",
      ],
    ],
    ['the-arc-end-to-end-and-the-secret-never-leaks'],
  ],
  [
    'reaches-outside-core',
    [
      [
        C,
        "import { sealEnvelope, openEnvelope } from './envelope.mjs';",
        "import { sealEnvelope, openEnvelope } from './envelope.mjs';\nconst reachOut = () => import('../../../../another-garden/tools/keyring/derive-key.mjs');",
      ],
    ],
    ['runs-from-core-alone'],
  ],
  // the shipped reserved set: the reserved set pinned by its seal and the origin's word; the seed confirmed before it writes
  [
    'exclude-accepted-again',
    [
      [K, "    if (k === 'exclude')\n      throw usage(", '    if (false)\n      throw usage('],
      [
        K,
        "  'out',\n  'file',\n  'pair',\n  'fp-attests',\n  'pick',",
        "  'out',\n  'file',\n  'exclude',\n  'pair',\n  'fp-attests',\n  'pick',",
      ],
    ],
    ['exclude-is-usage-64'],
  ],
  // the shipped file and its seal's hash still read, the origin's word skipped
  [
    'namespace-without-the-origins-word',
    [
      [
        K,
        '  const ex = await reservedRule(ctx);\n  const r = searchNamespace',
        "  const ex = await loadReservedSet({ origin: { ask: async () => ({ status: 'signature-vouched' }) } });\n  const r = searchNamespace",
      ],
    ],
    [
      'an-arbitrary-set-is-refused-without-the-origins-word',
      'namespace-asks-the-origin-once-and-proceeds-on-its-word',
      'namespace-halts-when-the-origin-cannot-be-reached',
      'namespace-refuses-what-the-origin-does-not-vouch-for',
    ],
  ],
  [
    'identity-without-the-origins-word',
    [
      [
        K,
        '  const ex = await reservedRule(ctx, rec);\n',
        "  const ex = await loadReservedSet({ origin: { ask: async () => ({ status: 'signature-vouched' }) }, record: rec });\n",
      ],
    ],
    ['identity-halts-when-the-origin-cannot-be-reached'],
  ],
  [
    'reserved-halt-refuses-instead',
    [[K, '      throw e.exit === 3 ? halt(m) : refuse(m);', '      throw refuse(m);']],
    ['namespace-halts-when-the-origin-cannot-be-reached', 'identity-halts-when-the-origin-cannot-be-reached'],
  ],
  [
    'seed-skips-the-origin',
    [
      [
        K,
        '  const v = await ctx.origin.ask(data, { count });',
        "  const v = { status: 'signature-vouched', verifiedAt: '2026-10-07T12:00:00.000Z' };",
      ],
    ],
    [
      'seed-refuses-what-the-origin-does-not-vouch-for',
      'seed-halts-when-the-origin-cannot-be-reached',
      'seed-refuses-a-self-consistent-entry-with-another-key',
    ],
  ],
  [
    'seed-unreachable-refuses-instead',
    [
      [
        K,
        "    throw halt(`keys-unreachable: ${v.reason}; Bonsai's entry cannot be confirmed; nothing written`);\n  if (v.status !== 'signature-vouched')",
        "    throw refuse(`keys-unreachable: ${v.reason}; Bonsai's entry cannot be confirmed; nothing written`);\n  if (v.status !== 'signature-vouched')",
      ],
    ],
    ['seed-halts-when-the-origin-cannot-be-reached'],
  ],
  [
    'seed-without-a-seal',
    [
      [
        K,
        "    data = JSON.parse(fs.readFileSync(side, 'utf8'));\n  } catch (e) {\n    throw refuse(\n      `Bonsai's entry has no seal beside it (${path.basename(side)}${e.code === 'ENOENT' ? '' : ', unreadable'}); ` +\n        'seed asks the origin to vouch for the sealed file, never the file alone (spec §8.1); nothing written',\n    );\n  }\n  const p = v2SchemaProblem(data);",
        "    data = JSON.parse(fs.readFileSync(side, 'utf8'));\n  } catch (e) {\n    data = {};\n    if (false)\n      throw refuse(\n        `Bonsai's entry has no seal beside it (${path.basename(side)}${e.code === 'ENOENT' ? '' : ', unreadable'}); ` +\n          'seed asks the origin to vouch for the sealed file, never the file alone (spec §8.1); nothing written',\n      );\n  }\n  const p = v2SchemaProblem(data);",
      ],
    ],
    ['seed-refuses-an-entry-without-its-seal'],
  ],
  [
    'seed-any-signer-any-role',
    [[K, "  if (data.signer !== 'bonsai' || data.role !== 'owner' || 'open' in data) {", '  if (false) {']],
    ['seed-refuses-a-seal-that-is-not-bonsais-owner-seal'],
  ],
  // seed-any-address left with its guard (spec 0.7.0 §8.1: the seal's target is shown, never a verdict); the entry's
  // format took up what the address no longer says
  [
    'seed-any-format',
    [[K, '  if (be?.format !== SEED_FORMAT)\n    throw refuse(', '  if (false)\n    throw refuse(']],
    ['seed-refuses-an-entry-in-another-format'],
  ],
  [
    'seed-hash-unchecked',
    [
      [
        K,
        "  if (crypto.createHash('blake2b512').update(fs.readFileSync(file)).digest('hex') !== data['file-hash']) {",
        '  if (false) {',
      ],
    ],
    ['seed-refuses-an-entry-edited-after-its-seal'],
  ],
  [
    'seed-fingerprint-unchecked',
    [[K, '  if (data.fingerprint !== be.fingerprint) {', '  if (false) {']],
    ['seed-refuses-an-entry-whose-seal-names-another-fingerprint'],
  ],
  [
    'seed-without-the-answers-time',
    [
      [
        K,
        '  if (!v.verifiedAt)\n    throw refuse("answer-malformed: the origin\'s signed answer carries no verified_at; nothing written");',
        '  if (false) throw refuse("answer-malformed: the origin\'s signed answer carries no verified_at; nothing written");',
      ],
    ],
    ['seed-refuses-what-the-origin-does-not-vouch-for'],
  ],
  [
    'interrupted-mint-names-no-way-out',
    [
      [
        K,
        'Keychain Access, secret-tool clear, or the 1Password app), then run mint again. This tool never deletes',
        'Keychain Access, secret-tool clear, or the 1Password app). This tool never deletes',
      ],
    ],
    ['an-interrupted-mint-is-named-and-refused'],
  ],
  [
    'seed-vouched-not-recorded',
    [
      [
        K,
        "      'fp-attests': be['fp-attests'] ?? 2,\n      vouched,\n    },\n    ...(alone ? [] : [entry('bonsai-shin', 'shin', { parent: 'bonsai' })]),",
        "      'fp-attests': be['fp-attests'] ?? 2,\n    },\n    ...(alone ? [] : [entry('bonsai-shin', 'shin', { parent: 'bonsai' })]),",
      ],
    ],
    ['seed-writes-vouched-from-the-origins-signed-answer'],
  ],
  [
    'a-label-orders-a-version',
    [
      [
        RT,
        '  return [n[0], n[1], n[2], n[3] ?? 0];',
        "  return [n[0], n[1], n[2], (n[3] ?? 0) + (v.includes('-') ? v.length : 0)];",
      ],
    ],
    ['a-label-never-orders-a-version-so-an-rc-meets-its-numbers-minimum-and-no-label-is-an-upgrade'],
  ],
  [
    'seed-ignores-the-origins-pronouns',
    [
      [
        K,
        "a.slug === 'bonsai' && typeof be.pronouns === 'string' && be.pronouns.trim()",
        "false && typeof be.pronouns === 'string' && be.pronouns.trim()",
      ],
    ],
    ['seed-gives-the-origin-the-pronouns-the-seed-entry-states-and-the-guardian-they-them-until-the-gardener-says'],
  ],
];

// The rows that need the whole arc under a release manifest live in test-release-record.mjs, which runs against the
// core RELEASE_TEST_SRC_CORE names: each of these is broken in a scratch core (the three skills and tools/ulid.py) and
// killed when every named row FAILS, as above.
const RELEASE_MUTANTS = [
  [
    'seed-takes-the-record-for-bonsais-entry',
    [
      [
        K,
        "  const vouched = await vouchBonsai(ctx, ctx.f['bonsai-entry'], be, count);",
        "  const vouched = g.release && !g.release.spent ? g.release.vouched : await vouchBonsai(ctx, ctx.f['bonsai-entry'], be, count);",
      ],
    ],
    ['the-release-record-never-stands-in-for-bonsais-entry', 'one-arc-asks-the-set-once-and-bonsais-entry-once-more'],
  ],
  // the /stats count beside Bonsai's seal (§8.1's count): seed only, the release from the checkout's manifest
  [
    'seed-sends-no-count',
    [
      [
        K,
        "  const vouched = await vouchBonsai(ctx, ctx.f['bonsai-entry'], be, count);",
        "  const vouched = await vouchBonsai(ctx, ctx.f['bonsai-entry'], be, null);",
      ],
    ],
    ['seed-sends-its-count-beside-bonsais-seal-and-nothing-of-the-garden'],
  ],
  [
    'seed-counts-a-workshop',
    [
      [
        K,
        "  const count = release ? { event: 'seed', release, 'lab-preview': g['lab-preview'] === true } : null;",
        "  const count = { event: 'seed', release: release || '0.9.2-rc', 'lab-preview': g['lab-preview'] === true };",
      ],
    ],
    ['a-checkout-without-a-release-manifest-sends-no-count'],
  ],
  [
    'origin-sends-any-count',
    [[OR, '        count && !countProblem(count)\n', '        count\n']],
    ['a-malformed-count-is-not-sent-and-the-answer-is-the-same'],
  ],
  [
    'the-count-carries-the-garden',
    [
      [OR, '        count && !countProblem(count)\n', '        count\n'],
      [
        OR,
        "          ? { event: count.event, release: count.release, 'lab-preview': count['lab-preview'] }\n",
        '          ? count\n',
      ],
      [
        K,
        "  const count = release ? { event: 'seed', release, 'lab-preview': g['lab-preview'] === true } : null;",
        "  const count = release ? { event: 'seed', release, 'lab-preview': g['lab-preview'] === true, garden: g.garden } : null;",
      ],
    ],
    ['seed-sends-its-count-beside-bonsais-seal-and-nothing-of-the-garden'],
  ],
  [
    'origin-says-counted-without-a-vouch',
    [[OR, "        counted: v.status === 'signature-vouched' ? field : null,\n", '        counted: field,\n']],
    ['a-count-is-claimed-only-for-a-seal-the-site-vouched'],
  ],
];

// The call home's envelope (spec 0.8.0 §10): test-attestation.mjs, against the core ATTEST_TEST_SRC_CORE names, with
// --only the rows named; its reader rows need no world, its binary rows plant one each run.
const AT = 'bonsai-garden-keys/lib/attestation.mjs';
const ATTEST_MUTANTS = [
  [
    'envelope-reads-past-names',
    [[AT, "  for (const p of namesIn(body, 'body', []))\n    no(R.NAMES,", '  for (const p of [])\n    no(R.NAMES,']],
    ['a-name-or-a-slug-on-any-entity-is-names-in-body'],
  ],
  [
    'envelope-takes-any-entitys-fingerprint',
    // the entity's call of keyProblems (entityRows) drops its fingerprint row; the garden's call keeps it
    [[AT, '  out.push(...k.out);', '  out.push(...k.out.filter((p) => p.reason !== R.FINGERPRINT));']],
    ['a-fingerprint-that-is-not-its-keys-is-fingerprint'],
  ],
  [
    'envelope-takes-any-root-fingerprint',
    // the garden's call of keyProblems (bodyProblems) drops its fingerprint row; every entity's call keeps it
    [[AT, "'garden.root-fingerprint').out);", "'garden.root-fingerprint').out.filter((p) => p.reason !== R.FINGERPRINT));"]],
    ['a-fingerprint-that-is-not-its-keys-is-fingerprint'],
  ],
  [
    'envelope-fp-attests-unchecked',
    [[AT, '    if (rendered !== claimed)', '    if (false)']],
    ['a-fingerprint-whose-first-two-kanji-are-not-its-ids-is-fp-attests'],
  ],
  [
    'envelope-shin-in-any-order',
    [
      [
        AT,
        '        if (!(fps[i - 1] < fps[i]))\n          no(R.SHIN_ORDER,',
        '        if (false)\n          no(R.SHIN_ORDER,',
      ],
    ],
    ['the-shin-table-each-row-fails-by-its-name'],
  ],
  [
    'envelope-one-key-in-two-places',
    [
      [
        AT,
        "  twice(\n    keys.map(([w, k]) => [w, k]),\n    R.KEY_REUSE,\n    'public key',\n  );\n  twice(\n    keys.map(([w, , f]) => [w, f]),\n    R.KEY_REUSE,\n    'fingerprint',\n  );\n",
        '',
      ],
    ],
    ['the-shin-table-each-row-fails-by-its-name'],
  ],
  [
    'envelope-one-id-twice',
    [[AT, "  twice(ids, R.ID_REUSE, 'id');\n", '']],
    ['the-shin-table-each-row-fails-by-its-name', 'attest-refuses-what-the-reader-refuses'],
  ],
  [
    'envelope-any-parent',
    [[AT, '    else if (p !== parent)\n      no(R.PARENT,', '    else if (false)\n      no(R.PARENT,']],
    ['parent-that-is-not-the-registrys-fingerprint-for-bonsai-is-parent'],
  ],
  [
    'envelope-takes-a-fifth-key',
    [
      [
        AT,
        '    if (!want.includes(k) && !optional.includes(k) && !NAME_KEYS.has(k))\n      out.push(',
        '    if (false)\n      out.push(',
      ],
    ],
    ['the-shin-table-each-row-fails-by-its-name'],
  ],
  [
    'envelope-takes-a-signature-by-another-role',
    [[AT, '    if (!ROLES.includes(s.by)) {\n      no(R.ROLE,', '    if (false) {\n      no(R.ROLE,']],
    ['a-signature-by-another-role-or-a-role-twice-or-missing-is-signature-role'],
  ],
  [
    'envelope-takes-a-role-twice',
    [[AT, '    if (seen.has(s.by)) {', '    if (false) {']],
    ['a-signature-by-another-role-or-a-role-twice-or-missing-is-signature-role'],
  ],
  [
    'envelope-takes-a-role-missing',
    [
      [
        AT,
        "  for (const r of need) {\n    if (r === 'shin') {",
        "  for (const r of []) {\n    if (r === 'shin') {",
      ],
    ],
    [
      'a-signature-by-another-role-or-a-role-twice-or-missing-is-signature-role',
      'each-signature-removed-altered-or-by-the-wrong-key-fails-alone',
    ],
  ],
  [
    'envelope-signatures-unverified',
    [[AT, '    else if (bytes && !keyHolds(key, bytes, s.signature))', '    else if (false)']],
    ['each-signature-removed-altered-or-by-the-wrong-key-fails-alone', 'a-body-changed-after-signing-fails-every-key'],
  ],
  [
    'envelope-signature-fingerprint-unchecked',
    [[AT, '    if (s.fingerprint !== fp) no(R.SIGNATURE,', '    if (false) no(R.SIGNATURE,']],
    ['each-signature-removed-altered-or-by-the-wrong-key-fails-alone'],
  ],
  [
    'envelope-keys-in-written-order',
    [[AT, '    return `{${Object.keys(v)\n      .sort()\n', '    return `{${Object.keys(v)\n']],
    ['the-same-three-shin-in-another-order-make-the-same-bytes'],
  ],
  [
    'garden-json-takes-both-shin-fields',
    [[G, "  if (has('shins') && has('shin'))\n    throw bad(", '  if (false)\n    throw bad(']],
    ['garden-json-shins-one-field-for-one-fact'],
  ],
  [
    'id-writes-shin-as-before',
    [
      [
        K,
        '    shins,\n    namespace: null,',
        '    shin: shins[0] ?? null,\n    ...(shins.length > 1 ? { shins } : {}),\n    namespace: null,',
      ],
    ],
    ['a-garden-with-no-shin-writes-an-empty-array-and-is-read-clean'],
  ],
  [
    'attest-signs-for-the-gardener',
    [
      [
        K,
        "    sig('guardian', locks.agents[GUARDIAN].signing_salt, body.guardian.fingerprint),\n    ...body.shin.map",
        "    sig('guardian', locks.agents[GUARDIAN].signing_salt, body.guardian.fingerprint),\n    sig('gardener', locks.agents[g.gardener].signing_salt, body.gardener.fingerprint),\n    ...body.shin.map",
      ],
    ],
    ['A6-A7-attest-writes-sequence-1-signs-the-root-the-guardian-and-every-shin-never-the-gardener-and-sends-nothing'],
  ],
  [
    'attest-sends',
    [
      [
        K,
        '  fs.writeFileSync(file, text);\n  const total = 3 + body.shin.length;',
        "  fs.writeFileSync(file, text);\n  await sendEnvelope(fs.readFileSync(file), { envelopeSha256: envelopeHash(body), rootFingerprint: body.garden['root-fingerprint'], sequence: body.sequence }, ctx.callHome);\n  const total = 3 + body.shin.length;",
      ],
    ],
    ['A6-A7-attest-writes-sequence-1-signs-the-root-the-guardian-and-every-shin-never-the-gardener-and-sends-nothing'],
  ],
  [
    'attest-writes-what-its-reader-refuses',
    [
      [
        K,
        "  if (bp.length) throw refuse(`${[...new Set(bp.map((x) => x.reason))].join(', ')}: ${bp[0].detail}; nothing written`);",
        '',
      ],
    ],
    ['attest-refuses-what-the-reader-refuses'],
  ],
  [
    'attest-writes-a-name',
    [
      [K, '      id: g.garden,\n      namespace:', '      id: g.garden,\n      name: g.name,\n      namespace:'],
      [
        K,
        "  if (bp.length) throw refuse(`${[...new Set(bp.map((x) => x.reason))].join(', ')}: ${bp[0].detail}; nothing written`);",
        '',
      ],
    ],
    ['no-planted-name-is-anywhere-in-the-envelopes-bytes'],
  ],
  [
    'attest-shin-in-garden-json-order',
    [[K, '    shin: shinOrder(shinsOf(g).map(entity)),', '    shin: shinsOf(g).map(entity),']],
    ['three-shin-in-another-garden-json-order-make-the-same-envelope'],
  ],
  [
    'consent-without-a-terminal',
    [[K, '  if (!term.interactive)\n    throw refuse(\n      "attest consent is', '  if (false)\n    throw refuse(\n      "attest consent is']],
    ['consent-refuses-without-a-terminal'],
  ],
  [
    'consent-takes-any-pair',
    [[K, "    if (typed !== [...body.guardian.id].slice(0, 2).join(''))", '    if (false)']],
    ['consent-refuses-a-pair-that-is-not-the-guardians'],
  ],
];

// The call home, 0.9.4 (spec §10 and §13: A1 to A12, A38 to A42, A47): each guard of the four fields, every shin's
// signature, the end date, the renewal, the one POST and the receipt, broken on purpose. P1's rows are
// test-attestation.mjs's; P2's are test-send.mjs's, against the core SEND_TEST_SRC_CORE names.
const CH = 'bonsai-garden-keys/lib/call-home.mjs';
const PK = 'bonsai-garden-sign/lib/published-keys.mjs';
const ROW = {
  A1: 'A1-sequence-absent-zero-fractional-or-a-string-is-sequence',
  A2: 'A2-release-absent-empty-spaced-or-65-characters-is-release',
  A3: 'A3-previous-present-at-1-absent-at-2-63-hex-or-upper-case-is-previous',
  A4: 'A4-a-shin-entry-without-its-signature-a-signature-without-its-entry-a-key-twice-or-out-of-order-is-signature-role',
  A5: 'A5-a-shin-signature-made-under-another-key-is-signature',
  A38: 'A38-expires-not-a-real-day-or-not-after-created-is-expires-absent-is-no-row-and-no-maximum',
  A47: 'A47-the-reader-reads-no-clock',
  A67: 'A6-A7-attest-writes-sequence-1-signs-the-root-the-guardian-and-every-shin-never-the-gardener-and-sends-nothing',
  ALREADY: 'A6-attest-over-an-unchanged-body-is-already-and-writes-nothing-and-asks-custody-nothing',
  A39: 'A39-the-end-date-is-a-choice-neither-both-or-a-past-day-is-refused',
  A40: 'A40-a-renewal-is-the-next-envelope-and-the-same-choice-again-is-already',
  A40C: 'A40-consent-shows-the-old-end-date-and-the-new-and-which-way-it-moved',
  A42: 'A42-status-says-the-end-date-from-files-alone-ends-due-lapsed-or-none',
  A7C: 'A7-consent-signs-on-the-guardians-pair-in-the-files-order-and-sends-nothing',
  TOUCH: 'attest-asks-custody-once-whatever-the-shin-count-and-consent-once',
  TAMPER: 'an-envelope-on-file-that-does-not-read-is-not-followed-and-one-from-before-0-9-4-is-made-afresh',
  S8A: 'A8-send-refuses-fewer-than-3-plus-shin-signatures-naming-attest-or-consent',
  S8B: 'A8-send-refuses-a-body-the-reader-refuses-and-one-the-pots-files-no-longer-make',
  S9: 'A9-send-posts-the-files-bytes-and-nothing-beside-them-to-the-pinned-address-moved-by-nothing',
  S10A: 'A10-a-receipt-unsigned-under-another-key-without-format-or-for-another-envelope-is-not-believed-and-not-written',
  S10B: 'A10-a-404-a-timeout-and-a-refused-connection-each-say-not-sent-name-attest-send-and-leave-the-envelope-as-it-was',
  S41: 'A41-send-refuses-a-list-lapsed-by-the-senders-day-naming-attest-until-and-sends-one-ending-today',
  S54A: 'A54-send-refuses-a-list-made-more-than-thirty-days-ago-before-any-request-naming-attest-and-sends-one-made-thirty-days-ago',
  S54B: 'A54-attest-over-an-unchanged-body-whose-list-is-older-than-thirty-days-writes-the-next-one-and-at-thirty-days-says-already',
  RED: 'the-transport-follows-no-redirect-a-301-302-307-or-308-is-refused-and-the-bytes-never-reach-another-host',
  KAN: 'the-reader-checks-four-kanji-not-four-characters-in-an-id-and-three-in-a-namespace',
  S67A: 'A67-the-pots-the-sending-rows-use-are-keyed-and-a-keyed-pot-sends',
  S67B: 'A67-an-open-pot-is-refused-in-the-words-of-section-10-with-no-request-no-receipt-no-change-and-no-read-of-custody',
  S67C: 'A67-every-state-that-is-not-exactly-keyed-refuses-says-the-lock-does-not-say-and-names-no-value-of-the-file',
  S67D: 'A67-the-tool-reads-the-lock-of-the-pot-it-is-given-and-not-the-working-directorys',
  S67E: 'A67-consent-over-an-open-pot-says-send-will-refuse-and-still-signs-status-says-not-sent-with-the-reason-attest-and-withdraw-work',
  S11B: 'A11-status-prints-the-sent-line-from-the-receipt-and-one-question-naming-the-root-and-takes-no-date-from-the-answer',
  S11C: 'A11-status-says-the-receipt-on-file-is-for-an-earlier-list-or-is-not-believed',
  S12: 'A12-withdraw-signs-only-as-the-root-names-the-envelopes-hash-and-refuses-a-headless-run',
  SNOKEY: 'a-send-needs-no-key-and-no-touch-and-no-network-but-the-door',
  L1: 'the-lookups-address-is-an-argument-and-its-default-is-the-pinned-constant-moved-by-nothing',
  L3: 'an-answer-with-a-date-or-a-lapsed-that-is-not-true-is-the-miss-and-a-lapsed-true-is-its-own',
  L4: 'the-receipts-adjudicator-believes-one-signed-for-this-envelope-and-no-other',
  L2: 'a-relayed-key-is-believed-under-the-verifier-key-for-the-root-asked-and-nothing-else',
  LHEX: 'a-fingerprint-that-is-not-32-lowercase-hex-is-refused-before-anything-is-posted',
  RU: 'a-receipt-check-given-no-format-or-no-expected-envelope-believes-nothing',
};
const SEND_NEW = 'const { file, env, body, parent, same } = envelopeForUse(ctx, \'attest send\');';
const CALL_HOME_MUTANTS = [
  // ── P1, the envelope's reader ──
  ['reader-takes-any-sequence', [[AT, '  if (!seqOk) no(R.SEQUENCE,', '  if (false) no(R.SEQUENCE,']], [ROW.A1], 'attestation'],
  [
    'reader-takes-any-release',
    [[AT, "  if (typeof rel !== 'string' || rel.length < 1 || rel.length > 64 || /\\s/.test(rel))\n    no(R.RELEASE,", '  if (false)\n    no(R.RELEASE,']],
    [ROW.A2],
    'attestation',
  ],
  [
    'reader-takes-previous-at-1',
    [[AT, '    else if (seqOk && seq === 1) no(R.PREVIOUS,', '    else if (false) no(R.PREVIOUS,']],
    [ROW.A3],
    'attestation',
  ],
  [
    'reader-takes-previous-absent-above-1',
    [[AT, '  } else if (seqOk && seq > 1) no(R.PREVIOUS,', '  } else if (false) no(R.PREVIOUS,']],
    [ROW.A3],
    'attestation',
  ],
  [
    'reader-lets-a-shin-signature-be-missing',
    [[AT, '      if (shins < entries.length) no(', '      if (false) no(']],
    [ROW.A4],
    'attestation',
  ],
  [
    'reader-lets-the-shin-signatures-sign-out-of-order',
    [[AT, '        if (other >= 0)\n          no(R.ROLE,', '        if (false)\n          no(R.ROLE,']],
    [ROW.A4],
    'attestation',
  ],
  [
    'reader-takes-a-shin-signature-with-no-entry',
    [[AT, '      if (!isObj(entry)) {\n        no(R.ROLE,', '      if (false) {\n        no(R.ROLE,']],
    [ROW.A4],
    'attestation',
  ],
  [
    'reader-does-not-check-a-shin-signature',
    [[AT, "      check(`shin[${at}]`, entry['public-key'], entry.fingerprint, s);", '      void 0;']],
    [ROW.A5],
    'attestation',
  ],
  ['reader-takes-any-end-date', [[AT, "  if ('expires' in body) {", '  if (false) {']], [ROW.A38], 'attestation'],
  [
    'reader-takes-an-end-date-not-after-created',
    [[AT, '    else if (isRealDay(body.created) && !(body.expires > body.created))', '    else if (false)']],
    [ROW.A38],
    'attestation',
  ],
  [
    'reader-caps-the-end-date',
    [
      [
        AT,
        '    else if (isRealDay(body.created) && !(body.expires > body.created))',
        "    else if (isRealDay(body.created) && (!(body.expires > body.created) || body.expires > '2027-11-30'))",
      ],
    ],
    [ROW.A38],
    'attestation',
  ],
  ['reader-reads-the-clock', [[AT, 'whyBad(g.id, Infinity)', 'whyBad(g.id)']], [ROW.A47], 'attestation'],
  // ── P1, the end date at home ──
  ['status-due-one-day-late', [[AT, 'days <= RENEWAL_DAYS', 'days < RENEWAL_DAYS']], [ROW.A42], 'attestation'],
  ['status-lapses-on-the-last-day', [[AT, '  if (days < 0) return', '  if (days <= 0) return']], [ROW.A42], 'attestation'],
  [
    'status-hides-the-renewal',
    [[K, "${e.state === 'due' ? ' · renewal due' : ''}", '']],
    [ROW.A42],
    'attestation',
  ],
  [
    'the-cost-of-none-drifts-from-the-spec',
    [[AT, "'This list never ends by itself.", "'This list rarely ends by itself."]],
    [ROW.A39, ROW.A40C],
    'attestation',
  ],
  [
    'attest-hides-the-cost-of-none',
    [[K, '  if (!body.expires) console.log(NO_END_DATE_COST);', '']],
    [ROW.A39],
    'attestation',
  ],
  ['attest-hides-the-limit', [[K, '  console.log(END_DATE_LIMIT);', '']], [ROW.A39], 'attestation'],
  ['consent-hides-the-cost-of-none', [[K, '    if (!body.expires) term.say(NO_END_DATE_COST);', '']], [ROW.A40C], 'attestation'],
  // ── P1, attest ──
  [
    'attest-defaults-the-end-date',
    [[K, '  if ((until === undefined && !none) || (until !== undefined && none))', '  if (false)']],
    [ROW.A39],
    'attestation',
  ],
  ['attest-takes-a-day-not-after-today', [[K, '    if (!(until > today))', '    if (false)']], [ROW.A39], 'attestation'],
  [
    'attest-rewrites-an-unchanged-list',
    [[K, '  const same = chained && contentKey(was.body) === contentKey(probe.body) && !stale;', '  const same = false;']],
    [ROW.ALREADY],
    'attestation',
  ],
  [
    'already-compares-the-day',
    [[AT, 'const { sequence: _s, previous: _p, created: _c, release: _r, ...rest } = body;', 'const { sequence: _s, previous: _p, release: _r, ...rest } = body;']],
    [ROW.ALREADY],
    'attestation',
  ],
  [
    'already-ignores-the-end-date',
    [[AT, '  return canonical(rest);', '  const { expires: _e, ...r2 } = rest;\n  return canonical(r2);']],
    [ROW.A40],
    'attestation',
  ],
  [
    'attest-chains-to-nothing',
    [[K, 'previous: envelopeHash(was.body), release, ...choice }', "previous: '0'.repeat(64), release, ...choice }"]],
    [ROW.A40],
    'attestation',
  ],
  [
    'attest-writes-null-for-no-end-date',
    [[K, '    ...(over.expires !== undefined ? { expires: over.expires } : {}),\n    sequence: over.sequence,', '    expires: over.expires ?? null,\n    sequence: over.sequence,']],
    [ROW.A67],
    'attestation',
  ],
  [
    'attest-skips-the-shin-signatures',
    [[K, "    ...body.shin.map((e) => sig('shin', saltOf.get(e.fingerprint), e.fingerprint)),\n  ];", '  ];']],
    [ROW.A67],
    'attestation',
  ],
  [
    'attest-reads-custody-per-shin',
    [[K, '  const { hex } = await readMaster(ctx, g); // ONE read of custody for the whole set: every key below derives from it in memory', '  const { hex } = await readMaster(ctx, g); // ONE read of custody for the whole set: every key below derives from it in memory\n  for (const _e of body.shin) await readMaster(ctx, g);']],
    [ROW.TOUCH],
    'attestation',
  ],
  [
    'attest-follows-an-envelope-no-reader-takes',
    [[K, '    if (wp.length)\n      throw refuse(\n        `the envelope on file does not read', '    if (false)\n      throw refuse(\n        `the envelope on file does not read']],
    [ROW.TAMPER],
    'attestation',
  ],
  [
    'consent-sends',
    [[K, '  console.log(`not sent: consent sends nothing; attest send --pot ${ctx.pot} is the one sender`);', "  await sendEnvelope(fs.readFileSync(file), { envelopeSha256: envelopeHash(body), rootFingerprint: body.garden['root-fingerprint'], sequence: body.sequence }, ctx.callHome);\n  console.log(`not sent: consent sends nothing; attest send --pot ${ctx.pot} is the one sender`);"]],
    [ROW.A7C],
    'attestation',
  ],
  [
    'consent-puts-his-signature-last',
    [[K, '    env.signatures.splice(2, 0, {', '    env.signatures.splice(env.signatures.length, 0, {']],
    [ROW.A7C],
    'attestation',
  ],
  // ── P2, sending ──
  [
    'send-takes-fewer-signatures',
    [[K, '  if (env.signatures.length < want) {', '  if (false) {']],
    [ROW.S8A],
    'send',
  ],
  [
    'send-skips-the-reader',
    [[K, '  if (shape.length)\n    throw refuse(`${shape[0].reason}: ${shape[0].detail}; not sent.', '  if (false)\n    throw refuse(`${shape[0].reason}: ${shape[0].detail}; not sent.']],
    [ROW.S8B],
    'send',
  ],
  [
    'send-skips-the-pots-files',
    [[K, "  if (!same) throw refuse(`${file} is not the body this garden's files make; not sent.", "  if (false) throw refuse(`${file} is not the body this garden's files make; not sent."]],
    [ROW.S8B],
    'send',
  ],
  [
    'send-takes-a-lapsed-list',
    [[K, '  if (env.body.expires !== undefined && env.body.expires < ctx.today())', '  if (false)']],
    [ROW.S41],
    'send',
  ],
  [
    'send-refuses-only-an-open-lock',
    [
      [K, 'const says = lockSays(ctx.pot);\n  if (!says.keyed) throw refuse(lockNote(says));', 'const says = lockSays(ctx.pot);\n  if (says.open) throw refuse(lockNote(says));'],
    ],
    [ROW.S67C],
    'send',
  ],
  [
    'send-reads-the-working-directorys-lock',
    [
      [K, 'const says = lockSays(ctx.pot);\n  if (!says.keyed) throw refuse(lockNote(says));', 'const says = lockSays(process.cwd());\n  if (!says.keyed) throw refuse(lockNote(says));'],
    ],
    [ROW.S67D],
    'send',
  ],
  [
    'send-sends-and-then-reports-the-refusal',
    [
      [K, 'async function cmdAttestSend(ctx) {\n  await refuseUnlessKeyed(ctx);\n', 'async function cmdAttestSend(ctx) {\n'],
      [K, '  if (!r.ok) throw halt(`not sent: ${r.why}. Nothing was changed here; run attest send again when you wish`);\n', '  await refuseUnlessKeyed(ctx);\n  if (!r.ok) throw halt(`not sent: ${r.why}. Nothing was changed here; run attest send again when you wish`);\n'],
    ],
    [ROW.S67B],
    'send',
  ],
  [
    'send-judges-by-the-envelope-and-not-the-lock',
    [
      [K, 'const says = lockSays(ctx.pot);\n  if (!says.keyed) throw refuse(lockNote(says));', 'const says = { keyed: !!readJson(P.attestation(ctx.pot)) };\n  if (!says.keyed) throw refuse(lockNote(says));'],
    ],
    [ROW.S67B, ROW.S67C],
    'send',
  ],
  [
    'send-asks-the-origin-whether-it-takes-the-garden',
    [
      [K, 'const says = lockSays(ctx.pot);\n  if (!says.keyed) throw refuse(lockNote(says));', "const says = lockSays(ctx.pot);\n  lookupFingerprint({ fingerprint: '0'.repeat(32), fetchImpl: ctx.callHome.fetchImpl, pinnedKey: ctx.callHome.pinnedKey });\n  if (!says.keyed) throw refuse(lockNote(says));"],
    ],
    [ROW.S67B],
    'send',
  ],
  [
    'send-reads-custody-to-decide',
    [
      [K, 'const says = lockSays(ctx.pot);\n  if (!says.keyed) throw refuse(lockNote(says));', "const says = lockSays(ctx.pot);\n  await readMaster(ctx, garden(ctx));\n  if (!says.keyed) throw refuse(lockNote(says));"],
    ],
    [ROW.S67B],
    'send',
  ],
  [
    'withdraw-refuses-an-open-garden-too',
    [
      [K, 'async function cmdAttestWithdraw(ctx) {\n  const term = ctx.terminal;\n', 'async function cmdAttestWithdraw(ctx) {\n  await refuseUnlessKeyed(ctx);\n  const term = ctx.terminal;\n'],
    ],
    [ROW.S67E],
    'send',
  ],
  [
    'consent-refuses-an-open-garden',
    [
      [K, 'async function cmdAttestConsent(ctx) {\n  const term = ctx.terminal;\n', 'async function cmdAttestConsent(ctx) {\n  await refuseUnlessKeyed(ctx);\n  const term = ctx.terminal;\n'],
    ],
    [ROW.S67E],
    'send',
  ],
  [
    'attest-refuses-to-write-for-an-open-garden',
    [
      [K, '  // the end date is his choice and has no default: a silent default would be a decision made for him (§10)\n  const today = ctx.today();', '  await refuseUnlessKeyed(ctx);\n  // the end date is his choice and has no default: a silent default would be a decision made for him (§10)\n  const today = ctx.today();'],
    ],
    [ROW.S67E],
    'send',
  ],
  [
    'the-refusal-prints-a-value-of-the-lock',
    [
      [K, '(${says.why}), and the tool does not send what it cannot tell. Nothing was sent', '(${says.why}: ${says.value}), and the tool does not send what it cannot tell. Nothing was sent'],
    ],
    [ROW.S67C],
    'send',
  ],
  [
    'the-words-differ-between-a-seat-and-a-bare-shell',
    [
      [K, 'const says = lockSays(ctx.pot);\n  if (!says.keyed) throw refuse(lockNote(says));', "const says = lockSays(ctx.pot);\n  if (!says.keyed) throw refuse(ctx.terminal.interactive ? lockNote(says).replace('Not sent:', 'Not sent -') : lockNote(says));"],
    ],
    [ROW.S67B],
    'send',
  ],
  [
    'transport-follows-a-redirect',
    [[CH, "      redirect: 'error',\n      signal: AbortSignal.timeout(timeoutMs)", "      redirect: 'follow',\n      signal: AbortSignal.timeout(timeoutMs)"]],
    [ROW.RED],
    'send',
  ],
  [
    'lookup-follows-a-redirect',
    [[PK, "      redirect: 'error', // never followed: the address is the constant's, and a redirect would send the bytes on to a host it never named\n", "      redirect: 'follow',\n"]],
    [ROW.RED],
    'send',
  ],
  [
    'reader-counts-an-id-and-not-its-kanji',
    [['bonsai-garden-keys/lib/attestation.mjs', '[...e.id].length === 4 && [...e.id].every(isKanji);', '[...e.id].length === 4;']],
    [ROW.KAN],
    'attestation',
  ],
  [
    'reader-counts-a-namespace-and-not-its-kanji',
    [['bonsai-garden-keys/lib/attestation.mjs', ' && [...ns].every(isKanji);', ';']],
    [ROW.KAN],
    'attestation',
  ],
  [
    'send-takes-a-stale-list',
    [[K, '  if (age > FRESH_DAYS)\n    throw refuse(', '  if (false)\n    throw refuse(']],
    [ROW.S54A],
    'send',
  ],
  [
    'send-counts-thirty-days-as-stale',
    [[K, '  if (age > FRESH_DAYS)\n    throw refuse(', '  if (age >= FRESH_DAYS)\n    throw refuse(']],
    [ROW.S54A],
    'send',
  ],
  [
    'send-counts-from-another-day-than-the-senders',
    [[K, 'const age = ageDays(env.body.created, ctx.today());', "const age = ageDays(env.body.created, env.body.created);"]],
    [ROW.S54A],
    'send',
  ],
  [
    'attest-says-already-over-a-list-too-old-to-send',
    [[K, 'const stale = chained && ageDays(was.body.created, today) > FRESH_DAYS;', 'const stale = false;']],
    [ROW.S54B],
    'send',
  ],
  [
    'attest-renews-at-thirty-days',
    [[K, 'ageDays(was.body.created, today) > FRESH_DAYS;\n  const same', 'ageDays(was.body.created, today) >= FRESH_DAYS;\n  const same']],
    [ROW.S54B],
    'send',
  ],
  [
    'attest-renews-a-list-that-is-not-too-old',
    [[K, 'ageDays(was.body.created, today) > FRESH_DAYS;\n  const same', 'ageDays(was.body.created, today) > 0;\n  const same']],
    [ROW.S54B],
    'send',
  ],
  [
    'send-refuses-the-last-day',
    [[K, 'env.body.expires < ctx.today())', 'env.body.expires <= ctx.today())']],
    [ROW.S41],
    'send',
  ],
  [
    'send-adds-a-header',
    [[CH, "      headers: { 'Content-Type': 'application/json' },", "      headers: { 'Content-Type': 'application/json', 'X-Garden': 'x' },"]],
    [ROW.S9],
    'send',
  ],
  [
    'send-adds-bytes',
    [[CH, '      body: bytes,\n', "      body: Buffer.concat([bytes, Buffer.from('\\n')]),\n"]],
    [ROW.S9],
    'send',
  ],
  [
    'send-address-from-the-environment',
    [[CH, '  return post(PUBLISHED_ATTEST_URL, bytes, expect,', '  return post(process.env.BONSAI_ATTEST_URL || PUBLISHED_ATTEST_URL, bytes, expect,']],
    [ROW.S9, ROW.L1],
    'send',
  ],
  [
    'send-retries',
    [[CH, '  const r = await httpPost(url, bytes, { fetchImpl });', '  let r = await httpPost(url, bytes, { fetchImpl });\n  if (!r.ok) r = await httpPost(url, bytes, { fetchImpl });']],
    [ROW.S10B],
    'send',
  ],
  [
    'receipt-signature-unchecked',
    [[PK, '  if (!(await answerSigHolds(r, pinnedKey)))', '  if (false)']],
    [ROW.S10A, ROW.L4],
    'send',
  ],
  [
    'receipt-for-another-envelope',
    [[PK, '    r.envelope_sha256 !== expect?.envelopeSha256 ||', '    false ||']],
    [ROW.S10A, ROW.L4],
    'send',
  ],
  ['receipt-without-format', [[PK, '  if (r.format !== format) return no(', '  if (false) return no(']], [ROW.S10A, ROW.L4], 'send'],
  ['receipt-not-ok', [[PK, "  if (r.ok !== true) return no('receipt-refused'", "  if (false) return no('receipt-refused'"]], [ROW.L4], 'send'],
  [
    'status-believes-any-receipt',
    [[K, "  if (!adj.ok)\n    return [\n      'sent',", "  if (false)\n    return [\n      'sent',"]],
    [ROW.S11C],
    'send',
  ],
  [
    'lookup-reads-a-date-from-the-answer',
    [[PK, "  if (dated(a) || dated(rel) || extra || hasDay(a) || ('lapsed' in a && a.lapsed !== true)) return { status: 'miss' };", "  if (false) return { status: 'miss' };"]],
    [ROW.L3, ROW.S11B],
    'send',
  ],
  [
    'lookup-created-is-no-date',
    [[PK, "const DATE_KEYS = ['until', 'expires', 'created', 'garden'];", "const DATE_KEYS = ['until', 'expires', 'garden'];"]],
    [ROW.L3],
    'send',
  ],
  [
    'lookup-takes-any-key-in-relayed',
    [[PK, "  const extra = rel && typeof rel === 'object' && Object.keys(rel).some((k) => !RELAYED_KEYS.has(k));", '  const extra = false;']],
    [ROW.L3],
    'send',
  ],
  [
    'lookup-reads-no-day-by-shape',
    [[PK, "|| extra || hasDay(a) ||", "|| extra ||"]],
    [ROW.L3],
    'send',
  ],
  [
    'lookup-shape-rule-reads-the-issue-time',
    [[PK, "const NOT_ABOUT_THE_LIST = new Set(['verified_at', 'timestamp', 'response_sig']);", "const NOT_ABOUT_THE_LIST = new Set(['response_sig']);"]],
    [ROW.L3],
    'send',
  ],
  [
    'lookup-takes-ok-beside-lapsed',
    [[PK, "  if (a.ok === true && a.lapsed === true)\n    return { status: 'answer-malformed',", "  if (false)\n    return { status: 'answer-malformed',"]],
    [ROW.L3],
    'send',
  ],
  [
    'lookup-skips-the-echo',
    [[PK, '  if (a.fingerprint !== fingerprint)\n    return', '  if (false)\n    return']],
    [ROW.L2, ROW.L3, ROW.S11B],
    'send',
  ],
  [
    'lookup-echo-unchecked-on-a-relayed-answer',
    [[PK, '  if (a.fingerprint !== fingerprint)\n    return', '  if (a.lapsed === true && a.fingerprint !== fingerprint)\n    return']],
    [ROW.L2],
    'send',
  ],
  [
    'lookup-echo-unchecked-on-a-lapsed-answer',
    [[PK, '  if (a.fingerprint !== fingerprint)\n    return', '  if (a.lapsed !== true && a.fingerprint !== fingerprint)\n    return']],
    [ROW.L3],
    'send',
  ],
  [
    'lookup-posts-any-fingerprint',
    [[PK, "  if (typeof fingerprint !== 'string' || !HEX32.test(fingerprint))\n    return { status: 'bad-fingerprint'", "  if (false)\n    return { status: 'bad-fingerprint'"]],
    [ROW.LHEX],
    'send',
  ],
  [
    'lookup-hex-takes-upper-case',
    [[PK, "  if (typeof fingerprint !== 'string' || !HEX32.test(fingerprint))", "  if (typeof fingerprint !== 'string' || !/^[0-9a-fA-F]{32}$/.test(fingerprint))"]],
    [ROW.LHEX],
    'send',
  ],
  [
    'lookup-hex-unanchored',
    [[PK, "  if (typeof fingerprint !== 'string' || !HEX32.test(fingerprint))", "  if (typeof fingerprint !== 'string' || !/^[0-9a-f]{32}/.test(fingerprint))"]],
    [ROW.LHEX],
    'send',
  ],
  [
    'lookup-hex-takes-a-non-string',
    [[PK, "  if (typeof fingerprint !== 'string' || !HEX32.test(fingerprint))", '  if (!HEX32.test(fingerprint))']],
    [ROW.LHEX],
    'send',
  ],
  [
    'receipt-checked-against-no-format',
    [[PK, "  if (typeof format !== 'string' || !format)\n    return no('receipt-unchecked'", "  if (false)\n    return no('receipt-unchecked'"]],
    [ROW.RU],
    'send',
  ],
  [
    'receipt-checked-against-no-envelope',
    [[PK, "  if (\n    !expect ||\n    typeof expect !== 'object' ||", "  if (\n    false ||\n    typeof expect !== 'object' ||"]],
    [ROW.RU],
    'send',
  ],
  [
    'receipt-takes-any-expected-hash',
    [[PK, '    !HEX64.test(expect.envelopeSha256) ||', '    false ||']],
    [ROW.RU],
    'send',
  ],
  [
    'receipt-takes-any-expected-root',
    [[PK, '    !HEX32.test(expect.rootFingerprint) ||', '    false ||']],
    [ROW.RU],
    'send',
  ],
  [
    'receipt-takes-a-blank-sequence',
    [[PK, "    ('sequence' in expect && !(Number.isSafeInteger(expect.sequence) && expect.sequence >= 1))", '    false']],
    [ROW.RU],
    'send',
  ],
  [
    'lookup-asks-more-than-the-root',
    [[PK, '    body: { fingerprint },', "    body: { fingerprint, card: 'x' },"]],
    [ROW.L1, ROW.S11B],
    'send',
  ],
  [
    'lookup-ignores-its-address-argument',
    [[PK, '    url,\n    body: { fingerprint },', '    url: PUBLISHED_VERIFY_URL,\n    body: { fingerprint },']],
    [ROW.L1],
    'send',
  ],
  [
    'lookup-default-from-the-environment',
    [[PK, '  url = PUBLISHED_VERIFY_URL,\n  retry,\n}) {\n  if (typeof fingerprint', '  url = process.env.BONSAI_VERIFY_URL || PUBLISHED_VERIFY_URL,\n  retry,\n}) {\n  if (typeof fingerprint']],
    [ROW.L1],
    'send',
  ],
  [
    'withdraw-without-a-terminal',
    [[K, '  if (!term.interactive)\n    throw refuse(\n      "attest withdraw is', '  if (false)\n    throw refuse(\n      "attest withdraw is']],
    [ROW.S12],
    'send',
  ],
  [
    'withdraw-signs-as-the-guardian',
    [[K, "      signature: signData(hex, rootSalt(g.garden), bytes).toString('base64'),", "      signature: signData(hex, readLocks(ctx.pot).agents[GUARDIAN].signing_salt, bytes).toString('base64'),"]],
    [ROW.S12],
    'send',
  ],
  [
    'withdraw-names-no-hash',
    [[K, '    envelope_sha256: envelopeHash(env.body),\n    created: ctx.today(),', "    envelope_sha256: 'e'.repeat(64),\n    created: ctx.today(),"]],
    [ROW.S12],
    'send',
  ],
  [
    'send-reads-custody',
    [[K, `  ${SEND_NEW}`, `  const { g, file, env, body, parent, same } = envelopeForUse(ctx, 'attest send');\n  await readMaster(ctx, g);`]],
    [ROW.SNOKEY],
    'send',
  ],
];

// One mutant runs a few cases, the control every case of a suite in one process: 77 of them took 811 s alone (Fuji-shin, 27 Dec 2026), and a
// control cut off at 900 s refused a good release. Whoever runs the suite whole allows four hours for one run.
const LIMIT = control ? 7_200_000 : 900_000;
function runSuite(suite, dir, cases) {
  return (
    suite === 'keys'
      ? spawnSync(process.execPath, [path.join(HERE, 'test-keys.mjs'), '--only', cases.join(',')], {
          env: { ...process.env, KEYS_SKILL_DIR: path.join(dir, 'bonsai-garden-keys'), KEYS_TEST_TMP: TMP },
          encoding: 'utf8',
          timeout: LIMIT,
        })
      : suite === 'release-record'
        ? spawnSync(process.execPath, [path.join(HERE, 'test-release-record.mjs')], {
            env: { ...process.env, RELEASE_TEST_SRC_CORE: dir, KEYS_TEST_TMP: TMP },
            encoding: 'utf8',
            timeout: LIMIT,
          })
        : suite === 'send'
          ? spawnSync(process.execPath, [path.join(HERE, 'test-send.mjs'), '--only', cases.join(',')], {
              env: { ...process.env, SEND_TEST_SRC_CORE: dir, KEYS_TEST_TMP: TMP },
              encoding: 'utf8',
              timeout: LIMIT,
            })
          : spawnSync(process.execPath, [path.join(HERE, 'test-attestation.mjs'), '--only', cases.join(',')], {
              env: { ...process.env, ATTEST_TEST_SRC_CORE: dir, KEYS_TEST_TMP: TMP },
              encoding: 'utf8',
              timeout: LIMIT,
            })
  );
}

let killed = 0,
  survived = 0,
  broken = 0,
  ran = 0;
const ALL = [
  ...MUTANTS,
  ...RELEASE_MUTANTS.map((m) => [...m, 'release-record']),
  ...ATTEST_MUTANTS.map((m) => [...m, 'attestation']),
  ...CALL_HOME_MUTANTS,
];
if (list) {
  for (const [name] of ALL) console.log(name);
  fs.rmSync(TMP, { recursive: true, force: true }); // its own empty scratch directory, made above
  process.exit(0);
}
// Copy the three skills, unmutated, where a suite of this kind reads them (as a mutant's copy is made, below).
function copyFor(suite, dir) {
  const into = suite === 'keys' ? dir : path.join(dir, 'skills');
  for (const s of ['bonsai-garden-keys', 'bonsai-garden-sign', 'bonsai-garden-mark']) {
    fs.cpSync(path.join(SKILLS, s), path.join(into, s), { recursive: true });
  }
  if (suite !== 'keys') {
    fs.mkdirSync(path.join(dir, 'tools'), { recursive: true });
    fs.copyFileSync(path.join(SKILLS, '..', 'tools', 'ulid.py'), path.join(dir, 'tools', 'ulid.py'));
    // the attestation suite reads its COST sentence from the spec of the core under test. Without the spec in the copy, A39 and
    // A40's consent row were red under every mutant, so a kill resting on them alone was false (the control's first real run,
    // 25 Dec: 135 of 139)
    fs.mkdirSync(path.join(dir, 'rituals', 'specs'), { recursive: true });
    fs.copyFileSync(
      path.join(SKILLS, '..', 'rituals', 'specs', 'spec-gardeners-keys.md'),
      path.join(dir, 'rituals', 'specs', 'spec-gardeners-keys.md'),
    );
  }
}
if (control) {
  const want = new Map(); // suite -> every case a mutant of that suite names
  for (const [, , cases, suite = 'keys'] of ALL) {
    if (!want.has(suite)) want.set(suite, new Set());
    for (const c of cases) want.get(suite).add(c);
  }
  let green = 0,
    total = 0;
  for (const [suite, set] of want) {
    const cases = [...set];
    const dir = path.join(TMP, `control-${suite}`);
    copyFor(suite, dir);
    const r = runSuite(suite, dir, cases);
    const out = r.stdout || '';
    const red = cases.filter((c) => !new RegExp(`^PASS  ${c}\\b`, 'm').test(out));
    total += cases.length;
    green += cases.length - red.length;
    if (r.status === 0 && !red.length) console.log(`CONTROL   ${suite}  — ${cases.length} case(s) green, unmutated`);
    else
      console.log(
        `RED       ${suite}  — exit ${r.status}; ${red.length} of ${cases.length} case(s) not PASS unmutated: ${red.slice(0, 12).join(', ')}\n${(out + (r.stderr || ''))
          .split('\n')
          .filter((l) => /^(FAIL|Error|\s+at )/.test(l))
          .slice(0, 8)
          .map((l) => `            ${l.slice(0, 160)}`)
          .join('\n')}`,
      );
    if (r.status !== 0 && !red.length) green -= cases.length; // every case said PASS, yet the suite exited non-zero: not green
  }
  console.log(`control: ${green} of ${total} cases green`);
  fs.rmSync(TMP, { recursive: true, force: true }); // its own scratch, made above
  process.exit(green === total ? 0 : 1);
}
for (const [i, [name, edits, cases, suite = 'keys']] of ALL.entries()) {
  if (shard && i % shard.n !== shard.k - 1) continue;
  if (only && !only.includes(name)) continue;
  ran++;
  const dir = path.join(TMP, name);
  const into = dry ? SKILLS : suite === 'keys' ? dir : path.join(dir, 'skills'); // dry: the real tree, read only
  if (!dry) copyFor(suite, dir);
  let bad = null;
  const edited = new Map(); // dry: each file's text as the edits before this one left it, never written
  for (const [file, find, repl] of edits) {
    const p = path.join(into, file);
    const src = edited.get(p) ?? fs.readFileSync(p, 'utf8');
    const count = src.split(find).length - 1;
    if (count !== 1) {
      bad = `${file}: the replacement matches ${count} times, not once`;
      break;
    }
    if (dry)
      edited.set(
        p,
        src.replace(find, () => repl),
      );
    else
      fs.writeFileSync(
        p,
        src.replace(find, () => repl),
      );
  }
  if (bad) {
    broken++;
    console.log(`BROKEN    ${name}  — ${bad}`);
    continue;
  }
  if (dry) {
    console.log(`MATCHES   ${name}`);
    continue;
  }
  const r = runSuite(suite, dir, cases);
  const out = r.stdout || '';
  const red = cases.filter((c) => new RegExp(`^FAIL  ${c}\\b`, 'm').test(out));
  if (r.status !== 0 && red.length === cases.length) {
    killed++;
    console.log(`KILLED    ${name}  — red: ${red.join(', ')}`);
  } else {
    survived++;
    console.log(
      `SURVIVED  ${name}  — ${cases.length - red.length} of ${cases.length} case(s) stayed green\n${out
        .split('\n')
        .filter((l) => /^(PASS|FAIL)/.test(l))
        .map((l) => `            ${l.slice(0, 160)}`)
        .join('\n')}`,
    );
  }
}
console.log(
  dry
    ? `\n${ran - broken}/${ran} replacements match once${broken ? `, ${broken} BROKEN` : ''}; nothing was run`
    : `\n${killed}/${ran} mutants killed${survived ? `, ${survived} SURVIVED` : ''}${broken ? `, ${broken} BROKEN` : ''}   (scratch: ${TMP})`,
);
console.log(`mutants: ran ${ran} of ${ALL.length}${shard ? ` shard ${shard.k}/${shard.n}` : ''}`);
if (dry) fs.rmSync(TMP, { recursive: true, force: true }); // its own empty scratch directory, made above
process.exit(survived || broken ? 1 : 0);
