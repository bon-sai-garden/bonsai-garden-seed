#!/usr/bin/env python3
# ---
# id: 01M6YNC83HVK141Y9R9MYTMHQP
# title: test-check-credits — the credits gate counts real imports and nothing a string or a sentence holds
# type: script
# tended-by: baisai
# created: 2026-11-08
# updated: 2026-11-08
# ---
"""test-check-credits.py — tools/check-credits.py against a throwaway git repo.

The gate was noise (carried from the 0.9.4-rc rounds: 9 of 26 names it listed as unnamed were not dependencies at all):
a Python file that holds JavaScript in a string put fs, path, crypto and dns on the list, and a sentence with "from '" in a
comment put half a paragraph there. A gate that always fails is a gate nobody reads. So:

  T1  a real third-party Python import is counted: unnamed it fails, named in CREDITS.md it passes
  T2  an import line inside a triple-quoted string is not an import (the standard-library names too)
  T3  a "from '" in a comment, its quote closing lines later, is not an import
  T4  a real JS import, a require and a scoped package are counted; a node: builtin and a relative path are not
  T5  a Python file that does not parse is a finding (fail), never skipped

    python3 tools/test-check-credits.py      exit 0 only when every expectation holds
"""

from __future__ import annotations

import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
GATE = HERE / "check-credits.py"
CREDITS = "# Credits\n\nKanjiVG, Ulrich Apel, https://creativecommons.org/licenses/by-sa/3.0/\nKANJIDIC2, https://www.edrdg.org/edrdg/licence.html\n"
FAILED = []


def check(name, cond, evidence=""):
    print(f"{'ok  ' if cond else 'FAIL'} {name}")
    if not cond:
        FAILED.append(name)
        for line in evidence.strip().splitlines()[:14]:
            print(f"        {line[:200]}")


def repo(files, credits=CREDITS):
    d = Path(tempfile.mkdtemp(prefix="credits-"))
    subprocess.run(["git", "init", "-q", str(d)], check=True)
    for rel, text in {**files, "CREDITS.md": credits}.items():
        (d / rel).parent.mkdir(parents=True, exist_ok=True)
        (d / rel).write_text(text, "utf-8")
    subprocess.run(["git", "-C", str(d), "add", "-A"], check=True)
    return d


def gate(d):
    r = subprocess.run([sys.executable, str(GATE), str(d)], capture_output=True, text=True)
    return r.returncode, r.stdout + r.stderr


def main():
    d = repo({"a.py": "import numpy\n"})
    code, out = gate(d)
    check("T1 a real Python import, unnamed, fails and says so", code == 1 and "MISS  numpy" in out, out)
    d = repo({"a.py": "import numpy\n"}, CREDITS + "numpy, BSD\n")
    code, out = gate(d)
    check("T1 the same, named in CREDITS.md, passes", code == 0, out)

    d = repo({"b.py": 'FIXTURE = """\nimport fs\nfrom path import join\nimport crypto\n"""\nimport os\n'})
    code, out = gate(d)
    check("T2 import lines inside a triple-quoted string are not imports", code == 0 and "fs" not in out.replace("fs ", "x"), out)

    d = repo({"c.mjs": "// parsed from 'some text (with parens) and\n// more words' and on\nexport const x = 1;\n"})
    code, out = gate(d)
    check("T3 a sentence with from-quote in a comment is not an import", code == 0, out)

    d = repo({
        "e.mjs": "import chalk from 'chalk';\nconst z = require('zlib2');\nimport s from '@scope/pkg/sub';\n"
        "import fs from 'node:fs';\nimport l from './local.mjs';\nimport p from 'path';\n"
    })
    code, out = gate(d)
    got = {n for n in ("chalk", "zlib2", "@scope/pkg") if f"MISS  {n} " in out}
    check("T4 real JS imports are counted, builtins and relatives are not", code == 1 and got == {"chalk", "zlib2", "@scope/pkg"} and "node:fs" not in out and "local" not in out, out)

    d = repo({"f.py": "def broken(:\n    pass\n"})
    code, out = gate(d)
    check("T5 a Python file that does not parse fails, named", code == 1 and "f.py" in out and "parse" in out.lower(), out)

    print(f"\n{'all expectations hold' if not FAILED else str(len(FAILED)) + ' FAILED: ' + ', '.join(FAILED)}")
    return 1 if FAILED else 0


if __name__ == "__main__":
    sys.exit(main())
