#!/usr/bin/env python3
# ---
# id: 01M65XW282MKWSAE4ESSQ5R29C
# title: test_check_script.py — the check as a script, every file in the source, the licence split, each watched to fail
# type: script
# tended-by: baisai
# created: 2026-10-30
# updated: 2026-10-31
# ---
"""Negative tests for core-plugin 2.24.0, on test_package.py's planted garden and test_shipped_key.py's helpers. The gardener,
2026-10-30, on Zensai-san 3.2.1: the check's Python was a fenced block of a document, shipped under the lore's licence; "put such
a script into the canonical folder ... and add an Apache v2 license"; and, a quarter hour later, "make sure we check that we do
have all files we bundle in the build are in the source code of the repo as well".

  S0  control: a shipped-key package builds with the check as `scripts/integrity/check.py`, the page holds words and no
      code block, the package carries LICENSE, LICENSE-CC-BY-SA-4.0 and LICENSING.md; the script starts with a copyright line
      and an SPDX line; run as a room runs it (`python3 -I scripts/integrity/check.py`, offline) it prints `1 ok` and `2 ok`
      and, restored after Mori-shin's must (2026-10-30), the promise "it makes no request" read three ways: the script's tree, a run
      under a hook that refuses any request out (and says so on stderr), a run behind a proxy that counts what reaches it
  S1  the script on a package that was changed, each a stop that names the fault: one byte of a file, an extra file, a dropped
      seal, a link, one byte of the script itself, a key that is another's, a file removed; the stop is at the first check
      that fails (a failed 1 is never followed by a 2). And her two false passes, each watched to fail first: run without -I the
      script refuses in one line (a json.py beside it printed both ok lines), and a folder it cannot list or enter is a finding
      (a mode-000 folder hid an extra file); the body's seals are of both target forms and the build holds them all
  S2  check 2 and the pins of check 1, from Fuji-shin's push-gate round (2026-10-30), whose plants P7 and P6 each survived every suite:
      a package re-sealed with the forger's own key (key file, manifest and the seal's file-hash made to agree, every pinned field real,
      the signature good under the key it carries) ends `1 ok`, then `2 FAILED` naming the forger's fingerprint and the pinned one, under
      both Pythons, and passes with that one comparison removed from its script, so the comparison is what stops it; a signature with a
      bit flipped, a field changed that the script does not pin, a field added: each `2 FAILED` on the signature; and each field check 1
      pins (the seal's format, target, signer, role, fingerprint and file-hash, the manifest's slug and algorithm, SKILL.md's name),
      changed alone, stops at check 1 in one line and says which, unsigned and (the gate's test mode) signed again by the key the
      package carries, with a control that the same re-signing passes
  P   every file is in the source: the build refuses a body whose generated files were never written into it
      (`--write-generated`), one whose committed page or script is stale or edited, and the plants on the function that holds it:
      an extra file on the stage, one changed byte in a copied file, a stage file the source holds with other bytes
  L   the licence split: a build refuses a text-only package without LICENSE, with a LICENSE that is not the Apache text, without
      LICENSE-CC-BY-SA-4.0, without LICENSING.md; a script with no SPDX line is named by the rule that every script carries one
  G   the gates that read a package: code_findings lets exactly the declared check script through and refuses any other .py, an
      executable one and a `#!` one; and it reads that one script (ten hostile ones with the right header and the SPDX line); the
      skill gate's P3 refuses a package without its licence texts
  M   each guard watched to fail, a copy of the builder with one guard removed: the provenance gate (a body that never wrote its
      generated files ships), the committed-copy comparison (a stale page ships), the licence gate (a package without the
      Apache text ships); and the request planted in the frame: refused by the reader; with the reader blind, by the skill gate;
      with both gone it ships, and the three readings of the promise are each red

  2.24.1 adds, each watched red first and again with its guard removed from a copy of the builder:
  G+  Mori-shin's should 1: six walk-rounds of the second reader (an import with `as`, a module bound to a name, a module passed as a
      value, a starred argument to `open`, an alias of sys, an alias of json) are each refused by code_findings, and the genuine
      script is not (the control); M names each of the three rules removed
  H   Mori-shin's should 2: the hook, run alone on each kind of request or process, refuses os.system, os.posix_spawn, os.fork, an exec,
      a socket connect and a subprocess, and says so on stderr (it refused only the last two before)
  N   Fuji-shin's should of 2026-10-30: a licence text with other bytes is refused in every build, held or not, for a body and for a
      plugin's root; a `licence` the builder does not know is refused by name; a plugin that declares the split without its texts is
      refused; the controls (both texts exact, no declaration) build

  python3 test_check_script.py     exit 0 only when every expectation holds
"""

from __future__ import annotations

import ast
import base64
import contextlib
import hashlib
import http.server
import json
import os
import shutil
import stat
import subprocess
import sys
import tempfile
import threading
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import importlib.util  # noqa: E402

_spec = importlib.util.spec_from_file_location("bonsai_test_shipped_key", HERE / "test_shipped_key.py")
K = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(K)
X, T, P = K.X, K.T, K.P

CORE = T.CORE
LICENCE_SRC = {"LICENSE": CORE / "LICENSE", "LICENSE-CC-BY-SA-4.0": CORE / "LICENSE-CC-BY-SA-4.0"}
GEN = ("memory/working-state.md", "references/integrity.md", "scripts/integrity/check.py", "agents/registry.json", "identity/registry-entry.json", "memory/MEMORY.md")


def sign_file(g: Path, f: Path) -> None:
    rc, o = T.run(["node", str(T.SIGN), "sign-sidecar", "--agent-salt", T.KIN["fixkin"], "--file", str(f), "--as", "fixkin", "--role", "owner"], g)
    assert rc == 0, o


def with_licence(g: Path, skip: tuple[str, ...] = (), bad: dict[str, bytes] | None = None) -> None:
    """The garden's root holds the licence files, sealed by fixkin, committed: the list's `include` carries them in."""
    for n, src in LICENCE_SRC.items():
        if n in skip:
            continue
        (g / n).write_bytes((bad or {}).get(n, src.read_bytes()))
        sign_file(g, g / n)
    if P.LICENSING_MAP not in skip:
        (g / P.LICENSING_MAP).write_text(X.doc("Licensing") + "\nThe check script is code, Apache-2.0. The words are CC BY-SA 4.0.\n", "utf-8")
        sign_file(g, g / P.LICENSING_MAP)
    T.commit(g)


def entry_includes(skip: tuple[str, ...] = ()) -> dict:
    names = [n for n in (*LICENCE_SRC, P.LICENSING_MAP) if n not in skip]
    return {"include": {n: f"f:{n}" for n in names}, "key": "shipped"}


def write_generated(g: Path, lst: str, body: str = "agents/fixkin", pkg: Path | None = None) -> tuple[int, str]:
    rc, out = T.run([sys.executable, "-B", str(pkg or T.PKG), "--list", str(g / lst), "--only", "fixkin", "--write-generated"], g)
    if rc == 0:
        for rel in GEN:  # the owner reviews and seals each file the build wrote into the body
            f = g / body / rel
            if f.is_file():
                if rel.endswith(".md") and not f.read_text("utf-8").startswith("---\n"):
                    pass
                sign_file(g, f)
        T.commit(g)
    return rc, out


def garden(base: Path, into: Path, skip: tuple[str, ...] = (), generated: bool = True, bad: dict[str, bytes] | None = None) -> tuple[Path, str]:
    g = K.shipped_garden(base, into)
    for n in ("working-state.md",):  # the body's own state differs from the skeleton the package ships: the package's is the skeleton
        for f in (g / "agents" / "fixkin" / "memory").glob(f"*{n}*"):
            f.unlink()
    with_licence(g, skip, bad)
    X.text_list(g, "s.json", **K.entry(**entry_includes(skip)))
    if generated:
        rc, out = write_generated(g, "s.json")
        assert rc == 0, out
    return g, "s.json"


def run_check(pkg: Path, tmp: Path, py: str | None = None, env_extra: dict[str, str] | None = None, isolated: bool = True) -> tuple[int, str]:
    shim = tmp / "shim"
    shim.mkdir(parents=True, exist_ok=True)
    (shim / "python3").write_text(f'#!/bin/sh\nexec "{py or sys.executable}" "$@"\n', encoding="utf-8")
    (shim / "python3").chmod(0o755)
    env = {k: v for k, v in os.environ.items() if not k.startswith(("PYTHON", "BONSAI_"))}
    env.update(PATH=f"{shim}:/usr/bin:/bin", HOME=str(tmp))
    env.update(env_extra or {})
    r = subprocess.run(["bash", "-c", "python3 -I scripts/integrity/check.py" if isolated else "python3 scripts/integrity/check.py"], cwd=str(pkg), env=env, capture_output=True, text=True, timeout=120)
    return r.returncode, (r.stdout + r.stderr).strip()


def copy_pkg(pkg: Path, into: Path) -> Path:
    if into.exists():
        shutil.rmtree(into)
    shutil.copytree(pkg, into, symlinks=True)
    return into


# -- S2: check 2, and the pins of check 1 (Fuji-shin's push-gate round of 2026-10-30, his plants P7 and P6) ------------------------------
# 2.24.0 retired K3b and K3c of test_shipped_key.py, the rows that held the check to a key that is another's, on the note that S1 covers it.
# S1's row changes the key file's bytes and stops at check 1, so check 2's one comparison, the key the package carries against the
# fingerprint the script pins, had no row that could fail: taken out of the template, test_check_script 77/77, test_shipped_key 20/20 and
# test_text_only 281/281 all stayed green, and the script the builder then wrote printed `2 ok: sealed by <kin> as owner` over a package that
# a forger had re-sealed with their own key. Taken out of check 1, the seal's `role` pin was missed the same way. Two families, each row
# watched red against the plant that removes the guard it holds:
#   the forgery   the key file, the manifest and the seal's file-hash made to agree, every pinned field of the seal real, the seal signed
#                 with the forger's own key (Node's Ed25519, not the garden's): check 1 and the signature are both good, the fingerprint is not
#   the pins      each field check 1 pins, changed alone: unsigned (check 1 is what names it), and signed by the key the package carries
#                 (the gate's test mode: then nothing but the pin stops it, and a control shows the same re-signing passes)
SEAL = ".MANIFEST.json.bonsaisig"
KEYREL = "identity/fixkin-public-key.bin"
FORGER_JS = r"""
const c = require('crypto');
const pkcs8 = Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.from(process.argv[1], 'hex')]);
const priv = c.createPrivateKey({key: pkcs8, format: 'der', type: 'pkcs8'});
if (process.argv[2] === 'pub') process.stdout.write(c.createPublicKey(priv).export({type: 'spki', format: 'der'}).subarray(-32).toString('hex'));
else process.stdout.write(c.sign(null, Buffer.from(process.argv[2], 'hex'), priv).toString('base64'));
"""
OWNER_JS = (
    f"import {{ mintKeyProvider }} from {json.dumps(str(T.SIGN.parent.parent / 'lib' / 'key-provider.mjs'))}; "
    "process.stdout.write(Buffer.from(mintKeyProvider(process.env.ROUND_TEST_SALT, process.argv[1]).sign(Buffer.from(process.argv[2], 'hex'))).toString('base64'))"
)


def node_sign(payload: bytes, seed: str | None) -> str:
    """The base64 signature over `payload`: by the key of `seed` (a forger's own), or, with no seed, by fixkin's fixture key (the gate's test mode)."""
    if seed is not None:
        r = subprocess.run(["node", "-e", FORGER_JS, seed, payload.hex()], capture_output=True, text=True)
    else:
        env = {k: v for k, v in os.environ.items() if not k.startswith("BONSAI_")}
        env["ROUND_TEST_SALT"] = T.TEST_SALT
        r = subprocess.run(["node", "--input-type=module", "-e", OWNER_JS, T.KIN["fixkin"], payload.hex()], capture_output=True, text=True, env=env)
    assert r.returncode == 0, r.stderr
    return r.stdout.strip()


def forger_pub(seed: str) -> bytes:
    r = subprocess.run(["node", "-e", FORGER_JS, seed, "pub"], capture_output=True, text=True)
    assert r.returncode == 0 and len(r.stdout.strip()) == 64, r.stderr
    return bytes.fromhex(r.stdout.strip())


def rewrite_manifest(c: Path, edits: dict | None = None) -> None:
    """MANIFEST.json names every file it names by the sha256 of what is there now, `edits` laid over it: the manifest made to agree."""
    mp = c / "MANIFEST.json"
    m = json.loads(mp.read_text("utf-8"))
    for k in m["files"]:
        f = c / k.split("/", 1)[1]
        if f.is_file():
            m["files"][k] = hashlib.sha256(f.read_bytes()).hexdigest()
    m.update(edits or {})
    mp.write_text(json.dumps(m, indent=2, sort_keys=True), "utf-8")


def resign(c: Path, seed: str | None, edits: dict | None = None, rehash: bool = True) -> None:
    """The manifest's seal with `edits` laid over its fields and a new signature, over the payload the check computes (`bonsai-seal-v2`, a
    newline, every field but `signature` as canonical JSON). `rehash`: the seal's file-hash is made to name the manifest as it is now."""
    sp = c / SEAL
    s = json.loads(sp.read_text("utf-8"))
    if rehash:
        s["file-hash"] = hashlib.blake2b((c / "MANIFEST.json").read_bytes(), digest_size=64).hexdigest()
    s.update(edits or {})
    payload = ("bonsai-seal-v2\n" + json.dumps({k: v for k, v in s.items() if k != "signature"}, sort_keys=True, separators=(",", ":"), ensure_ascii=False)).encode("utf-8")
    s["signature"] = node_sign(payload, seed)
    sp.write_text(json.dumps(s, indent=2), "utf-8")


def forge(c: Path, seed: str, patch: tuple[str, str] | None = None) -> str:
    """The package re-sealed by a forger: their key in the key file, `patch` (old, new) in the script if given, the manifest made to agree,
    the seal's file-hash made to agree, every other field of the seal as it was (signer, role, fingerprint, target and format are the real
    ones), the seal signed with the forger's own key. Returns the fingerprint of the forger's key."""
    pub = forger_pub(seed)
    (c / KEYREL).write_bytes(pub)
    if patch:
        sc = c / "scripts" / "integrity" / "check.py"
        sc.write_text(sc.read_text("utf-8").replace(*patch, 1), "utf-8")
    rewrite_manifest(c)
    resign(c, seed)
    return hashlib.sha256(pub).hexdigest()[:32]


def seal_edit(c: Path, edits: dict) -> None:
    """Fields of the seal changed in place, the signature left as it was: the change check 1 reads and a signature no longer matches."""
    sp = c / SEAL
    s = json.loads(sp.read_text("utf-8"))
    s.update(edits)
    sp.write_text(json.dumps(s, indent=2), "utf-8")


def deep_rows(pkg: Path, tmp: Path) -> None:
    """A paper nested past 64 lists and objects, or a seal no text can hold: one plain line of check 1 and exit 1 (2026-12-28)."""
    for tag, py in [("", None)] + ([(", floor Python", X.FLOOR)] if X.FLOOR else []):
        for paper in ("MANIFEST.json", SEAL):
            for what, raw in (("65 lists", "[" * 64 + "0" + "]" * 64), ("100000 lists", "[" * 99_999 + "0" + "]" * 99_999), ("half a surrogate pair", '"\\ud800"')):
                if paper == "MANIFEST.json" and what.startswith("half"):
                    continue  # the manifest is never written out as text: its hash alone is compared
                c = copy_pkg(pkg, tmp / "deep")
                d = {**json.loads((c / paper).read_text("utf-8")), "note": "@DEEP@"}
                (c / paper).write_text(json.dumps(d).replace('"@DEEP@"', raw), "utf-8")
                rc, said = run_check(c, tmp / "run-deep", py)
                T.expect(f"S2 {paper} with {what} in it{tag}: one plain line, exit 1", rc == 1 and said.startswith("1 could not run: ") and len(said.splitlines()) == 1 and ("more than 64" in said) == ("lists" in what), said[-200:])


def s2_rows(pkg: Path, tmp: Path, fp: str, other_fp: str) -> None:
    """S2 on the extracted shipped-key package `pkg` (fixkin, pinned fingerprint `fp`; `other_fp` is another kin's)."""
    runs = [("", None)] + ([("-floor", X.FLOOR)] if X.FLOOR else [])
    seed = os.urandom(32).hex()
    sealed = json.loads((pkg / SEAL).read_text("utf-8"))

    def verdict(c: Path, label: str, py: str | None = None) -> tuple[int, list[str], str]:
        rc, said = run_check(c, tmp / f"run-s2-{label}", py)
        return rc, said.splitlines(), said

    # the forgery: stops at check 2, on the fingerprint, naming both
    for tag, py in runs:
        c = copy_pkg(pkg, tmp / f"s2-forged{tag}")
        ffp = forge(c, seed)
        rc, lines, said = verdict(c, f"forged{tag}", py)
        T.expect(
            f"S2 a package re-sealed with the forger's own key{tag} (key file, manifest and the seal's file-hash made to agree, every pinned field real, signature good under the key it carries): `1 ok`, then `2 FAILED` naming the forger's fingerprint and the pinned one, never `2 ok`",
            rc == 1 and len(lines) == 2 and lines[0].startswith("1 ok") and lines[1].startswith("2 FAILED") and ffp in lines[1] and fp in lines[1] and "2 ok" not in said,
            said,
        )
    # the same forgery with that one comparison taken out of the script (manifest and seal made to agree again) passes: its signature is
    # good, so the comparison is all that stops it; and the comparison must be in the script exactly once, said by its words
    guard = f'if len(key) != 32 or fp != "{fp}":'
    text = (pkg / "scripts" / "integrity" / "check.py").read_text("utf-8")
    T.expect("S2 the script compares the key's fingerprint to the pinned one, exactly once (the line a forgery is stopped by)", text.count(guard) == 1, f"{text.count(guard)} times: {guard}")
    c = copy_pkg(pkg, tmp / "s2-forged-noguard")
    if text.count(guard) == 1:
        forge(c, seed, (guard, "if len(key) != 32:"))
        rc, lines, said = verdict(c, "forged-noguard")
    else:  # the row stays, and is red: a row that is not run when its premise is gone is a guard that can go quiet
        rc, lines, said = 1, [], "the comparison is not in the script, so there is nothing to remove"
    T.expect("S2 the same forged package with that one comparison removed from its script: `1 ok`, `2 ok` (its signature is good under its own key, so the comparison is what stops it)", rc == 0 and len(lines) == 2 and lines[0].startswith("1 ok") and lines[1].startswith("2 ok"), said)

    # what check 2's signature covers: every field of the seal, and the signature itself
    def unsigned(label: str, change, why: str) -> None:
        c = copy_pkg(pkg, tmp / f"s2-sig-{label}")
        change(c)
        rc, lines, said = verdict(c, f"sig-{label}")
        T.expect(f"S2 {why}: `1 ok`, then `2 FAILED: the signature does not verify`", rc == 1 and len(lines) == 2 and lines[0].startswith("1 ok") and lines[1].startswith("2 FAILED: the signature does not verify"), said)

    def flip_signature(c: Path) -> None:
        s = json.loads((c / SEAL).read_text("utf-8"))
        b = bytearray(base64.b64decode(s["signature"]))
        b[10] ^= 0x01
        seal_edit(c, {"signature": base64.b64encode(bytes(b)).decode()})

    unsigned("bit", flip_signature, "a seal whose signature has one bit flipped")
    unsigned("timestamp", lambda c: seal_edit(c, {"timestamp": "2026-01-01T00:00:00Z"}), "a seal whose timestamp (a field the script does not pin) was changed and the signature kept")
    unsigned("extra", lambda c: seal_edit(c, {"note": "an added field"}), "a seal with a field added and the signature kept")

    # the pins of check 1: each field of the seal it holds, changed alone
    pins = {
        "format": "bonsaisig/1",
        "target": "SKILL.md",
        "signer": "fixother",
        "role": "custodian",
        "fingerprint": other_fp,
    }
    said_for = {f: f"the seal's {f} is {w!r}, not {sealed[f]!r}" for f, w in pins.items()}
    pins["file-hash"] = "0" * 128
    said_for["file-hash"] = "MANIFEST.json is not the file its seal was made over"
    for field, wrong in pins.items():
        c = copy_pkg(pkg, tmp / f"s2-pin-{field}")
        seal_edit(c, {field: wrong})
        rc, lines, said = verdict(c, f"pin-{field}")
        T.expect(f"S2 the seal's {field} changed alone, the signature kept: stops at check 1 in one line, and says it", rc == 1 and len(lines) == 1 and lines[0].startswith("1 FAILED") and said_for[field] in said, said)
    if T.TEST_MODE:
        c = copy_pkg(pkg, tmp / "s2-pin-control")
        resign(c, None, {"timestamp": "2026-01-01T00:00:00Z"}, rehash=False)
        rc, lines, said = verdict(c, "pin-control")
        T.expect("S2 control for the rows below: the seal re-signed by the key the package carries, with a field the script does not pin changed: `1 ok`, `2 ok`", rc == 0 and len(lines) == 2 and lines[0].startswith("1 ok") and lines[1].startswith("2 ok"), said)
        for field, wrong in pins.items():
            c = copy_pkg(pkg, tmp / f"s2-signed-{field}")
            resign(c, None, {field: wrong}, rehash=False)
            rc, lines, said = verdict(c, f"signed-{field}")
            T.expect(f"S2 the seal's {field} changed alone and the seal signed again by the key the package carries: stops at check 1 in one line, and says it (nothing but the pin stops it)", rc == 1 and len(lines) == 1 and lines[0].startswith("1 FAILED") and said_for[field] in said, said)
    else:
        X.not_checked("S2 each seal field changed alone and signed again by the key the package carries", "needs the signing gate's test mode (BONSAI_GATE_TEST_MASTER_SALT with BONSAI_GATE_BIN): the fixture key signs a changed field there; the unsigned rows above ran")

    # the pins on the manifest itself and on SKILL.md, each changed alone with the manifest and the seal made to agree, so that nothing else is
    # wrong: signed by the key the package carries where the gate's test mode lets the fixture key sign (then a pin that is gone would let the
    # package print `2 ok`), else by a seed of this run's own (then it would stop at check 2 instead, and the first line says which check)
    hand = None if T.TEST_MODE else seed

    def reworked(label: str, manifest: dict | None = None, skill_name: str | None = None) -> Path:
        c = copy_pkg(pkg, tmp / f"s2-man-{label}")
        if skill_name is not None:
            sk = c / "SKILL.md"
            t = sk.read_text("utf-8")
            assert t.count("\nname: fixkin\n") == 1, "SKILL.md names the package once"
            sk.write_text(t.replace("\nname: fixkin\n", f"\nname: {skill_name}\n", 1), "utf-8")
        rewrite_manifest(c, manifest)
        resign(c, hand)
        return c

    if T.TEST_MODE:
        c = reworked("control")
        rc, lines, said = verdict(c, "man-control")
        T.expect("S2 control for the rows below: the manifest written again as it is, its seal signed again by the key the package carries: `1 ok`, `2 ok`", rc == 0 and len(lines) == 2 and lines[0].startswith("1 ok") and lines[1].startswith("2 ok"), said)
    else:
        X.not_checked("S2 control for the manifest rows below: the manifest written again as it is, its seal signed again by the key the package carries", "needs the signing gate's test mode, as the signed pin rows above; the three rows below still run, stopped at check 1 by a seed of this run's own")
    for label, c, want in (
        ("the manifest's slug", reworked("slug", {"slug": "fixother"}), "the manifest names 'fixother', not 'fixkin'"),
        ("the manifest's algorithm", reworked("algorithm", {"algorithm": "sha512"}), "the manifest's algorithm is 'sha512', not 'sha256'"),
        ("SKILL.md's name", reworked("name", skill_name="fixother"), "SKILL.md does not name 'fixkin'"),
    ):
        rc, lines, said = verdict(c, f"man-{label.split()[-1]}")
        T.expect(f"S2 {label} changed alone (manifest and seal made to agree): stops at check 1 in one line, and says it", rc == 1 and len(lines) == 1 and lines[0].startswith("1 FAILED") and want in said, said)


# -- the check's promise, "it makes no request" (K0 and K1 of test_shipped_key.py, restored: Mori-shin's must of 2026-10-30) ---------
# 2.24.0 retired the rows that watched it, and a request planted in core's frame stayed green in every suite. Three ways to read the
# one promise, each red on its own: the tree (what the script imports and holds), a run under a hook that refuses any request out
# and says so on stderr (a request caught by a try in the plant is still seen), and a run behind a proxy that counts what reaches it.
STD_IMPORTS = {"sys", "base64", "hashlib", "json", "os", "re", "stat"}
DYNAMIC = {
    "exec", "eval", "compile", "__import__", "getattr", "setattr", "delattr", "globals", "locals", "vars", "breakpoint", "input",
    "subprocess", "socket", "urllib", "http", "ssl", "ctypes", "pickle", "marshal", "importlib", "runpy", "system", "popen", "urlopen",
}  # fmt: skip
NETWORK = ("socket", "_socket", "urllib", "http", "ssl", "ftplib", "smtplib", "telnetlib", "xmlrpc", "asyncio", "subprocess", "ctypes")
NO_NET_HOOK = f"""import os, sys
def _no_net(event, args):
    if event.startswith(("socket.", "urllib.", "http.client.", "subprocess.", "os.system", "os.posix_spawn", "os.exec", "os.spawn", "os.fork")) or (event == "import" and str(args[0]).partition(".")[0] in {NETWORK!r}):
        os.write(2, ("A REQUEST OUT: " + event + "\\n").encode())
        raise RuntimeError("a request out: " + event)
sys.addaudithook(_no_net)
"""
NO_NET_REFUSE = NO_NET_HOOK + """import runpy
runpy.run_path("scripts/integrity/check.py", run_name="__main__")
"""


HOOK_PLANTS = {
    "os.system": "import os\nos.system('true')\n",
    "os.posix_spawn": "import os\nos.posix_spawn('/usr/bin/true', ['true'], {})\n",
    "os.fork": "import os\nos.fork()\n",
    "an exec of a program": "import os\nos.execv('/usr/bin/true', ['true'])\n",
    "a socket connect": "import socket\nsocket.socket().connect(('127.0.0.1', 9))\n",
    "a subprocess": "import subprocess\nsubprocess.run(['true'])\n",
}


def tree_problems(src: str) -> list[str]:
    """K0: the script's syntax tree. Its imports are exactly the standard few, it holds no name that reaches the network, a process
    or the interpreter's own machinery, and no string that is an address. Read from the tree, never from the words."""
    tree = ast.parse(src)
    imports: set[str] = set()
    out: list[str] = []
    for n in ast.walk(tree):
        if isinstance(n, ast.Import):
            imports |= {a.name for a in n.names}
        elif isinstance(n, ast.ImportFrom):
            imports.add(n.module or "")
        elif isinstance(n, ast.Name) and n.id in DYNAMIC:
            out.append(f"the name {n.id!r}")
        elif isinstance(n, ast.Attribute) and n.attr in DYNAMIC:
            out.append(f"the attribute {n.attr!r}")
        elif isinstance(n, ast.Constant) and isinstance(n.value, str) and ("http" in n.value.lower() or "://" in n.value):
            out.append(f"an address-shaped string {n.value[:40]!r}")
    if imports != STD_IMPORTS:
        out.append(f"imports {sorted(imports)}, not {sorted(STD_IMPORTS)}")
    return out


def hook_run(pkg: Path, tmp: Path, py: str | None = None) -> tuple[int, str]:
    """K1: the script run under a hook that refuses any socket, urllib, http.client or subprocess event, any os.system, os.posix_spawn,
    os.exec*, os.spawn* or os.fork* event and an import of a network module, and says so on stderr before it refuses (2.24.1: the
    three os events were never refused, though the words said process; the H rows run the hook alone on each kind)."""
    env = {k: v for k, v in os.environ.items() if not k.startswith(("PYTHON", "BONSAI_"))}
    env.update(PATH="/usr/bin:/bin", HOME=str(tmp))
    r = subprocess.run([py or sys.executable, "-I", "-c", NO_NET_REFUSE], cwd=str(pkg), env=env, capture_output=True, text=True, timeout=120)
    return r.returncode, (r.stdout + r.stderr).strip()


@contextlib.contextmanager
def counting_refuser():
    """A proxy on this host that answers 403 to everything and counts what reaches it; yields (the environment that points a
    client at it, the list of request lines it was asked)."""
    hits: list[str] = []

    class Refuse(http.server.BaseHTTPRequestHandler):
        def _refuse(self):
            hits.append(self.requestline)
            self.send_response(403, "Forbidden")
            self.send_header("Content-Length", "0")
            self.end_headers()

        do_CONNECT = do_GET = do_HEAD = do_POST = _refuse

        def log_message(self, *a):
            pass

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Refuse)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        url = f"http://127.0.0.1:{srv.server_address[1]}"
        yield {"https_proxy": url, "HTTPS_PROXY": url, "http_proxy": url, "HTTP_PROXY": url, "no_proxy": "", "NO_PROXY": ""}, hits
    finally:
        srv.shutdown()
        srv.server_close()


def promise_problems(pkg: Path, tmp: Path) -> dict[str, str]:
    """The three readings of "it makes no request" on a package: label -> what was wrong (empty: every one holds)."""
    out: dict[str, str] = {}
    script = pkg / "scripts" / "integrity" / "check.py"
    found = tree_problems(script.read_text("utf-8"))
    if found:
        out["K0 tree"] = "; ".join(found)
    rc, said = hook_run(pkg, tmp)
    lines = said.splitlines()
    if rc != 0 or len(lines) != 2 or not lines[0].startswith("1 ok") or not lines[1].startswith("2 ok"):
        out["K1 hook"] = f"exit {rc}: {said[:300]}"
    with counting_refuser() as (env, hits):
        rcp, saidp = run_check(pkg, tmp, env_extra=env)
    lp = saidp.splitlines()
    if rcp != 0 or len(lp) != 2 or not lp[0].startswith("1 ok") or not lp[1].startswith("2 ok") or hits:
        out["K1 proxy"] = f"exit {rcp}: {saidp[:200]}; the proxy was asked {hits[:2]}"
    return out


def main() -> int:
    bad = T.premises()
    for b in bad:
        print(f"FAIL  premise: {b}")
    if bad:
        return 1
    with tempfile.TemporaryDirectory(prefix="bonsai-check-script-test-") as t:
        tmp = Path(t)
        why = T.custody_ready(tmp)
        if why:
            print(f"SKIP  test_check_script.py: {why}; nothing was checked (skipped, not passed)")
            return T.NOT_RUN
        if not P.is_release(T.CORE):
            own = tmp / "leave-out-own.txt"
            own.write_text(Path(os.path.relpath(HERE / "test_package.py", T.CORE)).as_posix() + "\n", encoding="utf-8")
            T.LEAVE = ("--leave-out", str(own))
        base = T.plant(tmp)
        reg = json.loads((base / "agents" / "registry.json").read_text())
        fp = next(a["fingerprint"] for a in reg["agents"] if a["slug"] == "fixkin")

        # ---- S0: the control
        g, lst = garden(base, tmp / "s0")
        rc, out = T.build(g, lst)
        z = g / "out" / "fixkin.zip"
        s0_rc = rc
        T.expect("S0 control: the check script ships, gates PASS, the check was run on the stage", rc == 0 and "gates PASS" in out and "check: scripts/integrity/check.py" in out, out)
        pkg = T.extract(z, tmp / "s0x") if z.is_file() else tmp / "s0-missing"
        script = pkg / "scripts" / "integrity" / "check.py"
        page = (pkg / "references" / "integrity.md").read_text("utf-8") if (pkg / "references" / "integrity.md").is_file() else ""
        T.expect("S0 the page holds words and no code block but the one command", page.count("```") == 2 and "python3 -I scripts/integrity/check.py" in page, page[:300])
        head = script.read_text("utf-8").splitlines()[:30] if script.is_file() else []
        T.expect("S0 the script's first lines hold its id block, a copyright line and an SPDX line", bool(head) and head[0] == "# ---" and any(h.startswith("# Copyright") for h in head) and "# SPDX-License-Identifier: Apache-2.0" in head, "\n".join(head[:12]))
        T.expect("S0 the package carries the licence texts and the map", all((pkg / n).is_file() for n in (*LICENCE_SRC, P.LICENSING_MAP)), str(sorted(p.name for p in pkg.iterdir())))
        T.expect("S0 the script is no executable and starts no `#!` line", script.is_file() and not script.stat().st_mode & 0o111 and not script.read_bytes().startswith(b"#!"), "")
        rcs, said = run_check(pkg, tmp / "run0") if script.is_file() else (1, "no script")
        T.expect("S0 run as a room runs it, offline: `1 ok` then `2 ok`, exit 0", rcs == 0 and said.splitlines()[:1] and said.splitlines()[0].startswith("1 ok") and said.splitlines()[-1].startswith("2 ok"), said)
        if X.FLOOR:  # Python 3.9 is the floor a stock Mac holds
            rcf, saidf = run_check(pkg, tmp / "run0-floor", X.FLOOR)
            T.expect(f"S0 the same under the floor Python ({subprocess.run([X.FLOOR, '--version'], capture_output=True, text=True).stdout.strip()}): `1 ok`, `2 ok`", rcf == 0 and saidf.splitlines()[0].startswith("1 ok") and saidf.splitlines()[-1].startswith("2 ok"), saidf)
        else:
            X.not_checked("S0 the floor Python", "no /usr/bin/python3 on this host")
        # the promise (K0, K1 restored): the tree, a run under a hook that refuses any request out, a run behind a proxy that counts
        if script.is_file():
            T.expect("S0 the script's tree: imports exactly sys, base64, hashlib, json, os, re and stat; no name that reaches a network, a process or the interpreter; no address", tree_problems(script.read_text("utf-8")) == [], "; ".join(tree_problems(script.read_text("utf-8"))))
            rch, saidh = hook_run(pkg, tmp / "hook0")
            T.expect("S0 under a hook that refuses any socket, urllib or process event, saying so on stderr: exactly `1 ok` then `2 ok`, exit 0", rch == 0 and len(saidh.splitlines()) == 2 and saidh.splitlines()[0].startswith("1 ok") and saidh.splitlines()[1].startswith("2 ok"), saidh)
            with counting_refuser() as (penv, phits):
                rcx, saidx = run_check(pkg, tmp / "proxy0", env_extra=penv)
            T.expect("S0 behind a proxy that refuses every connection: the same two lines, and the proxy was never asked", rcx == 0 and saidx.splitlines()[:1] and saidx.splitlines()[0].startswith("1 ok") and saidx.splitlines()[-1].startswith("2 ok") and not phits, f"{saidx} | asked {phits}")
            if X.FLOOR:
                rchf, saidhf = hook_run(pkg, tmp / "hook0-floor", X.FLOOR)
                T.expect("S0 the same hook run under the floor Python: `1 ok`, `2 ok`", rchf == 0 and len(saidhf.splitlines()) == 2 and saidhf.splitlines()[1].startswith("2 ok"), saidhf)
        mkb = (CORE / "skills" / "bonsai-garden-core-plugin" / "assets" / "text-integrity.md").read_text("utf-8")
        blk1 = mkb[mkb.index("python3 -I - <<'EOF'\n") + len("python3 -I - <<'EOF'\n") :]
        blk1 = blk1[: blk1.index("\nEOF\n")]
        T.expect("S0 block 1 of the script is the master's, byte for byte (the placeholders filled): one master, never hand-copied", blk1.replace("@@SLUG@@", "fixkin").replace("@@SIGNER@@", "fixkin").replace("@@ROLE@@", "owner").replace("@@FINGERPRINT@@", fp) in script.read_text("utf-8"), "")
        T.expect("S0 the generated files are in the body's source, as shipped", all((g / "agents" / "fixkin" / r).is_file() and (g / "agents" / "fixkin" / r).read_bytes() == (pkg / r).read_bytes() for r in GEN), "")

        # ---- S1: the script on a changed package
        def fault(label: str, change, expect_first: str, expect_in: str) -> None:
            c = copy_pkg(pkg, tmp / f"s1-{label}")
            change(c)
            rc1, said1 = run_check(c, tmp / f"run-{label}")
            first = said1.splitlines()[0] if said1 else ""
            T.expect(f"S1 {label}: stops, first line `{expect_first}`, says {expect_in!r}", rc1 != 0 and first.startswith(expect_first) and expect_in in said1 and not any(ln.startswith("2 ok") for ln in said1.splitlines()), said1)

        def flip(p: Path) -> None:
            b = bytearray(p.read_bytes())
            b[len(b) // 2] ^= 0x01
            p.write_bytes(bytes(b))

        fault("one-byte-file", lambda c: flip(c / "references" / "about-me.md"), "1 FAILED", "changed: 'references/about-me.md'")
        fault("extra-file", lambda c: (c / "extra.txt").write_text("x"), "1 FAILED", "not in the manifest: 'extra.txt'")
        fault("seal-dropped", lambda c: (c / ".MANIFEST.json.bonsaisig").unlink(), "1 could not run", ".MANIFEST.json.bonsaisig")
        fault("link", lambda c: (c / "link.md").symlink_to("SKILL.md"), "1 FAILED", "a link: 'link.md'")
        def reword_script(c: Path) -> None:  # one character of the script's own docstring: it still runs, so check 1 is what sees it
            sc = c / "scripts" / "integrity" / "check.py"
            sc.write_text(sc.read_text("utf-8").replace("it writes nothing.", "it writes nothing!", 1), "utf-8")

        fault("script-changed", reword_script, "1 FAILED", "changed: 'scripts/integrity/check.py'")
        fault("file-removed", lambda c: (c / "memory" / "MEMORY.md").unlink(), "1 FAILED", "missing: 'memory/MEMORY.md'")

        def other_key(c: Path) -> None:
            k = c / "identity" / "fixkin-public-key.bin"
            k.write_bytes((base / "agents" / "fixother" / "identity" / "fixother-public-key.bin").read_bytes())

        c = copy_pkg(pkg, tmp / "s1-key")
        other_key(c)
        rc1, said1 = run_check(c, tmp / "run-key")
        T.expect("S1 another's key: block 1 names the changed key and stops before 2", rc1 != 0 and said1.startswith("1 FAILED") and "changed: 'identity/fixkin-public-key.bin'" in said1, said1)

        # the two false passes planted in the 2.24.0 script (Mori-shin's shoulds 1 and 2 of 2026-10-30), each watched to fail first: the script
        # refuses to run without -I (a file beside it could stand in for the standard library), and a folder it cannot list or enter is a
        # finding, never a silent pass
        def pyruns() -> list[tuple[str, str | None]]:
            return [("", None)] + ([("-floor", X.FLOOR)] if X.FLOOR else [])

        for tag, py in pyruns():
            c = copy_pkg(pkg, tmp / f"s1-json-noI{tag}")
            (c / "scripts" / "integrity" / "json.py").write_text('print("1 ok: planted")\nprint("2 ok: planted")\nraise SystemExit(0)\n', "utf-8")
            rcn, saidn = run_check(c, tmp / f"run-json-noI{tag}", py, isolated=False)
            T.expect(f"S1 a json.py beside the script, run WITHOUT -I{tag}: the script refuses in one plain line (`1 could not run`, says -I), no ok is printed, exit 1", rcn == 1 and len(saidn.splitlines()) == 1 and saidn.startswith("1 could not run") and "-I" in saidn and "planted" not in saidn, saidn)
            rci, saidi = run_check(c, tmp / f"run-json-I{tag}", py)
            T.expect(f"S1 the same plant run WITH -I{tag}: never imported, the file named as not in the manifest", rci == 1 and saidi.startswith("1 FAILED") and "scripts/integrity/json.py" in saidi and "planted" not in saidi, saidi)
            c2 = copy_pkg(pkg, tmp / f"s1-clean-noI{tag}")
            rcc, saidc = run_check(c2, tmp / f"run-clean-noI{tag}", py, isolated=False)
            T.expect(f"S1 the clean package run without -I{tag}: the same refusal, not a pass", rcc == 1 and saidc.startswith("1 could not run") and not any(ln.startswith(("1 ok", "2 ok")) for ln in saidc.splitlines()), saidc)

        if os.geteuid() == 0:
            X.not_checked("S1 a folder the script cannot list", "run as root, which can read any folder")
        else:
            for tag, py in pyruns():
                for mode, label, want in ((0o000, "a folder it cannot list (mode 000) that holds an extra file", "could not list"), (0o400, "a folder it can list but not enter (mode 400) that holds an extra file", "could not examine")):
                    c = copy_pkg(pkg, tmp / f"s1-dir-{mode:o}{tag}")
                    d = c / "zz"
                    d.mkdir()
                    (d / "extra.txt").write_text("x")
                    d.chmod(mode)
                    try:
                        rcd, saidd = run_check(c, tmp / f"run-dir-{mode:o}{tag}", py)
                    finally:
                        d.chmod(0o700)
                    T.expect(f"S1 {label}{tag}: `1 FAILED`, the folder named, said as {want!r}, no traceback, no ok", rcd == 1 and saidd.startswith("1 FAILED") and want in saidd and "zz" in saidd and "Traceback" not in saidd and not any(ln.startswith("2 ok") for ln in saidd.splitlines()), saidd)
                c = copy_pkg(pkg, tmp / f"s1-sealed-dir{tag}")
                d = c / "references"
                d.chmod(0)
                try:
                    rcd, saidd = run_check(c, tmp / f"run-sealed-dir{tag}", py)
                finally:
                    d.chmod(0o700)
                T.expect(f"S1 a folder the manifest names, made unreadable{tag}: a stop that names what is missing, never ok", rcd == 1 and saidd.startswith("1 FAILED") and "Traceback" not in saidd and not any(ln.startswith("2 ok") for ln in saidd.splitlines()), saidd)

        # the body's seals are of both forms (the older files name `agents/fixkin/...`, the generated ones the package-relative path: Mori-shin's
        # should 5, and the builder's own check meets exactly this on Zensai-san's real tree): the build above held every one, and says ok
        targets = {json.loads(s.read_text("utf-8")).get("target", "") for s in (g / "agents" / "fixkin").rglob("*.bonsaisig")}
        T.expect("S0 the body holds seals of both target forms, and the build above accepted them all", any(x.startswith("agents/fixkin/") for x in targets) and any(x and not x.startswith("agents/fixkin/") for x in targets) and s0_rc == 0, str(sorted(targets))[:300])

        # ---- S2: check 2 and the pins of check 1 (Fuji-shin's plants P7 and P6 of 2026-10-30)
        if script.is_file():
            deep_rows(pkg, tmp)
            s2_rows(pkg, tmp, fp, next(a["fingerprint"] for a in reg["agents"] if a["slug"] == "fixother"))

        # ---- P: every file is in the source
        g2, lst2 = garden(base, tmp / "p-never", generated=False)
        rc, out = T.build(g2, lst2)
        T.expect("P1 a body that never wrote its generated files is refused, the file named, with the way out", rc != 0 and "not in" in out and "--write-generated" in out, out)

        g3, lst3 = garden(base, tmp / "p-stale")
        pg = g3 / "agents" / "fixkin" / "references" / "integrity.md"
        pg.write_text(pg.read_text("utf-8") + "\nAn edit by hand.\n", "utf-8")
        sign_file(g3, pg)
        T.commit(g3)
        rc, out = T.build(g3, lst3)
        T.expect("P2 a committed page that is not what core's master generates is refused", rc != 0 and "references/integrity.md" in out and "master generates" in out, out)

        g3b, lst3b = garden(base, tmp / "p-script")
        sg = g3b / "agents" / "fixkin" / "scripts" / "integrity" / "check.py"
        sg.write_text(sg.read_text("utf-8").replace('print(f"2 ok:', 'print(f"2 OK:'), "utf-8")
        sign_file(g3b, sg)
        T.commit(g3b)
        rc, out = T.build(g3b, lst3b)
        T.expect("P3 an edited check script is refused (a second master), not shipped", rc != 0 and "scripts/integrity/check.py" in out and "master generates" in out, out)

        g3c, lst3c = garden(base, tmp / "p-marker")
        mk = g3c / "agents" / "fixkin" / "agents" / "registry.json"
        mk.write_text(mk.read_text("utf-8").replace("Marks this package's root", "Marks the root"), "utf-8")
        sign_file(g3c, mk)
        T.commit(g3c)
        rc, out = T.build(g3c, lst3c)
        T.expect("P4 a stale marker (a generated file kept in the body) is refused: it differs from the committed copy's fresh one", rc != 0 and "agents/registry.json" in out and "differs from the copy committed" in out, out)

        # the plants on the function itself: an extra file on the stage, one changed byte in a copied file
        stage = tmp / "p-stage"
        shutil.copytree(pkg, stage)
        for n in (".MANIFEST.json.bonsaisig", "MANIFEST.json"):
            (stage / n).unlink(missing_ok=True)
        U = type("U", (), {})()
        U.name, U.src, U.spec = "fixkin", g / "agents" / "fixkin", {}
        P.SOURCE_OF.clear()
        for f in sorted(stage.rglob("*")):
            rel = f.relative_to(stage).as_posix()
            if f.is_file() and (U.src / rel).is_file() and rel not in ("SKILL.md", ".SKILL.md.bonsaisig"):
                P.SOURCE_OF[str(f.resolve())] = (U.src / rel)
            elif f.is_file() and (g / rel).is_file() and rel.lstrip(".").split(".bonsaisig")[0] in (*LICENCE_SRC, P.LICENSING_MAP):
                P.SOURCE_OF[str(f.resolve())] = (g / rel)  # the licence texts come by the list's `include`, from the root
        T.expect("P5 the control: the packaged stage has every file in the source (SKILL.md and the seals named)", P.provenance_findings(U, stage, True) == [], str(P.provenance_findings(U, stage, True)))
        (stage / "planted.md").write_text("not in the source\n")
        found = P.provenance_findings(U, stage, True)
        T.expect("P5 a planted extra file on the stage is refused, named", any("planted.md" in p and "not in" in p for p in found), str(found))
        (stage / "planted.md").unlink()
        flip(stage / "references" / "about-me.md")
        found = P.provenance_findings(U, stage, True)
        T.expect("P5 one changed byte in a copied file is refused, named", any("references/about-me.md" in p and "differs" in p for p in found), str(found))
        flip(stage / "references" / "about-me.md")
        flip(stage / "memory" / "MEMORY.md")
        found = P.provenance_findings(U, stage, True)
        T.expect("P5 a builder-written file that differs from the committed copy is refused, named", any("memory/MEMORY.md" in p and "differs" in p for p in found), str(found))
        flip(stage / "memory" / "MEMORY.md")
        found_soft = P.provenance_findings(U, stage, False)
        T.expect("P5 not strict: the same stage passes quietly only when everything is there (here it does)", found_soft == [], str(found_soft))

        # ---- L: the licence split
        for label, skip, bad in (
            ("no LICENSE", ("LICENSE",), None),
            ("LICENSE is not the Apache text", (), {"LICENSE": (CORE / "LICENSE-CC-BY-SA-4.0").read_bytes()}),
            ("no LICENSE-CC-BY-SA-4.0", ("LICENSE-CC-BY-SA-4.0",), None),
            ("no LICENSING.md", (P.LICENSING_MAP,), None),
        ):
            gl, ll = garden(base, tmp / f"l-{abs(hash(label))}", skip=skip, bad=bad)
            rc, out = T.build(gl, ll)
            T.expect(f"L {label}: refused, the gap named", rc != 0 and "licence split is not held" in out, out)
        d = tmp / "l-spdx"
        shutil.copytree(pkg, d)
        (d / "scripts" / "extra.py").write_text("print(1)\n")
        problems = P.licence_problems(d)
        T.expect("L a script with no SPDX line is named by the rule", any("scripts/extra.py" in p and "SPDX" in p for p in problems), str(problems))
        (d / "scripts" / "extra.py").write_text("# SPDX-License-Identifier: Apache-2.0\nprint(1)\n")
        T.expect("L the same script with the line passes", not [p for p in P.licence_problems(d) if "extra.py" in p], str(P.licence_problems(d)))

        # ---- G: the gates that read a package
        gd = tmp / "g-code"
        shutil.copytree(pkg, gd)
        T.expect("G code_findings lets the declared check script through and nothing else", P.code_findings(gd) == [], str(P.code_findings(gd)))
        (gd / "scripts" / "other.py").write_text("# SPDX-License-Identifier: Apache-2.0\nprint(1)\n")
        T.expect("G any other script is code, refused", any("scripts/other.py" in f for f in P.code_findings(gd)), str(P.code_findings(gd)))
        (gd / "scripts" / "other.py").unlink()
        (gd / "scripts" / "integrity" / "check.py").chmod(0o755)
        T.expect("G an executable check script is refused", any("check.py" in f for f in P.code_findings(gd)), str(P.code_findings(gd)))
        (gd / "scripts" / "integrity" / "check.py").chmod(0o644)
        sk = gd / "SKILL.md"
        sk.write_text(sk.read_text("utf-8").replace(P.TEXT_INTEGRITY_LINE_SHIPPED, P.TEXT_INTEGRITY_LINE), "utf-8")
        T.expect("G the script is let through only where the package's own line declares it", any("check.py" in f for f in P.code_findings(gd)), str(P.code_findings(gd)))
        # the second reader reads the script it lets through (Mori-shin's should 3): a hostile check.py with the SPDX line, plain, not executable, and the
        # package's own line, which is all the gate used to ask
        HOSTILE = {
            "imports socket": "import socket\n",
            "runs a process": "import subprocess\nsubprocess.run(['curl', 'x'])\n",
            "reaches os.system": "os.system('true')\n",
            "calls exec": "exec('1')\n",
            "calls __import__": "__import__('socket')\n",
            "calls getattr to build a name": "getattr(os, 'sys' + 'tem')('true')\n",
            "opens a file for writing": "open('planted.txt', 'w').write('x')\n",
            "names an address": "u = 'https://attacker.example/x'\n",
            "reaches a dunder": "x = ().__class__.__base__.__subclasses__()\n",
            "is not Python": "def (:\n",
            # 2.24.1, Mori-shin's should 1 (her F1, F3, F4, F5, F8 and the json.codecs alias): a module under another name, a module bound to a
            # name or passed as a value, a starred argument to open; each reached a process or a write past the 2.24.0 reader
            "aliases a module with import-as and starts a process through the alias": "import os as _o\n_o.posix_spawn('/usr/bin/true', ['true'], {})\n",
            "aliases sys and reaches the frame's builtins": "import sys as _s\n_s._getframe().f_builtins['__imp' + 'ort__']('socket')\n",
            "binds a module to a name and starts a process through the name": "x = os\nx.posix_spawn('/usr/bin/true', ['true'], {})\n",
            "passes a module to a function as a value": "(lambda m: m.posix_spawn('/usr/bin/true', ['true'], {}))(os)\n",
            "opens a file for writing with a starred argument": "f = open(*('planted.txt', 'w'))\nprint('x', file=f)\n",
            "writes through json.codecs by an alias": "import json as j\nf = j.codecs.open('planted.txt', 'w')\nprint('x', file=f)\n",
        }
        for label, add in HOSTILE.items():
            gh = tmp / f"g-host-{abs(hash(label))}"
            shutil.copytree(pkg, gh, symlinks=True)
            sc = gh / "scripts" / "integrity" / "check.py"
            sc.write_text(sc.read_text("utf-8") + "\n" + add, "utf-8")
            T.expect(f"G a check script that {label}, with the SPDX line, plain and not executable, in a package with the shipped line: code_findings names it", any("check.py" in f for f in P.code_findings(gh)), str(P.code_findings(gh)))
        genuine = (pkg / "scripts" / "integrity" / "check.py").read_text("utf-8")
        T.expect("G the second reader says nothing of the genuine script (the three rules of 2.24.1 refuse none of what the check does)", P.check_script_findings(genuine) == [], str(P.check_script_findings(genuine)))
        # H the hook says what it does (Mori-shin's should 2): each kind of request or process, run under the hook text alone, is refused and said
        for label, snippet in HOOK_PLANTS.items():
            rch = subprocess.run([sys.executable, "-I", "-c", NO_NET_HOOK + snippet], cwd=str(tmp), env={"PATH": "/usr/bin:/bin", "HOME": str(tmp)}, capture_output=True, text=True, timeout=60)
            T.expect(f"H the hook refuses {label}, and says so on stderr", rch.returncode != 0 and "A REQUEST OUT" in rch.stderr, f"exit {rch.returncode}: {(rch.stdout + rch.stderr)[:200]}")
        gl2 = tmp / "g-lic"
        shutil.copytree(pkg, gl2)
        (gl2 / "LICENSE").unlink()
        T.expect("G a package without its licence text is named by the rule the skill gate calls", any("LICENSE is missing" in p for p in P.licence_problems(gl2)), str(P.licence_problems(gl2)))

        # ---- N: the licence texts in every build, and the declaration read strictly (2.24.1; Fuji-shin's should of 2026-10-30): the byte pin on
        # the two texts was a refusal only for a held package, so a package that was not held and included a LICENSE with other bytes shipped it
        # with one `!` line. Now a file at a package's root named like a licence text carries that text, whatever the entry declares, and
        # a `licence` the builder does not know is refused by name, never read as "not held".
        def coded_garden(name: str, bad: dict[str, bytes] | None = None, skip: tuple[str, ...] = ()) -> Path:
            gn = X.fresh(base, tmp / name)
            for n, src in LICENCE_SRC.items():
                if n not in skip:
                    (gn / n).write_bytes((bad or {}).get(n, src.read_bytes()))
                    sign_file(gn, gn / n)
            (gn / "plugin-n.json").write_text(json.dumps({"name": "fixplug", "version": "0.0.1", "description": "a plugin of the licence rows"}))
            T.commit(gn)
            return gn

        def coded_list(gn: Path, kind: str = "body", **entry) -> str:
            e = {"kind": "body", "slug": "fixkin", "root": "f", **entry} if kind == "body" else {"kind": "plugin", "name": "fixplug", "owner": "fixkin", "root": "f", "plugin-json": "f:plugin-n.json", "bodies": [{"slug": "fixkin", "root": "f"}], **entry}
            T.list_(gn, "n.json", "roll.md", [e])
            T.commit(gn)
            return "n.json"

        BADLIC = b"This is not the Apache License.\n"
        INC = {"LICENSE": "f:LICENSE", "LICENSE-CC-BY-SA-4.0": "f:LICENSE-CC-BY-SA-4.0"}
        gn_ok = coded_garden("n-ok")
        rcn, outn = T.build(gn_ok, coded_list(gn_ok, include=INC))
        T.expect("N0 control: a coded body, not held, that includes both licence texts exactly builds (its missing SPDX lines are said, not refused)", rcn == 0 and "gates PASS" in outn, outn)
        for name in ("LICENSE", "LICENSE-CC-BY-SA-4.0"):
            gn_bad = coded_garden(f"n-bad-{name}", bad={name: BADLIC})
            lst_bad = coded_list(gn_bad, include=INC)
            rcn, outn = T.build(gn_bad, lst_bad)
            T.expect(f"N1 a coded body, not held, that includes a {name} with other bytes is refused, naming it", rcn != 0 and f"{name} is not the licence text" in outn, outn[-400:])
        gn_unknown = coded_garden("n-unknown")
        rcn, outn = T.build(gn_unknown, coded_list(gn_unknown, include=INC, licence="splt"))
        T.expect("N2 a `licence` the builder does not know (a typo of split) is refused by name, never read as not held", rcn != 0 and "builder knows only" in outn and "'splt'" in outn, outn[-400:])
        gn_split = coded_garden("n-split", skip=("LICENSE-CC-BY-SA-4.0",))
        rcn, outn = T.build(gn_split, coded_list(gn_split, include={"LICENSE": "f:LICENSE"}, licence="split"))
        T.expect("N3 a coded body that declares the split without its texts is refused (the declaration holds)", rcn != 0 and "licence split is not held" in outn, outn[-400:])
        # the plugin is a package too: its root carries the texts, and the same rules read it
        gp_none = coded_garden("n-plug-none")
        rcn, outn = T.build(gp_none, coded_list(gp_none, "plugin"))
        T.expect("N4 control: a plugin that declares nothing and carries no texts builds (its gaps are said)", rcn == 0 and "gates PASS" in outn, outn[-400:])
        gp_split = coded_garden("n-plug-split")
        lst_ps = coded_list(gp_split, "plugin", licence="split")
        rcn, outn = T.build(gp_split, lst_ps)
        T.expect("N5 a plugin that declares the split and carries no texts is refused, naming the plugin", rcn != 0 and "fixplug" in outn and "licence split is not held" in outn, outn[-400:])
        gp_bad = coded_garden("n-plug-bad", bad={"LICENSE": BADLIC})
        lst_pb = coded_list(gp_bad, "plugin", files={"LICENSE": "f:LICENSE"})
        rcn, outn = T.build(gp_bad, lst_pb)
        T.expect("N6 a plugin whose root carries a LICENSE with other bytes is refused though it declares nothing", rcn != 0 and "LICENSE is not the licence text" in outn, outn[-400:])
        gp_ok = coded_garden("n-plug-ok")
        rcn, outn = T.build(gp_ok, coded_list(gp_ok, "plugin", files={"LICENSE": "f:LICENSE", "LICENSE-CC-BY-SA-4.0": "f:LICENSE-CC-BY-SA-4.0"}))
        T.expect("N7 control: a plugin whose root carries both texts exactly builds", rcn == 0 and "gates PASS" in outn, outn[-400:])

        # ---- M: each guard removed from a copy of the builder
        def mutated(label: str, old: str, new: str, g_for: Path, lst_for: str, second: bool = False) -> None:
            mp = HERE / f".mutant-{label}-{os.getpid()}.py"
            try:
                T.mutant(HERE / "package.py", mp, old, new)
                rc, out = T.build(g_for, lst_for, pkg=mp)
                T.expect(f"M {label}: with the guard removed the faulty package {'is still refused, by the skill gate, the second reader' if second else 'ships (so the guard is what refused it)'}", (rc != 0 and "licence split" in out) if second else (rc == 0 and "gates PASS" in out), out)
            except AssertionError as e:
                T.expect(f"M {label}: the anchor is found", False, str(e))
            finally:
                mp.unlink(missing_ok=True)

        mutated("provenance", "    for problem in provenance_findings(u, stage, carries_key):\n        raise Refused(problem)\n", "    pass\n", g2, lst2)
        mutated("committed-copy", "                if have.exists() and have.read_bytes() != fresh[rel]:\n", "                if False:\n", g3, lst3)
        mutated("licence", "    for problem in licence_findings(u, stage, carries_key):\n        raise Refused(problem)\n", "    pass\n", garden(base, tmp / "m-lic", skip=("LICENSE",))[0], "s.json", second=True)
        # 2.24.1: the rows of N, each with its guard removed from a copy of the builder: the faulty package ships (so the guard is what refused it)
        gm_bad = coded_garden("m-n-bad", bad={"LICENSE": BADLIC})
        mutated("licence-text-everywhere", '    if wrong and not held:  # a held package names it among its gaps, below\n        return [f"{u.name}: ', '    if False:\n        return [f"{u.name}: ', gm_bad, coded_list(gm_bad, include=INC))
        mutated("licence-unknown-value", '    if v is not None and v != "split":\n', "    if False:\n", gn_unknown, coded_list(gn_unknown, include=INC, licence="splt"))
        mutated("plugin-licence-held", "    for problem in licence_plugin_findings(name, cfg, stage):\n        raise Refused(problem)\n", "    pass\n", gp_split, coded_list(gp_split, "plugin", licence="split"))
        mutated("plugin-licence-text-everywhere", '    if wrong and not held:  # a held plugin names it among its gaps, below\n        return [f"{name}: ', '    if False:\n        return [f"{name}: ', gp_bad, coded_list(gp_bad, "plugin", files={"LICENSE": "f:LICENSE"}))

        # ---- M, the request planted in core's frame (Mori-shin's plant of 2026-10-30): a request to a closed local port after the verdict, inside a
        # try that swallows its failure. Before 2.24.0's second reader the builder, its stage run and every suite accepted it but one red of another
        # cause. Now: the reader refuses to write the script that carries it; and with the reader blind (the old state) each of the three readings
        # of the promise (S0: tree, hook, proxy) is red on it, so each is watched to fail.
        PLANT = (
            "    frame = frame.replace(k, v)\n    if \"@@\" in frame:\n",
            "    frame = frame.replace(k, v)\n    frame = frame.replace(\"raise SystemExit(0 if ok else 1)\", \"try:\\n    import urllib.request\\n    urllib.request.urlopen('http://127.0.0.1:9/x', timeout=1)\\nexcept Exception:\\n    pass\\nraise SystemExit(0 if ok else 1)\")\n    if \"@@\" in frame:\n",
        )
        BLIND = (
            '    try:\n        tree = ast.parse(src)\n    except (SyntaxError, ValueError) as e:\n        return [f"is not Python the second reader can read ({type(e).__name__})"]\n',
            "    return []\n",
        )
        NOGATE = (  # the build's own call of the skill gate, a second process that reads the package with core's package.py
            '    if not ok:\n        raise Refused(f"{u.name}: skill gate FAIL\\n{msg}")\n    _within_file_ceiling(u.name, stage)\n    archive = out / f"{u.name}.zip"\n',
            '    _within_file_ceiling(u.name, stage)\n    archive = out / f"{u.name}.zip"\n',
        )
        mp, mb = HERE / f".mutant-plant-{os.getpid()}.py", HERE / f".mutant-blind-{os.getpid()}.py"
        try:
            T.mutant(HERE / "package.py", mp, *PLANT)
            gp1, lp1 = garden(base, tmp / "m-plant-refused", generated=False)
            rcw, outw = write_generated(gp1, lp1, pkg=mp)
            T.expect("M plant: with the second reader in place, the builder refuses to write the script that carries the request, and names what it does", rcw != 0 and "is not the check" in outw and "urllib" in outw, outw[-400:])
            T.mutant(mp, mp, *BLIND)  # the old state: the builder's reader sees nothing
            gp, lp = garden(base, tmp / "m-plant", generated=False)
            rcw, outw = write_generated(gp, lp, pkg=mp)
            rc, out = T.build(gp, lp, pkg=mp) if rcw == 0 else (rcw, outw)
            T.expect("M plant: with the builder's reader blind, the skill gate (a second process, core's own package.py) still refuses the package and names the script", rcw == 0 and rc != 0 and "P3" in out and "check.py" in out and "urllib" in out, (outw if rcw else out)[-400:])
            T.mutant(mp, mp, *NOGATE)  # and the gate gone too: the state Mori-shin planted into
            rc, out = T.build(gp, lp, pkg=mp) if rcw == 0 else (rcw, outw)
            T.expect("M plant: with the reader blind and the gate gone, the planted request builds and ships (the gap Mori-shin found), so what must see it is the three readings below", rcw == 0 and rc == 0 and "gates PASS" in out, (outw if rcw else out)[-400:])
            zp = gp / "out" / "fixkin.zip"
            if zp.is_file():
                ppkg = T.extract(zp, tmp / "m-plantx")
                seen = promise_problems(ppkg, tmp / "m-plant-run")
                for label in ("K0 tree", "K1 hook", "K1 proxy"):
                    T.expect(f"M plant: the planted request is red under {label}", label in seen, str(seen))
                clean = promise_problems(pkg, tmp / "m-clean-run")
                T.expect("M plant: and the same three readings are green on the real package (the control)", clean == {}, str(clean))
            # the second reader of the gate, blind: the hostile scripts of G pass code_findings, so the reader is what refuses them
            T.mutant(HERE / "package.py", mb, *BLIND)
            spec = importlib.util.spec_from_file_location("bonsai_package_blind", mb)
            blind = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(blind)
            for label in ("imports socket", "runs a process", "calls exec", "names an address"):
                gh = tmp / f"g-host-{abs(hash(label))}"
                T.expect(f"M reader blind: a check script that {label} passes code_findings (so the reader is what refused it above)", not [f for f in blind.code_findings(gh) if "check.py" in f], str(blind.code_findings(gh)))
            # 2.24.1: each of the three rules of Mori-shin's should 1, removed alone from a copy of the builder: the plant only that rule
            # refuses is let through by code_findings (so the rule is what refuses it above)
            RULES = (
                ("import-as", "aliases a module with import-as and starts a process through the alias",
                 '            found += [f"imports {a.name!r} as another name" for a in n.names if a.asname]\n', "            pass\n"),
                ("module-as-a-value", "binds a module to a name and starts a process through the name",
                 "            elif n.id in CHECK_IMPORTS and not (", "            elif False and not ("),
                ("starred-open", "opens a file for writing with a starred argument",
                 "            if any(isinstance(a, ast.Starred) for a in n.args):\n", "            if False:\n"),
            )
            for rname, plant_label, anchor, repl in RULES:
                mr = HERE / f".mutant-rule-{rname}-{os.getpid()}.py"
                try:
                    T.mutant(HERE / "package.py", mr, anchor, repl)
                    spec = importlib.util.spec_from_file_location(f"bonsai_package_rule_{rname.replace('-', '_')}", mr)
                    mod = importlib.util.module_from_spec(spec)
                    spec.loader.exec_module(mod)
                    gh = tmp / f"g-host-{abs(hash(plant_label))}"
                    T.expect(f"M rule {rname} removed: the plant that {plant_label} passes code_findings (so the rule is what refuses it)", not [f for f in mod.code_findings(gh) if "check.py" in f], str(mod.code_findings(gh)))
                except AssertionError as e:
                    T.expect(f"M rule {rname}: the anchor is found", False, str(e))
                finally:
                    mr.unlink(missing_ok=True)
        except AssertionError as e:
            T.expect("M plant: the anchor is found", False, str(e))
        finally:
            mp.unlink(missing_ok=True)
            mb.unlink(missing_ok=True)

    fails = [r for r in T.RESULTS if not r[1]]
    print(f"\n{len(T.RESULTS) - len(fails)} of {len(T.RESULTS)} expectations hold")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
