// ---
// id: 01MAFCX75HCH3PV5ZG4YKYPA08
// title: The one rule for whether a path lies inside a sealed package, for every tool that writes into a garden
// type: script
// tended-by: baisai
// created: 2026-12-22
// updated: 2026-12-22
// ---
//
// package-guard.mjs: no tool writes, appends, moves, deletes or seals inside a sealed package (arrival rehearsal F12 and F16; the security ruling of
// 22 Dec 2026: one rule, in one place, used by core's seal-staged and asked by the runtime through bin/package-of.mjs). Read only: it answers and
// writes nothing.
//
// A package is the nearest folder at or above the path, inside the garden and never the garden's root, that
//   - holds a MANIFEST.json or its seal .MANIFEST.json.bonsaisig (either marks it, so removing one does not unlock the other; a link counts), or
//   - is the body of a roster row that records an arrival (carried-from): such a body is a package even with its manifest gone.
// The folders are walked twice, both here: as the path is written (normalised, so a link inside a package that points out of it is still inside)
// and as it resolves on disk (so a link, or a case variant on a case-insensitive disk, that leads into one is caught). A path that does not exist
// yet is resolved through its nearest existing folder. Never by counting levels. A path outside the garden, written or resolved, is an error, and
// every error is the caller's to refuse on.
import fs from 'node:fs';
import path from 'node:path';

const inside = (root, p) => p === root || p.startsWith(root + path.sep);

/** The real path of p, or of its nearest existing folder with the rest appended. */
function realOf(p) {
  const rest = [];
  let cur = p;
  for (;;) {
    try {
      return path.join(fs.realpathSync.native(cur), ...rest.reverse());
    } catch (e) {
      if (e.code !== 'ENOENT' && e.code !== 'ENOTDIR') throw e;
      const up = path.dirname(cur);
      if (up === cur) throw e;
      rest.push(path.basename(cur));
      cur = up;
    }
  }
}

const lexists = (p) => {
  try {
    fs.lstatSync(p);
    return true;
  } catch {
    return false;
  }
};

/**
 * Where `rel` (garden-relative, or absolute inside the garden) lies, as { written, resolved, package }: the two forms of the path relative to the
 * garden, and the package's folder relative to the garden, or null. `registry` is the garden's roster (its agents list, or the object holding it).
 */
export function sealedPackageOf(pot, rel, registry) {
  const lexRoot = path.resolve(pot);
  const realRoot = fs.realpathSync.native(lexRoot);
  const entries = Array.isArray(registry) ? registry : registry?.agents;
  if (!Array.isArray(entries)) throw new Error('the roster cannot be read');
  const arrived = new Set();
  for (const a of entries) {
    if (!a || typeof a !== 'object' || !a['carried-from']) continue;
    const body = path.resolve(lexRoot, typeof a.path === 'string' ? a.path : path.join('agents', String(a.slug)));
    arrived.add(body);
    try {
      arrived.add(fs.realpathSync.native(body));
    } catch {
      /* a row whose body is gone still marks the lexical folder */
    }
  }
  const marked = (d) => lexists(path.join(d, 'MANIFEST.json')) || lexists(path.join(d, '.MANIFEST.json.bonsaisig')) || arrived.has(d);
  const walk = (start, root) => {
    for (let cur = start; cur !== root && inside(root, cur); cur = path.dirname(cur)) if (marked(cur)) return cur;
    return null;
  };
  const written = path.resolve(lexRoot, rel);
  if (!inside(lexRoot, written) || written === lexRoot) throw new Error(`${rel} is not a path inside the garden`);
  const real = realOf(written);
  if (!inside(realRoot, real) || real === realRoot) throw new Error(`${rel} resolves outside the garden (${real})`);
  const isDir = (p) => {
    try {
      const s = fs.lstatSync(p);
      return s.isDirectory();
    } catch {
      return false;
    }
  };
  const hit = walk(isDir(written) ? written : path.dirname(written), lexRoot) ?? walk(isDir(real) ? real : path.dirname(real), realRoot);
  const relTo = (p) => path.relative(inside(realRoot, p) ? realRoot : lexRoot, p).split(path.sep).join('/');
  // the package is named by where it is on disk, whichever walk found it, so a case variant names the package's own folder
  return { written: relTo(written), resolved: relTo(real), package: hit ? relTo(realOf(hit)) : null };
}
