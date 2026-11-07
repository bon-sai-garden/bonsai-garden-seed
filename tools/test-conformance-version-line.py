#!/usr/bin/env python3
# ---
# id: 01M61SF1HV24HV2G3NEFQMVQTP
# title: check-shintai-conformance holds every version a body presents as its own to the body's
# type: script
# tended-by: baisai
# created: 2026-10-28
# updated: 2026-11-02
# ---
"""test-conformance-version-line.py: the gardener, 2026-10-28. Zensai-san 3.0.11.1, public since 13:43, said 3.0.11 in
SKILL.md, in MANIFEST.json and in every frontmatter, and 3.0.10 in about-me's `## Version` footer; in his test he
believed he had run 3.0.10.1. "This version mismatch is a no-go. Pls add a gate that prevents drift."

The property: each version a package presents as its own equals the body's version, SKILL.md's `version:`. One
function, version_lock_problems, runs on a source tree, on an installed body (stamped, with a MANIFEST.json), on an
archive (--packaged) and on package.py's stage. These cases replay Zensai-san's shape (a changelog with `## X — date`
headings, procedures that move with the body, an about-me footer) in a fixture, drift one location at a time, and
require each to be named by file, line and value; a body where every line says the same version passes; each named
exemption is listed and checked, never skipped; and the last cases run mutants of the gate with one comparison dropped
each, and require them to miss the real finding: a test that cannot fail is not a test.

    python3 tools/test-conformance-version-line.py
"""

import json
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

TOOL = Path(__file__).resolve().parent / "check-shintai-conformance.py"
INTEGRITY = "> **Integrity first.** Run the check."
ok_all = True


def check(name, ok, detail=""):
    global ok_all
    ok_all &= bool(ok)
    print(f"  [{'PASS' if ok else 'FAIL'}] {name}" + (f" — {detail}" if detail else ""))


def body(version="3.0.11", *, stamped=False, build=None, footer=None, skill_footer=None, changelog_head=None,
         changelog=True, procedure=None, manifest=None, extra=()):
    """A fixture body in Zensai-san's shape. `stamped`: the installed form, frontmatter M.m.p and a stamp line of
    `build` (default `<version>.1-20261028T1208Z`), MANIFEST.json beside it unless `manifest` is given."""
    d = Path(tempfile.mkdtemp(prefix="conf-vline-")) / "orma"
    (d / "references" / "procedures").mkdir(parents=True)
    (d / "identity").mkdir()
    (d / "memory").mkdir()
    mmp = re.match(r"^\d+\.\d+\.\d+", version).group(0)
    build = build or f"{version}.1-20261028T1208Z"
    head = f"---\nname: orma\nversion: '{mmp}'\n---\n" if stamped else f"---\nname: orma\nversion: {version}\n---\n"
    stamp = f"> Installed build: {build} · body 1234abcd\n\n" if stamped else ""
    foot = "" if skill_footer is None else f"\n## Version\n\n{skill_footer}\n"
    (d / "SKILL.md").write_text(head + stamp + INTEGRITY + "\n\n# orma\n\nA fixture.\n" + foot)
    footer = f"**{version}** — the history is in changelog.md; read it only when asked." if footer is None else footer
    (d / "references" / "about-me.md").write_text(
        f"---\nid: x\ntitle: About orma\ntype: constitution\nversion: {version}\n---\n# About orma\n\nWho I am.\n\n"
        f"## Version\n\n{footer}\n"
    )
    if changelog:
        newest = f"## {version} — 2026-10-28: the newest" if changelog_head is None else changelog_head
        (d / "references" / "changelog.md").write_text(
            f"---\nid: c\ntitle: changelog\ntype: changelog\n---\n\n# Changelog\n\n{newest}\n\n- a line\n\n"
            f"## 3.0.10 — 2026-10-27: the one before\n\n- Every version line moves to 3.0.10.\n"
        )
    pv = version if procedure is None else procedure
    (d / "references" / "procedures" / "sparring.md").write_text(
        f"---\nid: p\ntitle: sparring\ntype: procedure\nversion: {pv}\n---\n# Sparring\n"
    )
    (d / "memory" / "working-state.md").write_text("---\nid: w\ntitle: ws\ntype: working-state\nversion: 7.26\n---\n")
    if stamped:
        data = {"slug": "orma", "version": mmp, "build": build, "algorithm": "sha256", "files": {}}
        if manifest:
            data.update(manifest)
        (d / "MANIFEST.json").write_text(json.dumps(data, indent=2, sort_keys=True) + "\n")
    for rel, text in extra:
        (d / rel).parent.mkdir(parents=True, exist_ok=True)
        (d / rel).write_text(text)
    return d


def run(target, tool=TOOL, packaged=False):
    cmd = [sys.executable, str(tool), "--keys", "garden"] + (["--packaged"] if packaged else []) + [str(target)]
    r = subprocess.run(cmd, capture_output=True, text=True)
    run.rc = r.returncode
    return r.stdout + r.stderr


def warned(out):
    """On disk (a seat's entry), drift is a loud note, `! WARN version drift …`, never a `- ` problem line (the gardener,
    2026-10-29: "we cannot have 15 kin stop working. We need a loud warning."); packaged, it stays a problem."""
    lines = out.splitlines()
    return any(l.strip().startswith("! WARN version drift") for l in lines) and not any(
        l.strip().startswith("- ") and "version drift:" in l for l in lines
    )


def drifts(out):
    return [l.strip() for l in out.splitlines() if "version drift:" in l or "version lock:" in l]


def names(out, *wants):
    ds = drifts(out)
    return all(any(w in d for d in ds) for w in wants) and bool(ds)


print("source tree")
out = run(body())
check("every line at 3.0.11 passes", not drifts(out), out.strip()[-300:])
out = run(body(footer="**3.0.10** — the history is in changelog.md; read it only when asked."))
check("Zensai-san's case: about-me's `## Version` footer at 3.0.10 is named with file, line and value",
      names(out, "references/about-me.md:13 (## Version) says 3.0.10, the body is 3.0.11"), "\n".join(drifts(out)))
out = run(body(footer="**see frontmatter** — the history is in changelog.md."))
check("a footer that names no version makes no claim", not drifts(out), "\n".join(drifts(out)))
out = run(body(skill_footer="**3.0.10** — the history is in references/changelog.md."))
check("SKILL.md's own `## Version` entry at 3.0.10 is named", names(out, "SKILL.md:", "(## Version) says 3.0.10"))
out = run(body(changelog_head="## 3.0.10 — 2026-10-28: the newest"))
check("the changelog's newest entry at 3.0.10 is named", names(out, "references/changelog.md:9 (newest entry) says 3.0.10"))
out = run(body(changelog_head="- **3.0.10** (2026-10-28, Orma) — a list-item changelog"))
check("a list-item changelog (`- **3.0.10** (…)`) is read the same", names(out, "(newest entry) says 3.0.10"))
out = run(body(changelog_head="- **3.0.11** (2026-10-28, Orma) — a list-item changelog"))
check("a list-item changelog at the body's version passes", not drifts(out))
d = body()
(d / "references" / "changelog.md").write_text("---\nid: c\ntitle: changelog\ntype: changelog\n---\n\n# Changelog\n\n## the newest, with no number\n\n- a line that names nothing\n")
out = run(d)
check("a changelog with no version entry at all is a finding", names(out, "references/changelog.md names no version entry"))
out = run(body(changelog=False))
check("no changelog is no claim (the file is not required)", not drifts(out))
out = run(body(procedure="3.0.10"))
check("a procedure left at 3.0.10 is named", names(out, "references/procedures/sparring.md:5 (version:) says 3.0.10"))
out = run(body(procedure="3.0.0.4-rc"))
check("the old build-counted form (3.0.0.4-rc) in a 3.0.11 body is the body's old number, named",
      names(out, "sparring.md:5 (version:) says 3.0.0.4-rc"))
out = run(body(procedure="draft"))
check("a `version:` that is not a version is a finding", names(out, "sparring.md:5 (version:) says 'draft', which is not a version"))

print("exemptions: declared, listed, checked")
out = run(body(extra=[
    ("references/a-spec.md", "---\nid: s\ntitle: spec\ntype: spec\nversion: 3.0.2\n---\n# s\n"),
    ("patterns.md", "---\nid: q\ntitle: patterns\ntype: patterns\nversion: 3.5.1\n---\n# p\n"),
    ("identity/bunshin-attestation.md", "---\nid: a\ntitle: att\ntype: attestation\nversion: 3.0.0\n---\n# a\n"),
    ("references/witness.md", "---\nid: w\ntitle: witness\ntype: witness-cv\nversion: 1.2.1\n---\n# w\n"),
    ("skills/sub/SKILL.md", "---\nname: sub\nversion: 1.0\n---\n# sub\n"),
]))
check("type spec, patterns, attestation in the body's 3.x line; a 1.2.1 outside it; skills/ and memory/: no drift",
      not drifts(out), "\n".join(drifts(out)))
out = run(body(extra=[("references/a-spec.md", "---\nid: s\ntitle: spec\ntype: spec\nversion: 3.0.2\nversion-locked-with: SKILL.md\n---\n# s\n")]))
check("version-locked-with SKILL.md beats the type exemption: the spec at 3.0.2 is named",
      names(out, "references/a-spec.md:5 (version:, version-locked-with) says 3.0.2"))
out = run(body(extra=[("references/witness.md", "---\nid: w\ntitle: witness\ntype: witness-cv\nversion: 1.2.1\nversion-locked-with: references/about-me.md\n---\n# w\n")]))
check("version-locked-with the constitution beats the MAJOR-line exemption: 1.2.1 is named",
      names(out, "references/witness.md:5 (version:, version-locked-with) says 1.2.1"))
out = run(body(extra=[("references/a-spec.md", "---\nid: s\ntitle: spec\ntype: spec\nversion: draft\n---\n# s\n")]))
check("an exempt type whose version is not a version is a finding (checked, never skipped)",
      names(out, "references/a-spec.md:5 (version:) says 'draft', which is not a version"))

# the exemptions are listed, not silent: the function the builder prints from
sys.path.insert(0, str(TOOL.parent))
import importlib.util

spec = importlib.util.spec_from_file_location("gate_under_test", TOOL)
gate = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gate)
own = gate.own_version_lines(body(extra=[
    ("references/a-spec.md", "---\nid: s\ntitle: spec\ntype: spec\nversion: 3.0.2\n---\n# s\n"),
    ("references/witness.md", "---\nid: w\ntitle: witness\ntype: witness-cv\nversion: 1.2.1\n---\n# w\n"),
]))
check("own_version_lines names each exempt file with its line, value and the exemption",
      any("references/a-spec.md:5 version 3.0.2, its own (type spec" in o for o in own)
      and any("references/witness.md:5 version 1.2.1, its own (outside the body's 3.x line)" in o for o in own)
      and any(o.startswith("memory/:") for o in own), "\n".join(own))

# the gardener, 2026-11-01: the pot's bundle copies core's routines.md (3.5.3) and codex.md into every body's assets/, and
# the 2.24.2 lock counted the routines copy (the body's 3.x line) as the body's own number, so the crew plugin refused on
# every kin. "we need to change the routine so that it accepts shared documents within a shintai even though they may be
# signed by a kin (You or Tasai)". A shared document is the garden's own word, `tended-by: workshop`: it versions where it lives.
print("shared documents in a shintai: versioned where they live")
SHARED = ("assets/routines.md", "---\nid: r\ntitle: Routines\ntype: routines\ntended-by: workshop\nversion: 3.5.3\nstatus: active\n---\n# r\n")
SHARED_CODEX = ("assets/codex.md", "---\nid: c\ntitle: Codex\ntype: codex\ntended-by: workshop\nversion: 1.5.2\nstatus: active\n---\n# c\n")
out = run(body(version="3.1.0", extra=[SHARED, SHARED_CODEX]))
check("a shared document (tended-by workshop) at 3.5.3 in a 3.1.0 body, and a codex at 1.5.2: no drift",
      not drifts(out), "\n".join(drifts(out)))
out = run(body(version="3.1.0", stamped=True, extra=[SHARED, SHARED_CODEX]))
check("installed (stamped, MANIFEST.json beside): the same shared documents pass", not drifts(out), "\n".join(drifts(out)))
out = run(body(version="3.1.0", stamped=True, extra=[SHARED, SHARED_CODEX]), packaged=True)
check("--packaged: the same shared documents pass", not drifts(out), "\n".join(drifts(out)))
out = run(body(version="3.1.0", extra=[("assets/routines.md", SHARED[1].replace("tended-by: workshop", "tended-by: orma"))]))
check("the same file tended by the body's own kin is the body's: 3.5.3 is named",
      names(out, "assets/routines.md:6 (version:) says 3.5.3, the body is 3.1.0"), "\n".join(drifts(out)))
out = run(body(version="3.1.0", extra=[("references/procedures/own.md", SHARED[1].replace("tended-by: workshop", "tended-by: orma"))]))
check("a body's own procedure at 3.5.3 is named (the exemption is the workshop's word, not a path)",
      names(out, "references/procedures/own.md:6 (version:) says 3.5.3, the body is 3.1.0"), "\n".join(drifts(out)))
out = run(body(version="3.1.0", extra=[("assets/routines.md", SHARED[1].replace("3.5.3", "latest"))]))
check("a shared document whose version is not a version is a finding (checked, never skipped)",
      names(out, "assets/routines.md:6 (version:) says 'latest', which is not a version"), "\n".join(drifts(out)))
out = run(body(version="3.1.0", extra=[("assets/routines.md", SHARED[1].replace("status: active", "status: active\nversion-locked-with: SKILL.md"))]))
check("version-locked-with SKILL.md beats the shared-document exemption: 3.5.3 is named",
      names(out, "assets/routines.md:", "says 3.5.3"), "\n".join(drifts(out)))
own = gate.own_version_lines(body(version="3.1.0", extra=[SHARED, SHARED_CODEX]))
check("own_version_lines names each shared document with its line, value and the exemption",
      any("assets/routines.md:6 version 3.5.3, its own (shared document" in o for o in own)
      and any("assets/codex.md:6 version 1.5.2, its own (shared document" in o for o in own), "\n".join(own))

# Fuji-shin's round, 2026-11-02 (C1-C3, C8, C11): the exemption above was the header alone, so any markdown file of a body, bar
# SKILL.md and about-me, that said `tended-by: workshop` passed the lock at any version, a stale number in the body's own line
# included. A header is a claim. The checker sees one body and no list, so it holds the place: the bundle puts the shared
# documents directly under assets/, and a header anywhere else is the body's own file, versioned with the body. The builder
# sees the list, so it holds the rest (workshop_header_strays, which package.py hands the body's bundle destinations).
print("a header is a claim: tended-by workshop outside the bundle's place is the body's own file")
LIE = "---\nid: l\ntitle: A lie\ntype: procedure\ntended-by: workshop\nversion: 3.0.1\nstatus: active\n---\n# l\n"
for where in ("references/lie.md", "references/procedures/lie.md", "identity/lie.md", "assets/sub/lie.md"):
    out = run(body(version="3.1.0", extra=[(where, LIE)]))
    check(f"a lying header at {where} (tended-by workshop, 3.0.1 in a 3.1.0 body) is the body's own: 3.0.1 is named",
          names(out, f"{where}:6 (version:) says 3.0.1, the body is 3.1.0"), "\n".join(drifts(out)))
out = run(body(version="3.1.0", stamped=True, extra=[("references/lie.md", LIE)]), packaged=True)
check("--packaged: the same lie is named too", names(out, "references/lie.md:6 (version:) says 3.0.1, the body is 3.1.0"),
      "\n".join(drifts(out)))
out = run(body(version="3.1.0", extra=[("assets/other.md", LIE)]))
check("known limit: a header directly under assets/ passes the checker, which sees no bundle list (the builder holds it by name)",
      not drifts(out), "\n".join(drifts(out)))
own = gate.own_version_lines(body(version="3.1.0", extra=[("references/lie.md", LIE)]))
check("own_version_lines lists no exemption for the lie", not any("references/lie.md" in o for o in own), "\n".join(own))

DESTS = {"assets/routines.md", "assets/codex.md"}
strays = gate.workshop_header_strays(body(version="3.1.0", extra=[SHARED, SHARED_CODEX]), DESTS)
check("workshop_header_strays: the bundle's own destinations are no strays", strays == [], "\n".join(strays))
liar = body(version="3.1.0", extra=[SHARED, SHARED_CODEX, ("references/lie.md", LIE), ("assets/lie.md", LIE),
                                    ("memory/lie.md", LIE.replace("3.0.1", "3.1.0")),
                                    ("references/quoted.md", LIE.replace("tended-by: workshop", 'tended-by: "workshop"'))])
strays = gate.workshop_header_strays(liar, DESTS)
check("... a file that says tended-by workshop and is no destination is named, whatever its version, place or quotes",
      strays == ["assets/lie.md", "memory/lie.md", "references/lie.md", "references/quoted.md"], "\n".join(strays))
strays = gate.workshop_header_strays(liar, DESTS | {"assets/lie.md"})
check("... a destination the list names for this body is no stray, and only that one", "assets/lie.md" not in strays and len(strays) == 3,
      "\n".join(strays))
strays = gate.workshop_header_strays(liar, set())
check("... with no bundle every workshop header is a stray (a body the list gives nothing)", len(strays) == 6, "\n".join(strays))
check("... a body that says tended-by of its own kin only has none", gate.workshop_header_strays(body(version="3.1.0"), DESTS) == [])

print("installed body (stamped, MANIFEST.json beside)")
out = run(body(stamped=True))
check("stamp 3.0.11.1 against 3.0.11 everywhere passes", not drifts(out), "\n".join(drifts(out)))
out = run(body(stamped=True, footer="**3.0.10** — the history is in changelog.md."))
check("installed: the footer at 3.0.10 is named against the stamp's 3.0.11.1",
      names(out, "references/about-me.md:13 (## Version) says 3.0.10, the body is 3.0.11.1"))
out = run(body(stamped=True, changelog_head="## 3.0.11.1 — 2026-10-28: names the build"))
check("installed: a changelog naming the stamp's own build is no drift", not drifts(out))
out = run(body(stamped=True, changelog_head="## 3.0.11.2 — 2026-10-28: another build"))
check("installed: a changelog naming another build of the stamp's version is named", names(out, "(newest entry) says 3.0.11.2"))
out = run(body(stamped=True, manifest={"version": "3.0.10"}))
check("MANIFEST.json's version at 3.0.10 is named with its line", names(out, "MANIFEST.json:", "(version) says 3.0.10"))
out = run(body(stamped=True, manifest={"build": "3.0.10.1-20261028T1208Z"}))
check("MANIFEST.json's build at 3.0.10.1 is named", names(out, "MANIFEST.json:", "(build) says 3.0.10.1-20261028T1208Z"))
out = run(body(stamped=True, manifest={"build": "3.0.11.1-20261028T1209Z"}))
check("MANIFEST.json's build of another time than the stamp's is named",
      names(out, "(build) says 3.0.11.1-20261028T1209Z, the stamp line says 3.0.11.1-20261028T1208Z"))
d = body(stamped=True)
(d / "SKILL.md").write_text((d / "SKILL.md").read_text().replace("version: '3.0.11'", "version: '3.0.10'"))
out = run(d)
check("a stamped carrier whose frontmatter says 3.0.10 under a 3.0.11.1 stamp is named",
      names(out, "SKILL.md:3 (version:) says 3.0.10, its stamp line says 3.0.11.1"))

print("at a seat's entry (on disk): drift is a loud warning, never a stop (the gardener, 2026-10-29)")
out = run(body(footer="**3.0.10** — the history is in changelog.md; read it only when asked."))
check("on disk, the footer at 3.0.10 is a `! WARN version drift` note, not a `- ` problem line",
      warned(out) and names(out, "references/about-me.md:13 (## Version) says 3.0.10"), "\n".join(l for l in out.splitlines() if "drift" in l)[:300])
out_clean = run(body())
out_drift = run(body(footer="**3.0.10** — the history is in changelog.md; read it only when asked."))
check("on disk, drift alone changes no verdict: the drifting body ends as the clean one does (the seals and the other checks still decide)",
      out_drift.splitlines()[0].split()[0] == out_clean.splitlines()[0].split()[0],
      f"{out_clean.splitlines()[0][:60]!r} vs {out_drift.splitlines()[0][:60]!r}")
out = run(body(procedure="3.0.10"))
check("on disk, a procedure at 3.0.10 is the same loud note", warned(out))

print("archive (--packaged): the whole version line read out of the zip")
d = body(stamped=True, footer="**3.0.10** — the history is in changelog.md.")
z = d.parent / "orma.skill"
with zipfile.ZipFile(z, "w") as zf:
    for f in sorted(d.rglob("*")):
        if f.is_file():
            zf.write(f, "orma/" + f.relative_to(d).as_posix())
out = run(z, packaged=True)
check("the footer at 3.0.10 is named out of the archive, marked (packaged)",
      names(out, "references/about-me.md:13 (## Version) says 3.0.10", "(packaged)"), "\n".join(drifts(out)))
d = body(stamped=True, manifest={"version": "3.0.10"})
z = d.parent / "orma.skill"
with zipfile.ZipFile(z, "w") as zf:
    for f in sorted(d.rglob("*")):
        if f.is_file():
            zf.write(f, "orma/" + f.relative_to(d).as_posix())
out = run(z, packaged=True)
check("MANIFEST.json's version is read out of the archive too", names(out, "MANIFEST.json:", "(version) says 3.0.10", "(packaged)"))

print("every line says 3.1.0")
out = run(body("3.1.0", changelog_head="## 3.1.0 — 2026-10-29: the bump"))
check("a source body where every line says 3.1.0 passes", not drifts(out), "\n".join(drifts(out)))
out = run(body("3.1.0", stamped=True, changelog_head="## 3.1.0 — 2026-10-29: the bump"))
check("its install (3.1.0.1 stamped) passes", not drifts(out), "\n".join(drifts(out)))

print("a body with no SKILL.md (Mori-shin's M-B, 2026-10-29)")
empty = Path(tempfile.mkdtemp(prefix="conf-vline-empty-")) / "orma"
empty.mkdir()
out = run(empty)
try:
    scan = gate._version_line_scan(empty)
except Exception as e:  # the unfixed tool: UnboundLocalError; the row must go red, not the file
    scan = f"{type(e).__name__}: {e}"
check("an empty folder is reported by the structure checks, not by a traceback (the scan returned a name it had not bound), and the scan itself answers ([], [])",
      "Traceback" not in out and "UnboundLocalError" not in out and "SKILL.md" in out and run.rc != 0 and scan == ([], []),
      f"rc {run.rc}; scan {scan!r}; {out.strip()[-240:]}")

print("the mutants: each comparison dropped must let its real finding through")
src = TOOL.read_text(encoding="utf-8")
for label, pattern, repl, case, want in (
    ("no `## Version` entry rule", r"if ent and not _versions_agree\(full, ent\[0\], stamped\):\n            drift\(_rel\(about",
     "if False:\n            drift(_rel(about", body(footer="**3.0.10** — x"), "(## Version) says 3.0.10"),
    ("no changelog rule", r"elif not _versions_agree\(full, ent\[0\], stamped\):\n            drift\(\"references/changelog.md\"",
     "elif False:\n            drift(\"references/changelog.md\"", body(changelog_head="## 3.0.10 — x"), "(newest entry) says 3.0.10"),
    ("no frontmatter rule for the body's files", r"if not _versions_agree\(full, v, stamped\):\n            drift\(rel, line",
     "if False:\n            drift(rel, line", body(procedure="3.0.10"), "sparring.md:5 (version:) says 3.0.10"),
    ("no MANIFEST.json version rule", r"if isinstance\(mv, str\) and mv != mmp\.group\(1\):", "if False:",
     body(stamped=True, manifest={"version": "3.0.10"}), "(version) says 3.0.10"),
    ("no stamp-against-frontmatter rule", r"if stamped and _ver_tuple\(full\) != _ver_tuple\(sv\):", "if False:",
     None, "its stamp line says 3.0.11.1"),
    ("no not-a-version rule", r"if raw is not None:  # a `version:` whose value", "if False:  # a `version:` whose value",
     body(procedure="draft"), "which is not a version"),
):
    if case is None:
        case = body(stamped=True)
        (case / "SKILL.md").write_text((case / "SKILL.md").read_text().replace("version: '3.0.11'", "version: '3.0.10'"))
    mutated, n = re.subn(pattern, repl, src)
    check(f"the mutation point exists in the gate (one site): {label}", n == 1, f"{n} sites")
    if n != 1:
        continue
    check(f"the gate finds it: {label}", names(run(case), want))
    mdir = Path(tempfile.mkdtemp(prefix="conf-mutant-"))
    for f in TOOL.parent.iterdir():  # the gate may import siblings; copy the directory, mutate one file
        if f.is_file() and f.suffix == ".py":
            shutil.copy2(f, mdir / f.name)
    (mdir / TOOL.name).write_text(mutated, encoding="utf-8")
    check(f"the mutant ({label}) misses the real finding, so the case above can fail", not names(run(case, tool=mdir / TOOL.name), want))

print("\nall hold" if ok_all else "\nFAIL")
sys.exit(0 if ok_all else 1)
