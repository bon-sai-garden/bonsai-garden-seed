#!/usr/bin/env python3
# ---
# id: 01M9YXNZ8MGZ6RPVGNVSQR3C7Z
# title: credential-tripwire.py — the second, independent check on a redacted record
# type: script
# tended-by: baisai
# created: 2026-12-16
# updated: 2026-12-16
# copyright: © 2026 Bonsai Garden · bon-sai.garden
# ---
"""
credential-tripwire.py — a deliberately separate, deliberately small scanner.

redact.py masks; this only looks at what is left. It shares no rule table and no masking code with
redact.py, so a bug there cannot hide from the check on its output (Mori-shin, 2026-12-16: reusing
the same rules only proves the masker works). Layers A and C only: a bearer or basic value, a
private key block, a provider key shape, a secret-named assignment of 20 or more characters.
Returns (line, kind) pairs; never a value.
"""
from __future__ import annotations

import json
import re

_RULES = [
    ("bearer", re.compile(r"\b(?:Bearer|Basic)\s+(?![\$<{\[])(?=[A-Za-z0-9._~+/=\-]*\d)[A-Za-z0-9._~+/=\-]{20,}", re.I)),
    ("pem", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY")),
    ("prefix", re.compile(
        r"(?:\bsk-[A-Za-z0-9_\-]{20,}|\bgh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|\b(?:AKIA|ASIA)[A-Z0-9]{16}\b"
        r"|\bxox[abprs]-[A-Za-z0-9-]{10,}|\bAIza[0-9A-Za-z_\-]{35}|\bglpat-[A-Za-z0-9_\-]{20,}|\b[sr]k_live_[A-Za-z0-9]{20,}"
        r"|\beyJ[A-Za-z0-9_\-]{8,}\.eyJ[A-Za-z0-9_\-]{8,}\.[A-Za-z0-9_\-]{4,})")),
    ("assign", re.compile(r"(?i)(?:token|secret|passw\w*|api[_-]?key|private[_-]?key)[\"']?\s*[:=]\s*[\"']?(?![\$<{\[])(?=[A-Za-z0-9+/_\-]*\d)[A-Za-z0-9+/_\-]{20,}")),
]


def _strings(v):
    if isinstance(v, str):
        yield v
        if len(v) > 1 and v[0] in "{[" and v[-1] in "}]":
            try:
                yield from _strings(json.loads(v))
            except ValueError:
                pass
    elif isinstance(v, list):
        for x in v:
            yield from _strings(x)
    elif isinstance(v, dict):
        for k, x in v.items():
            if isinstance(x, str) and re.search(r"(?i)token|secret|passw|api[_-]?key|authorization|cookie", str(k)) and len(x) >= 20 and not x.startswith("[REDACTED") and re.fullmatch(r"(?:Bearer |Basic )?(?=[A-Za-z0-9+/_=\-.]*\d)[A-Za-z0-9+/_=\-.]{20,}", x):
                yield f"{k}={x}"
            yield from _strings(x)


def trip_text(s: str):
    return [kind for kind, rx in _RULES if rx.search(s)]


def trip_jsonl(data: bytes):
    out = []
    for i, ln in enumerate(data.decode("utf-8", "replace").split("\n"), start=1):
        if not ln.strip():
            continue
        try:
            strs = list(_strings(json.loads(ln)))
        except ValueError:
            strs = [ln]
        for s in strs:
            out.extend((i, k) for k in trip_text(s))
    return sorted(set(out))
