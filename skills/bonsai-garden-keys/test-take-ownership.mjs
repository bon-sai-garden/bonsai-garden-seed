// ---
// id: 01MB1ESBGPREP8Z3RP871JVV2M
// title: seal-staged --take-ownership, tested: a kin's own seal replaces the custodian's, and each refusal watched to fail
// type: script
// tended-by: baisai
// created: 2026-12-29
// updated: 2026-12-29
// ---
//
// test-take-ownership.mjs: a kin's body is sealed by the garden's guardian as custodian until the kin re-seals it as owner. `seal-staged --take-ownership` is
// that re-seal, on committed files too. One scratch garden (test-support.mjs, throwaway salts) is seeded once; every row works on its own copy of the pot. With
// --mutants the same rows run again, each against a scratch copy of the program with ONE refusal taken out, and the row it names must go red.
//
//   node skills/bonsai-garden-keys/test-take-ownership.mjs [--mutants | --list | --anchors]

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { newUlid } from '../bonsai-garden-sign/lib/ulid-rule.mjs';
import { makeWorld, PASS, pp } from './test-support.mjs';

const args = process.argv.slice(2);
if (args.length > 1 || (args[0] && !['--mutants', '--list', '--anchors'].includes(args[0]))) {
  console.error(`unknown argument: ${args.join(' ')}; known: --mutants | --list | --anchors`);
  process.exit(2);
}
const HERE = path.dirname(fileURLToPath(import.meta.url));
const FILES = { keys: 'bin/keys.mjs', rules: 'lib/take-ownership.mjs', garden: 'lib/garden.mjs' };
const SRC = Object.fromEntries(Object.entries(FILES).map(([k, f]) => [k, fs.readFileSync(path.join(HERE, f), 'utf8')]));

// a SKILL.md carries no id; every other document does, a fresh one
const md = (head) => `---\n${head.startsWith('name:') ? '' : `id: ${newUlid()}\n`}${head}\n---\n\nwords\n`;
const BODY = {
  'agents/kiko/SKILL.md': md('name: kiko\ndescription: x\nversion: 1.0.0'),
  'agents/kiko/references/identity.md': md('title: who\ntended-by: kiko'),
  'agents/kiko/references/about-me.md': md('title: me\ntended-by: kiko'),
  'agents/kiko/assets/mark.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>\n',
  'agents/kiko/LICENSING.md': md('title: which licence\ntended-by: kiko'),
  'home/kiko/plain.txt': 'a line\n',
};
const OTHER = {
  'agents/kiko/references/shared.md': md('title: shared\ntended-by: workshop'),
  'agents/kiko/references/by-ana.md': md('title: hers\ntended-by: ana'),
  'agents/kiko/references/two.md': md('title: two\ntended-by: kiko\nauthor: ana'),
  'agents/kiko/identity/bunshin-attestation.md': md('title: the parent\ntended-by: kiko'),
  'agents/kiko/LICENSE': 'the licence\n',
  'agents/kiko/references/plain.md': md('title: says nothing of a tender'),
  'agents/kiko/assets/hers.svg': '<!-- tended-by: ana -->\n<svg xmlns="http://www.w3.org/2000/svg"/>\n',
  'agents/bonsai-shin/references/credits-kiko.md': md('title: elsewhere\ntended-by: kiko'),
  'home/kiko/letter.md': md('title: a letter\ntype: letter'),
  'loose.txt': 'nobody says whose\n',
};
const MINE = Object.keys(BODY);

let W, BASE;
const git = (p, ...a) => W.sh('git', ['-C', p, ...a]);
const side = (rel) => path.join(path.dirname(rel), `.${path.basename(rel)}.bonsaisig`);
const sealOf = (p, rel) => JSON.parse(fs.readFileSync(path.join(p, side(rel)), 'utf8'));
const seal = (p, as, paths, extra = []) => W.run(['seal-staged', ...extra, '--pot', p, '--as', as, ...W.B, '--', ...paths], { input: pp(PASS) });
const take = (p, as, ...paths) => seal(p, as, paths, ['--take-ownership']);
const put = (p, rel, text) => {
  fs.mkdirSync(path.dirname(path.join(p, rel)), { recursive: true });
  fs.writeFileSync(path.join(p, rel), text);
};
const must = (r, what) => {
  if (r.code !== 0) throw new Error(`${what}: ${r.code} ${(r.stdout + r.stderr).trim().split('\n').slice(-2).join(' | ')}`);
};
/** Every sidecar in the pot, as one hash: "nothing written" is asked of the whole pot, not of the file named. */
const seals = (p) => {
  const h = crypto.createHash('sha256');
  for (const e of fs.readdirSync(p, { recursive: true }).map(String).filter((x) => x.endsWith('.bonsaisig') && !x.startsWith('.git/')).sort())
    h.update(e).update(fs.readFileSync(path.join(p, e)));
  return h.digest('hex') + git(p, 'diff', '--cached', '--name-only').stdout;
};

async function setUp() {
  W = await makeWorld({ policy: 'refuse', label: 'take-ownership' });
  BASE = W.newPot('base');
  await W.seedPot(BASE, { attest: true });
  const all = { ...BODY, ...OTHER };
  // the first commit holds other bytes, so no file is "created" when the guardian seals it: a file that credits no one is then held, not owned
  for (const [rel, text] of Object.entries(all)) put(BASE, rel, `${text}\n`);
  git(BASE, 'add', '-A');
  must(git(BASE, 'commit', '-q', '--no-verify', '-m', 'the arc'), 'the first commit');
  for (const [rel, text] of Object.entries(all)) put(BASE, rel, text);
  git(BASE, 'add', '-A');
  must(seal(BASE, 'bonsai-shin', Object.keys(all)), "the guardian's seals");
  must(git(BASE, 'commit', '-q', '--no-verify', '-m', 'the guardian seals'), 'the second commit');
  for (const rel of Object.keys(all)) {
    const s = sealOf(BASE, rel);
    if (s.signer !== 'bonsai-shin' || s.role !== 'custodian') throw new Error(`the setup is wrong: ${rel} is ${s.signer}/${s.role}`);
  }
}
let n = 0;
const pot = () => {
  const p = path.join(W.dir, `p${++n}`);
  fs.cpSync(BASE, p, { recursive: true });
  return p;
};
/** git no longer holds `rel` or its seal, and the seal is gone: the next seal counts as the first. */
const forget = (p, rel) => {
  git(p, 'rm', '-q', '--cached', '--', rel, side(rel));
  git(p, 'commit', '-q', '--no-verify', '-m', 'forgotten');
  fs.rmSync(path.join(p, side(rel)));
  git(p, 'add', '--', rel);
};
const withoutKiko = (p, f) => {
  const file = path.join(p, 'agents/registry.json');
  const was = fs.readFileSync(file, 'utf8');
  const reg = JSON.parse(was);
  fs.writeFileSync(file, JSON.stringify({ ...reg, agents: reg.agents.filter((a) => a.slug !== 'kiko') }));
  f();
  fs.writeFileSync(file, was);
};
/** `rel`, named together with a good file, is refused for the reason given, and neither is sealed. */
const refused = (rel, why, { as = 'kiko', before = () => {}, shown = false } = {}) => () => {
  const p = pot();
  before(p);
  const was = seals(p);
  const r = take(p, as, 'agents/kiko/references/about-me.md', rel);
  // one refusal, the named file's: the good file beside it is not refused, only left as it was
  return [r.code === 2 && r.stdout.split('REFUSED ').length === 2 && r.stdout.includes(`REFUSED ${shown ? '' : `${rel}: `}`) && why.test(r.stdout) && seals(p) === was, `${r.code}: ${r.stdout.trim().split('\n').slice(0, 2).join(' | ').slice(0, 220)}`];
};

const ROWS = {
  O1: ["the committed body gets the owner's seals, keeps its ids, passes the gate and commits", () => {
    const p = pot();
    const ids = MINE.map((x) => sealOf(p, x).id);
    const r = take(p, 'kiko', ...MINE);
    const now = MINE.map((x) => sealOf(p, x));
    const c = W.run(['seal-staged', '--check', '--pot', p]);
    const commit = git(p, 'commit', '-q', '-m', 'mine');
    const left = git(p, 'status', '--short').stdout.trim();
    return [
      r.code === 0 && now.every((s, i) => s.signer === 'kiko' && s.role === 'owner' && s.id === ids[i]) && /bonsai-shin held it as custodian until now/.test(r.stdout) && c.code === 0 && commit.code === 0 && !left,
      `take ${r.code}, ${now.map((s) => `${s.signer}/${s.role}`).join(' ')}, check ${c.code}, commit ${commit.code}, left: ${left || 'nothing'}`,
    ];
  }],
  O2: ['a second run keeps what is already theirs', () => {
    const p = pot();
    must(take(p, 'kiko', ...MINE), 'the first run');
    const was = seals(p);
    const r = take(p, 'kiko', ...MINE);
    return [r.code === 0 && seals(p) === was && r.stdout.includes(`0 sealed · ${MINE.length} kept`), `${r.code}: ${r.stdout.trim().split('\n').pop()}`];
  }],
  O3: ['without the switch nothing changed: a committed file is refused, and a staged one keeps the custodian', () => {
    const p = pot();
    const was = seals(p);
    const a = seal(p, 'kiko', [MINE[0]]);
    const refusedClean = a.code === 2 && /not staged/.test(a.stdout) && seals(p) === was;
    git(p, 'reset', '-q', '--soft', 'HEAD~1');
    const b = seal(p, 'kiko', [MINE[0]]);
    return [refusedClean && b.code === 0 && /kept/.test(b.stdout) && sealOf(p, MINE[0]).signer === 'bonsai-shin', `${a.code}, then ${b.code}: ${b.stdout.trim().split('\n')[0]}`];
  }],
  O4: ["another kin asks for kiko's file, though the header is silent", () => {
    const p = pot();
    const was = seals(p);
    const r = take(p, 'ana', 'agents/kiko/assets/mark.svg');
    return [r.code === 2 && /lies in kiko's folder/.test(r.stdout) && seals(p) === was, `${r.code}: ${r.stdout.trim().split('\n')[0]}`];
  }],
  O5: ["a file in another kin's folder, though it credits the asker", refused('agents/bonsai-shin/references/credits-kiko.md', /lies in bonsai-shin's folder/)],
  O6: ['a file that credits someone else', refused('agents/kiko/references/by-ana.md', /credits ana, not kiko/)],
  O7: ['a shared garden document', refused('agents/kiko/references/shared.md', /credits workshop, not kiko/)],
  O8: ['a header with two owners', refused('agents/kiko/references/two.md', /names two owners/)],
  O9: ["a parent's attestation", refused('agents/kiko/identity/bunshin-attestation.md', /the parent's word/)],
  O10: ['a licence text', refused('agents/kiko/LICENSE', /the licence's own words/)],
  O11: ['a letter with no receiver', refused('home/kiko/letter.md', /credits no one/)],
  O12: ['a file outside every folder that credits no one', refused('loose.txt', /credits no one/)],
  O13: ['changed on disk since git took it', refused(MINE[3], /not the bytes git holds/, { before: (p) => fs.appendFileSync(path.join(p, MINE[3]), 'x') })],
  O14: ['changed and staged since the custodian sealed it', refused(MINE[3], /does not hold/, { before: (p) => { fs.appendFileSync(path.join(p, MINE[3]), 'x'); git(p, 'add', '--', MINE[3]); } })],
  O15: ['no seal at all', refused(MINE[3], /does not hold/, { before: (p) => fs.rmSync(path.join(p, side(MINE[3]))) })],
  O16: ["another's owner seal", refused(MINE[3], /ana sealed it as owner/, { before: (p) => {
    // ana seals the same bytes as owner, as a first seal did before the folder was asked: the registry does not name kiko for that moment
    forget(p, MINE[3]);
    withoutKiko(p, () => must(seal(p, 'ana', [MINE[3]]), "ana's seal"));
    if (sealOf(p, MINE[3]).role !== 'owner') throw new Error('the setup is wrong: ana does not own it');
  } })],
  O17: ['a file git does not hold', refused('home/kiko/new.txt', /git does not hold it/, { before: (p) => put(p, 'home/kiko/new.txt', 'new\n') })],
  O19: ['a header that is not clear is not "nobody"', async () => {
    const { headerProblem } = await import(`${path.join(W.core, 'skills/bonsai-garden-keys/lib/take-ownership.mjs')}?${++n}`);
    const h = (...l) => Buffer.from(`---\n${l.join('\n')}\n---\nwords\n`);
    const unclear = {
      'never closed': Buffer.from('---\ntended-by: ana\nwords\n'),
      'not at the top': Buffer.from('\n---\ntended-by: ana\n---\n'),
      twice: h('tended-by: ana', 'tended-by: kiko'),
      'twice, once in capitals': h('tended-by: kiko', 'Tended-By: ana'),
      underscore: h('tended_by: ana'),
      'a list': h('tended-by: [kiko, ana]'),
      'on the next line': h('tended-by:', '  - ana'),
      quoted: h('"tended-by": ana'),
      'no name in Latin letters': h('tended-by: 守身'),
      'an empty tended-by': h('tended-by:'),
      'a space before it': h(' tended-by: ana'),
      'an author no name comes from': h('author: 守身'),
      'an empty from': h('title: x', 'from:'),
      'authors, indented': h('  authors: ana'),
      'an unseen character': h('title: x', 'tended\u200b-by: ana'),
      'an author twice': h('author: ana', 'author: kiko'),
      'not UTF-8': Buffer.concat([Buffer.from('---\ntitle: '), Buffer.from([0xff, 0xfe]), Buffer.from('\n---\n')]),
    };
    const clear = { plain: h('title: x', 'tended-by: kiko'), commented: h('tended-by: "kiko" # me'), 'a list of authors': h('tended-by: kiko', 'authors:', '  - ana', '  - kiko'), silent: h('title: x'), 'no header': Buffer.from('words\n') };
    const passed = Object.keys(unclear).filter((k) => !headerProblem(unclear[k], 'agents/kiko/x.md', 'kiko'));
    const stopped = Object.keys(clear).filter((k) => headerProblem(clear[k], 'agents/kiko/x.md', 'kiko'));
    return [!passed.length && !stopped.length, `let by: ${passed.join(', ') || 'none'}; refused though clear: ${stopped.join(', ') || 'none'}`];
  }],
  O20: ['an unclear header stops the command', refused('agents/kiko/references/odd.md', /names `tended-by` twice/, { before: (p) => put(p, 'agents/kiko/references/odd.md', md('title: odd\ntended-by: ana\ntended-by: kiko')) || git(p, 'add', '-A') })],
  O21: ['a file type without a header that names another', refused('agents/kiko/assets/hers.svg', /names another/)],
  O22: ['a header that plainly says nothing, in their own folder, is theirs', () => {
    const p = pot();
    const r = take(p, 'kiko', 'agents/kiko/references/plain.md');
    return [r.code === 0 && sealOf(p, 'agents/kiko/references/plain.md').signer === 'kiko', `${r.code}`];
  }],
  O23: ['a folder on the way that is a link', refused(MINE[3], /assets is not a real file or folder/, { before: (p) => {
    fs.renameSync(path.join(p, 'agents/kiko/assets'), path.join(p, 'elsewhere'));
    fs.symlinkSync('../../elsewhere', path.join(p, 'agents/kiko/assets'));
  } })],
  O24: ['a file that is a link to the same bytes', refused(MINE[3], /not a real file or folder/, { before: (p) => {
    fs.renameSync(path.join(p, MINE[3]), path.join(p, 'same.svg'));
    fs.symlinkSync('../../../same.svg', path.join(p, MINE[3]));
  } })],
  O25: ['a seal that is a link', refused(MINE[3], /its seal is a link/, { before: (p) => {
    fs.renameSync(path.join(p, side(MINE[3])), path.join(p, 'seal.json'));
    fs.symlinkSync('../../../seal.json', path.join(p, side(MINE[3])));
  } })],
  O26: ['a seal on disk that git does not hold, though it verifies', refused(MINE[3], /not the one git holds/, { before: (p) => {
    const q = pot();
    fs.rmSync(path.join(q, side(MINE[3])));
    git(q, 'rm', '-q', '--cached', '--', side(MINE[3]));
    fs.appendFileSync(path.join(q, MINE[3]), ' ');
    git(q, 'add', '--', MINE[3]);
    git(q, 'commit', '-q', '--no-verify', '-m', 'other bytes');
    put(q, MINE[3], BODY[MINE[3]]);
    git(q, 'add', '--', MINE[3]);
    must(seal(q, 'ana', [MINE[3]]), "ana's seal as custodian");
    if (sealOf(q, MINE[3]).role !== 'custodian') throw new Error('the setup is wrong: ana owns it');
    fs.copyFileSync(path.join(q, side(MINE[3])), path.join(p, side(MINE[3])));
  } })],
  O27: ['a path that leaves the pot and comes back', refused('agents/kiko/../../../base/agents/kiko/assets/mark.svg', /outside this pot/, { as: 'kiko', shown: true })],
  O28: ['what they take is said before any key is asked for', () => {
    const p = pot();
    const was = seals(p);
    const r = W.run(['seal-staged', '--take-ownership', '--pot', p, '--as', 'kiko', ...W.B, '--', ...MINE], { input: pp('not the passphrase') });
    const lines = MINE.map((x) => `  take    ${x}  (held by bonsai-shin as custodian; blake2b512 ${sealOf(p, x)['file-hash'].slice(0, 16)})`);
    return [r.code !== 0 && lines.every((l) => r.stdout.includes(l)) && /Read each file first/.test(r.stdout) && seals(p) === was, `${r.code}: ${r.stdout.trim().split('\n')[0]}`];
  }],
  O29: ['their own owner seal, broken', refused(MINE[3], /does not hold/, { before: (p) => {
    must(take(p, 'kiko', MINE[3]), 'the first run');
    const s = sealOf(p, MINE[3]);
    put(p, side(MINE[3]), `${JSON.stringify({ ...s, timestamp: '2026-12-29T00:00:00Z' }, null, 2)}\n`);
    git(p, 'add', '-A');
  } })],
  O30: ['a seal covers the bytes that were read, or none is written', async () => {
    const G = await import(`${path.join(W.core, 'skills/bonsai-garden-keys/lib/garden.mjs')}?${++n}`);
    const p = pot();
    const was = seals(p);
    let said = '';
    try {
      G.sealWith('11'.repeat(32), 'fixture-salt', 'kiko', path.join(p, MINE[3]), { bytes: Buffer.from('what was read') });
    } catch (e) {
      said = e.message;
    }
    return [/not the bytes that were read/.test(said) && seals(p) === was, said || 'it sealed'];
  }],
  O31: ['a run that stopped between the seal and git finishes', () => {
    const p = pot();
    must(take(p, 'kiko', MINE[3]), 'the first run');
    git(p, 'reset', '-q');
    const r = take(p, 'kiko', ...MINE);
    const c = W.run(['seal-staged', '--check', '--pot', p]);
    return [r.code === 0 && r.stdout.includes(`${MINE.length - 1} sealed · 1 kept`) && c.code === 0 && !git(p, 'diff', '--name-only').stdout.trim(), `${r.code}, check ${c.code}: ${r.stdout.trim().split('\n').at(-2)}`];
  }],
  O32: ['the first seal of a file that credits nobody in another kin\'s folder is a custodian\'s, and theirs to take over', () => {
    const p = pot();
    put(p, 'agents/kiko/assets/new.svg', BODY[MINE[3]]);
    put(p, 'agents/shared/new.txt', 'the garden\'s\n');
    put(p, 'home/kiko/own.txt', 'hers\n');
    git(p, 'add', '-A');
    const a = seal(p, 'ana', ['agents/kiko/assets/new.svg', 'agents/shared/new.txt']);
    const roles = ['agents/kiko/assets/new.svg', 'agents/shared/new.txt'].map((x) => sealOf(p, x).role).join(' ');
    const own = seal(p, 'kiko', ['home/kiko/own.txt']);
    const b = take(p, 'kiko', 'agents/kiko/assets/new.svg');
    return [a.code === 0 && roles === 'custodian owner' && own.code === 0 && sealOf(p, 'home/kiko/own.txt').role === 'owner' && b.code === 0, `${a.code} ${roles}, own ${own.code}, taken ${b.code}`];
  }],
  O18: ['the switch beside --check', () => {
    const r = W.run(['seal-staged', '--check', '--take-ownership', '--pot', BASE]);
    return [r.code === 64 && /takes no --take-ownership/.test(r.stdout + r.stderr), `${r.code}`];
  }],
};

const MUTANTS = [
  ['the switch does nothing to a held seal', 'keys', 'if (taken ? taken.mine : potVerdict', 'if (potVerdict', ['O1']],
  ['the role is still the rule of a new seal', 'keys', "const role = ownPassport || taken ? 'owner'", "const role = ownPassport ? 'owner'", ['O1']],
  ['what is already theirs is sealed again', 'rules', 'if (seal.role === \'owner\' && seal.signer === slug) return { mine: true };', "if (seal.role === 'owner' && seal.signer === slug) return { from: slug, bytes, hash: seal['file-hash'] };", ['O2']],
  ['every run takes ownership', 'keys', "const take = !!f['take-ownership'];", 'const take = true;', ['O3']],
  ['whose folder it is is not asked', 'rules', 'if (folder && folder !== slug) return', 'if (false) return', ['O4', 'O5']],
  ['whom it credits is not asked', 'rules', 'if (who.size && !who.has(slug)) return', 'if (false) return', ['O6', 'O7']],
  ['two owners pass', 'rules', 'if (conflict) return', 'if (false) return', ['O8']],
  ['an attestation passes', 'rules', "if (/(?:^|\\/)identity\\/bunshin-attestation[^/]*\\.md$/i.test(rel)) return", 'if (false) return', ['O9']],
  ['a licence passes', 'rules', "if (['LICENSE', 'LICENSE-CC-BY-SA-4.0'].includes(path.basename(rel))) return", 'if (false) return', ['O10']],
  ['every file about licences is refused', 'rules', "if (['LICENSE', 'LICENSE-CC-BY-SA-4.0'].includes(path.basename(rel))) return", "if (/^LICENS/.test(path.basename(rel))) return", ['O1']],
  ['a letter without a receiver passes', 'rules', '(folder !== slug || isLetter(text, rel))', '(folder !== slug)', ['O11']],
  ['a file nobody claims passes', 'rules', '(folder !== slug || isLetter(text, rel))', '(isLetter(text, rel))', ['O12']],
  ['the disk is not compared with git', 'rules', "if (!held.mode.startsWith('100') || !fs.readFileSync(abs).equals(bytes)) return", 'if (false) return', ['O13']],
  ['a seal that does not hold passes', 'rules', "if (!ok || seal.format !== 'bonsaisig/2' || seal['file-hash'] !== hashOf(bytes))", "if (!seal.format)", ['O14', 'O29']],
  ["another's owner seal is replaced", 'rules', "if (seal.role !== 'custodian') return", 'if (false) return', ['O16']],
  ['a file git does not hold gives no reason', 'rules', "if (!held) return { why: 'git does not hold it;", "if (!held) return { why: 'no;", ['O17']],
  ['--check takes the switch', 'keys', "if (take) throw usage('seal-staged --check", "if (false) throw usage('seal-staged --check", ['O18']],
  // Mori-shin's first must: an unclear header
  ['an unclear header is not asked about', 'rules', 'if (unclear) return', 'if (false) return', ['O20', 'O21']],
  ['a header never closed is nobody', 'rules', 'if (!head) {', 'if (!head) {\n    return null;', ['O19']],
  ['two tenders pass', 'rules', 'if (says.length > 1) return', 'if (false) return', ['O20']],
  ['an odd form passes', 'rules', 'if (says.length && !PLAIN.test(says[0])) return', 'if (false) return', ['O19']],
  ['an unseen character passes', 'rules', 'if (head.some((l) => UNSEEN.test(', 'if ([].some((l) => UNSEEN.test(', ['O19']],
  ['two authors pass', 'rules', 'if (new Set(keys).size !== keys.length) return', 'if (false) return', ['O19']],
  ['bytes that are no text pass', 'rules', 'if (text === null) return', 'if (text === null) return null; if (false) return', ['O19']],
  ['a credit no name comes from is nobody', 'rules', 'if (mute !== undefined) return', 'if (false) return', ['O19']],
  // the first seal in another kin's folder
  ['the folder is not asked at a first seal', 'keys', "|| placed ? 'custodian'", "? 'custodian'", ['O32']],
  ['every folder counts as a kin\'s', 'rules', "|| !(reg?.agents ?? []).some((a) => a.slug === by)) return null;", ') return null;', ['O32']],
  // the second: one reading
  ['a seal covers whatever is there', 'garden', "if (bytes && obj['file-hash'] !==", "if (false && obj['file-hash'] !==", ['O30']],
  // the third: the seal git holds, and no link
  ['the seal is not compared with git', 'rules', 'if (!same) return', 'if (false) return', ['O26']],
  ['a link is followed', 'rules', 'if (link) return', 'if (false) return', ['O23', 'O24']],
  ['a linked seal is followed', 'rules', 'if (linkOnTheWay(pot, side)) return', 'if (false) return', ['O25']],
  ['where the path leads is not asked', 'keys', "rel = lex(pot).startsWith('..') ? lex(real) : lex(pot);", 'rel = path.relative(real, fs.realpathSync(cand));', ['O23', 'O24']],
  // the fourth, and the run that stops halfway
  ['what they take is not said', 'keys', "`  take    ${rel}  (held by", "`  take    (held by", ['O28']],
  ['their own seal is not seen before git is asked', 'rules', '{ mine: true }; // before', '{ mine: !!inIndex(pot, side)?.bytes.includes(seal.signature) }; // before', ['O31']],
];
const count = (file, from) => SRC[file].split(from).length - 1;
const badAnchors = MUTANTS.filter(([, file, from]) => count(file, from) !== 1).map(([name, file, from]) => `${name}: its anchor is in ${FILES[file]} ${count(file, from)} times`);

if (args[0] === '--list') {
  for (const [id, [name]] of Object.entries(ROWS)) console.log(`${id}  ${name}`);
  process.exit(0);
}
if (args[0] === '--anchors') {
  for (const b of badAnchors) console.log(`FAIL  ${b}`);
  console.log(badAnchors.length ? `${badAnchors.length} anchor(s) not found exactly once` : `all ${MUTANTS.length} anchors found exactly once`);
  process.exit(badAnchors.length ? 1 : 0);
}
let failed = 0;
const say = (ok, line) => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${line}`);
};
const row = async (id) => {
  try {
    return await ROWS[id][1]();
  } catch (e) {
    return [false, `threw: ${String(e.message).split('\n')[0]}`];
  }
};
await setUp();
for (const id of Object.keys(ROWS)) {
  const [ok, why] = await row(id);
  say(ok, `${id}  ${ROWS[id][0]}  (${why})`);
}
if (args[0] === '--mutants') {
  for (const b of badAnchors) say(false, b);
  if (failed) console.log('the rows must be green and the anchors found before a planted fault proves anything');
  else
    for (const [name, key, from, to, rows] of MUTANTS) {
      const file = path.join(W.core, 'skills', 'bonsai-garden-keys', FILES[key]);
      fs.writeFileSync(file, SRC[key].replace(from, () => to));
      const still = [];
      for (const id of rows) if ((await row(id))[0]) still.push(id);
      fs.writeFileSync(file, SRC[key]);
      say(!still.length, `planted: ${name}: ${rows.join(', ')} red${still.length ? `, but ${still.join(', ')} stayed green` : ''}`);
    }
}
console.log(`\n${failed ? `${failed} FAILED` : 'all passed'}   (scratch: ${W.dir})`);
process.exit(failed ? 1 : 0);
