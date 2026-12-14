#!/usr/bin/env python3
# ---
# id: 01M9J1ZQW1P5WGTKN6RJPKMMW9
# title: check-shintai-conformance does not sweep a whole body held in home/<slug>/ for misplaced heritage
# type: script
# tended-by: baisai
# created: 2026-12-10
# updated: 2026-12-10
# ---
"""test-conformance-held-body.py: u-shin's report of 2026-12-10. A whole shintai held under home/<slug>/ (another seat's
body of the same kin, kept beside the kin's own) carries a heritage of the held body's own, and the sibling-home sweep
called the file misplaced,
STOP every session, naming a repair that would have overwritten one body's heritage with another's. The carve-out is
narrow: a body is identity/ beside agent.md or SKILL.md, both markers; a heritage file in home/<slug>/ outside such a
body is still a finding, and a copy of the gate whose carve-out takes everything is watched letting the loose file through.

    python3 tools/test-conformance-held-body.py
"""

import json
import subprocess
import sys
import tempfile
from pathlib import Path

TOOL = Path(__file__).resolve().parent / "check-shintai-conformance.py"
ok_all = True


def check(name, ok, detail=""):
    global ok_all
    ok_all &= bool(ok)
    print(f"  [{'PASS' if ok else 'FAIL'}] {name}" + (f" — {detail}" if detail else ""))


def garden(home_files: dict) -> Path:
    pot = Path(tempfile.mkdtemp(prefix="conf-held-")) / "pot"
    body = pot / "agents" / "orma"
    (body / "references").mkdir(parents=True)
    (pot / "agents/registry.json").write_text(
        json.dumps(
            {
                "agents": [
                    {"slug": "orma", "type": "shin", "fingerprint": "0" * 31 + "1", "path": "agents/orma", "name": "orma"}
                ]
            }
        )
    )
    (body / "SKILL.md").write_text("---\nname: orma\nversion: 3.1.0\n---\n# orma\n")
    (body / "references" / "heritage.html").write_text("<p>orma's own</p>\n")
    for rel, text in home_files.items():
        p = pot / "home" / "orma" / rel
        if rel.endswith("/"):
            p.mkdir(parents=True, exist_ok=True)
            continue
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text)
    return body


def misplaced(body: Path, tool: Path = TOOL) -> list[str]:
    r = subprocess.run(
        [sys.executable, str(tool), "--keys", "garden", str(body)], capture_output=True, text=True, cwd=str(body.parent)
    )
    return [ln for ln in (r.stdout + r.stderr).splitlines() if "misplaced: home/orma/" in ln or "misplaced: home/orma" in ln]


HELD_SKILL = {  # a body carried in whole from another seat: SKILL.md beside identity/ (u-shin's garden-body)
    "garden-body/SKILL.md": "---\nname: orma\n---\n",
    "garden-body/identity/": "",
    "garden-body/assets/heritage.html": "<p>the other seat's</p>\n",
    "garden-body/references/heritage.md": "the other seat's\n",
}
HELD_AGENT = {  # a body built inside another: agent.md beside identity/ (as fuji-shin)
    "kept/agent.md": "---\nname: x\n---\n",
    "kept/identity/": "",
    "kept/references/x-heritage.md": "x\n",
}

found = misplaced(garden(HELD_SKILL))
check("a whole body held in home/ (SKILL.md beside identity/) is not swept: no misplaced finding", not found, "; ".join(found))
found = misplaced(garden(HELD_AGENT))
check("a whole body held in home/ (agent.md beside identity/) is not swept", not found, "; ".join(found))

loose = misplaced(garden({"notes/heritage.md": "a loose copy\n"}))
check("a heritage file in home/ outside any body is still a finding", len(loose) == 1, "; ".join(loose))
check(
    "the finding names no destination to move it to (it describes, it does not instruct)",
    loose and "belongs under references/" not in loose[0] and "Find whose file it is" in loose[0],
    loose[0] if loose else "",
)
beside = misplaced(garden({**HELD_SKILL, "heritage.html": "beside the held body\n"}))
check(
    "a heritage file beside a held body, in home/orma/ itself, is still a finding",
    [ln for ln in beside if "home/orma/heritage.html" in ln] and not [ln for ln in beside if "garden-body" in ln],
    "; ".join(beside),
)
half_a = misplaced(garden({"fake/SKILL.md": "x\n", "fake/assets/heritage.html": "x\n"}))
check("SKILL.md without identity/ is no body: still a finding", len(half_a) == 1, "; ".join(half_a))
half_b = misplaced(garden({"fake/identity/": "", "fake/assets/heritage.html": "x\n"}))
check("identity/ without a constitution is no body: still a finding", len(half_b) == 1, "; ".join(half_b))
home_as_body = misplaced(garden({"SKILL.md": "x\n", "identity/": "", "assets/heritage.html": "x\n"}))
check("home/orma/ itself shaped as a body is not held (a body is held in home/, not as it)", len(home_as_body) == 1,
      "; ".join(home_as_body))  # fmt: skip

# watched to fail: a copy whose carve-out takes everything lets the loose file through, so the cases above need it
src = TOOL.read_text("utf-8")
anchor = "                    if _within_held_body(path, home_dir):\n"
check("the mutant's anchor is where the carve-out is called", anchor in src)
mut = Path(tempfile.mkdtemp(prefix="conf-held-mut-")) / TOOL.name
mut.write_text(src.replace(anchor, "                    if True:\n", 1), "utf-8")
check("a gate whose carve-out takes everything lets the loose heritage through (watched)",
      not misplaced(garden({"notes/heritage.md": "x\n"}), mut))  # fmt: skip

print("\nall hold" if ok_all else "\nFAIL")
sys.exit(0 if ok_all else 1)
