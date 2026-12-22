#!/usr/bin/env python3
# ---
# id: 01M5DP678K27RXK60FNCPXFJR7
# title: check-advisories — no pinned version a release ships has a published advisory, and no answer is never a pass
# type: script
# tended-by: baisai
# created: 2026-10-21
# updated: 2026-12-22
# ---
"""check-advisories.py — every version a pin file holds, asked of the OSV advisory database (osv.dev) today.

A release is checked when it is made, and the world moves while it waits: on 2026-10-20 ten advisories were published
between an audit in the morning and the releases in the evening (Pillow 12.3.0 in a requirements.txt, certifi 2026.5.20 in
a uv.lock). This gate asks at the moment of the release. What goes out is each package's name, ecosystem and version (public
data, nothing else); what comes back is the ids of the advisories that affect that version.

    python3 tools/check-advisories.py [--root <repo>] [--rev <rev>] [<file>...]
        no files: every tracked pin file. --rev reads that commit's files from git, never the working tree:
        a builder runs a gate as `--root <repo> --rev <commit>`. Named files (relative to --root) are checked as they
        are on disk: a builder that writes the files a release ships to a scratch names them, and a named file that is not a pin file is passed over.

A pin file, by name: requirements*.txt, uv.lock (every fork: each version the lock holds is asked), package-lock.json
and npm-shrinkwrap.json. Each must be readable as exact versions: a requirement that is a range, an option line other
than --hash (a -r include, -e, an index), a lock entry from a source other than the registry (git, url, path), or an
npm lock without "packages" cannot be checked by version and refuses. A uv.lock is read by its own shape (a [[package]]
table opens with name, version and source); on Python 3.11 or newer the same file is also read with tomllib, and two
readings that differ refuse.

Exit 0: the service answered, and no pinned version has a published advisory. 1: advisories (each name, version and
ids, with the fixed version where the advisory names one). 2: could not check: no answer from the service (a timeout,
an error, an answer that cannot be read), an unreadable pin file, a pin that is not exact. Never 0 without an answer.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path

OSV = "https://api.osv.dev/v1"
BATCH = 500  # OSV's querybatch takes up to 1000 queries
TIMEOUT = 30
DETAILS = 60  # advisories read in full for the report (fixed version, severity); every hit refuses either way


class Refuse(Exception):
    """Cannot check: exit 2, said."""


def is_pin_file(rel: str) -> bool:
    name = rel.rsplit("/", 1)[-1]
    return name in ("uv.lock", "package-lock.json", "npm-shrinkwrap.json") or bool(
        re.fullmatch(r"requirements[^/]*\.txt", name)
    )


def git(root: Path, *args: str) -> bytes:
    r = subprocess.run(["git", "-C", str(root), *args], capture_output=True)
    if r.returncode:
        raise Refuse(f"git {' '.join(args[:2])} failed in {root}: {r.stderr.decode(errors='replace').strip()}")
    return r.stdout


# ── readers: each returns [(ecosystem, name, version)] ──────────────────────────────────────────────────────────────


def read_requirements(rel: str, text: str) -> list:
    out = []
    joined = re.sub(r"\\\r?\n", " ", text)  # a backslash continues a line (the --hash form)
    for n, raw in enumerate(joined.splitlines(), 1):
        line = re.sub(r"(^|\s)#.*$", "", raw).strip()
        if not line:
            continue
        line = re.sub(r"\s--hash[=\s]\S+", "", " " + line).strip()  # a hash pins the bytes; the version is checked
        m = re.fullmatch(r"([A-Za-z0-9][A-Za-z0-9._\-]*)(\[[^\]]*\])?\s*==\s*([0-9][^\s;,]*)\s*(;.*)?", line)
        if not m or "*" in m.group(3):
            raise Refuse(f"{rel}:{n}: not an exact pin, so it cannot be checked by version: {raw.strip()}")
        out.append(("PyPI", m.group(1), m.group(3)))
    return out


HEAD = re.compile(r'^(name|version) = "([^"]*)"$')
SOURCE = re.compile(r'^source = \{ (\w+) = "[^"]*"')


def read_uv_lock(rel: str, text: str) -> list:
    """uv.lock by its own shape: a [[package]] table opens with `name`, `version` and `source` at the start of a line;
    any other table header ends that head. Only registry packages are asked; the project's own (virtual, editable) are
    the code itself; any other source cannot be checked by version."""
    pkgs, cur = [], None
    for line in text.splitlines():
        if line == "[[package]]":
            cur = {}
            pkgs.append(cur)
        elif line.startswith("["):
            cur = None
        elif cur is not None:
            m = HEAD.match(line) or SOURCE.match(line)
            if m:
                key = m.group(1) if m.re is HEAD else "source"
                if key in cur:
                    raise Refuse(f"{rel}: a [[package]] table names {key} twice")
                cur[key] = m.group(2) if m.re is HEAD else m.group(1)
    out = []
    for p in pkgs:
        if "name" not in p or "source" not in p:
            raise Refuse(f"{rel}: a [[package]] table without a name or a source: {p}")
        if p["source"] in ("virtual", "editable"):
            continue
        if p["source"] != "registry":
            raise Refuse(f"{rel}: {p['name']} comes from a {p['source']} source and cannot be checked by version")
        if "version" not in p:
            raise Refuse(f"{rel}: {p['name']} has no version")
        out.append(("PyPI", p["name"], p["version"]))
    if not pkgs:
        raise Refuse(f"{rel}: no [[package]] table: not a uv.lock this gate can read")
    try:
        import tomllib  # Python 3.11 or newer: the same file read a second way, and the two must agree
    except ImportError:
        return out
    try:
        doc = tomllib.loads(text)
    except tomllib.TOMLDecodeError as e:
        raise Refuse(f"{rel}: not TOML: {e}") from e
    second = sorted(
        ("PyPI", p["name"], p.get("version"))
        for p in doc.get("package", [])
        if next(iter(p.get("source", {})), None) not in ("virtual", "editable")
    )
    if second != sorted(out):
        raise Refuse(f"{rel}: read two ways, the lock differs ({len(out)} and {len(second)} entries): refusing")
    return out


def read_npm_lock(rel: str, text: str) -> list:
    try:
        doc = json.loads(text)
    except ValueError as e:
        raise Refuse(f"{rel}: not JSON: {e}") from e
    pk = doc.get("packages")
    if not isinstance(pk, dict):
        raise Refuse(f'{rel}: no "packages" (lockfileVersion {doc.get("lockfileVersion")}): cannot be read by version')
    out = []
    for key, v in pk.items():
        if not key or v.get("link"):
            continue  # the project itself, or a link to a folder in it
        if not v.get("version"):
            raise Refuse(f"{rel}: {key} has no version")
        out.append(("npm", v.get("name") or key.rsplit("node_modules/", 1)[-1], v["version"]))
    return out


def pins_of(rel: str, data: bytes) -> list:
    try:
        text = data.decode("utf-8")
    except UnicodeDecodeError as e:
        raise Refuse(f"{rel}: not UTF-8 text") from e
    name = rel.rsplit("/", 1)[-1]
    if name == "uv.lock":
        return read_uv_lock(rel, text)
    if name in ("package-lock.json", "npm-shrinkwrap.json"):
        return read_npm_lock(rel, text)
    return read_requirements(rel, text)


# ── the service ─────────────────────────────────────────────────────────────────────────────────────────────────────


def ask(url: str, body: dict | None = None) -> dict:
    if not url.startswith(("https://", "http://127.0.0.1:", "http://localhost:")):
        raise Refuse(f"the advisory service is asked over https (plain http only on loopback, a test's stub): {url}")
    data = json.dumps(body).encode() if body is not None else None
    # S310: the scheme is held two lines above, https or a loopback stub, never file: or another
    req = urllib.request.Request(url, data, {"Content-Type": "application/json"} if data else {})  # noqa: S310
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as r:  # noqa: S310
            if r.status != 200:
                raise Refuse(f"the advisory service answered HTTP {r.status} ({url})")
            return json.loads(r.read())
    except Refuse:
        raise
    except (urllib.error.URLError, OSError, ValueError) as e:
        raise Refuse(f"the advisory service did not answer ({url}): {e}") from e


def advisories(pins: list, base: str) -> dict:
    """{(eco, name, version): [ids]} for every pinned version an advisory affects."""
    hits = {}
    for i in range(0, len(pins), BATCH):
        chunk = pins[i : i + BATCH]
        q = [{"package": {"ecosystem": e, "name": n}, "version": v} for e, n, v in chunk]
        res = ask(f"{base}/querybatch", {"queries": q}).get("results")
        if not isinstance(res, list) or len(res) != len(chunk):
            raise Refuse(f"the advisory service answered {len(res or [])} results for {len(chunk)} questions")
        for pin, r in zip(chunk, res):
            ids = [x["id"] for x in (r or {}).get("vulns", [])]
            if ids:
                hits[pin] = ids
    return hits


def detail(base: str, vid: str, name: str) -> tuple[bool, str]:
    """(withdrawn, a short note: severity and the fixed version) for one advisory; (False, "") when it cannot be read."""
    got = detail_full(base, vid, name)
    return (got[0], got[1]) if got else (False, "")


def detail_full(base: str, vid: str, name: str) -> tuple[bool, str, str, list] | None:
    """(withdrawn, note, SEVERITY, [fixed versions]) for one advisory, or None when it cannot be read."""
    try:
        d = ask(f"{base}/vulns/{vid}")
    except Refuse:
        return None
    sev = (d.get("database_specific") or {}).get("severity") or ""
    fixed = sorted(
        {
            ev["fixed"]
            for a in d.get("affected", [])
            if _same_package(a.get("package") or {}, name)
            for rg in a.get("ranges", [])
            for ev in rg.get("events", [])
            if "fixed" in ev
        }
    )
    note = ", ".join(x for x in (sev.lower(), f"fixed in {' / '.join(fixed)}" if fixed else "") if x)
    return bool(d.get("withdrawn")), note, str(sev).upper(), fixed


# ── the accept list: an advisory with no fix, accepted on the gardener's word, sealed ─────────────────────────────────
# The gardener, 2026-12-22, when Pillow 13.0.0 (the newest) met an advisory every version shares: "I certainly would not
# want to wait for a 3rd party provider's fix […]. By that rationale we would have to pause our garden as well?!?"
# Mori-shin's shape, the same day. Every run still asks the service; the list only answers one advisory at one version,
# and only while ALL of these hold, each checked here, every run:
#   - tools/advisory-accept.json and the seal beside the file are both there, and that seal verifies under the published
#     keys, signed by Mori-shin as owner. A file without a seal, a seal without a file, another signer or a changed file refuses the gate;
#   - the entry names ecosystem, name, exact version and exact advisory id, and every other field is there and of its
#     shape; an unknown field refuses;
#   - today is on or before `expires`, `accepted` is not in the future, and `expires` is at most 14 days after `accepted`;
#   - the service says the advisory names NO fixed version for this package (a fix means bump, never accept), and its
#     severity is LOW or MODERATE (high and critical are never accepted). An advisory whose detail cannot be read is not
#     accepted;
#   - every pattern in `unreached` is found nowhere in the tree checked (`git grep -i -F`, the accept file itself left
#     out): the reason, made a check. The day the code reaches the affected part, the entry stops answering.
# An accepted advisory is printed on every run, success included. An entry that answers nothing is said, never silent.
ACCEPT = "tools/advisory-accept.json"
ACCEPT_SEAL = "tools/.advisory-accept.json.bonsaisig"
ACCEPT_FORMAT = "bonsai-garden-advisory-accept/1"
ACCEPT_SIGNER = "mori-shin"
ACCEPT_MAX_DAYS = 14
ACCEPT_SEVERITY = ("LOW", "MODERATE")
ACCEPT_KEYS = {"ecosystem", "name", "version", "id", "reason", "unreached", "yes", "accepted", "expires"}
FIELD = re.compile(r"\s+([a-z ]+):\s+(.*)")


def _plain(p: str) -> bool:
    """Every character printable and none a format character (a zero-width space, a joiner, a direction mark): a pattern
    with a hidden character is never found, so its entry would always hold."""
    import unicodedata

    return all(c.isprintable() and unicodedata.category(c) != "Cf" for c in p)


def _same_package(pkg: dict, name: str) -> bool:
    """An OSV `affected` package is the pin's package: PyPI names compared as PEP 503 normalises them (zope.interface is
    zope-interface), any other ecosystem's case ignored. Wider is the safe side here: a fix seen is never accepted."""
    eco = pkg.get("ecosystem") or "PyPI"
    return _norm("PyPI", pkg.get("name", "")) == _norm("PyPI", name) if eco == "PyPI" else pkg.get("name", "").lower() == name.lower()


def _norm(eco: str, name: str) -> str:
    return re.sub(r"[-_.]+", "-", name).lower() if eco == "PyPI" else name  # PEP 503: one package, however spelled


def read_accept(root: Path, commit: str | None) -> tuple[bytes, bytes] | None:
    """(file, seal) bytes, or None when neither is there; one without the other refuses."""

    def one(rel: str) -> bytes | None:
        if commit:
            listed = git(root, "ls-tree", "--name-only", commit, "--", rel).decode().strip()
            return git(root, "show", f"{commit}:{rel}") if listed else None
        p = root / rel
        return p.read_bytes() if p.is_file() else None

    f, s = one(ACCEPT), one(ACCEPT_SEAL)
    if f is None and s is None:
        return None
    if f is None or s is None:
        raise Refuse(f"{ACCEPT_SEAL if f is None else ACCEPT} is there without {ACCEPT if f is None else ACCEPT_SEAL}")
    return f, s


def verify_accept_seal(data: bytes, seal: bytes, verifier: str | None) -> None:
    """The seal verifies, under the published keys, as Mori-shin's, as owner; else Refuse."""
    import tempfile

    with tempfile.TemporaryDirectory(prefix="advisory-accept-") as t:
        (Path(t) / "tools").mkdir()
        (Path(t) / ACCEPT).write_bytes(data)
        (Path(t) / ACCEPT_SEAL).write_bytes(seal)
        cmd = (
            [verifier, "--file", ACCEPT]
            if verifier
            else ["node", str(Path(__file__).resolve().parents[1] / "skills/bonsai-garden-sign/bin/sign.mjs"),
                  "verify-sidecar", "--file", ACCEPT, "--keys", "published"]  # fmt: skip
        )
        try:
            r = subprocess.run(cmd, cwd=t, capture_output=True, text=True, timeout=120)
        except (OSError, subprocess.TimeoutExpired) as e:
            raise Refuse(f"the accept list's seal could not be checked ({e})") from e
    out = r.stdout.splitlines()
    fields = dict(m.groups() for m in map(FIELD.match, out[1:]) if m)
    first = out[0].split() if out else []
    at = (fields.get("sealed at") or ACCEPT).split()[0]  # the seal names the path it was made for: this file's
    if r.returncode or first[:2] != ["ok", ACCEPT] or at != ACCEPT:
        raise Refuse(f"the accept list's seal does not verify: {(r.stdout + r.stderr).strip()[:300]}")
    if fields.get("signer") != ACCEPT_SIGNER or fields.get("sealed as") != f"owner: {ACCEPT_SIGNER}":
        raise Refuse(
            f"the accept list is sealed by {fields.get('signer')!r} as {fields.get('sealed as')!r}; "
            f"only {ACCEPT_SIGNER}'s owner seal makes it one"
        )


def parse_accept(data: bytes, today) -> list[dict]:
    import datetime as dt

    try:
        doc = json.loads(data.decode("utf-8"))
    except (UnicodeDecodeError, ValueError) as e:
        raise Refuse(f"{ACCEPT}: not JSON: {e}") from e
    if not isinstance(doc, dict) or doc.get("format") != ACCEPT_FORMAT or not isinstance(doc.get("accept"), list):
        raise Refuse(f'{ACCEPT}: not a {ACCEPT_FORMAT} file (a "format" and an "accept" list)')
    out = []
    for n, e in enumerate(doc["accept"], 1):
        where = f"{ACCEPT} entry {n}"
        got = set(e) if isinstance(e, dict) else set()
        if got != ACCEPT_KEYS:
            raise Refuse(
                f"{where}: the fields must be exactly {sorted(ACCEPT_KEYS)} "
                f"(missing {sorted(ACCEPT_KEYS - got)}, unknown {sorted(got - ACCEPT_KEYS)})"
            )
        for k in ("ecosystem", "name", "version", "id", "reason"):
            if not isinstance(e[k], str) or not e[k].strip():
                raise Refuse(f"{where}: {k} is no plain text")
        if not re.fullmatch(r"[0-9][^\s*<>=!~^,;|]*", e["version"]):
            raise Refuse(f"{where}: version {e['version']!r} is not one exact version")
        un = e["unreached"]
        if not isinstance(un, list) or not un or not all(isinstance(p, str) and len(p) >= 4 and p == p.strip() and _plain(p) for p in un):
            raise Refuse(f"{where}: unreached must list at least one pattern of four or more characters, no space at either end, every character printable")
        yes = e["yes"]
        if (
            not isinstance(yes, dict)
            or set(yes) != {"date", "words"}
            or not all(isinstance(v, str) and v.strip() for v in yes.values())
        ):
            raise Refuse(f"{where}: yes must be the gardener's date and words")
        try:
            acc, exp, said = (dt.date.fromisoformat(x) for x in (e["accepted"], e["expires"], yes["date"]))
        except (TypeError, ValueError) as err:
            raise Refuse(f"{where}: accepted, expires and yes.date must be dates (YYYY-MM-DD): {err}") from err
        if acc > today or said > acc:
            raise Refuse(f"{where}: accepted {acc} is in the future, or before the gardener's yes of {said}")
        if exp < acc or (exp - acc).days > ACCEPT_MAX_DAYS:
            raise Refuse(f"{where}: expires {exp} is not within {ACCEPT_MAX_DAYS} days after accepted {acc}")
        key = (e["ecosystem"], _norm(e["ecosystem"], e["name"]), e["version"], e["id"])
        if any(key == (o["ecosystem"], _norm(o["ecosystem"], o["name"]), o["version"], o["id"]) for o in out):
            raise Refuse(f"{where}: a second entry for {' '.join(key)}: one advisory, one entry")
        out.append({**e, "_n": n, "_expired": today > exp})
    return out


ARCHIVE_EXT = (".zip", ".skill", ".plugin", ".whl", ".jar")
ARCHIVE_DEPTH = 4


def _accept_member(name: str) -> bool:
    """The accept list (and its seal) is left out at its own path, and inside a package at any path that ends in it (a
    package carries core's tools/ under its own root): it names the pattern in its own reason. A file of that name
    anywhere else is searched."""
    return any(name == p or name.endswith("/" + p) for p in (ACCEPT, ACCEPT_SEAL))


def _in_archive(data: bytes, label: str, needle: bytes, depth: int = 0) -> list[str]:
    """Members of a zip-shaped archive (the build output: a .skill, a .plugin, a .zip) that hold `needle`, case ignored,
    nested archives opened to ARCHIVE_DEPTH. An archive that cannot be opened, or that nests deeper, refuses: a search
    that could not look is never a pass (Mori-shin, 2026-12-22)."""
    import io
    import zipfile

    try:
        z = zipfile.ZipFile(io.BytesIO(data))
        members = [i for i in z.infolist() if not i.is_dir()]
        found = []
        for i in members:
            if _accept_member(i.filename):
                continue
            body = z.read(i)
            where = f"{label}!{i.filename}"
            if i.filename.lower().endswith(ARCHIVE_EXT):
                if depth + 1 > ARCHIVE_DEPTH:
                    raise Refuse(f"{where} nests past {ARCHIVE_DEPTH} levels of archive: not searched, refused")
                found += _in_archive(body, where, needle, depth + 1)
            elif needle in body.lower() or needle in i.filename.lower().encode():
                found.append(where)
        return found
    except Refuse:
        raise
    except Exception as e:  # noqa: BLE001: any archive that cannot be read is a search that did not happen
        raise Refuse(f"{label}: an archive that cannot be searched ({type(e).__name__}: {e})") from e


def unreached_found(root: Path, commit: str | None, pattern: str) -> list[str]:
    """Where the tree checked holds `pattern` (case ignored, fixed string), the accept list left out: every file git
    can search, and inside every archive of the build output, opened member by member. A tree or an archive that
    cannot be read refuses, never passes."""
    args = ["grep", "-i", "-F", "-l", "-e", pattern]
    if commit:
        args.append(commit)
    args += ["--", ".", f":(exclude){ACCEPT}", f":(exclude){ACCEPT_SEAL}"]
    r = subprocess.run(["git", "-C", str(root), *args], capture_output=True)
    if r.returncode not in (0, 1) or r.stderr.strip():  # a file git could not read exits 1, "no match", and says so only here
        raise Refuse(f"git grep failed in {root}: {r.stderr.decode(errors='replace').strip()[:300]}")
    found = [ln.split(":", 1)[-1] if commit else ln for ln in r.stdout.decode().splitlines()]
    listed = git(root, "ls-tree", "-r", "--name-only", commit) if commit else git(root, "ls-files")
    needle = pattern.lower().encode()
    for rel in listed.decode().splitlines():
        if not rel.lower().endswith(ARCHIVE_EXT):
            continue
        if commit:
            data = git(root, "show", f"{commit}:{rel}")
        else:
            try:
                data = (root / rel).read_bytes()
            except OSError as e:
                raise Refuse(f"{rel}: cannot be read ({e.strerror}): not searched, refused") from e
        found += _in_archive(data, rel, needle)
    return found


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--root", default=".", type=Path)
    ap.add_argument("--rev")
    ap.add_argument("--osv-url", default=OSV, help=argparse.SUPPRESS)  # a test's stub; a release never passes it
    ap.add_argument("--seal-verifier", help=argparse.SUPPRESS)  # a test's stub of the seal check; a release never passes it
    ap.add_argument("--today", help=argparse.SUPPRESS)  # a test's date (YYYY-MM-DD); a release never passes it
    ap.add_argument("files", nargs="*")
    a = ap.parse_args()
    root = a.root.resolve()
    commit = None
    try:
        if a.rev:
            if a.files:
                raise Refuse("--rev reads the commit's own pin files: name no files with it")
            commit = git(root, "rev-parse", "--verify", f"{a.rev}^{{commit}}").decode().strip()
            rels = [
                r for r in git(root, "ls-tree", "-r", "--name-only", commit).decode().splitlines() if is_pin_file(r)
            ]
            where = f"{root.name} {commit[:12]}"
            files = {r: git(root, "show", f"{commit}:{r}") for r in rels}
        else:
            rels = (
                [r for r in a.files if is_pin_file(r)]
                if a.files
                else [r for r in git(root, "ls-files").decode().splitlines() if is_pin_file(r)]
            )
            where = str(root)
            files = {}
            for r in rels:
                try:
                    files[r] = (root / r).read_bytes()
                except OSError as e:
                    raise Refuse(f"{r}: cannot be read ({e.strerror})") from e
        pins = sorted({p for r in rels for p in pins_of(r, files[r])})
        import datetime as dt

        today = dt.date.fromisoformat(a.today) if a.today else dt.datetime.now(dt.timezone.utc).date()
        got = read_accept(root, commit)
        entries = []
        if got:  # a list that is there is checked whole, every run, hits or none: a bad one refuses the gate
            verify_accept_seal(got[0], got[1], a.seal_verifier)
            entries = parse_accept(got[0], today)
        if not pins:
            print(f"check-advisories: {where}: {len(rels)} pin file(s), no pinned version to ask about")
            return 0
        hits = advisories(pins, a.osv_url.rstrip("/"))
        found = {}  # pattern -> where it is found; asked once per pattern
        for e in entries:
            for pat in e["unreached"]:
                if pat not in found:
                    found[pat] = unreached_found(root, commit, pat)
    except Refuse as e:
        print(f"check-advisories: REFUSED, not checked: {e}. No answer is never a pass.", file=sys.stderr)
        return 2
    notes, shown = {}, 0
    for (_, n, _), ids in sorted(hits.items()):
        for vid in ids:
            if shown < DETAILS:
                notes[(n, vid)] = detail_full(a.osv_url.rstrip("/"), vid, n)
                shown += 1
    live = {}
    for pin, ids in hits.items():
        keep = [i for i in ids if not (notes.get((pin[1], i)) or (False,))[0]]  # a withdrawn advisory is not one
        if keep:
            live[pin] = keep
    accepted, why_not, used = [], [], set()
    for (eco, n, v), ids in sorted(live.items()):
        for i in ids:
            for e in entries:
                if (e["ecosystem"], _norm(eco, e["name"]), e["version"], e["id"]) != (eco, _norm(eco, n), v, i):
                    continue
                used.add(e["_n"])
                d = notes.get((n, i))
                held = [pat for pat in e["unreached"] if found[pat]]
                no = (
                    "the entry has expired" if e["_expired"]
                    else "its detail could not be read" if d is None
                    else f"the advisory names a fix ({' / '.join(d[3])}): bump, never accept" if d[3]
                    else f"its severity is {d[2] or 'not given'}; only {' or '.join(ACCEPT_SEVERITY).lower()} is accepted"
                    if d[2] not in ACCEPT_SEVERITY
                    else f"{held[0]!r} is found in {', '.join(found[held[0]][:3])}" if held
                    else None
                )  # fmt: skip
                if no:
                    why_not.append(f"  {ACCEPT} entry {e['_n']} does not answer {eco} {n} {v} {i}: {no}")
                else:
                    accepted.append((eco, n, v, i, e, d))
    taken = {(eco, n, v, i) for eco, n, v, i, _, _ in accepted}
    left = {pin: [i for i in ids if (*pin, i) not in taken] for pin, ids in live.items()}
    left = {pin: ids for pin, ids in left.items() if ids}
    print(
        f"check-advisories: {where}: {len(rels)} pin file(s) ({', '.join(rels)}), {len(pins)} pinned versions, "
        f"{len(live)} with a published advisory (osv.dev)"
        + (f", {len(taken)} advisory hit(s) accepted by {ACCEPT}" if taken else "")
    )
    for (eco, n, v), ids in sorted(left.items()):
        print(
            f"  {eco} {n} {v}: "
            + "; ".join(f"{i}" + (f" ({notes[(n, i)][1]})" if (notes.get((n, i)) or (0, ""))[1] else "") for i in ids)
        )
    for line in why_not:
        print(line)
    for eco, n, v, i, e, d in accepted:
        print(
            f"  ACCEPTED {eco} {n} {v} {i} ({d[2].lower()}, no fixed version; {', '.join(repr(p) for p in e['unreached'])} "
            f"found nowhere): {ACCEPT} entry {e['_n']}, sealed by {ACCEPT_SIGNER}, the gardener's yes of {e['yes']['date']}, "
            f"expires {e['expires']}"
        )
    for e in entries:
        if e["_n"] not in used:
            print(f"  note: {ACCEPT} entry {e['_n']} ({e['ecosystem']} {e['name']} {e['version']} {e['id']}) answers nothing today: remove it")
    return 1 if left else 0


if __name__ == "__main__":
    sys.exit(main())
