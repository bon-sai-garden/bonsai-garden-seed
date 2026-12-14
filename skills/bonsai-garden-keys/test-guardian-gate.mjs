// ---
// id: 01M6TNC81PB8DHYGM5Q62HZQMR
// title: The guardian's gate template and the runbook's 7b block are one text, and every token in the template is one fill-bodies fills
// type: script
// tended-by: baisai
// created: 2026-11-07
// updated: 2026-11-07
// ---
//
// test-guardian-gate.mjs: references/guardian-gate.md is the template a planting copies into a guardian's SKILL.md (O-11 of the fourth
// dry run's witness). The runbook's 7b still carries the same gate by hand, until it points at the template. Two copies of one text
// are the house failure, so this holds them equal until then, and fails the day either moves alone. It also holds every
// `{{planting.*}}` token in the template to the set fill-bodies knows (an unknown token makes fill-bodies refuse the guardian's
// body), and each load-bearing sentence of the gate to its exact words (a softened gate is a finding, not a rewording).
//
//   node skills/bonsai-garden-keys/test-guardian-gate.mjs            the cases, then the mutants
//   GUARDIAN_GATE_RUNBOOK=<file> / GUARDIAN_GATE_TEMPLATE=<file>      other copies (to watch the cases fail)

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOKEN_KEYS, WORDS_FILE } from './lib/fill-bodies.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RUNBOOK = process.env.GUARDIAN_GATE_RUNBOOK || path.join(HERE, '..', '..', 'agents', 'bonsai', 'references', 'procedures', 'planting-runbook.md');
const TEMPLATE = process.env.GUARDIAN_GATE_TEMPLATE || path.join(HERE, 'references', 'guardian-gate.md');
const read = (f) => fs.readFileSync(f, 'utf8');

/** The lines of the named block of the template, the blockquote marker stripped. */
function templateBlock(text, name) {
  const m = new RegExp(`<!-- guardian-gate:begin ${name} -->\\n([\\s\\S]*?)<!-- guardian-gate:end ${name} -->`).exec(text);
  return m ? m[1].split('\n').filter((l) => l.startsWith('>')).map((l) => l.replace(/^> ?/, '')) : null;
}
/** The 7b block as the runbook carries it: the quoted lines after "Carried in its place, word for word". */
function runbookBlock(text) {
  const lines = text.split('\n');
  const i = lines.findIndex((l) => l.includes('**Carried in its place, word for word,**'));
  if (i < 0) return null;
  const out = [];
  for (let j = i + 1; j < lines.length; j++) {
    const l = lines[j];
    if (l.trim() === '' && out.length === 0) continue;
    const m = /^ {2}> ?(.*)$/.exec(l);
    if (!m) break;
    out.push(m[1]);
  }
  return out;
}
const back = (l) => l.replaceAll('{{planting.slug}}', '<slug>').replaceAll('{{planting.garden-name}}', '<name>');

function cases(runbookText, templateText) {
  const out = [];
  const t = (name, ok, detail = '') => out.push([name, !!ok, detail]);
  const gate = templateBlock(templateText, 'the-gate');
  const rb = runbookBlock(runbookText);
  t('the template carries the gate, and the runbook carries its 7b block', gate && gate.length && rb && rb.length, `template ${gate?.length}, runbook ${rb?.length} lines`);
  const same = gate && rb && gate.length === rb.length && gate.every((l, i) => back(l) === rb[i]);
  const firstDiff = gate && rb ? gate.findIndex((l, i) => back(l) !== rb[i]) : -1;
  t('the template\'s gate is the runbook\'s 7b block, line for line (tokens read back as <slug> and <name>)', same, same ? '' : `first difference at line ${firstDiff + 1}: ${JSON.stringify(back(gate?.[firstDiff] ?? ''))} / ${JSON.stringify(rb?.[firstDiff] ?? '')}`);
  const NAMES = ['the-gate', 'the-seals-of-a-write', 'the-renewal-of-the-list'];
  const blocks = NAMES.map((n) => (templateBlock(templateText, n) || []).join('\n')).join('\n');
  // the blocks only: the prose above them may name the token form without being a token
  const tokens = [...blocks.matchAll(/\{\{planting\.([^{}\s]*)\}\}/g)].map((m) => m[1]);
  const unknown = [...new Set(tokens)].filter((k) => !TOKEN_KEYS.includes(k));
  t('every {{planting.*}} token in the blocks is one fill-bodies fills (an unknown one makes it refuse the body)', tokens.length > 0 && unknown.length === 0, `tokens ${[...new Set(tokens)].join(', ')}; unknown ${unknown.join(', ') || 'none'}`);
  t('all three blocks are there', NAMES.every((n) => (templateBlock(templateText, n) || []).length > 0), '');
  const g = (gate || []).join('\n');
  for (const [what, needle] of [
    ['the loud sentence of stand-alone mode, word for word', '**"Stand-alone mode: my garden\'s MCP is not answering. My seals are checked; I write nothing until it answers."**'],
    ['a failed integrity line always stops', '**A failed integrity line always stops.** Stand-alone mode is never a way past one.'],
    ['nothing is written in stand-alone mode', 'Write nothing: no memory, no file, no seal, no commit.'],
    ['the seal is the kin\'s own, and the one named exception stays the gardener\'s', '**One named exception, the gardener\'s (2026-10-24):**'],
    ['no commit until the gardener says kin may', '**Commit nothing, until the gardener says kin may.**'],
    ['the wake against the garden\'s own keys, never the published ones', '(`--keys pot --pot <pot>`): anything but `pot-ok` stops.'],
  ])
    t(`the gate keeps ${what}`, g.includes(needle), g.includes(needle) ? '' : 'missing');
  const lists = JSON.parse(read(WORDS_FILE));
  // fill-bodies' own rule: whole-word, case-insensitive, a space matches a run of whitespace (C2 stale words; C5 the rehearsal's words, in a garden that is not one)
  const whole = (w) => new RegExp(`(?<![\\w-])${w.trim().split(/\s+/).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+')}(?![\\w-])`, 'i');
  const hits = [...(lists['stale-words'] || []), ...(lists['lab-words'] || [])].filter((w) => whole(w).test(blocks));
  t("no block says a word a planting makes stale, or one only a rehearsal may carry (fill-bodies --check would refuse the guardian's body)", (lists['stale-words'] || []).length > 0 && hits.length === 0, `hit: ${hits.join(', ') || 'none'}`);
  t('the renewal offer never types the gardener\'s consent', (templateBlock(templateText, 'the-renewal-of-the-list') || []).join('\n').includes('You never type his consent.'), '');
  return out;
}

const rbText = read(RUNBOOK);
const tpText = read(TEMPLATE);
let bad = 0;
const run = (label, rows, expectRed = false) => {
  for (const [name, ok, detail] of rows) {
    const shown = expectRed ? (ok ? 'MISSED' : 'CAUGHT') : ok ? 'PASS' : 'FAIL';
    if (expectRed ? ok : !ok) bad++;
    if (!expectRed || !ok) console.log(`  [${shown}] ${label}${name}${detail ? ` — ${detail}` : ''}`);
  }
};
run('', cases(rbText, tpText));

if (!process.env.GUARDIAN_GATE_RUNBOOK && !process.env.GUARDIAN_GATE_TEMPLATE) {
  console.log('the mutants: each copy edited alone, and the equality must go red');
  const muts = [
    ['the template softens "stops" to "pauses"', rbText, tpText.replace('**A failed integrity line always stops.**', '**A failed integrity line pauses.**')],
    ['the runbook moves alone (the loud sentence reworded)', rbText.replace("My seals are checked; I write nothing until it answers.", "My seals are checked; I write little until it answers."), tpText],
    ['the template names a token fill-bodies does not know', rbText, tpText.replace('{{planting.garden-name}}', '{{planting.garden-title}}')],
    ['a block outside the runbook\'s says a stale word (only the stale-word row can see it)', rbText, tpText.replace('the file landed, and its seal is stale or missing.', 'the file landed, and its seal is pending.')],
    ['the renewal offer types the consent for him', rbText, tpText.replace('You never type his consent.', 'You type his consent.')],
    ['the template drops the commit rule', rbText, tpText.replace('**Commit nothing, until the gardener says kin may.**', '**Commit as you see fit.**')],
  ];
  let n = 0;
  for (const [name, r, tp] of muts) {
    const red = cases(r, tp).some(([, ok]) => !ok);
    n += red ? 1 : 0;
    if (!red) bad++;
    console.log(`  [${red ? 'CAUGHT' : 'MISSED'}] ${name}`);
  }
  console.log(`${n}/${muts.length} mutants caught`);
}
console.log(bad ? `\n${bad} not as it should be` : '\nall hold');
process.exit(bad ? 1 : 0);
