#!/usr/bin/env python3
# ---
# id: 01M9YXNZ8MGZ6RPVGNVSQR3C7Z
# title: credential-tripwire.py — the second, independent check on a redacted record
# type: script
# tended-by: baisai
# created: 2026-12-16
# updated: 2026-12-23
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
import math
import re
from collections import Counter

_RULES = [
    ("bearer", re.compile(r"\b(?:Bearer|Basic)\s+(?![\$<{\[])(?=[A-Za-z0-9._~+/=\-]*\d)[A-Za-z0-9._~+/=\-]{20,}", re.I)),
    ("pem", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY")),
    ("prefix", re.compile(
        r"(?:\bsk-[A-Za-z0-9_\-]{20,}|\bgh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|\b(?:AKIA|ASIA)[A-Z0-9]{16}\b"
        r"|\bxox[abprs]-[A-Za-z0-9-]{10,}|\bAIza[0-9A-Za-z_\-]{35}|\bglpat-[A-Za-z0-9_\-]{20,}|\b[sr]k_live_[A-Za-z0-9]{20,}"
        r"|\beyJ[A-Za-z0-9_\-]{8,}\.eyJ[A-Za-z0-9_\-]{8,}\.[A-Za-z0-9_\-]{4,})")),
    # a label-led app password (letters only, no digit) and a label-led 40-hex token, the tight forms only (2026-12-23)
    ("apppw", re.compile(r"(?i:passw\w*|passphrase|kennwort|pwd)[\"']?\s*(?:[:=|]|\bis\b|\bwas\b)\s*[\"'`]?(?<![A-Za-z0-9])[a-z]{4}( ?)[a-z]{4}\1[a-z]{4}\1[a-z]{4}(?![A-Za-z0-9])")),
    # "app password" names the shape itself, so no marker is needed between it and the four groups (1.2.3)
    ("apppw", re.compile(r"(?i:app[ _-]?passw\w*)[\"'`*]*\s+[\"'`]?(?<![A-Za-z0-9])[a-z]{4}( ?)[a-z]{4}\1[a-z]{4}\1[a-z]{4}(?![A-Za-z0-9])")),
    ("credhex", re.compile(r"(?i:\b(?:token|secret|passw(?:or)?d|client[ _-]?secret|api[ _-]?key))s?[\"']?\s*(?:[:=|]|\bis\b)?\s*[\"'`]?(?<![0-9A-Za-z])[0-9a-fA-F]{40}(?![0-9A-Za-z])")),
    # a password word's value in Markdown (bold label, a table cell, backticks), 12+ characters with a digit (2026-12-23)
    # a dotted reference is skipped only when it is the whole value, as the redactor's _LED_PW_CODE fullmatch has it (1.2.3:
    # a password that merely began with letters, a dot and a letter passed the tripwire, about one random value in 26)
    ("pwmd", re.compile(r"(?i:passw\w*|passphrase|kennwort)[*_`\s]*(?:[:=]|\|)[*_`\s|:]*(?![\[<$])(?![A-Za-z_]\w*(?:\.[A-Za-z_]\w*)+(?![^\s`|*()\[\]{}\"']))(?=[^\s`|*()\[\]{}\"']*\d)[^\s`|*()\[\]{}\"']{12,}(?![(\[{])")),
    # a plain lowercase word of 8+ after a password label and an explicit ":" or "=", not a placeholder (2026-12-23)
    ("pwword", re.compile(r"(?i:passw\w*|passphrase|kennwort)[*_`\s\"'\[\]]*[:=][*_`\s\"']*(?!(?i:required|optional|placeholder|unchanged|redacted|changeme|example|provided|configured|omitted|removed|hidden)(?![A-Za-z0-9]))(?<![A-Za-z0-9])[a-z]{8,}(?![A-Za-z0-9_.(\[-])")),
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


# A scan that finds nothing must say what it looked at (Mori-shin, 23 Dec): `report_jsonl` gives the lines and strings
# scanned and the rules known, so an empty scan never reads as a pass. It also runs a check that needs no label: a long
# token of three character classes and high entropy, unmasked, within NEAR lines of a credential word. That check reports
# only (line numbers, never values): the garden's records are full of hashes, ids and signatures beside the word "key", so
# as a gate it would refuse most sessions; it is there so a reader sees what the label rules might have missed.
NEAR = 3
_CRED_WORD = re.compile(r"(?i)passw|passphrase|kennwort|token|secret|api[_-]?key|credential")
_LONG = re.compile(r"(?<![^\s\"'`|:=(\[{<,;])[A-Za-z0-9+/_=\-.!#%&?@^~]{20,}(?![^\s\"'`|:)\]}>,;])")


def _high_entropy(tok: str) -> bool:
    if tok.startswith("[REDACTED") or sum(bool(re.search(p, tok)) for p in (r"[a-z]", r"[A-Z]", r"\d", r"[^A-Za-z0-9]")) < 3:
        return False
    n = len(tok)
    return -sum(c / n * math.log2(c / n) for c in Counter(tok).values()) >= 3.5


def report_jsonl(data: bytes) -> dict:
    """What a scan covered, its hits, and the label-free flags. Counts and line numbers only, never a value."""
    lines = strings = 0
    near = set()
    for i, ln in enumerate(data.decode("utf-8", "replace").split("\n"), start=1):
        if not ln.strip():
            continue
        lines += 1
        try:
            strs = list(_strings(json.loads(ln)))
        except ValueError:
            strs = [ln]
        strings += len(strs)
        rows = "\n".join(strs).split("\n")
        cred = [j for j, r in enumerate(rows) if _CRED_WORD.search(r)]
        for j, r in enumerate(rows):
            if any(abs(j - c) <= NEAR for c in cred) and any(_high_entropy(t) for t in _LONG.findall(r)):
                near.add(i)
                break
    return {"lines": lines, "strings": strings, "rules": [k for k, _ in _RULES], "hits": trip_jsonl(data),
            "covered": lines > 0, "near_credential_word": sorted(near)}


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
