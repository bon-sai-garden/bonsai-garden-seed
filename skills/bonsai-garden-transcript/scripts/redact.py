#!/usr/bin/env python3
# ---
# id: 01M9YX9K68AV5KPV3PCF7S1CEB
# title: redact.py — no credential in a transcript (the one redactor, three callers)
# type: script
# tended-by: baisai
# created: 2026-12-16
# updated: 2026-12-30
# copyright: © 2026 Bonsai Garden · bon-sai.garden
# ---
"""
redact.py — mask credentials in a Claude Code session record, and scan for any that remain.

The gardener, 2026-12-16: "We do not transcript any sensitive security credentials."

ONE redactor, ONE sealed rule table (redaction-rules.json beside this file), THREE callers: the
capture hook (writes), the commit and push gates (read and refuse), the sweep (reports). Library
and command line.

Layers (the design note kept beside the capture hook):
  A structure   header values, Bearer/Basic, URL userinfo, secret-named query parameters
  B named       NAME=value, "NAME": "value", --flag value, where the name says secret
  C prefixes    provider key shapes and private key blocks, anywhere
  D commands    the whole result of a command or a Read that fetches a credential
  F entropy     a token-like run, only inside a curl/ssh/aws style command
  (E, values the host itself holds, is the hook's: it passes them in as `known`.)

A record is parsed and every DECODED string in it is redacted, so an escaped quote or an escaped
newline cannot hide a header or a key block; only lines that changed are re-serialised.

Never prints a value: not in a report, not in an exception, not in a count. A hit is a kind, a
line number and a keyed tag (HMAC of the value, first 6 hex). Failure messages carry the exception
CLASS, never its text.

    redact.py scan-file PATH...                 report, exit 1 on a hit
    redact.py scan-staged --repo R [--under P]  the staged blobs (index), exit 1 on a hit
    redact.py scan-range BASE..HEAD --repo R    every commit in a range, added lines, exit 1 on a hit
    redact.py sweep --root DIR [--out FILE] [--jobs N] [--file-budget S] [--resume]
                                                report only, to a host-local file outside git; one process per file,
                                                OUT.progress.jsonl written as it goes, a file over its budget is `timed-out`
"""

from __future__ import annotations

import argparse
import contextlib
import hashlib
import hmac
import json
import math
import os
import re
import secrets
import signal
import stat
import subprocess
import io
import sys
import zipfile
import threading
import time
from collections import Counter
from pathlib import Path
from urllib.parse import unquote

HERE = Path(__file__).resolve().parent
RULES_NAME = "redaction-rules.json"
RULES_RELPATH = "skills/bonsai-garden-transcript/scripts/redaction-rules.json"
ALLOW_NAME = "redaction-allow.json"
PLACEHOLDER = "[REDACTED:"
# Bounded time, a defence that does not rest on any single regex (2026-12-19: a sweep ran 3 days on a pattern that
# backtracked). Two guards, both fail closed: a string longer than MAX_STRING is masked whole, never scanned; and a record
# (a capture line, a scan line) that has not finished inside its budget is masked whole and reported by line number.
# The budget is a wall-clock timer (SIGALRM) and so needs the main thread of a POSIX process; elsewhere only the
# length cap holds, and that is said here rather than assumed.
MAX_STRING = int(os.environ.get("BONSAI_REDACT_MAX_STRING", 8_000_000))
RECORD_BUDGET_S = float(os.environ.get("BONSAI_REDACT_RECORD_BUDGET", 10))
LINE_BUDGET_S = float(os.environ.get("BONSAI_REDACT_LINE_BUDGET", 10))
SYNCED = ("Mobile Documents", "CloudStorage", "OneDrive", "iCloud", "Dropbox")


class BudgetExceeded(BaseException):
    """Raised by the wall-clock timer inside a regex. A BaseException so no `except Exception` swallows it."""


@contextlib.contextmanager
def budget(seconds: float | None):
    """Raise BudgetExceeded inside the block once `seconds` of wall clock have passed. No timer (seconds falsy, no
    setitimer, not the main thread): the block runs unbounded and only MAX_STRING protects it. Nests: an outer timer
    is restored with the time it had left."""
    if not seconds or not hasattr(signal, "setitimer") or threading.current_thread() is not threading.main_thread():
        yield
        return

    def _fire(signum, frame):
        raise BudgetExceeded()

    old_handler = signal.signal(signal.SIGALRM, _fire)
    t0 = time.monotonic()
    old_left, _ = signal.setitimer(signal.ITIMER_REAL, seconds)
    try:
        yield
    finally:
        signal.setitimer(signal.ITIMER_REAL, 0)
        signal.signal(signal.SIGALRM, old_handler)
        if old_left > 0:
            signal.setitimer(signal.ITIMER_REAL, max(old_left - (time.monotonic() - t0), 0.001))


class RedactError(Exception):
    """Redaction could not be done safely. The message never carries a value."""


# ── the host key: tags that cannot be brute-forced from a transcript ─────────


def state_dir() -> Path:
    d = os.environ.get("BONSAI_STATE_DIR", "").strip()
    return Path(d).expanduser() if d else Path.home() / ".bonsai-garden" / "state"


def _outside_synced(p: Path) -> bool:
    s = str(p.resolve())
    return not any(x in s for x in SYNCED)


def host_key() -> bytes:
    """32 random bytes in a 0600 file under the state dir. Created at first use. Refused, never
    repaired, when it is looser than 0600, owned by another, a link, or inside a synced folder."""
    d = state_dir()
    f = d / "redaction-host.key"
    try:
        if not f.exists():
            if not _outside_synced(d):
                raise RedactError("host key directory is inside a synced folder")
            d.mkdir(parents=True, exist_ok=True)
            fd = os.open(str(f), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            with os.fdopen(fd, "wb") as fh:
                fh.write(secrets.token_bytes(32))
        st = os.lstat(f)
        if not stat.S_ISREG(st.st_mode) or st.st_uid != os.getuid() or (st.st_mode & 0o077):
            raise RedactError("host key file is a link, not yours, or looser than 0600")
        key = f.read_bytes()
        if len(key) != 32:
            raise RedactError("host key file has the wrong size")
        return key
    except OSError as e:
        raise RedactError(f"host key unavailable ({type(e).__name__})") from None


# ── the rule table ───────────────────────────────────────────────────────────


_B64 = frozenset("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=")


class _TailMatch:
    def __init__(self, s: str, a: int, z: int):
        self._s, self._a, self._z = s, a, z

    def start(self):
        return self._a

    def end(self):
        return self._z

    def group(self, i=0):
        return self._s[self._a:self._z]


class _PemTail:
    """The body of a private key whose BEGIN line is missing (cut off, or in another block), found from its END line
    BACKWARDS: the rule's pattern is the END line; the body is the run of 40+ base64 characters before it, with
    whitespace, backslashes or an escaped newline/CR/tab between lines, one or more such runs. Walking back from each
    END is linear in the text; a forward regex over the same shape was quadratic in the number of blocks."""

    def __init__(self, end_pattern: str):
        self.end = re.compile(end_pattern)

    def _walk(self, s: str, pos: int) -> int | None:
        i, first = pos, None
        while True:
            j = i  # separator, backwards
            while j > 0:
                c = s[j - 1]
                if c.isspace() or c == "\\":
                    j -= 1
                elif c in "nrt" and j >= 2 and s[j - 2] == "\\":
                    j -= 2
                else:
                    break
            if j == i:
                break
            k = j  # run, backwards
            while k > 0 and s[k - 1] in _B64:
                k -= 1
            if j - k < 40:
                break
            first, i = k, k
        return first

    def finditer(self, s: str):
        last = 0
        for m in self.end.finditer(s):
            a = self._walk(s, m.start())
            if a is not None and a >= last:
                last = m.end()
                yield _TailMatch(s, a, m.end())

    def search(self, s: str):
        return next(self.finditer(s), None)

    def sub(self, fn, s: str) -> str:
        out, pos = [], 0
        for m in self.finditer(s):
            out.append(s[pos:m.start()])
            out.append(fn(m))
            pos = m.end()
        out.append(s[pos:])
        return "".join(out)


class Rules:
    def __init__(self, raw: dict):
        try:
            self.version = str(raw["version"])
            self.headers = [h.lower() for h in raw["headers"]]
            self.q_names = [q.lower() for q in raw["query_names"]]
            self.name_strong = re.compile(raw["name_strong"], re.I)
            self.name_weak = re.compile(raw["name_weak"], re.I)
            self.name_exc = re.compile(raw["name_exclude"], re.I)
            self.prefixes = [(r["name"], _PemTail(r["pattern"]) if r["name"] == "pem-tail" else re.compile(r["pattern"])) for r in raw["prefixes"]]
            cpr = raw["command_path_regex"]
            self.commands = [re.compile(c.replace("PATHS", cpr), re.I) for c in raw["commands"]]
            self.paths = [re.compile(p) for p in raw["paths"]]
            self.pre_c = tuple(raw["prefilter_c"])
            self.pre_b = tuple(raw["prefilter_b"])
            self.ent_bins = re.compile(r"\b(?:%s)\b" % raw["entropy_binaries"])
            self.ent_len = int(raw["entropy_min_len"])
            self.ent_bits = float(raw["entropy_min_bits"])
            self.allow = [re.compile(a["pattern"]) for a in raw["allow_shapes"]]
        except (KeyError, TypeError, re.error, ValueError) as e:
            raise RedactError(f"rule table is malformed ({type(e).__name__})") from None
        hdr = "|".join(re.escape(h) for h in sorted(self.headers, key=len, reverse=True))
        self.re_header = re.compile(
            r"(?P<n>(?<![\w-])(?:%s))(?P<s>[\"']?\s*(?:[:=]|\t)\s*[\"']?)(?P<scheme>(?:Bearer|Basic|Token|Digest|Bot)\s+)?(?P<v>[^\r\n\"']+)" % hdr,
            re.I,
        )
        self.re_bearer = re.compile(r"(?P<n>\b(?:Bearer|Basic))(?P<s>\s+)(?P<v>[A-Za-z0-9._~+/=\-]{8,})", re.I)
        self.re_userinfo = re.compile(r"(?P<n>(?<![A-Za-z0-9+.\-])[A-Za-z][A-Za-z0-9+.\-]{0,30}://[^/\s:@'\"]{1,200}:)(?P<v>[^@\s/'\"]+)(?=@)")
        qn = "|".join(re.escape(q) for q in sorted(self.q_names, key=len, reverse=True))
        self.re_userinfo2 = re.compile(r"(?P<n>://)(?P<v>[^/\s:@'\"?#]{20,})(?=@)")
        self.re_userinfo3 = re.compile(r"(?P<n>:/" r"/:)(?P<v>[^@\s/'\"]+)(?=@)")
        self.re_credflag = re.compile(r"(?<![\w-])(?P<n>(?:-u|-U|--user|--proxy-user)\s+[\"']?)(?P<u>[^\s:\"']+:)(?P<v>[^\s\"']+)")
        self.re_pflag = re.compile(r"(?<![\w-])(?P<n>-p\s*)(?P<v>[^\s\"'-][^\s\"']{2,})")
        self.re_pctx = re.compile(r"\b(?:mysql|mysqldump|mariadb|sshpass|docker|podman|mongosh?|redis-cli|psql|ftp|smbclient)\b")
        self.re_xml = re.compile(r"(?P<n><(?P<tag>[A-Za-z][\w.\-]*)(?:\s[^>]{0,300})?>)(?P<v>[^<>\n]{3,})(?=</)")
        self.re_query = re.compile(r"(?P<n>[?&;](?:%s)=)(?P<v>[^&\s'\"#]+)" % qn, re.I)
        self.re_assign = re.compile(
            r"(?<![\w.])(?P<n>[A-Za-z_][\w.\-]{0,80})(?P<s>[\"']?\s*(?P<op>[:=])\s*)(?:(?P<q>[\"'])(?P<qv>[^\"'\n]*)(?P=q)|(?P<uv>[^\s\"'`,;&)}\]]+))"
        )
        self.re_flag = re.compile(r"(?<![\w-])(?P<n>--?[A-Za-z][\w\-]{2,})(?P<s>\s+)(?P<v>\"[^\"\n]*\"|'[^'\n]*'|[^\s\"'-][^\s\"']*)")
        self.re_run = re.compile(r"[A-Za-z0-9+/_=\-]{%d,}" % self.ent_len)
        self.re_seg = re.compile(r"[A-Za-z]+")


def _blake(data: bytes) -> str:
    return hashlib.blake2b(data, digest_size=64).hexdigest()


def load_rules(path: Path | str | None = None) -> Rules:
    """Load the sealed table. Fails closed: a missing table, a missing sidecar, a sidecar whose
    file-hash is not the table's bytes, or a table that does not parse, is a failure, never a
    fallback to fewer rules. (The signature itself is verified by the caller against the pinned
    key, offline; this checks the table is the file that was sealed.)"""
    p = Path(path) if path else HERE / RULES_NAME
    try:
        data = p.read_bytes()
        side = json.loads((p.parent / f".{p.name}.bonsaisig").read_text(encoding="utf-8"))
        if side.get("file-hash") != _blake(data):
            raise RedactError("rule table does not match its seal")
        return Rules(json.loads(data.decode("utf-8")))
    except RedactError:
        raise
    except (OSError, ValueError) as e:
        raise RedactError(f"rule table unavailable ({type(e).__name__})") from None


# ── masking ──────────────────────────────────────────────────────────────────


def tag_of(key: bytes, value: str) -> str:
    return hmac.new(key, value.encode("utf-8", "surrogatepass"), hashlib.sha256).hexdigest()[:6]


def _is_ref(v: str) -> bool:
    """A reference, a placeholder or a plain word: the safe pattern, left readable."""
    v = v.strip().strip("\"'")
    if not v or v.startswith(("$", "<", "{", "%", "(", "[", "...", "***", "###", "@", "#")):
        return True
    if v.startswith(PLACEHOLDER):
        return True
    low = v.lower()
    if low in {"true", "false", "null", "none", "yes", "no", "nil", "undefined", "required", "optional", "string", "bearer", "basic", "await", "new", "self", "this", "os", "process", "env", "config", "args", "opts", "options", "params", "request", "req", "data", "input", "getpass", "secrets", "require", "import", "function", "return", "lambda", "async", "def", "var", "let", "const", "str", "int", "bytes", "any", "object", "dict", "list"}:
        return True
    if re.fullmatch(r"x{3,}|\*+|\.+|-+|_+|your[_-].*|my[_-].*|example.*|changeme|placeholder.*|redacted", low):
        return True
    if re.fullmatch(r"\d{1,7}", v):
        return True
    return False



# Values a label leads, with no outside shape of their own (2026-12-23): an app password, sixteen lowercase letters with no
# digit, joined or spaced in fours; and a hex token, which bare is indistinguishable from a commit or a fingerprint. Each is
# masked only within LED_WINDOW characters after its label, on the same line. A spaced app password also needs a marker
# between label and value (":", "=", "|", "is", "was"), so prose of four-letter words after "password" is left alone,
# unless the label itself is "app password", which names that very shape (1.2.3: "app password" then the four groups,
# no marker, was missed every time); a hex
# value is left alone when the words between name it as a hash.
LED_WINDOW = 40
# letter-and-digit boundaries, not \b: "_password_" (Markdown italics) is a label too, and "_" is a word character
_LED_PW_LABEL = re.compile(r"(?i)(?<![A-Za-z0-9])(?:app[ _-]?)?(?:passw(?:or)?d|passwort|kennwort|passphrase|pwd)s?(?![A-Za-z0-9])")
_LED_HEX_LABEL = re.compile(r"(?i)(?<![A-Za-z0-9])(?:token|secret|passw(?:or)?d|client[ _-]?secret|api[ _-]?key|access[ _-]?token|refresh[ _-]?token)s?(?![A-Za-z0-9])")
_LED_APPPW = re.compile(r"(?<![A-Za-z0-9])[a-z]{4}( ?)[a-z]{4}\1[a-z]{4}\1[a-z]{4}(?![A-Za-z0-9])")
_LED_HEX = re.compile(r"(?<![0-9A-Za-z])(?:[0-9a-fA-F]{64}|[0-9a-fA-F]{40}|[0-9a-fA-F]{32})(?![0-9A-Za-z])")
_LED_TIGHT = re.compile(r"(?i)[\s\"'`*|:=>\-]*(?:\b(?:is|was|ist|lautet)\b[\s\"'`:]*)?")
_LED_MARKER = re.compile(r"(?i)[:=|]|\b(?:is|was|ist|lautet)\b")
# a password word's value in Markdown: the label bold or in a table cell, the colon inside or outside the bold, the value
# bare or in backticks. Needs a marker (":", "=", "|") in the gap, and a value that is not a plain word: a digit, a symbol
# or mixed case, or twelve letters or more.
_LED_PWVAL = re.compile(r"(?<![A-Za-z0-9])`?(?P<v>[^\s`|\"'][^\s`|]{5,})")
# With an explicit ":" or "=" after a password label, any value of 6 or more counts, a plain lowercase word included
# (Mori-shin, 23 Dec: real passwords are often one); only a placeholder or code stays.
# the real placeholder shapes only (Mori-shin, 23 Dec): "your-"/"my-" followed by a credential word and at most a closed
# tail; "example" and "placeholder" alone or so followed. A name or a word after "my-", or a digit after "example", is a
# password. (No literal sample values here: the test suite plants random ones and scans every file it writes.)
_PW_WORD = r"(?:password|passwd|pwd|pass|token|key|secret|here|value)"
_PW_TAIL = r"(?:[_-](?:here|value|goes[_-]here|goes[_-]in[_-]here))?"  # a closed tail: a credential word with digits after it is a password
# words each ended by _ or -. Written so a string reads one way only: \w holds _, and (?:\w+[_-])* backtracked exponentially
_PW_PARTS = r"(?:\w+-)*(?:\w+_)?"
_LED_PW_PLACEHOLDER = re.compile(rf"(?i)(?:none|null|nil|empty|unset|required|optional|unchanged|redacted|changeme|provided|configured|"
                                 rf"hidden|omitted|removed|n/a|tbd|todo|\*+|x{{3,}}|\.+|-+"
                                 rf"|(?:your|my)[_-]{_PW_PARTS}{_PW_WORD}{_PW_TAIL}"
                                 rf"|(?:example|placeholder)(?:[_-]{_PW_PARTS}{_PW_WORD}{_PW_TAIL})?)")
# code reads in plain segments: snake or camelCase (os.environ, self.config.pw1234, cfg["pw"]); a random mixed-case run
# with a dot or an underscore in it is a value, not a name
_SEG = r"(?:_*[a-z][a-z0-9_]*(?:[A-Z][a-z0-9]+)*)"
_LED_PW_CODE = re.compile(rf"{_SEG}(?:\.{_SEG})*\(.*\)\W*|{_SEG}(?:\.{_SEG})+(?:\[.*\])?\W*|{_SEG}\[.*\]\W*"
                          r"|(?:get|set|load|read|fetch|make|build|from|use|find|lookup|resolve)[A-Z]\w*")
_LED_CODE = re.compile(r"[A-Za-z_][\w.]*\(.*\)\W*|[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)+(?:\[.*\])?\W*|[A-Za-z_]\w*\[.*\]\W*|[a-z]+(?:[A-Z][a-z]+)+|[a-z]+(?:_[a-z]+)+")
_LED_PWGAP = re.compile(r"[\s*_`|:=\"'\[\](){}<>#~\-]*")  # every Markdown or quoting mark a label sits in (Mori-shin, 23 Dec)
_LED_HASHY = re.compile(r"(?i)sha|commit|hash|fingerprint|digest|checksum|\bulid\b|\bfp\b")

class Redactor:
    def __init__(self, rules: Rules, key: bytes, known: list[str] | None = None):
        self.r = rules
        self.key = key
        self.known = [k for k in (known or []) if len(k) >= 8]
        self.counts: Counter = Counter()

    def mask(self, kind: str, value: str) -> str:
        self.counts[kind] += 1
        return f"{PLACEHOLDER}{kind}:{tag_of(self.key, value)}]"

    # the allow-list passes a candidate by SHAPE; layers A and B never ask it (context beats shape)
    def _allowed(self, tok: str) -> bool:
        return any(a.search(tok) for a in self.r.allow)

    def text(self, s: str, entropy: bool = False, layers: str = "ABCF") -> str:
        if len(s) < 6:
            return s
        if len(s) > MAX_STRING:  # too long to scan in bounded time: fail closed, mask it whole
            return self.mask("oversize", s)
        r = self.r
        low = s.lower()
        if "C" in layers:
            if any(f in s for f in r.pre_c):
                for name, rx in r.prefixes:
                    if name in ("pem-tail", "pem-end") and "-----END" not in s:
                        continue
                    if rx.search(s):
                        s = rx.sub(lambda m, n=name: self.mask(n, m.group(0)), s)
            for k in self.known:
                if k in s:
                    s = s.replace(k, self.mask("known", k))
        if "A" in layers:
            if any(h in low for h in r.headers):
                s = r.re_header.sub(self._header, s)
            if "bearer" in low or "basic" in low:
                s = r.re_bearer.sub(self._bearer, s)
            if "://" in s and "@" in s:
                s = r.re_userinfo.sub(self._userinfo, s)
                s = r.re_userinfo2.sub(self._userinfo, s)
                s = r.re_userinfo3.sub(self._userinfo, s)
            if " -" in s or s.startswith("-"):
                s = r.re_credflag.sub(lambda m: m["n"] + m["u"] + self.mask("userpass", m["v"]) if not _is_ref(m["v"]) else m.group(0), s)
                if r.re_pctx.search(s):
                    s = r.re_pflag.sub(lambda m: m["n"] + self.mask("passflag", m["v"]) if not _is_ref(m["v"]) else m.group(0), s)
            if "=" in s:
                s = r.re_query.sub(self._query, s)
        if "B" in layers and "bonsaisig/2" not in s and any(f in low for f in r.pre_b):
            if ":" in s or "=" in s:
                s = r.re_assign.sub(self._assign, s)
            if "<" in s:
                s = r.re_xml.sub(self._xml, s)
            if "-" in s:
                s = r.re_flag.sub(self._flag, s)
            s = self._led(s)
        if entropy and "F" in layers and r.ent_bins.search(s):
            s = r.re_run.sub(self._entropy, s)
        if "%" in s and "A" in layers and re.search(r"%[0-9A-Fa-f]{2}", s):
            u = unquote(s)
            if u != s:
                u2 = self.text(u, entropy, layers)
                if u2 != u:
                    s = u2
        return s

    def _led(self, s: str) -> str:
        """Mask a value its label leads (see LED_WINDOW): an app password after a password word, a hex token after a
        credential word. Left to right, so a masked value is never scanned twice."""
        for label, shape, kind in ((_LED_PW_LABEL, _LED_APPPW, "apppw"), (_LED_HEX_LABEL, _LED_HEX, "credhex"), (_LED_PW_LABEL, _LED_PWVAL, "pwval")):
            if not label.search(s):
                continue
            pos = 0
            while True:
                lm = label.search(s, pos)
                if not lm:
                    break
                pos = lm.end()
                m = shape.search(s, lm.end())
                if not m or m.start() - lm.end() > LED_WINDOW:
                    continue
                gap = s[lm.end():m.start()]
                if "\n" in gap or (kind == "credhex" and _LED_HASHY.search(gap)):
                    continue
                if kind == "apppw" and m.group(1) and not (_LED_TIGHT.fullmatch(gap) and (
                        _LED_MARKER.search(gap) or lm.group(0)[:3].lower() == "app")):
                    continue
                a, z = m.span()
                if kind == "pwval":
                    v = m.group("v").rstrip("*\"'")

                    if not _LED_PWGAP.fullmatch(gap) or v.startswith("[REDACTED") or v.startswith("$") or v.startswith("<"):
                        continue
                    if re.search(r"[:=]", gap):  # explicit: any 6+, not a placeholder, not code
                        if len(v) < 6 or _LED_PW_PLACEHOLDER.fullmatch(v) or _LED_PW_CODE.fullmatch(v):
                            continue
                    elif "|" not in gap or len(v) < 8 or _LED_PW_PLACEHOLDER.fullmatch(v) or _LED_PW_CODE.fullmatch(v) \
                            or not (re.search(r"[\d\W_]", v) or (re.search(r"[a-z]", v) and re.search(r"[A-Z]", v)) or len(v) >= 12):
                        continue
                    a = m.start("v")
                    z = a + len(v)
                elif _is_ref(m.group(0)):
                    continue
                masked = self.mask(kind, s[a:z])
                s = s[:a] + masked + s[z:]
                pos = a + len(masked)
        return s

    def _header(self, m):
        v = m["v"]
        if _is_ref(v) or (not m["scheme"] and self._code_like(v.strip())):
            return m.group(0)
        return m["n"] + m["s"] + (m["scheme"] or "") + self.mask("header", v.rstrip())

    def _userinfo(self, m):
        return m.group(0) if _is_ref(m["v"]) else m["n"] + self.mask("userinfo", m["v"])

    def _xml(self, m):
        if not self._name_ok(m["tag"]) or _is_ref(m["v"]) or self._code_like(m["v"]):
            return m.group(0)
        return m["n"] + self.mask("xml", m["v"])

    def _bearer(self, m):
        v = m["v"]
        if _is_ref(v) or not (re.search(r"\d", v) or len(v) >= 32):
            return m.group(0)
        return m["n"] + m["s"] + self.mask("bearer", v)

    def _query(self, m):
        return m.group(0) if _is_ref(m["v"]) else m["n"] + self.mask("query", m["v"])

    def _name_ok(self, name: str) -> int:
        """0 not a secret's name, 1 weak (a bare key or signature: only a long opaque value counts), 2 strong."""
        if self.r.name_exc.search(name):
            return 0
        if self.r.name_strong.search(name):
            return 2
        return 1 if self.r.name_weak.search(name) else 0

    @staticmethod
    def _code_like(v: str) -> bool:
        """Source code on the right of an assignment (os.environ['X'], getpass(), self.token, getToken): a reference to a
        secret, not the secret. A real value has no call or index, and nearly always a digit."""
        if re.search(r"[(\[{]|\)$", v):
            return True
        if re.fullmatch(r"[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)+", v) and not re.search(r"\d", v):
            return True
        if re.fullmatch(r"[a-z]+(?:[A-Z][a-z]+)+|[a-z]+(?:_[a-z]+)+", v) and len(v) < 60:
            return True
        return False

    @staticmethod
    def _weak_value_ok(v: str) -> bool:
        return len(v) >= 16 and not re.search(r"\s", v) and bool(re.search(r"\d", v))

    def _assign(self, m):
        name = m["n"]
        nk = 0 if name.upper() == "REDACTED" else self._name_ok(name)
        if not nk:
            return m.group(0)
        if m["q"]:
            v, quoted = m["qv"], True
        else:
            v, quoted = m["uv"], False
        if _is_ref(v) or len(v) < 3 or (nk == 1 and not self._weak_value_ok(v)):
            return m.group(0)
        if not quoted and self._code_like(v):
            return m.group(0)
        if not quoted and m["op"] == ":" and not (len(v) >= 8 and re.search(r"[\d_/+=\-]", v)) \
                and not (len(v) >= 12 and re.search(r"(?i)passw|passphrase|kennwort|pwd", name)):
            return m.group(0)
        masked = self.mask("assign", v)
        if quoted:
            return f"{name}{m['s']}{m['q']}{masked}{m['q']}"
        return f"{name}{m['s']}{masked}"

    def _flag(self, m):
        name = m["n"].lstrip("-")
        nk = self._name_ok(name)
        if not nk:
            return m.group(0)
        v = m["v"]
        inner = v[1:-1] if v[:1] in "\"'" and v[-1:] == v[:1] else v
        if _is_ref(inner) or len(inner) < 3 or (v[:1] not in "\"'" and self._code_like(inner)) or (nk == 1 and not self._weak_value_ok(inner)):
            return m.group(0)
        q = v[0] if v[:1] in "\"'" else ""
        return f"{m['n']}{m['s']}{q}{self.mask('flag', inner)}{q}"

    def _entropy(self, m):
        tok = m.group(0)
        if tok.startswith(PLACEHOLDER) or self._allowed(tok):
            return tok
        rest = "/".join(x for x in tok.strip("/=-_").split("/") if not self._allowed(x))
        if len(rest) < self.r.ent_len:
            return tok
        classes = sum(
            bool(re.search(p, tok)) for p in (r"[a-z]", r"[A-Z]", r"\d", r"[+/_=\-]")
        )
        if classes < 3:
            return tok
        n = len(tok)
        h = -sum(c / n * math.log2(c / n) for c in Counter(tok).values())
        if h < self.r.ent_bits:
            return tok
        return self.mask("entropy", tok)

    # ── command and path results (layer D) ──
    def d_label_for_tool(self, name: str, inp) -> str | None:
        if not isinstance(inp, dict):
            return None
        cmd = inp.get("command")
        if isinstance(cmd, str):
            for rx in self.r.commands:
                m = rx.search(cmd)
                if m:
                    w = re.search(r"[A-Za-z]+", m.group(0))
                    return (w.group(0).lower() if w else "cmd")[:16]
        for k in ("file_path", "path", "notebook_path", "pattern", "glob"):
            v = inp.get(k)
            if isinstance(v, str) and any(rx.search(v) for rx in self.r.paths):
                return "file"
        return None


# ── walking a record: every decoded string ───────────────────────────────────


def _walk(red: Redactor, v, entropy=False, layers="ABCF"):
    """Returns (new, changed). Strings that are themselves JSON are parsed and walked."""
    if isinstance(v, str):
        orig = v
        if len(v) > 1 and v[0] in "{[" and v[-1] in "}]":
            try:
                inner = json.loads(v)
            except ValueError:
                inner = None
            if isinstance(inner, (dict, list)):
                new_inner, ch = _walk(red, inner, entropy, layers)
                if ch:
                    v = json.dumps(new_inner, ensure_ascii=False, separators=(",", ":"))
        out = red.text(v, entropy, layers)
        return out, out != orig
    if isinstance(v, list):
        v, split_changed = _mask_split(red, v)
        changed = split_changed
        out = []
        for x in v:
            nx, ch = _walk(red, x, entropy, layers)
            changed |= ch
            out.append(nx)
        return out, changed
    if isinstance(v, dict):
        changed = False
        out = {}
        sealed = str(v.get("format", "")).startswith("bonsaisig/") or v.get("type") in ("thinking", "redacted_thinking")
        for k, x in v.items():
            if k == "data" and v.get("type") == "base64":
                out[k] = x
                continue
            if isinstance(k, str) and len(k) >= 20:
                nk2 = red.text(k, False, "C")
                if nk2 != k:
                    out[nk2] = _walk(red, x, entropy, layers)[0]
                    changed = True
                    continue
            if isinstance(x, str) and not sealed and "B" in layers and isinstance(k, str):
                kl = k.lower()
                nk = 2 if kl in red.r.headers else red._name_ok(k)
                if nk and not _is_ref(x) and len(x) >= 3 and not x.startswith(PLACEHOLDER) and (nk == 2 or red._weak_value_ok(x)):
                    mt = re.match(r"(?:Bearer|Basic|Token|Digest|Bot)\s+", x, re.I)
                    lead = mt.group(0) if mt else ""
                    out[k] = lead + red.mask("key", x[len(lead):])
                    changed = True
                    continue
            nx, ch = _walk(red, x, entropy or k == "command", layers)
            changed |= ch
            out[k] = nx
        return out, changed
    return v, False


def _text_slots(lst):
    """The direct text pieces of a content list: (index, key, text). A secret cut across two blocks is one secret."""
    slots = []
    for i, b in enumerate(lst):
        if isinstance(b, str):
            slots.append((i, None, b))
        elif isinstance(b, dict) and b.get("type") in ("text", None) and isinstance(b.get("text"), str):
            slots.append((i, "text", b["text"]))
    return slots


def _mask_split(red: Redactor, lst):
    """Join the neighbouring text blocks and look for a layer C shape that no single block holds. The blocks the match
    touches are masked in the part they hold (the first carries the placeholder, the rest are emptied there)."""
    slots = _text_slots(lst)
    if len(slots) < 2:
        return lst, False
    joined = "".join(t for _, _, t in slots)
    if not any(f in joined for f in red.r.pre_c):
        return lst, False
    spans = []
    for name, rx in red.r.prefixes:
        if name in ("pem-tail", "pem-end") and "-----END" not in joined:
            continue
        for m in rx.finditer(joined):
            spans.append((m.start(), m.end(), name, m.group(0)))
    if not spans:
        return lst, False
    bounds, pos = [], 0
    for _, _, t in slots:
        bounds.append((pos, pos + len(t)))
        pos += len(t)
    new = [list(x) for x in slots]
    changed = False
    for a, b, name, val in spans:
        touched = [i for i, (x, y) in enumerate(bounds) if x < b and y > a]
        if len(touched) < 2:
            continue  # inside one block: the ordinary pass masks it
        for n, i in enumerate(touched):
            x, y = bounds[i]
            lo, hi = max(a, x) - x, min(b, y) - x
            t = new[i][2]
            new[i][2] = t[:lo] + (red.mask(name, val) if n == 0 else "") + t[hi:]
        changed = True
    if not changed:
        return lst, False
    out = list(lst)
    for i, key, t in new:
        if key is None:
            out[i] = t
        else:
            out[i] = dict(lst[i], text=t)
    return out, True


def _tool_uses(red: Redactor, objs) -> dict[str, str]:
    """tool_use id -> label, for the tools whose result is a credential (layer D)."""
    found: dict[str, str] = {}
    for o in objs:
        msg = o.get("message") if isinstance(o, dict) else None
        content = msg.get("content") if isinstance(msg, dict) else None
        if not isinstance(content, list):
            continue
        for b in content:
            if isinstance(b, dict) and b.get("type") == "tool_use":
                lab = red.d_label_for_tool(b.get("name", ""), b.get("input"))
                if lab:
                    found[b.get("id", "")] = lab
    return found


def _block_mask(red: Redactor, label: str, n: int) -> str:
    red.counts["cmd-output"] += 1
    return f"{PLACEHOLDER}cmd-output:{label}:{n}b]"


def _parse(ln: str):
    if not ln.strip():
        return None
    try:
        return json.loads(ln)
    except ValueError:
        return False


def _timeout_line(red: Redactor, n: int) -> str:
    red.counts["timeout"] += 1
    return json.dumps({"type": "redacted", "note": f"{PLACEHOLDER}timeout:{n}b]"}, separators=(",", ":"))


def redact_jsonl(data: bytes, rules: Rules, key: bytes, known: list[str] | None = None, record_budget: float | None = None):
    """-> (bytes, report). Line for line, in order; a line that held nothing is byte-identical.
    Raises RedactError (no value in the message) if the record cannot be made safe.
    A record that does not finish inside `record_budget` seconds (default RECORD_BUDGET_S) is replaced whole by a
    timeout placeholder (fail closed) and listed in report["timed_out_line_numbers"]."""
    red = Redactor(rules, key, known)
    rb = RECORD_BUDGET_S if record_budget is None else record_budget
    try:
        text = data.decode("utf-8")
    except UnicodeDecodeError:
        raise RedactError("record is not UTF-8") from None
    lines = text.split("\n")
    # first pass: which tool_use ids name a credential-bearing command. Each line is parsed and dropped, so a
    # 350 MB record is not held twice as Python objects.
    d_ids: dict[str, str] = {}
    for ln in lines:
        o = _parse(ln)
        if o:
            try:
                with budget(rb):
                    d_ids.update(_tool_uses(red, (o,)))
            except BudgetExceeded:  # fail closed: every tool_use on this line counts as credential-bearing
                msg = o.get("message") if isinstance(o, dict) else None
                content = msg.get("content") if isinstance(msg, dict) else None
                for b in content if isinstance(content, list) else []:
                    if isinstance(b, dict) and b.get("type") == "tool_use":
                        d_ids[b.get("id", "")] = "timeout"
    out_lines: list[str] = []
    changed_lines: list[int] = []
    timed_out: list[int] = []
    for i, ln in enumerate(lines, start=1):
        o = _parse(ln)
        if o is None:
            out_lines.append(ln)
            continue
        try:
            with budget(rb):
                if o is False:  # a line that is not JSON: redacted as text, and must come out clean
                    new = red.text(ln, entropy=True)
                    if new != ln:
                        changed_lines.append(i)
                    out_lines.append(new)
                    continue
                ch = False
                if d_ids and isinstance(o, dict):
                    msg = o.get("message")
                    content = msg.get("content") if isinstance(msg, dict) else None
                    hit_label = None
                    if isinstance(content, list):
                        for b in content:
                            if isinstance(b, dict) and b.get("type") == "tool_result" and b.get("tool_use_id") in d_ids:
                                hit_label = d_ids[b["tool_use_id"]]
                                if isinstance(b.get("content"), str) and b["content"].startswith(PLACEHOLDER + "cmd-output:"):
                                    continue
                                n = len(json.dumps(b.get("content"), ensure_ascii=False))
                                b["content"] = _block_mask(red, hit_label, n)
                                ch = True
                    tur = o.get("toolUseResult")
                    if hit_label and tur is not None and not (isinstance(tur, str) and tur.startswith(PLACEHOLDER + "cmd-output:")):
                        o["toolUseResult"] = _block_mask(red, hit_label, len(json.dumps(o["toolUseResult"], ensure_ascii=False)))
                        ch = True
                new_o, ch2 = _walk(red, o)
                if ch or ch2:
                    changed_lines.append(i)
                    out_lines.append(json.dumps(new_o, ensure_ascii=False, separators=(",", ":")))
                else:
                    out_lines.append(ln)
        except BudgetExceeded:
            timed_out.append(i)
            changed_lines.append(i)
            out_lines.append(_timeout_line(red, len(ln)))
        except RedactError:
            raise
        except Exception as e:  # never str(e): it can carry a snippet of the value
            raise RedactError(f"redaction failed on record {i} ({type(e).__name__})") from None
    out = "\n".join(out_lines).encode("utf-8")
    report = {
        "rules_version": rules.version,
        "counts_by_kind": dict(red.counts),
        "lines_changed": len(changed_lines),
        "changed_line_numbers": changed_lines,
        "timed_out_line_numbers": timed_out,
    }
    return out, report


def redact_text(s: str, rules: Rules, key: bytes, known: list[str] | None = None, layers: str = "ABCF"):
    red = Redactor(rules, key, known)
    try:
        with budget(RECORD_BUDGET_S):
            out = red.text(s, entropy=True, layers=layers)
    except BudgetExceeded:
        out = red.mask("timeout", s)
    return out, dict(red.counts)


# ── the scanner (the gates' entry point) ─────────────────────────────────────


def scan_lines(text: str, rules: Rules, key: bytes, layers: str = "ABC"):
    """-> [(line_no, kind, tag, line_hash)]. A line that would change under the redactor is a hit. A line (or the
    whole-text pass, line 0) that does not finish inside LINE_BUDGET_S is a hit of kind `timeout`: fail closed.
    Multi-line blocks (private keys) are found by a whole-text pass, reported at line 0 if no
    single line carried them. Never returns a value."""
    hits = []
    seen_kinds = set()
    for i, ln in enumerate(text.split("\n"), start=1):
        if len(ln) < 6:
            continue
        red = Redactor(rules, key)
        try:
            with budget(LINE_BUDGET_S):
                new = red.text(ln, entropy=False, layers=layers)
        except BudgetExceeded:
            lh = hashlib.sha256(ln.encode("utf-8", "surrogatepass")).hexdigest()[:16]
            hits.append((i, "timeout", "------", lh))
            seen_kinds.add("timeout")
            continue
        if new != ln:
            lh = hashlib.sha256(ln.encode("utf-8", "surrogatepass")).hexdigest()[:16]
            for m in re.finditer(r"\[REDACTED:([\w\-]+):([0-9a-f]{6})\]", new):
                hits.append((i, m[1], m[2], lh))
                seen_kinds.add(m[1])
    red = Redactor(rules, key)
    # one pass over the whole text; a text past MAX_STRING goes in overlapping windows (a key block is far shorter
    # than the overlap), so the length cap never turns a big file into a false hit
    win, ov = MAX_STRING // 2, min(1_000_000, MAX_STRING // 4)
    spans = [(0, len(text))] if len(text) <= MAX_STRING else [(a, min(a + win, len(text))) for a in range(0, len(text), win - ov)]
    for a, z in spans:
        try:
            with budget(LINE_BUDGET_S):
                red.text(text[a:z], entropy=False, layers="C")
        except BudgetExceeded:
            hits.append((0, "timeout", "------", ""))
            break
    for kind in red.counts:
        if kind not in seen_kinds:
            hits.append((0, kind, "------", ""))
    return hits


def scan_jsonl(data: bytes, rules: Rules, key: bytes):
    _, rep = redact_jsonl(data, rules, key)
    return rep


def load_allow() -> set[tuple[str, str, str]]:
    p = HERE / ALLOW_NAME
    if not p.is_file():
        return set()
    try:
        return {(a["path"], a["kind"], a["lh"]) for a in json.loads(p.read_text(encoding="utf-8")).get("allow", [])}
    except (OSError, ValueError, KeyError, TypeError):
        raise RedactError("allow-list is unreadable") from None


BROAD = "AC"      # high-precision layers, every staged text file
NARROW = "ABC"    # plus named assignments, under the transcript and log paths
NARROW_PATHS = ("transcripts/", "diary/logs/")


def _git(repo: str, *args: str) -> bytes:
    r = subprocess.run(["git", "-C", repo, *args], capture_output=True)
    if r.returncode != 0:
        raise RedactError(f"git {args[0]} failed")
    return r.stdout


BINARY_EXT = (".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".pdf", ".zip", ".gz", ".tgz", ".bin", ".woff", ".woff2", ".ttf", ".mp3", ".mp4", ".mov", ".wav", ".stl", ".3mf", ".step", ".so", ".dylib", ".pyc")


def _is_text(b: bytes, name: str = "") -> bool:
    """A file is skipped as binary by its extension, never by a NUL byte (a planted NUL must not switch the scan off)."""
    return not name.lower().endswith(BINARY_EXT)


ARCHIVE_EXT = (".zip", ".skill", ".plugin")


def _texts(b: bytes, name: str, depth: int = 0, unscanned: list | None = None) -> list[tuple[str, bytes]]:
    """What of a file is text to scan, each with its label. An archive (.zip, .skill, .plugin) is opened and its members
    scanned, nested ones too, as `archive!member`: its compressed bytes are no text, and reading them as text both misses
    a key inside and finds ones that are not there (2026-12-21, a userpass hit in a build's deflate stream). An archive
    that does not open is read as it is (fail closed). What cannot be scanned is put in `unscanned` (label, why) for the
    caller to say: an archive nested past four levels (a finding that refuses: read raw, its deflate would hide a key)
    and a member over 16 MiB (counted aloud, as a loose blob over it is skipped). Known limit (Mori-shin's read): a member
    whose own extension is binary (.png, .bin, .gz, .tgz…) is skipped as a loose file would be, and .gz, .tgz, .jar, .whl
    and .docx are not opened. One member that fails to read sends the whole archive back to raw: closed, though the
    members already read are dropped."""
    if unscanned is None:
        unscanned = []
    if name.lower().endswith(ARCHIVE_EXT):
        if depth >= 4:
            unscanned.append((name, "nests past four levels of archive: not scanned, refused"))
            return []
        try:
            z = zipfile.ZipFile(io.BytesIO(b))
            out = []
            for i in z.infolist():
                if i.is_dir():
                    continue
                if i.file_size > 16 * 1024 * 1024:
                    unscanned.append((f"{name}!{i.filename}", "over 16 MiB: not scanned"))
                    continue
                out += _texts(z.read(i), f"{name}!{i.filename}", depth + 1, unscanned)
            return out
        except (zipfile.BadZipFile, zipfile.LargeZipFile, RuntimeError, NotImplementedError, OSError, EOFError):
            return [(name, b)]
    return [(name, b)] if _is_text(b, name) else []


def _say_unscanned(unscanned: list) -> int:
    """Print what could not be scanned; an archive past the depth limit counts as a finding, an oversized member only aloud."""
    bad = 0
    for label, why in unscanned:
        print(f"{label}  unscanned  {why}")
        bad += why.endswith("refused")
    return bad


def _layers_for(path: str, under: tuple[str, ...]) -> str:
    return NARROW if any(path.startswith(u) or f"/{u}" in path for u in under) else BROAD


def _emit(path: str, hits, allow, prefix="") -> int:
    n = 0
    for ln, kind, tag, lh in hits:
        if (path, kind, lh) in allow:
            continue
        n += 1
        print(f"{prefix}{path}:{ln or '?'}  {kind}  {tag}  lh={lh}")
    return n


def cmd_scan_file(args) -> int:
    rules, key, allow = load_rules(), host_key(), load_allow()
    bad = 0
    for f in args.paths:
        skipped: list = []
        for label, b in _texts(Path(f).read_bytes(), f, 0, skipped):
            if label.endswith(".jsonl"):
                rep = scan_jsonl(b, rules, key)
                for k, c in rep["counts_by_kind"].items():
                    print(f"{label}  {k} x{c}  lines={rep['changed_line_numbers'][:20]}")
                    bad += c
            else:
                bad += _emit(label, scan_lines(b.decode("utf-8", "replace"), rules, key, NARROW), allow)
        bad += _say_unscanned(skipped)
    print(f"scan: {bad} hit(s)", file=sys.stderr)
    return 1 if bad else 0


def cmd_scan_staged(args) -> int:
    rules, key, allow = load_rules(), host_key(), load_allow()
    under = tuple(args.under) if args.under else NARROW_PATHS
    names = _git(args.repo, "-c", "core.quotepath=false", "diff", "--cached", "--name-only", "--diff-filter=ACMRT", "-z").decode("utf-8", "replace").split("\0")
    bad = 0
    for path in filter(None, names):
        if path == RULES_RELPATH:
            continue  # core's own rule table: the one file by full path, never by basename
        blob = _git(args.repo, "show", f":{path}")
        if len(blob) > 16 * 1024 * 1024:
            continue
        skipped: list = []
        for label, b in _texts(blob, path, 0, skipped):
            if label.endswith(".jsonl"):
                rep = scan_jsonl(b, rules, key)
                for k, c in rep["counts_by_kind"].items():
                    print(f"{label}  {k} x{c}")
                    bad += c
                continue
            bad += _emit(label, scan_lines(b.decode("utf-8", "replace"), rules, key, _layers_for(path, under)), allow)
        bad += _say_unscanned(skipped)
    print(f"credentials: {bad} hit(s) in the staged files (a value is never printed)", file=sys.stderr)
    return 1 if bad else 0


def cmd_scan_range(args) -> int:
    """Every commit in the range, its added lines: a secret added in one commit and removed in the
    next is still in pushed history, so the net diff is the wrong unit."""
    rules, key, allow = load_rules(), host_key(), load_allow()
    under = tuple(args.under) if args.under else NARROW_PATHS
    commits = _git(args.repo, "rev-list", "--reverse", args.range).decode().split()
    bad = 0
    for c in commits:
        diff = _git(args.repo, "-c", "core.quotepath=false", "diff-tree", "-p", "-a", "-U0", "--no-color", "--root", "--no-renames", "--diff-filter=ACMRT", "-r", c)
        path = None
        in_hunk = False
        added: dict[str, list[str]] = {}
        for ln in diff.decode("utf-8", "replace").split("\n"):
            if ln.startswith("diff --git "):
                in_hunk, path = False, None
            elif ln.startswith("@@"):
                in_hunk = True
            elif not in_hunk and ln.startswith("+++ "):
                path = ln[6:] if ln.startswith("+++ b/") else None
            elif in_hunk and ln.startswith("+") and path and path != RULES_RELPATH and not path.lower().endswith(BINARY_EXT):
                added.setdefault(path, []).append(ln[1:])
        for pth, lines in added.items():
            hits = scan_lines("\n".join(lines), rules, key, _layers_for(pth, under))
            bad += _emit(pth, hits, allow, prefix=f"{c[:8]} ")
    print(f"credentials: {bad} hit(s) across {len(commits)} commit(s) (a value is never printed)", file=sys.stderr)
    return 1 if bad else 0


SWEEP_SUFFIXES = (".jsonl", ".md", ".json", ".txt", ".log")


def _sweep_one(path: Path) -> dict:
    """One file, in this process: kinds and line numbers, never a value."""
    rules, key = load_rules(), host_key()
    b = path.read_bytes()
    if not _is_text(b):
        return {"status": "skipped", "kinds": {}, "lines": []}
    if path.suffix == ".jsonl":
        rep = scan_jsonl(b, rules, key)
        return {"status": "ok", "kinds": rep["counts_by_kind"], "lines": rep["changed_line_numbers"][:50], "timed_out_lines": rep["timed_out_line_numbers"][:50]}
    hits = scan_lines(b.decode("utf-8", "replace"), rules, key, NARROW)
    return {"status": "ok", "kinds": dict(Counter(h[1] for h in hits)), "lines": sorted({h[0] for h in hits})[:50], "timed_out_lines": sorted({h[0] for h in hits if h[1] == "timeout"})[:50]}


def cmd_sweep_one(args) -> int:
    """Hidden: the child of a sweep. Prints one JSON line (kinds, line numbers, counts) and nothing else."""
    try:
        r = _sweep_one(Path(args.path))
    except RedactError as e:
        r = {"status": "error", "kinds": {}, "lines": [], "error": str(e)[:120]}
    except Exception as e:  # class only, never its text
        r = {"status": "error", "kinds": {}, "lines": [], "error": type(e).__name__}
    print(json.dumps(r))
    return 0


def _open_private(path: Path, mode: str):
    fd = os.open(str(path), os.O_WRONLY | os.O_CREAT | (os.O_APPEND if mode == "a" else os.O_TRUNC), 0o600)
    os.fchmod(fd, 0o600)
    return os.fdopen(fd, mode)


def cmd_sweep(args) -> int:
    import concurrent.futures as cf

    load_rules(), host_key()  # refuse early, here, if the table or the key is not usable
    root = Path(args.root)
    out = Path(args.out) if args.out else state_dir() / f"redaction-sweep-{secrets.token_hex(4)}.json"
    if not _outside_synced(out.parent):
        raise RedactError("sweep report path is inside a synced folder")
    out.parent.mkdir(parents=True, exist_ok=True)
    prog_path = Path(str(out) + ".progress.jsonl")
    done: dict[str, dict] = {}
    if args.resume and prog_path.exists():
        for ln in prog_path.read_text().splitlines():
            try:
                r = json.loads(ln)
                if r.get("status") in ("ok", "skipped"):
                    done[r["file"]] = r
            except ValueError:
                pass
    todo = []
    for p in root.rglob("*"):
        if not p.is_file() or p.name.endswith(".bonsaisig") or ".git" in p.parts or p.suffix not in SWEEP_SUFFIXES:
            continue
        rel = str(p.relative_to(root))
        if rel not in done:
            todo.append((p, rel, p.stat().st_size))
    todo.sort(key=lambda t: -t[2])  # largest first: the long ones start early and the pool drains evenly
    prog = _open_private(prog_path, "a" if args.resume else "w")
    lock = threading.Lock()
    me = str(Path(__file__).resolve())

    def one(t):
        p, rel, size = t
        t0 = time.monotonic()
        proc = subprocess.Popen([sys.executable, me, "_sweep-one", str(p)], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, start_new_session=True)
        try:
            so, _ = proc.communicate(timeout=args.file_budget)
            try:
                res = json.loads(so.strip().splitlines()[-1])
            except (ValueError, IndexError):
                res = {"status": "error", "kinds": {}, "lines": [], "error": "no result"}
        except subprocess.TimeoutExpired:
            with contextlib.suppress(OSError):
                os.killpg(proc.pid, signal.SIGKILL)
            proc.communicate()
            res = {"status": "timed-out", "kinds": {}, "lines": []}
        row = {"file": rel, "bytes": size, "secs": round(time.monotonic() - t0, 1), **res}
        with lock:  # one line per file, flushed: a kill loses nothing already finished
            prog.write(json.dumps(row) + "\n")
            prog.flush()
            os.fsync(prog.fileno())
        return row

    rows = list(done.values())
    with cf.ThreadPoolExecutor(max(1, args.jobs)) as ex:
        for row in ex.map(one, todo):
            rows.append(row)
    prog.close()
    files: dict[str, dict] = {}
    total: Counter = Counter()
    timed_out, errors, to_lines = [], [], {}
    for r in rows:
        if r["status"] == "timed-out":
            timed_out.append(r["file"])
        elif r["status"] == "error":
            errors.append(r["file"])
        if r.get("kinds"):
            files[r["file"]] = {"kinds": r["kinds"], "lines": r["lines"]}
            total.update(r["kinds"])
        if r.get("timed_out_lines"):
            to_lines[r["file"]] = r["timed_out_lines"]
    report = {
        "root_name": root.name,
        "files_seen": len(rows),
        "files_with_hits": len(files),
        "files_timed_out": len(timed_out),
        "files_errored": len(errors),
        "counts_by_kind": dict(total),
        "timed_out": sorted(timed_out),
        "errored": sorted(errors),
        "records_timed_out": to_lines,
        "files": files,
    }
    with _open_private(out, "w") as fh:
        json.dump(report, fh, indent=1)
    print(f"sweep: {len(rows)} files, {len(files)} with hits, {len(timed_out)} timed out, {len(errors)} errored, kinds {dict(total)}; report {out}")
    return 0


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[1])
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("scan-file")
    s.add_argument("paths", nargs="+")
    s.set_defaults(fn=cmd_scan_file)
    s = sub.add_parser("scan-staged")
    s.add_argument("--repo", default=".")
    s.add_argument("--under", action="append")
    s.set_defaults(fn=cmd_scan_staged)
    s = sub.add_parser("scan-range")
    s.add_argument("range")
    s.add_argument("--repo", default=".")
    s.add_argument("--under", action="append")
    s.set_defaults(fn=cmd_scan_range)
    s = sub.add_parser("sweep")
    s.add_argument("--root", required=True)
    s.add_argument("--out")
    s.add_argument("--jobs", type=int, default=4, help="files scanned at once, each in its own process")
    s.add_argument("--file-budget", type=float, default=1800, help="seconds one file may take before it is listed timed-out")
    s.add_argument("--resume", action="store_true", help="skip the files already finished in OUT.progress.jsonl")
    s.set_defaults(fn=cmd_sweep)
    s = sub.add_parser("_sweep-one")
    s.add_argument("path")
    s.set_defaults(fn=cmd_sweep_one)
    a = ap.parse_args(argv)
    try:
        return a.fn(a)
    except RedactError as e:
        print(f"redact: REFUSED: {e}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
