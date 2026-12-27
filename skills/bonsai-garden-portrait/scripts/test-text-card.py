#!/usr/bin/env python3
# ---
# id: 01MAJHSVC6W06SMMWCD2TT6YG1
# title: "TOMBSTONE: test-text-card.py moved to the greeting skill, skills/bonsai-garden-greeting/scripts/test-text-card.py"
# type: script
# tended-by: baisai
# created: 2026-12-23
# updated: 2026-12-23
# ---
"""TOMBSTONE. test-text-card.py moved on 23 December 2026 to its own core skill, bonsai-garden-greeting
(skills/bonsai-garden-greeting/scripts/test-text-card.py), the greeting's one home (the gardener's word, relayed by Tasai).
This file holds no copy of it. Its tests run where it now lives.
"""
import os
import sys
from pathlib import Path

NEW = Path(__file__).resolve().parents[2] / "bonsai-garden-greeting" / "scripts" / "test-text-card.py"
sys.exit(f"test-text-card.py moved to {NEW}; run it there")
