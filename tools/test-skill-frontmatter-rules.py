#!/usr/bin/env python3
# ---
# id: 01M6QZE75S4K2KK4GH31M6RSAM
# title: check-skill-conformance holds a packaged skill's frontmatter to the rules the Claude app enforces on upload
# type: script
# tended-by: baisai
# created: 2026-11-06
# updated: 2026-11-06
# ---
"""test-skill-frontmatter-rules.py: the gardener's install of the core plugin 0.4.0 failed in the Claude app with *Skill
'skills/bonsai-garden-ledger': SKILL.md description cannot contain XML tags* (2026-11-06). The ledger's description said
`~/.claude/projects/<cwd-key>/*.jsonl`, and `<cwd-key>` reads as a tag. `claude plugin validate` passed that archive, and so did
check-skill-conformance.py: nothing the garden runs read a skill's name or description. The rules are the app's own, published
(platform.claude.com, Agent Skills, *Skill structure*): a `name` is at most 64 characters, lowercase letters, numbers and hyphens,
holds no XML tag and neither reserved word, `anthropic` nor `claude`; a `description` is not empty, is at most 1,024 characters (the
builder's to count, not the gate's) and holds no XML tag. The gate is stricter in one place on purpose, said in its message: it refuses any angle bracket in a packaged
frontmatter, not only a tag, because the app's own check is published only as *XML tags* and a refused install costs more than a
rephrase.

These rows hold that rule on the pure function and on the gate itself (a packaged folder, run as the builder runs it), replay the
real sentence of 0.4.0, hold every skill the library carries to it (the standing guard), and run a mutant of the gate with the
call removed, which must miss the planted bracket: a test that cannot fail is not a test.

    python3 tools/test-skill-frontmatter-rules.py
"""

import importlib.util
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
GATE = HERE / "check-skill-conformance.py"
spec = importlib.util.spec_from_file_location("skill_gate_under_test", GATE)
gate = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gate)
ok_all = True


def check(name, ok, detail=""):
    global ok_all
    ok_all &= bool(ok)
    print(f"  [{'PASS' if ok else 'FAIL'}] {name}" + (f" — {detail}" if detail else ""))


def fm(name="bonsai-garden-ledger", desc="Read what a seat of work actually spent.", version="'0.2.4'", quote=True):
    d = '"' + desc.replace("\\", "\\\\").replace('"', '\\"') + '"' if quote else desc
    return f"name: {name}\ndescription: {d}\nversion: {version}"


def found(frontmatter):
    return gate.app_frontmatter_findings(frontmatter)


print("the pure rule")
check("a clean packaged frontmatter has no finding", found(fm()) == [], str(found(fm())))
OLD = ("Read what a seat of work actually spent, from the record a harness already keeps. Four stages: fetch a harness's own session "
       "transcripts (Claude Code first: ~/.claude/projects/<cwd-key>/*.jsonl), deduplicated by message id; assemble one documented JSON schema.")
r = found(fm(desc=OLD))
check("the real sentence of 0.4.0 (<cwd-key>) is refused, naming the key and the bracket",
      len(r) == 1 and "description" in r[0] and "<cwd-key>" in r[0], "; ".join(r))
NEW = ("Read what a seat of work actually spent, from the record a harness already keeps. Four stages: fetch a harness's own session "
       "transcripts (Claude Code first: the JSONL files under ~/.claude/projects/, one folder per working directory), deduplicated by message id.")
check("0.4.1's rewording of it passes", found(fm(desc=NEW)) == [], str(found(fm(desc=NEW))))
check("a lone > (an arrow) is refused too, said as stricter than the app", any("angle bracket" in x for x in found(fm(desc="a -> b"))))
check("a tag after an escaped quote is not missed", len(found(fm(desc='he said "hi" and then <tag>'))) == 1, str(found(fm(desc='he said "hi" and then <tag>'))))
check("an angle bracket in another field (the version) is refused by the raw scan", len(found(fm(version="'1.0<2'"))) == 1, str(found(fm(version="'1.0<2'"))))
check("a source-form folded description (description: >) is not a bracket", found("name: x\ndescription: >\n  one plain sentence\n  over two lines\nversion: 1") == [])
check("a name in capitals is refused", any("name" in x for x in found(fm(name="Bonsai-Ledger"))))
check("a name with an underscore is refused", any("name" in x for x in found(fm(name="bonsai_ledger"))))
check("a name of 65 characters is refused, 64 is not", any("name" in x for x in found(fm(name="a" * 65))) and found(fm(name="a" * 64)) == [])
check("a name holding claude is refused, naming the word", any("claude" in x for x in found(fm(name="my-claude-skill"))))
check("a name holding anthropic is refused, naming the word", any("anthropic" in x for x in found(fm(name="anthropic-helper"))))
check("an empty description is refused", any("empty" in x for x in found(fm(desc=""))))
check("a long description is not the gate's to count: the builder refuses it (TDL4), and one guard keeps those rows' mutants honest", found(fm(desc="x" * 1025)) == [])

print("the gate, run on a packaged folder as the builder runs it")
def gate_output(frontmatter):
    d = Path(tempfile.mkdtemp(prefix="skillfm-")) / "demo"
    d.mkdir()
    (d / "SKILL.md").write_text(f"---\n{frontmatter}\n---\n> Installed build: 0.2.4-20261106T0000Z · body 00000000\n\n# demo\n", encoding="utf-8")
    r = subprocess.run([sys.executable, "-B", str(GATE), "--packaged", str(d), "--keys", "published"], capture_output=True, text=True, stdin=subprocess.DEVNULL)
    return r.returncode, r.stdout + r.stderr
rc, out = gate_output(fm(desc=OLD))
check("the planted <cwd-key> shows as a P1 finding of the gate and the gate fails", rc != 0 and "P1" in out and "<cwd-key>" in out and "angle bracket" in out, out[-300:].replace("\n", " | "))
rc, out = gate_output(fm(desc=NEW))
check("the same folder without the bracket has no such finding", "angle bracket" not in out and "app's form" not in out, out[-200:].replace("\n", " | "))
mutant = HERE / f".mutant-skill-gate-{__import__('os').getpid()}.py"
src = GATE.read_text(encoding="utf-8")
call = "        for problem in app_frontmatter_findings(fm.group(1)):\n            f.append(f\"P1 {problem}\")\n"
check("(the call is where the test expects it)", src.count(call) == 1, f"{src.count(call)}x")
mutant.write_text(src.replace(call, "", 1), encoding="utf-8")
try:
    d = Path(tempfile.mkdtemp(prefix="skillfm-")) / "demo"
    d.mkdir()
    (d / "SKILL.md").write_text(f"---\n{fm(desc=OLD)}\n---\n> Installed build: 0.2.4-20261106T0000Z · body 00000000\n\n# demo\n", encoding="utf-8")
    r = subprocess.run([sys.executable, "-B", str(mutant), "--packaged", str(d), "--keys", "published"], capture_output=True, text=True, stdin=subprocess.DEVNULL)
    check("a gate with the call removed misses the bracket (so the rows above are what catch it)", "angle bracket" not in r.stdout + r.stderr)
finally:
    mutant.unlink(missing_ok=True)

print("the standing guard: every skill the library carries, as it would be packaged")
core = HERE.parent
n = bad = 0
problems = []
for p in sorted([*core.glob("skills/*/SKILL.md"), *core.glob("agents/*/SKILL.md")]):
    try:
        packaged = gate.PKG.translate(p)
    except Exception as e:  # a skill with no frontmatter or an over-long description is itself the finding
        problems.append(f"{p.relative_to(core)}: {str(e)[:100]}")
        continue
    m = re.match(r"^---\n(.*?)\n---\n", packaged, re.S)
    n += 1
    for x in found(m.group(1)):
        bad += 1
        problems.append(f"{p.relative_to(core)}: {x[:140]}")
check(f"all {n} SKILL.md files of the library, translated as the builder writes them, keep the app's rules", n >= 10 and not problems, "; ".join(problems[:4]) or f"{n} read")

print("\nPASS" if ok_all else "\nFAIL")
sys.exit(0 if ok_all else 1)
