// ---
// id: 01M97NDEX5BGXA9W4PYBMS0HG0
// title: The closed-garden list, read only when root wrote it
// type: script
// tended-by: baisai
// created: 2026-12-07
// updated: 2026-12-07
// ---
//
// closed-gardens.mjs — spec-gardeners-keys.md, "A closed garden". A closed garden is one whose Keychain item trusts its own
// signing gate and nothing else; any other reader raises a dialog on the gardener's screen. This list is how core's tools know
// not to ask. It is not the wall (the item's access list is): it only keeps our own tools from raising dialogs.
//
// The path is fixed here, and no flag, file or environment variable names another. `isClosed` takes another path, lstat or
// reader only as ARGUMENTS, which is how the suite tests it without writing /Library.
//
// No file means open. A file, or a folder above it, that is not root's alone, is a link, cannot be examined or read, or is
// not the shape below, THROWS: the caller refuses, and never goes on to the keystore.
//
//   { "format": "bonsai-garden-closed-gardens/1", "gardens": ["<garden ULID>", ...] }

import fs from 'node:fs';
import path from 'node:path';

export const CLOSED_LIST = '/Library/Application Support/bonsai-garden/closed-gardens.json';
export const CLOSED_FORMAT = 'bonsai-garden-closed-gardens/1';

const ULID = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/;
const MAX_BYTES = 64 * 1024;

export function isClosed(garden, { file = CLOSED_LIST, lstat = fs.lstatSync, readFile = fs.readFileSync } = {}) {
  const parts = ['/'];
  for (const name of file.split('/').filter(Boolean)) parts.push(path.join(parts.at(-1), name));
  // from the root down, so that "no such file" is believed only under folders that are themselves root's alone
  for (const [i, part] of parts.entries()) {
    let st;
    try {
      st = lstat(part);
    } catch (e) {
      if (e.code === 'ENOENT') return false;
      throw new Error(`${part} cannot be examined (${e.code || e.message})`);
    }
    if (st.isSymbolicLink()) throw new Error(`${part} is a link`);
    const last = i === parts.length - 1;
    if (last ? !st.isFile() : !st.isDirectory()) throw new Error(`${part} is not a ${last ? 'regular file' : 'folder'}`);
    if (st.uid !== 0) throw new Error(`${part} is not owned by root`);
    if (st.mode & 0o022) throw new Error(`${part} is group or other writable`);
  }
  let bytes;
  try {
    bytes = readFile(file);
  } catch (e) {
    throw new Error(`${file} cannot be read (${e.code || e.message})`);
  }
  if (bytes.length > MAX_BYTES) throw new Error(`${file} is too large to be the list`);
  let doc;
  try {
    doc = JSON.parse(bytes.toString('utf8'));
  } catch {
    throw new Error(`${file} is malformed: not JSON`);
  }
  const shaped =
    doc !== null &&
    typeof doc === 'object' &&
    !Array.isArray(doc) &&
    Object.keys(doc).sort().join() === 'format,gardens' &&
    doc.format === CLOSED_FORMAT &&
    Array.isArray(doc.gardens) &&
    doc.gardens.every((g) => typeof g === 'string' && ULID.test(g));
  if (!shaped) throw new Error(`${file} is malformed: not { format: "${CLOSED_FORMAT}", gardens: [ULID] }`);
  return doc.gardens.includes(garden);
}
