// ---
// id: 01MB1FKZXSWY6RT9W2K4CR39QH
// title: whose file it is, asked before a kin's owner seal takes a custodian's place (seal-staged --take-ownership)
// type: script
// tended-by: baisai
// created: 2026-12-29
// updated: 2026-12-29
// ---
//
// take-ownership.mjs: a kin's body is sealed by another kin of the garden, most often the guardian, as custodian until the kin re-seals it as owner. Read only:
// this answers, and `keys.mjs seal-staged --take-ownership` seals. Mori-shin's rulings of 29 December 2026:
//   - the file is the kin's: it lies in no other kin's folder, and its header credits them, or plainly credits nobody and it lies in their own agents/<slug>/ or
//     home/<slug>/. A header that cannot be read, names a credit twice or writes it in an odd form is not "nobody": it is refused;
//   - an attestation is known by its place, a licence text by its name, and both keep the seal they have. A shared document credits `workshop`, so another;
//   - one reading: what git's index holds is what is judged, compared and sealed. The file on disk and the custodian's seal are the ones in the index;
//   - no link: the file, its seal and every folder between them and the pot are real;
//   - the seal that goes is a custodian's, of any kin of this pot, and it verifies. An owner seal of the kin's own that verifies is kept.

import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { SKILL_IDENTITY, creditInfo, fields, header, isLetter, slug as nameIn } from '../../bonsai-garden-sign/lib/credit.mjs';
import { findSidecar } from '../../bonsai-garden-sign/lib/sidecar-format.mjs';
import { v2Payload } from '../../bonsai-garden-sign/lib/seal-v2.mjs';
import { potVerdict } from './pot-verdict.mjs';

const HAS_HEADER = /\.(?:md|markdown|py|sh|mjs|js|ts|cjs|bash|zsh|rb|swift)$/i;
const SAYS = /tended[-_\s]*by/i;
const PLAIN = /^tended-by[ \t]*:[ \t]*(?:"([a-z][a-z0-9-]*)"|'([a-z][a-z0-9-]*)'|([a-z][a-z0-9-]*))[ \t]*(?:#.*)?$/;
const CREDIT_KEYS = ['tended-by', 'author', 'authors', 'written-by', 'from', 'to', 'addressed-to', 'assignee', 'lead', 'type'];
const NAMES = /^\s*["']?(tended-by|authors?|written-by|from|to|addressed-to)["']?\s*:/i; // the credits whose value is a name
const UNSEEN = /[\u0000-\u0008\u000b-\u001f\u007f\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u2064\ufeff]/; // a character no reader sees could hide a second name
const hashOf = (bytes) => crypto.createHash('blake2b512').update(bytes).digest('hex');

/** Why the credit in `bytes` is not clear, or null. `nobody` is an answer only of a header that plainly says nothing. */
export function headerProblem(bytes, rel, slug) {
  let text = null;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); // a byte-order mark is dropped here, as credit.mjs drops it
  } catch {
    /* bytes */
  }
  const top = (text ?? bytes.toString('latin1')).split(/\r\n|\n/).slice(0, 60);
  if (!HAS_HEADER.test(rel)) {
    // a file type without a header: what it says of a tender near its top is still heard
    const other = top.some((l) => SAYS.test(l) && !PLAIN.test(l.replace(/^[\s#/*;<!-]+/, '').replace(/[\s*>-]+$/, '')));
    const named = top.map((l) => PLAIN.exec(l.replace(/^[\s#/*;<!-]+/, '').replace(/[\s*>-]+$/, ''))).filter(Boolean).map((m) => m[1] ?? m[2] ?? m[3]);
    return other || named.some((n) => n !== slug) ? 'it names who tends it in a form that cannot be read, or names another' : null;
  }
  if (text === null) return 'its header cannot be read (not UTF-8)';
  const head = header(text, rel);
  if (!head) {
    const opened = top.some((l) => /^[ \t]*(?:#|\/\/|\*)?[ \t]*---[ \t]*$/.test(l));
    return opened || top.some((l) => SAYS.test(l)) ? 'its header cannot be read (never closed, or not where a header stands)' : null;
  }
  if (head.some((l) => UNSEEN.test(l.replace(/\t/g, ' ')))) return 'its header holds a character no reader sees';
  const says = head.filter((l) => SAYS.test(l));
  if (says.length > 1) return 'its header names `tended-by` twice';
  if (says.length && !PLAIN.test(says[0])) return `its header names \`tended-by\` in a form that is not plain (one line, one name): ${JSON.stringify(says[0])}`;
  // a credit that says something, from which no name comes, is not "nobody" (Mori-shin)
  const read = fields(head);
  const mute = head.find((l) => {
    const key = NAMES.exec(l)?.[1].toLowerCase();
    return key && (!l.startsWith(key) || !(read[key] ?? []).some((v) => nameIn(v)));
  });
  if (mute !== undefined) return `no name can be read from this line of its header: ${JSON.stringify(mute)}`;
  const keys = head.map((l) => /^\s*["']?([A-Za-z][\w-]*)["']?\s*:/.exec(l)?.[1].toLowerCase()).filter((k) => CREDIT_KEYS.includes(k));
  if (new Set(keys).size !== keys.length) return 'its header names one credit twice';
  if (path.basename(rel) === 'SKILL.md' && says.length && !says[0].includes(slug)) return 'its header names another'; // read from its identity document, so never asked elsewhere
  return null;
}

/**
 * The kin whom a file that credits nobody belongs to by its place, when that is not `slug`; else null. Anyone else's first seal on such a file holds it
 * for them, as custodian, though this change created it: as owner it could never be handed over (Mori-shin, 2026-12-29). A folder that is no kin's of
 * this garden's registry, such as agents/shared/, keeps the rule of credit.mjs.
 */
export function heldFor(text, rel, slug, reg, pot) {
  const by = /^(?:agents|home)\/([^/]+)\//.exec(rel)?.[1];
  if (!by || by === slug || !(reg?.agents ?? []).some((a) => a.slug === by)) return null;
  return creditInfo(text, rel, pot)[0].size ? null : by;
}

/** { mode, bytes } of `rel` as git's index holds it, or null: not there, or in conflict. */
export function inIndex(pot, rel) {
  const git = (...a) => spawnSync('git', ['-C', pot, '--literal-pathspecs', ...a], { maxBuffer: 1 << 30 });
  const ls = git('ls-files', '-s', '-z', '--', rel);
  const rows = ls.status === 0 ? ls.stdout.toString('utf8').split('\0').filter(Boolean) : [];
  const m = rows.length === 1 ? /^(\d{6}) ([0-9a-f]+) 0\t([\s\S]*)$/.exec(rows[0]) : null;
  if (!m || m[3] !== rel) return null;
  const blob = git('cat-file', 'blob', m[2]);
  return blob.status === 0 ? { mode: m[1], bytes: blob.stdout } : null;
}

/** The first link, or thing that is no plain file or folder, on the way from the pot to `rel`; null when all of it is real. */
function linkOnTheWay(pot, rel) {
  const parts = rel.split('/');
  for (let i = 1; i <= parts.length; i++) {
    const at = parts.slice(0, i).join('/');
    const st = fs.lstatSync(path.join(pot, at), { throwIfNoEntry: false });
    if (!st) return `${at} (not there)`;
    if (i < parts.length ? !st.isDirectory() : !st.isFile()) return at;
  }
  return null;
}

/**
 * May `slug` take over the seal of `rel` (relative to the pot, as it was named, no link resolved)? { why } refuses; { mine: true } when their own owner seal
 * already holds; else { from, bytes }: the custodian, and the bytes that were judged and are to be sealed.
 */
export function takeOwnership(pot, rel, slug, policy) {
  if (!rel || rel.startsWith('/') || rel.split('/').some((x) => x === '..' || x === '.' || x === '')) return { why: 'it is not a plain path inside this pot' };
  const link = linkOnTheWay(pot, rel);
  if (link) return { why: `${link} is not a real file or folder here; a link is never followed` };
  const folder = /^(?:agents|home)\/([^/]+)\//.exec(rel)?.[1] ?? null;
  if (folder && folder !== slug) return { why: `it lies in ${folder}'s folder; ${slug} cannot own it` };
  if (/(?:^|\/)identity\/bunshin-attestation[^/]*\.md$/i.test(rel)) return { why: "an attestation is the parent's word and keeps the parent's seal" };
  if (['LICENSE', 'LICENSE-CC-BY-SA-4.0'].includes(path.basename(rel))) return { why: "a licence text is the licence's own words and keeps the seal it came with" };
  const held = inIndex(pot, rel);
  if (!held) return { why: 'git does not hold it; stage it and seal it the usual way' };
  const { bytes } = held;
  const abs = path.join(pot, rel);
  if (!held.mode.startsWith('100') || !fs.readFileSync(abs).equals(bytes)) return { why: 'the file is not the bytes git holds; read it, stage it and seal it the usual way' };
  const parts = rel.split('/');
  if (parts.slice(0, -1).indexOf('inbox') < 1) {
    // in an inbox the place says whose it is, and the header says who wrote it
    const unclear = headerProblem(bytes, rel, slug);
    if (unclear) return { why: unclear };
    if (parts.at(-1) === 'SKILL.md') {
      const doc = SKILL_IDENTITY.map((x) => path.posix.join(path.posix.dirname(rel), x)).find((x) => fs.existsSync(path.join(pot, x)));
      const own = doc && inIndex(pot, doc);
      if (doc && (linkOnTheWay(pot, doc) || !own || !fs.readFileSync(path.join(pot, doc)).equals(own.bytes))) return { why: `${doc}, which says whose it is, is not the file git holds` };
      const bad = doc && headerProblem(own.bytes, doc, slug);
      if (bad) return { why: `${doc}, which says whose it is: ${bad}` };
    }
  }
  const text = bytes.toString('utf8');
  const [who, conflict] = creditInfo(text, rel, pot);
  if (conflict) return { why: 'its header names two owners; settle that first' };
  if (who.size && !who.has(slug)) return { why: `the file credits ${[...who].sort().join(', ')}, not ${slug}` };
  if (!who.size && (folder !== slug || isLetter(text, rel))) return { why: `it credits no one and nothing else says it is ${slug}'s` };
  // the seal: what was verified is what is compared, and it covers the bytes judged above
  const { ok, v } = potVerdict(pot, abs, policy);
  const seal = v.meta ?? {};
  if (!ok || seal.format !== 'bonsaisig/2' || seal['file-hash'] !== hashOf(bytes))
    return { why: `the seal on it does not hold (${v.status}): it may have changed since it was sealed; read it, stage it and seal it the usual way` };
  const side = path.relative(pot, findSidecar(abs).path).split(path.sep).join('/');
  if (linkOnTheWay(pot, side)) return { why: 'its seal is a link; a link is never followed' };
  if (seal.role === 'owner' && seal.signer === slug) return { mine: true }; // before the index is asked: a run that stopped between the seal and git finishes here
  if (seal.role !== 'custodian') return { why: `${seal.signer} sealed it as ${seal.role}; only a custodian's seal is replaced` };
  const heldSeal = inIndex(pot, side);
  let same = false;
  try {
    const git = JSON.parse(heldSeal.bytes.toString('utf8'));
    same = git.signature === seal.signature && Buffer.from(v2Payload(git)).equals(Buffer.from(v2Payload(seal))); // every field a seal signs, and the signature
  } catch {
    /* not there, or not JSON */
  }
  if (!same) return { why: 'the seal on disk is not the one git holds' };
  return { from: seal.signer, bytes, hash: seal['file-hash'] };
}
