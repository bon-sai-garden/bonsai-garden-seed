#!/usr/bin/env node
// ---
// id: 01MA6TR0TJZ93VV4K7DYB92KGN
// title: origin-of — tells a package builder whether a garden root is the origin's own garden, by core's one predicate
// type: script
// tended-by: baisai
// created: 2026-12-19
// updated: 2026-12-19
// ---
//
// origin-of.mjs. Mori-shin's ruling of 2026-12-19 (01MA6TKC0X5N4WG8QX88TWN6CV) says the origin garden carries no garden-attestation.json:
// its keys have one master, the published list. Which root is the origin is decided by ONE predicate, isOriginPot (lib/passport-verbs.mjs),
// which the passport verbs already use. This is that predicate's command line, for the one caller that is not JavaScript: the package
// builder (the core-plugin's package.py). It asks this as a child process instead of keeping a Python copy, because a second copy of the
// rule would be a second master.
//
//   node origin-of.mjs --root <a garden's root: the tree that holds garden.json>
//
//   stdout   one line of JSON: { "origin": true|false, "why": "<the reason in words>" }
//   exit 0   answered. `origin: false` is an answer too. A garden.json that does not read, or one with no pot.json beside it, is NOT the
//            origin: when the answer is unclear the root counts as planted, so the planted rule applies and asks for its list. A false
//            claim opens nothing either: a package with no list whose keys are not published wakes `unknown-signer`.
//   exit 2   it could not answer (a missing flag). Nothing on stdout. The builder treats any outcome other than exit 0 with a boolean
//            `origin` as planted.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const { isOriginPot } = await import(pathToFileURL(path.join(here, '..', 'lib', 'passport-verbs.mjs')).href);

const argv = process.argv.slice(2);
const i = argv.indexOf('--root');
const root = i >= 0 && i + 1 < argv.length ? argv[i + 1] : undefined;
if (!root) {
  process.stderr.write('origin-of: usage: origin-of.mjs --root <dir>\n');
  process.exit(2);
}

let g;
try {
  g = JSON.parse(fs.readFileSync(path.join(root, 'garden.json'), 'utf8'));
} catch (e) {
  process.stdout.write(`${JSON.stringify({ origin: false, why: `garden.json does not read (${e.code ?? 'not JSON'}): planted, the unclear case` })}\n`);
  process.exit(0);
}
const origin = isOriginPot(root, g) === true;
process.stdout.write(
  `${JSON.stringify({
    origin,
    why: origin
      ? "pot.json says role origin for this garden's id, and garden.json names no root: the origin's own garden"
      : 'not the origin by isOriginPot (pot.json absent, unreadable, another role or another garden, or a root field in garden.json): planted',
  })}\n`,
);
