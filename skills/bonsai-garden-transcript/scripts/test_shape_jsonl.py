#!/usr/bin/env python3
# ---
# id: 01MB0KN8SQ24PSMZDWGQJRMZJ5
# title: test_shape_jsonl.py — a transcript gets its id in an installed package and in a core checkout
# type: script
# tended-by: baisai
# created: 2026-12-29
# updated: 2026-12-29
# copyright: © 2026 Bonsai Garden · bon-sai.garden
# ---
"""
    python3 -B test_shape_jsonl.py                       from a core checkout: the core way, and a package laid out by hand
    python3 -B test_shape_jsonl.py --package X [X …]     each built .skill or .plugin, unpacked where no core stands above

No key, no network. Needs node.
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

sys.dont_write_bytecode = True
SKILL = Path(__file__).resolve().parent.parent
NAME = "bonsai-garden-transcript"
RULE = SKILL.parent.parent / "tools" / "ulid.py"  # core's own check, when this test stands in a core checkout
ID = re.compile(r"^id: \"?([0-7][0-9A-HJKMNP-TV-Z]{25})\"?$", re.M)
bad: list[str] = []


def row(name: str, ok: bool, why: str = "") -> None:
    print(("ok    " if ok else "FAIL  ") + name + ("" if ok else f": {why}"))
    if not ok:
        bad.append(name)


def shape(skill: Path, out: Path, env: dict | None = None) -> subprocess.CompletedProcess:
    record = out.parent / "session.jsonl"
    says = [("user", "hello"), ("assistant", [{"type": "text", "text": "good morning"}])]
    record.write_text(
        "".join(
            json.dumps(
                {
                    "type": w,
                    "timestamp": f"2026-12-29T09:00:0{i}Z",
                    "sessionId": "s",
                    "message": {"role": w, "content": c},
                }
            )
            + "\n"
            for i, (w, c) in enumerate(says)
        )
    )
    cmd = [
        sys.executable,
        "-B",
        str(skill / "scripts" / "shape-jsonl.py"),
        "--input",
        str(record),
        "--output",
        str(out),
        "--slug",
        "bonsai",
        "--title",
        "A test",
    ]
    return subprocess.run(cmd, capture_output=True, text=True, env=env, cwd=out.parent)


def gets_an_id(name: str, skill: Path, td: Path) -> None:
    out = td / "session.md"
    out.unlink(missing_ok=True)
    r = shape(skill, out)
    first = ID.search(out.read_text()) if out.is_file() else None
    row(f"{name}: a new transcript gets an id", r.returncode == 0 and first is not None, r.stderr.strip()[-300:])
    if first:
        if RULE.is_file():
            c = subprocess.run([sys.executable, "-B", str(RULE), "check", str(out)], capture_output=True, text=True)
            row(f"{name}: core's ulid.py takes the id", c.returncode == 0, (c.stdout + c.stderr).strip()[-300:])
        r = shape(skill, out)
        again = ID.search(out.read_text())
        row(
            f"{name}: shaped again, the id stays",
            r.returncode == 0 and again is not None and again[1] == first[1],
            r.stderr.strip()[-300:],
        )
        out.unlink()
        shape(skill, out)
        other = ID.search(out.read_text())
        row(f"{name}: another new file gets another id", other is not None and other[1] != first[1])


def alone(d: Path) -> None:
    """A test that finds a core above the package proves nothing."""
    if any((p / "tools" / "ulid.py").is_file() and (p / "LAYERS.md").is_file() for p in d.resolve().parents):
        sys.exit(f"STOPPED: a core checkout stands above {d}")


with tempfile.TemporaryDirectory() as t:
    td = Path(t)
    alone(td / "x")
    if "--package" in sys.argv:
        given = sys.argv[sys.argv.index("--package") + 1 :]
        if not given:
            sys.exit("--package needs an archive")
        for i, a in enumerate(given):
            d = td / str(i)
            zipfile.ZipFile(a).extractall(d)
            found = [p.parent for p in d.rglob("SKILL.md") if p.parent.name == NAME]
            row(f"{Path(a).name} holds the skill once", len(found) == 1, str(found))
            for skill in found:
                gets_an_id(Path(a).name, skill, d)
    else:
        core = next((p for p in SKILL.parents if (p / "LAYERS.md").is_file()), None)
        if core is None:
            sys.exit("no core checkout here; name a built package with --package")
        gets_an_id("a core checkout", SKILL, td)
        pkg = td / "installed" / NAME
        shutil.copytree(SKILL, pkg)
        kit = pkg / "scripts" / "integrity" / "bonsai-garden-sign" / "lib"
        shutil.copytree(core / "skills" / "bonsai-garden-sign" / "lib", kit)
        gets_an_id("a package", pkg, td)
        rule = kit / "ulid-rule.mjs"
        good = rule.read_text()
        out = td / "session.md"
        for what, text in (
            ("gives something that is no id", "export const newUlid = () => 'not-an-id';\n"),
            ("fails", "throw new Error('broken');\n"),
        ):
            out.unlink(missing_ok=True)
            rule.write_text(text)
            r = shape(pkg, out)
            row(
                f"a generator that {what}: refused, no file",
                r.returncode == 1 and "gave no id" in r.stderr and not out.exists(),
                r.stderr.strip()[-300:],
            )
        rule.write_text(good)
        r = shape(pkg, out, env={"PATH": str(td), "HOME": str(td), "TMPDIR": str(td)})
        row(
            "no node: said so, no file",
            r.returncode == 1 and "node was not found" in r.stderr and not out.exists(),
            r.stderr.strip()[-300:],
        )
        rule.unlink()
        r = shape(pkg, out)
        row(
            "neither kit nor core: refused, no file",
            r.returncode == 1 and "no core root" in r.stderr and not out.exists(),
            r.stderr.strip()[-300:],
        )
        # a planted core above the package is not run while the kit is there
        rule.write_text(good)
        (td / "installed" / "tools").mkdir()
        (td / "installed" / "LAYERS.md").write_text("planted\n")
        (td / "installed" / "tools" / "ulid.py").write_text("raise SystemExit('planted code ran')\n")
        r = shape(pkg, out)
        row("a core planted above the package is not run", r.returncode == 0 and out.is_file(), r.stderr.strip()[-300:])
print(f"{'FAILED ' + str(len(bad)) if bad else 'all hold'}")
sys.exit(bool(bad))
