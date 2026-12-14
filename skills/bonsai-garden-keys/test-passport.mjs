// ---
// id: 01M6XP2MFN8DJCG9FE5Z372RPW
// title: The passport's reader watched to fail: every refusal of T1, the salts of T12, another tool's passport (T15) and the exit's residence (P1), each planted alone
// type: script
// tended-by: baisai
// created: 2026-11-08
// updated: 2026-11-08
// ---
//
// test-passport.mjs — spec-passport.md 0.2.2 §8 and Mori-shin's build order of 2026-11-08, batch 1 (the reader and its fixtures):
//
//   PP0   the reader exists and says what it exports
//   PP1   every passport the fixtures say is good reads clean; the reader sorts its items by their `format`
//   PP2   every other fixture, one fault planted alone before the signatures, is refused under exactly the reasons the fixture states
//   PP3   a signature not yet made is `pending`, and says whose
//   PP4   a signature that does not hold says whose, and names no one else
//   PP5   P1, the exit's `residence` is read and signed: a changed byte after the signatures fails BOTH signers, each by name
//   PP6   T1, a name or a ULID anywhere in the vouch, wherever it sits
//   PP7   T15, a statement the reader does not know is carried untouched and counts for nothing
//   PP8   T15, a passport of another version is refused as `format`, and nothing in it is read
//   PP9   T15, a passport written by hand in another language (Python, its own canonical form, its own keys) reads clean; one changed byte is refused
//   PP10  the fixtures are the standard: the same bytes every run, a JSON file for a reader that is not JavaScript, a fault in every one that wants one
//   PP11  T12, the reader recomputes no salt and reads no identity hash (grepped), and its verdict is a function of the passport alone
//   PP12  one reader of the rows: the passport reader takes its entity rows from lib/attestation.mjs and keeps no copy of them
//   PP13  the rows are exported from the master and the emitted reader still equals the master
//   PP14  T15, a file with its keys in another order and pretty-printed reads as the same file written plain: the reader reads values, not bytes
//   PP15  the reader never says a statement is accepted: problems and `pending`, and no field or export called ok, accepted, valid ...
//   PP16  spec 0.2.3, the exit's origin form reads clean; the vouch without the root, and the root without the vouch, are `exit-half-form`
//   PP17  S1 (Mori-shin, 09.11.26), the reader says positively which signatures held (`held`, a list of { item, by }), and only those: a signature not judged because its key is no key,
//         a role that signed twice, a signature over other bytes, a row for another fingerprint, a row that is not there: none of them is listed. Absence of a problem is not evidence.
//
//   node skills/bonsai-garden-keys/test-passport.mjs [--only PP2,PP5]
//   PASSPORT_TEST_SKILLS=<a skills dir> node …   the same rows against another copy of the skills (red first: main's; the mutants)

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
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
const [P, perr] = await load('lib/passport.mjs');
const [A, aerr] = await load('lib/attestation.mjs');
const F = await import(pathToFileURL(path.join(KEYS, 'fixtures-passport.mjs')).href);

const rows = [];
const t = (name, fn) => rows.push({ name, fn });
const reasons = (ps) => [...new Set(ps.map((p) => p.reason))].sort();
const say = (ps) =>
  ps
    .map((p) => `${p.reason}: ${p.detail}`)
    .join(' | ')
    .slice(0, 260) || 'none';
const clone = F.clone;
const needP = (fn) => () => (P ? fn() : [false, `no lib/passport.mjs in this copy (${perr})`]);
const read = (pp) => {
  try {
    return P.passportProblems(pp);
  } catch (e) {
    return [{ reason: 'threw', detail: e.message }];
  }
};
const all = F.fixtures();
const byName = new Map(all.map((f) => [f.name, f]));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

t('PP0-the-reader-exists-and-says-what-it-exports', needP(() => {
  const want = ['passportProblems', 'readPassport', 'appendStatement', 'vouchHash', 'exitHash', 'entryHash', 'statementBytes', 'R', 'FORMATS'];
  const missing = want.filter((k) => !(k in P));
  return [missing.length === 0, missing.length ? `missing ${missing.join(', ')}` : `exports ${Object.keys(P).join(', ')}`];
}));

t('PP1-every-good-passport-reads-clean-and-its-items-are-sorted-by-format', needP(() => {
  const good = all.filter((f) => f.want.length === 0);
  const bad = good.map((f) => [f.name, read(f.passport)]).filter(([, ps]) => ps.length);
  if (bad.length) return [false, bad.map(([n, ps]) => `${n}: ${say(ps)}`).join(' || ').slice(0, 500)];
  const r = P.readPassport(byName.get('ok-with-an-entry-of-a-host-key').passport);
  const r2 = P.readPassport(byName.get('ok-the-certificate-rides-in-the-list').passport);
  const sorted = r.vouches.length === 1 && r.exits.length === 1 && r.entries.length === 1 && r.carried.length === 0 && r2.certificates.length === 1;
  return [sorted && good.length >= 9, `${good.length} good passports clean; vouches ${r.vouches.length}, exits ${r.exits.length}, entries ${r.entries.length}, certificates ${r2.certificates.length}`];
}));

t('PP2-every-planted-fault-is-refused-under-exactly-the-reasons-its-fixture-states', needP(() => {
  const faulty = all.filter((f) => f.want.length > 0);
  const bad = [];
  for (const f of faulty) {
    const got = reasons(read(f.passport));
    if (!same(got, [...new Set(f.want)].sort())) bad.push(`${f.name}: wanted ${[...new Set(f.want)].sort().join('+')}, got ${got.join('+') || 'nothing'}`);
  }
  return [bad.length === 0 && faulty.length >= 60, bad.join(' | ').slice(0, 900) || `${faulty.length} faults, each seen under its own reasons`];
}));

t('PP3-a-signature-not-yet-made-is-pending-and-says-whose', needP(() => {
  const one = (name, who, other) => {
    const ps = read(byName.get(name).passport).filter((p) => p.reason === 'pending');
    return ps.length === 1 && ps[0].detail.includes(who) && !ps[0].detail.includes(other);
  };
  const both = read(byName.get('exit-both-signatures-missing').passport).filter((p) => p.reason === 'pending');
  const ok =
    one('exit-kin-signature-missing', 'kin', 'gardener') &&
    one('exit-gardener-signature-missing', 'gardener', 'kin') &&
    one('entry-kin-signature-missing', 'kin', 'gardener') &&
    one('entry-gardener-signature-missing', 'gardener', 'kin') &&
    both.length === 2 && both.some((p) => p.detail.includes('kin') && !p.detail.includes('gardener')) && both.some((p) => p.detail.includes('gardener') && !p.detail.includes('kin')) &&
    read(byName.get('vouch-unsigned').passport).some((p) => p.reason === 'pending' && p.detail.includes('root'));
  return [ok, ok ? 'the vouch, the exit and the entry each say whose signature is owed' : say(read(byName.get('exit-both-signatures-missing').passport))];
}));

t('PP4-a-signature-that-does-not-hold-says-whose-and-names-no-one-else', needP(() => {
  const named = {
    'vouch-signed-under-another-key': 'root',
    'vouch-signature-names-another-fingerprint': 'root',
    'exit-kin-signature-under-the-gardeners-key': 'kin',
    'exit-gardener-signature-under-the-kins-key': 'gardener',
    'exit-signature-names-another-fingerprint': 'kin',
    'exit-residence-differs-for-the-kin': 'kin',
    'exit-residence-differs-for-the-gardener': 'gardener',
    'entry-kin-signature-under-the-old-key': 'kin',
  };
  const bad = [];
  for (const [name, who] of Object.entries(named)) {
    const ps = read(byName.get(name).passport).filter((p) => p.reason === 'signature');
    const others = ['root', 'kin', 'gardener'].filter((r) => r !== who);
    if (ps.length !== 1 || !ps[0].detail.includes(`the ${who}`) || others.some((o) => ps[0].detail.includes(`the ${o}`))) bad.push(`${name}: ${say(ps)}`);
  }
  return [bad.length === 0, bad.join(' | ').slice(0, 500) || `${Object.keys(named).length} faults, each naming exactly its signer`];
}));

t('PP5-P1-residence-is-read-and-signed-a-changed-byte-fails-both-signers-by-name', needP(() => {
  const bad = [];
  for (const [from, to] of [['both', 'moves'], ['moves', 'both']]) {
    const pp = clone(F.good((s) => (s.residence = from)));
    if (read(pp).length) bad.push(`${from}: the good one does not read clean`);
    pp.certificates[1].statement.residence = to; // a byte of the statement changed after both signatures
    const ps = read(pp);
    const sig = ps.filter((p) => p.reason === 'signature');
    if (!(reasons(ps).join() === 'signature' && sig.length === 2 && sig.some((p) => p.detail.includes('the kin')) && sig.some((p) => p.detail.includes('the gardener')))) bad.push(`${from}→${to}: ${say(ps)}`);
  }
  for (const v of [undefined, '', 'Both', 'moves ', 'both,moves', 1, ['both'], 'moves\n']) {
    const pp = F.good((s) => (v === undefined ? delete s.residence : (s.residence = v)));
    if (!same(reasons(read(pp)), ['shape'])) bad.push(`residence ${JSON.stringify(v)}: ${say(read(pp))}`);
  }
  return [bad.length === 0, bad.join(' | ').slice(0, 500) || 'both and moves read; eight other values are shape; a changed byte fails kin and gardener'];
}));

t('PP6-a-name-or-a-ulid-in-the-vouch-wherever-it-sits', needP(() => {
  const ULID = '01M6XP2MFN8DJCG9FE5Z372RPW';
  const names = {
    'a name at the root of the body': (b) => (b.name = 'the garden'),
    'a name in the garden': (b) => (b.garden.name = 'the garden'),
    'a slug in the kin': (b) => (b.kin.slug = 'kin-a'),
    'a name in the gardener': (b) => (b.gardener.name = 'someone'),
  };
  const ulids = {
    'a ULID as a field of the garden': (b) => (b.garden.id = ULID),
    'a ULID as the custody tier': (b) => (b['custody-tier'] = ULID),
    'a ULID inside a longer string': (b) => (b.note = `see ${ULID} for the day`),
    'a ULID as the date': (b) => (b.date = ULID),
  };
  const bad = [];
  for (const [what, edit] of Object.entries(names)) {
    const got = reasons(read(F.passport([F.vouch(edit)])));
    if (!same(got, ['names-in-body'])) bad.push(`${what}: ${got.join('+') || 'nothing'}`);
  }
  for (const [what, edit] of Object.entries(ulids)) {
    const got = reasons(read(F.passport([F.vouch(edit)])));
    if (!got.includes('ulid-in-body')) bad.push(`${what}: ${got.join('+') || 'nothing'}`);
  }
  return [bad.length === 0, bad.join(' | ').slice(0, 500) || '4 names and 4 ULIDs, each refused'];
}));

t('PP7-T15-a-statement-the-reader-does-not-know-is-carried-untouched-and-counts-for-nothing', needP(() => {
  const unknown = [
    { statement: { format: 'bonsai-garden-future/3', z: 1, a: [true, 'x', { q: 1, b: 2 }], m: { y: 2, b: 1 }, ü: 'ö' }, signatures: [{ by: 'someone', signature: '!' }] },
    { statement: { format: 'bonsai-garden-exit/2', kin: 'is not read here', residence: 'neither' }, signatures: [] },
    { format: 'bonsai-garden-vouch/2', body: { newer: true, order: [3, 2, 1] }, signature: 'x' },
  ];
  const v = F.vouch();
  const x = F.exit(v);
  const known = [v, x];
  const withUnknown = F.passport([unknown[0], v, unknown[1], x, unknown[2]]);
  const plain = F.passport(known);
  const bad = [];
  if (!same(read(withUnknown), read(plain)) || read(withUnknown).length) bad.push(`the verdict moved: ${say(read(withUnknown))}`);
  const r = P.readPassport(withUnknown);
  if (!(r.carried.length === 3 && r.vouches.length === 1 && r.exits.length === 1 && r.entries.length === 0)) bad.push(`counted: carried ${r.carried.length}, vouches ${r.vouches.length}, exits ${r.exits.length}`);
  // a lone exit/2 satisfies nothing an exit/1 would: no exit, no vouch
  const lone = P.readPassport(F.passport([unknown[1]]));
  if (lone.exits.length || lone.vouches.length || lone.carried.length !== 1) bad.push('an exit/2 was counted as an exit');
  // a re-seal rewrites the file: the new statement goes last, every unknown item stays where it was, byte for byte
  const before = JSON.stringify(withUnknown);
  const e = F.entry(x);
  const next = P.appendStatement(withUnknown, e);
  if (JSON.stringify(withUnknown) !== before) bad.push('appendStatement changed its input');
  const at = (i) => JSON.stringify(next.certificates[i]);
  if (!(next.certificates.length === 6 && at(0) === JSON.stringify(unknown[0]) && at(2) === JSON.stringify(unknown[1]) && at(4) === JSON.stringify(unknown[2]) && at(5) === JSON.stringify(e))) bad.push('an unknown item moved or changed through the append');
  if (read(next).length) bad.push(`the passport after the append does not read clean: ${say(read(next))}`);
  const back = JSON.parse(JSON.stringify(next, null, 2));
  if (!same(back.certificates[0], unknown[0])) bad.push('an unknown item did not survive a write and a read');
  return [bad.length === 0, bad.join(' | ').slice(0, 500) || 'three unknown items: verdict unmoved, counted for nothing, carried through an append and a rewrite untouched'];
}));

t('PP8-T15-a-passport-of-another-version-is-refused-as-format-and-nothing-in-it-is-read', needP(() => {
  const p2 = { ...F.good(), format: 'bonsai-garden-passport/2' };
  const ps = read(p2);
  const r = P.readPassport(p2);
  const none = r.vouches.length + r.exits.length + r.entries.length + r.certificates.length + r.carried.length === 0;
  const others = ['bonsai-garden-passport/0', 'bonsai-garden-passport', 'bonsai-garden-passport/1 ', 'Bonsai-Garden-Passport/1', 42, null].map((f) => reasons(read({ ...F.good(), format: f })).join());
  return [same(reasons(ps), ['format']) && none && others.every((o) => o === 'format'), `/2: ${say(ps)}; read nothing: ${none}; six other spellings: ${others.join(' ')}`];
}));

t('PP9-T15-a-passport-written-by-hand-in-another-language-reads-clean-and-one-changed-byte-is-refused', needP(() => {
  const py = path.join(KEYS, 'test-passport-handwritten.py');
  if (!fs.existsSync(py)) return [false, 'no test-passport-handwritten.py in this copy'];
  // -B only: -I would hide the user's site-packages, where the `cryptography` package that signs for this file may live
  const run = (args, input) => spawnSync('python3', ['-B', py, ...args], { encoding: 'utf8', input });
  const keys = run(['keys']);
  if (keys.status !== 0) return [false, `python could not make its keys (needs the cryptography package): ${(keys.stderr || '').split('\n').slice(-2).join(' ').slice(0, 200)}`];
  const k = JSON.parse(keys.stdout);
  // the ids are the garden's alphabet, which only core has: the two kanji its fingerprint renders, then two more
  const ids = {};
  for (const [role, fp] of Object.entries(k.fingerprints)) ids[role] = F.idOf(fp, role.length);
  const built = run(['build'], JSON.stringify({ ids }));
  if (built.status !== 0) return [false, `python could not build the passport: ${(built.stderr || '').split('\n').slice(-2).join(' ').slice(0, 200)}`];
  const pp = JSON.parse(built.stdout);
  const clean = read(pp);
  const bad = [];
  if (clean.length) bad.push(`taken as core's own: no; ${say(clean)}`);
  // written the other way on purpose: pretty-printed, and every object's keys in the reverse of the order they were made in
  if (!(built.stdout.split('\n').length > 40 && Object.keys(pp)[0] === 'slug' && Object.keys(pp.certificates[1].statement)[0] === 'vouch' && Object.keys(pp.certificates[1].statement).at(-1) === 'date')) bad.push('the python file is not pretty-printed with its keys in reverse alphabetical order');
  const r = P.readPassport(pp);
  if (!(r.vouches.length === 1 && r.exits.length === 1 && r.entries.length === 1)) bad.push('the vouch, the exit and the entry were not found');
  // the three hashes agree across the two languages
  const hashes = JSON.parse(run(['hashes'], built.stdout).stdout || '{}');
  const core = { vouch: P.vouchHash(r.vouches[0].value), exit: P.exitHash(r.exits[0].value), entry: P.entryHash(r.entries[0].value) };
  for (const k of ['vouch', 'exit', 'entry']) if (hashes[k] !== core[k]) bad.push(`the ${k} hash differs: python ${hashes[k]?.slice(0, 12)}, core ${core[k].slice(0, 12)}`);
  // one changed byte, anywhere a signature covers, is refused
  const flips = [
    ['the exit date', (q) => (q.certificates[1].statement.date = '2026-11-09')],
    ['the destination name', (q) => (q.certificates[1].statement.to.name = 'kobuN')],
    ['the vouch date', (q) => (q.certificates[0].body.date = '2026-11-09')],
    ['the residence', (q) => (q.certificates[1].statement.residence = 'moves')],
    ['the entry date', (q) => (q.certificates[2].statement.date = '2026-11-10')],
    ['the entry host namespace', (q) => (q.certificates[2].statement.host.namespace = '木水庭')],
  ];
  for (const [what, edit] of flips) {
    const q = clone(pp);
    edit(q);
    if (read(q).length === 0) bad.push(`${what} changed and the passport still reads clean`);
  }
  // a float is no canonical form: 2.0 in the file reads as 2 here, so a signature made over the bytes "2.0" does not hold, and nothing is read clean
  const fl = run(['build-float'], JSON.stringify({ ids }));
  const flat = fl.status === 0 ? read(JSON.parse(fl.stdout)) : [];
  if (fl.status !== 0 || !reasons(flat).includes('signature')) bad.push(`a fp-attests written 2.0 was not refused as a signature: ${fl.status === 0 ? say(flat) : 'python failed'}`);
  return [bad.length === 0, bad.join(' | ').slice(0, 500) || 'python wrote a vouch, an exit and an entry, pretty-printed with the keys in reverse alphabetical order, with its own canonical form and its own keys: core reads it clean; six changed bytes, each refused; a 2.0 refused; the three hashes agree'];
}));

t('PP10-the-fixtures-are-the-standard-the-same-bytes-every-run-and-a-json-file-for-another-reader', () => {
  const a = JSON.stringify(F.fixtures());
  const b = JSON.stringify(F.fixtures());
  const names = all.map((f) => f.name);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'passport-fixtures-'));
  const out = path.join(tmp, 'fixtures.json');
  const r = spawnSync(process.execPath, [path.join(KEYS, 'fixtures-passport.mjs'), '--write', out], { encoding: 'utf8' });
  let parsed = null;
  try {
    parsed = JSON.parse(fs.readFileSync(out, 'utf8'));
  } catch {
    /* reported below */
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  const ok = a === b && new Set(names).size === names.length && r.status === 0 && parsed && JSON.stringify(parsed.fixtures) === a && Object.keys(parsed.keys || {}).length >= 6 && Array.isArray(parsed.later) && parsed.later.length === F.laterRows().length;
  const nothing = all.filter((f) => f.want.length === 0 && !f.name.startsWith('ok-'));
  return [ok && nothing.length === 0, `${all.length} fixtures, ${new Set(names).size} names; same twice: ${a === b}; the JSON file round-trips: ${!!parsed && JSON.stringify(parsed.fixtures) === a}; unnamed goods: ${nothing.length}`];
});

t('PP11-T12-the-reader-recomputes-no-salt-and-reads-no-identity-hash-and-its-verdict-is-a-function-of-the-passport-alone', needP(() => {
  const file = path.join(KEYS, 'lib', 'passport.mjs');
  const src = fs.readFileSync(file, 'utf8');
  const code = src.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const forbidden = [/salt/i, /hkdf/i, /scrypt/i, /derive/i, /identity[-_ ]?hash/i, /signData\b/, /keyOf\b/, /process\.env/, /\bfetch\b/, /XMLHttpRequest/];
  const found = forbidden.filter((re) => re.test(code)).map(String);
  const imports = [...code.matchAll(/^import\s[^;]*?from\s+'([^']+)'/gm)].map((m) => m[1]).sort();
  const allowed = ['./attestation.mjs', 'node:crypto'];
  const strays = imports.filter((i) => !allowed.includes(i));
  // a verdict of the passport alone: an extra argument that looks like a home, open or keyed, moves nothing
  const pp = byName.get('ok-with-an-entry-of-a-host-key').passport;
  const bad = byName.get('exit-kin-signature-under-the-gardeners-key').passport;
  const homes = [undefined, { salt: 'ab'.repeat(32) }, { garden: { 'salt-secret': true }, identity: 'x' }];
  const verdicts = homes.map((h) => JSON.stringify([P.passportProblems(pp, h), P.passportProblems(bad, h)]));
  const alone = new Set(verdicts).size === 1 && P.passportProblems.length <= 1;
  return [!found.length && !strays.length && alone, `forbidden words found: ${found.join(' ') || 'none'}; imports ${imports.join(', ')}${strays.length ? ` (strays: ${strays.join(', ')})` : ''}; the verdict ignores a home: ${alone}`];
}));

t('PP12-one-reader-of-the-rows-the-passport-reader-takes-the-entity-rows-from-the-master-and-keeps-no-copy', needP(() => {
  const src = fs.readFileSync(path.join(KEYS, 'lib', 'passport.mjs'), 'utf8');
  const master = fs.readFileSync(path.join(KEYS, 'lib', 'attestation.mjs'), 'utf8');
  const taken = ['entityRows', 'keyProblems', 'exactProblems', 'twiceProblems', 'namesIn', 'isNamespace', 'isTier', 'keyHolds'];
  const uses = taken.filter((n) => new RegExp(`\\b${n}\\b`).test(src.replace(/\/\/[^\n]*/g, '')));
  // the words of the master's rows live in the master only: a copy would carry them
  const phrases = ['is not its key', 'is not 32 bytes of base64', 'is not 1 or 2', 'is not four kanji', 'carry one public key', 'does not have'];
  const copied = phrases.filter((p) => src.includes(p) && master.includes(p));
  return [uses.length === taken.length && copied.length === 0, `takes ${uses.length} of ${taken.length} from the master; phrases copied: ${copied.join(' | ') || 'none'}`];
}));

t('PP13-the-rows-are-exported-from-the-master-and-the-emitted-reader-still-equals-the-master', () => {
  if (!A) return [false, `no lib/attestation.mjs (${aerr})`];
  const want = ['entityRows', 'keyProblems', 'exactProblems', 'twiceProblems', 'namesIn', 'isNamespace', 'isTier', 'keyHolds'];
  const missing = want.filter((k) => typeof A[k] !== 'function');
  const e = spawnSync(process.execPath, [path.join(KEYS, 'lib', 'emit-reader.mjs'), '--check'], { encoding: 'utf8' });
  return [missing.length === 0 && e.status === 0, `master lacks ${missing.join(', ') || 'nothing'}; emit-reader --check: ${(e.stdout || e.stderr).trim().slice(0, 160)}`];
});

t('PP14-T15-a-file-with-its-keys-in-another-order-and-pretty-printed-reads-as-the-same-file-written-plain', needP(() => {
  // the signatures cover the canonical form, so the order of the keys and the blanks of a file are nobody's business: every fixture, good or
  // faulty, is written the other way (keys reversed at every depth, four-space indent) and read again, and the answer must not move
  const flip = (v) => (Array.isArray(v) ? v.map(flip) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).reverse().map((k) => [k, flip(v[k])])) : v);
  const bad = [];
  let moved = 0;
  for (const f of all) {
    const text = JSON.stringify(flip(f.passport), null, 4);
    if (!Object.keys(f.passport).length || !text.includes('\n')) continue;
    const got = reasons(read(JSON.parse(text)));
    const was = reasons(read(f.passport));
    if (JSON.stringify(Object.keys(JSON.parse(text))) !== JSON.stringify(Object.keys(f.passport).reverse())) moved++;
    if (!same(got, was)) bad.push(`${f.name}: ${was.join('+') || 'clean'} became ${got.join('+') || 'clean'}`);
  }
  return [bad.length === 0 && moved === 0, bad.join(' | ').slice(0, 500) || `${all.length} fixtures, each written with its keys reversed and four-space blanks: the same answer`];
}));

t('PP15-the-reader-says-no-statement-is-accepted-only-problems-and-pending', needP(() => {
  // `pending` is the reader's word for "not yet", never a pass: no field and no export says a statement is ok, accepted, valid or trusted
  const word = /^(ok|accepted?|admitted|approved|valid|verified|trusted|good|pass(ed)?|is[A-Z]\w*)$/;
  const walk = (v, at, out) => {
    if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${at}[${i}]`, out));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) (word.test(k) && out.push(`${at}.${k}`), walk(x, `${at}.${k}`, out));
    return out;
  };
  const found = [];
  for (const f of all) found.push(...walk(P.readPassport(f.passport), f.name, []).slice(0, 2));
  const exported = Object.keys(P).filter((k) => /^(ok|accept|admit|approve|valid|verif|trust|is[A-Z])/.test(k));
  const pending = P.readPassport(byName.get('exit-both-signatures-missing').passport);
  const stillListed = pending.exits.length === 1 && pending.problems.filter((p) => p.reason === 'pending').length === 2;
  return [found.length === 0 && exported.length === 0 && stillListed, `fields of that kind: ${found.slice(0, 4).join(', ') || 'none'}; exports of that kind: ${exported.join(', ') || 'none'}; a pending exit is listed with two pending problems: ${stillListed}`];
}));

t('PP16-spec-0.2.3-the-origin-form-of-the-exit-reads-clean-and-one-half-of-it-is-exit-half-form-both-ways-round', needP(() => {
  const bad = [];
  const o = byName.get('ok-origin-form-exit').passport;
  const r = P.readPassport(o);
  const x = o.certificates[0].statement;
  if (!('vouch' in x === false && 'root-fingerprint' in x.from === false && 'namespace' in x.from)) bad.push('the origin-form fixture is not in the origin form');
  if (read(o).length || r.exits.length !== 1 || r.vouches.length !== 0) bad.push(`the origin form does not read clean: ${say(read(o))}`);
  // it is still signed: a changed byte is refused by both signers, and the origin form is no way round the signatures
  const q = clone(o);
  q.certificates[0].statement.date = '2026-11-09';
  const sig = read(q).filter((p) => p.reason === 'signature');
  if (sig.length !== 2) bad.push(`a changed byte in an origin-form exit failed ${sig.length} signatures, not 2`);
  // the namespace stays a claim: any three kanji read, and nothing is compared with it
  if (read(F.origin((s) => (s.from.namespace = '花月庭'))).length) bad.push('the origin form checked its namespace against something');
  // the half forms, each alone: the reason is exit-half-form, and it says which half is there
  const a = read(byName.get('exit-half-form-a-vouch-without-the-root').passport);
  const b = read(byName.get('exit-half-form-the-root-without-a-vouch').passport);
  if (!same(reasons(a), ['exit-half-form']) || !a[0].detail.includes('a vouch but no from.root-fingerprint')) bad.push(`a vouch without the root: ${say(a)}`);
  if (!same(reasons(b), ['exit-half-form']) || !b[0].detail.includes('from.root-fingerprint but no vouch')) bad.push(`the root without a vouch: ${say(b)}`);
  // the reader knows no relay, no pin and no published key: what anchors an origin-form exit waits for the host (batch 2), planted now as words
  const later = F.laterRows();
  const waits = later.length === 2 && later.every((l) => l.since === '0.2.3' && l.batch === 2 && typeof l.words === 'string' && read(l.passport).length === 0);
  if (!waits) bad.push('the two rows that wait for the host are not planted, or their passport does not read clean');
  if (!same(read(F.origin()), read(F.origin(), { relay: 'answer', pin: 'x', published: ['y'] }))) bad.push('the reader looked at a second argument');
  return [bad.length === 0, bad.join(' | ').slice(0, 500) || 'the origin form reads clean and signed; each half alone is exit-half-form and says which; the namespace is a claim; two host rows planted as words'];
}));

t('PP17-S1-the-reader-lists-the-signatures-that-held-and-only-those-and-the-absence-of-a-problem-is-not-evidence', needP(() => {
  // items: 0 the vouch, 1 the exit, 2 the entry. Every signature below is made over the real bytes with a real key unless the case says otherwise, so ONE thing is wrong in each.
  const K = F.KEYS;
  const v = F.vouch();
  const listOf = (pp) => {
    try {
      const h = P.readPassport(pp).held;
      return Array.isArray(h) && h.every((x) => x && typeof x.item === 'number' && typeof x.by === 'string') ? h.map((x) => `${x.item}:${x.by}`).sort() : null;
    } catch {
      return null;
    }
  };
  const bad = [];
  const want = (what, pp, expect) => {
    const got = listOf(pp);
    if (!same(got, [...expect].sort())) bad.push(`${what}: wanted ${expect.join(' ') || 'none'}, got ${got ? got.join(' ') || 'none' : 'no list'}`);
  };
  const x = F.exit(v);
  const all5 = ['0:root', '1:kin', '1:gardener', '2:kin', '2:gardener'];
  want('a good passport: every signature held', F.passport([v, x, F.entry(x)]), all5);
  want('the gardener has not signed the exit: the kin alone is listed', F.passport([v, F.exit(v, undefined, { skip: ['gardener'] })]), ['0:root', '1:kin']);
  want('the kin signed under the gardener\'s key: the kin is not listed', F.passport([v, F.exit(v, undefined, { kin: K.GARDENER })]), ['0:root', '1:gardener']);
  want('a byte changed after signing: neither custody is listed', F.passport([v, F.exit(v, undefined, { signed: { ...F.exitStatement(v), date: '2026-11-09' } })]), ['0:root']);
  want('the vouch signed under another key: the root is not listed', F.passport([F.vouch(undefined, { with: K.OTHER }), x]), ['1:kin', '1:gardener']);
  want('a signature row naming another fingerprint is not listed', F.passport([v, x, F.entry(x, undefined, { fp: { kin: K.OTHER.fingerprint } })]), ['0:root', '1:kin', '1:gardener', '2:gardener']);
  // the S1 case: the reader raises no problem for a role whose key is no key (a shape fault on the key says so, with no `by`), and the signatures were made over the real bytes
  want('both keys of the entry are no keys: nothing of the entry is listed', F.passport([v, x, F.entry(x, (s) => ((s.kin['public-key'] = 'AAAA'), (s.gardener['public-key'] = 'BBBB')))]), ['0:root', '1:kin', '1:gardener']);
  want('the kin\'s key is no key: the gardener alone is listed', F.passport([v, x, F.entry(x, (s) => (s.kin['public-key'] = 'AAAA'))]), ['0:root', '1:kin', '1:gardener', '2:gardener']);
  want('the gardener\'s key is no key: the kin alone is listed', F.passport([v, x, F.entry(x, (s) => (s.gardener['public-key'] = 'AAAA'))]), ['0:root', '1:kin', '1:gardener', '2:kin']);
  want('the vouch\'s root key is no key: the root is not listed', F.passport([F.vouch((b) => (b.garden['root-public-key'] = 'AAAA')), x]), ['1:kin', '1:gardener']);
  // a role that signs twice is `signature-role`, and is not listed at all (neither of its rows is evidence of one signature)
  const twice = F.entry(x);
  twice.signatures.push(structuredClone(twice.signatures[0]));
  want('the kin signs the entry twice: the kin is not listed, the gardener is', F.passport([v, x, twice]), ['0:root', '1:kin', '1:gardener', '2:gardener']);
  // the list is a list of facts: no other field, and nothing in it for an item the reader does not read
  const odd = F.passport([v, x, { statement: { format: 'bonsai-garden-future/3', z: 1 }, signatures: [] }]);
  want('an unknown statement is carried and lists nothing', odd, ['0:root', '1:kin', '1:gardener']);
  // a signature problem says whose it is (`by`) and in which item: a screen says "the kin's signature failed" from it; no host reads the absence of it as a signature
  const bent = P.readPassport(F.passport([v, F.exit(v, undefined, { kin: K.GARDENER })])).problems.filter((p) => p.reason === 'signature');
  if (bent.length !== 1 || bent[0].by !== 'kin' || bent[0].item !== 1) bad.push(`a bent signature's problem does not say whose and where: ${JSON.stringify(bent.map((p) => [p.by, p.item]))}`);
  const shape = listOf(F.passport([v, x]));
  const rows = (shape ?? []).length === 3 && P.readPassport(F.passport([v, x])).held.every((h) => Object.keys(h).sort().join() === 'by,item');
  if (!rows) bad.push('a held row carries a field beside item and by');
  return [bad.length === 0, bad.join(' | ').slice(0, 700) || 'the list holds exactly the signatures that verified: unusable keys, a signature twice, bent bytes, another fingerprint, a missing row: none listed'];
}));

// ── run ────────────────────────────────────────────────────────────────────────────────────────────────────────────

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
