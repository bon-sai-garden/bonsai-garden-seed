#!/usr/bin/env node
// ---
// id: 01M6RVNHHBWJ1ZPZA26PAHVCS5
// title: test-examples-name-no-kin-salt — the verifier's usage examples carry a fixture salt, never a kin's own
// type: script
// tended-by: mori-shin
// created: 2026-11-06
// updated: 2026-11-06
// ---
//
// The verifier is copied into every skill and ships to strangers. A signing salt is not a secret (the master salt is the
// only one: keys spec §6.7, §8), but a kin's own current salt in a usage example is a real value in a place that wants an
// invented one, and the one found there was Bonsai's own, in the plugin read of 2026-11-06 (Fuji-shin's should 4, Mori-shin's should 1).
//
// The property, with no instance named: no shipped runtime file of this skill (bin, lib, custody, sign-service.mjs) names
// a string of the form <slug>-sign#<digits> for a slug the roster (core's agents/registry.json) lists. An example uses a
// name no kin has ("example-sign#123456"). Test files and fixtures name their own throwaway salts and are not read.
//
//   node skills/bonsai-garden-sign/test-examples-name-no-kin-salt.mjs     exit 0 all hold; exit 3 NOT RUN (no roster beside this skill)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
let ok = true;
const check = (label, cond, detail = '') => {
  ok = ok && Boolean(cond);
  console.log(`  ${cond ? 'ok  ' : 'FAIL'}  ${label}${cond ? '' : `  — ${detail}`}`);
};

/** Every <slug>-sign#<digits> in the text whose slug is in `slugs`. */
export function kinSalts(text, slugs) {
  const found = [];
  for (const m of text.matchAll(/(?<![\w-])([a-z][a-z0-9-]*)-sign#(\d+)/g)) if (slugs.has(m[1])) found.push(m[0]);
  return found;
}

let root = HERE;
while (!fs.existsSync(path.join(root, 'agents', 'registry.json'))) {
  const up = path.dirname(root);
  if (up === root) { console.log('NOT RUN: no agents/registry.json above this skill (a package does not carry the roster)'); process.exit(3); }
  root = up;
}
const slugs = new Set(JSON.parse(fs.readFileSync(path.join(root, 'agents', 'registry.json'), 'utf8')).agents.map((a) => a.slug).filter(Boolean));

console.log('1  the finder, watched on planted text');
check('the roster is read (core\'s own lists the guardian; a garden\'s lists the garden\'s kin)', slugs.size >= 1 && slugs.has('bonsai'), [...slugs].join(','));
check('a kin\'s own salt is found', kinSalts('e.g. "bonsai-sign#587893"', slugs).length === 1);
check('a fixture salt is not', kinSalts('e.g. "example-sign#123456"', slugs).length === 0);
check('a salt of any roster slug is found, whoever it is', kinSalts(`(${[...slugs][0]}-sign#42)`, slugs).length === 1);
check('a longer word that ends in a roster slug is not a salt of that slug', kinSalts('xbonsai-sign#1', slugs).length === 0 && kinSalts('not-bonsai-sign#1', slugs).length === 0);

console.log('2  the shipped files');
const files = [];
for (const dir of ['bin', 'lib', 'custody']) {
  const d = path.join(HERE, dir);
  if (fs.existsSync(d)) for (const f of fs.readdirSync(d)) if (f.endsWith('.mjs')) files.push(path.join(d, f));
}
files.push(path.join(HERE, 'sign-service.mjs'));
check('the shipped runtime files are listed (bin, lib, custody, sign-service)', files.length >= 10, String(files.length));
for (const f of files) {
  const hits = kinSalts(fs.readFileSync(f, 'utf8'), slugs);
  check(`${path.relative(HERE, f)} names no kin's own salt`, hits.length === 0, hits.join(', '));
}

console.log(ok ? '\nall hold' : '\nFAIL');
process.exit(ok ? 0 : 1);
