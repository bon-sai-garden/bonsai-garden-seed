#!/usr/bin/env python3
# ---
# id: 01M6TX2D7AM0WB0Y7KJZC8ANMS
# title: check-skill-conformance holds a skill's generated copy of a core master to the master, byte for byte
# type: script
# tended-by: baisai
# created: 2026-11-07
# updated: 2026-11-07
# ---
"""test-generated-copies.py: the 0.4.2 build of 2026-11-06 shipped the validate skill's metadata schema twelve days behind the
master (the 10-29 `origin` section was missing), under a valid custodian seal over the stale bytes, while
`sync-validate-schema.py --check` said DRIFT and check-skill-conformance.py said *13/13 skills conform*: nothing at a release ran
the sync's check (Fuji-shin's must, 2026-11-07). A copy that is generated and not gated is a second master.

The gate now holds a skill that ships a generated copy (GENERATED_COPIES) to its master in both of its forms: the source form
(check 8) and the packaged form the builder runs on every staged skill (P7). These rows hold the function on scratch trees (in
step, drifted by one byte, missing, no master beside the gate, a skill the table does not name), hold the real library in step (the
standing guard), hold both entry points to the call, and run a mutant of the function with the byte comparison taken out, which
must miss the planted drift: a test that cannot fail is not a test.

    python3 tools/test-generated-copies.py
"""

import importlib.util
import re
import sys
import tempfile
from pathlib import Path

CORE = Path(__file__).resolve().parent.parent
GATE = CORE / "tools" / "check-skill-conformance.py"
FAILS = []


def check(name, ok, why=""):
    print(("  [PASS] " if ok else "  [FAIL] ") + name + ("" if ok else f" -- {why}"))
    if not ok:
        FAILS.append(name)


def load(src: Path, tag: str):
    spec = importlib.util.spec_from_file_location(tag, src)
    mod = importlib.util.module_from_spec(spec)
    sys.dont_write_bytecode = True
    spec.loader.exec_module(mod)
    return mod


G = load(GATE, "gate_real")
(NAME, (COPY, MASTER)), = G.GENERATED_COPIES.items()

with tempfile.TemporaryDirectory() as td:
    root = Path(td)
    (root / MASTER).parent.mkdir(parents=True)
    (root / MASTER).write_bytes(b"the master, with an origin section\n")
    skill = root / "skills" / NAME
    (skill / COPY).parent.mkdir(parents=True)
    G.ROOT = root  # the checkout the gate runs in: the scratch core

    (skill / COPY).write_bytes(b"the master, with an origin section\n")
    check("a copy in step with its master: nothing found", G.generated_copy_findings(skill) == [], str(G.generated_copy_findings(skill)))

    (skill / COPY).write_bytes(b"the master, with an origin section")  # one byte short
    got = G.generated_copy_findings(skill)
    check("a copy one byte off: one finding, naming the copy and the master", len(got) == 1 and COPY in got[0] and MASTER in got[0], str(got))
    got = G.generated_copy_findings(skill, "P7 ")
    check("the packaged form tags it P7", len(got) == 1 and got[0].startswith("P7 "), str(got))

    (skill / COPY).unlink()
    got = G.generated_copy_findings(skill)
    check("a missing copy is a finding", len(got) == 1 and "missing" in got[0], str(got))

    (skill / COPY).write_bytes(b"a copy, whatever it says\n")
    (root / MASTER).unlink()
    check("no master beside the gate (an installed package run alone): nothing to compare, nothing found", G.generated_copy_findings(skill) == [])

    (root / MASTER).write_bytes(b"x")
    other = root / "skills" / "some-other-skill"
    other.mkdir()
    check("a skill the table does not name is not held", G.generated_copy_findings(other) == [])

# the standing guard: the real library's copy is in step with the real master, found through the real gate
G2 = load(GATE, "gate_real_again")
real = CORE / "skills" / NAME
found = G2.generated_copy_findings(real)
check("the library's own copy is byte-identical to its master (the standing guard)", found == [], str(found))

# both entry points call it
src = GATE.read_text(encoding="utf-8")
check("the source form (check) calls it", re.search(r"f\.extend\(generated_copy_findings\(skill\)\)", src) is not None)
check("the packaged form (check_packaged) calls it", re.search(r'f\.extend\(generated_copy_findings\(folder, "P7 "\)\)', src) is not None)

# the mutant: the byte comparison taken out of the function. The planted drift must then go unseen, which is what the rows
# above exist to catch.
mutated = src.replace("    if c.read_bytes() != m.read_bytes():\n", "    if False:\n", 1)
check("mutant, the byte comparison removed: the gate source differs", mutated != src)
with tempfile.TemporaryDirectory() as td:
    (Path(td) / "tools").mkdir()
    (Path(td) / "skills").symlink_to(CORE / "skills")  # the gate reads the builder from skills/ beside tools/ when it loads
    mp = Path(td) / "tools" / "check-skill-conformance.py"
    mp.write_text(mutated, encoding="utf-8")
    M = load(mp, "gate_mutant")
    root = Path(td) / "core"
    (root / MASTER).parent.mkdir(parents=True)
    (root / MASTER).write_bytes(b"master\n")
    sk = root / "skills" / NAME
    (sk / COPY).parent.mkdir(parents=True)
    (sk / COPY).write_bytes(b"a stale copy\n")
    M.ROOT = root
    G.ROOT = root
    check("mutant: a drifted copy goes unseen (so the drift row above is the one that can fail)", M.generated_copy_findings(sk) == [])
    check("the real function sees the same drift", len(G.generated_copy_findings(sk)) == 1)

print()
if FAILS:
    print(f"{len(FAILS)} FAIL: " + "; ".join(FAILS))
    sys.exit(1)
print("all hold")
