#!/usr/bin/env python3
# ---
# id: 01M843XTTBGSB9DGMV0KS94NG5
# title: resolve.py acceptance — the default gesture's case table, the vocabulary's invariants, the CLI, colour parity with resolve.mjs
# type: script
# tended-by: baisai
# created: 2026-11-23
# updated: 2026-11-23
# copyright: © 2026 Bonsai Garden · bon-sai.garden
# ---
"""test-resolve.py — drives scripts/resolve.py through resolve-cases.json (the table resolve.mjs is
held to as well), checks default/vocabulary.json's invariants, runs the CLI table from a foreign
directory, and sweeps a colour grid through both twins so they cannot round apart. Exit 0 = all
passed. Writes no bytecode beside the scripts (an installed package holds exactly its sealed files).

    python3 -B skills/bonsai-garden-gesture/scripts/test-resolve.py
"""

from __future__ import annotations

import sys

sys.dont_write_bytecode = True

import importlib.util  # noqa: E402
import json  # noqa: E402
import os  # noqa: E402
import re  # noqa: E402
import shutil  # noqa: E402
import subprocess  # noqa: E402
import tempfile  # noqa: E402
from pathlib import Path  # noqa: E402

HERE = Path(__file__).resolve().parent
CASES = json.loads((HERE / "resolve-cases.json").read_text(encoding="utf-8"))

spec = importlib.util.spec_from_file_location("gesture_resolve", HERE / "resolve.py")
R = importlib.util.module_from_spec(spec)
spec.loader.exec_module(R)

failures: list[str] = []


def check(label: str, got, want) -> None:
    if got != want:
        failures.append(f"{label}: got {got!r}, want {want!r}")


def guard(label: str, fn, *args):
    try:
        return fn(*args)
    except Exception as e:  # a raise is a failure of the case, not of the run
        failures.append(f"{label}: raised {type(e).__name__}: {e}")
        return None


for name, want in CASES["well_formed"]:
    check(f"well_formed({name!r})", guard("well_formed", R.well_formed, name), want)

for name, want in CASES["normalise"]:
    check(f"normalise({name!r})", guard("normalise", R.normalise, name), want)

for own, name, want, why in CASES["allowed"]:
    check(f"allowed({own!r}, {name!r}) [{why}]", guard("allowed", R.allowed, name, own), want)

for name, kin_map, icon, via in CASES["icon_for"]:
    check(f"icon_for({name!r}, {kin_map!r})", guard("icon_for", R.icon_for, name, kin_map), {"icon": icon, "via": via})

for colour, want in CASES["swarm_colour"]:
    check(f"swarm_colour({colour!r})", guard("swarm_colour", R.swarm_colour, colour), want)

# The vocabulary's invariants: the file is the master, so the test reads the file, not the module.
voc = guard("vocabulary", R.vocabulary) or {}
m = voc.get("map", {}) if isinstance(voc, dict) else {}
check("vocabulary format", voc.get("format") if isinstance(voc, dict) else None, "bonsai-gesture-vocabulary/1")
check("vocabulary has a map", bool(m), True)
for k, v in m.items():
    if not R.well_formed(k):
        failures.append(f"vocabulary key not well-formed: {k!r}")
    elif R.normalise(k) != k:
        failures.append(f"vocabulary key carries a variant suffix: {k!r}")
    if k.startswith("the-"):
        failures.append(f"vocabulary holds a signature name: {k!r}")
    if not R.well_formed(v):
        failures.append(f"vocabulary icon not well-formed: {k!r} -> {v!r}")
for k in CASES["vocabulary_must_not_hold"]:
    if k in m:
        failures.append(f"vocabulary holds a coined name: {k!r}")
for k in CASES["vocabulary_must_hold"]:
    if k not in m:
        failures.append(f"vocabulary lacks a default word: {k!r}")
if isinstance(voc, dict):
    check("fallback well-formed", guard("well_formed", R.well_formed, voc.get("fallback")), True)
    check("default colour form", bool(re.fullmatch(r"#[0-9a-f]{6}", str(voc.get("colour", {}).get("default")))), True)

# The CLI table, run from a directory that is not the skill's: the vocabulary is found by marker.
with tempfile.TemporaryDirectory() as tmp:
    t = Path(tmp)
    (t / "bad.json").write_text("{not json", encoding="utf-8")
    (t / "wrong.json").write_text('{"format": "other"}', encoding="utf-8")
    copy = json.loads((HERE.parent / "default" / "vocabulary.json").read_text(encoding="utf-8"))
    copy["map"]["aye"] = "flag"
    (t / "copy.json").write_text(json.dumps(copy), encoding="utf-8")
    (t / "nomap.json").write_text('{"format": "bonsai-gesture-vocabulary/1"}', encoding="utf-8")
    (t / "nocolour.json").write_text(json.dumps({k: v for k, v in copy.items() if k != "colour"}), encoding="utf-8")
    (t / "array.json").write_text('[["aye", "flag"]]', encoding="utf-8")
    files = {
        "@MISSING": str(t / "none.json"),
        "@BADJSON": str(t / "bad.json"),
        "@WRONGFORMAT": str(t / "wrong.json"),
        "@COPY": str(t / "copy.json"),
        "@NOMAP": str(t / "nomap.json"),
        "@NOCOLOUR": str(t / "nocolour.json"),
        "@ARRAY": str(t / "array.json"),
    }
    for args, want_rc, want in CASES["cli"]:
        argv = [files.get(a, a) for a in args]
        p = subprocess.run(
            [sys.executable, "-B", "-I", str(HERE / "resolve.py"), *argv],
            cwd=tmp,
            capture_output=True,
            text=True,
            timeout=30,
        )
        check(f"cli {args!r} exit", p.returncode, want_rc)
        if want is not None:
            try:
                out = json.loads(p.stdout)
                check(f"cli {args!r}", {k: out.get(k) for k in want}, want)
            except ValueError:
                failures.append(f"cli {args!r}: not JSON: {p.stdout!r} {p.stderr!r}")
        if want_rc == 2 and "Traceback" in p.stderr:
            failures.append(f"cli {args!r}: misuse answered with a traceback")

# Colour parity: one grid through both twins. A table cannot catch a 1-in-1,400 rounding drift.
node = shutil.which("node")
if node is None:
    print("warn  node not found: the colour parity sweep did not run")
else:
    grid = [(r, g, b) for r in range(0, 256, 5) for g in range(0, 256, 5) for b in range(0, 256, 5)]
    grid += [(0xCC, 0x22, 0x00)]
    js = (
        "const R = await import(process.env.RESOLVE_MJS);"
        "const out = [];"
        "for (let r = 0; r < 256; r += 5) for (let g = 0; g < 256; g += 5) for (let b = 0; b < 256; b += 5)"
        " out.push(R.swarmColour('#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')));"
        "out.push(R.swarmColour('#cc2200'));"
        "console.log(out.join(','));"
    )
    p = subprocess.run(
        [node, "--input-type=module", "-e", js],
        capture_output=True,
        text=True,
        timeout=120,
        env={**os.environ, "RESOLVE_MJS": (HERE / "resolve.mjs").as_uri()},
    )
    theirs = p.stdout.strip().split(",")
    ours = [R.swarm_colour(f"#{r:02x}{g:02x}{b:02x}") for r, g, b in grid]
    if p.returncode != 0 or len(theirs) != len(ours):
        failures.append(
            f"colour parity: node answered {p.returncode}, {len(theirs)} of {len(ours)}: {p.stderr[:200]!r}"
        )
    else:
        diff = [(grid[i], ours[i], theirs[i]) for i in range(len(ours)) if ours[i] != theirs[i]]
        if diff:
            failures.append(f"colour parity: {len(diff)} of {len(ours)} differ, first {diff[:3]}")

total = (
    len(CASES["well_formed"])
    + len(CASES["normalise"])
    + len(CASES["allowed"])
    + len(CASES["icon_for"])
    + len(CASES["swarm_colour"])
    + len(CASES["cli"])
)
if failures:
    print(f"FAIL  {len(failures)} finding(s) over {total} table cases, the vocabulary and colour parity")
    for f in failures:
        print("  -", f)
    sys.exit(1)
print(f"ok    {total} table cases, {len(m)} vocabulary words, colour parity with resolve.mjs")
