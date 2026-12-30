#!/usr/bin/env python3
# ---
# id: 01M69WTWZSNFSMK0QG6B9T0M9R
# title: test_no_lock.py — no package carries a garden's lock, searched by content and never by name (keys spec K15)
# type: script
# tended-by: baisai
# created: 2026-10-31
# updated: 2026-10-31
# ---
"""test_no_lock.py: spec-gardeners-keys §13 K15 (0.9.7): *no package carries a lock*.

K9 said it and no row held it, and the builder was not changed for §6.7. A garden's `locked-salts.json` holds each
entity's salt strings (a keyed garden's carry the entity's name in romaji) and, for a keyed garden, `mark_digest`. The
builder is given a package list; a list can name anything. This suite plants the lock three ways and a fourth, and the
builder must refuse each, naming the file, and write nothing: the lock under its own name, a copy renamed `notes.json`,
a copy inside a member archive (and inside an archive inside one), and a keyed lock's salt strings in a plain text file.
It is searched by CONTENT, never by file name; a kin's own slug is in the kin's package, so a slug alone is not searched.

  L0  control: the planted garden's list builds, and writes its package
  L1  a package that includes the lock under its own name: refused, naming the file, nothing written
  L2  a copy renamed `notes.json`: refused, naming `notes.json`
  L3  a copy inside a zip, and inside a zip inside a zip: refused, naming the archive and the member
  L4  a keyed lock (`mark_digest`) renamed, with no agents: refused
  L5  a keyed pot's salt strings, in a text file: refused, naming the file; an OPEN pot's identity strings, there, are
      published and are not a lock: built (the control that lets L5 be watched to fail)
  L6  no false refusal: a JSON that merely wraps a lock under another key, and prose that says `mark_digest`: built
  M   each guard watched to fail, on a copy of the builder: no scan at all (L1 to L5 build the forbidden package);
      a scan that reads no shape, so a lock is not known by what it is (L1 to L4 build it); a scan that does not open
      archives (L3 builds it); a scan that does not search the keyed pot's strings (L5 builds it)

  BONSAI_GATE_TEST_MASTER_SALT=<throwaway, 64 hex> BONSAI_GATE_BIN=<the gate> python3 -B test_no_lock.py
"""

from __future__ import annotations

import importlib.util
import io
import json
import os
import shutil
import sys
import tempfile
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("bonsai_test_package", HERE / "test_package.py")
T = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(T)
P = T.P
PKG = T.PKG

OPEN_ID = "fixkin@quilla-id#4"  # an identity salt string: published in an open garden, a name in a keyed one
LOCK_STRINGS = {"fixkin": {"signing_salt": T.KIN["fixkin"], "identity_salt": OPEN_ID}, "fixother": {"signing_salt": T.KIN["fixother"], "identity_salt": "fixother@quilla-id#7"}}


def lock_doc(keyed: bool) -> dict:
    doc = {"schema_version": 2, "schema_label": "a garden pot's locks (spec-gardeners-keys 6, 7)", "agents": LOCK_STRINGS}
    return {"mark_digest": "hmac-sha256/1", **doc} if keyed else doc


def write(g: Path, name: str, data: bytes | str) -> None:
    p = g / name
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_bytes(data if isinstance(data, bytes) else data.encode("utf-8"))


def zipped(members: dict[str, bytes]) -> bytes:
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z:
        for n, d in members.items():
            z.writestr(n, d)
    return b.getvalue()


def lst(g: Path, name: str, include: dict, salts: str = "f:salts.json") -> Path:
    p = T.list_(g, name, "roll.md", [{"name": "crew", "kind": "bodies", "roll": "crew", "root": "f", "include": include}])
    d = json.loads(p.read_text())
    d["signing-salts"] = salts
    p.write_text(json.dumps(d, indent=2))
    return p


def built(g: Path, name: str, pkg: Path = PKG) -> tuple[int, str, bool]:
    shutil.rmtree(g / "out", ignore_errors=True)
    rc, out = T.build(g, name, pkg=pkg)
    return rc, out, (g / "out" / "fixkin.zip").exists()


def refused(g: Path, name: str, must_name: list[str], pkg: Path = PKG) -> tuple[bool, str]:
    rc, out, wrote = built(g, name, pkg)
    return rc != 0 and not wrote and all(m in out for m in must_name), f"rc {rc}; wrote {wrote}; {out.strip().splitlines()[-1][:200] if out.strip() else ''}"


def main() -> int:
    bad = T.premises()
    for b in bad:
        print(f"FAIL  premise: {b}")
    if bad:
        return 1
    if not T.TEST_MODE:
        print("SKIP  test_no_lock.py: the gate's test mode is not set (BONSAI_GATE_TEST_MASTER_SALT, BONSAI_GATE_BIN); nothing was checked")
        return T.NOT_RUN
    with tempfile.TemporaryDirectory(prefix="bonsai-no-lock-test-") as t:
        tmp = Path(t)
        why = T.custody_ready(tmp)
        if why:
            print(f"SKIP  test_no_lock.py: {why}; nothing was checked (skipped, not passed)")
            return T.NOT_RUN
        if not P.is_release(T.CORE):
            own = tmp / "leave-out-own.txt"
            own.write_text(Path(os.path.relpath(Path(__file__).resolve(), T.CORE)).as_posix() + "\n", encoding="utf-8")
            T.LEAVE = ("--leave-out", str(own))
        g = T.plant(tmp)
        # the lock's two forms, as files the pot holds; the sealing salts are the fixture's own (T.KIN)
        write(g, "salts.json", json.dumps(lock_doc(False)))
        write(g, "salts-keyed.json", json.dumps(lock_doc(True)))
        write(g, "notes.json", json.dumps(lock_doc(False)))
        write(g, "keyed-notes.json", json.dumps({"mark_digest": "hmac-sha256/1"}))
        write(g, "bundle.zip", zipped({"inner/data.json": json.dumps(lock_doc(False)).encode()}))
        write(g, "nested.zip", zipped({"a/b.zip": zipped({"deep/c.json": json.dumps(lock_doc(False)).encode()})}))
        write(g, "wrapped.json", json.dumps({"about": "a fixture", "locks": lock_doc(False)}))
        write(g, "prose.md", "# Marks\n\nA keyed garden's lock carries `mark_digest: \"hmac-sha256/1\"` once, at the top.\n")
        write(g, "ident-note.txt", f"the entity's identity salt is {OPEN_ID}\n")
        T.commit(g)

        rc, out, wrote = built(g, "list.json")
        T.expect("L0 control: the planted garden's list builds and writes its package", rc == 0 and wrote, out)

        lst(g, "l1.json", {"salts.json": "f:salts.json"})
        ok, ev = refused(g, "l1.json", ["salts.json"])
        T.expect("L1 a package that includes the lock under its own name is refused, naming the file, nothing written", ok, ev)
        lst(g, "l2.json", {"notes.json": "f:notes.json"})
        ok, ev = refused(g, "l2.json", ["notes.json"])
        T.expect("L2 a copy renamed notes.json is refused, naming notes.json: by content, never by name", ok, ev)
        lst(g, "l3.json", {"bundle.zip": "f:bundle.zip"})
        ok, ev = refused(g, "l3.json", ["bundle.zip", "inner/data.json"])
        T.expect("L3a a copy inside a member archive is refused, naming the archive and the member", ok, ev)
        lst(g, "l3b.json", {"nested.zip": "f:nested.zip"})
        ok, ev = refused(g, "l3b.json", ["nested.zip", "deep/c.json"])
        T.expect("L3b a copy inside an archive inside an archive is refused, naming the path in", ok, ev)
        lst(g, "l4.json", {"keyed-notes.json": "f:keyed-notes.json"})
        ok, ev = refused(g, "l4.json", ["keyed-notes.json"])
        T.expect("L4 a keyed lock (mark_digest at the top) under another name, with no agents, is refused", ok, ev)
        lst(g, "l5.json", {"ident-note.txt": "f:ident-note.txt"}, "f:salts-keyed.json")
        ok, ev = refused(g, "l5.json", ["ident-note.txt"])
        T.expect("L5a a keyed pot's salt string in a plain text file is refused, naming the file", ok, ev)
        lst(g, "l5o.json", {"ident-note.txt": "f:ident-note.txt"}, "f:salts.json")
        rc, out, wrote = built(g, "l5o.json")
        T.expect("L5b the same string under an OPEN pot is published and not a lock: built (the control)", rc == 0 and wrote, out)
        lst(g, "l6.json", {"wrapped.json": "f:wrapped.json", "prose.md": "f:prose.md"})
        rc, out, wrote = built(g, "l6.json")
        T.expect("L6 a JSON that merely wraps a lock under another key, and prose that says mark_digest: built", rc == 0 and wrote, out)

        # M: each guard watched to fail, on a copy of the builder beside the original (it finds core by marker)
        src = PKG.read_text(encoding="utf-8")
        marker = "def lock_findings("
        if marker not in src:
            T.expect("M0 the builder holds the scan the mutants name", False, f"{marker} is not in package.py")
        else:
            def mutant(tag: str, old: str, new: str) -> Path | None:
                if old not in src:
                    T.expect(f"{tag} the anchor is in the builder", False, old)
                    return None
                p = PKG.with_name(f".mutant-nolock-{tag}-{os.getpid()}.py")
                p.write_text(src.replace(old, new, 1), encoding="utf-8")
                return p

            cases = [
                ("m1", "    locked = lock_findings(stage, pl)\n", "    locked = []\n", [("l1.json", "L1"), ("l2.json", "L2"), ("l3.json", "L3a"), ("l3b.json", "L3b"), ("l4.json", "L4"), ("l5.json", "L5a")]),
                ("m2", "def _lock_shape(d: object) -> bool:\n", "def _lock_shape(d: object) -> bool:\n    return False\n", [("l1.json", "L1"), ("l2.json", "L2"), ("l3.json", "L3a"), ("l4.json", "L4")]),
                ("m3", "    if depth < 5 and zipfile.is_zipfile(io.BytesIO(raw)):", "    if False:", [("l3.json", "L3a"), ("l3b.json", "L3b")]),
                ("m4", "    for s in strings:\n        if s in raw:", "    for s in ():\n        if s in raw:", [("l5.json", "L5a")]),
            ]
            for tag, old, new, rows in cases:
                mp = mutant(tag, old, new)
                if mp is None:
                    continue
                try:
                    for name, row in rows:
                        rc, out, wrote = built(g, name, mp)
                        T.expect(f"M-{tag} a builder with the guard broken builds the forbidden package: {row} goes red", rc == 0 and wrote, out)
                finally:
                    mp.unlink(missing_ok=True)

    passed = sum(1 for _, ok, _ in T.RESULTS if ok)
    print(f"\n{passed} of {len(T.RESULTS)} expectations hold")
    return 0 if passed == len(T.RESULTS) else 1


if __name__ == "__main__":
    sys.exit(main())
