#!/usr/bin/env python3
# ---
# id: 01MA6WWTJGDNQ98GMYJMMNWDCR
# title: test_origin_guard.py — the builder's origin question fails toward planted on every answer that is not a clear yes, watched red first
# type: script
# tended-by: baisai
# created: 2026-12-19
# updated: 2026-12-19
# ---
"""test_origin_guard.py: `_is_origin` (package.py) and `bin/origin-of.mjs` (the keys skill), Mori-shin's ruling of 2026-12-19
(01MA6TKC0X5N4WG8QX88TWN6CV): unclear is planted. The adversarial read of that day found that no row held the error paths.

  O1  control: origin-of.mjs on a root whose pot.json says role origin for garden.json's id answers origin
  O2  origin-of.mjs: a garden.json that is not JSON, a pot.json that is a directory, no pot.json: not the origin
  O3  _is_origin, for each answer that is not exit 0 with {"origin": true}: node missing (127), a non-zero exit with a yes on stdout,
      "true" as a string, a bare true, a list, garbage, nothing: False each; the control yes: True
  M   each guard removed alone (the exit code, the boolean, the parse error, origin-of's unreadable garden.json), each row red

  python3 -B test_origin_guard.py      (no gate, no key, no network; about two seconds)
"""

from __future__ import annotations

import importlib.util
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
PKG = HERE / "package.py"
ORIGIN_OF = HERE.parents[1] / "bonsai-garden-keys" / "bin" / "origin-of.mjs"
RESULTS: list[tuple[str, bool, str]] = []
GID = "01MA6WWTJGDNQ98GMYJMMNWDCS"  # a fixture garden id: any string the two files agree on


NOT_RUN = 77  # nothing was checked: neither a pass nor a failure (test_not_run.py)


def expect(name: str, ok: bool, why: str = "") -> None:
    RESULTS.append((name, ok, why))
    print(f"{'PASS' if ok else 'FAIL'}  {name}" + ("" if ok else f"\n      {why[:400]}"))


def load(src: str, tag: str):
    """package.py's source (or a mutant of it) as a module, from a hidden file beside the real one so its imports resolve."""
    dst = HERE / f".origin-guard-{tag}-{os.getpid()}.py"
    dst.write_text(src, encoding="utf-8")
    try:
        spec = importlib.util.spec_from_file_location(f"pkg_origin_{tag}", dst)
        mod = importlib.util.module_from_spec(spec)
        sys.dont_write_bytecode = True
        spec.loader.exec_module(mod)
        return mod
    finally:
        dst.unlink(missing_ok=True)


def root(tmp: Path, name: str, garden: str | None, pot: str | dict | None) -> Path:
    r = tmp / name
    r.mkdir()
    if garden is not None:
        (r / "garden.json").write_text(garden, encoding="utf-8")
    if pot == "dir":
        (r / "pot.json").mkdir()
    elif pot is not None:
        (r / "pot.json").write_text(json.dumps(pot), encoding="utf-8")
    return r


def origin_of(script: Path, r: Path) -> dict:
    p = subprocess.run(["node", str(script), "--root", str(r)], capture_output=True, text=True, timeout=60)
    try:
        return json.loads(p.stdout.splitlines()[-1])
    except Exception:
        return {"exit": p.returncode, "out": p.stdout + p.stderr}


ANSWERS = (
    ("node missing (127)", (127, "node not found")),
    ("a non-zero exit with a yes on stdout", (1, '{"origin": true}')),
    ('"true" as a string', (0, '{"origin": "true"}')),
    ("a bare true", (0, "true")),
    ("a list", (0, "[1]")),
    ("garbage", (0, "not json")),
    ("nothing", (0, "")),
)


def o3_rows(mod, label: str = "") -> dict[str, bool]:
    """Each answer's verdict from `_is_origin`, with `_node` replaced (no node runs). True means it said origin."""
    said: dict[str, bool] = {}
    real = mod._node
    try:
        for tag, ans in ANSWERS + (("the control yes", (0, '{"origin": true}')),):
            mod._node = lambda args, env_root, *a, _ans=ans, **k: _ans
            try:
                said[tag] = mod._is_origin(Path("/nonexistent"))
            except Exception as e:  # a traceback is a failure to answer, not a no: the row wants False, cleanly
                said[tag] = f"raised {type(e).__name__}"  # type: ignore[assignment]
    finally:
        mod._node = real
    return said


def main() -> int:
    if shutil.which("node") is None:
        print("SKIP  test_origin_guard.py: no node; nothing was checked")
        return NOT_RUN
    src = PKG.read_text(encoding="utf-8")
    with tempfile.TemporaryDirectory(prefix="bonsai-origin-guard-") as t:
        tmp = Path(t)
        good = root(tmp, "origin", json.dumps({"garden": GID}), {"role": "origin", "garden": GID})
        bad_json = root(tmp, "bad-json", "{ not json", {"role": "origin", "garden": GID})
        pot_dir = root(tmp, "pot-dir", json.dumps({"garden": GID}), "dir")
        no_pot = root(tmp, "no-pot", json.dumps({"garden": GID}), None)

        a = origin_of(ORIGIN_OF, good)
        expect("O1 control: pot.json role origin for garden.json's id is the origin", a.get("origin") is True, str(a))
        for tag, r in (("a garden.json that is not JSON", bad_json), ("a pot.json that is a directory", pot_dir), ("no pot.json", no_pot)):
            a = origin_of(ORIGIN_OF, r)
            expect(f"O2 origin-of: {tag} is not the origin (an answer, exit 0)", a.get("origin") is False, str(a))

        mod = load(src, "real")
        said = o3_rows(mod)
        for tag, _ in ANSWERS:
            expect(f"O3 _is_origin: {tag} is planted (False, cleanly)", said[tag] is False, repr(said[tag]))
        expect("O3 _is_origin: the control yes is the origin", said["the control yes"] is True, repr(said["the control yes"]))

        # ── M each guard removed alone ────────────────────────────────────────────────────────────────────────────────────
        for name, old, new, row in (
            ("the exit code is not asked", "if rc == 0 and out else {}", "if out else {}", "a non-zero exit with a yes on stdout"),
            ("the boolean is not asked", 'said.get("origin") is True', 'bool(said.get("origin"))', '"true" as a string'),
            ("a parse error reads as a yes", 'except ValueError:\n        said = {}\n    return isinstance', 'except ValueError:\n        said = {"origin": True}\n    return isinstance', "garbage"),
            ("a non-dict answer is not refused", "return isinstance(said, dict) and said.get", "return said.get", "a list"),
        ):
            if src.count(old) != 1:
                expect(f"M {name}: the anchor is in package.py once", False, old)
                continue
            m = load(src.replace(old, new, 1), name.replace(" ", "-"))
            got = o3_rows(m)[row]
            expect(f"M {name}: the row ({row}) goes red", got is not False, repr(got))

        js = ORIGIN_OF.read_text(encoding="utf-8")
        old = "{ origin: false, why: `garden.json does not read"
        mut = ORIGIN_OF.parent / f".mutant-origin-of-{os.getpid()}.mjs"
        try:
            if js.count(old) != 1:
                expect("M origin-of reads an unreadable garden.json as the origin: the anchor is there once", False, old)
            else:
                mut.write_text(js.replace(old, "{ origin: true, why: `garden.json does not read", 1), encoding="utf-8")
                a = origin_of(mut, bad_json)
                expect("M origin-of reads an unreadable garden.json as the origin: O2's row goes red", a.get("origin") is True, str(a))
        finally:
            mut.unlink(missing_ok=True)

    failed = [r for r in RESULTS if not r[1]]
    print(f"\n{len(RESULTS) - len(failed)} of {len(RESULTS)} expectations hold")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
