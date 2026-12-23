#!/usr/bin/env node
// ---
// id: 01MAFATHMCRAHNAY4RZG9RHN6Y
// title: lineage-of — tells a package builder what a bunshin attestation records of its lineage, by core's one reader
// type: script
// tended-by: baisai
// created: 2026-12-22
// updated: 2026-12-22
// ---
//
// lineage-of.mjs. the security ruling on F7 of the arrival rehearsal (22 Dec 2026): a bunshin's attestation is the parent's word, sealed by the
// parent as owner, so the parent's key may ride in a package that leaves with an open exit, in that one file and its seal only, and only when the
// seal is the parent the package's own record names. The record is read by ONE reader, attestedLineage (lib/published-package.mjs), which the
// host's lineage check already uses. This is its command line, for the package builder, which is not JavaScript: a Python copy of the reader
// would be a second master.
//   node lineage-of.mjs <attestation.md>     prints attestedLineage's answer as one JSON line
import fs from 'node:fs';
import { attestedLineage } from '../lib/published-package.mjs';

const file = process.argv[2];
if (!file) {
  console.error('usage: lineage-of.mjs <attestation.md>');
  process.exit(64);
}
let bytes;
try {
  bytes = fs.readFileSync(file);
} catch (e) {
  console.log(JSON.stringify({ error: `${file} cannot be read (${e.code || e.message})` }));
  process.exit(2);
}
console.log(JSON.stringify(attestedLineage(bytes)));
