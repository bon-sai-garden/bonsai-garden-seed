// ---
// id: 01M6YQCJ9EK1C1M7MEVHFYVQJF
// title: What a package builder makes of a kin's passport: the vouch that travels instead of the list, or nothing
// type: script
// tended-by: baisai
// created: 2026-11-09
// updated: 2026-11-09
// ---
//
// passport-package.mjs — spec-passport.md 0.2.3 §5.1 and §5.2, T2, T16 (its last sentence), Mori-shin's P14, batch 5 of her build order.
//
// A pure function, as the reader is: no custody, no clock, no network, no file. The package builder (the core-plugin's package.py) asks it, through
// bin/passport-plan.mjs, what to do with the passport of the body it is packaging, and does what it says. The builder does NOT read the passport
// itself: a second reader would be a second master.
//
//   packagePlan(passport, { slug })
//     -> { ok, problems, travels, form, vouch, vouchText, vouchHash, exit, ended }
//
//   ok         true when the reader takes the passport AND it is this body's (a builder refuses a passport the reader refuses, §5.1)
//   problems   when not ok: the reader's own problems, verbatim (`reason`, `detail`, `item`, `kind`), then the planner's own, if any:
//                `slug` (the passport is another kin's), `ambiguous` (two open exits that do not name one vouch)
//   travels    true when the passport holds an exit that has not been entered: the package carries the vouch (home form) or nothing (origin form),
//              and NEVER the garden's list; false when nothing leaves (the package builds as P5 does)
//   form       'home' | 'origin' | null
//   vouch      the vouch item of the passport the open exit(s) name (home form), else null
//   vouchText  the bytes of identity/garden-vouch.json: that item alone, JSON.stringify(item, null, 2) and a newline (the form batch 4 writes into the
//              host's lineage), else null
//   vouchHash  the vouch hash the exit names, else null
//   exit       the hash(es) of the open exit(s), in the passport's order
//   ended      the hash(es) of the exits a valid end note ends (§6), in the passport's order; informational (the builder says them), never an input to anything
//
// WHAT "OPEN" IS (Mori-shin's decision 1 and her M1): an exit that no entry in the passport names (the kin is at the host: the host's own packages build as P5 does) and that no
// valid end note ends. "Ended" is the host's own `endedExits` (batch 2, f3e8ae2 and after), called, never read a second time here.
//
// A REFUSED ANSWER (ok false) decides nothing else: `travels` is null, `form` null, no vouch, no exit. A caller that does not look at `ok` gets a null where it wanted a boolean, and
// the builder's contract check refuses a null. The reader's problems come first, verbatim, then the planner's own (`slug`, `ambiguous`).
//
// `passport.slug` is the slug of the body that HOLDS the file (Mori-shin, decision 3): it lives in agents/<slug>/identity/, so at a host that chose another slug it is the host's.
//

import { exitHash, readPassport, vouchHash } from './passport.mjs';
import { endedExits } from './passport-host.mjs';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const plain = (v) => JSON.parse(JSON.stringify(v));
const refused = (problems) => ({ ok: false, problems, travels: null, form: null, vouch: null, vouchText: null, vouchHash: null, exit: [], ended: [] });
const uniq = (xs) => [...new Set(xs)];

export function packagePlan(passport, opts = {}) {
  if (!isObj(opts) || typeof opts.slug !== 'string' || opts.slug === '') throw new TypeError('packagePlan: the slug of the body being packaged is required (a non-empty string)');
  const read = readPassport(passport);
  const problems = plain(read.problems);
  if (typeof passport?.slug === 'string' && passport.slug !== opts.slug) {
    problems.push({ reason: 'slug', detail: `the passport is ${JSON.stringify(passport.slug)}'s, and this body is ${JSON.stringify(opts.slug)}: a passport lives in the body that holds it`, item: null, kind: 'passport' });
  }
  if (problems.length) return refused(problems);

  // the reader has taken every statement, so each has a canonical form; a hash that threw anyway is a bug here, and an exit of the CLI (2) is a refusal of the build
  const exits = read.exits.map((e) => ({ index: e.index, item: e.value, hash: exitHash(e.value) }));
  const entered = new Set(read.entries.map((e) => e.value?.statement?.exit));
  const endedList = endedExits(passport).ended;
  const ended = uniq(endedList.map((e) => e.exit));
  const open = exits.filter((x) => !entered.has(x.hash) && !ended.includes(x.hash));
  const nothing = { ok: true, problems: [], travels: false, form: null, vouch: null, vouchText: null, vouchHash: null, exit: [], ended };
  if (!open.length) return nothing;

  // what the open exits name: a vouch (the home form) or none (the origin form, §2.3)
  const names = uniq(open.map((x) => x.item.statement.vouch ?? null));
  if (names.length > 1) {
    const shown = names.map((n) => (n === null ? 'none' : String(n).slice(0, 12))).join(', ');
    return refused([{ reason: 'ambiguous', detail: `the passport holds ${open.length} exits that have not been entered and do not name one vouch (${shown}): this builder does not choose between two homes' words`, item: null, kind: 'passport' }]);
  }
  const exit = uniq(open.map((x) => x.hash));
  if (names[0] === null) return { ...nothing, travels: true, form: 'origin', exit };
  const found = read.vouches.find((v) => vouchHash(v.value) === names[0]);
  if (!found) return refused([{ reason: 'vouch', detail: `the open exit names the vouch ${String(names[0]).slice(0, 12)}, which the passport does not hold`, item: open[0].index, kind: 'exit' }]);
  const vouch = plain(found.value);
  return { ...nothing, travels: true, form: 'home', vouch, vouchText: `${JSON.stringify(vouch, null, 2)}\n`, vouchHash: names[0], exit };
}
