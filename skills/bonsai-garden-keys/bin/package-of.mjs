#!/usr/bin/env node
// ---
// id: 01MAFCX77D9ZJBFSKASPNYQZKV
// title: package-of — tells a writer whether a path lies inside a sealed package, by core's one rule
// type: script
// tended-by: baisai
// created: 2026-12-22
// updated: 2026-12-22
// ---
//
// package-of.mjs: the command line of lib/package-guard.mjs (sealedPackageOf), for the runtime, which is not JavaScript: a Python copy of the
// rule would be a second master (the security ruling of 22 Dec 2026). Read only. It reads the garden's roster from agents/registry.json (none there: no arrival rows) and
// answers one JSON line per path: {"path", "inside", "package", "written", "resolved"}, or {"path", "error"}. Exit 0 when every path was answered,
// 2 when any could not be (the caller refuses that write), 64 on a usage error.
//   node package-of.mjs --pot <garden> -- <path>...
import fs from 'node:fs';
import path from 'node:path';
import { sealedPackageOf } from '../lib/package-guard.mjs';

const argv = process.argv.slice(2);
const at = argv.indexOf('--pot');
const dash = argv.indexOf('--');
if (at < 0 || !argv[at + 1] || dash < 0 || dash === argv.length - 1) {
  console.error('usage: package-of.mjs --pot <garden> -- <path>...');
  process.exit(64);
}
const pot = path.resolve(argv[at + 1]);
let registry;
try {
  registry = JSON.parse(fs.readFileSync(path.join(pot, 'agents', 'registry.json'), 'utf8'));
} catch (e) {
  // a garden repo that keeps no roster (a routed repo that holds no bodies' rows) has no arrival rows: the manifest marks still decide.
  // A roster that is there and cannot be read is an error, and the caller refuses
  registry = e.code === 'ENOENT' ? { agents: [] } : { error: `the roster cannot be read (${e.code || e.message})` };
}
let failed = false;
for (const p of argv.slice(dash + 1)) {
  try {
    if (registry.error) throw new Error(registry.error);
    const r = sealedPackageOf(pot, p, registry);
    console.log(JSON.stringify({ path: p, inside: r.package !== null, ...r }));
  } catch (e) {
    failed = true;
    console.log(JSON.stringify({ path: p, error: String(e.message) }));
  }
}
process.exit(failed ? 2 : 0);
