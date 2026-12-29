#!/usr/bin/env python3
# ---
# id: 01MAYMNPE4T88B6Y19DBMVWYRP
# title: test_unit_files.py — the verifier's pages in a package, and the room under 200 files
# type: script
# tended-by: baisai
# created: 2026-12-28
# updated: 2026-12-28
# ---
"""test_unit_files.py — which of the verifier's reference pages a package carries, and what the builder says near 200 files.

The Claude app refuses a skill of more than 200 files. On 28 December 2026 Bonsai's unit held 201: three new files of the
verifier and their seals. Of the verifier's pages only the ones its programs send a reader to travel (package.py, _verifier_pages).

    python3 -B test_unit_files.py        no key, no gate, no network; everything in a scratch folder

Rows: U1 the pages of core as it stands · U2 a page a program names travels, with its seal · U3 one nobody names stays ·
U4 a program that names none refuses · U5 196 files say nothing, 197 and 200 are said, 201 refuses. M: the rule taken out, and seen.
"""

import contextlib
import importlib.util
import io
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
SOURCE = (HERE / "package.py").read_text(encoding="utf-8")
WRONG: list[str] = []


def load(old: str = "", new: str = ""):
    assert not old or SOURCE.count(old) == 1, f"the planted fault's text stands {SOURCE.count(old)} times"
    spec = importlib.util.spec_from_file_location("package_under_test", HERE / "package.py")
    mod = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = mod
    exec(compile(SOURCE.replace(old, new) if old else SOURCE, str(HERE / "package.py"), "exec"), mod.__dict__)
    mod._tracked = lambda p: Path(p).is_file()  # the scratch is no checkout; what is committed is test_package.py's to hold
    return mod


def staged(mod, tmp: Path, programs: Path, pages: Path) -> set[str]:
    """The names under references/ after the rule ran over these programs and these pages."""
    integrity = Path(tempfile.mkdtemp(dir=tmp)) / "scripts" / "integrity"
    home = integrity / "bonsai-garden-sign"
    home.mkdir(parents=True)
    mod._cp(mod.VERIFY_MANIFEST, integrity / mod.VERIFY_MANIFEST.name)
    for n in ("bin", "lib", "custody"):
        if (programs / n).is_dir():
            for f in (programs / n).glob("*.mjs"):
                mod._cp(f, home / n / f.name)
    mod._verifier_pages(pages, home)
    return {f.name for f in (home / "references").iterdir()}


def planted(tmp: Path, says: str) -> Path:
    src = Path(tempfile.mkdtemp(dir=tmp))
    (src / "lib").mkdir()
    (src / "lib" / "a.mjs").write_text(f"// {says}\n")
    (src / "references").mkdir()
    for n in ("trust-anchor", "named", "unnamed", "identity"):
        (src / "references" / f"{n}.md").write_text(n)
        (src / "references" / f".{n}.md.bonsaisig").write_text("{}")
    return src


def with_seal(*names: str) -> set[str]:
    return {x for n in names for x in (f"{n}.md", f".{n}.md.bonsaisig")}


def rows(mod, tmp: Path) -> dict[str, bool]:
    out: dict[str, bool] = {}
    out["U1 core's own pages: the two a check needs"] = staged(mod, tmp, mod.SIGN_DIR, mod.SIGN_DIR / "references") == with_seal("seal-v2", "trust-anchor")
    src = planted(tmp, "see ../references/named.md, and a skill's references/identity.md")
    got = staged(mod, tmp, src, src / "references")  # the check itself names trust-anchor.md
    out["U2 a named page travels, with its seal"] = with_seal("named", "trust-anchor") <= got
    out["U3 an unnamed page and the skill's identity stay"] = not got & with_seal("unnamed", "identity")
    blind = planted(tmp, "names nothing")
    check, mod.VERIFY_MANIFEST = mod.VERIFY_MANIFEST, blind / "lib" / "a.mjs"
    try:
        staged(mod, tmp, blind, blind / "references")
        out["U4 no page named at all: refused"] = False
    except mod.Refused:
        out["U4 no page named at all: refused"] = True
    finally:
        mod.VERIFY_MANIFEST = check
    for n, want in ((196, "silent"), (197, "said"), (200, "said"), (201, "refused")):
        d = Path(tempfile.mkdtemp(dir=tmp))
        for i in range(n):
            (d / f"{i}.txt").touch()
        said = io.StringIO()
        try:
            with contextlib.redirect_stdout(said):
                mod._within_file_ceiling("a unit", d)
            is_ = "said" if f"{n} files" in said.getvalue() else "silent"
        except mod.Refused:
            is_ = "refused"
        out[f"U5 {n} files: {want}"] = is_ == want
    return out


FAULTS = [
    ("the builder asks the rule (its text only)", 'if n == "references":', 'if n == "no such name":', None),
    ("the pages picked by no rule", "for page in sorted(named):", "for page in sorted(p.name for p in src.glob('*.md')):", "U3"),
    ("the skill's identity travels", 'said)) - PAGES_AT_HOME', "said))", "U3"),
    ("a page without its seal", "not _cp_sealed(src / page,", "not _cp(src / page,", "U2"),
    ("a rule gone blind passes", 'if not (home / "references").is_dir():', "if False:", "U4"),
    ("nothing said near the limit", "if WARN_UNIT_FILES <= n <= MAX_UNIT_FILES:", "if False:", "U5 197"),
    ("the limit itself", "    if n > MAX_UNIT_FILES:", "    if False:", "U5 201"),
]

with tempfile.TemporaryDirectory() as t:
    tmp = Path(t)
    for name, ok in rows(load(), tmp).items():
        print(("PASS  " if ok else "FAIL  ") + name)
        if not ok:
            WRONG.append(name)
    for name, old, new, row in FAULTS:
        if row is None:  # the call in stage_unit: held by its text here, by the whole build in the stranger walk
            ok = SOURCE.count(old) == 1
        else:
            try:
                ok = any(k.startswith(row) and not v for k, v in rows(load(old, new), tmp).items())
            except FileNotFoundError:
                ok = row == "U4"
        print(("PASS  M " if ok else "FAIL  M ") + name)
        if not ok:
            WRONG.append(name)
print("ALL PASS" if not WRONG else f"FAILED: {len(WRONG)}: {'; '.join(WRONG)}")
sys.exit(bool(WRONG))
