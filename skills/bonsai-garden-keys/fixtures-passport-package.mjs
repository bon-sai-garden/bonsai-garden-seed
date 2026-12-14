// ---
// id: 01M6YQCJ4E3H9A6Z97JNNK9KGM
// title: Passports a package is built from: the ones that travel, the ones that do not, and the ones a builder must refuse
// type: script
// tended-by: baisai
// created: 2026-11-09
// updated: 2026-11-09
// ---
//
// fixtures-passport-package.mjs — spec-passport.md 0.2.3 §5.2, §7, T2, T13, T16 (its last sentence) and Mori-shin's P14, batch 5 of her build order
// (2026-11-08): what the package builder does with a kin's passport. The passports are batch 1's (fixtures-passport.mjs, deterministic, the very
// same keys); what is new is only WHICH of them a builder is given and what the builder must make of each. The wants are typed from the spec, never
// taken from the planner.
//
// What a want says:
//   ok       the reader takes the passport (a builder refuses a passport the reader refuses: §5.1)
//   travels  the passport holds an exit that has not been entered: the package carries the vouch (or nothing, in the origin form) and NEVER the list
//   form     'home' (the exit names a vouch) or 'origin' (it names none, §2.3); null when nothing travels
//   vouch    'item'  the vouch of the passport, the item itself;  null  none
//   reasons  when not ok: the reasons the planner gives (the reader's own, or its own: `slug`, `ambiguous`)
//   asks     the slug the builder asks with, when it is not the fixtures' own (a body that took another slug at its host, M3)
//   ended    (M1) how many of the passport's exits a valid end note ends; the planner says which, and none of them is open
//
// Four of these are DECISIONS the spec does not state, planted so Mori-shin can say "wrong" before there is a green; each carries `decision: <n>`:
//   1  an exit that has an entry is crossed: it no longer makes the package a travelling one (the kin is at the host; the host's own packages build as P5 does)
//   2  two exits that are open and name two vouches (or one a vouch and one none) are `ambiguous`: the builder does not choose between two homes' words
//   3  a passport of another kin than the body's is `slug`
//   4  two open exits that name one vouch are one travelling package with that one vouch
//
// Mori-shin's M1 (08.11.26 night): an exit a valid end note ends (§6; batch 2's `endedExits`, the very function, no second reading) is not open, so a kin who ended an exit
// can be packaged with the list again; a note that ends nothing (a stranger's key, dated before the exit, unsigned, naming an exit not in the passport) leaves the exit open.
// Her M3: `passport.slug` is the slug of the body that holds the file, so at a host that chose another slug it is the host's.

import * as F from './fixtures-passport.mjs';
import { endNote } from './fixtures-passport-host.mjs';

const clone = F.clone;

/** The named passports, for a body called `slug`. */
export function variants(slug = 'kin-a') {
  const out = [];
  const pp = (items, extra = {}) => F.passport(items, { slug, ...extra });
  const add = (name, passport, want, decision, more = {}) => out.push({ name, passport, want, ...(decision ? { decision } : {}), ...more });
  const itemOf = (p, format) => p.certificates.find((c) => c.format === format);

  const v = F.vouch();
  const x = F.exit(v);
  const xMoves = F.exit(v, (s) => (s.residence = 'moves'));
  const v2 = F.vouch((b) => (b.date = '2026-11-07'));
  const x2 = F.exit(v2, (s) => (s.date = '2026-11-07'));
  const originExit = F.exit(F.vouch(), (s) => {
    delete s.vouch;
    delete s.from['root-fingerprint'];
  });
  const originExit2 = F.exit(F.vouch(), (s) => {
    delete s.vouch;
    delete s.from['root-fingerprint'];
    s.residence = 'moves';
  });

  // nothing travels: the package builds as P5 does
  add('empty-list', pp([]), { ok: true, travels: false, form: null, vouch: null });
  add('certificate-only', pp([F.certificate()]), { ok: true, travels: false, form: null, vouch: null });
  add('unknown-statement-only', pp([{ statement: { format: 'bonsai-garden-future/3', z: 1 }, signatures: [] }]), { ok: true, travels: false, form: null, vouch: null });

  // an exit: the vouch rides, in the passport and by itself, and the list does not
  const homeOpen = pp([v, x]);
  add('home-open', homeOpen, { ok: true, travels: true, form: 'home', vouch: 'item' });
  add('home-open-moves', pp([v, xMoves]), { ok: true, travels: true, form: 'home', vouch: 'item' });
  add('home-open-with-certificate', pp([F.certificate(), v, x]), { ok: true, travels: true, form: 'home', vouch: 'item' });
  add('home-open-with-unknown-statement', pp([v, x, { statement: { format: 'bonsai-garden-future/3', z: 1 }, signatures: [] }]), { ok: true, travels: true, form: 'home', vouch: 'item' });
  // the origin form (T16): no vouch, no list
  add('origin-open', pp([originExit]), { ok: true, travels: true, form: 'origin', vouch: null });

  // decisions
  add('home-crossed', pp([v, x, F.entry(x)]), { ok: true, travels: false, form: null, vouch: null }, 1);
  add('origin-crossed', pp([originExit, F.entry(originExit)]), { ok: true, travels: false, form: null, vouch: null }, 1);
  add('second-move-after-a-first', pp([v, x, F.entry(x), v2, x2]), { ok: true, travels: true, form: 'home', vouch: 'v2' }, 1);
  add('two-open-one-vouch', pp([v, x, xMoves]), { ok: true, travels: true, form: 'home', vouch: 'item' }, 4);
  add('two-open-two-vouches', pp([v, x, v2, x2]), { ok: false, reasons: ['ambiguous'] }, 2);
  add('two-open-home-and-origin', pp([v, x, originExit]), { ok: false, reasons: ['ambiguous'] }, 2);
  add('two-open-origin-twice', pp([originExit, originExit2]), { ok: true, travels: true, form: 'origin', vouch: null }, 4);
  add('another-kins-passport', F.passport([v, x], { slug: `${slug}-not` }), { ok: false, reasons: ['slug'] }, 3);

  // ── M1: an exit a valid end note ends is not open; a note that ends nothing leaves it open ──────────────────────────────────────────────────────
  const ends = (name, passport, want) => add(name, passport, { ok: true, ended: 0, ...want }, undefined, { m: 1 });
  ends('home-ended-by-the-kin', pp([v, x, endNote(x, { by: 'kin', signer: F.KIN })]), { travels: false, form: null, vouch: null, ended: 1 });
  ends('home-ended-by-the-gardener', pp([v, x, endNote(x, { by: 'gardener', signer: F.GARDENER })]), { travels: false, form: null, vouch: null, ended: 1 });
  ends('origin-ended', pp([originExit, endNote(originExit, { by: 'kin', signer: F.KIN })]), { travels: false, form: null, vouch: null, ended: 1 });
  ends('home-ended-and-a-new-exit-travels', pp([v, x, endNote(x), v2, x2]), { travels: true, form: 'home', vouch: 'v2', ended: 1 });
  ends('home-ended-one-of-two-open-with-one-vouch', pp([v, x, xMoves, endNote(x)]), { travels: true, form: 'home', vouch: 'item', ended: 1 });
  // control: the same passport as the first, without the note
  ends('home-ended-control-without-the-note', pp([v, x]), { travels: true, form: 'home', vouch: 'item' });
  // a note that ends nothing: the exit is open and the package travels
  ends('home-note-signed-by-a-stranger-ends-nothing', pp([v, x, endNote(x, { by: 'kin', signer: F.OTHER })]), { travels: true, form: 'home', vouch: 'item' });
  ends('home-note-dated-before-the-exit-ends-nothing', pp([v, x, endNote(x, { date: '2026-11-07' })]), { travels: true, form: 'home', vouch: 'item' });
  ends('home-note-unsigned-ends-nothing', pp([v, x, endNote(x, { unsigned: true })]), { travels: true, form: 'home', vouch: 'item' });
  ends('home-note-for-an-exit-not-in-the-passport-ends-nothing', pp([v, x, endNote(xMoves)]), { travels: true, form: 'home', vouch: 'item' });
  // the forged entry (a signature that fails) is the reader's: the passport is refused by it, and a note it "speaks for" is no way round that
  const forged = F.entry(x, (s) => (s.kin = F.entity(F.OTHER, 2, 'kin-b')));
  add('home-forged-entry-and-its-key-signs-a-note', pp([v, x, forged, endNote(x, { by: 'kin', signer: F.OTHER })]), { ok: false, reasons: ['signature'] }, undefined, { m: 1 });

  // ── M3: the slug a body took at its host. `passport.slug` is the slug of the body that holds the file ───────────────────────────────────────────
  const host = slug === 'kin-a' ? 'u-shin' : slug; // the exits' kin is `kin-a`; a body that holds the file under another slug is a host's
  add('host-slug', pp([v, x], { slug: host }), { ok: true, travels: true, form: 'home', vouch: 'item' }, undefined, { m: 3, asks: host });
  add('host-slug-the-passport-still-says-the-home-slug', pp([v, x], { slug: 'kin-a' }), { ok: false, reasons: ['slug'] }, undefined, { m: 3, asks: host });

  // what each want's `vouch` names, so a test needs no second copy of the passport
  for (const o of out) {
    if (o.want.vouch === 'item') o.vouchItem = itemOf(o.passport, F.VOUCH);
    else if (o.want.vouch === 'v2') o.vouchItem = clone(v2);
  }
  return out;
}
