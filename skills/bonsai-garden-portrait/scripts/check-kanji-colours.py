#!/usr/bin/env python3
# ---
# id: 01MAJHSVAE0YCMGKSNV3HYZ5H5
# title: "TOMBSTONE: check-kanji-colours.py moved to the greeting skill, skills/bonsai-garden-greeting/scripts/check-kanji-colours.py"
# type: script
# tended-by: baisai
# created: 2026-12-23
# updated: 2026-12-27
# ---
"""TOMBSTONE. check-kanji-colours.py moved on 23 December 2026 to its own core skill, bonsai-garden-greeting
(skills/bonsai-garden-greeting/scripts/check-kanji-colours.py), the greeting's one home (the gardener's word, relayed by Tasai).
This file holds no copy of it. Run, it hands its arguments on to the moved script; imported, it becomes the moved module, so a body that still names this path keeps greeting until its owner repoints it; then this forwarder is retired.
"""
import os
import sys
from pathlib import Path

NEW = Path(__file__).resolve().parents[2] / "bonsai-garden-greeting" / "scripts" / "check-kanji-colours.py"
if not NEW.is_file():
    sys.exit(f"check-kanji-colours.py moved to the bonsai-garden-greeting skill, and it is not beside this one ({NEW}); nothing run")
if __name__ == "__main__":
    os.execv(sys.executable, [sys.executable, "-B", str(NEW), *sys.argv[1:]])

# imported by path (a gate reads its constants): become the moved module, never run it
import atexit
import importlib.util
import shutil
import tempfile

# bytecode is code: a cache beside the moved script is never read, and none is written
sys.pycache_prefix = tempfile.mkdtemp(prefix="bonsai-pycache-")
atexit.register(shutil.rmtree, sys.pycache_prefix, True)

_spec = importlib.util.spec_from_file_location(__name__, NEW)
_moved = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_moved)
globals().update({k: v for k, v in vars(_moved).items() if not k.startswith("__")})
