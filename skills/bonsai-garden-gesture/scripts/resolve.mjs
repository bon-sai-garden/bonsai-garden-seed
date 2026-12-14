#!/usr/bin/env node
// ---
// id: 01M843XTRMDGCJC9W2YN42JAZW
// title: The default gesture, in JavaScript — the twin of resolve.py, for renderers and the browser
// type: script
// tended-by: baisai
// created: 2026-11-23
// updated: 2026-11-23
// copyright: © 2026 Bonsai Garden · bon-sai.garden
// ---
//
// resolve.mjs — the same three questions as resolve.py, answering the same resolve-cases.json:
//
//   allowed(name, own)        a name from the kin's own list, or a word of the default vocabulary
//                             (bounded, the gardener 2026-11-23); a variant suffix is read past
//   iconFor(name, kinMap)     the kin's pack, then the whole name, then each word (a leading 'the-'
//                             dropped), else the fallback; returns { icon, via }
//   swarmColour(colour)       the kin's colour, hue kept, saturation raised, lightness lifted to the
//                             minimum; no colour, the default
//
// In a browser, call useVocabulary(doc) with the parsed vocabulary.json first; under Node the file
// beside this skill is found by its marker. Names only: each renderer brings the icons.
//
//   node resolve.mjs <name> [--own a,b,c] [--colour '#rrggbb'] [--kin-map FILE] [--vocabulary FILE]
//   prints {"name","normal","allowed","icon","via","colour"}; exit 0 if allowed, 1 if not, 2 on misuse.

const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_LEN = 40;
const VARIANT = /-(?:a|b|r[0-9]*|v[0-9]+)$/;
const HEX = /^#([0-9a-fA-F]{6})$/;
const RGB = /^rgba?\( *([0-9]{1,3}) *, *([0-9]{1,3}) *, *([0-9]{1,3}) *(?:, *[0-9.]+ *)?\)$/;
const IS_NODE = typeof process !== 'undefined' && !!process.versions?.node;

let VOC = null;

// The format tag, and every part the three questions read: a map of name to name, a fallback
// name, a default #rrggbb and two finite numbers. A file missing any of them is broken, not empty.
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
function valid(doc) {
  if (!isObj(doc) || doc.format !== 'bonsai-gesture-vocabulary/1') return false;
  const { map, colour, fallback } = doc;
  if (!isObj(map) || !Object.entries(map).every(([k, v]) => typeof k === 'string' && typeof v === 'string'))
    return false;
  if (!wellFormed(fallback) || !isObj(colour)) return false;
  if (typeof colour.default !== 'string' || !HEX.test(colour.default)) return false;
  return [colour['min-lightness'], colour['saturation-gain']].every((v) => typeof v === 'number' && Number.isFinite(v));
}
function checkDoc(doc, where) {
  if (!valid(doc)) throw new Error(`${where}: not a whole bonsai-gesture-vocabulary/1 file`);
  return doc;
}

export function useVocabulary(doc) {
  VOC = doc ? checkDoc(doc, 'useVocabulary') : null;
}

async function nodeLoad(file) {
  const { readFileSync, existsSync } = await import('node:fs');
  const { dirname, join, resolve } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  if (file) return checkDoc(JSON.parse(readFileSync(file, 'utf8')), file);
  // Found by its marker (default/vocabulary.json), never by counting levels or by the cwd.
  let d = dirname(fileURLToPath(import.meta.url));
  for (;;) {
    const f = join(d, 'default', 'vocabulary.json');
    if (existsSync(f)) return checkDoc(JSON.parse(readFileSync(f, 'utf8')), f);
    const up = resolve(d, '..');
    if (up === d) throw new Error('no default/vocabulary.json above this script');
    d = up;
  }
}

// Loaded at import when it can be found; a copy of this file alone still imports, and takes
// --vocabulary or useVocabulary(doc).
if (IS_NODE) {
  try {
    VOC = await nodeLoad();
  } catch {
    VOC = null;
  }
}

export function vocabulary() {
  if (!VOC) throw new Error('no vocabulary: call useVocabulary(doc) first');
  return VOC;
}

export function wellFormed(name) {
  return typeof name === 'string' && name.length > 0 && name.length <= MAX_LEN && NAME.test(name);
}

export function normalise(name) {
  return wellFormed(name) ? name.replace(VARIANT, '') : null;
}

const ownSet = (own) =>
  new Set((Array.isArray(own) || own instanceof Set ? [...own] : []).map(normalise).filter(Boolean));

export function allowed(name, own = null) {
  const n = normalise(name);
  if (n === null) return false;
  return ownSet(own).has(n) || Object.hasOwn(vocabulary().map, n);
}

function cleanMap(kinMap) {
  if (!kinMap || typeof kinMap !== 'object' || Array.isArray(kinMap)) return new Map();
  // A pack's keys are base names (no variant suffix); any other entry is dropped, not guessed at.
  return new Map(Object.entries(kinMap).filter(([k, v]) => wellFormed(k) && normalise(k) === k && wellFormed(v)));
}

export function iconFor(name, kinMap = null) {
  const voc = vocabulary();
  const core = voc.map;
  const kin = cleanMap(kinMap);
  const has = (k) => Object.hasOwn(core, k);
  const n = normalise(name);
  if (n !== null) {
    if (kin.has(n)) return { icon: kin.get(n), via: 'kin' };
    if (has(n)) return { icon: core[n], via: 'name' };
    for (const w of n.replace(/^the-/, '').split('-')) {
      if (kin.has(w)) return { icon: kin.get(w), via: 'kin' };
      if (has(w)) return { icon: core[w], via: 'word' };
    }
  }
  return { icon: voc.fallback, via: 'fallback' };
}

function rgbOf(colour) {
  if (typeof colour !== 'string') return null;
  const s = colour; // never trimmed: the twins would trim different characters
  let m = HEX.exec(s);
  if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  m = RGB.exec(s);
  if (m) {
    const c = m.slice(1, 4).map(Number);
    if (c.every((v) => v >= 0 && v <= 255)) return c;
  }
  return null;
}

// Python's float modulo by 1 (JS % keeps the dividend's sign; ((x % 1) + 1) % 1 loses low bits).
const mod1 = (x) => {
  const m = x % 1;
  return m < 0 ? m + 1 : m;
};

// HLS exactly as Python's colorsys computes it, so the twins round the same way.
function rgbToHls(r, g, b) {
  const mx = Math.max(r, g, b),
    mn = Math.min(r, g, b),
    l = (mn + mx) / 2;
  if (mn === mx) return [0, l, 0];
  const s = l <= 0.5 ? (mx - mn) / (mx + mn) : (mx - mn) / (2 - mx - mn);
  const rc = (mx - r) / (mx - mn),
    gc = (mx - g) / (mx - mn),
    bc = (mx - b) / (mx - mn);
  let h = r === mx ? bc - gc : g === mx ? 2 + rc - bc : 4 + gc - rc;
  h = mod1(h / 6);
  return [h, l, s];
}
function hlsToRgb(h, l, s) {
  if (s === 0) return [l, l, l];
  const m2 = l <= 0.5 ? l * (1 + s) : l + s - l * s,
    m1 = 2 * l - m2;
  const v = (hue) => {
    hue = mod1(hue);
    if (hue < 1 / 6) return m1 + (m2 - m1) * hue * 6;
    if (hue < 0.5) return m2;
    if (hue < 2 / 3) return m1 + (m2 - m1) * (2 / 3 - hue) * 6;
    return m1;
  };
  return [v(h + 1 / 3), v(h), v(h - 1 / 3)];
}

export function swarmColour(colour = null) {
  const rule = vocabulary().colour;
  const c = rgbOf(colour);
  if (!c) return rule.default;
  const [h, l, s] = rgbToHls(...c.map((v) => v / 255));
  const out = hlsToRgb(h, Math.max(l, Number(rule['min-lightness'])), Math.min(1, s * Number(rule['saturation-gain'])));
  return (
    '#' +
    out
      .map((v) =>
        Math.floor(v * 255 + 0.5)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}

const USAGE = 'usage: resolve.mjs <name> [--own a,b] [--colour c] [--kin-map FILE] [--vocabulary FILE]';
const OPTS = { '--own': 'own', '--colour': 'colour', '--kin-map': 'kinMap', '--vocabulary': 'vocabulary' };
// argparse reads a lone '-' and a negative-number-looking token ('-5', '-1.5') as a value, not an option.
const NEG = /^-[0-9]+$|^-[0-9]*\.[0-9]+$/;
const isOption = (a) => a.startsWith('-') && a !== '-' && !NEG.test(a);
const misuse = (why) => {
  console.error(`resolve.mjs: ${why}\n${USAGE}`);
  return 2;
};

async function main(argv) {
  const opts = { own: '', colour: null, kinMap: null, vocabulary: null };
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') {
      pos.push(...argv.slice(i + 1));
      break;
    }
    if (a === '-h' || a === '--help') {
      console.log(USAGE);
      return 0;
    }
    if (isOption(a)) {
      const eq = a.indexOf('=');
      const flag = eq > 0 ? a.slice(0, eq) : a;
      if (!Object.hasOwn(OPTS, flag)) return misuse(`unknown option ${a}`);
      let value;
      if (eq > 0) value = a.slice(eq + 1);
      else if (i + 1 < argv.length && !isOption(argv[i + 1])) value = argv[++i];
      else return misuse(`${flag} needs a value`);
      opts[OPTS[flag]] = value;
    } else pos.push(a);
  }
  if (pos.length !== 1) return misuse('one name, please');
  let kinMap = null;
  try {
    const { readFileSync } = await import('node:fs');
    if (opts.vocabulary) VOC = await nodeLoad(opts.vocabulary);
    if (!VOC) VOC = await nodeLoad();
    if (opts.kinMap) kinMap = JSON.parse(readFileSync(opts.kinMap, 'utf8'));
    if (kinMap !== null && !isObj(kinMap))
      throw new Error(`${opts.kinMap}: a pack map is a JSON object of name to icon`);
  } catch (e) {
    return misuse(e?.message ?? String(e));
  }
  const own = opts.own
    .split(',')
    .map((s) => s.replace(/^ +| +$/g, ''))
    .filter(Boolean);
  const name = pos[0];
  const ok = allowed(name, own);
  console.log(
    JSON.stringify({
      name,
      normal: normalise(name),
      allowed: ok,
      ...iconFor(name, kinMap),
      colour: swarmColour(opts.colour),
    }),
  );
  return ok ? 0 : 1;
}

if (IS_NODE && process.argv[1]) {
  const { fileURLToPath } = await import('node:url');
  const { realpathSync } = await import('node:fs');
  let direct = false;
  try {
    direct = realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    direct = false; // argv[1] is not a path (node -e, a REPL): imported, not run
  }
  if (direct) process.exitCode = await main(process.argv.slice(2));
}
