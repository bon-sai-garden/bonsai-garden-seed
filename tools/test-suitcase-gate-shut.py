#!/usr/bin/env python3
# ---
# id: 01M8RES82AKY1RJXVF29X7KNH3
# title: test-suitcase-gate-shut.py — no suitcase rides, so the packager's empty-memory gate stays shut, and this proves it
# type: script
# tended-by: baisai
# created: 2026-12-01
# updated: 2026-12-01
# ---
"""test-suitcase-gate-shut.py — spec-passport §4, Q8: the exit names the suitcase and the gate admits exactly that file. No suitcase rides on the first crossing (one kin, to a second garden), and
nothing in the passport build opens the gate for one: the gate's named exception stays four bodies by name and never becomes a class. This reads the real gate, `tools/check-shintai-conformance.py`:

  SG1  the gate's list of bodies that may carry initial memory is exactly the four named ones: no traveller, no wildcard, no class
  SG2  a packaged body of a kin NOT on the list, carrying a file under memory/initial/, is a leak, and the gate names the file (the gate is shut)
  SG3  the same body with the empty skeleton and no suitcase raises no leak (control: the gate is not shut by refusing everything)
  SG4  a body ON the list carrying initial memory raises no leak (control: the named exception is still open, so SG2 is the gate and not a blanket refusal)

and then plants a fault in a copy of the gate, one by one, and demands that a row goes red for each (the house's mutation table). A copy is a hidden file beside the gate; it is removed at the end. Nothing is
written outside a temp folder and that copy.

    python3 tools/test-suitcase-gate-shut.py
"""

from __future__ import annotations

import ast
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
GATE = HERE / "check-shintai-conformance.py"
NAMED = ("bonsai", "w", "zensai-san", "elliot")
TRAVELLER = "ember"  # an invented kin, not on the list; any slug not on the list would do
SUITCASE = "memory/initial/garden-side-v1.md"


def listed(gate: Path):
    """The gate's INITIAL_MEMORY_BODIES as the file assigns it: a tuple of names, or None when it is not a plain tuple of strings (a class, a call, a wildcard)."""
    tree = ast.parse(gate.read_text(encoding="utf-8"))
    for node in tree.body:
        if isinstance(node, ast.Assign) and any(isinstance(t, ast.Name) and t.id == "INITIAL_MEMORY_BODIES" for t in node.targets):
            v = node.value
            if isinstance(v, (ast.Tuple, ast.List)) and all(isinstance(e, ast.Constant) and isinstance(e.value, str) for e in v.elts):
                return tuple(e.value for e in v.elts)
            return None
    return None


def body(root: Path, slug: str, suitcase: bool) -> Path:
    """A packaged body, laid out as a staged package is: SKILL.md at its root, the empty memory skeleton, and the suitcase when asked."""
    d = root / f"{slug}-{'with' if suitcase else 'without'}"
    (d / "memory").mkdir(parents=True)
    (d / "SKILL.md").write_text(f"---\nname: {slug}\ndescription: a stand-in\nversion: 0.0.1\n---\n", encoding="utf-8")
    for f in ("working-state.md", "MEMORY.md"):
        (d / "memory" / f).write_text("---\ntitle: skeleton\n---\n", encoding="utf-8")
    if suitcase:
        (d / SUITCASE).parent.mkdir(parents=True)
        (d / SUITCASE).write_text("What I know of my craft, in my own words.\n", encoding="utf-8")
    return d


def leaks(gate: Path, d: Path) -> list[str]:
    r = subprocess.run([sys.executable, str(gate), "--packaged", str(d)], capture_output=True, text=True, stdin=subprocess.DEVNULL, timeout=120)
    return [ln for ln in (r.stdout + r.stderr).splitlines() if "leak:" in ln]


def rows(gate: Path) -> list[tuple[str, bool, str]]:
    out: list[tuple[str, bool, str]] = []
    names = listed(gate)
    out.append(("SG1 the gate's list is exactly the four named bodies, a plain tuple of names: no traveller, no wildcard, no class", names == NAMED, f"found {names!r}"))
    with tempfile.TemporaryDirectory(prefix="suitcase-gate-") as t:
        tmp = Path(t)
        shut = leaks(gate, body(tmp, TRAVELLER, True))
        out.append(("SG2 a body of a kin not on the list, with a file under memory/initial/, is a leak that names the file: the gate is shut", any(SUITCASE in ln for ln in shut), "; ".join(shut) or "no leak reported"))
        bare = leaks(gate, body(tmp, TRAVELLER, False))
        out.append(("SG3 control: the same body with the empty skeleton and no suitcase raises no leak", not bare, "; ".join(bare)))
        named = leaks(gate, body(tmp, NAMED[0], True))
        out.append(("SG4 control: a body on the list that carries initial memory raises no leak: the named exception is as it was", not named, "; ".join(named)))
    return out


# the planted faults: (name, how the copy of the gate is broken). Each must turn a row red.
MUTANTS = (
    ("the-traveller-is-added-to-the-list", lambda s: s.replace('INITIAL_MEMORY_BODIES = ("bonsai", "w", "zensai-san", "elliot")', f'INITIAL_MEMORY_BODIES = ("bonsai", "w", "zensai-san", "elliot", "{TRAVELLER}")', 1)),
    ("the-list-is-emptied-so-no-named-body-carries-memory", lambda s: s.replace('INITIAL_MEMORY_BODIES = ("bonsai", "w", "zensai-san", "elliot")', "INITIAL_MEMORY_BODIES = ()", 1)),
    ("the-list-becomes-a-class", lambda s: re.sub(r'(?m)^INITIAL_MEMORY_BODIES = \([^)]*\)', "INITIAL_MEMORY_BODIES = type('AnyBody', (), {'__contains__': lambda self, x: True})()", s, count=1)),
    ("the-packaged-check-takes-every-body-as-named", lambda s: s.replace("initial_memory = _packaged_slug(target, entries) in INITIAL_MEMORY_BODIES", "initial_memory = True", 1)),
    ("the-packaged-check-takes-no-body-as-named", lambda s: s.replace("initial_memory = _packaged_slug(target, entries) in INITIAL_MEMORY_BODIES", "initial_memory = False", 1)),
    ("a-suitcase-path-is-let-through-by-name", lambda s: s.replace('else:\n                    problems.append(\n                        f"leak: {entry} (a packaged memory/ holds only', 'elif rest[:1] == ["initial"]:\n                    pass\n                else:\n                    problems.append(\n                        f"leak: {entry} (a packaged memory/ holds only', 1)),
)


def main() -> int:
    ok = True
    real = rows(GATE)
    for name, good, why in real:
        print(f"{'PASS' if good else 'FAIL'}  {name}" + ("" if good else f"  — {why}"))
        ok &= good
    if not ok:
        print(f"\n{sum(g for _, g, _ in real)}/{len(real)} passed — the mutants are not run on a gate that fails its own rows")
        return 1
    src = GATE.read_text(encoding="utf-8")
    uncaught = []
    for name, brk in MUTANTS:
        broken = brk(src)
        if broken == src:
            uncaught.append(f"{name}: the plant did not change the gate (the line it breaks is not where it expects)")
            continue
        copy = GATE.parent / f".mutant-suitcase-gate-{os.getpid()}.py"
        try:
            copy.write_text(broken, encoding="utf-8")
            red = [n.split()[0] for n, g, _ in rows(copy) if not g]
        finally:
            copy.unlink(missing_ok=True)
        print(f"{'CAUGHT' if red else 'SURVIVED'}  {name}" + (f"  — {', '.join(red)} red" if red else ""))
        if not red:
            uncaught.append(f"{name}: no row went red")
    if uncaught:
        print(f"\n{len(uncaught)} guard(s) NOT watched to fail:\n  " + "\n  ".join(uncaught))
        return 1
    print(f"\n{len(real)}/{len(real)} passed; all {len(MUTANTS)} planted faults caught, the controls green")
    return 0


if __name__ == "__main__":
    sys.exit(main())
