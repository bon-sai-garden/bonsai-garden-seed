#!/usr/bin/env node
// ---
// id: 01M6YW5H6WWMB6QKWTNXD936B1
// title: passport-plan — what a package builder is told about the passport of the body it is packaging
// type: script
// tended-by: baisai
// created: 2026-11-09
// updated: 2026-11-09
// ---
//
// passport-plan.mjs — spec-passport.md 0.2.3 §5.1, §5.2, Mori-shin's P14, batch 5 of her build order. The command line of lib/passport-package.mjs, for the one caller that is not
// JavaScript: the package builder (the core-plugin's package.py), which asks it as a child process and does what it says. The builder reads no passport itself (a second reader is
// a second master).
//
//   node passport-plan.mjs --passport <the body's identity/passport.json> --slug <the body's slug>
//
//   stdout   one line of JSON: the plan, exactly as packagePlan() returns it { ok, problems, travels, form, vouch, vouchText, vouchHash, exit, ended }
//   exit 0   the plan was made. `ok: false` is a plan too (a passport the reader refuses, another kin's, two homes' words): it is the answer, not a failure of this program
//   exit 2   it could not make a plan: no such file, a missing flag, an unreadable file. Nothing on stdout. The builder treats ANY other outcome than exit 0 and a plan with every field of
//            the contract as a refusal, never as "no passport" (fail, don't fall back: a planner that crashed and read as "nothing travels" would put the garden's whole list into a
//            package that travels)
//
// A file that is not JSON is a passport the reader would refuse: it is answered `ok: false`, reason `shape`, and not a crash.

import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const { packagePlan } = await import(pathToFileURL(path.join(here, '..', 'lib', 'passport-package.mjs')).href);

const fail = (msg) => {
  process.stderr.write(`passport-plan: ${msg}\n`);
  process.exit(2);
};

const argv = process.argv.slice(2);
const flag = (name) => {
  const i = argv.indexOf(name);
  return i >= 0 && i + 1 < argv.length ? argv[i + 1] : undefined;
};
const file = flag('--passport');
const slug = flag('--slug');
if (!file || !slug) fail('usage: passport-plan.mjs --passport <passport.json> --slug <slug>');

let text;
try {
  text = fs.readFileSync(file, 'utf8');
} catch (e) {
  fail(`cannot read ${file}: ${e.code ?? e.message}`);
}

let passport;
try {
  passport = JSON.parse(text);
} catch (e) {
  process.stdout.write(
    `${JSON.stringify({
      ok: false,
      problems: [{ reason: 'shape', detail: `the passport file is not JSON (${String(e.message).split('\n')[0]})` }],
      travels: null,
      form: null,
      vouch: null,
      vouchText: null,
      vouchHash: null,
      exit: [],
      ended: [],
    })}\n`,
  );
  process.exit(0);
}

let plan;
try {
  plan = packagePlan(passport, { slug });
} catch (e) {
  fail(`the planner threw: ${String(e.message).split('\n')[0]}`);
}
process.stdout.write(`${JSON.stringify(plan)}\n`);
