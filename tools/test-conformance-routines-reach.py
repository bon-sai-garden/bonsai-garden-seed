#!/usr/bin/env python3
# ---
# id: 01MA7BVA8QTR3FP9H7T6PP706J
# title: the conformance gate holds every Activation to the shared routines
# type: script
# tended-by: baisai
# created: 2026-12-19
# updated: 2026-12-19
# ---
"""test-conformance-routines-reach.py: Routine 1 is mandatory for every kin (the gardener, 2026-12-19). The gate
fails a body whose Activation never reaches the shared routines, and passes the two real spellings (Routine 1 in a
garden, the bundled routines.md in a package). Mutants: no Activation, an Activation that names neither, and a
mention outside the Activation section.

    python3 tools/test-conformance-routines-reach.py
"""

import importlib.util
import sys
import tempfile
from pathlib import Path

spec = importlib.util.spec_from_file_location("csc", Path(__file__).resolve().parent / "check-skill-conformance.py")
csc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(csc)
ok_all = True


def check(name, ok):
    global ok_all
    ok_all &= bool(ok)
    print(f"  [{'PASS' if ok else 'FAIL'}] {name}")


f = csc.routines_reach_findings
check("a garden body naming Routine 1 passes", not f("# x\n\n## Activation\n\n3. **Startup**: core Routine 1.\n\n## Voice\n"))
check("a package body naming routines.md passes", not f("## Activation\n\n3. `assets/routines.md` standard routines\n"))
check("MUTANT no Activation section is a finding", len(f("# x\n\n## Voice\nRoutine 1\n")) == 1)
check("MUTANT an Activation naming neither is a finding", len(f("## Activation\n\n1. read about-me\n\n## Voice\n")) == 1)
check("MUTANT Routine 1 only outside the Activation is a finding", len(f("## Activation\n\n1. read about-me\n\n## Voice\nRoutine 1\n")) == 1)
NOTE = "Activation section missing"
with tempfile.TemporaryDirectory(prefix="routines-reach-") as t:

    def asked(name, *marks):
        d = Path(t) / name
        d.mkdir()
        (d / "SKILL.md").write_text("---\nname: x\ndescription: y\nversion: 1.0.0\n---\n\n# x\n")
        for m in marks:
            (d / m).parent.mkdir(parents=True, exist_ok=True)
            (d / m).write_text("x\n") if m.endswith(".md") else (d / m).mkdir()
        return any(NOTE in x for x in csc.check(d, {}))

    check("a capability has no startup and is not asked for one", not asked("capability", "references/identity.md"))
    for i, m in enumerate(csc.BODY_MARKS):
        check(f"a body is asked, known by {m}", asked(f"body{i}", m))
skills = Path(__file__).resolve().parents[1] / "skills"
check("no skill of this repo is taken for a body", not [d.name for d in skills.iterdir() if d.is_dir() and csc.is_body(d)])
check("the garden's own body is taken for one", csc.is_body(skills.parent / "agents" / "bonsai"))
print("\nall hold" if ok_all else "\nFAIL")
sys.exit(0 if ok_all else 1)
