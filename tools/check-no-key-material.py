#!/usr/bin/env python3
# ---
# id: 01MAP8D8V77W1EKTR16T2281HD
# title: check-no-key-material — a build host holds no key material, in its tree or in its reach
# type: script
# tended-by: baisai
# created: 2026-12-25
# updated: 2026-12-30
# ---
"""check-no-key-material.py — the build-tree gate of key architecture v2 (core rituals/specs/spec-key-architecture-v2.md §5.2):
"A build host holds no key material: a gate on the build tree (no 64-hex string outside a listed fixtures file, no PKCS8/PEM
prefix, no master or gate in the environment) is mutated first and must fail on each plant."

    python3 tools/check-no-key-material.py --root <checkout> [--rev <commit>]   the tree as committed (default HEAD)
    python3 tools/check-no-key-material.py --tree <dir>                         every file on disk under <dir>, .git aside
    either form takes --allow <file> (default: no-key-material-allow.json in tools/ and in a folder of tools/, all of them) and --no-env

What refuses, each named by file and line (a found value is never printed, only where it is):

  K1  a PEM private key: "-----BEGIN ... PRIVATE KEY-----" with a body under it, any kind (OpenSSH, PKCS8, EC, RSA,
      encrypted); the header alone, quoted in a sentence, is not a key and passes
  K2  an Ed25519 PKCS8 private key: the 16-byte DER prefix followed by its 32-byte seed, as hex or as base64
      (the prefix alone, a constant in code, is not a key and passes)
  K3  a 64-hex string (32 bytes: a seed, a master, a salt secret or a hash, which no reader can tell apart) in a file the
      allow list does not name. The list names each file with a reason, is read by a sealing seat, and an entry that matches
      no file refuses: an allowance nobody uses is a hole nobody reviews. One thing passes with no entry: in a release manifest at the
      root (<NAME>-MANIFEST.json, which a released seed carries), a string that is the sha256 of the very file it is written for.
  K4  a binary file that is an Ed25519 PKCS8 key (48 bytes, the prefix), or is exactly 32 bytes and not allowed by name
      (a public key's .bin is 32 bytes too: list it)
  K5  the environment holds a master or a test master (any variable named like MASTER, SEED, SALT, PRIVATE KEY, SECRET KEY or
      SIGNING KEY, with a value), names a gate binary (BONSAI_GATE_BIN), or turns the gate off (BONSAI_SIGN_VIA_GATE=0)
  K6  a signing gate is in reach: ~/.bonsai-garden/bin/bonsai-gate exists on this host

--no-env skips K5 and K6 and says so on its last line: a tree checked on a host that holds a gate (the Studio) is checked,
the host is not. A build host runs without it.

Not covered, said so it is not assumed: a key in base64 without the PKCS8 prefix, a key split across lines, a key inside an
archive or image, a key in a file git ignores under --root. Exit 0 clean; 1 refused; 2 could not read.
"""

from __future__ import annotations

import argparse
import fnmatch
import hashlib
import json
import os
import re
import subprocess
import sys
from pathlib import Path

sys.dont_write_bytecode = True

# the header followed by a body (40 base64 characters at least, after any "Name: value" header lines, the line breaks real or
# written as \n): a header alone is a word about keys (tools/readiness-gate/questions.json quotes one), not a key
# each character is read one way, or crafted "header" lines backtrack exponentially: a header's value runs to the end of its real
# line, so only the next real line can start another header, and the body follows one break on a header's line or a later line
PEM = re.compile(rb"-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----(?:\s|\\n)+"
                 rb"(?:[A-Za-z-]+:(?:[^\n]*\n(?:\s|\\n)*[A-Za-z-]+:)*"
                 rb"(?:[^\n]*?(?:[^\S\n]|\\n)|[^\n]*\n(?:\s|\\n)*))?[A-Za-z0-9+/=]{40}")
PKCS8_HEX = re.compile(rb"302e020100300506032b657004220420[0-9a-fA-F]{64}")
PKCS8_B64 = re.compile(rb"MC4CAQAwBQYDK2VwBCIEI[A-Za-z0-9+/]{43}")
HEX64 = re.compile(rb"(?<![0-9a-fA-F])[0-9a-fA-F]{64}(?![0-9a-fA-F])")
LIST = re.compile(r"tools/(?:[^/]+/)?no-key-material-allow\.json")  # one beside the tools, and one in a folder of them, where each lies
PKCS8_DER = bytes.fromhex("302e020100300506032b657004220420")
ENV_NAME = re.compile(r"MASTER|SEED|SALT|PRIVATE_?KEY|SECRET_?KEY|SIGNING_?KEY", re.I)
GATE = Path.home() / ".bonsai-garden" / "bin" / "bonsai-gate"


class CannotRead(Exception):
    pass


def files_at_rev(root: Path, rev: str) -> dict[str, bytes]:
    ls = subprocess.run(["git", "-C", str(root), "ls-tree", "-r", "-z", "--full-tree", rev], capture_output=True)
    if ls.returncode != 0:
        raise CannotRead(f"git ls-tree {rev}: {ls.stderr.decode(errors='replace').strip()}")
    out: dict[str, bytes] = {}
    blobs = []
    for entry in ls.stdout.split(b"\0"):
        if not entry:
            continue
        meta, path = entry.split(b"\t", 1)
        mode, kind, sha = meta.split()
        if kind == b"blob" and mode != b"120000":
            blobs.append((path.decode(), sha.decode()))
    cat = subprocess.run(
        ["git", "-C", str(root), "cat-file", "--batch"],
        input="".join(f"{s}\n" for _, s in blobs).encode(),
        capture_output=True,
    )
    if cat.returncode != 0:
        raise CannotRead("git cat-file --batch failed")
    data, i = cat.stdout, 0
    for path, _ in blobs:
        nl = data.index(b"\n", i)
        size = int(data[i:nl].split()[2])
        out[path] = data[nl + 1 : nl + 1 + size]
        i = nl + 1 + size + 1
    return out


def files_on_disk(top: Path) -> dict[str, bytes]:
    if not top.is_dir():
        raise CannotRead(f"{top} is not a directory")
    out = {}
    for dirpath, dirnames, filenames in os.walk(top):
        dirnames[:] = [d for d in dirnames if d != ".git"]
        for f in filenames:
            p = Path(dirpath) / f
            if p.is_symlink() or not p.is_file():
                continue
            out[p.relative_to(top).as_posix()] = p.read_bytes()
    return out


def is_text(b: bytes) -> bool:
    return b"\0" not in b[:8192]


def line_of(b: bytes, at: int) -> int:
    return b.count(b"\n", 0, at) + 1


def load_allow(files: dict[str, bytes], given: str | None) -> list[dict]:
    raws = [Path(given).read_bytes()] if given else [files[p] for p in sorted(files) if LIST.fullmatch(p)]
    out: list[dict] = []
    for raw in raws:
        data = json.loads(raw)
        allow = data.get("allow") if isinstance(data, dict) else None
        if not isinstance(allow, list) or not all(isinstance(a, dict) and a.get("path") and a.get("why") for a in allow):
            raise CannotRead("the allow list is not {allow: [{path, why}, ...]} with a reason on every entry")
        out += allow
    return out


MANIFEST = re.compile(r"[A-Z][A-Z0-9-]*-MANIFEST\.json")


def hashes_of_files(path: str, b: bytes, files: dict[str, bytes]) -> set[bytes]:
    """The sha256 of each file here that a release manifest names with that very hash; none for any other file."""
    if not MANIFEST.fullmatch(path):
        return set()
    try:
        doc = json.loads(b)
        rows = doc["files"] if doc["format"] == "bonsai-garden-release-manifest/1" else []
        return {r["sha256"].encode() for r in rows if hashlib.sha256(files[r["path"]]).hexdigest() == r["sha256"]}
    except (ValueError, KeyError, TypeError, RecursionError):
        return set()        # not a manifest, or one that names a file which is not here: its strings are looked at like any other


def scan(files: dict[str, bytes], allow: list[dict]) -> list[str]:
    why: list[str] = []
    used = {a["path"]: 0 for a in allow}

    def allowed(path: str) -> bool:
        hit = False
        for a in allow:
            if fnmatch.fnmatchcase(path, a["path"]):
                used[a["path"]] += 1
                hit = True
        return hit

    for path in sorted(files):
        b = files[path]
        if not is_text(b):
            if (len(b) == 48 and b.startswith(PKCS8_DER)) or (len(b) == 32 and not allowed(path)):
                why.append(f"K4 {path}: a binary of {len(b)} bytes, the size of a key")
            continue
        for m in PEM.finditer(b):
            why.append(f"K1 {path}:{line_of(b, m.start())}: a PEM private key")
        for rx in (PKCS8_HEX, PKCS8_B64):
            for m in rx.finditer(b):
                why.append(f"K2 {path}:{line_of(b, m.start())}: an Ed25519 PKCS8 private key")
        known = hashes_of_files(path, b, files)
        hexes = [m for m in HEX64.finditer(b) if m.group() not in known]
        if hexes and not allowed(path):
            lines = sorted({line_of(b, m.start()) for m in hexes})
            why.append(f"K3 {path}:{','.join(map(str, lines[:8]))}{'…' if len(lines) > 8 else ''}: {len(hexes)} 64-hex string(s), and the allow list does not name this file")
    for p, n in used.items():
        if n == 0:
            why.append(f"K3 allow list: {p!r} matches no file; an allowance nobody uses is a hole nobody reviews")
    return why


def scan_env(env: dict[str, str]) -> list[str]:
    why = []
    for k, v in sorted(env.items()):
        if not v:
            continue
        if k == "BONSAI_GATE_BIN":
            why.append("K5 the environment names a gate binary (BONSAI_GATE_BIN)")
        elif k == "BONSAI_SIGN_VIA_GATE" and v == "0":
            why.append("K5 the environment turns the gate off (BONSAI_SIGN_VIA_GATE=0)")
        elif ENV_NAME.search(k):
            why.append(f"K5 the environment holds {k} (its value is not printed)")
    if GATE.exists():
        why.append(f"K6 a signing gate is in reach on this host: {GATE}")
    return why


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--root")
    g.add_argument("--tree")
    ap.add_argument("--rev", default="HEAD")
    ap.add_argument("--allow")
    ap.add_argument("--no-env", action="store_true")
    a, _ = ap.parse_known_args()
    try:
        files = files_at_rev(Path(a.root), a.rev) if a.root else files_on_disk(Path(a.tree))
        allow = load_allow(files, a.allow)
    except (CannotRead, OSError, ValueError) as e:
        print(f"check-no-key-material: could not read, so refused: {e}")
        return 2
    why = scan(files, allow)
    if not a.no_env:
        why += scan_env(dict(os.environ))
    where = f"{a.root} at {a.rev}" if a.root else a.tree
    tail = "" if not a.no_env else " (--no-env: the tree was checked, this host was NOT)"
    if why:
        print(f"check-no-key-material: REFUSED, {where}: {len(files)} files{tail}")
        for w in why:
            print(f"  - {w}")
        return 1
    print(f"check-no-key-material: ok, {where}: {len(files)} files, {len(allow)} allowance(s){tail}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
