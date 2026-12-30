#!/usr/bin/env python3
# ---
# id: 01M5Y2A67CMJJCB8P9VCZWD0BQ
# title: test_newborn.py — the word guardian-ok, watched red first
# type: script
# tended-by: baisai
# created: 2026-10-27
# updated: 2026-10-27
# ---
"""test_newborn.py: a newborn's first package says `guardian-ok`, and nothing that wants `ok` takes it.

The rule (AGENTS.md, Every kin, the second named exception; the gardener, 2026-10-24): a forming kin's first body is
sealed by the garden's guardian as custodian, never in the kin's name, until the kin re-seals it as owner at their first
waking. The word (the gardener, 2026-10-25, through Tasai: one plain line until the owner re-seal; Mori-shin's read of
2026-10-26, B): the verifier's first word for such a package is `guardian-ok`, printed only where the guardianship was
checked, so the debt is visible to every `^ok` matcher and not only to a reader. Every row here was watched red before
the word was built (Mori-shin's rows 1 to 4, 10 and 13 of 2026-10-26; the pot route, rows 5 to 9, 11, 12 and 14, is
item 2 and not here).

On test_package.py's planted garden and test_text_only.py's newborn helper (fixture keys through the gate's test mode;
nothing real is sealed, nothing in the live tree is read for keys):

  N0  control: fixkin forming, fixother the roster's guardian, every file of fixkin's body sealed by fixother as
      custodian, fixkin's SKILL.md opening with the NEWBORN integrity line (`--write-integrity-line --newborn`), the
      list naming "newborn": "fixother": the coded package builds, gates PASS, sealed by fixother as custodian
  N1  the shipped verify-manifest.mjs, --keys garden (the roster at hand): the first word is `guardian-ok`, exit 0,
      the line names the custodian, the owner, the full fingerprint and the key source; it never satisfies `^ok`
  N1b the builder's _wake_check per build kind, on stub verifiers: a newborn build takes `guardian-ok` alone, an owner
      build `ok` alone; `pot-ok`, FAIL and UNSEALED satisfy neither
  N1c the builder's own wake check on a verifier that answers `ok` for a custodian manifest (core's verifier mutated,
      restored after): the newborn build is REFUSED, "own integrity check says: ok"
  N2  --keys published on the newborn package: refused before any key is asked, naming the way (the roster at hand,
      `--keys garden`; or the site's answer naming the signer's kind). Mori-shin's should 7 of 10-26, a must because
      the word claims a checked guardian
  N3  the skill gate --packaged --keys garden on the newborn package: PASS, P4 taking `guardian-ok` by name; the same
      package with a stub verifier answering `ok`: P4 FAIL; an owner package with a stub answering `guardian-ok`: P4
      FAIL; the shintai gate's manifest verdict likewise, on stubs
  N4  an owner build's integrity line never names `guardian-ok`, a newborn build's does: the packaged lines; a
      newborn build whose source carries the plain line is refused, naming --newborn; an owner build whose source
      carries the newborn line is refused, naming the plain line back; --write-integrity-line writes each and
      replaces the other; --newborn beside --text-only is refused; P1 holds the line to the manifest's kind
  N10 a `newborn` build with one file sealed in the kin's own name, as owner and as custodian: refused, the file named,
      the rule named (tonight's builder shipped it, gates PASS: Mori-shin's N10)
  1g  check-shintai-conformance.py on the forming body on disk: its WARN says the builder ships these files only as a
      newborn's first body, and no longer "refuses to ship them" (false since 2.13.0)
  M   each guard watched to fail: the word in the verifier, the published refusal, the newborn-line rule and the N10
      refusal in the builder, P4 in the skill gate: a copy with the guard removed turns its row green

  BONSAI_GATE_TEST_MASTER_SALT=<throwaway> BONSAI_GATE_BIN=<the gate> python3 -B test_newborn.py
"""

from __future__ import annotations

import importlib.util
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("bonsai_test_text_only", HERE / "test_text_only.py")
X = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(X)
T = X.T  # test_package.py's harness, the one instance (its LEAVE is set once, below)
P = T.P  # the builder under test
PKG = HERE / "package.py"
VM = HERE / "verify-manifest.mjs"
SHINTAI_GATE = T.CORE / "tools" / "check-shintai-conformance.py"
SKILL_GATE = T.SKILL_GATE
NEWBORN_LINE = getattr(P, "NEWBORN_INTEGRITY_LINE", None)


def first_line(out: str) -> str:
    return (out.strip().splitlines() or ["(no output)"])[0]


def word(out: str) -> str:
    return first_line(out).split()[0] if first_line(out).strip() else ""


def stub_verifier(tmp: Path, name: str, line: str, rc: int = 0) -> Path:
    """A verifier that answers one line and exits as told: what a matcher sees, with nothing checked."""
    d = tmp / "stubs"
    d.mkdir(exist_ok=True)
    p = d / f"{name}.mjs"
    p.write_text(f"console.log({json.dumps(line)});\nprocess.exit({rc});\n", encoding="utf-8")
    return p


def with_stub(pkg: Path, into: Path, line: str, rc: int = 0) -> Path:
    """A copy of a built package whose own scripts/integrity/verify-manifest.mjs answers one line (P4 reads it)."""
    c = X.copy_pkg(pkg, into)
    (c / "scripts" / "integrity" / "verify-manifest.mjs").write_text(
        f"console.log({json.dumps(line)});\nprocess.exit({rc});\n", encoding="utf-8"
    )
    return c


def staged_verifier(tmp: Path, name: str, text: str) -> Path:
    """Core's verifier with its text replaced, set beside core's signer as the package lays it out, so a mutant runs
    against a package from outside it (the package's own bytes stay as sealed)."""
    d = tmp / "verifiers" / name
    d.mkdir(parents=True)
    (d / "verify-manifest.mjs").write_text(text, encoding="utf-8")
    (d / "bonsai-garden-sign").symlink_to(T.SIGN.parent.parent, target_is_directory=True)
    return d / "verify-manifest.mjs"


def write_line(g: Path, *flags: str) -> tuple[int, str]:
    return T.run([sys.executable, str(PKG), "--write-integrity-line", str(g / "agents" / "fixkin" / "SKILL.md"), *flags])


def body_line(skill: Path) -> str:
    text = skill.read_text("utf-8")
    body, stamp = P.split_skill(text)
    return body.partition("\n")[0]


def gate_mutant(name: str, old: str, new: str) -> Path:
    """A hidden copy of the skill gate beside the real one (it finds core by its own location)."""
    return T.mutant(SKILL_GATE, SKILL_GATE.with_name(f".mutant-newborn-{name}-{os.getpid()}.py"), old, new)


def main() -> int:
    bad = T.premises()
    for b in bad:
        print(f"FAIL  premise: {b}")
    if bad:
        return 1
    if not T.TEST_MODE:
        print("SKIP  test_newborn.py: the gate's test mode is not set (BONSAI_GATE_TEST_MASTER_SALT, BONSAI_GATE_BIN); nothing was checked")
        return T.NOT_RUN
    with tempfile.TemporaryDirectory(prefix="bonsai-newborn-test-") as t:
        tmp = Path(t)
        why = T.custody_ready(tmp)
        if why:
            print(f"SKIP  test_newborn.py: {why}; nothing was checked (skipped, not passed)")
            return T.NOT_RUN
        if not P.is_release(T.CORE):
            own = tmp / "leave-out-own.txt"
            own.write_text(Path(os.path.relpath(HERE / "test_package.py", T.CORE)).as_posix() + "\n", encoding="utf-8")
            T.LEAVE = ("--leave-out", str(own))
        T.expect("N4 the builder knows a newborn's integrity line (NEWBORN_INTEGRITY_LINE), naming guardian-ok", bool(NEWBORN_LINE) and "guardian-ok" in NEWBORN_LINE, repr(NEWBORN_LINE)[:200])
        base = T.plant(tmp)
        reg = json.loads((base / "agents" / "registry.json").read_text())
        fps = {a["slug"]: a["fingerprint"] for a in reg["agents"]}
        coded = [{"kind": "body", "slug": "fixkin", "root": "f", "newborn": "fixother"}]

        # N0 control: the newborn's coded body, SKILL.md opening with the newborn's own line
        g = X.fresh(base, tmp / "g0")
        rc, out = write_line(g, "--newborn")
        T.expect("N4 --write-integrity-line --newborn writes the newborn's line into the source", rc == 0 and ("written" in out or "replaced" in out), out)
        T.expect("N4 … and the source now opens with it", body_line(g / "agents" / "fixkin" / "SKILL.md") == NEWBORN_LINE, body_line(g / "agents" / "fixkin" / "SKILL.md")[:120])
        X.newborn(g)  # fixother typed guardian, fixkin forming, every file sealed by fixother as custodian, committed
        T.list_(g, "coded.json", "roll.md", coded)
        rc, out = T.build(g, "coded.json")
        T.expect(
            "N0 control: the newborn's coded package builds, gates PASS, sealed by its guardian as custodian",
            rc == 0 and "gates PASS" in out and "sealed by fixother as custodian" in out,
            out,
        )
        zipf = g / "out" / "fixkin.zip"
        pkg = T.extract(zipf, tmp / "n0") if zipf.is_file() else None
        if pkg is None:
            T.expect("N0 the package is there (the rows below need it)", False, out)
            return 1
        man = json.loads((pkg / "MANIFEST.json").read_text())
        T.expect("N0 the manifest names the custodian, the owner unchanged", man.get("custodian") == "fixother" and man.get("owner") == "fixkin", json.dumps({k: man.get(k) for k in ("custodian", "owner")}))

        # N1 the word, where the roster is at hand
        rc, out = T.wake(pkg, g)
        line = first_line(out)
        T.expect("N1 verify-manifest.mjs --keys garden: the first word is guardian-ok, exit 0", rc == 0 and word(out) == "guardian-ok", line)
        T.expect(
            "N1 the line names the custodian, the owner, the full fingerprint and the key source",
            f"sealed by fixother as custodian for fixkin {fps['fixother']}" in line and "keys garden" in line and "files match" in line,
            line,
        )
        T.expect("N1 guardian-ok never satisfies a matcher that wants ok (^ok)", not re.match(r"^ok\b", line) and not line.startswith("ok"), line)
        T.expect("N1 the verifier's own header names the word", "guardian-ok" in VM.read_text("utf-8").split("import fs")[0], "the header before the imports")

        # N1b _wake_check per build kind, on stubs: each word accepted only by name, never by prefix
        matrix = (
            ("ok       integrity: fixkin x · 1 files match", 0, True, False),
            ("guardian-ok integrity: fixkin x · 1 files match", 0, False, True),
            ("pot-ok   integrity: fixkin x · 1 files match", 0, False, False),
            ("garden-ok integrity: fixkin x · 1 files match", 0, False, False),  # the package's own list under the pin (0.9.4): held, by name
            ("okay     integrity: fixkin x", 0, False, False),
            ("guardian-okay integrity: fixkin x", 0, False, False),
            ("FAIL     integrity: fixkin x", 1, False, False),
            ("UNSEALED integrity: fixkin x · 1 files match", 1, False, False),
            ("guardian-ok integrity: fixkin x · 1 files match", 1, False, False),
        )
        wrong = []
        for said, rc_, owner_ok, newborn_ok in matrix:
            stub = stub_verifier(tmp, re.sub(r"\W+", "-", said[:24]) + str(rc_), said, rc_)
            for nb, want in ((False, owner_ok), (True, newborn_ok)):
                try:
                    r = P._wake_check(pkg, "garden", g, script=stub, newborn=nb)
                except TypeError as e:
                    wrong.append(f"_wake_check takes no newborn ({e})")
                    break
                if (r is None) != want:
                    wrong.append(f"{'newborn' if nb else 'owner'} build on {said.split()[0]!r} exit {rc_}: {'accepted' if r is None else 'refused'}, {'accepted' if want else 'refused'} expected")
        T.expect("N1b _wake_check: a newborn build takes guardian-ok alone, an owner build ok alone, each by name", not wrong, "; ".join(wrong))

        # N2 the published keys: a custodian manifest is refused before any key is asked, the way named
        vm = pkg / "scripts" / "integrity" / "verify-manifest.mjs"
        rc, out = T.run(["node", str(vm), "--dir", str(pkg), "--keys", "published"])
        T.expect(
            "N2 --keys published on a custodian manifest: refused, naming the roster at hand (--keys garden) and the site's kind",
            rc == 1 and word(out) == "FAIL" and "--keys garden" in out and "kind" in out and "do not vouch" not in out,
            out,
        )

        # N3 the gates: P4 by name
        rc, out = T.run([sys.executable, str(SKILL_GATE), "--packaged", str(pkg), "--keys", "garden", "--garden", str(g)], g)
        T.expect("N3 the skill gate on the newborn package, --keys garden: PASS (P4 takes guardian-ok by name)", rc == 0 and "P4" not in out, out)
        c_ok = with_stub(pkg, tmp / "n3-ok", "ok       integrity: fixkin stub · 1 files match")
        rc, out = T.run([sys.executable, str(SKILL_GATE), "--packaged", str(c_ok), "--keys", "garden", "--garden", str(g)], g)
        T.expect("N3 a custodian manifest whose own check answers ok: P4 FAIL, guardian-ok expected", rc != 0 and "P4" in out and "guardian-ok" in out, out)
        c_pot = with_stub(pkg, tmp / "n3-pot", "pot-ok   integrity: fixkin stub · 1 files match")
        rc, out = T.run([sys.executable, str(SKILL_GATE), "--packaged", str(c_pot), "--keys", "garden", "--garden", str(g)], g)
        T.expect("N3 a custodian manifest whose own check answers pot-ok: P4 FAIL", rc != 0 and "P4" in out, out)

        # the owner control: fixkin active, owner-sealed, the plain line (the planted garden as it is)
        go = X.fresh(base, tmp / "go")
        T.list_(go, "coded.json", "roll.md", [{"kind": "body", "slug": "fixkin", "root": "f"}])
        rc, out = T.build(go, "coded.json")
        zipo = go / "out" / "fixkin.zip"
        opkg = T.extract(zipo, tmp / "owner") if zipo.is_file() else None
        T.expect("N4 control: fixkin's owner-sealed coded package builds", rc == 0 and opkg is not None, out)
        if opkg is not None:
            rc, out = T.wake(opkg, go)
            T.expect("N4 an owner package's own check still answers ok, the word unchanged", rc == 0 and word(out) == "ok", first_line(out))
            o_g = with_stub(opkg, tmp / "n3-owner-g", "guardian-ok integrity: fixkin stub · 1 files match")
            rc, out = T.run([sys.executable, str(SKILL_GATE), "--packaged", str(o_g), "--keys", "garden", "--garden", str(go)], go)
            T.expect("N3 an owner manifest whose own check answers guardian-ok: P4 FAIL, ok expected", rc != 0 and "P4" in out, out)
            T.expect("N4 the owner package's line after the stamp is the plain line, naming no guardian-ok", body_line(opkg / "SKILL.md") == P.INTEGRITY_LINE and "guardian-ok" not in body_line(opkg / "SKILL.md"), body_line(opkg / "SKILL.md")[:100])
        T.expect("N4 the newborn package's line after the stamp is the newborn's line, naming guardian-ok", body_line(pkg / "SKILL.md") == NEWBORN_LINE and "guardian-ok" in body_line(pkg / "SKILL.md"), body_line(pkg / "SKILL.md")[:100])

        # N3 the shintai gate's manifest verdict on an installed body, by name (stubs in place of core's verifier)
        gspec = importlib.util.spec_from_file_location("shintai_gate", SHINTAI_GATE)
        GATE = importlib.util.module_from_spec(gspec)
        gspec.loader.exec_module(GATE)
        kept = GATE.MANIFEST_VERIFIER
        verdicts = []
        try:
            for name, said, rc_, where, want_ok in (
                ("newborn-guardian-ok", "guardian-ok integrity: fixkin stub · 1 files match", 0, pkg, True),
                ("newborn-ok", "ok       integrity: fixkin stub · 1 files match", 0, pkg, False),
                ("newborn-pot-ok", "pot-ok   integrity: fixkin stub · 1 files match", 0, pkg, False),
                ("owner-ok", "ok       integrity: fixkin stub · 1 files match", 0, opkg or pkg, opkg is not None),
                ("owner-guardian-ok", "guardian-ok integrity: fixkin stub · 1 files match", 0, opkg or pkg, False),
                ("newborn-guardian-ok-exit-1", "guardian-ok integrity: fixkin stub · 1 files match", 1, pkg, False),
            ):
                GATE.MANIFEST_VERIFIER = stub_verifier(tmp, "gate-" + name, said, rc_)
                v = GATE._manifest_verdict(where)
                if (v == "ok") != want_ok:
                    verdicts.append(f"{name}: {v!r}")
        finally:
            GATE.MANIFEST_VERIFIER = kept
        T.expect("N3 the shintai gate's manifest verdict: guardian-ok for a custodian manifest, ok for an owner's, each by name", not verdicts, "; ".join(verdicts))

        # N4 the line per build kind, refused the other way round, and written back
        g4 = X.fresh(base, tmp / "g4")
        X.newborn(g4)  # the plain line, every file custodian-sealed
        T.list_(g4, "coded.json", "roll.md", coded)
        rc, out = T.build(g4, "coded.json")
        T.expect("N4 a newborn build whose source carries the plain line: refused, naming --newborn", rc != 0 and "REFUSED" in out and "--newborn" in out, out)
        g4o = X.fresh(base, tmp / "g4o")
        rc, out = write_line(g4o, "--newborn")
        T.reseal(g4o, "fixkin")
        T.commit(g4o)
        T.list_(g4o, "coded.json", "roll.md", [{"kind": "body", "slug": "fixkin", "root": "f"}])
        rc, out = T.build(g4o, "coded.json")
        T.expect("N4 an owner build whose source carries the newborn line: refused, naming the plain line back", rc != 0 and "REFUSED" in out and "plain line" in out, out)
        rc, out = write_line(g4o)
        T.expect("N4 --write-integrity-line writes the plain line back over the newborn's", rc == 0 and "replaced" in out and body_line(g4o / "agents" / "fixkin" / "SKILL.md") == P.INTEGRITY_LINE, out)
        rc, out = write_line(g4o, "--newborn", "--text-only")
        T.expect("N4 --newborn beside --text-only is refused (a text-only recipe names the role itself)", rc != 0 and body_line(g4o / "agents" / "fixkin" / "SKILL.md") == P.INTEGRITY_LINE, out)
        # P1 holds the line to the manifest's kind: a custodian manifest with the plain line, an owner's with the newborn's
        c_plain = X.copy_pkg(pkg, tmp / "n4-plain")
        sk = c_plain / "SKILL.md"
        sk.write_text(sk.read_text("utf-8").replace(NEWBORN_LINE or P.INTEGRITY_LINE, P.INTEGRITY_LINE, 1), "utf-8")
        rc, out = T.run([sys.executable, str(SKILL_GATE), "--packaged", str(c_plain), "--keys", "garden", "--garden", str(g)], g)
        T.expect("N4 P1: a custodian manifest under the plain line is a finding, named", rc != 0 and re.search(r"P1 .*newborn", out) is not None, out)
        if opkg is not None and NEWBORN_LINE:
            o_nb = X.copy_pkg(opkg, tmp / "n4-nb")
            sk = o_nb / "SKILL.md"
            sk.write_text(sk.read_text("utf-8").replace(P.INTEGRITY_LINE, NEWBORN_LINE, 1), "utf-8")
            rc, out = T.run([sys.executable, str(SKILL_GATE), "--packaged", str(o_nb), "--keys", "garden", "--garden", str(go)], go)
            T.expect("N4 P1: an owner manifest under the newborn's line is a finding, named", rc != 0 and re.search(r"P1 .*newborn", out) is not None, out)

        # N10 a seal in the kin's name before the waking
        for role in ("owner", "custodian"):
            g10 = X.fresh(base, tmp / f"g10-{role}")
            write_line(g10, "--newborn")
            X.newborn(g10)
            f = g10 / "agents" / "fixkin" / "assets" / "intro.md"
            rc, o = T.run(["node", str(T.SIGN), "sign-sidecar", "--agent-salt", T.KIN["fixkin"], "--file", str(f), "--as", "fixkin", "--role", role], g10)
            assert rc == 0, o
            T.commit(g10)
            T.list_(g10, "coded.json", "roll.md", coded)
            rc, out = T.build(g10, "coded.json")
            T.expect(
                f"N10 a newborn build with intro.md sealed by the kin as {role}: refused, the file and the rule named",
                rc != 0 and "REFUSED" in out and "intro.md" in out and "kin's name" in out and "gates PASS" not in out,
                out,
            )

        # 1g the on-disk gate's words on a forming body
        rc, out = T.run([sys.executable, str(SHINTAI_GATE), "--keys", "garden", str(g / "agents" / "fixkin")], g)
        T.expect(
            "1g the conformance WARN on a forming body says the builder ships these only as a newborn's first body, never that it refuses them",
            "refuses to ship them" not in out and re.search(r"WARN owner seals:.*newborn", out) is not None,
            "\n".join(ln for ln in out.splitlines() if "owner seals" in ln) or out,
        )

        # M each guard watched to fail
        real = VM.read_text("utf-8")
        m1 = staged_verifier(tmp, "m1", real.replace("'guardian-ok'", "'ok      '", 1)) if "'guardian-ok'" in real else None
        if m1 is not None:
            rc, out = T.wake(pkg, g, m1)
            T.expect("M1 a verifier whose word for a custodian manifest is ok: N1 goes red (the word is the guard)", rc == 0 and word(out) == "ok", first_line(out))
        else:
            T.expect("M1 the verifier holds the word as the mutant names it ('guardian-ok')", False, "anchor missing")
        anchor2 = "if (custodian && a.keys === 'published')"
        if anchor2 in real:
            m2 = staged_verifier(tmp, "m2", real.replace(anchor2, "if (false)", 1))
            rc, out = T.run(["node", str(m2), "--dir", str(pkg), "--keys", "published"])
            T.expect("M2 a verifier without the published refusal asks the keys and fails on them instead: N2 goes red", rc == 1 and "--keys garden" not in out, first_line(out))
        else:
            T.expect("M2 the verifier holds the published refusal as the mutant names it", False, anchor2)
        # N1c the builder's own wake check refuses a verifier that answers ok for a custodian manifest (core's verifier
        # mutated in place, as test_package.py's M7 does in its clone, restored after)
        try:
            VM.write_text(real.replace("'guardian-ok'", "'ok      '", 1), encoding="utf-8")
            g1c = X.fresh(base, tmp / "g1c")
            write_line(g1c, "--newborn")
            X.newborn(g1c)
            T.list_(g1c, "coded.json", "roll.md", coded)
            rc, out = T.build(g1c, "coded.json")
        finally:
            VM.write_text(real, encoding="utf-8")
        T.expect("N1c a verifier answering ok for a custodian manifest: the builder's own wake check refuses the newborn build", rc != 0 and "REFUSED" in out and "own integrity check says: ok" in out, out)
        T.expect("N1c core's verifier is restored byte for byte", VM.read_text("utf-8") == real, "")
        # the builder's two guards
        anchor_n10 = "in the kin's name"
        src = PKG.read_text("utf-8")
        if anchor_n10 in src and "kin_sealed" in src:
            mp = T.mutant(PKG, PKG.with_name(f".mutant-newborn-n10-{os.getpid()}.py"), "        if kin_sealed:\n", "        if False:\n")
            try:
                g10m = X.fresh(base, tmp / "g10m")
                write_line(g10m, "--newborn")
                X.newborn(g10m)
                f = g10m / "agents" / "fixkin" / "assets" / "intro.md"
                rc, o = T.run(["node", str(T.SIGN), "sign-sidecar", "--agent-salt", T.KIN["fixkin"], "--file", str(f), "--as", "fixkin", "--role", "owner"], g10m)
                T.commit(g10m)
                T.list_(g10m, "coded.json", "roll.md", coded)
                rc, out = T.build(g10m, "coded.json", pkg=mp)
            finally:
                mp.unlink()
            T.expect("M3 a builder without the N10 refusal ships the mixed body, gates PASS: N10 goes red", rc == 0 and "gates PASS" in out, out)
        else:
            T.expect("M3 the builder holds the N10 refusal as the mutant names it (kin_sealed)", False, "anchor missing")
        # the newborn-line rule is held twice, by the builder and by the skill gate's P1 cross-check, so each is watched
        # with the other off beside it (the form of a guard two checks cover)
        anchor_line = "want_line = NEWBORN_INTEGRITY_LINE if"
        gate_src = SKILL_GATE.read_text("utf-8")
        anchor_p1 = "    if not text_only and custodian != newborn_line:\n"
        if anchor_line in src and anchor_p1 in gate_src:
            mp = T.mutant(PKG, PKG.with_name(f".mutant-newborn-line-{os.getpid()}.py"), anchor_line, "want_line = INTEGRITY_LINE if")
            mg = gate_mutant("p1", anchor_p1, "    if False:\n")
            try:
                g4m = X.fresh(base, tmp / "g4m")
                X.newborn(g4m)
                T.list_(g4m, "coded.json", "roll.md", coded)
                rc, out = T.build(g4m, "coded.json", pkg=mp)
                T.expect("M4a a builder that takes the plain line for a newborn build: the skill gate's P1 still refuses the package (the second check holds alone)", rc != 0 and "P1" in out and "newborn" in out, out)
                T.mutant(mp, mp, 'SKILL_GATE = CORE / "tools" / "check-skill-conformance.py"', f"SKILL_GATE = Path({str(mg)!r})")
                g4n = X.fresh(base, tmp / "g4n")
                X.newborn(g4n)
                T.list_(g4n, "coded.json", "roll.md", coded)
                rc, out = T.build(g4n, "coded.json", pkg=mp)
            finally:
                mp.unlink()
                mg.unlink()
            T.expect("M4b the same builder with P1's cross-check off beside it ships the package, gates PASS: N4 goes red (both guards watched)", rc == 0 and "gates PASS" in out, out)
        else:
            T.expect("M4 the builder and the gate hold the newborn-line rule as the mutants name it", False, f"{anchor_line in src} {anchor_p1 in gate_src}")
        anchor_p4 = 'want = "guardian-ok" if "custodian" in man else "ok"'
        if anchor_p4 in gate_src:
            mg = gate_mutant("p4", anchor_p4, 'want = line.split()[0] if line.split() else "ok"')
            try:
                rc, out = T.run([sys.executable, str(mg), "--packaged", str(c_ok), "--keys", "garden", "--garden", str(g)], g)
            finally:
                mg.unlink()
            T.expect("M5 a skill gate whose P4 takes whatever word came passes the ok-for-custodian stub: N3 goes red", rc == 0, out)
        else:
            T.expect("M5 the skill gate holds P4's expected word as the mutant names it", False, anchor_p4)

    passed = sum(1 for _, ok, _ in T.RESULTS if ok)
    print(f"\n{passed} of {len(T.RESULTS)} expectations hold")
    return 0 if passed == len(T.RESULTS) else 1


if __name__ == "__main__":
    sys.exit(main())
