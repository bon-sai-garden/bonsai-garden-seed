#!/usr/bin/env python3
# ---
# id: 01MAWNY0XS81VD0QJHWHECA72V
# title: test-check-frontmatter-order.py — every kind of staged .md file is looked at
# type: script
# tended-by: baisai
# created: 2026-12-27
# updated: 2026-12-27
# ---
"""test-check-frontmatter-order.py — the check, run in a throwaway git repo on what is staged there.

    python3 -B test-check-frontmatter-order.py [SCRIPT]    another copy of the check may be named; the default is the one beside this file

Each row stages one inverted .md file, in one of the ways git tells apart, and the check must refuse it by name. No key and no real repo is touched.
"""
from __future__ import annotations
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

SCRIPT = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).with_name("check-frontmatter-order.py")).resolve()
GOOD = "---\nid: x\n---\n\n" + "".join(f"line {i}\n" for i in range(40))
BAD = "<!-- frontmatter {} -->\n" + GOOD
ENV = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}


def git(repo: Path, *args: str) -> str:
    fixed = ["-c", "core.hooksPath=/dev/null", "-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false"]
    return subprocess.run(["git", *fixed, *args], cwd=repo, env=ENV, capture_output=True, text=True, check=True).stdout


def write(repo: Path, name: str, text: str) -> None:
    (repo / name).write_text(text, encoding="utf-8")


def added(repo: Path) -> str:
    write(repo, "new.md", BAD)
    return "new.md"


def modified(repo: Path) -> str:
    write(repo, "old.md", BAD)
    return "old.md"


def renamed(repo: Path) -> str:
    (repo / "old.md").unlink()
    write(repo, "moved.md", BAD)
    return "moved.md"


def was_a_link(repo: Path) -> str:
    (repo / "link.md").unlink()
    write(repo, "link.md", BAD)
    return "link.md"


def not_ascii(repo: Path) -> str:
    write(repo, "größe.md", BAD)
    return "größe.md"


def good(repo: Path) -> str:
    write(repo, "new.md", GOOD)
    return ""


ROWS = [("A", added), ("M", modified), ("R", renamed), ("T", was_a_link), ("A", not_ascii), ("A", good)]

failed = 0
for kind, make in ROWS:
    with tempfile.TemporaryDirectory() as tmp:
        repo = Path(tmp).resolve()
        git(repo, "init", "-q")
        (repo / "tools").mkdir()  # one copy of the check takes its own parent's parent as the repo
        shutil.copy(SCRIPT, repo / "tools" / "check.py")
        write(repo, "old.md", GOOD)
        (repo / "link.md").symlink_to("old.md")
        git(repo, "add", "-A")
        git(repo, "commit", "-q", "-m", "base")
        name = make(repo)
        git(repo, "add", "-A")
        kinds = git(repo, "diff", "--cached", "--name-status")
        run = subprocess.run([sys.executable, "-B", "tools/check.py"], cwd=repo, env=ENV, capture_output=True, text=True)
        ok = kinds[:1] == kind and (run.returncode == 1 and name in run.stdout if name else run.returncode == 0 and not run.stdout)
        failed += not ok
        print(f"{'PASS' if ok else 'FAIL'}  {make.__name__}: git says {kinds.split()[0]}, exit {run.returncode}")
print(f"\n{failed} FAILED" if failed else "\nALL PASS")
sys.exit(1 if failed else 0)
