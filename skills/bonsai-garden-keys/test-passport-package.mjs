// ---
// id: 01M6YQCJCJ2DEMA0YYQVQ71AHE
// title: What the package builder makes of a passport, red first: the vouch instead of the list, nothing in the origin form, the reader's refusals
// type: script
// tended-by: baisai
// created: 2026-11-09
// updated: 2026-11-09
// ---
//
// test-passport-package.mjs — spec-passport.md 0.2.3 §5.1, §5.2, §7, T2, T16 (its last sentence), and Mori-shin's P14, batch 5 of her build order (2026-11-08):
// the PLANNER the package builder asks (lib/passport-package.mjs). Its builder half, the rows that build a package and open it, is the core-plugin's
// test_passport_package.py. The wants are in fixtures-passport-package.mjs, typed from the spec, never taken from the planner.
//
//   PK0  the planner exists and says what it exports
//   PK1  each named passport is planned as its want says: ok, travels, form, which vouch, the reasons it is refused under
//   PK2  §5.1 "a package builder refuses a passport the reader refuses": every fixture of batch 1 is planned ok exactly when the reader takes it, and the problems are
//        the reader's own, verbatim (the same function, not a copy)
//   PK3  the vouch's bytes: that item alone, JSON.stringify(item, null, 2) and a newline; it reads as a vouch; its hash is the one the exit names
//   PK4  T2  a list of one: the text holds the vouch's three keys (the root's, the kin's, the gardener's) and nothing else: no other key, no slug, no ULID, no count
//   PK5  the input is a contract: no slug asked is a thrown TypeError; a passport that is another kin's is refused `slug`
//   PK6  the planner is pure: the passport is not changed, the same input gives the same answer, the answer is plain data
//   PK7  the planner's source holds no clock, no file, no network, no environment and no child process; its imports are the reader and the host's `endedExits`, and it calls the latter
//   PK8  the decisions the spec leaves open are stated in the fixtures and each has at least one row (Mori-shin: wrong, or red ok)
//   PK9  M1  an exit a valid end note ends is not open (the host's own `endedExits`, called, not read twice); one a note does not end still is; the planner says which it counts
//   PK10 M3  the slug a body took at its host: the passport that says it is planned, the one that still says the home slug is `slug`
//
//   node skills/bonsai-garden-keys/test-passport-package.mjs [--only PK2,PK4]
//   PASSPORT_TEST_SKILLS=<a skills dir> node …   the same rows against another copy of the skills (red first; the mutants)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILLS = process.env.PASSPORT_TEST_SKILLS ? path.resolve(process.env.PASSPORT_TEST_SKILLS) : path.dirname(HERE);
const KEYS = path.join(SKILLS, 'bonsai-garden-keys');
const argv = process.argv.slice(2);
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;
const load = async (rel) => {
  try {
    return [await import(pathToFileURL(path.join(KEYS, rel)).href), null];
  } catch (e) {
    return [null, e.message.split('\n')[0]];
  }
};
const [M, merr] = await load('lib/passport-package.mjs');
const [P] = await load('lib/passport.mjs');
const F = await import(pathToFileURL(path.join(KEYS, 'fixtures-passport.mjs')).href);
const V = await import(pathToFileURL(path.join(KEYS, 'fixtures-passport-package.mjs')).href);

const rows = [];
const t = (name, fn) => rows.push({ name, fn });
const reasons = (ps) => [...new Set((ps ?? []).map((p) => p.reason))].sort();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const plan = (passport, slug = passport.slug) => M.packagePlan(passport, { slug });
// the slug a builder asks with is a real body's; a fixture whose passport has no slug of its own (batch 1's slug-missing rows) is asked as the fixtures' body (found at green)
const asked = (passport) => (typeof passport?.slug === 'string' && passport.slug !== '' ? passport.slug : SLUG);
const SLUG = 'kin-a';
const named = V.variants(SLUG);
const deepFreeze = (o) => {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const k of Object.keys(o)) deepFreeze(o[k]);
  }
  return o;
};

t('PK0 the planner exists and exports packagePlan', () => [typeof M?.packagePlan === 'function', merr ?? `exports: ${Object.keys(M ?? {}).join(', ') || 'none'}`]);

t('PK1 each named passport is planned as its want says', () => {
  const bad = [];
  for (const v of named) {
    const p = plan(v.passport, v.asks ?? SLUG);
    const w = v.want;
    const why = [];
    if (p.ok !== w.ok) why.push(`ok ${p.ok}, want ${w.ok}`);
    if (w.ok) {
      if (p.travels !== w.travels) why.push(`travels ${p.travels}, want ${w.travels}`);
      if ((p.form ?? null) !== w.form) why.push(`form ${p.form}, want ${w.form}`);
      if (w.vouch === null && (p.vouch !== null || p.vouchText !== null || p.vouchHash !== null)) why.push('a vouch where none should ride');
      if (w.vouch !== null && !same(p.vouch, v.vouchItem)) why.push('the vouch is not the one the open exit names');
      if (!w.travels && (p.vouch || p.vouchText)) why.push('a vouch where nothing travels');
      if (w.ended !== undefined && (p.ended ?? []).length !== w.ended) why.push(`ended ${(p.ended ?? []).length}, want ${w.ended}`);
      if (w.ended > 0 && w.travels === false && (p.exit ?? []).length) why.push('an ended exit is still named open');
    } else {
      const got = reasons(p.problems);
      if (!same(got, [...w.reasons].sort())) why.push(`reasons ${got.join(',') || 'none'}, want ${w.reasons.join(',')}`);
      if (p.travels !== null || p.form !== null || p.vouch !== null || p.vouchText !== null || p.vouchHash !== null || (p.exit ?? []).length || (p.ended ?? []).length) why.push('a refused answer decides something else (travels, form, vouch, exit, ended)');
    }
    if (why.length) bad.push(`${v.name}: ${why.join('; ')}`);
  }
  return [bad.length === 0 && named.length >= 29, bad.join(' | ').slice(0, 900) || `${named.length} named passports planned as wanted`]; // 29 is the number observed (Mori-shin's second read): a variant dropped quietly turns this red
});

t('PK2 a passport the reader refuses is refused, with the reader\'s own problems; one it takes is planned ok', () => {
  const list = F.fixtures();
  const bad = [];
  let taken = 0;
  for (const f of list) {
    const r = P.readPassport(f.passport).problems;
    const p = plan(f.passport, asked(f.passport));
    const readerSays = r.length === 0;
    if (readerSays) taken++;
    if (p.ok !== readerSays) bad.push(`${f.name}: planner ok ${p.ok}, reader ok ${readerSays}`);
    else if (!readerSays && !same(p.problems.filter((x) => x.reason !== 'slug' && x.reason !== 'ambiguous'), r)) bad.push(`${f.name}: the planner's problems are not the reader's`);
  }
  return [bad.length === 0 && list.length >= 126 && taken >= 14, // the floors ARE the observed numbers (Mori-shin's S1): 126 fixtures, 14 taken. A floor below what is true cannot see a quiet shrink (the reader could stop taking four and this stays green); a fixture added asks a human to move the number
     bad.slice(0, 6).join(' | ').slice(0, 900) || `${list.length} fixtures: ${taken} taken, ${list.length - taken} refused, each as the reader says`];
});

t('PK3 the vouch\'s bytes are that item alone, read as a vouch, and its hash is the one the exit names', () => {
  const bad = [];
  let n = 0;
  for (const v of named.filter((x) => x.want.ok && x.want.vouch !== null)) {
    n++;
    const p = plan(v.passport, v.asks ?? SLUG);
    const want = `${JSON.stringify(v.vouchItem, null, 2)}\n`;
    if (p.vouchText !== want) bad.push(`${v.name}: vouchText is not JSON.stringify(item, null, 2) and a newline`);
    let parsed = null;
    try {
      parsed = JSON.parse(p.vouchText ?? 'null');
    } catch {
      bad.push(`${v.name}: vouchText is not JSON`);
    }
    if (parsed) {
      if (P.vouchProblems(parsed).length) bad.push(`${v.name}: the text does not read as a vouch`);
      const h = P.vouchHash(parsed);
      const opens = P.readPassport(v.passport).exits.map((e) => e.value.statement.vouch);
      if (p.vouchHash !== h || !opens.includes(h)) bad.push(`${v.name}: the hash is not the one an exit names`);
    }
  }
  return [bad.length === 0 && n >= 10, bad.join(' | ').slice(0, 700) || `${n} vouch texts`];
});

t('PK4 T2 a list of one: the vouch\'s text holds its three keys and nothing else', () => {
  const allow = [F.ROOT, F.KIN, F.GARDENER];
  const others = [F.OTHER, F.HOST_ROOT, F.HOST_KIN, F.HOST_GARDENER];
  const bad = [];
  let n = 0;
  for (const v of named.filter((x) => x.want.ok && x.want.vouch !== null)) {
    n++;
    const text = plan(v.passport, v.asks ?? SLUG).vouchText ?? '';
    const o = (() => {
      try {
        return JSON.parse(text);
      } catch {
        return null;
      }
    })();
    if (!o) {
      bad.push(`${v.name}: no vouch text`);
      continue;
    }
    if (!same(Object.keys(o).sort(), ['body', 'format', 'signature'])) bad.push(`${v.name}: top-level keys ${Object.keys(o)}`);
    if (!same(Object.keys(o.body ?? {}).sort(), ['custody-tier', 'date', 'garden', 'gardener', 'kin', 'lab-preview'])) bad.push(`${v.name}: body keys ${Object.keys(o.body ?? {})}`);
    const fps = new Set(text.match(/[0-9a-f]{32}/g) ?? []);
    // a key is 32 bytes: 43 base64 characters and one `=`, alone; a signature is 64 bytes (86 and `==`) and its tail is no key (found at green: the first regex counted it as a fourth key)
    const keys = new Set(text.match(/(?<![A-Za-z0-9+/])[A-Za-z0-9+/]{43}=(?!=)/g) ?? []);
    for (const k of allow) if (!fps.has(k.fingerprint) || !keys.has(k.b64)) bad.push(`${v.name}: a key of the vouch is missing`);
    for (const k of others) if (text.includes(k.fingerprint) || text.includes(k.b64)) bad.push(`${v.name}: a key that is not the vouch's rides in it`);
    if (fps.size !== 3 || keys.size !== 3) bad.push(`${v.name}: ${fps.size} fingerprints and ${keys.size} keys, want 3 and 3`);
    if (/kin-a|gardener-a|kin-b|gardener-b/.test(text)) bad.push(`${v.name}: a slug rides in the vouch`);
    if (/\b[0-9A-HJKMNP-TV-Z]{26}\b/.test(text)) bad.push(`${v.name}: a ULID rides in the vouch`);
    if (Object.keys(o.body?.garden ?? {}).sort().join() !== 'namespace,root-fingerprint,root-public-key') bad.push(`${v.name}: the garden's name or day rides`);
  }
  return [bad.length === 0 && n >= 10, bad.join(' | ').slice(0, 900) || `${n} vouch texts: three keys each, no other key, no slug, no ULID`];
});

t('PK5 no slug asked is a thrown TypeError; another kin\'s passport is refused `slug`', () => {
  const g = F.good();
  let threw = 0;
  for (const bad of [undefined, null, '', 7, {}]) {
    try {
      M.packagePlan(g, bad === undefined ? {} : { slug: bad });
    } catch (e) {
      if (e instanceof TypeError) threw++;
    }
  }
  try {
    M.packagePlan(g);
  } catch (e) {
    if (e instanceof TypeError) threw++;
  }
  const other = M.packagePlan(g, { slug: 'kin-b' });
  return [threw === 6 && other.ok === false && reasons(other.problems).includes('slug'), `${threw} of 6 malformed asks threw a TypeError; another kin's passport: ok ${other.ok}, ${reasons(other.problems).join(',') || 'no reason'}`];
});

t('PK6 the planner is pure: the passport is not changed, the same input gives the same answer, the answer is plain data', () => {
  const bad = [];
  for (const v of named) {
    const frozen = deepFreeze(JSON.parse(JSON.stringify(v.passport)));
    let a, b;
    try {
      a = M.packagePlan(frozen, { slug: v.asks ?? SLUG });
      b = M.packagePlan(frozen, { slug: v.asks ?? SLUG });
    } catch (e) {
      bad.push(`${v.name}: threw ${e.message.split('\n')[0]} on a frozen passport`);
      continue;
    }
    if (!same(a, b)) bad.push(`${v.name}: two answers differ`);
    if (!same(a, JSON.parse(JSON.stringify(a)))) bad.push(`${v.name}: the answer is not plain data`);
  }
  return [bad.length === 0, bad.join(' | ').slice(0, 600) || 'frozen in, same out, plain data'];
});

t('PK7 the planner\'s source holds no clock, no file, no network, no environment, no child process; it imports the reader and the host\'s endedExits, and calls the latter', () => {
  const file = path.join(KEYS, 'lib', 'passport-package.mjs');
  if (!fs.existsSync(file)) return [false, 'no planner'];
  const src = fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .filter((l) => !l.trim().startsWith('//'))
    .join('\n');
  const forbidden = [/\bDate\b/, /\bperformance\b/, /\bfetch\b/, /\bprocess\b/, /\brequire\b/, /node:(fs|net|dns|http|https|child_process|os|path)/, /\bsetTimeout\b/, /\bMath\.random\b/, /\bcrypto\.random/];
  const hits = forbidden.filter((r) => r.test(src)).map(String);
  const imports = [...src.matchAll(/^\s*import\s[^;]*?from\s+['"]([^'"]+)['"]/gm)].map((m) => m[1]);
  // M1: the reader (batch 1) and the host's `endedExits` (batch 2): both are other batches' functions, and the planner keeps no second reading of either
  const allowed = ['./passport.mjs', './passport-host.mjs'];
  const calls = /\bendedExits\s*\(/.test(src) && /import\s*\{[^}]*\bendedExits\b[^}]*\}\s*from\s*['"]\.\/passport-host\.mjs['"]/.test(src);
  const ok = hits.length === 0 && imports.every((i) => allowed.includes(i)) && imports.includes('./passport.mjs') && calls;
  return [ok, `forbidden: ${hits.join(', ') || 'none'}; imports: ${imports.join(', ') || 'none'}; endedExits imported from the host and called: ${calls}`];
});

t('PK8 the decisions are stated and each has a row', () => {
  const decided = named.filter((v) => v.decision);
  const byDecision = [1, 2, 3, 4].map((d) => decided.filter((v) => v.decision === d).length);
  return [byDecision.every((n) => n >= 1) && decided.length >= 8, `rows per decision 1..4: ${byDecision.join(', ')}`];
});

t('PK9 M1 an exit a valid end note ends is not open; the hashes the planner calls open are the reader\'s exits less the ones the host\'s endedExits ends', async () => {
  const [H] = await load('lib/passport-host.mjs');
  if (typeof H?.endedExits !== 'function') return [false, 'no endedExits in the host'];
  const bad = [];
  let n = 0;
  const all = [...named.map((v) => ({ name: v.name, passport: v.passport, slug: v.asks ?? SLUG })), ...F.fixtures().map((f) => ({ name: f.name, passport: f.passport, slug: asked(f.passport) }))];
  for (const v of all) {
    const p = plan(v.passport, v.slug);
    if (!p.ok) continue;
    n++;
    const ended = new Set(H.endedExits(v.passport).ended.map((e) => e.exit));
    const reads = P.readPassport(v.passport).exits.map((e) => P.exitHash(e.value));
    for (const h of p.exit ?? []) {
      if (ended.has(h)) bad.push(`${v.name}: ${h.slice(0, 12)} is ended and is named open`);
      if (!reads.includes(h)) bad.push(`${v.name}: ${h.slice(0, 12)} is no exit of the passport`);
    }
    if (!same([...(p.ended ?? [])].sort(), [...ended].sort())) bad.push(`${v.name}: the planner counts ${(p.ended ?? []).length} ended, the host ${ended.size}`);
  }
  const m1 = named.filter((v) => v.m === 1);
  // the floors ARE the observed numbers (Mori-shin's S1): 155 examined, 38 planned ok, 11 M1 rows; one fewer of any is a shrink this row must see
  return [bad.length === 0 && all.length >= 155 && n >= 38 && m1.length >= 11, bad.slice(0, 5).join(' | ').slice(0, 900) || `${n} of ${all.length} passports planned ok: open and ended agree with the host; ${m1.length} M1 rows`];
});

t('PK10 M3 the slug a body took at its host is the passport\'s slug; the home slug in the host\'s passport is `slug`', () => {
  const m3 = named.filter((v) => v.m === 3);
  const good = m3.find((v) => v.name === 'host-slug');
  const stale = m3.find((v) => v.name === 'host-slug-the-passport-still-says-the-home-slug');
  if (!good || !stale) return [false, 'the two rows are not there'];
  const a = plan(good.passport, good.asks);
  const b = plan(stale.passport, stale.asks);
  const exitKin = P.readPassport(good.passport).exits[0]?.value?.statement?.kin?.slug;
  return [a.ok === true && a.travels === true && good.asks !== exitKin && b.ok === false && reasons(b.problems).join() === 'slug', `host-slug ok ${a.ok}; the exit\'s kin is ${exitKin}, the body ${good.asks}; the stale passport ok ${b.ok} ${reasons(b.problems).join(',')}`];
});

let failed = 0,
  ran = 0;
for (const r of rows) {
  if (only && !only.some((o) => r.name.startsWith(o))) continue;
  ran++;
  let ok = false,
    why = '';
  try {
    [ok, why] = await r.fn();
  } catch (e) {
    why = `threw: ${e.message.split('\n')[0]}`;
  }
  console.log(`${ok === true ? 'PASS' : 'FAIL'}  ${r.name}  — ${why}`);
  if (ok !== true) failed++;
}
console.log(`\n${ran - failed}/${ran} passed${failed ? ` — ${failed} FAILED` : ''}`);
process.exit(failed ? 1 : 0);
