#!/usr/bin/env python3
# ---
# id: 01M5YYVZMYKG798EG9P2TKRRX0
# title: test_pot_route.py — the packaged verifier's pot route, pot-ok, watched red first
# type: script
# tended-by: baisai
# created: 2026-10-27
# updated: 2026-10-27
# ---
"""test_pot_route.py: a package wakes from a pot under the gardener's pin, and the word is `pot-ok`, never `ok`.

The rule (Mori-shin's ruling of 2026-10-11, her read of 2026-10-26, A): a pot's registry vouching for the pot's own
files is internal consistency, not identity. So the pot is NAMED (`--pot`), never inferred; it is trusted only as a
declared rehearsal (`garden.json: "lab-preview": true`) or under the gardener's pin, from his home and never from the
pot or the package: `--expect-fp <fp32>` for one signer, or `--pins <file>` (`{"pins": {slug: fp32}}`, the runtime's
`~/.bonsai-garden/pins/<garden-id>.json`, written by his hand) for a body sealed by more than one hand. The packaged
verifier reads the pot through the one lib it already ships, `bonsai-garden-sign/lib/pot-keys.mjs`, and its answer is
`pot-ok`, never `ok` (every `^ok` matcher refuses it); a custodian manifest under the pot's registry is held to it as
`--keys garden` holds it to the roster, and the word is then `guardian-ok`. Every row here was watched red before the
route was built (Mori-shin's rows 5 to 9, 11, 12 and 14 of 2026-10-26; rows 1 to 4, 10 and 13 are test_newborn.py's).

On test_package.py's planted garden (fixture keys through the gate's test mode; nothing real is sealed, nothing in the
live tree is read for keys), the garden itself being the pot: `agents/registry.json` at its root, no `garden.json`, so
neither declared nor pinned until a row says so.

  R0  control: the owner package (fixkin active, owner-sealed) and the newborn package (fixother the roster's guardian,
      fixkin forming, sealed by fixother as custodian) build; the pin file names both by their own fingerprints
  R5  the refusals, before any file is read, in sign.mjs's words: --keys pot without --pot; --pot without --keys pot;
      --expect-fp outside --keys pot; --pins outside --keys pot --pot; --pins beside --expect-fp; an --expect-fp that
      is not 32 hex; a --keys that is none of published, garden, pot
  R6  a pot neither declared nor pinned: FAIL [pot-untrusted], both ways out named; a wrong pin: FAIL [pin-mismatch]
  R7  the newborn package: the kin's own pin reads pin-mismatch (the package is wholly the guardian's seal); --pins
      with the guardian pinned under his slug reads guardian-ok … keys pot <dir> (pinned), exit 0; a pin file naming
      only the kin reads pot-untrusted, "no pin for" the guardian; the owner package under --pins or its own
      --expect-fp reads pot-ok … keys pot <dir> (pinned), exit 0, and never satisfies ^ok
  R8  the pot's registry fingerprint not the key file's: key-mismatch; a registry `path` resolving outside the pot:
      no key (unknown-signer)
  R9  a pot that contains the package, and a pot inside the package: refused before any key is asked
  R10 the word by name: the builder's wake check refuses pot-ok for both build kinds; the shintai gate's manifest
      verdict under --keys pot wants pot-ok for an owner's manifest and guardian-ok for a newborn's, on stubs and on
      core's real verifier through the gate's own staging; the on-disk gate under --keys pot --pins reads POT-PASS,
      and sign.mjs verify-sidecar --pins answers from the same lib
  R11 a declared rehearsal, no pin: pot-ok … (lab-preview), exit 0; a software-fallback seal under it prints the
      softening line; the same seal under a pot that is only pinned stays custody-refused
  R12 in a pot: a custodian manifest for an owner the pot's registry says is active: refused, "not forming"; by a
      custodian the registry does not type guardian: refused, named
  G   the greeting, end to end, on the real verifier: fill-greeting.py and text-card.py --keys pot --pot <dir> --pins
      <file> on the owner package's MANIFEST.json are quiet and name the key source; on the newborn's they hold, the
      one plain line, no amber; --keys pot without --pot is refused before any file is read
  M   each guard watched to fail: the word (a verifier saying ok for a pot); the containment refusal; the pin check
      in the lib (a wrong pin passing); the --keys pot without --pot refusal

  BONSAI_GATE_TEST_MASTER_SALT=<throwaway, 64 hex> BONSAI_GATE_BIN=<the gate> python3 -B test_pot_route.py
"""

from __future__ import annotations

import importlib.util
import json
import os
import re
import shutil
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("bonsai_test_newborn", HERE / "test_newborn.py")
N = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(N)
X, T, P = N.X, N.T, N.P
VM = N.VM
SHINTAI_GATE = N.SHINTAI_GATE
PORTRAIT = T.CORE / "skills" / "bonsai-garden-greeting" / "scripts"
FILL, CARD = PORTRAIT / "fill-greeting.py", PORTRAIT / "text-card.py"
first_line, word = N.first_line, N.word


def vm(pkg: Path, *flags: str, script: Path | None = None, env_garden: Path | None = None) -> tuple[int, str]:
    s = script or pkg / "scripts" / "integrity" / "verify-manifest.mjs"
    return T.run(["node", str(s), "--dir", str(pkg), *flags], env_garden)


def pins(tmp: Path, name: str, **slugs: str) -> Path:
    """The gardener's pin file, as the runtime writes it: {"garden": <id>, "pins": {slug: fp32}}. Never in the pot."""
    p = tmp / "pins" / f"{name}.json"
    p.parent.mkdir(exist_ok=True)
    p.write_text(json.dumps({"garden": "01FIXTURE0000000000000000", "pins": slugs}), encoding="utf-8")
    return p


def roster_edit(pot: Path, slug: str, **fields) -> None:
    reg = json.loads((pot / "agents" / "registry.json").read_text())
    for a in reg["agents"]:
        if a["slug"] == slug:
            for k, v in fields.items():
                if v is None:
                    a.pop(k, None)
                else:
                    a[k] = v
    (pot / "agents" / "registry.json").write_text(json.dumps(reg, indent=2))


def staged_lib_mutant(tmp: Path, name: str, rel: str, old: str, new: str) -> Path:
    """Core's verifier beside a COPY of core's signer with one file mutated: the guard in the lib watched to fail,
    the live tree untouched. Returns the staged verify-manifest.mjs."""
    d = tmp / "verifiers" / name
    d.mkdir(parents=True)
    shutil.copy2(VM, d / "verify-manifest.mjs")
    shutil.copytree(T.SIGN.parent.parent, d / "bonsai-garden-sign", symlinks=False, ignore=shutil.ignore_patterns("fixtures", "test-*", "custody"))
    T.mutant(d / "bonsai-garden-sign" / rel, d / "bonsai-garden-sign" / rel, old, new)
    return d / "verify-manifest.mjs"


def greet(script: Path, g: Path, sealed: Path, out: Path, *extra: str, plain: bool = False) -> tuple[int, str]:
    facts = ["--slug", "fixkin", "--subtitle", "a fixture", "--location", "-", "--host", "-",
             "--harness", "-", "--model", "-", "--mcp", "-", "--skill", "-", "--permission", "default",
             "--integrity", "pass", "--identity", "pass", "--files", "pass", "--sealed-file", str(sealed)]
    if script.name == "text-card.py":
        args = ["--registry", str(g / "agents" / "registry.json"), *facts, "--plain"]
    else:
        args = ["--garden", str(g), *facts, "--version", "3.0.0", "--out", str(out)]
    return T.run([sys.executable, "-B", str(script), *args, *extra], g)


def main() -> int:
    bad = T.premises()
    for b in bad:
        print(f"FAIL  premise: {b}")
    if bad:
        return 1
    if not T.TEST_MODE:
        print("SKIP  test_pot_route.py: the gate's test mode is not set (BONSAI_GATE_TEST_MASTER_SALT, BONSAI_GATE_BIN); nothing was checked")
        return T.NOT_RUN
    with tempfile.TemporaryDirectory(prefix="bonsai-pot-route-test-") as t:
        tmp = Path(t)
        why = T.custody_ready(tmp)
        if why:
            print(f"SKIP  test_pot_route.py: {why}; nothing was checked (skipped, not passed)")
            return T.NOT_RUN
        if not P.is_release(T.CORE):
            own = tmp / "leave-out-own.txt"
            own.write_text(Path(os.path.relpath(HERE / "test_package.py", T.CORE)).as_posix() + "\n", encoding="utf-8")
            T.LEAVE = ("--leave-out", str(own))
        base = T.plant(tmp)
        reg = json.loads((base / "agents" / "registry.json").read_text())
        fps = {a["slug"]: a["fingerprint"] for a in reg["agents"]}
        coded = [{"kind": "body", "slug": "fixkin", "root": "f", "newborn": "fixother"}]

        # R0 the two packages, and the pin file
        go = X.fresh(base, tmp / "go")
        T.list_(go, "coded.json", "roll.md", [{"kind": "body", "slug": "fixkin", "root": "f"}])
        rc, out = T.build(go, "coded.json")
        zipo = go / "out" / "fixkin.zip"
        opkg = T.extract(zipo, tmp / "owner") if zipo.is_file() else None
        T.expect("R0 control: fixkin's owner-sealed package builds", rc == 0 and opkg is not None, out)
        g = X.fresh(base, tmp / "g")
        N.write_line(g, "--newborn")
        X.newborn(g)  # fixother typed guardian, fixkin forming, every file sealed by fixother as custodian, committed
        T.list_(g, "coded.json", "roll.md", coded)
        rc, out = T.build(g, "coded.json")
        zipf = g / "out" / "fixkin.zip"
        pkg = T.extract(zipf, tmp / "newborn") if zipf.is_file() else None
        T.expect("R0 control: the newborn's package builds, sealed by its guardian as custodian", rc == 0 and pkg is not None and "sealed by fixother as custodian" in out, out)
        if opkg is None or pkg is None:
            return 1
        both = pins(tmp, "both", fixkin=fps["fixkin"], fixother=fps["fixother"])
        kin_only = pins(tmp, "kin-only", fixkin=fps["fixkin"])
        pot = Path(os.path.realpath(g))  # the pot's dir as pot-keys names it (realpath)
        opot = Path(os.path.realpath(go))

        # R5 the refusals, before any file is read
        for label, flags, words in (
            ("--keys pot without --pot", ("--keys", "pot"), ("--pot",)),
            ("--pot without --keys pot", ("--pot", str(go)), ("--keys pot",)),
            ("--expect-fp outside --keys pot", ("--keys", "published", "--expect-fp", fps["fixkin"]), ("--keys pot",)),
            ("--pins outside --keys pot --pot", ("--keys", "published", "--pins", str(both)), ("--pins",)),
            ("--pins beside --expect-fp", ("--keys", "pot", "--pot", str(go), "--expect-fp", fps["fixkin"], "--pins", str(both)), ("not both",)),
            ("an --expect-fp that is not 32 hex", ("--keys", "pot", "--pot", str(go), "--expect-fp", "abc"), ("32-hex",)),
            ("a --keys that is none of the four", ("--keys", "vault"), ("published, garden, pot or bundle",)),
        ):
            rc, out = vm(opkg, *flags)
            T.expect(f"R5 {label}: refused, naming it", rc == 1 and word(out) == "FAIL" and all(w in out for w in words), first_line(out))

        # R6 neither declared nor pinned; a wrong pin
        rc, out = vm(opkg, "--keys", "pot", "--pot", str(go))
        T.expect("R6 a pot neither declared nor pinned: pot-untrusted, both ways out named", rc == 1 and "[pot-untrusted]" in out and "lab-preview" in out and "--expect-fp" in out, first_line(out))
        rc, out = vm(opkg, "--keys", "pot", "--pot", str(go), "--expect-fp", fps["fixother"])
        T.expect("R6 a wrong pin: pin-mismatch, exit 1", rc == 1 and "pin-mismatch" in out, first_line(out))

        # R7 the newborn package: whose pin
        rc, out = vm(pkg, "--keys", "pot", "--pot", str(g), "--expect-fp", fps["fixkin"])
        T.expect("R7 the kin's own pin on the newborn package: pin-mismatch (the package is wholly the guardian's seal)", rc == 1 and "pin-mismatch" in out, first_line(out))
        rc, out = vm(pkg, "--keys", "pot", "--pot", str(g), "--pins", str(both))
        line = first_line(out)
        T.expect("R7 --pins with the guardian pinned under his slug: guardian-ok, exit 0", rc == 0 and word(out) == "guardian-ok", line)
        T.expect("R7 the line names the custodian, the owner, the full fingerprint, the pot and the pin", f"sealed by fixother as custodian for fixkin {fps['fixother']}" in line and f"keys pot {pot} (pinned)" in line, line)
        rc, out = vm(pkg, "--keys", "pot", "--pot", str(g), "--pins", str(kin_only))
        T.expect("R7 a pin file naming only the kin: pot-untrusted, no pin for the guardian", rc == 1 and "pot-untrusted" in out and "no pin for" in out and "fixother" in out, first_line(out))
        rc, out = vm(opkg, "--keys", "pot", "--pot", str(go), "--pins", str(both))
        line = first_line(out)
        T.expect("R7 the owner package under --pins: pot-ok, exit 0, the line naming the owner, the fingerprint, the pot and the pin", rc == 0 and word(out) == "pot-ok" and f"sealed by fixkin {fps['fixkin']}" in line and f"keys pot {opot} (pinned)" in line and "files match" in line, line)
        T.expect("R7 pot-ok never satisfies a matcher that wants ok (^ok)", not re.match(r"^ok\b", line) and not line.startswith("ok"), line)
        rc, out = vm(opkg, "--keys", "pot", "--pot", str(go), "--expect-fp", fps["fixkin"])
        T.expect("R7 the owner package under its own --expect-fp: pot-ok", rc == 0 and word(out) == "pot-ok", first_line(out))
        T.expect("R7 no kanji under a pot: the site did not answer, the registry's is a claim the verifier did not check", not re.search(r"[　-鿿]", out), first_line(out))
        T.expect("R7 the verifier's own header names the pot route and its word", "pot-ok" in VM.read_text("utf-8").split("import fs")[0] and "--keys pot" in VM.read_text("utf-8").split("import fs")[0], "the header before the imports")

        # R8 the registry against the key file; a path out of the pot
        km = X.fresh(go, tmp / "pot-km")
        roster_edit(km, "fixkin", fingerprint="ab" * 16, fp8="abababab")
        rc, out = vm(opkg, "--keys", "pot", "--pot", str(km), "--expect-fp", fps["fixkin"])
        T.expect("R8 the registry's fingerprint not the key file's: key-mismatch", rc == 1 and "key-mismatch" in out, first_line(out))
        po = X.fresh(go, tmp / "pot-path")
        outside = tmp / "outside"
        shutil.copytree(po / "agents" / "fixkin", outside)
        roster_edit(po, "fixkin", path="../outside")
        rc, out = vm(opkg, "--keys", "pot", "--pot", str(po), "--expect-fp", fps["fixkin"])
        T.expect("R8 a registry path that leaves the pot is not followed: the key in the pot's own agents/<name>/ counts", rc == 0 and word(out) == "pot-ok", first_line(out))
        shutil.rmtree(po / "agents" / "fixkin")
        rc, out = vm(opkg, "--keys", "pot", "--pot", str(po), "--expect-fp", fps["fixkin"])
        T.expect("R8 the same, and the key lies only out there: no key (unknown-signer)", rc == 1 and ("unknown-signer" in out or "no identity key" in out) and "inside the pot" in out, first_line(out))

        # R9 containment, both ways
        holds = X.fresh(go, tmp / "pot-holds")
        inner = holds / "pkgs" / "fixkin"
        shutil.copytree(opkg, inner)
        rc, out = vm(inner, "--keys", "pot", "--pot", str(holds), "--expect-fp", fps["fixkin"])
        T.expect("R9 a pot that contains the package: refused, its keys would be the package's own", rc == 1 and "contains this package" in out, first_line(out))
        withpot = X.copy_pkg(opkg, tmp / "pkg-with-pot")
        (withpot / "pot" / "agents").mkdir(parents=True)
        shutil.copy2(go / "agents" / "registry.json", withpot / "pot" / "agents" / "registry.json")
        rc, out = vm(withpot, "--keys", "pot", "--pot", str(withpot / "pot"), "--expect-fp", fps["fixkin"])
        T.expect("R9 a pot inside the package: refused, a registry inside the thing it vouches for", rc == 1 and "inside this package" in out and "differ from the sealed manifest" not in out, first_line(out))

        # R10 the word by name, in every matcher that reads the verifier
        wrong = []
        stub = N.stub_verifier(tmp, "pot-ok0", "pot-ok   integrity: fixkin x · 1 files match · keys pot /p (pinned)", 0)
        for nb in (False, True):
            if P._wake_check(opkg, "garden", go, script=stub, newborn=nb) is None:
                wrong.append(f"{'newborn' if nb else 'owner'} build accepted pot-ok")
        T.expect("R10 the builder's wake check refuses pot-ok for both build kinds", not wrong, "; ".join(wrong))
        gspec = importlib.util.spec_from_file_location("shintai_gate_pot", SHINTAI_GATE)
        GATE = importlib.util.module_from_spec(gspec)
        gspec.loader.exec_module(GATE)
        kept = (GATE.MANIFEST_VERIFIER, GATE.KEY_SOURCE, GATE.POT_DIR, GATE.POT_PIN, GATE.POT_PINS)
        verdicts = []
        try:
            GATE.KEY_SOURCE, GATE.POT_DIR, GATE.POT_PIN, GATE.POT_PINS = "pot", str(go), None, str(both)
            for name, said, rc_, where, want_ok in (
                ("owner-pot-ok", "pot-ok   integrity: fixkin stub · 1 files match", 0, opkg, True),
                ("owner-ok", "ok       integrity: fixkin stub · 1 files match", 0, opkg, False),
                ("owner-guardian-ok", "guardian-ok integrity: fixkin stub · 1 files match", 0, opkg, False),
                ("newborn-guardian-ok", "guardian-ok integrity: fixkin stub · 1 files match", 0, pkg, True),
                ("newborn-pot-ok", "pot-ok   integrity: fixkin stub · 1 files match", 0, pkg, False),
                ("owner-pot-ok-exit-1", "pot-ok   integrity: fixkin stub · 1 files match", 1, opkg, False),
            ):
                GATE.MANIFEST_VERIFIER = N.stub_verifier(tmp, "gate-pot-" + name, said, rc_)
                v = GATE._manifest_verdict(where)
                if (v == "ok") != want_ok:
                    verdicts.append(f"{name}: {v!r}")
            GATE.MANIFEST_VERIFIER = kept[0]
            v = GATE._manifest_verdict(opkg)
            if v != "ok":
                verdicts.append(f"real verifier, owner package, --pins: {v!r}")
            GATE.POT_DIR = str(g)
            v = GATE._manifest_verdict(pkg)
            if v != "ok":
                verdicts.append(f"real verifier, newborn package, --pins: {v!r}")
            GATE.POT_PINS, GATE.POT_PIN = None, fps["fixkin"]
            v = GATE._manifest_verdict(pkg)
            if v == "ok" or "pin-mismatch" not in v:
                verdicts.append(f"real verifier, newborn package, the kin's own --expect-fp: {v!r}")
        finally:
            GATE.MANIFEST_VERIFIER, GATE.KEY_SOURCE, GATE.POT_DIR, GATE.POT_PIN, GATE.POT_PINS = kept
        T.expect("R10 the shintai gate's manifest verdict under --keys pot: pot-ok for an owner's, guardian-ok for a newborn's, by name, on stubs and on the real verifier", not verdicts, "; ".join(verdicts))
        rc, out = T.run([sys.executable, str(SHINTAI_GATE), "--keys", "pot", "--pot", str(g), "--pins", str(both), str(g / "agents" / "fixkin")], g)
        T.expect("R10 the on-disk gate on the forming body, --keys pot --pins: POT-PASS (pinned), through the one lib", rc == 0 and "POT-PASS" in out and "(pinned)" in out, out)
        rc, out = T.run([sys.executable, str(SHINTAI_GATE), "--keys", "pot", "--pot", str(g), "--expect-fp", fps["fixkin"], str(g / "agents" / "fixkin")], g)
        T.expect("R10 the same with the kin's own --expect-fp: FAIL, pin-mismatch on every seal", rc != 0 and "pin-mismatch" in out, out)
        sk = g / "agents" / "fixkin" / "SKILL.md"
        rc, out = T.run(["node", str(T.SIGN), "verify-sidecar", "--file", str(sk), "--keys", "pot", "--pot", str(g), "--pins", str(both)], g)
        T.expect("R10 sign.mjs verify-sidecar --pins: pot-ok, the signer's own pin from the file", rc == 0 and word(out) == "pot-ok" and "keys: pot" in out, first_line(out))
        rc, out = T.run(["node", str(T.SIGN), "verify-sidecar", "--file", str(sk), "--keys", "pot", "--pot", str(g), "--pins", str(kin_only)], g)
        T.expect("R10 sign.mjs verify-sidecar --pins naming only the kin on the guardian's seal: pot-untrusted, no pin for fixother", rc == 1 and "pot-untrusted" in out and "no pin for" in out and "fixother" in out, out)
        rc, out = T.run(["node", str(T.SIGN), "verify-sidecar", "--file", str(sk), "--keys", "pot", "--pot", str(g), "--pins", str(both), "--expect-fp", fps["fixother"]], g)
        T.expect("R10 sign.mjs verify-sidecar: --pins beside --expect-fp is refused (exit 2)", rc == 2 and "not both" in out, out)

        # R11 a declared rehearsal
        lab = X.fresh(go, tmp / "pot-lab")
        (lab / "garden.json").write_text(json.dumps({"garden": "01FIXTURE0000000000000000", "lab-preview": True}))
        rc, out = vm(opkg, "--keys", "pot", "--pot", str(lab))
        T.expect("R11 a lab-preview pot, no pin: pot-ok … (lab-preview), exit 0", rc == 0 and word(out) == "pot-ok" and "(lab-preview)" in first_line(out), first_line(out))
        T.expect("R11 … and no softening line for a seal whose custody needs none", "software-fallback accepted" not in out, out)
        soft_root = tmp / "soft-root"  # a seal root ABOVE the package (a bare roster marker), so the re-seal names its address and the package walks clean
        (soft_root / "agents").mkdir(parents=True)
        (soft_root / "agents" / "registry.json").write_text('{"agents": []}\n')
        soft = X.copy_pkg(opkg, soft_root / "fixkin")
        rc, o = T.run(["node", str(T.SIGN), "sign-sidecar", "--agent-salt", T.KIN["fixkin"], "--file", str(soft / "MANIFEST.json"), "--as", "fixkin", "--role", "owner", "--custody", "software-fallback"], go)
        T.expect("R11 a software-fallback seal on the manifest can be made for the row (the gate's test mode)", rc == 0, o)
        if rc == 0:
            rc, out = vm(soft, "--keys", "pot", "--pot", str(lab))
            T.expect("R11 the softened seal under the rehearsal: pot-ok, and the softening line printed", rc == 0 and word(out) == "pot-ok" and "pot-ok (lab-preview: custody software-fallback accepted)" in out, out)
            rc, out = vm(soft, "--keys", "pot", "--pot", str(go), "--expect-fp", fps["fixkin"])
            T.expect("R11 the same seal under a pot that is only pinned: custody-refused (the policy is core's, not the pot's)", rc == 1 and "custody-refused" in out, first_line(out))

        # R12 the pot's registry decides a custodian manifest
        act = X.fresh(g, tmp / "pot-active")
        roster_edit(act, "fixkin", status="active")
        rc, out = vm(pkg, "--keys", "pot", "--pot", str(act), "--pins", str(both))
        T.expect("R12 a custodian manifest for an owner the pot says is active: refused, not forming", rc == 1 and "not forming" in out, first_line(out))
        ng = X.fresh(g, tmp / "pot-noguard")
        roster_edit(ng, "fixother", type=None)
        rc, out = vm(pkg, "--keys", "pot", "--pot", str(ng), "--pins", str(both))
        T.expect("R12 a custodian the pot does not type guardian: refused, named", rc == 1 and "guardian" in out and "fixother" in out, first_line(out))

        # G the greeting, end to end, on the real verifier
        rc, out = greet(FILL, go, opkg / "MANIFEST.json", tmp / "g-owner.html", "--keys", "pot", "--pot", str(go), "--pins", str(both))
        T.expect("G fill-greeting.py --keys pot --pins on the owner package: quiet, the summary naming the pot and the pin", rc == 0 and "silent: every check that ran passed" in out and "keys pot" in out and "(pinned)" in out, out)
        rc, out = greet(FILL, g, pkg / "MANIFEST.json", tmp / "g-newborn.html", "--keys", "pot", "--pot", str(g), "--pins", str(both))
        T.expect("G fill-greeting.py on the newborn's package: held, the plain line in the guardian's roster name, no amber", rc == 0 and "held:" in out and "My body is held by fixother as custodian" in out and "LOUD" not in out, out)
        rc, out = greet(CARD, go, opkg / "MANIFEST.json", tmp / "-", "--keys", "pot", "--pot", str(go), "--pins", str(both))
        T.expect("G text-card.py --keys pot --pins on the owner package: quiet", rc == 0 and "▲" not in out, out)
        rc, out = greet(CARD, g, pkg / "MANIFEST.json", tmp / "-", "--keys", "pot", "--pot", str(g), "--pins", str(both))
        T.expect("G text-card.py on the newborn's package: held, the plain line, no amber", rc == 0 and "▲" not in out and "My body is held by fixother as custodian" in out, out)
        rc, out = greet(FILL, go, opkg / "MANIFEST.json", tmp / "g-refused.html", "--keys", "pot")
        T.expect("G fill-greeting.py --keys pot without --pot: refused (exit 2), before any file is read", rc == 2 and "--pot" in out and not (tmp / "g-refused.html").exists(), out)
        rc, out = greet(FILL, go, opkg / "MANIFEST.json", tmp / "g-untrusted.html", "--keys", "pot", "--pot", str(go))
        T.expect("G fill-greeting.py on a pot neither declared nor pinned: the full fingerprint failed, loud, the verifier's words", rc == 0 and "LOUD" in out and "pot-untrusted" in out, out)

        # M each guard watched to fail
        real = VM.read_text("utf-8")
        if "'pot-ok  '" in real:
            m1 = N.staged_verifier(tmp, "m1", real.replace("'pot-ok  '", "'ok      '", 1))
            rc, out = vm(opkg, "--keys", "pot", "--pot", str(go), "--pins", str(both), script=m1)
            T.expect("M1 a verifier whose word for a pot is ok: R7 goes red (the word is the guard)", rc == 0 and word(out) == "ok", first_line(out))
        else:
            T.expect("M1 the verifier holds the word as the mutant names it ('pot-ok  ')", False, "anchor missing")
        anchor2 = "if (potHoldsPkg || pkgHoldsPot)"
        if anchor2 in real:
            m2 = N.staged_verifier(tmp, "m2", real.replace(anchor2, "if (false)", 1))
            rc, out = vm(inner, "--keys", "pot", "--pot", str(holds), "--expect-fp", fps["fixkin"], script=m2)
            T.expect("M2 a verifier without the containment refusal verifies the package against the pot that holds it: R9 goes red", rc == 0 and word(out) == "pot-ok", first_line(out))
        else:
            T.expect("M2 the verifier holds the containment refusal as the mutant names it", False, anchor2)
        anchor3 = "if (pot.pin && fingerprint !== pot.pin)"
        if anchor3 in (T.SIGN.parent.parent / "lib" / "pot-keys.mjs").read_text("utf-8"):
            m3 = staged_lib_mutant(tmp, "m3", "lib/pot-keys.mjs", anchor3, "if (false)")
            rc, out = vm(opkg, "--keys", "pot", "--pot", str(go), "--expect-fp", fps["fixother"], script=m3)
            T.expect("M3 a lib whose pin check is off passes a wrong pin: R6 goes red", rc == 0 and word(out) == "pot-ok", first_line(out))
        else:
            T.expect("M3 the lib holds the pin check as the mutant names it", False, anchor3)
        anchor4 = "if (a.keys === 'pot' && !a.pot)"
        if anchor4 in real:
            m4 = N.staged_verifier(tmp, "m4", real.replace(anchor4, "if (false)", 1))
            rc, out = vm(opkg, "--keys", "pot", script=m4)
            T.expect("M4 a verifier without the --keys pot needs --pot refusal does not name --pot: R5 goes red", not (rc == 1 and word(out) == "FAIL" and "--pot" in out), first_line(out))
        else:
            T.expect("M4 the verifier holds the refusal as the mutant names it", False, anchor4)

    passed = sum(1 for _, ok, _ in T.RESULTS if ok)
    print(f"\n{passed} of {len(T.RESULTS)} expectations hold")
    return 0 if passed == len(T.RESULTS) else 1


if __name__ == "__main__":
    sys.exit(main())
