#!/usr/bin/env python3
# ---
# id: 01M5DP67AS6VVCX371JDTXPF96
# title: test-check-advisories — the advisory gate against a stub of the service, every refusal planted and watched
# type: script
# tended-by: baisai
# created: 2026-10-21
# updated: 2026-12-22
# ---
"""test-check-advisories.py: tools/check-advisories.py against a stub of OSV's API on loopback, never the real one.

Each case plants a pin file (or a commit) and a behaviour of the service, and reads the gate's exit and words: an
advisory refuses (1), a clean set passes (0), and every way of not knowing refuses (2): no answer, an error, an answer
that cannot be read or does not fit the question, a pin that is not exact, a lock entry that cannot be asked about by
version. A pass needs an answer.

    python3 tools/test-check-advisories.py [--gate <check-advisories.py>]

--gate tests another file (a mutant, or the one before a change, to watch the cases fail). Exit 0 all held, 1 not.
"""

from __future__ import annotations

import http.server
import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
from pathlib import Path

HERE = Path(__file__).resolve()
GATE = (
    Path(sys.argv[sys.argv.index("--gate") + 1]).resolve()
    if "--gate" in sys.argv
    else HERE.parent / "check-advisories.py"
)
TMP = Path(tempfile.mkdtemp(prefix="advisories-test-", dir=os.environ.get("KEYS_TEST_TMP") or None))

# the stub's state: what it says, and what it was asked
STUB = {"mode": "ok", "affected": {}, "details": {}, "asked": []}


class Stub(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def reply(self, code, body):
        b = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_POST(self):
        q = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        STUB["asked"].append(q)
        m = STUB["mode"]
        if m == "500":
            return self.reply(500, {"error": "down"})
        if m == "garbage":
            return self.reply(200, b"<html>not json")
        res = [
            {
                "vulns": [
                    {"id": i}
                    for i in STUB["affected"].get((x["package"]["ecosystem"], x["package"]["name"], x["version"]), [])
                ]
            }
            for x in q["queries"]
        ]
        if m == "short":
            res = res[:-1]
        return self.reply(200, {"results": res})

    def do_GET(self):
        vid = self.path.rsplit("/", 1)[-1]
        d = STUB["details"].get(vid)
        return self.reply(200, d) if d else self.reply(404, {"code": 5})


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Stub)
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{srv.server_address[1]}/v1"
with socket.socket() as s:  # a port nothing listens on: the service that does not answer
    s.bind(("127.0.0.1", 0))
    DEAD = f"http://127.0.0.1:{s.getsockname()[1]}/v1"

passed = failed = 0


def check(name, ok, why=""):
    global passed, failed
    passed, failed = passed + bool(ok), failed + (not ok)
    print(f"{'PASS' if ok else 'FAIL'}  {name}" + ("" if ok or not why else f"\n      {str(why)[-600:]}"))


def stub(mode="ok", affected=None, details=None):
    STUB.update(mode=mode, affected=affected or {}, details=details or {}, asked=[])


def gate(root, *args, url=URL):
    r = subprocess.run(
        [sys.executable, str(GATE), "--osv-url", url, "--root", str(root), *args], capture_output=True, text=True
    )
    return r.returncode, r.stdout + r.stderr


def folder(name, files):
    d = TMP / name
    d.mkdir(parents=True)
    for rel, text in files.items():
        (d / rel).parent.mkdir(parents=True, exist_ok=True)
        (d / rel).write_text(text)
    return d


def asked():
    return sorted(
        (x["package"]["ecosystem"], x["package"]["name"], x["version"])
        for q in STUB["asked"]
        for x in q.get("queries", [])
    )


REQ = "# a comment\nPillow==12.3.0\ncryptography==50.0.0 ; python_version >= '3.9'  # with a marker\n"
CERTIFI = "GHSA-6q48-6c7w-9gw2"
UVLOCK = """version = 1
revision = 3
requires-python = ">=3.10"
resolution-markers = [
    "python_full_version >= '3.11'",
    "python_full_version < '3.11'",
]

[[package]]
name = "certifi"
version = "2026.5.20"
source = { registry = "https://pypi.org/simple" }
sdist = { url = "https://example.invalid/certifi.tar.gz", hash = "sha256:00", size = 1 }

[[package]]
name = "starlette"
version = "1.7.0"
source = { registry = "https://pypi.org/simple" }
resolution-markers = [
    "python_full_version < '3.11'",
]
dependencies = [
    { name = "anyio" },
]

[[package]]
name = "starlette"
version = "1.9.0"
source = { registry = "https://pypi.org/simple" }
resolution-markers = [
    "python_full_version >= '3.11'",
]

[[package]]
name = "the-project"
version = "1.2.1"
source = { editable = "." }
dependencies = [
    { name = "certifi" },
]

[package.metadata]
requires-dist = [{ name = "certifi" }]
"""
NPM = json.dumps(
    {
        "name": "x",
        "lockfileVersion": 3,
        "packages": {
            "": {"name": "x", "version": "1.0.0"},
            "node_modules/jsdom": {"version": "30.1.1"},
            "node_modules/@scope/pkg": {"version": "2.0.0"},
            "packages/local": {"link": True, "resolved": "packages/local"},
        },
    }
)

print(f"gate under test: {GATE}\n")

# 1. an advisory refuses, named, with the fixed version where the advisory says it
stub(
    affected={("PyPI", "Pillow", "12.3.0"): ["GHSA-aaaa-bbbb-cccc"]},
    details={
        "GHSA-aaaa-bbbb-cccc": {
            "id": "GHSA-aaaa-bbbb-cccc",
            "database_specific": {"severity": "CRITICAL"},
            "affected": [
                {"package": {"name": "pillow"}, "ranges": [{"events": [{"introduced": "0"}, {"fixed": "13.0.0"}]}]}
            ],
        }
    },
)
d = folder("req-hit", {"requirements.txt": REQ})
code, out = gate(d, "requirements.txt")
check(
    "a pinned version with an advisory refuses (exit 1), naming the package, the id, its severity and the fixed version",
    code == 1 and "Pillow 12.3.0: GHSA-aaaa-bbbb-cccc (critical, fixed in 13.0.0)" in out,
    out,
)
check(
    "  the service is asked only each package's ecosystem, name and version, and a marker does not hide a pin",
    asked() == [("PyPI", "Pillow", "12.3.0"), ("PyPI", "cryptography", "50.0.0")]
    and all(
        set(x) == {"package", "version"} and set(x["package"]) == {"ecosystem", "name"}
        for x in STUB["asked"][0]["queries"]
    ),
    STUB["asked"],
)

# 2. a clean set passes, counted
stub()
code, out = gate(d, "requirements.txt")
check("the same file with no advisory passes (exit 0), counted", code == 0 and "2 pinned versions, 0 with" in out, out)

# 3-6. every way of not knowing refuses
code, out = gate(d, "requirements.txt", url=DEAD)
check(
    "no answer from the service refuses (exit 2), never a pass, and says so", code == 2 and "never a pass" in out, out
)
stub("500")
code, out = gate(d, "requirements.txt")
check("an error from the service (HTTP 500) refuses (exit 2)", code == 2 and "REFUSED" in out, out)
stub("garbage")
code, out = gate(d, "requirements.txt")
check("an answer that is not JSON refuses (exit 2)", code == 2 and "REFUSED" in out, out)
stub("short")
code, out = gate(d, "requirements.txt")
check("an answer with fewer results than questions refuses (exit 2)", code == 2 and "results for" in out, out)
stub()
code, out = gate(d, "requirements.txt", url="file:///etc/hosts")
check("a service named by a file: URL is never read (exit 2)", code == 2 and "https" in out, out)

# 7-8. a pin that is not exact cannot be checked by version
for name, text in (
    ("a range", "mcp[cli]>=1.30.0,<2.0.0\n"),
    ("a -r include", "-r other.txt\nPillow==13.0.0\n"),
    ("a wildcard", "Pillow==13.*\n"),
):
    stub()
    d2 = folder(f"req-{name.split()[-1]}", {"requirements.txt": text})
    code, out = gate(d2, "requirements.txt")
    check(
        f"{name} in a requirements file refuses (exit 2) before the service is asked",
        code == 2 and not STUB["asked"],
        out,
    )
stub(affected={("PyPI", "Pillow", "13.0.0"): ["GHSA-zzzz"]})
d2 = folder("req-hash", {"requirements.txt": "Pillow==13.0.0 \\\n    --hash=sha256:00ff\n"})
code, out = gate(d2, "requirements.txt")
check("a --hash continuation is read through, and the pin is still asked", code == 1 and "Pillow 13.0.0" in out, out)

# 9. uv.lock: every fork asked, the project itself not, a source that is not the registry refuses
stub(affected={("PyPI", "certifi", "2026.5.20"): [CERTIFI]})
d = folder("uv", {"tools/m/uv.lock": UVLOCK})
code, out = gate(d, "tools/m/uv.lock")
check(
    "a uv.lock: every fork's version is asked (starlette 1.7.0 and 1.9.0), the editable project is not",
    asked() == [("PyPI", "certifi", "2026.5.20"), ("PyPI", "starlette", "1.7.0"), ("PyPI", "starlette", "1.9.0")],
    asked(),
)
check("  and its advisory refuses (exit 1)", code == 1 and f"certifi 2026.5.20: {CERTIFI}" in out, out)
for src in ('{ git = "https://example.invalid/x.git?rev=1#00" }', '{ path = "wheels/x.whl" }'):
    stub()
    d2 = folder(f"uv-{src[2:5]}", {"uv.lock": UVLOCK.replace('source = { editable = "." }', f"source = {src}")})
    code, out = gate(d2, "uv.lock")
    check(
        f"a uv.lock entry from {src[2:].split(' ')[0]} refuses (exit 2), saying it cannot be checked by version",
        code == 2 and not STUB["asked"] and f"from a {src[2:].split(' ')[0]} source" in out,
        out,
    )
stub()
d2 = folder("uv-noversion", {"uv.lock": UVLOCK.replace('version = "1.9.0"\n', "")})
code, out = gate(d2, "uv.lock")
check("a registry entry with no version refuses (exit 2)", code == 2, out)

# 10. package-lock.json: the root and links are not asked; scoped names are; a v1 lock refuses
stub()
d = folder("npm", {"package-lock.json": NPM})
code, out = gate(d, "package-lock.json")
check(
    "a package-lock.json: every installed package asked, scoped names whole, the root and a link not",
    code == 0 and asked() == [("npm", "@scope/pkg", "2.0.0"), ("npm", "jsdom", "30.1.1")],
    out + str(asked()),
)
stub()
d2 = folder(
    "npm-v1", {"package-lock.json": json.dumps({"lockfileVersion": 1, "dependencies": {"a": {"version": "1"}}})}
)
code, out = gate(d2, "package-lock.json")
check('a lock with no "packages" (lockfileVersion 1) refuses (exit 2)', code == 2 and not STUB["asked"], out)

# 11. a withdrawn advisory is not one
stub(
    affected={("PyPI", "Pillow", "12.3.0"): ["GHSA-gone"]},
    details={"GHSA-gone": {"id": "GHSA-gone", "withdrawn": "2026-10-20T00:00:00Z", "affected": []}},
)
d = folder("withdrawn", {"requirements.txt": "Pillow==12.3.0\n"})
code, out = gate(d, "requirements.txt")
check("an advisory the database marks withdrawn does not refuse", code == 0, out)
stub(affected={("PyPI", "Pillow", "12.3.0"): ["GHSA-nodetail"]})
code, out = gate(d, "requirements.txt")
check("  an advisory whose detail cannot be read still refuses (exit 1)", code == 1 and "GHSA-nodetail" in out, out)

# 12. --rev reads the commit, never the working tree; with no files it finds every pin file
repo = TMP / "repo"
repo.mkdir()
git = ["git", "-C", str(repo), "-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false"]
(repo / "requirements.txt").write_text("Pillow==12.3.0\n")
(repo / "sub").mkdir()
(repo / "sub" / "requirements-dev.txt").write_text("cryptography==50.0.0\n")
(repo / "notes.txt").write_text("Pillow==1.0.0 is not a pin file\n")
subprocess.run(["git", "init", "-q", str(repo)], check=True)
subprocess.run([*git, "add", "-A"], check=True)
subprocess.run([*git, "commit", "-q", "--no-verify", "-m", "one"], check=True)
(repo / "requirements.txt").write_text("Pillow==13.0.0\n")  # the working tree is clean, the commit is not
stub(affected={("PyPI", "Pillow", "12.3.0"): ["GHSA-rev"]})
code, out = gate(repo, "--rev", "HEAD")
check(
    "--rev HEAD reads the commit (Pillow 12.3.0 refuses) though the working tree says 13.0.0",
    code == 1
    and "Pillow 12.3.0" in out
    and asked() == [("PyPI", "Pillow", "12.3.0"), ("PyPI", "cryptography", "50.0.0")],
    out + str(asked()),
)
check("  and it found every pin file by name, in a subfolder too, and nothing else", "2 pin file(s)" in out, out)
code, out = gate(repo, "--rev", "no-such-rev")
check("--rev of a commit that is not there refuses (exit 2)", code == 2, out)

# 13. the accept list (tools/advisory-accept.md is the rule): an advisory with no fix, at one version, sealed by Mori-shin as
# owner, unexpired, at most moderate, its reason a pattern found nowhere. The seal is checked by a stub verifier here (it
# prints what core's sign.mjs prints, from a fake seal holding signer, role and the file's sha256); the real verifier's
# answer is read by the release's own run. The pattern is made up: a real one written in this file would be found by the
# gate in core's own tree.
import hashlib as _hl

VERIFIER = TMP / "stub-verifier.py"
VERIFIER.write_text(
    "#!/usr/bin/env python3\nimport hashlib, json, sys\n"
    "f = sys.argv[sys.argv.index('--file') + 1]\n"
    "s = json.load(open(f.rsplit('/', 1)[0] + '/.' + f.rsplit('/', 1)[1] + '.bonsaisig'))\n"
    "if hashlib.sha256(open(f, 'rb').read()).hexdigest() != s['sha256']:\n"
    "    print('FAILED   ' + f + '\\n  reason:      the file is not the one sealed'); sys.exit(1)\n"
    "print('ok       ' + f + '\\n  signer:      ' + s['signer'] + '\\n  sealed as:   ' + s['role'] + ': ' + s['signer']"
    " + ('\\n  sealed at:   ' + s['at'] if 'at' in s else ''))\n"
)
VERIFIER.chmod(0o755)
PAT, ADV, TODAY = "QuuxMathZebra", "GHSA-acc1", "2026-12-22"


def entry(**over):
    e = {
        "ecosystem": "PyPI", "name": "pillow", "version": "13.0.0", "id": ADV,
        "reason": "no fixed version is published; core uses the package, never the affected part",
        "unreached": [PAT], "yes": {"date": TODAY, "words": "we do not wait for a third party's fix"},
        "accepted": TODAY, "expires": "2027-01-05",
    }  # fmt: skip
    e.update(over)
    return {k: v for k, v in e.items() if v is not None}


def accept_repo(name, entries=None, signer="mori-shin", role="owner", seal=True, listfile=True, extra=None, raw=None, bins=None, at=None):
    """A repo whose commit pins Pillow 13.0.0 twice (two spellings) and carries the accept list."""
    r = TMP / name
    (r / "tools").mkdir(parents=True)
    (r / "requirements.txt").write_text("Pillow==13.0.0\n")
    (r / "requirements-lock.txt").write_text("pillow==13.0.0\n")
    doc = {"format": "bonsai-garden-advisory-accept/1", "accept": entries if entries is not None else [entry()]}
    data = raw if raw is not None else json.dumps(doc, indent=2) + "\n"
    if listfile:
        (r / "tools" / "advisory-accept.json").write_text(data)
    if seal:
        (r / "tools" / ".advisory-accept.json.bonsaisig").write_text(
            json.dumps({"signer": signer, "role": role, "sha256": _hl.sha256(data.encode()).hexdigest(), **({"at": at} if at else {})})
        )
    for rel, text in (extra or {}).items():
        (r / rel).parent.mkdir(parents=True, exist_ok=True)
        (r / rel).write_text(text)
    for rel, data in (bins or {}).items():
        (r / rel).parent.mkdir(parents=True, exist_ok=True)
        (r / rel).write_bytes(data)
    g = ["git", "-C", str(r), "-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false"]
    subprocess.run(["git", "init", "-q", str(r)], check=True)
    subprocess.run([*g, "add", "-A"], check=True)
    subprocess.run([*g, "commit", "-q", "--no-verify", "-m", "one"], check=True)
    return r


def agate(r, today=TODAY):
    return gate(r, "--rev", "HEAD", "--seal-verifier", str(VERIFIER), "--today", today)


def adv(sev="MODERATE", fixed=None):
    events = [{"introduced": "0"}, {"fixed": fixed} if fixed else {"last_affected": "13.0.0"}]
    pkg = {"package": {"name": "pillow"}, "ranges": [{"events": events}]}
    return {ADV: {"id": ADV, "database_specific": {"severity": sev}, "affected": [pkg]}}


HIT = {("PyPI", "Pillow", "13.0.0"): [ADV], ("PyPI", "pillow", "13.0.0"): [ADV]}
stub(affected=HIT, details=adv())
code, out = agate(accept_repo("acc-ok"))
check(
    "the accept list answers an advisory with no fix, moderate, the pattern nowhere, sealed by mori-shin: exit 0, said",
    code == 0 and out.count("ACCEPTED PyPI") == 2 and "2 advisory hit(s) accepted" in out and "expires 2027-01-05" in out,
    out,
)
check("  every run still asks the service", ("PyPI", "Pillow", "13.0.0") in asked(), str(asked()))
later = {"accepted": "2026-12-23", "expires": "2026-12-30", "yes": {"date": "2026-12-23", "words": "y"}}
cases = [
    ("an id not in the list", dict(entries=[entry(id="GHSA-other")]), 1, "GHSA-acc1"),
    ("another version in the entry", dict(entries=[entry(version="12.9.0")]), 1, "GHSA-acc1"),
    ("a check no longer true (the pattern found)", dict(extra={"skills/x/run.py": f"from PIL import {PAT}\n"}), 1,
     "is found in skills/x/run.py"),
    ("an unsealed list", dict(seal=False), 2, "advisory-accept.json is there without tools/.advisory-accept"),
    ("a seal and no list", dict(listfile=False), 2, "bonsaisig is there without tools/advisory-accept.json"),
    ("a seal by another signer", dict(signer="baisai"), 2, "only mori-shin's owner seal"),
    ("a custodian seal", dict(role="custodian"), 2, "only mori-shin's owner seal"),
    ("an expiry 15 days after acceptance", dict(entries=[entry(expires="2027-01-06")]), 2, "not within 14 days"),
    ("an unknown field", dict(entries=[{**entry(), "scope": "all"}]), 2, "unknown ['scope']"),
    ("a missing field", dict(entries=[entry(unreached=None)]), 2, "missing ['unreached']"),
    ("a version range", dict(entries=[entry(version=">=13.0.0")]), 2, "not one exact version"),
    ("an acceptance in the future", dict(entries=[entry(**later)]), 2, "in the future"),
    ("an acceptance before the yes", dict(entries=[entry(yes={"date": "2026-12-23", "words": "y"})]), 2,
     "before the gardener's yes"),
    ("a short pattern", dict(entries=[entry(unreached=["Qu"])]), 2, "four or more"),
    ("no yes words", dict(entries=[entry(yes={"date": TODAY})]), 2, "the gardener's date and words"),
    ("a list that is not one", dict(raw='{"accept": []}'), 2, "not a bonsai-garden-advisory-accept/1"),
]  # fmt: skip
for i, (what, kw, want, needle) in enumerate(cases):
    stub(affected=HIT, details=adv())
    code, out = agate(accept_repo(f"acc-{i}", **kw))
    check(f"  {what} → exit {want}", code == want and needle in out and "ACCEPTED" not in out, out)
stub(affected=HIT, details=adv())
code, out = agate(accept_repo("acc-expired"), today="2027-01-06")
check("  an expired entry answers nothing → exit 1, said", code == 1 and "the entry has expired" in out and "ACCEPTED" not in out, out)
stub(affected=HIT, details=adv(fixed="13.0.1"))
code, out = agate(accept_repo("acc-fixed"))
check("  a fix that exists is never accepted → exit 1", code == 1 and "bump, never accept" in out and "ACCEPTED" not in out, out)
for sev in ("HIGH", "CRITICAL", ""):
    stub(affected=HIT, details=adv(sev=sev))
    code, out = agate(accept_repo(f"acc-sev-{sev or 'none'}"))
    check(f"  severity {sev or 'not given'} is never accepted → exit 1", code == 1 and "only low or moderate" in out, out)
stub(affected=HIT)
code, out = agate(accept_repo("acc-nodetail"))
check("  an advisory whose detail cannot be read is not accepted → exit 1", code == 1 and "could not be read" in out, out)
stub()
code, out = agate(accept_repo("acc-unused"))
check("  an entry that answers nothing is said, and refuses nothing", code == 0 and "answers nothing today: remove it" in out, out)
r = accept_repo("acc-changed")
(r / "tools" / "advisory-accept.json").write_text(
    json.dumps({"format": "bonsai-garden-advisory-accept/1", "accept": [entry(version="14.0.0")]})
)
subprocess.run(
    ["git", "-C", str(r), "-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "-qam", "edit", "--no-verify"],
    check=True,
)
stub(affected=HIT, details=adv())
code, out = agate(r)
check("  a list changed after the seal refuses the gate (exit 2)", code == 2 and "does not verify" in out, out)


# the search covers the build output too (Mori-shin, 2026-12-22): a pattern inside a compressed member of a package, in a
# package inside a package, is found; the list's own copy inside a package is left out; an archive that cannot be read,
# or that nests past four levels, refuses (exit 2), never passes
import io as _io
import zipfile as _zf


def zipped(files, compress=_zf.ZIP_DEFLATED):
    b = _io.BytesIO()
    with _zf.ZipFile(b, "w", compress) as z:
        for n, d in files.items():
            z.writestr(n, d)
    return b.getvalue()


deep = zipped({"x/run.py": f"from PIL import {PAT}\n" * 50})
for what, bins, want, needle in [
    ("a pattern in a deflated member of a package", {"build/a.skill": deep}, 1, "build/a.skill!x/run.py"),
    ("a pattern in a package inside a package", {"build/a.plugin": zipped({"skills/b.skill": deep})}, 1, "build/a.plugin!skills/b.skill!x/run.py"),
    ("the list's own copy inside a package is left out", {"build/a.plugin": zipped({"tools/advisory-accept.json": f'"{PAT}"', "ok.txt": "x"})}, 0, "ACCEPTED"),
    ("an archive that cannot be read refuses", {"build/a.skill": b"PK\x03\x04 not a zip"}, 2, "cannot be searched"),
    ("an archive nested past four levels refuses", {"build/a.zip": zipped({"1.zip": zipped({"2.zip": zipped({"3.zip": zipped({"4.zip": zipped({"5.zip": zipped({"f": "x"})})})})})})}, 2, "nests past 4"),
]:  # fmt: skip
    stub(affected=HIT, details=adv())
    code, out = agate(accept_repo(f"acc-bin-{len(what)}-{want}-{len(str(bins))}", bins=bins))
    check(f"  {what} → exit {want}", code == want and needle in out and (want == 0 or "ACCEPTED" not in out), out)

# Fuji-shin's read of 6122cbb0: a fix spelled under the other form of the name is still a fix; a padded pattern, a second
# entry for one advisory, a seal made for another path, each refuse; a copy of the list's name elsewhere is searched
ZA = "GHSA-zope"
stub(
    affected={("PyPI", "zope-interface", "7.0"): [ZA]},
    details={ZA: {"id": ZA, "database_specific": {"severity": "MODERATE"},
                  "affected": [{"package": {"name": "zope.interface", "ecosystem": "PyPI"}, "ranges": [{"events": [{"introduced": "0"}, {"fixed": "7.1"}]}]}]}},
)  # fmt: skip
r = accept_repo("acc-zope", entries=[entry(name="zope-interface", version="7.0", id=ZA)], extra={"requirements.txt": "zope-interface==7.0\n", "requirements-lock.txt": "\n"})
code, out = agate(r)
check("  a fix named under the other spelling of the package (zope.interface) is seen → exit 1", code == 1 and "bump, never accept" in out and "ACCEPTED" not in out, out)
for k, (what, kw, needle) in enumerate([
    ("a pattern with a space at an end", dict(entries=[entry(unreached=[PAT + " "])]), "no space at either end"),
    ("a pattern ending in a zero-width space", dict(entries=[entry(unreached=[PAT + "\u200b"])]), "every character printable"),
    ("a pattern with a direction mark inside", dict(entries=[entry(unreached=["Image\u200eMath"])]), "every character printable"),
    ("two entries for one advisory", dict(entries=[entry(), entry(unreached=["SomethingElse"])]), "a second entry for PyPI pillow 13.0.0"),
    ("a seal made for another path", dict(at="other/advisory-accept.json"), "does not verify"),
]):
    stub(affected=HIT, details=adv())
    code, out = agate(accept_repo(f"acc-f-{k}", **kw))
    check(f"  {what} → exit 2", code == 2 and needle in out and "ACCEPTED" not in out, out)
stub(affected=HIT, details=adv())
code, out = agate(accept_repo("acc-elsewhere", bins={"build/a.skill": zipped({"other/advisory-accept.json": PAT * 40})}))
check("  a file of the list's name at another path inside a package is searched → exit 1", code == 1 and "build/a.skill!other/advisory-accept.json" in out, out)

# a revision whose files cannot all be read: the search did not happen, so it refuses (exit 2), never passes
r = accept_repo("acc-unreadable", extra={"docs/notes.txt": "a file whose blob goes missing\n"})
blob = subprocess.run(["git", "-C", str(r), "rev-parse", "HEAD:docs/notes.txt"], capture_output=True, text=True).stdout.strip()
(r / ".git" / "objects" / blob[:2] / blob[2:]).unlink()
stub(affected=HIT, details=adv())
code, out = agate(r)
check("  a revision the search cannot read refuses (exit 2)", code == 2 and "git grep failed" in out and "ACCEPTED" not in out, out)

shutil.rmtree(TMP, ignore_errors=True)
srv.shutdown()
print(f"\n{passed} held, {failed} failed")
sys.exit(1 if failed else 0)
