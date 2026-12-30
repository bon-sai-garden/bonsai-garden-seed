#!/usr/bin/env python3
# ---
# id: 01MAZ5HZSMD57EXC9BQ3EMCBP4
# title: test_not_run.py — a test of the builder that checked nothing says so with a code of its own
# type: script
# tended-by: baisai
# created: 2026-12-28
# updated: 2026-12-29
# ---
"""test_not_run.py — exit 77 where a test of the builder could not run.

Most tests here seal through the signing gate and need its test mode. Without it they checked nothing, said SKIP and ended with
exit 0, so whoever read only the exit code took them for passed (Tasai, 28 December 2026). The codes now: 0 every expectation holds,
1 one does not, 77 nothing was checked, or a named part was not; the SKIP line says which.

    python3 -B test_not_run.py        no key, no gate, no network

Rows, for every test in this folder that knows a SKIP: N1 without the gate's test mode · N2 in test mode with no gate at its place ·
N3 the two that need something else, without it. M: the old exit 0 put back, and seen.
"""

import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
NOT_RUN = 77
OTHER = {"test_origin_guard.py", "test_finder_parity.py"}  # they need no gate: the first needs node, the second a garden's sign.py
WRONG: list[str] = []


def row(name: str, ok: bool, said: str = "") -> None:
    print(("PASS  " if ok else "FAIL  ") + name + ("" if ok else f"\n        {said[-300:]}"))
    if not ok:
        WRONG.append(name)


def run(test: Path, **extra: str) -> tuple[int, str]:
    env = {k: v for k, v in os.environ.items() if not k.startswith("BONSAI_")}
    r = subprocess.run([sys.executable, "-B", str(test)], capture_output=True, text=True, env={**env, **extra}, timeout=600)
    return r.returncode, r.stdout + r.stderr


def says(rc: int, out: str) -> bool:
    return rc == NOT_RUN and re.search(r"^SKIP(PED)?  ", out, re.M) is not None


def main() -> int:
    knows = sorted(f for f in HERE.glob("test_*.py") if f.name != Path(__file__).name and re.search(r"\"SKIP(PED)?  ", f.read_text("utf-8")))
    row(f"the tests that know a SKIP are found ({len(knows)})", len(knows) >= 14, ", ".join(f.name for f in knows))
    with tempfile.TemporaryDirectory(prefix="bonsai-not-run-") as t:
        none = Path(t) / "none"
        none.mkdir()
        for f in knows:
            if f.name in OTHER:
                continue
            rc, out = run(f)
            row(f"N1 {f.name} without the gate's test mode: SKIP, exit {NOT_RUN}", says(rc, out), f"exit {rc}: {out}")
            rc, out = run(f, BONSAI_GATE_TEST_MASTER_SALT="00" * 32, BONSAI_GATE_BIN=str(none / "no-gate"))
            row(f"N2 {f.name} in test mode with no gate there: SKIP, exit {NOT_RUN}", says(rc, out), f"exit {rc}: {out}")
        rc, out = run(HERE / "test_origin_guard.py", PATH=str(none))
        row(f"N3 test_origin_guard.py without node: SKIP, exit {NOT_RUN}", says(rc, out), f"exit {rc}: {out}")
        rc, out = run(HERE / "test_finder_parity.py", BONSAI_GARDEN=str(none))
        row(f"N3 test_finder_parity.py without a garden's sign.py: SKIPPED, exit {NOT_RUN}", says(rc, out), f"exit {rc}: {out}")

        # N4  a test that ran, and left a named part out
        ends = "import sys; sys.path.insert(0, sys.argv[1]); import test_package as T; sys.exit(T.ended('test_x.py', sys.argv[2] == 'bad', sys.argv[3:]))"

        def end(where: Path, *a: str) -> tuple[int, str]:
            r = subprocess.run([sys.executable, "-B", "-c", ends, str(where), *a], capture_output=True, text=True, timeout=600)
            return r.returncode, r.stdout + r.stderr

        rc, out = end(HERE, "good", "D3", "D7")
        row(f"N4 a named part not checked: SKIP with its name, exit {NOT_RUN}", says(rc, out) and "D3, D7" in out, f"exit {rc}: {out}")
        rc, out = end(HERE, "bad", "D3")
        row("N4 the same with a failed expectation: exit 1", rc == 1 and not out, f"exit {rc}: {out}")
        rc, out = end(HERE, "good")
        row("N4 everything checked: exit 0, and no SKIP", rc == 0 and not out, f"exit {rc}: {out}")
        code = (HERE / "test_package.py").read_text("utf-8")
        printed = re.findall(r'(?:unchecked\.append\("(\w+)"\)\n +)?print\(f?"NOT CHECKED  (\w+)', code)
        row(f"N5 each part that test_package.py leaves out is also counted ({len(printed)})", len(printed) == 1 and all(a == b for a, b in printed), str(printed))
        for f, last in (("test_text_only.py", 'return T.ended("test_text_only.py", bool(failed), NOT_CHECKED)'), ("test_package.py", 'return ended("test_package.py", bool(bad), unchecked)')):
            row(f"N4 {f} ends that way", (HERE / f).read_text("utf-8").count(last) == 1, f"not found once: {last}")

        # M  the old exit 0 put back in one test's copy: the row above must see it
        old = Path(t) / "core" / "skills"
        shutil.copytree(HERE.parents[1], old, ignore=shutil.ignore_patterns("build", "__pycache__", "node_modules"))
        shutil.copytree(HERE.parents[2] / "tools", old.parent / "tools", ignore=shutil.ignore_patterns("node_modules", "__pycache__"))
        for d in ("agents", "LICENSE", "LICENSE-CC-BY-SA-4.0"):
            (old.parent / d).symlink_to(HERE.parents[2] / d)
        for a in (["init", "-q"], ["add", "-A"], ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "core.hooksPath=/dev/null", "commit", "-qm", "a copy"]):
            subprocess.run(["git", "-C", str(old.parent), *a], check=True)
        c = old / "bonsai-garden-core-plugin" / "scripts" / "test_no_lock.py"
        text = c.read_text("utf-8")
        row("M the place of the planted fault is found", text.count("return T.NOT_RUN") >= 1, f"{text.count('return T.NOT_RUN')} times")
        c.write_text(text.replace("return T.NOT_RUN", "return 0"), encoding="utf-8")
        rc, out = run(c)
        row("M the old exit 0 put back is seen", "SKIP" in out and not says(rc, out), f"exit {rc}: {out}")
        c = old / "bonsai-garden-core-plugin" / "scripts" / "test_package.py"
        text = c.read_text("utf-8")
        row("M the second place is found", text.count("        return NOT_RUN\n    return 0\n") == 1, "not once")
        c.write_text(text.replace("        return NOT_RUN\n    return 0\n", "        return 0\n    return 0\n"), encoding="utf-8")
        rc, out = end(c.parent, "good", "D3")
        row("M a part left out that ends with 0 is seen", "SKIP" in out and not says(rc, out), f"exit {rc}: {out}")
    print("ALL PASS" if not WRONG else f"{len(WRONG)} FAILED")
    return 1 if WRONG else 0


if __name__ == "__main__":
    sys.exit(main())
