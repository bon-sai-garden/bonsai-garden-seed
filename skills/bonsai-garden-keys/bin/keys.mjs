#!/usr/bin/env node
// ---
// id: 01M498HC6FG37QTV44TVH7TTFG
// title: The gardener's keys, one binary, the arc's verbs in order
// type: script
// tended-by: baisai
// created: 2026-10-06
// updated: 2026-12-30
// ---
//
// keys.mjs — spec-gardeners-keys.md §2: detect, id, mint, recover, namespace, identity, derive,
// seed, verify, attest, and status; past the arc, seal-staged, install-runtime and fill-bodies
// (planting 7c); beside identity, check-pair (lib/pair.mjs: one answer to "is this pair free?",
// given by both, and the pair in kanji or by index, B10-44 and B10-47). Bonsai runs the same
// binary the gardener does; there is no --walk flag and no second code path. Exit: 0 done · 2 refused (one line: why, and what to do) ·
// 3 halt (the state cannot be determined) · 64 usage. A refusal never writes.
//
// The master salt is read from custody once per verb, kept in memory, and never printed, logged,
// written outside custody and the sealed export, or put on a command line (test-keys.mjs greps).
// A CLOSED garden (lib/closed-gardens.mjs) is the exception: its salt is its gate's alone. seal-write and
// seal-staged ask the gate; every other verb that would read or ask after the item stops by name.
//
// Two verbs believe something they did not make, and ask the origin for it: namespace
// and identity read the shipped reserved-marks.json, believed only on bon-sai.garden's signed
// answer for the sealed release manifest that carries it, or with none for the set's own seal by
// mori-shin (spec §6.4; there is no flag that names another file). One question per planting:
// namespace keeps the answer's record in garden.json under the root's seal, identity takes it
// under that seal (and, before it locks, under the key custody gives), and seed spends it.
// Seed confirms Bonsai's entry with its own question before it writes (§8.1). Unreachable halts (3): no cache,
// no offline mode, no --trust-file. The question goes through bonsai-garden-mark's origin.mjs;
// cli(argv, { origin }) takes another one only from a caller in process (the suites' fake site),
// never from a flag, a file or the environment.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import readline from 'node:readline';
import { backends, offered, detect, RANK, FLOOR, CustodyError, randomSalt } from '../lib/custody.mjs';
import { sealEnvelope, openEnvelope, envelopePayload } from '../lib/envelope.mjs';
import {
  rootSalt,
  today,
  keyOf,
  sealWith,
  P,
  readJson,
  jsonText,
  writeJson,
  readLocks,
  keyOnFile,
  writeKey,
  fpIndices,
  withinByInode,
  publicMaterialProblems,
  rootSealProblem,
  companionsOf,
  UNKNOWN_PRONOUNS,
} from '../lib/garden.mjs';
import { searchSigning, describeEstimate } from '../lib/search-signing.mjs';
import { sendEnvelope, sendWithdrawal } from '../lib/call-home.mjs';
import { WORKSHOP_VERIFY_PK, adjudicateReceipt, lookupFingerprint } from '../../bonsai-garden-sign/lib/published-keys.mjs';
import {
  FORMAT as ATTESTATION,
  signedBytes,
  canonical,
  bodyProblems,
  envelopeProblems,
  envelopeHash,
  shinOrder,
  isRealDay,
  oneYearAfter,
  endState,
  ageDays,
  FRESH_DAYS,
  contentKey,
  NO_END_DATE_COST,
  END_DATE_LIMIT,
} from '../lib/attestation.mjs';
import { fileURLToPath } from 'node:url';
import {
  searchNamespace,
  chars,
  attempts,
  GUARDIAN,
  lockForm,
  checkLocks,
  markRate,
  MARK_DIGEST_KEYED,
} from '../../bonsai-garden-mark/namespace.mjs';
import { realDeriveSaltSecret } from '../lib/salt-secret.mjs';
import { loadReservedSet, checkoutOf, SHIPPED } from '../../bonsai-garden-mark/reserved-marks.mjs';
import { releaseOf } from '../../bonsai-garden-mark/release-manifest.mjs';
import { makeOrigin, countProblem } from '../../bonsai-garden-mark/origin.mjs';
import { v2SchemaProblem } from '../../bonsai-garden-sign/lib/seal-v2.mjs';
import { signData, verifySignature } from '../../bonsai-garden-sign/lib/derive-key.mjs';
import { potVerdict, NOT_LAB_NOTE, labNote } from '../lib/pot-verdict.mjs';
import {
  packageEntryFor,
  verifyRegisteredPackage,
  checkAcceptedPassport,
  LEDGER_DIR,
  carriedVerdict,
} from '../lib/published-package.mjs';
import { sealedPackageOf } from '../lib/package-guard.mjs';
import { newUlid, whyBad } from '../../bonsai-garden-sign/lib/ulid-rule.mjs';
import { creditInfo, sealRole } from '../../bonsai-garden-sign/lib/credit.mjs';
import { readSealPolicy, prepareV2, nowUtc, v2Payload, V2_OPTIONAL } from '../../bonsai-garden-sign/lib/seal-v2.mjs';
import { findSidecar, targetPathFor, sidecarPathFor, writeSealSidecar } from '../../bonsai-garden-sign/lib/sidecar-format.mjs';
import { askGate } from '../../bonsai-garden-sign/sign-service.mjs';
import { isClosed } from '../lib/closed-gardens.mjs';
import { spawnSync } from 'node:child_process';
import { installRuntime } from '../lib/install-runtime.mjs';
import { fillBodies } from '../lib/fill-bodies.mjs';
import {
  writeDocs,
  sign as signCertificate,
  verify as verifyCertificates,
  roleFor,
  passportRel,
  passportAt,
  CovenantRefusal,
} from '../lib/covenant.mjs';
import { plantHomes } from '../lib/homes.mjs';
import * as PV from '../lib/passport-verbs.mjs';
import { heldFor, takeOwnership } from '../lib/take-ownership.mjs';
import { resolvePair, pairLine, ruleFinding, takenFinding, pairFindings, PairError } from '../lib/pair.mjs';

const WITHDRAWAL_FORMAT = 'bonsai-garden-withdrawal/1';

class Exit extends Error {
  constructor(code, msg) {
    super(msg);
    this.exit = code;
  }
}
const refuse = (m) => new Exit(2, m);
const halt = (m) => new Exit(3, m);
const usage = (m) => new Exit(64, m);

const SLUG_RE = /^[a-z0-9][a-z0-9-]*$/;
const NAME_RE = /^[a-z][a-z0-9-]{1,30}$/;
const BOOL = new Set([
  'no-guardian',
  'lab-preview',
  'passphrase-stdin',
  'check',
  'sign',
  'certificate',
  'candidates',
  'all',
  'upgrade',
  'renew',
  'no-end-date',
  'created',
  'published-keys',
  'take-ownership',
]);
const KNOWN = new Set([
  'pot',
  'backends',
  'keychain',
  'op-vault',
  'name',
  'gardener',
  'shin',
  'out',
  'file',
  'pair',
  'fp-attests',
  'pick',
  'candidates',
  'all',
  'upgrade',
  'bonsai-entry',
  'keys',
  'no-guardian',
  'lab-preview',
  'passphrase-stdin',
  'check',
  'as',
  'from',
  'into',
  'choices',
  'for',
  'renew',
  'pair-index',
  'until',
  'no-end-date',
  'role',
  'created',
  'sign',
  'certificate',
  'kin',
  'to',
  'to-root',
  'residence',
  'account',
  'words',
  'host-slug',
  'suitcase',
  'expect',
  'consent',
  'passport',
  'exit',
  'slug',
  'home-pot',
  'package',
  'pin-root',
  'pins',
  'published-keys',
  'origin-root',
  'keyring-root',
  'attest-keys',
  'attest-root',
  'take-ownership',
]);

const USAGE = `keys.mjs — the gardener's keys (spec-gardeners-keys.md), verbs in the arc's order:

  detect   --pot <dir>                              what custody this host has, and: mint · derive · cannot tell
  id       --pot <dir> --name <romaji> --gardener <slug> [--shin <slug>[,<slug>...]]   no --shin: no companion
  mint     --pot <dir> [--lab-preview]              32 bytes into custody; prints the root fingerprint only
  recover  export --pot <dir> --out <file>          the sealed backup, by your hand, once
  recover  drill  --pot <dir> --file <export>       decrypt in memory, compare the root: ok (mandatory before namespace)
  recover  restore --pot <dir> --file <export>      a new or wiped host: back into custody, then the drill
  namespace --pot <dir>                             three kanji, the third 庭, none matching the shipped reserved rule
  identity <slug> --pot <dir> --pair 〇〇 [--candidates | --pick <1-5>] [--fp-attests 2]
  identity <slug> --pot <dir> --pair-index <a>,<b> [--candidates | --pick <1-5>] [--fp-attests 2]
                                                    the same pair by its two numbers in the published vocabulary
                                                    (kanji-1024-v1.2.json), plain ASCII; either form is echoed back,
                                                    kanji and numbers, before anything is locked
  identity bonsai-shin --pot <dir> --candidates | --pick <1-5>     the guardian's ID is drawn, never chosen (no --pair)
  check-locks --pot <dir>                           every mark in the pot's locks re-derived from its salt; a keyed pot (a garden planted
                                                    with its own secret) reads custody once for it, an open pot reads none (exit 1: an
                                                    entry disagrees, named)
  check-pair (--pair 〇〇 | --pair-index <a>,<b>) [--pot <dir>]
                                                    free or not, and why in plain words (which kanji is in which set):
                                                    the shipped reserved rule, 盆 first, and with --pot the pairs this
                                                    garden holds. Exit 0 free, 1 not free. Reads no custody, writes nothing
  derive   <slug> --pot <dir>                       public key and fingerprint into the pot's identity layout
  derive   --all --pot <dir>                        the root and every locked entity, custody opened once
  seed     --pot <dir> --bonsai-entry <file>         the pot's agents/registry.json, in order, once the origin vouches
           [--no-guardian]                           a garden with no guardian: no ID, no key and no row for the slot
  verify   --keys pot --pot <dir> --file <path>     a seal against the pot's own registry
  attest   --pot <dir> (--until <YYYY-MM-DD> | --no-end-date)
                                                    the call home: one envelope, no names, signed by the root, the guardian and every
                                                    shin; the end date is your choice and has no default (one year is recommended).
                                                    The same verb renews: sequence one above, previous the hash it replaces
  attest   consent --pot <dir>                      the gardener's own signature, at his own terminal, after he types the pair back;
                                                    sends nothing
  attest   send --pot <dir>                         the one sender: the file's exact bytes to bon-sai.garden, no key, no touch,
                                                    one attempt; the signed receipt is kept beside the envelope
  attest   withdraw --pot <dir>                     the root's own note that this garden leaves bon-sai.garden (a terminal of his own)
  status   --pot <dir>                              where the arc stands, from the pot's files alone
  custody  status --pot <dir>                       the same table as detect
  seal-staged --pot <dir> --as <slug> -- <path> ... seal THESE staged files with <slug>'s key from this garden's salt
  seal-staged --take-ownership --pot <dir> --as <slug> -- <path> ...
                                                    the owner's seal in place of a custodian's that still holds, committed files too: only
                                                    <slug>'s own files, unchanged since the custodian sealed them; one refusal, nothing written.
                                                    Read each file first: the owner's seal is <slug>'s word for it
  seal-staged --check --pot <dir>                   refuse a staged file whose seal does not verify (the commit gate)
  seal-write  --pot <dir> --as <kin> [--role owner|custodian] [--created] -- <path>
                                                    ONE file, sealed as ONE kin with this garden's own salt, read from the OS keystore
                                                    with no prompt: for the garden's MCP, after a kin's write. Never the root, the
                                                    gardener or Bonsai; never a garden whose salt asks for a hand (1Password, the
                                                    passphrase file); the role is core's rule, a caller may ask for less and never more.
                                                    Its refusals bind the MCP's route, not another process (os-protected is a root any
                                                    process of the same user can read), and --as is the MCP's claim of who writes: it
                                                    checks the key is that kin's, not who asked. A garden that closes its item to a gate
                                                    cannot use it (every write would raise a Keychain dialog)
  install-runtime --pot <dir> --from <path|url> [--into <dir>] [--upgrade]
                                                    stage 5: fetch rt; take it only when every byte is its manifest's, it is at or
                                                    above core's minimum (rt-minimum.json) and the published keys vouch for its
                                                    owner's seal on the manifest; then wire the pot
                                                    (--upgrade: move to a newer rt, or replace an intact rt this pot installed that
                                                    core no longer takes; the old one is kept beside it. With --into a new
                                                    folder: point the pot there and leave the old one where it is)
  fill-bodies --pot <dir> --choices <choices.json> [--check]
                                                    planting 7c: the registry, garden.json and the gardener's choices written into
                                                    the bodies (tokens, versions, the registry's display fields, .pending on his yes);
                                                    no seal written. --check: C1–C10, the drift gate before every seal (exit 1)
  covenant write  --pot <dir> [--name "<signed>"]   stage 4: lore/covenant.md and lore/codex.md, the garden's own, never overwritten
  certificate sign --pot <dir> --for <kin> --as <the gardener | the kin> [--renew]
                                                    the kin's certificate in their identity/passport.json: one statement (garden, sponsor,
                                                    agentic-teammate, covenant and codex by id and sha256, date), signed by both
  certificate verify --pot <dir> [--for <kin>]      both signatures, both keys the registry's, the texts as they stand (exit 1)
                                                    (an arrival whose body is a sealed package: the ledger's accepted passport,
                                                    held as the commit gate holds it, so it must be in the index as on disk)
  passport consent --pot <dir> --kin <slug> --to <name> --to-root <32 hex> --residence <both|moves> --account <file> --words <text>
                   [--host-slug <slug>] [--suitcase <file>] (--check | --sign --expect consent=<hash>)
                                                    the kin's yes (spec-passport §3.2a), signed by the kin's key alone through custody
  passport issue   --pot <dir> --kin <slug> --to <name> --to-root <32 hex> --residence <both|moves> [--suitcase <file>] [--certificate]
                   [--consent <hash>] (--check | --sign [--as kin|gardener|both] --expect exit=<hash>,consent=<hash>,vouch=<hash>)
                                                    the vouch and the exit at home. --check reads and writes nothing; --sign signs only the hashes --check printed.
                                                    The gardener's half is his hand, at a terminal of his own
  passport consent|issue … [--origin-root <dir>]    for the origin garden (pot.json role "origin", no root): the tree that holds its bodies (agents/<slug>/) and its keyring (garden.json's
                                                    keyring.path, tools/keyring). --check reads them and writes nothing; --sign asks the signing gate's statement verb (never custody) and writes the passport into that tree
  passport consent|issue … [--keyring-root <dir>]   the origin's keyring kept apart from its bodies: the tree that holds garden.json's keyring.path (default: --origin-root)
  passport enter   --pot <dir> --passport <file> [--exit <hash>] [--slug <slug>] [--package <dir>] [--home-pot <dir>] [--pin-root <32 hex>]
                   [--pins <slug>=<32 hex>,...] [--published-keys]
                   [--attest-keys published|pot|garden] [--attest-root <dir>]
                   (--check | --sign [--as kin|gardener|both] --expect exit=<hash>,entry=<hash>,lineage=<hash>)
                                                    the entry at the host: the lineage into the pot first, the entry signed, the link last.
                                                    An origin-form exit is anchored by the host gardener's --pins (the kin's and the gardener's key, each by slug) or by --published-keys (the site's key
                                                    route, asked by fingerprint, one key at a time); both keys by one route, or it reads not anchored. --pin-root is the home form's.
                                                    The attestation is read against keys this host holds for a reason other than the package (the published keys by default,
                                                    this pot's own keys, or a garden root the gardener pins); the package's own say-so anchors nothing

  --backends a,b      which custody backends to offer (default: this platform's: ${offered().join(', ')})
  --keychain <file>   macOS: a named keychain file instead of the login keychain
  --op-vault <name>   1Password: the vault (default "Bonsai Garden")
  --passphrase-stdin  read passphrases from stdin, one per line (otherwise asked on the terminal)

namespace, identity, check-pair and seed ask bon-sai.garden whether it vouches (the reserved set's seal,
Bonsai's entry); no answer halts. The reserved set is the shipped skills/bonsai-garden-mark/reserved-marks.json.

Exit: 0 done · 1 drift (fill-bodies --check, seal-staged --check, verify), or not free (check-pair) · 2 refused · 3 halt · 64 usage.`;

function parse(argv) {
  const pos = [],
    f = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') {
      f['--'] = argv.slice(i + 1);
      break;
    } // seal-staged: the paths you are committing
    if (!a.startsWith('--')) {
      pos.push(a);
      continue;
    }
    const k = a.slice(2);
    if (k === 'exclude')
      throw usage(
        "--exclude is gone: the reserved set is the shipped, sealed reserved-marks.json, believed on bon-sai.garden's word (spec §6.4)",
      );
    if (!KNOWN.has(k)) throw usage(`unknown flag --${k}`);
    if (BOOL.has(k)) {
      f[k] = true;
      continue;
    }
    const v = argv[i + 1];
    if (v === undefined || v.startsWith('--')) throw usage(`--${k} needs a value`);
    f[k] = v;
    i++;
  }
  return { pos, f };
}

// ── passphrases: the terminal, hidden; or stdin lines, named by a flag ────────

function promptHidden(prompt) {
  return new Promise((resolve, reject) => {
    const s = process.stdin;
    s.setRawMode(true); // before the prompt: a keystroke after it is never echoed
    process.stderr.write(`${prompt}: `);
    s.resume();
    s.setEncoding('utf8');
    let buf = '';
    const on = (chunk) => {
      for (const c of chunk) {
        if (c === '\r' || c === '\n') {
          s.setRawMode(false);
          s.pause();
          s.removeListener('data', on);
          process.stderr.write('\n');
          resolve(buf);
          return;
        }
        if (c === '\u0003') {
          s.setRawMode(false);
          s.pause();
          s.removeListener('data', on);
          reject(refuse('interrupted; nothing written'));
          return;
        }
        if (c === '\u007f') {
          buf = buf.slice(0, -1);
          continue;
        }
        buf += c;
      }
    };
    s.on('data', on);
  });
}

function passphrases(fromStdin) {
  let lines = null;
  const next = async (prompt) => {
    if (fromStdin) {
      if (lines === null) lines = fs.readFileSync(0, 'utf8').split('\n');
      if (!lines.length || (lines.length === 1 && lines[0] === ''))
        throw refuse(`stdin has no line left for: ${prompt}; nothing written`);
      return lines.shift();
    }
    if (!process.stdin.isTTY)
      throw usage('a passphrase is needed and there is no terminal: run in one, or pass --passphrase-stdin');
    return promptHidden(prompt);
  };
  return {
    ask: (p) => next(p),
    async askNew(p) {
      const a = await next(p);
      const b = await next(`${p}, again`);
      if (a !== b) throw refuse('the two passphrases differ; nothing written');
      if ([...a].length < 12) throw refuse('a passphrase is at least 12 characters; nothing written');
      return a;
    },
  };
}

// ── context and shared steps ─────────────────────────────────────────────────

function context(f, deps = {}) {
  if (!f.pot) throw usage('--pot <dir> is required');
  const pot = path.resolve(f.pot);
  const pp = passphrases(!!f['passphrase-stdin']);
  const all = backends({ env: process.env, keychain: f.keychain || null, opVault: f['op-vault'], passphrase: pp });
  // a caller in process (the suites) is told of every read of the master from custody: the one count a touch is (the file
  // fallback keeps its passphrase for the process, so a count of passphrases would not see a second read)
  if (deps.custodyTap)
    for (const b of Object.values(all)) {
      const get = b.get.bind(b);
      b.get = async (garden) => {
        deps.custodyTap(b.name, garden);
        return get(garden);
      };
    }
  // a closed garden's item is its gate's alone: no backend is asked after it, read or written for it, whatever verb asks.
  // The list is the real one at its fixed path; another only from a caller in process (the suites), as for the origin.
  const listed = deps.closedList || ((garden) => isClosed(garden));
  const closed = (garden) => {
    try {
      return listed(garden);
    } catch (e) {
      throw refuse(`the closed-garden list cannot be believed (${e.message}); nothing read, nothing written`);
    }
  };
  const stopIfClosed = (garden) => {
    if (closed(garden))
      throw refuse(
        `garden ${garden} is closed: its master salt is read by its own signing gate and by nothing else, and only seal-write ` +
          'and seal-staged work on it; nothing read, nothing written',
      );
  };
  for (const b of Object.values(all))
    for (const op of ['status', 'get', 'put']) {
      const inner = b[op].bind(b);
      b[op] = async (garden, ...rest) => {
        if (garden) stopIfClosed(garden); // every backend
        return inner(garden, ...rest);
      };
    }
  const names = f.backends ? f.backends.split(',').filter(Boolean) : offered();
  for (const n of names)
    if (!all[n]) throw usage(`unknown custody backend ${n} (known: ${Object.keys(all).join(', ')})`);
  return {
    pot,
    f,
    pp,
    all,
    names,
    closed,
    stopIfClosed,
    // the gate a closed garden is sealed through: the one at its fixed path; another only from a caller in process
    gateBin: deps.gate?.bin || CLOSED_GATE,
    origin: deps.origin || makeOrigin(),
    // attest consent's terminal, the day, and the call home's fetch and verifier key: another one only from a caller in
    // process (the suites), never from a flag, a file or the environment, as for the origin
    terminal: deps.terminal || realTerminal(),
    today: deps.today || today,
    deps,
    callHome: { fetchImpl: deps.fetchImpl || fetch, pinnedKey: deps.pinnedKey || WORKSHOP_VERIFY_PK },
    // the salt secret's derivation (spec 6.7): derive-key.mjs's, or a refusal that says why. Another one only from a caller
    // in process (the suites, a stand-in that is NOT the derivation), never from a flag, a file or the environment.
    deriveSaltSecret: deps.deriveSaltSecret || realDeriveSaltSecret,
  };
}

/** The gardener's own terminal: interactive only when stdin and stdout both are (spec §10, attest consent). */
function realTerminal() {
  return {
    interactive: process.stdin.isTTY === true && process.stdout.isTTY === true,
    say: (line) => console.log(line),
    ask: (q) =>
      new Promise((resolve) => {
        const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
        rl.question(`${q} `, (a) => {
          rl.close();
          resolve(a);
        });
      }),
  };
}

/** garden.json's shin, as one list (spec §5.1); both fields at once are two masters, refused. */
function shinsOf(g) {
  try {
    return companionsOf(g);
  } catch (e) {
    if (e.code === 'SHINS') throw refuse(`${e.message}; nothing written`);
    throw e;
  }
}

/**
 * The shipped reserved set, believed on the origin's word (spec §6.4). `record` is garden.json's release record, passed
 * only once its root seal has been checked; the reader takes it while the manifest is the same bytes. Refuses 2, halts 3.
 */
async function reservedRule(ctx, record = null) {
  try {
    return await loadReservedSet({ origin: ctx.origin, record });
  } catch (e) {
    if (e && e.code === 'RESERVED_REFUSED') {
      const m = `no reserved set to search against: ${e.message}`;
      throw e.exit === 3 ? halt(m) : refuse(m);
    }
    throw e;
  }
}

/** The pair a command line names, in either form (lib/pair.mjs), or null; a pair that cannot be read exits 64 or 2. */
function pairFrom(f) {
  try {
    return resolvePair(f);
  } catch (e) {
    if (e instanceof PairError) throw new Exit(e.exit, e.message);
    throw e;
  }
}

/**
 * Where core ships Bonsai's seed entry. A seal naming another place is shown, never refused: the target is no verdict
 * (spec 0.7.0 §8.1, F-12). The signer pin, the owner role, the entry's format and the fingerprint the site names carry
 * the identity.
 */
const SEED_TARGET = 'agents/bonsai/identity/bonsai-seed-entry.json';
const SEED_FORMAT = 'bonsai-garden-seed-entry/1';

/**
 * Spec §8.1: the file supplies, the origin confirms. Offline first (the seal's form, an owner seal by
 * bonsai, the bytes, the fingerprint the entry states; the address shown), then bon-sai.garden's signed
 * answer. Returns the answer's own verified_at, which the registry records as `vouched`. It is its own
 * question at every seed: the release record answers for the reserved set only, never for this entry.
 */
async function vouchBonsai(ctx, file, be, count = null) {
  const side = path.join(path.dirname(file), `.${path.basename(file)}.bonsaisig`);
  let data;
  try {
    data = JSON.parse(fs.readFileSync(side, 'utf8'));
  } catch (e) {
    throw refuse(
      `Bonsai's entry has no seal beside it (${path.basename(side)}${e.code === 'ENOENT' ? '' : ', unreadable'}); ` +
        'seed asks the origin to vouch for the sealed file, never the file alone (spec §8.1); nothing written',
    );
  }
  const p = v2SchemaProblem(data);
  if (p) throw refuse(`Bonsai's entry's seal is not a bonsaisig/2 seal (${p}); nothing written`);
  if (data.signer !== 'bonsai' || data.role !== 'owner' || 'open' in data) {
    throw refuse(
      `Bonsai's entry is sealed ${'open' in data ? 'open' : data.role} by ${data.signer}; seed proceeds only on an owner seal by bonsai; nothing written`,
    );
  }
  if (data.target !== SEED_TARGET)
    console.log(
      `Bonsai's entry: the seal names ${data.target}, not ${SEED_TARGET}, where core ships it; shown, not a verdict (spec §8.1)`,
    );
  if (crypto.createHash('blake2b512').update(fs.readFileSync(file)).digest('hex') !== data['file-hash']) {
    throw refuse("hash-mismatch: Bonsai's entry is not the bytes that were sealed; nothing written");
  }
  if (data.fingerprint !== be.fingerprint) {
    throw refuse(
      `the seal's fingerprint ${data.fingerprint} is not the fingerprint the entry states (${be.fingerprint}); nothing written`,
    );
  }
  const v = await ctx.origin.ask(data, { count });
  console.log(
    v.counted
      ? `counted: ${v.counted.event} · ${v.counted.release}${v.counted['lab-preview'] ? ' · lab preview' : ''}; the site keeps the event, the time, the release and the rehearsal mark, nothing of this garden (spec §8.1)`
      : `not counted: ${
          !count
            ? 'this checkout carries no release manifest, a workshop and no release'
            : countProblem(count) || `the site counts only a seal it vouches for, and this one is ${v.status}`
        }`,
  );
  if (v.status === 'keys-unreachable')
    throw halt(`keys-unreachable: ${v.reason}; Bonsai's entry cannot be confirmed; nothing written`);
  if (v.status !== 'signature-vouched')
    throw refuse(`${v.status}: ${v.reason || "bon-sai.garden does not vouch for Bonsai's entry"}; nothing written`);
  if (!v.verifiedAt)
    throw refuse("answer-malformed: the origin's signed answer carries no verified_at; nothing written");
  return v.verifiedAt;
}

function garden(ctx) {
  const g = readJson(P.garden(ctx.pot));
  if (!g) throw refuse(`no garden.json in ${ctx.pot}: run id first`);
  return g;
}
function needRoot(g) {
  if (!g['root-fingerprint']) throw refuse('this garden has no root yet: run mint first');
}

const custodyExit = (e, what) => {
  if (e instanceof Exit) return e;
  if (e instanceof CustodyError && e.code === 'EXISTS') return refuse(e.message);
  return halt(`${what}: ${e.message}`);
};

/** The salt, once, from the one backend that holds this garden's item; checked against the root. */
async function readMaster(ctx, g) {
  ctx.stopIfClosed(g.garden); // readMaster
  // the custody a planted garden declared is the only one asked (arrival rehearsal F4, the security ruling of 22 Dec 2026): a garden that
  // declared its salt in a file never reaches the OS keystore, and one that declared the keystore never reaches the file. A garden that
  // declares none (custody-tier missing or null) is refused, never defaulted: the origin declares none, and its salt is read by its own
  // gate alone (the closed list stops it above); any other garden that declares none says so and stops here
  const declared = g['custody-tier'];
  if (!Object.hasOwn(RANK, String(declared)))
    throw refuse(
      `garden ${g.garden} declares no custody it can be read from (custody-tier: ${JSON.stringify(declared ?? null)}): its salt is not looked for on any backend; ` +
        'a garden reached only through its own gate is read there, and any other garden names its custody in garden.json; nothing read',
    );
  const names = ctx.names.filter((n) => ctx.all[n]?.tier === declared);
  if (!names.length)
    throw refuse(
      `garden ${g.garden} declares its custody ${declared}, and no backend offered here is of that tier (offered: ${ctx.names.join(', ')}); nothing read`,
    );
  const d = await detect({ pot: ctx.pot, all: ctx.all, names });
  if (d.verdict !== 'derive') throw halt(`cannot read garden ${g.garden}'s salt: ${d.reason}`);
  let hex;
  try {
    hex = await ctx.all[d.holder].get(g.garden);
  } catch (e) {
    throw custodyExit(e, `custody (${d.holder})`);
  }
  if (g['root-fingerprint'] && keyOf(hex, rootSalt(g.garden)).fingerprint !== g['root-fingerprint']) {
    throw halt(`custody (${d.holder}) holds a salt whose root is not this garden's root; stopping`);
  }
  return { hex, holder: d.holder, tier: d.tier };
}

/**
 * §6.7: the garden's salt secret Σ, 32 bytes, derived from the master salt just read (never stored, never printed, never
 * cached: the caller zeroes it in `finally`). A derivation that cannot answer, or answers another shape, halts (3): nothing is
 * searched and nothing is written without it.
 */
const sigmaOf = (ctx, g, hex) => {
  let s;
  try {
    s = ctx.deriveSaltSecret(hex, g.garden);
  } catch (e) {
    throw halt(`the garden's salt secret cannot be derived: ${String(e.message).replace(/[0-9a-fA-F]{32,}/g, '<redacted>')}`);
  }
  if (!Buffer.isBuffer(s) || s.length !== 32) throw halt("the garden's salt secret is not 32 bytes; stopping");
  return s;
};

/**
 * The form a pot's locks are in (§6.7, one form per garden): 'keyed' (mark_digest once at the top), 'open' (locks from
 * before §6.7, which stay open, and so does every entity added to them), or 'new' (nothing locked yet: a garden planted from
 * now on is keyed, and the first lock it writes sets the form; no flag selects it). A form that is wrong is refused, named.
 */
function potForm(locks) {
  let form;
  try {
    form = lockForm(locks);
  } catch (e) {
    if (e.code === 'LOCK_FORM') throw refuse(`locked-salts.json: ${e.message}; nothing written`);
    throw e;
  }
  if (form === 'keyed') return 'keyed';
  return locks._garden || Object.keys(locks.agents || {}).length ? 'open' : 'new';
}

/**
 * Spec §10, *An open garden does not send* (0.9.8, his Q18: *"Q18: no"*): `attest send` sends ONLY when the pot's own
 * `locked-salts.json` says `mark_digest: "hmac-sha256/1"` at the top. One rule, **send only when the lock says keyed**,
 * never *refuse only when it says open*, so a lock the tool cannot read lets nothing through. It reads files alone: no
 * custody, no network, no clock, no key, no question asked of the origin, and it is the pot named by `--pot`, never the
 * working directory's. The door cannot tell (K10): this is the tool's guarantee and nothing at the door enforces it.
 * `value` is what the file said, kept for the decision and never printed.
 */
function lockSays(pot) {
  let text;
  try {
    text = fs.readFileSync(P.locks(pot), 'utf8');
  } catch (e) {
    return { keyed: false, why: e?.code === 'ENOENT' ? 'there is no lock file' : 'the lock file cannot be read' };
  }
  let doc;
  try {
    doc = JSON.parse(text);
  } catch {
    return { keyed: false, why: 'the lock file is not JSON' };
  }
  const plain = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
  if (!plain(doc) || !plain(doc.agents)) return { keyed: false, why: 'the lock file is not a lock' };
  let form;
  try {
    form = lockForm(doc);
  } catch (e) {
    if (e.code !== 'LOCK_FORM') throw e;
    return {
      keyed: false,
      value: doc.mark_digest ?? null,
      why: /mixed file/.test(e.message)
        ? 'the lock mixes keyed and open entities'
        : /mark_digest/.test(e.message)
          ? 'its mark_digest is not a form this tool knows'
          : 'the lock file is not in a form this tool knows',
    };
  }
  return form === 'keyed' ? { keyed: true, value: doc.mark_digest } : { keyed: false, open: true, value: null };
}

/** The tool's own words, byte for byte, from a seat and from a bare shell (§10). The first is the spec's; the second says the lock does not say. */
const OPEN_GARDEN_WORDS =
  'Not sent: this garden was planted before custom salts, so a list of guessed names could be tested against its namespace and its kanji. bon-sai.garden takes key lists only from gardens planted with their own salt secret. Nothing was sent and nothing here was changed; your garden works at home as it did.';
const lockNote = (says) =>
  says.open
    ? OPEN_GARDEN_WORDS
    : `Not sent: this garden's lock does not say how its marks were made (${says.why}), and the tool does not send what it cannot tell. Nothing was sent and nothing here was changed.`;
async function refuseUnlessKeyed(ctx) {
  const says = lockSays(ctx.pot);
  if (!says.keyed) throw refuse(lockNote(says));
}

/** §3.4: the floor, and the one flag. The flag is read from argv only, never env or a file. */
function floor(name, tier, labPreview) {
  if (RANK[tier] >= RANK[FLOOR]) return;
  if (labPreview) return;
  throw refuse(
    `the best custody on this host is ${name} (${tier}), below the floor (${FLOOR} or above). ` +
      "set up a keystore first: 1Password, or the OS's own. (--lab-preview allows the software fallback, named as such, " +
      'for the lab preview only.)',
  );
}

function sealRoot(hex, g, file) {
  return sealWith(hex, rootSalt(g.garden), g.name, file, { custody: g['custody-tier'] });
}

const readExport = (file) => {
  if (!file) throw usage('--file <the sealed export> is required');
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    throw refuse(`${file} cannot be read as an export (${e.code || 'not JSON'})`);
  }
};

/** The export's provenance: this garden's id, this garden's root, the root's signature over the rest. */
function exportIsThisGardens(env, g) {
  if (
    !env ||
    env.garden !== g.garden ||
    env['root-fingerprint'] !== g['root-fingerprint'] ||
    typeof env.signature !== 'string'
  )
    return false;
  const pub = Buffer.from(g['root-public-key'] || '', 'base64');
  if (pub.length !== 32) return false;
  return verifySignature(pub.toString('hex'), envelopePayload(env), env.signature);
}

/** Decrypt, compare the root, hand the salt to `then`, zero. Wrong passphrase: refused, nothing written. */
async function drillWith(ctx, g, env, then) {
  if (!exportIsThisGardens(env, g))
    throw refuse(
      "this export is not this garden's: its id, root or the root key's signature does not hold; nothing written",
    );
  const pass = await ctx.pp.ask('export passphrase');
  let raw;
  try {
    raw = openEnvelope(env, pass, g.garden);
  } catch {
    throw refuse('the drill FAILED: the passphrase does not open the export; nothing written');
  }
  try {
    const hex = raw.toString('hex');
    if (keyOf(hex, rootSalt(g.garden)).fingerprint !== g['root-fingerprint'])
      throw refuse('the drill FAILED: the export derives another root; nothing written');
    return await then(hex);
  } finally {
    raw.fill(0);
  }
}

// ── the verbs ────────────────────────────────────────────────────────────────

async function cmdDetect(ctx) {
  const d = await detect({ pot: ctx.pot, all: ctx.all, names: ctx.names });
  console.log('backend          tier               available  present  unlocked');
  for (const r of d.rows) {
    const cell = (v) => (v === true ? 'yes' : v === false ? 'no' : '?');
    console.log(
      `${r.name.padEnd(16)} ${String(r.tier).padEnd(18)} ${r.error ? `ERROR: ${r.error}` : `${cell(r.available).padEnd(10)} ${cell(r.present).padEnd(8)} ${cell(r.unlocked)}${r.note ? `   (${r.note})` : ''}`}`,
    );
  }
  console.log(`\nverdict: ${d.verdict} — ${d.reason}`);
  if (d.chosen)
    console.log(
      `would use: ${d.chosen} (${d.tier})${RANK[d.tier] < RANK[FLOOR] ? `, below the floor (${FLOOR}): only with --lab-preview` : ''}`,
    );
  if (d.verdict === 'cannot-tell') throw halt(d.reason);
}

async function cmdId(ctx) {
  const { pot, f } = ctx;
  if (!fs.existsSync(pot) || !fs.existsSync(path.join(pot, '.git')))
    throw refuse(`${pot} is not a git repository; a pot is one (git init it first)`);
  if (!f.name || !f.gardener) throw usage('id needs --name <romaji> --gardener <slug> [--shin <slug>[,<slug>...]]');
  if (!NAME_RE.test(f.name))
    throw refuse(`the garden's name is lowercase romaji, ^[a-z][a-z0-9-]{1,30}$, not ${JSON.stringify(f.name)}`);
  // no companion, one, or more: --shin a,b. A garden needs none (W's audit of the third dry run, F-5, 2026-10-18: the
  // gardener said "we do not need W/u-shin", the tool required one, and a key was minted for a kin no one asked for).
  // Its guardian, bonsai-shin, is the tool's own slot and the only kin a garden must have.
  const shins =
    f.shin === undefined
      ? []
      : String(f.shin)
          .split(',')
          .map((s) => s.trim());
  for (const s of [f.gardener, ...shins])
    if (!SLUG_RE.test(s)) throw refuse(`${JSON.stringify(s)} is not a slug (^[a-z0-9][a-z0-9-]*$)`);
  const seeded = [f.gardener, 'bonsai', 'bonsai-shin', ...shins];
  if (seeded.includes(f.name)) {
    throw refuse(
      `the garden's name "${f.name}" is a slug the registry seed will carry; the root key's slug is the garden's name, ` +
        'and the two would collide in the seal grammar. Choose another name.',
    );
  }
  if (new Set(seeded).size !== seeded.length)
    throw refuse('the gardener, bonsai, bonsai-shin and every companion need different slugs');
  if (fs.existsSync(P.garden(pot))) throw refuse(`${P.garden(pot)} already exists; a garden is given its id once`);
  const pj = readJson(P.pot(pot));
  if (pj) throw refuse(`${P.pot(pot)} already names garden ${pj.garden}`);
  const ulid = newUlid();
  if (whyBad(ulid)) throw halt(`the generated id ${ulid} fails the ULID rule (${whyBad(ulid)})`);
  // spec 0.8.0 §5.1: `shins`, always an array, [] for none; one field for one fact (a file from before 0.8 with one
  // `shin` string still reads as one, and one with both is refused: lib/garden.mjs companionsOf)
  writeJson(P.garden(pot), {
    garden: ulid,
    name: f.name,
    gardener: f.gardener,
    shins,
    namespace: null,
    'root-fingerprint': null,
    'root-public-key': null,
    'custody-tier': null,
    'lab-preview': false,
    created: today(),
  });
  writeJson(P.pot(pot), { garden: ulid, namespace: null });
  console.log(`garden ${ulid} · ${f.name}`);
  console.log(
    shins.length
      ? `companions: ${shins.join(', ')}`
      : "companions: none; the guardian, bonsai-shin, is this garden's only kin (a companion needs --shin <slug> at id)",
  );
  console.log('next: mint');
}

async function cmdMint(ctx) {
  const g = garden(ctx);
  const d = await detect({ pot: ctx.pot, all: ctx.all, names: ctx.names });
  if (d.verdict === 'cannot-tell') throw halt(d.reason);
  if (d.verdict === 'derive') {
    throw refuse(
      g['root-fingerprint']
        ? `${d.reason}; this garden is minted, and mint never overwrites an item (there is no --force)`
        : `${d.reason}, and garden.json names no root: an interrupted mint, or an item put here by another hand, ` +
            'and the tool cannot tell which, so it adopts neither (spec §4.1; nothing was derived, sealed or exported from it). ' +
            `The way out is yours: remove the orphan item with the keystore's own tool (service bon-sai.garden, account ${g.garden}/master-salt; ` +
            'Keychain Access, secret-tool clear, or the 1Password app), then run mint again. This tool never deletes a custody item, and mint never overwrites one; there is no --force.',
    );
  }
  if (!d.chosen)
    throw refuse(
      `no custody backend is available on this host (${ctx.names.join(', ')}). set up a keystore first: 1Password, or the OS's own.`,
    );
  floor(d.chosen, d.tier, !!ctx.f['lab-preview']);
  // The pot must be able to take the root before custody takes the salt: an item with no root is a
  // stuck garden (Fuji-shin, 2026-10-06). Rewrite garden.json as it is, through the same writer.
  try {
    writeJson(P.garden(ctx.pot), g);
  } catch (e) {
    throw refuse(
      `cannot write ${P.garden(ctx.pot)} (${e.code || 'error'}); the pot must be writable before anything goes into custody. Nothing written.`,
    );
  }
  const b = ctx.all[d.chosen];
  const raw = randomSalt();
  const hex = raw.toString('hex');
  raw.fill(0);
  try {
    await b.put(g.garden, hex);
  } catch (e) {
    throw custodyExit(e, 'mint');
  }
  let back;
  try {
    back = await b.get(g.garden);
  } catch (e) {
    throw halt(`custody fault: ${b.name} cannot read back what it was given (${e.code}); nothing was deleted`);
  }
  if (back !== hex)
    throw halt(`custody fault: ${b.name} read back something other than what it was given; nothing was deleted`);
  const root = keyOf(hex, rootSalt(g.garden));
  const lab = !!ctx.f['lab-preview'];
  Object.assign(g, {
    'root-fingerprint': root.fingerprint,
    'root-public-key': root.b64,
    'custody-tier': d.tier,
    'lab-preview': lab,
  });
  writeJson(P.garden(ctx.pot), g);
  sealRoot(hex, g, P.garden(ctx.pot));
  console.log(`root fingerprint: ${root.fingerprint}`);
  console.log(`custody: ${d.chosen} (${d.tier})`);
  if (d.tier === 'software-fallback')
    console.log(
      'LAB PREVIEW: the master salt rests on the software fallback, named as such; every attestation says so.',
    );
  console.log('next: recover export --out <a path off this machine>, then recover drill');
}

async function cmdRecover(ctx, sub) {
  const g = garden(ctx);
  needRoot(g);
  if (sub === 'export') {
    if (!ctx.f.out) throw usage('recover export needs --out <file>');
    const out = path.resolve(ctx.f.out);
    if (!fs.existsSync(path.dirname(out))) throw refuse(`${path.dirname(out)} does not exist; nothing written`);
    // by identity, not spelling: the out's directory and every directory above its real path, against the pot
    if (withinByInode(ctx.pot, path.dirname(out))) {
      throw refuse(
        'refusing to write the export inside the pot: a pot is a git repository, and the export does not belong in one',
      );
    }
    let taken = false;
    try {
      fs.lstatSync(out);
      taken = true;
    } catch {
      /* free */
    }
    if (taken) throw refuse(`${out} already exists; the export is written once and never overwritten`);
    const { hex } = await readMaster(ctx, g);
    const pass = await ctx.pp.askNew('export passphrase');
    const raw = Buffer.from(hex, 'hex');
    let env;
    try {
      env = sealEnvelope(raw, pass, g.garden);
    } finally {
      raw.fill(0);
    }
    env['root-fingerprint'] = g['root-fingerprint'];
    env.signature = signData(hex, rootSalt(g.garden), envelopePayload(env)).toString('base64');
    fs.writeFileSync(out, jsonText(env), { flag: 'wx', mode: 0o600 });
    console.log(`exported: ${out}`);
    console.log(
      'keep it off this machine (1Password as a document, a USB key, printed); where is yours to choose. next: recover drill',
    );
    return;
  }
  if (sub === 'drill') {
    const env = readExport(ctx.f.file);
    await drillWith(ctx, g, env, async (hex) => {
      g['recovery-drilled'] = today();
      writeJson(P.garden(ctx.pot), g);
      sealRoot(hex, g, P.garden(ctx.pot));
    });
    console.log(`ok  the export restores this garden's root (${g['root-fingerprint']})`);
    return;
  }
  if (sub === 'restore') {
    const env = readExport(ctx.f.file);
    const d = await detect({ pot: ctx.pot, all: ctx.all, names: ctx.names });
    const errored = d.rows.filter((r) => r.error);
    if (errored.length) throw halt(errored.map((r) => `${r.name}: ${r.error}`).join('; '));
    const holder = d.rows.find((r) => r.present === true);
    if (holder) throw refuse(`${holder.name} already holds an item for garden ${g.garden}; restore never overwrites`);
    const top = d.rows.filter((r) => r.available).sort((a, b) => RANK[b.tier] - RANK[a.tier])[0];
    if (!top)
      throw refuse(
        "no custody backend is available on this host. set up a keystore first: 1Password, or the OS's own.",
      );
    if (top.unlocked === false)
      throw halt(`${top.name} is locked; unlock it — this tool never steps down past a locked keystore`);
    floor(top.name, top.tier, !!ctx.f['lab-preview']);
    await drillWith(ctx, g, env, async (hex) => {
      try {
        await ctx.all[top.name].put(g.garden, hex);
      } catch (e) {
        throw custodyExit(e, 'restore');
      }
      const back = await ctx.all[top.name].get(g.garden);
      if (keyOf(back, rootSalt(g.garden)).fingerprint !== g['root-fingerprint'])
        throw halt('custody fault after restore; nothing was deleted');
    });
    console.log(`ok  restored into ${top.name} (${top.tier}); the root is this garden's (${g['root-fingerprint']})`);
    return;
  }
  throw usage('recover export | drill | restore');
}

async function cmdNamespace(ctx) {
  const held = { sigma: null };
  try {
    await namespaceVerb(ctx, held);
  } finally {
    held.sigma?.fill(0); // §6.7: Σ lives for this verb, in this process, and no longer
  }
}

async function namespaceVerb(ctx, held) {
  const g = garden(ctx);
  needRoot(g);
  if (!g['recovery-drilled'])
    throw refuse(
      'recovery first: recover export, then recover drill (mandatory before the namespace; a backup never restored is not a backup)',
    );
  if (g.namespace)
    throw refuse(`this garden already carries a namespace, ${g.namespace.kanji}; a namespace is searched once`);
  // §6.7: a garden planted now is keyed, and custody is read BEFORE anything is searched: custody that does not answer
  // halts (3) here, with nothing searched and nothing written. A pot whose locks are open stays open.
  const keyed = potForm(readLocks(ctx.pot)) !== 'open';
  let master = null;
  if (keyed) {
    master = await readMaster(ctx, g);
    held.sigma = sigmaOf(ctx, g, master.hex);
  }
  const ex = await reservedRule(ctx);
  const r = searchNamespace({ name: g.name, exclude: ex, secret: held.sigma });
  if (!r) throw halt('no namespace within the search bound');
  const { hex } = master || (await readMaster(ctx, g));
  const at = new Date().toISOString();
  g.namespace = { kanji: r.kanji, indices: r.indices, salt: r.salt, locked_at: at };
  // spec §6.4 point 5: the one answer for the set, recorded under the root's seal for the rest of the arc
  if (ex.release) g.release = ex.release;
  else delete g.release;
  writeJson(P.garden(ctx.pot), g);
  const read = readLocks(ctx.pot);
  // the first lock a garden writes sets its form (§6.7), at the top of the file, once
  const locks = keyed ? { mark_digest: MARK_DIGEST_KEYED, ...read } : read;
  locks._garden = { name: g.name, garden: g.garden, salt: r.salt, indices: r.indices, kanji: r.kanji, locked_at: at };
  writeJson(P.locks(ctx.pot), locks);
  const pj = readJson(P.pot(ctx.pot)) || { garden: g.garden };
  pj.namespace = r.kanji;
  writeJson(P.pot(ctx.pot), pj);
  for (const p of [P.garden(ctx.pot), P.locks(ctx.pot), P.pot(ctx.pot)]) sealRoot(hex, g, p);
  console.log(`namespace: ${r.kanji}   ${r.salt}   ${JSON.stringify(r.indices)}`);
  if (keyed)
    console.log(
      `marks: keyed (${MARK_DIGEST_KEYED}): this garden's number and its kin's kanji are drawn with a secret that comes from your master password, never written down and never sent`,
    );
  console.log(
    `reserved set: believed through ${ex.via}${ex.release ? '; the answer is recorded in garden.json for the arc' : ''}`,
  );
}

async function cmdIdentity(ctx, slug) {
  const held = { sigma: null };
  try {
    await identityVerb(ctx, slug, held);
  } finally {
    held.sigma?.fill(0); // §6.7: Σ lives for this verb, in this process, and no longer
  }
}

async function identityVerb(ctx, slug, held) {
  if (!slug) throw usage('identity <slug> --pot <dir> --pair 〇〇');
  if (!SLUG_RE.test(slug))
    throw refuse(
      `${JSON.stringify(slug)} is not a slug (^[a-z0-9][a-z0-9-]*$); the namespace rides in the salt, never in the slug`,
    );
  const g = garden(ctx);
  needRoot(g);
  if (!g.namespace) throw refuse('this garden has no namespace yet: run namespace first');
  if (slug === g.name) throw refuse('the root key carries no mark (fp-attests 0); it is derived, not searched');
  // a kin who kept their key (§3.5) has no host key and no translated ID: a second key under the slug would be two keys under one name (arrival rehearsal F18)
  const arrived = (readJson(P.registry(ctx.pot))?.agents ?? []).find((a) => a.slug === slug); // before seed there is no registry, and no arrival
  if (arrived && isKeptArrival(arrived))
    throw refuse(
      `${slug} came from another garden with their own key (${arrived.fingerprint.slice(0, 8)}) and keeps it here: no host key is derived for them; nothing written`,
    );
  const n = ctx.f['fp-attests'] === undefined ? 2 : Number(ctx.f['fp-attests']);
  if (![1, 2].includes(n)) throw usage('--fp-attests is 1 or 2');
  const guardian = slug === GUARDIAN;
  let pick = null;
  if (ctx.f.pick !== undefined) {
    if (!/^[1-5]$/.test(String(ctx.f.pick)))
      throw refuse(
        `--pick is 1 to 5, the attempt the gardener chose; ${JSON.stringify(ctx.f.pick)} is not one (spec §7.3)`,
      );
    pick = Number(ctx.f.pick);
  }
  if (ctx.f.candidates && pick) throw usage('--candidates only prints the five; --pick locks one: not both');
  let pair = null;
  // B10-44 (2026-10-23): the pair in either form, --pair 〇〇 or --pair-index <a>,<b>, read before the origin is asked
  // and echoed, kanji and numbers, before anything is locked, so a wrong pair is seen
  const given = guardian ? null : pairFrom(ctx.f);
  if (!guardian) {
    if (!given)
      throw usage(
        'identity needs the pair the entity chose: --pair 〇〇 (the two kanji) or --pair-index <a>,<b> (their numbers in kanji-1024-v1.2.json)',
      );
    console.log(pairLine(given.pair, given.form));
  }
  // spec §6.4 point 5: namespace's record of the one answer, while the arc runs, believed under the root's seal first
  const rec = g.release && !g.release.spent ? g.release : null;
  if (rec) {
    const why = rootSealProblem(P.garden(ctx.pot), g, Buffer.from(g['root-public-key'] || '', 'base64'));
    if (why)
      throw refuse(`garden.json's release record is not under the root's seal: ${why}. A finding; nothing written`);
  }
  // §6.7: in a keyed garden custody is read ONCE, here, in every form (--candidates included), before the origin is asked
  // or anything is drawn; nothing of what was read is printed. A garden whose locks are open is as it was.
  const locks = readLocks(ctx.pot);
  const keyed = potForm(locks) === 'keyed';
  let master = null;
  if (keyed) {
    master = await readMaster(ctx, g);
    held.sigma = sigmaOf(ctx, g, master.hex);
  } else {
    console.log(
      "marks: this garden's locks are open (planted before a garden's own secret): its entities are open too, one form per garden",
    );
  }
  const ex = await reservedRule(ctx, rec);
  // point 5 (i), for every form of a keyed garden: a record taken in place of the question holds under the key custody gives
  if (keyed && rec && !ex.asked) {
    const why = rootSealProblem(P.garden(ctx.pot), g, keyOf(master.hex, rootSalt(g.garden)).raw);
    if (why)
      throw refuse(
        `garden.json's release record is not under the root key custody gives: ${why}. A finding; nothing written`,
      );
  }
  if (guardian) {
    if (ctx.f.pair !== undefined || ctx.f['pair-index'] !== undefined)
      throw refuse(
        `${GUARDIAN} does not choose a pair: the rite draws five allowed IDs and the gardener picks one (spec §7.1); run identity ${GUARDIAN} --candidates`,
      );
  } else {
    pair = given.pair;
    // the answer check-pair gives, from one place (lib/pair.mjs): the reserved rule in plain words, then 盆 first
    // (spec §6.1, held here as well as in the search: two walls)
    const why = ruleFinding(pair, ex)?.words;
    if (why) throw refuse(`${chars(pair)}: ${why}; choose another`);
  }
  if (locks.agents[slug])
    throw refuse(
      `${slug} is already locked in this garden (${locks.agents[slug].identity_kanji}); a lock is never searched twice`,
    );
  const taken = pair ? takenFinding(pair, locks) : null;
  if (taken) throw refuse(`${chars(pair)}: ${taken.words}; choose another`);
  // spec §7.3 and §7.1: five attempts, deterministic; the gardener picks one. In a keyed garden the digest they are read
  // through is the garden's own (§6.7), so the same garden draws the same five and no other does. R2: the estimate covers
  // the draw as well as the signing search, said before it starts, from a measure of this host.
  if (held.sigma && pair) {
    // on stderr: the five printed on stdout are the same every time (--candidates twice, and after a restore), and a
    // measured estimate is not
    const secs = Math.max(1, Math.round((5 * 2 ** 20) / markRate(held.sigma)));
    console.error(
      `draw: five attempts for ${chars(pair)}, about ${secs} s on this machine (a keyed mark costs about twice an open one); the signing search follows`,
    );
  }
  const five = attempts({
    slug,
    garden: g.name,
    pair,
    exclude: ex,
    count: 5,
    taken: Object.values(locks.agents).map((e) => e.identity_pair),
    nsFirstTwo: guardian ? g.namespace.indices.slice(0, 2) : null,
    secret: held.sigma,
  });
  if (five.length < 5) throw halt('fewer than five attempts within the search bound');
  if (ctx.f.candidates) {
    console.log(
      `${slug}: five attempts${pair ? ` for ${chars(pair)}, the same two kanji each` : ', each a drawn allowed pair'}, its own two after:`,
    );
    for (const c of five) console.log(`  ${c.n}  ${c.kanji}   ${c.salt}`);
    console.log(
      `pick one with: identity ${slug}${pair ? ` --pair-index ${pair.join(',')}` : ''} --pick <1-5>   (none pleases the gardener: leave --pick out and the first stands, recorded as default)`,
    );
    return;
  }
  const id = pick ? five[pick - 1] : five[0];
  pair = id.pair;
  const { hex } = master || (await readMaster(ctx, g));
  // point 5 (i): a record taken in place of the question holds under the key custody gives, or nothing is locked
  if (!master && rec && !ex.asked) {
    const why = rootSealProblem(P.garden(ctx.pot), g, keyOf(hex, rootSalt(g.garden)).raw);
    if (why)
      throw refuse(
        `garden.json's release record is not under the root key custody gives: ${why}. A finding; nothing written`,
      );
  }
  const say = (e) => console.log(describeEstimate(e));
  let sg;
  try {
    sg = await searchSigning({
      masterHex: hex,
      base: `${slug}@${g.name}-sign`,
      want: pair.slice(0, n),
      onEstimate: say,
      onTick: (t) => console.log(`signing search: ${Math.round(t.elapsed)} s elapsed`),
    });
  } catch (e) {
    if (e.code === 'SEARCH_CAP')
      throw halt(
        `${e.message}; nothing was written. Run identity ${slug} again (a new search is a new lottery), or choose another pair.`,
      );
    throw e;
  }
  if (!sg) throw halt('no signing salt within the search bound');
  const at = new Date().toISOString();
  locks.agents[slug] = {
    identity_salt: id.salt,
    identity_locked_at: at,
    identity_pair: pair,
    identity_kanji: chars(pair),
    identity_kanji_full: id.kanji,
    picked: pick || 'default',
    identity_tier: 'plain',
    signing_salt: sg.salt,
    signing_locked_at: new Date().toISOString(),
    fp_attests: n,
    namespace: g.namespace.kanji,
  };
  writeJson(P.locks(ctx.pot), locks);
  sealRoot(hex, g, P.locks(ctx.pot));
  console.log(
    `${slug}: ${id.kanji} (${pick ? `attempt ${pick}` : 'the first, picked: default'})   identity ${id.salt}   signing ${sg.salt}   fingerprint ${sg.fingerprint} (attests ${n})`,
  );
  console.log('mark: a plain mark, two chosen kanji; unrendered here (rendering is optional, spec Open)');
}

/**
 * §6.7: every mark in a pot's locked-salts.json re-derived from its own salt, the way the mark skill's `check-locks <file>`
 * does for an open file. A keyed pot needs the garden's secret, so THIS verb reads custody once and derives it (the mark
 * skill's own has none, and says "not checked" for a keyed file, exit 3); an open pot needs no custody and reads none. The
 * reserved rule is not asked: nothing here searches, and it is offline. Exit 0 every lock re-derives · 1 an entry disagrees,
 * named · 2 refused (no locks, a form that is wrong) · 3 custody does not answer.
 */
async function cmdCheckLocks(ctx) {
  const g = garden(ctx);
  if (!fs.existsSync(P.locks(ctx.pot))) throw refuse(`no locked-salts.json in ${ctx.pot}: nothing to check`);
  const locks = readLocks(ctx.pot);
  const form = potForm(locks);
  let secret = null;
  try {
    if (form === 'keyed') {
      needRoot(g);
      const master = await readMaster(ctx, g);
      secret = sigmaOf(ctx, g, master.hex);
    }
    const problems = checkLocks(locks, { secret });
    for (const x of problems) console.log(`  ✗ ${x}`);
    if (problems.length) {
      console.log(`FAIL — ${problems.length} lock(s) disagree with their salts`);
      throw new Exit(1, null);
    }
    console.log(
      form === 'keyed'
        ? `every lock re-derives (keyed marks, ${MARK_DIGEST_KEYED}, from this garden's own secret)`
        : 'every lock re-derives from its salt',
    );
  } finally {
    secret?.fill(0);
  }
}

/**
 * B10-47 (2026-10-23): the reserved-mark rule as a check a walk calls before it proposes a pair, never an eye. The
 * answer identity gives, from the same place (lib/pair.mjs), against the same shipped set believed on the origin's
 * word. It always asks: a garden's record of an earlier answer is held to the root key custody gives, and this verb
 * opens no custody. With --pot it also says whether another entity in that garden holds the pair. First line:
 * free | reserved | taken, the pair, its numbers. Exit 0 free, 1 not free. Reads no custody, writes nothing.
 */
async function cmdCheckPair(ctx, rest) {
  if (rest.length)
    throw usage(`check-pair takes the pair as --pair 〇〇 or --pair-index <a>,<b>, not as ${JSON.stringify(rest[0])}`);
  const given = pairFrom(ctx.f);
  if (!given) throw usage('check-pair needs the pair: --pair 〇〇 (the two kanji) or --pair-index <a>,<b> (their numbers)');
  let locks = null;
  if (ctx.pot) {
    if (!fs.existsSync(P.garden(ctx.pot)))
      throw refuse(`${ctx.pot} holds no garden.json: not a pot, so its pairs cannot be asked; nothing was checked`);
    locks = readLocks(ctx.pot);
  }
  const ex = await reservedRule(ctx);
  const { pair } = given;
  const found = pairFindings({ pair, rule: ex, locks });
  const word = !found.length ? 'free' : found[0].kind === 'taken' ? 'taken' : 'reserved';
  console.log(`${word}  ${chars(pair)}  ${pair.join(',')}`);
  console.log(`  ${pairLine(pair, given.form)}`);
  for (const x of found) console.log(`  ${x.words}`);
  if (!found.length) {
    console.log(
      `  neither kanji is the wildcard 〇, the pair is not a set-A first with a set-B second, and its first is not 盆${
        locks ? '; no entity in this garden holds it' : "; not asked against a garden's own pairs (name --pot for that)"
      }`,
    );
    console.log(`next: identity <slug> --pot <dir> --pair-index ${pair.join(',')} --candidates`);
  } else console.log('choose another; nothing was written');
  console.log(`reserved set: believed through ${ex.via}`);
  if (found.length) throw new Exit(1, null);
}

/** What a verb wrote without sealing, and the command that seals exactly those paths when they are staged. */
function unsealedNote(pot, paths, { kin = null, kinPaths = [] } = {}) {
  const mine = paths.filter((p) => !kinPaths.includes(p));
  console.log(`unsealed: ${paths.join(', ')}`);
  const tool = `node ${path.relative(process.cwd(), fileURLToPath(import.meta.url)) || 'keys.mjs'} seal-staged --pot ${pot}`;
  if (mine.length) console.log(`next: git -C ${pot} add -- ${mine.join(' ')}  then  ${tool} --as <you> -- ${mine.join(' ')}`);
  // a kin's own file is sealed by its owner alone (AGENTS.md, Memory is the kin's own): the file changed, so the old seal no longer holds, and the kin re-seals it at their own seat
  if (kin && kinPaths.length)
    console.log(`the old seal on ${kinPaths.join(', ')} no longer holds (the file changed). ${kin} re-seals it as owner at their own seat: git -C ${pot} add -- ${kinPaths.join(' ')}  then  ${tool} --as ${kin} -- ${kinPaths.join(' ')}`);
}

async function cmdDerive(ctx, slug) {
  const all = ctx.f.all === true;
  if (all && slug) throw usage('derive takes a slug or --all, not both');
  if (!all && !slug) throw usage('derive <slug> --pot <dir>   or   derive --all --pot <dir>');
  const g = garden(ctx);
  needRoot(g);
  const locks = readLocks(ctx.pot);
  const slugs = all ? [g.name, ...Object.keys(locks.agents)] : [slug];
  // every slug is checked against the lock before custody is opened, so one bad name costs no unlock
  for (const sl of slugs) {
    if (sl !== g.name && !locks.agents[sl]?.signing_salt)
      throw refuse(`${sl} has no signing salt in this pot: run identity ${sl} first`);
  }
  const { hex } = await readMaster(ctx, g); // one unlock for the whole run
  const wrote = [];
  for (const sl of slugs) {
    let salt,
      n = 0,
      want = null;
    if (sl === g.name) salt = rootSalt(g.garden);
    else {
      const e = locks.agents[sl];
      salt = e.signing_salt;
      n = e.fp_attests;
      want = e.identity_pair;
    }
    const k = keyOf(hex, salt);
    if (n && fpIndices(k.fingerprint, n).join() !== want.slice(0, n).join()) {
      throw halt(
        `${sl}'s signing salt does not attest its pair under the salt in custody; the lock and the custody disagree`,
      );
    }
    const on = keyOnFile(ctx.pot, sl);
    if (on && !on.raw.equals(k.raw))
      throw refuse(`a different key is already on file for ${sl}; refusing to overwrite it`);
    if (!on) {
      writeKey(ctx.pot, sl, k.raw, k.fingerprint);
      for (const f of [`${sl}-public-key.bin`, `${sl}-fingerprint.txt`]) {
        const rel = `agents/${sl}/identity/${f}`;
        if (fs.existsSync(path.join(ctx.pot, rel))) wrote.push(rel);
      }
    }
    console.log(`${sl}: ${k.fingerprint}${on ? '   (already on file, the same)' : ''}`);
  }
  // Bonsai's gap 72: these are written unsealed, and the pot's own gate refuses an unsealed file. The seal-staged guard stays
  // (only named paths, never the whole index); the tool names what it wrote and the command that seals it.
  if (wrote.length) unsealedNote(ctx.pot, wrote);
}

// A ULID, generated and never typed (AGENTS.md): 48 bits of time then 80 of randomness, Crockford base32.
function ulid() {
  const A = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  let t = Date.now(),
    head = '';
  for (let i = 0; i < 10; i++) {
    head = A[t % 32] + head;
    t = Math.floor(t / 32);
  }
  const r = crypto.randomBytes(10);
  let bits = '';
  for (const b of r) bits += b.toString(2).padStart(8, '0');
  let tail = '';
  for (let i = 0; i < 80; i += 5) tail += A[parseInt(bits.slice(i, i + 5), 2)];
  return head + tail;
}

async function cmdSeed(ctx) {
  const g = garden(ctx);
  needRoot(g);
  if (!g.namespace) throw refuse('this garden has no namespace yet: run namespace first');
  // a garden may have no guardian (planting runbook 6.1). The choice is said, never inferred: a registry is written once, so a
  // forgotten `identity` must not become a garden without one
  const alone = !!ctx.f['no-guardian'];
  if (alone && (readLocks(ctx.pot).agents['bonsai-shin'] || keyOnFile(ctx.pot, 'bonsai-shin')))
    throw refuse('--no-guardian, but bonsai-shin already has an ID or a key in this pot; nothing written');
  if (!ctx.f['bonsai-entry'])
    throw refuse("Bonsai's seed entry is an input, the origin garden's published key: --bonsai-entry <file>");
  let be;
  try {
    be = JSON.parse(fs.readFileSync(ctx.f['bonsai-entry'], 'utf8'));
  } catch (e) {
    throw refuse(`${ctx.f['bonsai-entry']} cannot be read (${e.code || 'not JSON'})`);
  }
  if (be?.format !== SEED_FORMAT)
    throw refuse(`the Bonsai entry is not ${SEED_FORMAT} (it says ${be?.format ?? 'nothing'}); nothing written`);
  const beRaw = Buffer.from(be['public-key'] || '', 'base64');
  if (
    be.slug !== 'bonsai' ||
    beRaw.length !== 32 ||
    crypto.createHash('sha256').update(beRaw).digest('hex').slice(0, 32) !== be.fingerprint
  ) {
    throw refuse('the Bonsai entry is not a slug "bonsai" with a 32-byte public key whose fingerprint it states');
  }
  // §8.1, said openly: this question is also the origin's count of plantings that reach seed. Beside the seal it
  // carries the release this checkout is and whether the garden is a rehearsal; nothing of the garden
  const release = releaseOf(checkoutOf(SHIPPED));
  const count = release ? { event: 'seed', release, 'lab-preview': g['lab-preview'] === true } : null;
  const vouched = await vouchBonsai(ctx, ctx.f['bonsai-entry'], be, count);
  const locks = readLocks(ctx.pot);
  const { hex } = await readMaster(ctx, g);
  const tier = g['custody-tier'];
  const entry = (slug, type, extra = {}) => {
    const salt = slug === g.name ? rootSalt(g.garden) : locks.agents[slug]?.signing_salt;
    if (!salt)
      throw refuse(
        `${slug} has no signing salt in this pot: run identity ${slug} first${slug === 'bonsai-shin' ? ' (or, for a garden with no guardian, seed --no-guardian)' : ''}`,
      );
    const on = keyOnFile(ctx.pot, slug);
    if (!on) throw refuse(`no key on file for ${slug}: run derive ${slug} first`);
    const k = keyOf(hex, salt);
    if (!on.raw.equals(k.raw))
      throw refuse(`the key on file for ${slug} does not derive from this garden's salt; refusing to seed`);
    return {
      slug,
      path: `agents/${slug}`,
      type,
      fingerprint: k.fingerprint,
      'fp-attests': slug === g.name ? 0 : locks.agents[slug].fp_attests,
      'custody-tier': tier,
      ...extra,
    };
  };
  const agents = [
    entry(g.name, 'garden', { shintai: 'none' }),
    entry(g.gardener, 'gardener'),
    {
      slug: 'bonsai',
      path: 'agents/bonsai',
      type: 'seed',
      origin: true,
      fingerprint: be.fingerprint,
      'fp-attests': be['fp-attests'] ?? 2,
      vouched,
    },
    ...(alone ? [] : [entry('bonsai-shin', 'shin', { parent: 'bonsai' })]),
    ...shinsOf(g).map((s) => entry(s, 'shin')),
  ];
  // The gardener's ruling, 2026-10-11 ("option 2"): a garden keeps ONE registry, in the origin's shape; the key fields
  // seed writes live inside each entry, and the display fields (name, pronouns, accent, one-line, tagline …) are
  // the garden's to fill. Seed writes the shape once, and on a second run accepts a registry whose key fields still
  // agree with what the keys say, leaving the display fields as they were.
  const shown = (a) => {
    if (a.slug === g.name) return { kanji: g.namespace.kanji, shintai: 'none' };
    if (a.slug === 'bonsai') return { kanji: be.kanji || null, shintai: 'origin' };
    const e = locks.agents[a.slug] || {};
    return {
      kanji: e.identity_kanji_full || e.identity_kanji || null,
      shintai: a.type === 'gardener' ? 'none' : 'own',
    };
  };
  // F-26 (the gardener, 2026-10-20): a kin is never "it"; whoever's pronouns are not yet known is they/them, never a
  // blank a reader falls back from. The garden itself is a place, not someone, and carries none. The origin, Bonsai,
  // takes the pronouns his seed entry states, when it states them; the choices (7a) fill everyone's own at 7c.
  const pronounsOf = (a) =>
    a.slug === g.name
      ? null
      : a.slug === 'bonsai' && typeof be.pronouns === 'string' && be.pronouns.trim()
        ? be.pronouns.trim()
        : UNKNOWN_PRONOUNS;
  const shaped = (a) => {
    const { kanji, shintai } = shown(a);
    const out = {
      slug: a.slug,
      name: a.slug,
      kanji,
      'kanji-chars': kanji ? [...kanji] : null,
      pronouns: pronounsOf(a),
      type: a.type,
      shintai,
      parent: a.parent || null,
      principal: null,
      status: 'active',
      direction: null,
      guardian: null,
      element: null,
      fp8: a.fingerprint.slice(0, 8),
      fingerprint: a.fingerprint,
      'fp-attests': a['fp-attests'],
      'custody-tier': a['custody-tier'],
    };
    if (a.origin) {
      out.origin = true;
      out.vouched = a.vouched;
    }
    return { ...out, 'accent-rgba': null, 'mark-url': null, 'one-line': null, tagline: null, path: a.path };
  };
  const KEY_FIELDS = ['slug', 'type', 'fingerprint', 'fp-attests', 'custody-tier', 'parent', 'origin', 'path'];
  const reg = {
    $schema: 'https://bon-sai.garden/schemas/agent-registry-v1.json',
    _meta: {
      id: ulid(),
      description: `${g.name}: the garden's one registry, keys and roster together, in the origin garden's shape. Key fields as seed wrote them; the display fields are the garden's to fill.`,
      version: '1.0.0',
      created: today(),
      'tended-by': g.gardener,
      garden: g.garden,
    },
    garden: g.garden,
    agents: agents.map(shaped),
  };
  const existing = fs.existsSync(P.registry(ctx.pot)) ? fs.readFileSync(P.registry(ctx.pot), 'utf8') : null;
  let keep = false;
  if (existing !== null) {
    let was = null;
    try {
      was = JSON.parse(existing);
    } catch {
      /* other content: refused below */
    }
    const have = was && Array.isArray(was.agents) ? was.agents : null;
    // a second seed over the same registry: the origin vouched again; the record keeps the first answer's time
    const bonsaiWas = have?.find((x) => x.slug === 'bonsai');
    if (bonsaiWas && typeof bonsaiWas.vouched === 'string')
      agents.find((x) => x.slug === 'bonsai').vouched = bonsaiWas.vouched;
    const want = agents.map(shaped);
    const same =
      have &&
      have.length === want.length &&
      want.every((w) => {
        const h = have.find((x) => x.slug === w.slug);
        return (
          h && KEY_FIELDS.every((k) => (h[k] ?? null) === (w[k] ?? null)) && (!w.origin || h.vouched === w.vouched)
        );
      });
    if (!same)
      throw refuse(
        `${P.registry(ctx.pot)} already exists and its key fields (slug, type, fingerprint, fp-attests, custody-tier, parent, origin, path) do not match what the keys say; the seed writes a registry once and never over other content`,
      );
    keep = true; // display fields are the garden's: left exactly as they are
    // a carried slug's body is staged only once its lineage is in the pot (spec-passport §3.4, T20): the records come first, the link last
    for (const r of have ?? []) {
      const sp = PV.stagingProblems(ctx.pot, r);
      if (sp.length) throw refuse(`${sp[0].detail}; the lineage comes before the body; nothing written`);
    }
  }
  const bOn = keyOnFile(ctx.pot, 'bonsai');
  if (bOn && !bOn.raw.equals(beRaw)) throw refuse('a different Bonsai key is already on file in this pot');
  if (!bOn) writeKey(ctx.pot, 'bonsai', beRaw, be.fingerprint);
  if (!keep) writeJson(P.registry(ctx.pot), reg);
  sealRoot(hex, g, P.registry(ctx.pot));
  // spec §6.4 point 5: the record is spent once the registry is written; a verb after the arc asks again
  if (g.release && !g.release.spent) {
    g.release.spent = new Date().toISOString();
    writeJson(P.garden(ctx.pot), g);
    sealRoot(hex, g, P.garden(ctx.pot));
    console.log('release record: spent; a verb after the arc asks bon-sai.garden again');
  }
  for (const a of agents)
    console.log(
      `${a.slug.padEnd(14)} ${a.type.padEnd(9)} ${a.fingerprint}  attests ${a['fp-attests']}${a.origin ? "  (the origin's key, an input)" : ''}`,
    );
  // F-21 (the gardener, 2026-10-15): every key-holder of this garden gets a home of their own, written with the roster
  const homes = plantHomes(ctx.pot, { reg: readJson(P.registry(ctx.pot)), g });
  if (homes.length) {
    console.log(`homes: ${homes.length} file(s) under home/, each its owner's to seal`);
    unsealedNote(ctx.pot, homes);
  }
}

async function cmdVerify(ctx) {
  if (ctx.f.keys !== 'pot')
    throw usage(
      "this skill verifies against a pot: --keys pot --pot <dir> --file <path> (the published keys are bonsai-garden-sign's verify)",
    );
  if (!ctx.f.file) throw usage('verify needs --file <path>');
  const file = path.resolve(ctx.f.file);
  if (!fs.existsSync(file)) throw refuse(`file not found: ${file}`);
  // the root is the named pot, never discovered by walking up from the file (spec §11)
  // a pot that declared its own rehearsal softens custody-fallback for ITS root only (pot-verdict.mjs); core's policy is untouched
  const { v, softened } = potVerdict(ctx.pot, file);
  const meta = v.meta || {};
  const reg = readJson(P.registry(ctx.pot));
  const entry = reg && (reg.agents || []).find((a) => a.slug === meta.signer);
  if (v.status === 'ok' || v.accepted === true) {
    console.log(`ok       ${file}${v.status !== 'ok' ? `  [${v.status}]` : ''}`);
    console.log(`  signer:      ${meta.signer} (${meta.role})`);
    console.log(`  fingerprint: ${meta.fingerprint}`);
    console.log(
      `  custody:     ${meta.custody || 'not declared in the seal'}; the registry says ${entry?.['custody-tier'] ? entry['custody-tier'] : 'nothing'}`,
    );
    if (softened) console.log(`  ${labNote(1)}`);
    return;
  }
  console.error(`FAIL     ${file}  [${v.status}]`);
  if (v.reason) console.error(`  why: ${v.reason}`);
  if (v.status === 'custody-refused') console.error(`  note: ${NOT_LAB_NOTE}`);
  throw new Exit(1, null);
}

/**
 * Spec §10: the body this garden's files make, and the salt behind each key it names. No name and no slug goes in:
 * the keys of the body say the role, the public key says who. `over` is what the files do not hold: the day, the
 * sequence, the release, `previous` from the second envelope on, and `expires` when he chose one (absent is none).
 */
function bonsaiOf(reg) {
  const bonsai = (reg.agents || []).find((a) => a.slug === 'bonsai');
  if (!bonsai?.fingerprint)
    throw refuse("the registry holds no fingerprint for Bonsai, the guardian's parent: run seed first");
  return bonsai.fingerprint;
}

function attestationBody(ctx, g, reg, locks, over) {
  if (!(reg?.agents || []).some((a) => a.slug === GUARDIAN))
    throw refuse(
      "this garden has no guardian, and the key list that calls home is signed by one (spec §10): there is no call home for this garden yet; nothing written",
    );
  const parent = bonsaiOf(reg);
  const salts = [[g.name, rootSalt(g.garden), g['root-public-key'], g['root-fingerprint']]];
  const entity = (slug) => {
    const l = locks.agents[slug];
    if (!l?.identity_kanji_full || !l.signing_salt)
      throw refuse(`${slug} has no ID in this pot: run identity ${slug} first`);
    const on = keyOnFile(ctx.pot, slug);
    if (!on) throw refuse(`no key on file for ${slug}: run derive ${slug} first`);
    const b64 = on.raw.toString('base64');
    salts.push([slug, l.signing_salt, b64, on.fingerprint]);
    return { id: l.identity_kanji_full, fingerprint: on.fingerprint, 'public-key': b64, 'fp-attests': l.fp_attests };
  };
  const guardian = {
    ...entity(GUARDIAN),
    parent,
    picked: locks.agents[GUARDIAN].picked === 'default' ? 'default' : 'gardener',
  };
  const body = {
    garden: {
      id: g.garden,
      namespace: g.namespace?.kanji ?? null,
      'root-fingerprint': g['root-fingerprint'],
      'root-public-key': g['root-public-key'],
    },
    guardian,
    gardener: entity(g.gardener),
    shin: shinOrder(shinsOf(g).map(entity)), // ordered by fingerprint: one set of shin, one body (§10)
    'custody-tier': g['custody-tier'],
    'lab-preview': g['lab-preview'] === true,
    rite: 'bunshin',
    created: over.created,
    ...(over.expires !== undefined ? { expires: over.expires } : {}),
    sequence: over.sequence,
    release: over.release,
    ...(over.previous !== undefined ? { previous: over.previous } : {}),
  };
  return { body, salts, parent };
}

/** What a body's own fields give back to `attestationBody`: so consent and send ask whether the files still make THIS body. */
const overOf = (b) => ({
  created: b.created,
  sequence: b.sequence,
  release: b.release,
  ...(b.expires !== undefined ? { expires: b.expires } : {}),
  ...(b.previous !== undefined ? { previous: b.previous } : {}),
});

/** The core release that writes the envelope: the sealed manifest's version, or `unreleased` for a checkout that is none. */
const coreRelease = () => releaseOf(checkoutOf(SHIPPED)) || 'unreleased';

/** The envelope on file, or null; a file that is not JSON is refused, never overwritten. */
function envelopeOnFile(file) {
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    throw refuse(`${file} exists and is not an envelope (not JSON); nothing written`);
  }
}
const sameBody = (a, b) => {
  try {
    return canonical(a) === canonical(b);
  } catch {
    return false;
  }
};
/** An envelope from before 0.9.4: no `sequence`. Nothing could send it, so it is made again, not replaced on a chain. */
const beforeSequence = (env) => !!env && typeof env.body === 'object' && env.body !== null && !('sequence' in env.body);
const NEEDS_OF_ATTEST = ['root', 'guardian', 'shin'];

const endText = (body) => (body.expires ? `ends ${body.expires}` : 'no end date');

async function cmdAttest(ctx, sub) {
  if (sub === 'consent') return cmdAttestConsent(ctx);
  if (sub === 'send') return cmdAttestSend(ctx);
  if (sub === 'withdraw') return cmdAttestWithdraw(ctx);
  if (sub)
    throw usage(
      `attest --pot <dir> (--until <YYYY-MM-DD> | --no-end-date), then attest consent, attest send, attest withdraw, each --pot <dir>; not ${sub}`,
    );
  // the end date is his choice and has no default: a silent default would be a decision made for him (§10)
  const today = ctx.today();
  const oneYear = oneYearAfter(today);
  const until = ctx.f.until;
  const none = ctx.f['no-end-date'] === true;
  if ((until === undefined && !none) || (until !== undefined && none))
    throw refuse(
      `the end date is yours to choose, and there is no default: give --until <YYYY-MM-DD> (one year from today is ${oneYear}, the day I recommend) or --no-end-date, one of the two and not both; nothing written`,
    );
  if (until !== undefined) {
    if (!isRealDay(until))
      throw refuse(`--until ${JSON.stringify(until)} is not a real day, YYYY-MM-DD; one year from today is ${oneYear}; nothing written`);
    if (!(until > today))
      throw refuse(`--until ${until} is not after today (${today}); one year from today is ${oneYear}; nothing written`);
  }
  const g = garden(ctx);
  needRoot(g);
  const reg = readJson(P.registry(ctx.pot));
  if (!reg) throw refuse('no registry in this pot: run seed first');
  const early = publicMaterialProblems({ g, reg });
  if (early.length) throw refuse(`${early[0].why}; nothing written`);
  // a root key that is not 32 bytes of base64 is the reader's to refuse (lib/attestation.mjs, the one place that rules
  // it), below, before any salt is read: a second copy of the rule here was a guard nobody would miss (2026-10-22)
  const file = P.attestation(ctx.pot);
  const was = envelopeOnFile(file);
  const locks = readLocks(ctx.pot);
  const parent = bonsaiOf(reg);
  const chained = !!was && !beforeSequence(was); // the pot's last envelope, which this one follows
  if (chained) {
    const wp = envelopeProblems(was, { parent, need: NEEDS_OF_ATTEST });
    if (wp.length)
      throw refuse(
        `the envelope on file does not read (${[...new Set(wp.map((x) => x.reason))].join(', ')}: ${wp[0].detail}); this one follows it by its hash, so it will not follow what no reader takes. Move ${file} aside and run attest again to make it afresh; nothing written`,
      );
  }
  const release = coreRelease();
  const choice = until !== undefined ? { expires: until } : {};
  const probe = attestationBody(ctx, g, reg, locks, { created: today, sequence: 1, release, ...choice });
  // an envelope older than FRESH_DAYS is not unchanged (A6, A54): the door takes no list that old, so "already" would leave him
  // a list nobody can send; the same choices make the next one, sequence one above, `previous`, `created` today
  const stale = chained && ageDays(was.body.created, today) > FRESH_DAYS;
  const same = chained && contentKey(was.body) === contentKey(probe.body) && !stale;
  if (same) {
    // nothing changed: this list is already the one on file, and nothing is read from custody or written
    console.log(`already: nothing changed; the envelope on file stands (sequence ${was.body.sequence}, ${endText(was.body)}); nothing written`);
    return;
  }
  const over = chained
    ? { created: today, sequence: was.body.sequence + 1, previous: envelopeHash(was.body), release, ...choice }
    : { created: today, sequence: 1, release, ...choice };
  const { body, salts } = attestationBody(ctx, g, reg, locks, over);
  // attest writes no body its reader would refuse, so a refusal by the reader names a body another tool made
  const bp = bodyProblems(body, { parent });
  if (bp.length) throw refuse(`${[...new Set(bp.map((x) => x.reason))].join(', ')}: ${bp[0].detail}; nothing written`);
  const { hex } = await readMaster(ctx, g); // ONE read of custody for the whole set: every key below derives from it in memory
  for (const [slug, salt, b64] of salts)
    if (keyOf(hex, salt).b64 !== b64)
      throw refuse(`the key on file for ${slug} does not derive from this garden's salt; nothing signed`);
  const bytes = signedBytes(body);
  const saltOf = new Map(salts.map(([, salt, , fp]) => [fp, salt]));
  const sig = (by, salt, fingerprint) => ({
    by,
    fingerprint,
    signature: signData(hex, salt, bytes).toString('base64'),
  });
  // the root, the guardian and every shin, in the entries' order; his is `attest consent`'s alone and never made here
  const signatures = [
    sig('root', rootSalt(g.garden), body.garden['root-fingerprint']),
    sig('guardian', locks.agents[GUARDIAN].signing_salt, body.guardian.fingerprint),
    ...body.shin.map((e) => sig('shin', saltOf.get(e.fingerprint), e.fingerprint)),
  ];
  const text = jsonText({ format: ATTESTATION, body, signatures });
  // `previous` is the SHA-256 of a public envelope, 64 hex by its nature (as the release record's sha256 is): the one value
  // of the document that is not scanned for the shape of a master salt. It is computed from the envelope on file, never read
  // from anywhere a salt could be.
  const late = publicMaterialProblems({ g, reg, doc: text.replace(/("previous":\s*")[0-9a-f]{64}"/, '$1"'), hex });
  if (late.length) throw refuse(`${late[0].why}; nothing written`);
  if (chained) fs.writeFileSync(P.previous(ctx.pot), fs.readFileSync(file, 'utf8')); // what consent shows the old end date from
  fs.writeFileSync(file, text);
  const total = 3 + body.shin.length;
  console.log(
    `attestation: ${file}  ${ATTESTATION}: no names; sequence ${body.sequence}; signed by the root, the guardian and ${body.shin.length} shin (${signatures.length} of ${total})`,
  );
  if (chained)
    console.log(
      `renewed: ${body.expires ? `now ends ${body.expires}` : 'now has no end date'} (was ${endText(was.body)}); sequence ${body.sequence} replaces ${body.previous.slice(0, 8)}`,
    );
  if (stale && contentKey(was.body) === contentKey(body))
    console.log(
      `made afresh: the list on file was made on ${was.body.created}, ${ageDays(was.body.created, today)} days ago, and bon-sai.garden takes none older than ${FRESH_DAYS} days; this one says the same and is made today`,
    );
  console.log(`end date: ${body.expires ? `the list stands until ${body.expires}, UTC` : 'none'}`);
  if (!body.expires) console.log(NO_END_DATE_COST);
  console.log(END_DATE_LIMIT);
  console.log(`custody-tier: ${g['custody-tier']}${g['lab-preview'] ? '  (LAB PREVIEW)' : ''}`);
  console.log(
    `awaiting the gardener: attest consent --pot ${ctx.pot}, at a terminal of his own; nothing is signed in his name here`,
  );
  console.log('not sent: attest sends nothing; after attest consent, attest send is the one sender, and it needs no key');
}

/** The envelope on file, read for consent and send: not the form before 0.9.4, and the body this garden's files still make. */
function envelopeForUse(ctx, what) {
  const g = garden(ctx);
  needRoot(g);
  const reg = readJson(P.registry(ctx.pot));
  if (!reg) throw refuse('no registry in this pot: run seed first');
  const file = P.attestation(ctx.pot);
  const env = envelopeOnFile(file);
  if (!env) throw refuse(`no envelope at ${file}: run attest first`);
  if (beforeSequence(env))
    throw refuse(`${file} is the form before 0.9.4 (it has no sequence); run attest again, which makes it afresh, then ${what}; nothing done`);
  const locks = readLocks(ctx.pot);
  const { body, parent } = attestationBody(ctx, g, reg, locks, overOf(env.body));
  return { g, reg, file, env, locks, body, parent, same: sameBody(env.body, body) };
}

/**
 * Spec §10: the gardener's own signature, the one act this arc guards. Only at an interactive terminal; the body shown
 * in plain words, with the end date and, for a renewal, the old day and the new; signed only after he types the
 * guardian's pair back; then every signature checked. It SENDS NOTHING: `attest send` is the one sender.
 */
async function cmdAttestConsent(ctx) {
  const term = ctx.terminal;
  if (!term.interactive)
    throw refuse(
      "attest consent is the gardener's own hand: it runs only at an interactive terminal (stdin and stdout), and a seat's shell is not one; nothing signed",
    );
  const { g, file, env, locks, body, parent, same } = envelopeForUse(ctx, 'attest consent');
  if (!same) throw refuse(`${file} is not the body this garden's files make: run attest again; nothing signed`);
  const ready = envelopeProblems(env, { parent, need: NEEDS_OF_ATTEST });
  if (ready.length) throw refuse(`${ready[0].reason}: ${ready[0].detail}; nothing signed`);
  if (!env.signatures.some((s) => s.by === 'gardener')) {
    const fp8 = (fp) => fp.slice(0, 8);
    term.say('The envelope your garden sends home, in plain words. It names no one; its keys say who.');
    term.say(`  garden     ${body.garden.namespace}  ${body.garden.id}  root ${fp8(body.garden['root-fingerprint'])}`);
    term.say(
      `  guardian   ${body.guardian.id}  ${body.guardian.fingerprint}  divided from Bonsai ${fp8(body.guardian.parent)}  (${body.guardian.picked === 'gardener' ? 'you picked it' : 'the first of the five, by default'})`,
    );
    term.say(`  you        ${body.gardener.id}  ${body.gardener.fingerprint}`);
    term.say(
      `  shin       ${body.shin.length ? body.shin.map((s) => `${s.id} ${fp8(s.fingerprint)}`).join(', ') : 'none'}`,
    );
    term.say(`  custody    ${body['custody-tier']}${body['lab-preview'] ? '  (LAB PREVIEW)' : ''}`);
    term.say(`  sequence   ${body.sequence}${body.previous ? `, replacing ${fp8(body.previous)}` : ', the first'}`);
    term.say(`  end date   ${body.expires ? `the list stands until ${body.expires}, UTC` : 'none: this list never ends by itself'}`);
    if (body.previous) {
      let old = null;
      try {
        const prev = readJson(P.previous(ctx.pot));
        if (prev?.body && envelopeHash(prev.body) === body.previous) old = prev.body;
      } catch {
        old = null;
      }
      if (!old) term.say('  renewal    the list it replaces is not on file here, so its end date cannot be shown');
      else {
        const from = old.expires ?? null;
        const to = body.expires ?? null;
        const moved =
          from === to
            ? 'unchanged'
            : from === null
              ? 'from no end date to a day'
              : to === null
                ? 'from a day to no end date'
                : to > from
                  ? 'later'
                  : 'earlier';
        term.say(`  renewal    was ${from ? `ends ${from}` : 'no end date'}; now ${to ? `ends ${to}` : 'no end date'}: ${moved}`);
      }
    }
    if (!body.expires) term.say(NO_END_DATE_COST);
    term.say(END_DATE_LIMIT);
    term.say('Your signature says: I invited this guardian into my garden.');
    term.say(
      "It sends nothing. `attest send` posts exactly this file, and nothing beside it, to bon-sai.garden, which keeps a copy and answers a stranger who holds a key's fingerprint that this is your garden's own word, passed on and not checked; `attest withdraw` has it deleted.",
    );
    const lockNow = lockSays(ctx.pot);
    if (!lockNow.keyed)
      term.say(
        lockNow.open
          ? "Note: this garden was planted before custom salts, so `attest send` will refuse it: a list of guessed names could be tested against its namespace and its kanji, and bon-sai.garden takes key lists only from gardens planted with their own salt secret. You may still sign: the signed list is what your garden's packages carry (`--keys bundle`)."
          : `Note: \`attest send\` will refuse this garden: its lock does not say how its marks were made (${lockNow.why}), and the tool does not send what it cannot tell. You may still sign: the signed list is what your garden's packages carry (\`--keys bundle\`).`,
      );
    const typed = String(
      (await term.ask("Type the guardian's pair, the first two kanji of their ID, to sign; anything else stops:")) ?? '',
    ).trim();
    if (typed !== [...body.guardian.id].slice(0, 2).join(''))
      throw refuse("what was typed is not the guardian's pair; nothing signed");
    const { hex } = await readMaster(ctx, g);
    const salt = locks.agents[g.gardener].signing_salt;
    if (keyOf(hex, salt).b64 !== body.gardener['public-key'])
      throw refuse(`the key on file for ${g.gardener} does not derive from this garden's salt; nothing signed`);
    // the file's order: root, guardian, gardener, then every shin
    env.signatures.splice(2, 0, {
      by: 'gardener',
      fingerprint: body.gardener.fingerprint,
      signature: signData(hex, salt, signedBytes(body)).toString('base64'),
    });
  }
  const all = envelopeProblems(env, { parent });
  if (all.length) throw refuse(`${all[0].reason}: ${all[0].detail}; not written`);
  const text = jsonText(env);
  if (fs.readFileSync(file, 'utf8') !== text) fs.writeFileSync(file, text);
  console.log(`attestation: ${file}  signed by the root, the guardian, the gardener and ${body.shin.length} shin: all ${3 + body.shin.length} signatures`);
  console.log(`not sent: consent sends nothing; attest send --pot ${ctx.pot} is the one sender`);
}

/**
 * Spec §10, *Sending*: one POST of the file's exact bytes to the origin, no key and no touch, one attempt, no retry, no
 * daemon. It refuses what must not go: fewer than `3 + shin.length` signatures, a body the reader refuses, a body this
 * garden's files no longer make, a list already lapsed by the sender's own day. A receipt is kept only when believed.
 */
async function cmdAttestSend(ctx) {
  await refuseUnlessKeyed(ctx);
  const { file, env, body, parent, same } = envelopeForUse(ctx, 'attest send');
  const shape = envelopeProblems(env, { parent, need: [] });
  if (shape.length)
    throw refuse(`${shape[0].reason}: ${shape[0].detail}; not sent. The reader refuses it; run attest again, then attest consent`);
  const want = 3 + env.body.shin.length;
  if (env.signatures.length < want) {
    const lacking = envelopeProblems(env, { parent }).filter((p) => p.reason === 'signature-role').map((p) => p.detail);
    const hisOnly = lacking.length === 1 && /gardener/.test(lacking[0]);
    throw refuse(
      `the envelope carries ${env.signatures.length} of ${want} signatures (${lacking.join('; ')}); not sent. ${hisOnly ? 'The gardener has not consented: attest consent' : 'Run attest, then attest consent'}`,
    );
  }
  if (!same) throw refuse(`${file} is not the body this garden's files make; not sent. Run attest again, then attest consent`);
  if (env.body.expires !== undefined && env.body.expires < ctx.today())
    throw refuse(
      `the list ended on ${env.body.expires}, before today (${ctx.today()}), and the door would refuse it; not sent. Renew it: attest --until <day>, then attest consent`,
    );
  const age = ageDays(env.body.created, ctx.today());
  if (age > FRESH_DAYS)
    throw refuse(
      `the list was made on ${env.body.created}, ${age} days before today (${ctx.today()}); bon-sai.garden takes none older than ${FRESH_DAYS} days and would refuse it as stale; not sent. Make a new one: attest --until <day> or attest --no-end-date, then attest consent`,
    );
  const bytes = fs.readFileSync(file);
  const expect = {
    envelopeSha256: envelopeHash(env.body),
    rootFingerprint: env.body.garden['root-fingerprint'],
    sequence: env.body.sequence,
  };
  const r = await sendEnvelope(bytes, expect, ctx.callHome);
  if (!r.ok) throw halt(`not sent: ${r.why}. Nothing was changed here; run attest send again when you wish`);
  fs.writeFileSync(P.receipt(ctx.pot), jsonText(r.receipt));
  console.log(
    `sent: bon-sai.garden ${r.receipt.already === true ? 'already held' : 'took'} sequence ${r.receipt.sequence} on ${r.receipt.received_at.slice(0, 10)}; the receipt is kept at ${P.receipt(ctx.pot)}`,
  );
  console.log(`end date: ${endText(env.body)}`);
}

/**
 * Spec §10, *Leaving*: the root's own signed note that this garden leaves the origin. It signs only as the root, names
 * the envelope's hash, and refuses a headless run: a seat's shell is not the gardener's hand.
 */
async function cmdAttestWithdraw(ctx) {
  const term = ctx.terminal;
  if (!term.interactive)
    throw refuse(
      "attest withdraw is the gardener's own hand: it runs only at an interactive terminal (stdin and stdout), and a seat's shell is not one; nothing signed",
    );
  const { g, env, body, parent } = envelopeForUse(ctx, 'attest withdraw');
  const shape = envelopeProblems(env, { parent, need: [] });
  if (shape.length) throw refuse(`${shape[0].reason}: ${shape[0].detail}; nothing signed`);
  const note = {
    root_fingerprint: body.garden['root-fingerprint'],
    garden: body.garden.id,
    envelope_sha256: envelopeHash(env.body),
    created: ctx.today(),
  };
  term.say('Withdraw this garden\'s key list from bon-sai.garden, in plain words:');
  term.say(`  garden     ${body.garden.namespace}  ${body.garden.id}  root ${body.garden['root-fingerprint'].slice(0, 8)}`);
  term.say(`  the list   sequence ${body.sequence}, ${note.envelope_sha256.slice(0, 8)}`);
  term.say(
    `After this, bon-sai.garden deletes your garden's key list, its keys, its ID and its name, and keeps one scrambled mark of the old list for at most ${FRESH_DAYS} days, so that a copy of it sent again is refused; then it deletes the mark too. A stranger who asks about any of your keys gets the same answer as for a key it never heard of. It reaches no package, no other copy and not our host's own recovery history of its records (the privacy notice says how long that is kept); the list at home is unchanged. Only the root signs this, and nobody can undo it but a new list.`,
  );
  const typed = String((await term.ask("Type the garden's three kanji to sign; anything else stops:")) ?? '').trim();
  if (typed !== body.garden.namespace) throw refuse("what was typed is not this garden's namespace; nothing signed");
  const { hex } = await readMaster(ctx, g);
  if (keyOf(hex, rootSalt(g.garden)).b64 !== body.garden['root-public-key'])
    throw refuse("the root key on file does not derive from this garden's salt; nothing signed");
  const bytes = Buffer.from(`${WITHDRAWAL_FORMAT}\n${canonical(note)}`, 'utf8');
  const doc = {
    format: WITHDRAWAL_FORMAT,
    body: note,
    signature: {
      by: 'root',
      fingerprint: note.root_fingerprint,
      signature: signData(hex, rootSalt(g.garden), bytes).toString('base64'),
    },
  };
  const text = jsonText(doc);
  fs.writeFileSync(P.withdrawal(ctx.pot), text);
  console.log(`withdrawal: ${P.withdrawal(ctx.pot)}  signed by the root alone, naming ${note.envelope_sha256.slice(0, 8)}`);
  const r = await sendWithdrawal(
    Buffer.from(text),
    { envelopeSha256: note.envelope_sha256, rootFingerprint: note.root_fingerprint },
    ctx.callHome,
  );
  if (!r.ok) throw halt(`not sent: ${r.why}. The signed note is kept at ${P.withdrawal(ctx.pot)}; run attest withdraw again when you wish`);
  console.log(`withdrawn: bon-sai.garden ${r.receipt.already === true ? 'had already taken' : 'took'} the note on ${r.receipt.received_at.slice(0, 10)}`);
}

// ── seal-staged: a commit's seals, with this garden's own keys (rt's spec §7; the move into core) ──

function gitIn(pot, args) {
  const r = spawnSync('git', ['-C', pot, ...args], { encoding: 'utf8' });
  if (r.error) throw halt(`git cannot run here (${r.error.code}); a check that cannot run is not a pass`);
  return r;
}
const zsplit = (out) => out.split('\0').filter(Boolean);
// T too: a link that becomes a regular file is a change of kind, neither added nor modified
const stagedIn = (pot, filter = 'ACMRT') =>
  zsplit(gitIn(pot, ['diff', '--cached', '--name-only', `--diff-filter=${filter}`, '-z']).stdout);
const fullyStaged = (pot, rel) => gitIn(pot, ['diff', '--quiet', '--', rel]).status === 0;
// in the index at all: `git diff --quiet` reads 0 for an UNTRACKED file, so an unstaged seal passed as staged (F-17, the kobun
// dry run, 2026-10-14: garden.json, the registry and the attestation would have been committed without their seals)
const tracked = (pot, rel) => gitIn(pot, ['ls-files', '--error-unmatch', '--', rel]).status === 0;
const isSidecar = (rel) => rel.endsWith('.bonsaisig');
const LAB_POLICY_NOTE = NOT_LAB_NOTE;

/** The owner gate: an owner seal on a file whose credit names someone else. */
function ownerProblem(pot, rel) {
  const found = findSidecar(path.join(pot, rel));
  if (!found.path) return null;
  let d;
  try {
    d = JSON.parse(fs.readFileSync(found.path, 'utf8'));
  } catch {
    return null;
  }
  if (d.format !== 'bonsaisig/2' || d.role !== 'owner') return null;
  let text = '';
  try {
    text = fs.readFileSync(path.join(pot, rel)).toString('utf8');
  } catch {
    /* bytes */
  }
  const [who] = creditInfo(text, rel);
  return who.size && !who.has(d.signer)
    ? `${rel}: an owner seal by ${d.signer}, but the file credits ${[...who].sort().join(', ')}`
    : null;
}

// ── a CLOSED garden's seals: made by its own signing gate, the salt never in this process (the keys spec, "A closed garden") ──

/** Where a closed garden's gate is: under the ACCOUNT's home (the password database), never under whatever $HOME says. */
export const CLOSED_GATE = path.join(os.userInfo().homedir, '.bonsai-garden', 'bin', 'bonsai-gate');

/** What may not reach the gate from this process's environment: every opt-out, and the test levers beside them. */
const GATE_OPT_OUTS = ['BONSAI_SIGN_VIA_GATE', 'BONSAI_GATE_BIN', 'BONSAI_GATE_TEST_MASTER_SALT'];
const gateEnv = (env) => Object.fromEntries(Object.entries(env).filter(([k]) => !GATE_OPT_OUTS.includes(k)));

/** The bytes git holds staged for `rel`, or null when it holds none. */
function stagedBlob(pot, rel) {
  const r = spawnSync('git', ['-C', pot, 'cat-file', 'blob', `:${rel}`], { maxBuffer: 1 << 30 });
  return r.status === 0 ? r.stdout : null;
}

/** Halts unless the file and the index both still hold `bytes`: a person's seal never covers bytes they did not stage. */
function stillStaged(pot, rel, bytes) {
  const now = stagedBlob(pot, rel);
  const file = path.join(pot, rel);
  if (!now || !bytes || !now.equals(bytes) || !fs.lstatSync(file).isFile() || !fs.readFileSync(file).equals(bytes))
    throw halt(
      `${rel}: the file is not the bytes that were staged (changed since, or a filter or line-ending rule rewrites it); ` +
        'stopping, this file is not sealed',
    );
}

/**
 * (file, { custody, role, bytes, hold }) → the sidecar written, for `slug` in a closed garden. Before anything is asked of the item: the
 * key the pot holds is the registry's, and the gate at the pinned place says it is built for THIS garden (`persons` reads no
 * Keychain, so the origin's gate, or another garden's, raises no dialog). Then the gate's fingerprint is the registry's, and
 * each signature verifies under the registry's public key before its seal is written. Anything else halts; nothing falls back.
 */
/** A row that came with its own key (§3.5): `carried-from` names the same fingerprint the row holds. A host key (§3.4) is the host's, sealed like any kin's. */
function isKeptArrival(entry) {
  const cf = entry?.['carried-from'];
  return !!cf && typeof cf.fingerprint === 'string' && cf.fingerprint === entry.fingerprint;
}
/** What a kept key may seal at the host: the kin's own home, and the accepted passport the gate reads. Nothing of the host's, nothing of another kin's, nothing in a package. */
function keptMaySeal(slug, rel) {
  return rel.startsWith(`home/${slug}/`) || rel === `${PV.INCOMING_DIR}/${slug}/passport.json`;
}
/**
 * The signer of statements for a kept key (a certificate's agentic-teammate half; arrival rehearsal F3): the origin home through its gate's statement verb, as `passport enter` signs the
 * kin's half; any other home within reach from its own custody. Returns { fingerprint, raw, sign(bytes) → base64 }; the signature is checked against the key on file by the caller.
 */
async function keptSigner(ctx, homeDir, slug, entry) {
  const home = path.resolve(homeDir);
  const hg = readJson(P.garden(home));
  if (!hg) throw refuse(`no garden.json in ${home}; nothing written`);
  const cf = entry['carried-from'];
  if (cf.root && hg['root-fingerprint'] !== cf.root)
    throw refuse(`--home-pot ${home} is garden ${hg['root-fingerprint'] ?? hg.garden}, not the one ${slug} came from (${cf.root}); nothing written`);
  // no closed-list stop here: a closed origin signs through its gate, which is what closed means; a closed home that is not the origin is stopped by
  // readMaster's own closed check, before any backend (the security ruling of 22 Dec 2026)
  const on = keyOnFile(ctx.pot, slug);
  if (!on) throw refuse(`no key on file for ${slug} in this pot; nothing written`);
  const kin = { slug, fingerprint: entry.fingerprint, 'public-key': on.raw.toString('base64') };
  const viaGate = PV.keptOriginSigner(home, hg, ctx.f, kin, originAsk(ctx));
  if (viaGate) return { fingerprint: entry.fingerprint, raw: on.raw, sign: viaGate.sign };
  const s = readLocks(home).agents[slug]?.signing_salt;
  if (!s) throw refuse(`${slug} has no signing salt in the home pot; nothing written`);
  const hctx = { ...ctx, pot: home, f: { ...ctx.f, pot: home } };
  const { hex } = await readMaster(hctx, hg);
  if (keyOf(hex, s).fingerprint !== entry.fingerprint)
    throw halt(`${slug}'s key from the home's salt is not the fingerprint the host's registry records; stopping, nothing signed`);
  return { fingerprint: entry.fingerprint, raw: on.raw, sign: (b) => signData(hex, s, b).toString('base64') };
}

/**
 * The sealer for a kept key (arrival rehearsal F3, 22 Dec 2026): the home's custody signs, as `passport enter` does for the kin's half. A home that is closed, or the origin, signs through its
 * own gate (its master salt is never read here); any other home within reach of this terminal from its own custody. The home must be the one the row came from (`carried-from.root`), and the
 * key that signs must be the row's. The host's custody is never read for it.
 */
async function keptSealer(ctx, homeDir, slug, entry) {
  const home = path.resolve(homeDir);
  const hg = readJson(P.garden(home));
  if (!hg) throw refuse(`no garden.json in ${home}; nothing written`);
  const cf = entry['carried-from'];
  if (cf.root && hg['root-fingerprint'] !== cf.root)
    throw refuse(`--home-pot ${home} is garden ${hg['root-fingerprint'] ?? hg.garden}, not the one ${slug} came from (${cf.root}); nothing written`);
  const hctx = { ...ctx, pot: home, f: { ...ctx.f, pot: home } };
  const origin = PV.originHomeOf(home, hg, ctx.f);
  if (origin) {
    const s = PV.originSigningSalt(origin, slug); // refuses by itself when the keyring holds none (PV48)
    return originGateSealer(hctx, slug, s, entry);
  }
  if (ctx.closed(hg.garden)) {
    const s = readLocks(home).agents[slug]?.signing_salt;
    if (!s) throw refuse(`${slug} has no signing salt in the home pot; nothing written`);
    return gateSealer(hctx, hg, slug, s, entry);
  }
  const s = readLocks(home).agents[slug]?.signing_salt;
  if (!s) throw refuse(`${slug} has no signing salt in the home pot; nothing written`);
  const { hex } = await readMaster(hctx, hg);
  if (keyOf(hex, s).fingerprint !== entry.fingerprint)
    throw halt(`${slug}'s key from the home's salt is not the fingerprint the host's registry records; stopping, nothing sealed`);
  return (file, { role }) => sealWith(hex, s, slug, file, { custody: hg['custody-tier'], role });
}

function gateSealer(ctx, g, slug, salt, entry) {
  const env = gateEnv(process.env);
  const ask = (args, stdin, tail = 'nothing sealed') => {
    try {
      return askGate(args, stdin, env, { bin: ctx.gateBin, caller: 'keys (bonsai-garden-keys)' });
    } catch (e) {
      throw halt(`${String(e.message).split('\n')[0]}; stopping, ${tail}`);
    }
  };
  const on = keyOnFile(ctx.pot, slug);
  if (!on || crypto.createHash('sha256').update(on.raw).digest('hex').slice(0, 32) !== entry.fingerprint)
    throw halt(`${slug}'s public key in this pot is not the one the registry records; stopping, nothing sealed`);
  const says = ask(['persons']);
  if (!says.split('\n').includes(`built-for: ${g.garden}`))
    throw halt(`the gate at ${ctx.gateBin} is not built for garden ${g.garden}; stopping, nothing sealed`);
  const fp = ask(['fingerprint', '--signing-salt', salt, '--garden', g.garden]);
  if (fp !== entry.fingerprint)
    throw halt(`${slug}'s key from the gate is not the fingerprint the registry records; stopping, nothing sealed`);
  return sealerOver(slug, entry, on, (payload) => ask(['sign', '--signing-salt', salt, '--garden', g.garden], payload, 'this file is not sealed'));
}

/**
 * The sealer for a kept key whose home is the origin (an arrival, 23 Dec 2026: seal-staged halted at the origin's gate, which is built for no
 * planted garden and so prints no `built-for:` line). The origin's gate is asked as the origin is asked everywhere: `sign` with the kin's signing salt from
 * the origin's keyring, and no `--garden`. Its own route, not a relaxed gateSealer (Mori-shin's ruling: the `built-for:` check stays): the gate must say it
 * is the origin's (no `built-for:` line, and its item is the origin's), the key it derives must be the registry's fingerprint, and every signature must
 * verify under the key on file. (`statement` is no route for this: the gate refuses a seal payload there by design.)
 *
 * The item is matched whole (Mori-shin's read, 24 Dec): the gate's `service:` and `account:` lines must be exactly the origin's legacy item, as the gate's
 * own source names it (runtime signing-gate/bonsai-gate.swift, keychainService and keychainAccount when no --garden is given), and its `garden:` line must
 * be the word `origin` alone or followed by a parenthesised note (the real gate prints `origin (the legacy item, until the origin garden is
 * re-provisioned)`); `origin-x` is not it. `item` makes no Keychain call: the gate prints the names only. The item and built-for lines only keep us from
 * asking the wrong gate for a salt; the wall is the signature check in sealerOver.
 *
 * The kin's signing salt travels to the gate as an argument (`--signing-salt`), so a local process listing sees it while the gate runs. It is already
 * stored in the keyring file in the garden, and the old route passed it the same way: nothing new is exposed.
 */
const ORIGIN_ITEM = { service: 'Bonsai Garden Master Salt', account: 'bonsai-master-salt' };
function originItemSays(said) {
  const lines = String(said).split('\n').map((l) => l.replace(/\s+$/, ''));
  const one = (k) => {
    const hit = lines.filter((l) => l.startsWith(`${k}:`));
    return hit.length === 1 ? hit[0].slice(k.length + 1).trim() : null;
  };
  return one('service') === ORIGIN_ITEM.service && one('account') === ORIGIN_ITEM.account && /^origin(?: \([^)]*\))?$/.test(one('garden') ?? '');
}
function originGateSealer(ctx, slug, salt, entry) {
  const env = gateEnv(process.env);
  const ask = (args, stdin, tail = 'nothing sealed') => {
    try {
      return askGate(args, stdin, env, { bin: ctx.gateBin, caller: 'keys (bonsai-garden-keys)' });
    } catch (e) {
      throw halt(`${String(e.message).split('\n')[0]}; stopping, ${tail}`);
    }
  };
  const on = keyOnFile(ctx.pot, slug);
  if (!on || crypto.createHash('sha256').update(on.raw).digest('hex').slice(0, 32) !== entry.fingerprint)
    throw halt(`${slug}'s public key in the home pot is not the one the registry records; stopping, nothing sealed`);
  const built = ask(['persons']).split('\n').find((l) => l.startsWith('built-for:'));
  if (built) throw halt(`the gate at ${ctx.gateBin} is a planted garden's (${built}), not the origin's; stopping, nothing sealed`);
  if (!originItemSays(ask(['item'])))
    throw halt(`the gate at ${ctx.gateBin} does not read the origin's item; stopping, nothing sealed`);
  const fp = ask(['fingerprint', '--signing-salt', salt]);
  if (fp !== entry.fingerprint)
    throw halt(`${slug}'s key from the origin's gate is not the fingerprint the registry records; stopping, nothing sealed`);
  return sealerOver(slug, entry, on, (payload) => ask(['sign', '--signing-salt', salt], payload, 'this file is not sealed'));
}

/**
 * The sealer both gate routes share: `signPayload(payload)` is one question to a gate, returning its base64. What comes back must verify under the key the
 * registry records, over exactly the payload, or nothing is written. `bytes` and `hold` are seal-staged's: what the seal must cover, and the check that it
 * is still what is staged, made before the gate is asked and again when it returns (the time passes at the prompt).
 */
function sealerOver(slug, entry, on, signPayload) {
  return (file, { custody = null, role, bytes = null, hold = () => {} }) => {
    hold();
    const fields = { signer: slug, role, fingerprint: entry.fingerprint, timestamp: nowUtc() };
    if (custody && V2_OPTIONAL?.includes('custody')) fields.custody = custody;
    const obj = prepareV2(file, fields);
    if (bytes && obj['file-hash'] !== crypto.createHash('blake2b512').update(bytes).digest('hex'))
      throw halt(`${path.basename(file)}: changed since it was staged; stopping, this file is not sealed`);
    const payload = v2Payload(obj);
    const signature = String(signPayload(payload)).trim();
    if (!/^[A-Za-z0-9+/]{86}==$/.test(signature) || !verifySignature(on.raw.toString('hex'), payload, signature))
      throw halt(`the gate's signature for ${slug} does not verify under the key the registry records; stopping, this file is not sealed`);
    hold();
    return writeSealSidecar(file, { ...obj, signature });
  };
}

async function cmdSealStaged(ctx) {
  const { pot, f } = ctx;
  if (!fs.existsSync(path.join(pot, '.git')))
    throw refuse(`${pot} is not a git repository; seal-staged seals a pot's commit`);
  if (!readJson(P.registry(pot))) {
    throw refuse(
      'this pot has no agents/registry.json yet: nothing in it can be sealed or verified before the keys arc seeds it (seed); nothing written',
    );
  }
  const reg = readJson(P.registry(pot));
  const take = !!f['take-ownership'];
  if (f.check) {
    if (take) throw usage('seal-staged --check seals nothing, so it takes no --take-ownership');
    if (f.as || f['--']?.length)
      throw usage('seal-staged --check --pot <dir> takes no --as and no paths: it checks the whole commit');
    const staged = stagedIn(pot);
    const targets = new Set(staged.filter((r) => !isSidecar(r)));
    // a deletion inside a registered package's body makes that package a target: removing a file is a change to it
    for (const rel of stagedIn(pot, 'D')) {
      try {
        const pkg = packageEntryFor(pot, rel, reg);
        if (pkg) targets.add(rel);
      } catch (e) {
        targets.add(`${rel} (${e.message})`);
      }
    }
    for (const sc of staged.filter(isSidecar)) {
      // a seal staged alone: its file is checked too
      try {
        const t = targetPathFor(path.join(pot, sc));
        if (t) targets.add(path.relative(pot, t).split(path.sep).join('/'));
      } catch (e) {
        targets.add(`${sc} (${e.message})`);
      }
    }
    const problems = [];
    let custodyRefused = 0,
      labSoftened = 0;
    // Installed arrivals are authenticated as complete owner-sealed packages, not re-sealed as host source files; an arrival's
    // lineage attestation is the parent's word, taken only as the verified package's own, byte for byte, under the published
    // keys. The rule is core's one (carriedVerdict), which the rt doctor reads too (arrival rehearsal F23): each package is
    // checked once per run, and a refused package stays refused, with no per-file fallback.
    const packages = new Map();
    for (const rel of [...targets].sort()) {
      const c = await carriedVerdict(pot, rel, reg, packages);
      if (c) {
        if (c.first) c.ok ? console.log(`  ${c.line}`) : problems.push(c.why);
        continue;
      }
      const abs = path.join(pot, rel);
      if (!fs.existsSync(abs)) {
        problems.push(`${rel}: a seal is staged for a file that is not here`);
        continue;
      }
      if (!fullyStaged(pot, rel)) {
        problems.push(
          `${rel}: the working tree differs from what is staged; the gate verifies the staged bytes only when they are the file's`,
        );
        continue;
      }
      const { ok, v, softened } = potVerdict(pot, abs);
      if (softened) labSoftened++;
      if (!ok) {
        if (v.status === 'custody-refused') custodyRefused++;
        problems.push(`${rel}: its seal reads ${v.status}${v.reason ? ` (${v.reason})` : ''}`);
        continue;
      }
      const sc = findSidecar(abs);
      const scRel = sc.path ? path.relative(pot, sc.path).split(path.sep).join('/') : null;
      if (scRel && (!tracked(pot, scRel) || !fullyStaged(pot, scRel))) {
        problems.push(`${rel}: its seal ${scRel} is not staged as it is on disk (stage it: git add -- ${scRel})`);
        continue;
      }
      const op = ownerProblem(pot, rel);
      if (op) problems.push(op);
    }
    for (const p of problems) console.log(`  REFUSED ${p}`);
    console.log(`seal-staged --check: ${targets.size} staged · ${problems.length} refused`);
    if (labSoftened) console.log(`  ${labNote(labSoftened)}`);
    if (custodyRefused) console.log(`  note: ${LAB_POLICY_NOTE}`);
    if (problems.length) {
      // a package is rebuilt at home, never sealed into here (arrival rehearsal F16): the fix line says so, and offers seal-staged only for the rest
      if (packages.size && [...packages.values()].some((v) => v === false))
        console.log('  fix: a refused package is rebuilt by its owner at home and placed again whole; seal-staged never seals inside one');
      console.log(
        `  fix: node ${path.relative(process.cwd(), fileURLToPath(import.meta.url)) || 'keys.mjs'} seal-staged --pot ${pot} --as <you> -- <the paths above that are not in a package>` +
          ' (an arrival who keeps their key adds --home-pot <their home>)',
      );
      throw new Exit(1, null);
    }
    return;
  }
  const slug = f.as;
  if (!slug) throw usage('seal-staged --pot <dir> --as <slug> -- <path> ... (or --check)');
  const g = garden(ctx);
  needRoot(g);
  const entry = (reg.agents || []).find((a) => a.slug === slug);
  if (!entry)
    throw refuse(`${slug} is not in this pot's registry; only a key the pot lists can seal here; nothing written`);
  if (entry.origin)
    throw refuse(
      `${slug}'s key is the origin's, and no one in this garden holds it; seal as yourself; nothing written`,
    );
  // an arrival who keeps their key (§3.5) seals with it, from the home's custody, and only their own: home/<slug>/ and their accepted passport (arrival rehearsal F3)
  const keptKey = isKeptArrival(entry);
  if (!keptKey && f['home-pot'])
    throw refuse(`--home-pot is for a kin who came with their own key; ${slug} is not one, and seals with this pot's custody; nothing written`);
  if (keptKey && !f['home-pot'])
    throw refuse(
      `${slug} keeps the key of the garden they came from, and this pot holds no salt of it: seal with --home-pot <their home's pot>, whose custody signs; nothing written`,
    );
  const locks = readLocks(pot);
  const salt = keptKey ? null : slug === g.name ? rootSalt(g.garden) : locks.agents[slug]?.signing_salt;
  if (!keptKey && !salt) throw refuse(`${slug} has no signing salt in this pot; nothing written`);
  const want = f['--'] || [];
  if (!want.length) {
    throw refuse(
      'name the paths you are committing: seal-staged --pot <dir> --as <you> -- <path> ... ' +
        "(the index may hold someone else's staged work; sealing it all would seal theirs in your name); nothing written",
    );
  }
  const inIndex = new Set(stagedIn(pot));
  const warnPolicy = { ...readSealPolicy(), 'custody-fallback': 'warn' }; // did WE write a seal that holds? (acceptance is the gate's)
  const real = fs.realpathSync(pot);
  const targets = [],
    problems = [];
  const from = new Map(); // --take-ownership: the custodian of each file, and the hash their seal and the new one cover
  // what is staged, taken as each path is first looked at: before the gate is asked anything, which is where time passes
  const snapshot = new Map();
  for (const raw of want) {
    const abs = path.resolve(path.isAbsolute(raw) ? raw : path.join(process.cwd(), raw));
    const cand = fs.existsSync(abs) ? abs : path.resolve(pot, raw);
    let rel;
    if (take) {
      // the path as it was named, never where a link leads: takeOwnership refuses a link on the way
      const lex = (at) => path.relative(at, cand).split(path.sep).join('/');
      rel = lex(pot).startsWith('..') ? lex(real) : lex(pot);
    } else try {
      rel = path.relative(real, fs.realpathSync(cand)).split(path.sep).join('/');
    } catch {
      problems.push(`${raw}: not found`);
      continue;
    }
    if (rel.startsWith('..') || path.isAbsolute(rel)) {
      problems.push(`${raw}: outside this pot`);
      continue;
    }
    if (isSidecar(rel)) continue;
    // a sealed package is never sealed into, by anyone: its owner rebuilds it at home (arrival rehearsal F16). The rule is core's one
    // (lib/package-guard.mjs), the same the runtime asks through bin/package-of.mjs; a path it cannot judge is refused
    let inPkg = null;
    try {
      inPkg = sealedPackageOf(pot, rel, reg).package;
    } catch (e) {
      problems.push(`${rel}: ${e.message}; refused`);
      continue;
    }
    if (inPkg) {
      problems.push(`${rel}: inside the sealed package ${inPkg}; a package is never sealed into here: its owner rebuilds it at home`);
      continue;
    }
    if (keptKey && !keptMaySeal(slug, rel)) {
      problems.push(`${rel}: ${slug}'s kept key seals only home/${slug}/ and their accepted passport (${PV.INCOMING_DIR}/${slug}/passport.json) here`);
      continue;
    }
    if (take) {
      const t = takeOwnership(pot, rel, slug, warnPolicy);
      if (t.why) {
        problems.push(`${rel}: ${t.why}`);
        continue;
      }
      from.set(rel, t);
      if (t.bytes) snapshot.set(rel, t.bytes);
    } else if (!inIndex.has(rel)) {
      problems.push(`${rel}: not staged; stage it first, only what you commit is sealed`);
      continue;
    }
    if (!snapshot.has(rel)) snapshot.set(rel, stagedBlob(pot, rel));
    if (!fullyStaged(pot, rel)) {
      problems.push(`${rel}: the working tree differs from what is staged; stage it whole`);
      continue;
    }
    try {
      prepareV2(path.join(pot, rel), {
        signer: slug,
        role: 'custodian',
        fingerprint: entry.fingerprint,
        timestamp: nowUtc(),
      });
    } catch (e) {
      problems.push(`${rel}: cannot be sealed (${String(e.message).split('\n')[0]})`);
      continue;
    } // core's own rules, asked before any write
    targets.push(rel);
  }
  if (problems.length) {
    // a refusal never writes
    for (const p of problems) console.log(`  REFUSED ${p}`);
    throw refuse(`${problems.length} path(s) refused; nothing sealed`);
  }
  if (take) {
    // before any key is asked for: what they take, from whom, and over which bytes
    for (const rel of targets) {
      const t = from.get(rel);
      console.log(t.mine ? `  yours   ${rel}` : `  take    ${rel}  (held by ${t.from} as custodian; blake2b512 ${t.hash.slice(0, 16)})`);
    }
    console.log(`  Read each file first: your owner's seal is ${slug}'s own word for what it says.`);
  }
  const sealer = keptKey
    ? await keptSealer(ctx, f['home-pot'], slug, entry)
    : ctx.closed(g.garden)
      ? gateSealer(ctx, g, slug, salt, entry)
      : null; // seal-staged
  let hex = null;
  if (!sealer) {
    ({ hex } = await readMaster(ctx, g));
    if (keyOf(hex, salt).fingerprint !== entry.fingerprint) {
      throw halt(
        `${slug}'s key from this garden's salt is not the fingerprint the registry records; stopping, nothing sealed`,
      );
    }
  }
  const created = new Set(stagedIn(pot, 'A'));
  const sealedNow = [];
  const done = new Set();
  const held = sealer || take ? snapshot : new Map();
  try {
  for (const rel of targets) {
    const abs = path.join(pot, rel);
    // asked again here: the passphrase or the gate's prompt took time since the first look
    const taken = take ? takeOwnership(pot, rel, slug, warnPolicy) : null;
    if (taken?.bytes && !taken.bytes.equals(held.get(rel))) throw halt(`${rel}: changed while you were asked; stopping, this file is not sealed`);
    if (taken?.why) throw halt(`${rel}: ${taken.why}; changed while you were asked; stopping, this file is not sealed`);
    if (taken ? taken.mine : potVerdict(pot, abs, warnPolicy).ok) {
      if (sealer || take) stillStaged(pot, rel, held.get(rel)); // kept
      // a kept seal goes into the commit with its file, as a new one does (F-17): staging only the seals this run made left
      // every kept one untracked, and the commit would have carried the file without the seal it relies on
      const kept = findSidecar(abs).path;
      const addKept = kept ? gitIn(pot, ['add', '--', path.relative(pot, kept)]) : { status: 0 };
      if (addKept.status !== 0) throw halt(`git add failed for ${rel}'s seal: ${addKept.stderr.trim()}`);
      console.log(`  kept    ${rel}  (its seal already holds; staged with it)`);
      done.add(rel);
      continue;
    }
    let text = '';
    const bytes = held.get(rel) ?? null;
    if (sealer || take) stillStaged(pot, rel, bytes);
    try {
      text = (bytes ?? fs.readFileSync(abs)).toString('utf8');
    } catch {
      /* bytes */
    }
    // a file under agents/<x>/identity/ is <x>'s (Bonsai's gap 73): whoever else seals it holds it, and never owns it
    const idOwner = /^agents\/([^/]+)\/identity\//.exec(rel);
    // an arrival's accepted passport is their own record, whatever it credits: the gate reads it only as sealed by them as owner (arrival rehearsal F3)
    const ownPassport = keptKey && rel === `${PV.INCOMING_DIR}/${slug}/passport.json`;
    const placed = heldFor(text, rel, slug, reg, pot);
    const role = ownPassport || taken ? 'owner' : (idOwner && idOwner[1] !== slug) || placed ? 'custodian' : sealRole(text, rel, slug, created.has(rel));
    // a seal has no default role (2026-09-24): say WHY this one, next to it (Mori-shin's note on a pot body's SKILL.md, 2026-10-11)
    const [who] = creditInfo(text, abs);
    const why =
      taken
        ? `it is ${slug}'s own; ${taken.from} held it as custodian until now`
        : ownPassport
        ? `${slug}'s accepted passport is their own record`
        : idOwner && idOwner[1] !== slug
          ? `a file under ${idOwner[1]}'s identity/ is ${idOwner[1]}'s; ${slug} holds it`
        : placed
          ? `it credits no one and lies in ${placed}'s folder; ${slug} holds it`
        : path.basename(rel) === 'SKILL.md' && !who.size && role === 'custodian'
          ? 'this SKILL.md credits what its identity document credits; none found at references/identity.md or memory/identity.md'
          : who.size
            ? `the file credits ${[...who].sort().join(', ')}`
            : created.has(rel) && role === 'owner'
              ? 'it credits no one and this change created it'
              : 'it credits no one';
    const prior = taken ? fs.readFileSync(findSidecar(abs).path) : null;
    const side = sealer
      ? sealer(abs, { custody: g['custody-tier'], role, bytes, hold: () => stillStaged(pot, rel, bytes) })
      : sealWith(hex, salt, slug, abs, { custody: g['custody-tier'], role, bytes: taken ? bytes : null });
    const after = potVerdict(pot, abs, warnPolicy);
    if (!after.ok) {
      if (taken) fs.writeFileSync(side, prior); // the file changed as it was sealed: the custodian's seal stands again
      throw halt(`${rel}: sealed, but the seal does not verify (${after.v.status})${taken ? `; ${taken.from}'s seal is put back` : ''}; stopping`);
    }
    const add = gitIn(pot, ['add', '--', ...(sealer || take ? [] : [rel]), path.relative(pot, side)]);
    if (add.status !== 0) throw halt(`git add failed for ${rel}: ${add.stderr.trim()}`);
    sealedNow.push(rel);
    done.add(rel);
    console.log(
      `  sealed  ${rel}  ${role}: ${slug}  (${why})${g['custody-tier'] ? `  (custody ${g['custody-tier']})` : ''}`,
    );
  }
  } catch (e) {
    if (sealedNow.length) console.log(`  sealed and staged before the stop: ${sealedNow.join(', ')}`);
    if (take) console.log(`  not finished: ${targets.filter((rel) => !done.has(rel)).join(', ')}; the same command again does the rest`);
    throw e;
  }
  console.log(`seal-staged: ${sealedNow.length} sealed · ${targets.length - sealedNow.length} kept`);
  if (take && sealedNow.length)
    console.log('  An installed package stays under the seal it was built with until it is built again.');
}

// ── seal-write: ONE file, sealed as ONE kin with this garden's own salt, unattended (the garden's MCP, after a kin's write) ──
//
// seal-staged is the gardener's: staged files, at his terminal, at a commit, with his passphrase. A planted garden's kin work
// through the garden's own MCP (a host service), and a write the kin makes there is not staged and not committed; nobody is at
// a keyboard. Until this verb, that write landed with a seal that read stale ("seal not renewed"), or the kin did not write at
// all (the runbook, *Open*: an MCP write into a new garden's repo needs that garden's own salt).
//
// What it will do, and the lines it will not cross (each is a refusal that writes nothing, and is tested by planting it):
//   * only a KIN's key: a registry entry of type shin (the guardian, a companion). Never the garden's root, never the gardener,
//     never Bonsai's (the origin's, which nobody in a garden holds): the master password speaks for those, and it is a hand.
//   * only a salt a service can open without a prompt: the garden's own custody tier os-protected (the OS keystore), read once.
//     A garden whose salt rests in 1Password (vault-cli) or the passphrase file (software-fallback) is refused BY NAME and its
//     custody is not opened: the verb never asks a person anything, so it never tries what would.
//   * the key must be the kin's own: the key that salt derives for the kin's signing salt is the registry's fingerprint, and the
//     salt's root is the garden's root; otherwise it halts and seals nothing.
//   * the role is core's own rule (credit.mjs sealRole), never the caller's word: a caller may ask for LESS than the rule gives
//     (custodian, the shared-shintai exception) and never for more.
//   * one regular file inside the pot, not a seal, not under .git.
// The origin's signing gate is not involved: it reads the origin's salt (or, built with --garden, a garden's item for a person
// it knows by a compiled list). This reads the garden's item, named by the pot's garden.json, and no other.
//
// TWO THINGS THIS IS NOT (Mori-shin's read of 2026-11-07, said here and in the keys spec):
//   1. The refusals bind the MCP's route, not any other process. The os-protected tier is, by its own definition, a root that any
//      process running as the user can read, so a process that never calls this verb can derive every key of the garden, the
//      gardener's included, with the same read. Nobody should read "never the gardener" as a defence against such a process.
//   2. The verb is as strong as the MCP's caller identity. `--as <kin>` is the MCP's claim of who is writing; the verb checks that
//      the key is that kin's own, not who asked. That is parity with the origin; a garden with two kin seats on one MCP is as
//      exposed to "A writes as B" as the origin is, and the fix is the MCP's: the caller from the authenticated session.
// The way up: a garden that closes its item to its own gate, and is named in the closed-garden list (lib/closed-gardens.mjs),
// gets its kin seals from that gate (gateSealer above): this verb then reads no salt at all. A garden that closes its item and
// is NOT listed still raises a Keychain dialog at every write.
const UNATTENDED = { darwin: 'macos-keychain', linux: 'secret-service' };
const SERVICE_SEALS = new Set(['shin']);

async function cmdSealWrite(ctx) {
  const { pot, f } = ctx;
  const slug = f.as;
  const want = f['--'] || [];
  if (!slug || want.length !== 1)
    throw usage('seal-write --pot <dir> --as <slug> [--role owner|custodian] [--created] -- <path>   (exactly one file)');
  if (f.role && !['owner', 'custodian'].includes(f.role)) throw usage('--role is owner or custodian');
  const reg = readJson(P.registry(pot));
  if (!reg) throw refuse('this pot has no agents/registry.json yet: nothing in it can be sealed; nothing written');
  const g = garden(ctx);
  needRoot(g);
  const entry = (reg.agents || []).find((a) => a.slug === slug);
  if (!entry)
    throw refuse(`${slug} is not in this pot's registry; only a key the pot lists can seal here; nothing written`);
  if (entry.origin)
    throw refuse(`${slug}'s key is the origin's, and no one in this garden holds it; nothing written`);
  // arrival rehearsal F13: a kin who kept their key is sealed with it, through their home's custody, never with a salt of this garden
  if (isKeptArrival(entry))
    throw refuse(
      `${slug} came from another garden and keeps that garden's key: no salt here seals for them, and this tool does not try. ` +
        `Seal at the gardener's terminal with seal-staged --as ${slug} --home-pot <their home's pot>; nothing written`,
    );
  if (slug === g.name || slug === g.gardener || !SERVICE_SEALS.has(entry.type))
    throw refuse(
      `${slug} is ${slug === g.name ? "the garden's root" : slug === g.gardener ? 'the gardener' : `a ${entry.type}`}, not a kin: ` +
        "seal-write seals only a kin's key. The root's and the gardener's seals are made by his own hand, at his terminal; nothing written",
    );
  const tier = g['custody-tier'];
  if (tier !== 'os-protected')
    throw refuse(
      tier === 'vault-cli'
        ? "this garden's salt rests in 1Password (vault-cli), which asks for the gardener's hand: a service cannot open it, and this tool does not try. " +
            'Seal at his terminal (seal-staged); nothing written'
        : tier === 'software-fallback'
          ? "this garden's salt rests in a passphrase-wrapped file (software-fallback), which asks for the gardener's passphrase: a service cannot open it, and this tool does not try. " +
            'Seal at his terminal (seal-staged); nothing written'
          : `this garden's custody tier is ${JSON.stringify(tier ?? null)}, not one a service opens without a person; nothing written`,
    );
  const backend = UNATTENDED[process.platform];
  if (!backend)
    throw refuse(`this host (${process.platform}) has no OS keystore this tool reads without a prompt; nothing written`);
  const salt = readLocks(pot).agents[slug]?.signing_salt;
  if (!salt) throw refuse(`${slug} has no signing salt in this pot; nothing written`);

  // the path, judged before custody is opened: a refusal never touches the salt
  const raw = want[0];
  const cand = path.resolve(path.isAbsolute(raw) ? raw : path.join(pot, raw));
  let real;
  try {
    real = fs.realpathSync(cand);
  } catch {
    throw refuse(`${raw}: not found; nothing written`);
  }
  const rel = path.relative(fs.realpathSync(pot), real).split(path.sep).join('/');
  if (rel.startsWith('..') || path.isAbsolute(rel)) throw refuse(`${raw}: outside this pot; nothing written`);
  if (rel === '.git' || rel.startsWith('.git/')) throw refuse(`${rel}: inside .git; nothing written`);
  if (!fs.statSync(real).isFile()) throw refuse(`${rel}: not a regular file; nothing written`);
  if (isSidecar(rel)) throw refuse(`${rel}: a seal is not sealed; name the file it seals; nothing written`);
  const abs = path.join(pot, rel);
  if (f.created && gitIn(pot, ['cat-file', '-e', `HEAD:${rel}`]).status === 0)
    throw refuse(
      `${rel}: --created is the caller's word, and this file is already in HEAD, so this write did not create it (an edit is not authorship; ` +
        'a file credited to no one is held custodian); nothing written',
    );
  // the bytes the role is read from; the seal's own hash is checked against them below (hash once, or say so)
  const bytes = fs.readFileSync(abs);
  const text = bytes.toString('utf8');
  const idOwner = /^agents\/([^/]+)\/identity\//.exec(rel);
  const computed = (idOwner && idOwner[1] !== slug) || heldFor(text, rel, slug, reg, pot) ? 'custodian' : sealRole(text, rel, slug, !!f.created);
  if (f.role === 'owner' && computed !== 'owner')
    throw refuse(
      `${rel}: asked to seal owner, and the file's credit gives ${slug} custodian (the role is core's rule, never the caller's word); nothing written`,
    );
  const role = f.role || computed;
  try {
    prepareV2(abs, { signer: slug, role, fingerprint: entry.fingerprint, timestamp: nowUtc() }); // core's own rules, asked before any write
  } catch (e) {
    throw refuse(`${rel}: cannot be sealed (${String(e.message).split('\n')[0]}); nothing written`);
  }

  const sealer = ctx.closed(g.garden) ? gateSealer(ctx, g, slug, salt, entry) : null; // seal-write
  let hex = null;
  if (!sealer) {
    try {
      hex = await ctx.all[backend].get(g.garden);
    } catch (e) {
      throw custodyExit(e, `custody (${backend})`);
    }
    if (keyOf(hex, rootSalt(g.garden)).fingerprint !== g['root-fingerprint'])
      throw halt(`custody (${backend}) holds a salt whose root is not this garden's root; stopping, nothing sealed`);
    if (keyOf(hex, salt).fingerprint !== entry.fingerprint)
      throw halt(
        `${slug}'s key from this garden's salt is not the fingerprint the registry records; stopping, nothing sealed`,
      );
  }
  // What stood beside the file before this call, so that any halt below leaves it as it was (a refusal never writes). Whatever
  // goes wrong between the seal being written and its being checked, a throw included, withdraws the seal this call wrote: an
  // earlier seal is put back byte for byte where it stood, and with none the new one is removed. Nothing else is touched.
  const prior = findSidecar(abs).path || null;
  const priorBytes = prior ? fs.readFileSync(prior) : null;
  const mine = sidecarPathFor(abs);
  const withdraw = () => {
    if (priorBytes !== null) fs.writeFileSync(prior, priorBytes);
    if (prior !== mine) fs.rmSync(mine, { force: true });
  };
  let side;
  try {
    side = sealer ? sealer(abs, { custody: tier, role }) : sealWith(hex, salt, slug, abs, { custody: tier, role });
    // the role was computed on `bytes`; sealWith hashes the file again. A second writer in between would leave a role computed on
    // bytes this seal does not cover (an owner seal on a file that now credits another kin), so the seal's own hash must be the
    // bytes the role was read from.
    if (JSON.parse(fs.readFileSync(side, 'utf8'))['file-hash'] !== crypto.createHash('blake2b512').update(bytes).digest('hex'))
      throw halt(
        `${rel}: the file changed between the role being read and the seal; the seal this call wrote is withdrawn and the file is as the call found it (an earlier seal, if any, stands, stale over the new bytes): run again, which seals them whole; stopping`,
      );
    const after = potVerdict(pot, abs, { ...readSealPolicy(), 'custody-fallback': 'warn' });
    if (!after.ok)
      throw halt(
        `${rel}: sealed, but the seal does not verify (${after.v.status}); the seal this call wrote is withdrawn and the file is as the call found it; stopping`,
      );
  } catch (e) {
    // a seal that does not verify, or that could not be checked, is not left on disk, nor in place of an earlier one; and if the
    // withdrawal itself fails (a filesystem error), its error never hides the one that started it: both are said
    try {
      withdraw();
    } catch (we) {
      throw halt(
        `${String(e?.message || e).split('\n')[0]}; and withdrawing the seal this call wrote also failed (${String(we?.message || we).split('\n')[0]}): the seal beside ${rel} may not be the one that stood before; check it`,
      );
    }
    throw e;
  }
  console.log(`  sealed  ${rel}  ${role}: ${slug}  (custody ${tier}, ${sealer ? 'closed: signed by the gate' : `read once from ${backend}, no prompt`})`);
  console.log(`seal-write: 1 sealed · ${path.relative(pot, side)}`);
}

// ── stage 4: the garden's codex and covenant on record, and each kin's certificate (lib/covenant.mjs) ──

function potRegistry(ctx) {
  const reg = readJson(P.registry(ctx.pot));
  if (!reg) throw refuse('no agents/registry.json in this pot: run seed first');
  return reg;
}
const libExit = (e) => (e instanceof CovenantRefusal ? refuse(e.message) : e);

/** A kin's certificate (sponsor and agentic-teammate, one statement): who signs is asked before custody is opened. */
async function cmdCertificate(ctx, sub) {
  const g = garden(ctx),
    reg = potRegistry(ctx);
  const kinSlug = ctx.f.for;
  if (sub === 'verify') {
    // an arrival whose body is a sealed package keeps in that body the passport that travelled with them; the one this garden accepted is the
    // ledger copy, checked as the commit gate checks it: in the index, owner-sealed by the accepted key under the published keys
    const passports = {};
    for (const row of reg.agents ?? []) {
      if (!row['carried-from'] || (kinSlug && row.slug !== kinSlug)) continue;
      // by the disk here, unlike the gate, which decides by the registry: an arrival whose body is not a package, a copied body that
      // `passport enter` wrote the entry into, keeps reading that body's passport; one whose manifest was taken away still
      // fails the link check if that passport holds no entry
      if (!fs.existsSync(path.join(ctx.pot, row.path || `agents/${row.slug}`, 'MANIFEST.json'))) continue;
      try {
        const a = await checkAcceptedPassport(ctx.pot, row);
        passports[row.slug] = { rel: a.rel, passport: a.passport };
        console.log(`  read  ${row.slug}: the accepted passport, ${a.line}`);
      } catch (e) {
        passports[row.slug] = { rel: `${LEDGER_DIR}/${row.slug}/passport.json`, error: e.message };
      }
    }
    let p;
    try {
      p = verifyCertificates(ctx.pot, { g, reg, only: kinSlug || null, passports });
    } catch (e) {
      throw libExit(e);
    }
    // covenant says a refused ledger passport only for the kin it signs for; whatever the row's shape, one that did not check
    // is a finding here, once, and never silence
    for (const [slug, x] of Object.entries(passports))
      if (x.error && !p.some((f) => f.check === 'passport' && f.why.includes(x.rel)))
        p.push({ check: 'passport', why: x.error.includes(x.rel) ? x.error : `${x.rel}: ${x.error}`, slug });
    // a row with a link or a mark rests on a stamp in the kin's passport that reads clean (spec-passport §3.4, T11)
    for (const x of PV.linkProblems(ctx.pot, reg, { passports })) if (!kinSlug || x.detail.startsWith(`${kinSlug}:`)) p.push({ check: 'carried-from', why: x.detail });
    for (const x of p) console.log(`  FAIL  ${x.check}: ${x.why}`);
    console.log(
      `certificate verify: ${p.length ? `${p.length} finding(s)` : `ok — ${kinSlug || 'every kin'}: sponsor and agentic-teammate signed one statement over the texts as they stand`}`,
    );
    if (p.length) throw new Exit(1, null);
    return;
  }
  if (sub !== 'sign')
    throw usage(
      'certificate sign --pot <dir> --for <kin> --as <the gardener | the kin> [--renew] · certificate verify --pot <dir> [--for <kin>]',
    );
  const slug = ctx.f.as;
  if (!kinSlug || !slug)
    throw usage('certificate sign --pot <dir> --for <kin> --as <the gardener | the kin> [--renew]');
  needRoot(g);
  let who;
  try {
    who = roleFor(kinSlug, slug, reg, g, ctx.pot);
  } catch (e) {
    throw libExit(e);
  }
  // the kin's own half, on a key they kept from home (§3.5): the home's custody signs it, never this pot's (arrival rehearsal F3)
  let signer = null,
    salt = null,
    hex = null;
  const keptKin = isKeptArrival((reg.agents ?? []).find((a) => a.slug === kinSlug));
  if (ctx.f['home-pot'] && !(who.role === 'agentic-teammate' && keptKin))
    throw refuse(`--home-pot signs only the kin's own half for a kin who came with their own key; nothing written`);
  if (who.role === 'agentic-teammate' && isKeptArrival(who.entry)) {
    if (!ctx.f['home-pot'])
      throw refuse(
        `${slug} keeps the key of the garden they came from, and this pot holds no salt of it: sign with --home-pot <their home's pot>, whose custody signs; nothing written`,
      );
    signer = await keptSigner(ctx, ctx.f['home-pot'], slug, who.entry);
  } else {
    salt = readLocks(ctx.pot).agents[slug]?.signing_salt;
    if (!salt) throw refuse(`${slug} has no signing salt in this pot; nothing written`);
    // an arrival's sponsor: the order (the kin first) and every other rule are asked before this garden's custody, so a refusal never asks for the gardener's hand
    if (keptKin && who.role === 'sponsor') {
      let d;
      try {
        d = signCertificate(ctx.pot, { kin: kinSlug, slug, hex: null, salt, signer: null, g, reg, renew: !!ctx.f.renew, kinFirst: true, dry: true });
      } catch (e) {
        throw libExit(e);
      }
      if (!d.dry) {
        console.log(`already signed: ${slug} signed ${kinSlug}'s certificate as the ${d.role}; nothing written`);
        return;
      }
    }
    ({ hex } = await readMaster(ctx, g));
  }
  try {
    const r = signCertificate(ctx.pot, { kin: kinSlug, slug, hex, salt, signer, g, reg, renew: !!ctx.f.renew, kinFirst: keptKin });
    const rel = passportAt(ctx.pot, who.kin);
    if (!r.wrote) {
      console.log(`already signed: ${slug} signed ${kinSlug}'s certificate as the ${r.role}; nothing written`);
      return;
    }
    console.log(
      `signed  ${rel} as the ${r.role} (${slug}) · ${r.complete ? 'the certificate is complete: both sides signed' : `pending the ${r.role === 'sponsor' ? 'agentic-teammate' : 'sponsor'}`}`,
    );
    unsealedNote(ctx.pot, [rel]);
  } catch (e) {
    throw libExit(e);
  }
}

// ── passport: the kin's yes, the issue at home, the entry at the host (spec-passport 0.2.3 §3.8) ─────────────

/**
 * The origin's one question to its signing gate, for a passport statement: the gate at the account's fixed place (`ctx.gateBin`, never $HOME, a flag or the environment), with no opt-out
 * and no test lever of this process's environment passed to it (gateEnv). The gate reads the origin's master from its own Keychain item and asks the person for the gardener's hand.
 */
function originAsk(ctx) {
  const env = gateEnv(process.env);
  return (args, stdin) => askGate(args, stdin, env, { bin: ctx.gateBin, caller: 'keys passport (bonsai-garden-keys)' });
}

/** The three verbs. `--check` reads and writes nothing; `--sign` signs only the hashes `--check` printed. The rules are the pure modules'; see lib/passport-verbs.mjs. */
async function cmdPassport(ctx, sub) {
  if (!['consent', 'issue', 'enter'].includes(sub))
    throw usage('passport consent|issue|enter --pot <dir> … (--check | --sign); see the usage');
  const checking = ctx.f.check === true;
  const signing = ctx.f.sign === true;
  if (checking === signing) throw usage(`passport ${sub} takes --check or --sign, one of the two`);
  const g = garden(ctx);
  // The origin garden has no root (spec §2.3). For the home's two verbs its exit has the origin form, read from the tree --origin-root names (its bodies and its keyring are outside its pot),
  // and --sign asks the signing gate's statement verb (originAsk): custody is never read for the origin. A planted garden with no root has not minted, and still refuses; so does the enter, whose
  // pot is a host.
  let origin = null;
  let locks;
  try {
    origin = sub === 'enter' ? null : PV.originHomeOf(ctx.pot, g, ctx.f);
    if (!origin) needRoot(g);
    locks = origin ? PV.originLocks(origin) : readLocks(ctx.pot);
  } catch (e) {
    throw libExit(e);
  }
  const reg = potRegistry(ctx);
  const c = { g, reg, locks, date: ctx.today(), origin };
  const term = ctx.terminal;
  const as = ctx.f.as ?? 'both';
  if (signing && sub !== 'consent' && !['kin', 'gardener', 'both'].includes(as)) throw usage('--as is kin, gardener or both');
  const roles = as === 'both' ? ['kin', 'gardener'] : [as];
  const printHashes = (hashes) => {
    for (const [k, v] of Object.entries(hashes)) console.log(`  hash ${k.padEnd(16)} ${v}`);
    if (Object.keys(hashes).length) console.log(`expect: ${PV.expectText(hashes)}`);
  };
  try {
    if (sub === 'consent') {
      if (checking) {
        const plan = PV.consentPlan(ctx.pot, c, ctx.f);
        for (const p of plan.problems) console.log(`  PROBLEM ${p.reason}: ${p.detail}`);
        if (plan.problems.length) throw new Exit(1, null);
        console.log(`the kin's yes: ${plan.kin.slug} to ${plan.statement.to.name} (${plan.statement.residence}); nothing signed, nothing written`);
        printHashes({ consent: plan.hash });
        return;
      }
      const expect = PV.parseExpect(ctx.f.expect);
      // plan, refuse and compare the hash before custody is asked for: a bad flag or a stale --expect costs no passphrase (F4 S2)
      const cplan = PV.consentPlan(ctx.pot, c, ctx.f);
      if (cplan.problems.length) throw refuse(`${cplan.problems[0].reason}: ${cplan.problems[0].detail}; nothing signed`);
      const stale = PV.consentChanged(cplan, expect);
      if (stale) throw refuse(stale);
      const r = origin
        ? PV.consentSign(ctx.pot, c, ctx.f, expect, null, { ask: originAsk(ctx) })
        : PV.consentSign(ctx.pot, c, ctx.f, expect, (await readMaster(ctx, g)).hex);
      console.log(r.wrote ? `signed  ${r.rel}: the kin's yes ${r.hash.slice(0, 12)}` : `already signed: the kin's yes ${r.hash.slice(0, 12)}; nothing written`);
      if (r.wrote) unsealedNote(r.root, [r.rel]);
      return;
    }
    if (sub === 'issue') {
      const chk = PV.issueCheck(ctx.pot, c, ctx.f);
      if (checking) {
        console.log('the exit, as it would be:');
        for (const l of chk.screen) console.log(l);
        for (const p of chk.plan.problems) console.log(`  PROBLEM ${p.reason}: ${p.detail}`);
        printHashes(chk.plan.hashes);
        console.log(`still owed: ${chk.plan.pending.join(', ') || 'nothing'}; nothing signed, nothing written`);
        if (chk.plan.problems.length) throw new Exit(1, null);
        return;
      }
      const expect = PV.parseExpect(ctx.f.expect);
      if (chk.plan.problems.length) throw refuse(`${chk.plan.problems[0].reason}: ${chk.plan.problems[0].detail}; nothing signed`);
      const gardenerHand = roles.includes('gardener');
      if (gardenerHand && !term.interactive)
        throw refuse("the gardener signs by hand, at an interactive terminal of his own (stdin and stdout); a seat's shell is not one; nothing signed");
      // the kin's half comes first: refused here, before the screen, the pair and custody, in the library's own words (F4 S6)
      const early = PV.kinFirstIssue(chk.plan, roles);
      if (early) throw refuse(early);
      // a ceremony that cannot end in `changed` should not begin (F4 S1)
      const stale = PV.expectChanged(chk.plan.hashes, expect);
      if (stale) throw refuse(stale);
      // the screen and the hashes come BEFORE any prompt custody makes: it is what he reads when he says yes
      for (const l of chk.screen) term.say(l);
      printHashes(chk.plan.hashes);
      if (gardenerHand) {
        const kin = chk.input.home.list.find((e) => e.slug === ctx.f.kin);
        const typed = String((await term.ask("Type the kin's pair, the first two kanji of their ID, to sign; anything else stops:")) ?? '').trim();
        if (typed !== [...kin.id].slice(0, 2).join('')) throw refuse("what was typed is not the kin's pair; nothing signed");
      }
      const hand = gardenerHand && term.interactive;
      const r = origin
        ? await PV.issueSignRun(ctx.pot, c, ctx.f, expect, { roles, hex: null, hand, ask: originAsk(ctx) })
        : await PV.issueSignRun(ctx.pot, c, ctx.f, expect, { roles, hex: (await readMaster(ctx, g)).hex, hand });
      console.log(`signed  ${r.rel} as ${r.signed.join(' and ') || 'no one new'} · ${r.pending.length ? `still owed: ${r.pending.join(', ')}` : 'the exit is complete: both sides signed'}`);
      const wrote = [r.rel];
      if (r.root !== ctx.pot) unsealedNote(r.root, [r.rel]);
      if (r.books?.paths) {
        console.log(`the home's books: ${r.books.paths.join(', ')}`);
        wrote.push(...r.books.paths);
      }
      const inPot = r.root === ctx.pot ? wrote : wrote.slice(1);
      if (inPot.length) unsealedNote(ctx.pot, inPot);
      if (r.books?.failed) throw halt(r.books.failed);
      return;
    }
    // enter
    const kept = ctx.f['home-pot'] ? path.resolve(ctx.f['home-pot']) : null;
    // the attestation is read against an anchor this host holds for another reason than the package (F4-1); the terminal is async, the library's package reader is not
    const readings = await PV.attestationReadings(ctx.f.package, { anchor: ctx.f['attest-keys'] ?? 'published', hostPot: ctx.pot, root: ctx.f['attest-root'] ?? null, kin: PV.exitKinFingerprint(ctx.f.passport, ctx.f.exit ?? null) });
    // the origin form's published route: the site's key route, one key at a time, asked here (the reader takes the list as an input); a miss is `not anchored`, said, never a stop
    let published = [];
    if (ctx.f['published-keys']) {
      const got = await PV.publishedKeysFor(PV.exitKeyFingerprints(ctx.f.passport, ctx.f.exit ?? null));
      published = got.list;
      for (const n of got.notes) console.log(`  note: ${n}`);
    }
    const chk = PV.enterCheck(ctx.pot, c, ctx.f, { keptFrom: kept, readings, published });
    if (checking) {
      console.log('the entry, as it would be:');
      for (const l of chk.screen) console.log(l);
      for (const p of chk.plan.problems) console.log(`  PROBLEM ${p.reason}: ${p.detail}`);
      printHashes(chk.plan.hashes);
      console.log(`still owed: ${chk.plan.pending.join(', ') || 'nothing'}; nothing signed, nothing written`);
      if (chk.plan.problems.length) throw new Exit(1, null);
      return;
    }
    const expect = PV.parseExpect(ctx.f.expect);
    if (chk.plan.problems.length) throw refuse(`${chk.plan.problems[0].reason}: ${chk.plan.problems[0].detail}; nothing signed`);
    const gardenerHand = roles.includes('gardener');
    if (gardenerHand && !term.interactive)
      throw refuse("the host gardener signs by hand, at an interactive terminal of his own (stdin and stdout); a seat's shell is not one; nothing signed");
    const early = PV.kinFirstEnter(chk.plan, roles);
    if (early) throw refuse(early);
    const stale = PV.expectChanged(chk.plan.hashes, expect);
    if (stale) throw refuse(stale);
    for (const l of chk.screen) term.say(l);
    printHashes(chk.plan.hashes);
    if (gardenerHand) {
      const typed = String((await term.ask("Type the kin's pair, the first two kanji of their ID, to sign; anything else stops:")) ?? '').trim();
      if (typed !== [...chk.input.kin.id].slice(0, 2).join('')) throw refuse("what was typed is not the kin's pair; nothing signed");
    }
    const signers = {};
    // the host's custody is read only when a key of the host's signs: the gardener's, or the kin's own key here (a kept key signs from the home's custody, below)
    if (roles.includes('gardener') || (roles.includes('kin') && !kept)) {
      const { hex } = await readMaster(ctx, g);
      const gs = c.locks.agents[g.gardener]?.signing_salt;
      if (roles.includes('gardener') && !gs) throw refuse(`custody: ${g.gardener} has no signing salt in this pot; nothing signed`);
      signers.gardener = { fingerprint: chk.input.host.gardener.fingerprint, hand: gardenerHand && term.interactive, sign: (b) => signData(hex, gs, b).toString('base64') };
      if (!kept) {
        const ks = c.locks.agents[chk.input.kin.slug]?.signing_salt;
        if (roles.includes('kin') && !ks) throw refuse(`custody: ${chk.input.kin.slug} has no signing salt in this pot; nothing signed`);
        signers.kin = { fingerprint: chk.input.kin.fingerprint, sign: (b) => signData(hex, ks, b).toString('base64') };
      }
    }
    if (kept && roles.includes('kin')) {
      // a kept key (§3.5): the original key signs here. An origin home's key is the gate's (debt B2, 2026-12-19): the statement verb, as consent and issue,
      // and its master salt is never read, closed or not; any other home's signs from its own custody within reach of this terminal, and readMaster
      // stops a closed one first (the security ruling of 22 Dec 2026: the closed list once stopped the origin here, before its own gate)
      const hg = readJson(P.garden(kept));
      if (!hg) throw refuse(`no garden.json in ${kept}; nothing signed`);
      signers.kin = PV.keptOriginSigner(kept, hg, ctx.f, chk.input.kin, originAsk(ctx)) ?? undefined;
    }
    if (kept && roles.includes('kin') && !signers.kin) {
      const hctx = { ...ctx, pot: kept, f: { ...ctx.f, pot: kept } };
      const hg = readJson(P.garden(kept));
      const { hex: hhex } = await readMaster(hctx, hg);
      const hs = readLocks(kept).agents[chk.input.kin.slug]?.signing_salt;
      if (!hs) throw refuse(`custody: ${chk.input.kin.slug} has no signing salt in the home pot; nothing signed`);
      signers.kin = { fingerprint: chk.input.kin.fingerprint, sign: (b) => signData(hhex, hs, b).toString('base64') };
    }
    const r = await PV.enterSignRun(ctx.pot, c, ctx.f, expect, { roles, signers, opts: { keptFrom: kept, readings, published } });
    console.log(`signed  ${r.rel} as ${r.signed.join(' and ') || 'no one new'} · ${r.pending.length ? `still owed: ${r.pending.join(', ')}` : 'the entry is complete: both sides signed'}`);
    console.log(`the lineage: ${r.files.join(', ')}`);
    console.log(r.linked ? 'carried-from written: the link is last, and the exit is spent' : 'no link yet: it is written when both sides have signed');
    unsealedNote(ctx.pot, [r.rel, 'agents/registry.json', ...r.files], { kin: chk.input.kin.slug, kinPaths: [r.rel] });
  } catch (e) {
    throw libExit(e);
  }
}

async function cmdCovenant(ctx, sub) {
  const g = garden(ctx),
    reg = potRegistry(ctx);
  try {
    if (sub === 'write') {
      const wrote = writeDocs(ctx.pot, { g, reg, signedName: ctx.f.name || null });
      if (!wrote.length) {
        console.log("covenant: lore/covenant.md and lore/codex.md are already this pot's; never overwritten");
        return;
      }
      for (const w of wrote) console.log(`wrote   ${w}`);
      unsealedNote(ctx.pot, wrote);
      return;
    }
  } catch (e) {
    throw libExit(e);
  }
  throw usage(
    'covenant write --pot <dir> [--name "<signed name>"]  (each kin\'s certificate: certificate sign|verify)',
  );
}

/**
 * status's attest line, from the pot's files and the day alone, the network down (spec §10): the envelope, how many of
 * its `3 + shin.length` signatures it carries, and the one place the end date is said, at home, to the gardener:
 * `ends <day>`, `ends <day> · renewal due` in the last days of it, `lapsed <day>` after, or `no end date`.
 */
function attestStep(pot, today) {
  const env = readJson(P.attestation(pot));
  if (!env)
    return [
      'attest',
      false,
      fs.existsSync(P.retiredAttestation(pot))
        ? "only 0.2.0's retired form (garden-attestation.yaml): run attest again"
        : 'no attestation',
    ];
  if (beforeSequence(env))
    return ['attest', false, 'the form before 0.9.4 (no sequence, no end date): run attest again, it is made afresh'];
  const by = Array.isArray(env.signatures) ? env.signatures.map((s) => s?.by) : [];
  const total = 3 + (Array.isArray(env.body?.shin) ? env.body.shin.length : 0);
  const e = endState(env.body.expires, today);
  const end =
    e.state === 'none'
      ? 'no end date'
      : e.state === 'lapsed'
        ? `lapsed ${env.body.expires}`
        : `ends ${env.body.expires}${e.state === 'due' ? ' · renewal due' : ''}`;
  return [
    'attest',
    true,
    `sequence ${env.body.sequence} · ${by.length} of ${total} signatures${by.includes('gardener') ? '' : '; awaiting the gardener: attest consent'} · ${end}`,
  ];
}

/**
 * status's second line: what the origin holds of this envelope. The receipt is kept at home and believed only under the
 * verifier key and for THIS envelope; the one question names the root's own fingerprint and nothing else, and its
 * answer carries no date (the answer is binary, §10), so none is read from it.
 */
async function sentStep(ctx, pot) {
  // an open garden is not sent, and the line says why beside it (A67); a keyed one says only `not sent`, as it did
  const notSent = () => {
    const says = lockSays(pot);
    return says.keyed
      ? 'not sent'
      : `not sent (bon-sai.garden does not take this garden's list: ${says.open ? 'it was planted before custom salts' : 'its lock does not say how its marks were made'})`;
  };
  const env = readJson(P.attestation(pot));
  if (!env || beforeSequence(env)) return ['sent', false, notSent()];
  let rc = null;
  try {
    rc = readJson(P.receipt(pot));
  } catch {
    rc = null;
  }
  if (!rc) return ['sent', false, notSent()];
  const root = env.body.garden['root-fingerprint'];
  const adj = await adjudicateReceipt({
    text: rc,
    expect: { envelopeSha256: envelopeHash(env.body), rootFingerprint: root, sequence: env.body.sequence },
    format: 'bonsai-garden-attestation-receipt/1',
    pinnedKey: ctx.callHome.pinnedKey,
  });
  if (!adj.ok)
    return [
      'sent',
      false,
      adj.status === 'receipt-other-envelope'
        ? 'not sent (the receipt on file is for an earlier list; this one has not been sent)'
        : `not sent (the receipt on file is not believed: ${adj.reason})`,
    ];
  const q = await lookupFingerprint({ fingerprint: root, fetchImpl: ctx.callHome.fetchImpl, pinnedKey: ctx.callHome.pinnedKey });
  if (q.status === 'relayed') return ['sent', true, `sent · relayed since ${adj.receipt.received_at.slice(0, 10)}`];
  if (q.status === 'lapsed') return ['sent', false, 'sent · lapsed'];
  if (q.status === 'miss') return ['sent', false, 'sent · withdrawn'];
  return ['sent', false, `sent · not asked (bon-sai.garden did not answer: ${q.reason})`];
}

async function cmdStatus(ctx) {
  const pot = ctx.pot;
  const g = readJson(P.garden(pot));
  const line = (done, what, detail) => console.log(`${done ? '✓' : '·'} ${what.padEnd(10)} ${detail}`);
  if (!g) {
    line(false, 'id', 'no garden.json');
    console.log('next: id');
    return;
  }
  const locks = readLocks(pot);
  const reg = readJson(P.registry(pot));
  const shins = shinsOf(g);
  // a seeded registry without the slot is a garden with no guardian: nothing waits for one
  const alone = !!reg && !(reg.agents || []).some((a) => a.slug === GUARDIAN);
  const slugs = [g.name, g.gardener, ...(alone ? [] : [GUARDIAN]), ...shins];
  const derived = slugs.filter((s) => keyOnFile(pot, s));
  const steps = [
    ['id', true, `${g.garden} · ${g.name}`],
    [
      'mint',
      !!g['root-fingerprint'],
      g['root-fingerprint']
        ? `root ${g['root-fingerprint']} · custody ${g['custody-tier']}${g['lab-preview'] ? ' (LAB PREVIEW)' : ''}`
        : 'no root yet',
    ],
    ['recover', !!g['recovery-drilled'], g['recovery-drilled'] ? `drilled ${g['recovery-drilled']}` : 'not drilled'],
    ['namespace', !!g.namespace, g.namespace ? g.namespace.kanji : 'none'],
    [
      'identity',
      [g.gardener, ...shins].every((s) => locks.agents[s]) && (alone || !!locks.agents[GUARDIAN]),
      Object.entries(locks.agents)
        .map(([s, e]) => `${s} ${e.identity_kanji}`)
        .join(', ') || 'none',
    ],
    ['derive', derived.length === slugs.length, derived.join(', ') || 'none'],
    ['seed', !!reg, reg ? `${reg.agents.length} entries` : 'no registry'],
    attestStep(pot, ctx.today()),
  ];
  for (const [w, d, x] of steps) line(d, w, x);
  if (steps[steps.length - 1][1]) {
    const [w, d, x] = await sentStep(ctx, pot);
    line(d, w, x);
  }
  const next = steps.find(([, d]) => !d);
  console.log(next ? `next: ${next[0]}` : 'the arc is complete');
}

// ── main ─────────────────────────────────────────────────────────────────────

async function main(argv, deps = {}) {
  if (!argv.length || argv[0] === '--help' || argv[0] === 'help') {
    console.log(USAGE);
    return 0;
  }
  const { pos, f } = parse(argv);
  const [verb, ...rest] = pos;
  const ctx = () => context(f, deps);
  switch (verb) {
    case 'detect':
      await cmdDetect(ctx());
      break;
    case 'custody':
      if (rest[0] !== 'status') throw usage('custody status --pot <dir>');
      await cmdDetect(ctx());
      break;
    case 'id':
      await cmdId(ctx());
      break;
    case 'mint':
      await cmdMint(ctx());
      break;
    case 'recover':
      await cmdRecover(ctx(), rest[0]);
      break;
    case 'namespace':
      await cmdNamespace(ctx());
      break;
    case 'identity':
      await cmdIdentity(ctx(), rest[0]);
      break;
    case 'check-locks':
      await cmdCheckLocks(ctx());
      break;
    case 'check-pair':
      // no --pot needed, and no custody: the origin only, as the cli was handed it
      await cmdCheckPair({ f, pot: f.pot ? path.resolve(f.pot) : null, origin: deps.origin || makeOrigin() }, rest);
      break;
    case 'derive':
      await cmdDerive(ctx(), rest[0]);
      break;
    case 'seed':
      await cmdSeed(ctx());
      break;
    case 'verify':
      await cmdVerify(ctx());
      break;
    case 'attest':
      await cmdAttest(ctx(), rest[0]);
      break;
    case 'status':
      await cmdStatus(ctx());
      break;
    case 'seal-staged':
      await cmdSealStaged(ctx());
      break;
    case 'seal-write':
      await cmdSealWrite(ctx());
      break;
    case 'install-runtime':
      await installRuntime(ctx(), { refuse, halt, usage, deps });
      break;
    case 'fill-bodies':
      await fillBodies(ctx(), {
        refuse,
        halt,
        usage,
        drift: () => new Exit(1, null),
        keysBin: fileURLToPath(import.meta.url),
      });
      break;
    case 'covenant':
      await cmdCovenant(ctx(), rest[0]);
      break;
    case 'certificate':
      await cmdCertificate(ctx(), rest[0]);
      break;
    case 'passport':
      await cmdPassport(ctx(), rest[0]);
      break;
    default:
      throw usage(`unknown verb ${JSON.stringify(verb)}\n\n${USAGE}`);
  }
  return 0;
}

/** The binary. `deps.origin` is for a caller in process (the suites' fake site); a run from the shell gets the real one. */
export function cli(argv, deps = {}) {
  return main(argv, deps).then(
    (c) => {
      process.exitCode = c;
    },
    (e) => {
      if (e instanceof Exit) {
        if (e.message && e.message !== 'null') {
          const tag = e.exit === 2 ? 'refused' : e.exit === 3 ? 'halt' : e.exit === 64 ? 'usage' : 'error';
          console.error(`${tag}: ${e.message}`);
        }
        process.exitCode = e.exit;
        return;
      }
      // an unforeseen error: never its stack (it could carry a value), one redacted line, and a halt
      console.error(
        `halt: unexpected: ${
          String(e?.message || e)
            .replace(/[0-9a-fA-F]{32,}/g, '<redacted>')
            .split('\n')[0]
        }`,
      );
      process.exitCode = 3;
    },
  );
}
const direct = (() => {
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();
if (direct) cli(process.argv.slice(2));
