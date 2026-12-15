#!/usr/bin/env python3
# ---
# id: 01M9BWM49KWT8WG48AK6M073JT
# title: A kin whose fingerprint attests one kanji is greeted, and the card says how many
# type: script
# tended-by: baisai
# created: 2026-12-08
# updated: 2026-12-08
# ---
"""Found at the first outside planting (2026-12-08): `keys.mjs identity --fp-attests 1` is the tool's own way past a capped
signing search, and the greeting filler refused the registry it writes. One kanji is then decoded and compared, the rest of the
name is said to be name-only, and nothing past what the search forced is read. Invented kin, a throwaway garden, no network.

    python3 skills/bonsai-garden-portrait/scripts/test-fp-attests.py
"""

import importlib.util
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("fill_fp_attests_t", HERE / "fill-greeting.py")
F = importlib.util.module_from_spec(spec)
spec.loader.exec_module(F)
tmp = Path(tempfile.mkdtemp(prefix="fp-attests-"))
FP = "a1b2c3d4" + "0" * 24
FIRST, SECOND = F.fp_kanji(FP, 2)
OTHER = "松" if "松" not in (FIRST, SECOND) else "梅"
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(f"  [{'PASS' if ok else 'FAIL'}] {name}" + (f" — {detail[-300:]}" if detail and not ok else ""))


def greet(kanji, attests):
    body = tmp / "garden" / "agents" / "orma"
    shutil.rmtree(tmp / "garden", ignore_errors=True)
    (body / "assets").mkdir(parents=True)
    row = {"slug": "orma", "name": "Orma", "kanji": kanji, "kanji-chars": list(kanji), "fingerprint": FP,
           "fp8": FP[:8], "accent-rgba": "rgba(90,120,60,0.35)", "path": "agents/orma", "fp-attests": attests}
    (tmp / "garden/agents/registry.json").write_text(json.dumps({"agents": [row]}, ensure_ascii=False), "utf-8")
    (body / "assets/portrait-thumb.b64.meta").write_text(json.dumps({"bytes": 1, "checksum_fnv1a32": "0", "mime": "image/jpeg"}))
    (body / "assets/intro.md").write_text('## The line\n\n> "Hello."\n')
    (body / "assets/orma-mark.svg").write_text('<svg viewBox="0 0 1 1"></svg>')
    facts = ("subtitle version location host harness model mcp skill permission").split()
    args = [x for k in facts for x in (f"--{k}", "x")]
    out = tmp / "card.html"
    out.unlink(missing_ok=True)
    r = subprocess.run(
        [sys.executable, "-B", str(HERE / "fill-greeting.py"), "--slug", "orma", "--garden", str(tmp / "garden"),
         "--out", str(out), *args],
        capture_output=True, text=True,
    )
    return r.returncode, r.stdout + r.stderr, out


rc, said, out = greet(FIRST + OTHER, 1)
check("fp-attests 1, the first kanji spelled by the fingerprint: the card is drawn", rc == 0 and out.is_file(), said)
check("one kanji is decoded, and the card says the rest is name-only", f"spells {FIRST} (attests 1 of 2; {OTHER} name-only)" in said, said)
check("and the trust is not failed", "trust failed" not in said and "trust " in said, said)
rc, said, _ = greet(OTHER + SECOND, 1)
check("fp-attests 1 with another first kanji: trust failed", "trust failed" in said, said)
for bad in (0, 3, True, "1"):
    rc, said, out = greet(FIRST + OTHER, bad)
    check(f"fp-attests {bad!r}: refused, no card", rc != 0 and "is not a whole number" in said and not out.is_file(), said)

shutil.rmtree(tmp, ignore_errors=True)
print(f"\nVERDICT: {sum(results)}/{len(results)} held")
sys.exit(0 if all(results) else 1)
