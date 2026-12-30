#!/usr/bin/env python3
# ---
# id: 01M645EA32ETE7P7G13CQDJZEX
# title: test_shipped_key.py — a package that checks itself offline against the key it carries, watched to fail
# type: script
# tended-by: baisai
# created: 2026-10-29
# updated: 2026-10-30
# ---
"""Negative tests for package.py's `"key": "shipped"` (core-plugin 2.23.0), on test_package.py's planted garden and
test_text_only.py's helpers. The gardener, 2026-10-29, after the auto mode classifier kept refusing the wake check of a
stranger's room and Raven's review for Jack found the download adds revocation and no authenticity (the fingerprint pinned on
the page already fixes the key, and the key already ships): go offline, check against the key the package carries.

(This file was test_shipped_face.py until the same day. Its F section, the card carrying its face as base64 behind a guard,
went with the option: the card is typed into the widget tool again and 3,560 re-typed characters slipped. The card's own
tests are test_card_allowlist.py.)

  K0  `"key": "shipped"` builds: two blocks, no download, no by-hand route, no block 3, no `given-ok`, no address in
      block 2 but the page's one verify link; the package carries the signer's `.bin` and no `.hex`
  K1  (2.24.0: the check is a script now; test_check_script.py S0 runs it as a room does, offline, and reads the promise *it makes no request*
      three ways: its tree, a run under a hook that refuses any request out, a run behind a proxy that counts; M plant watches each go red)
  K2  the builder refuses what is not one key: a shipped `.bin` that is not the pinned key (another kin's, sealed and
      committed), none at all, a `key-url` beside the setting, a value it does not know, the setting on a coded body,
      a newborn's package, SKILL.md still naming the download (`given-ok`, block 3), and the withdrawn `face` setting
  K3  (2.24.0: retired; test_check_script.py S1 holds the script to a changed byte, an extra file, a dropped seal, a link, the
      script itself, and a key file whose bytes were changed, which stops at check 1. It did not hold a key that is another's with
      the manifest and the seal made to agree, which only check 2's comparison stops: that is test_check_script.py S2, since
      Fuji-shin's plant P7 of 2026-10-30 took the comparison out and every suite stayed green)
  K4  the SKILL.md line of such a package: written by `--write-integrity-line --text-only --key shipped`, accepted by
      the skill gate, refused when the other line stands in its place
  K5  (2.24.0: retired; the build runs the script on the stage and says `check: scripts/integrity/check.py`, S0)
  M   each guard watched to fail, a copy of the builder with one guard removed: the pin (K2a's case then ships, the body kept
      apart from the roster so the roster's key still verifies every seal), the stale words, the withdrawn setting, the page
      run (a page that pins the wrong fingerprint is refused by it, and ships without it)

  python3 test_shipped_key.py     exit 0 only when every expectation holds
"""

from __future__ import annotations

import base64
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import importlib.util  # noqa: E402

_spec = importlib.util.spec_from_file_location("bonsai_test_text_only", HERE / "test_text_only.py")
X = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(X)
T, P = X.T, X.P



def with_line(g: Path, line: str | None) -> None:
    """fixkin's SKILL.md opens with `line` (the shipped-key line by default), sealed by fixkin, committed."""
    sk = g / "agents" / "fixkin" / "SKILL.md"
    t = sk.read_text("utf-8")
    for old in (P.INTEGRITY_LINE, P.TEXT_INTEGRITY_LINE, getattr(P, "TEXT_INTEGRITY_LINE_SHIPPED", "\0")):
        t = t.replace(old, line or P.TEXT_INTEGRITY_LINE)
    sk.write_text(t, "utf-8")
    T.reseal(g, "fixkin")
    T.commit(g)


def entry(**e) -> dict:
    e.setdefault("key-url", None)  # the shipped key has no address: text_list drops a None
    e.setdefault("include", {"LICENSE": "f:LICENSE", "LICENSE-CC-BY-SA-4.0": "f:LICENSE-CC-BY-SA-4.0", "LICENSING.md": "f:LICENSING.md"})
    return e


def build_with(g: Path, name: str = "k.json", **e) -> tuple[int, str, Path]:
    X.text_list(g, name, **entry(**e))
    rc, out = T.build(g, name)
    z = g / "out" / "fixkin.zip"
    return rc, out, z


def moved_body(g: Path, key_bytes: bytes | None = None) -> None:
    """fixkin's body copied to bodies/fixkin, the roster's agents/fixkin left as it is: under --keys garden the roster's key
    verifies every seal, so the body's own identity/fixkin-public-key.bin can be changed (and sealed again, as fixkin)
    without the seals refusing the build first. The list names `body: f:bodies/fixkin`."""
    shutil.copytree(g / "agents" / "fixkin", g / "bodies" / "fixkin", symlinks=True)
    T.commit(g)  # the builder reads the committed key: the copy must be at HEAD before its generated files are written
    import test_check_script as C  # noqa: PLC0415

    # the marker names where the files were sealed: a body in another place has another marker, written and sealed again (2.24.0)
    X.text_list(g, "mv.json", **entry(key="shipped", body="f:bodies/fixkin"))
    rcg, outg = C.write_generated(g, "mv.json", "bodies/fixkin")
    assert rcg == 0, outg
    if key_bytes is not None:
        f = g / "bodies" / "fixkin" / "identity" / "fixkin-public-key.bin"
        f.write_bytes(key_bytes)
        rc, o = T.run(["node", str(T.SIGN), "sign-sidecar", "--agent-salt", T.KIN["fixkin"], "--file", str(f), "--as", "fixkin", "--role", "owner"], g)
        assert rc == 0, o
    T.commit(g)


def prepare(g: Path) -> None:
    """2.24.0: a shipped-key body carries its generated files (the check script, the page, the marker, the row, the memory index) and
    the licence texts, committed and sealed by its owner, as the build now holds it to."""
    import test_check_script as C  # noqa: PLC0415 (its helpers are the fixture's, written once)

    C.with_licence(g)
    X.text_list(g, "prep.json", **entry(key="shipped"))
    for f in (g / "agents" / "fixkin" / "memory").glob("*working-state*"):
        f.unlink()
    rc, out = C.write_generated(g, "prep.json")
    assert rc == 0, out


def shipped_garden(base: Path, into: Path, line: str | None = None) -> Path:
    g = X.fresh(base, into)
    with_line(g, line if line is not None else getattr(P, "TEXT_INTEGRITY_LINE_SHIPPED", P.TEXT_INTEGRITY_LINE))
    if line is None or line == getattr(P, "TEXT_INTEGRITY_LINE_SHIPPED", None):
        prepare(g)
    return g




def main() -> int:
    bad = T.premises()
    for b in bad:
        print(f"FAIL  premise: {b}")
    if bad:
        return 1
    with tempfile.TemporaryDirectory(prefix="bonsai-shipped-key-test-") as t:
        tmp = Path(t)
        why = T.custody_ready(tmp)
        if why:
            print(f"SKIP  test_shipped_key.py: {why}; nothing was checked (skipped, not passed)")
            return T.NOT_RUN
        if not P.is_release(T.CORE):
            own = tmp / "leave-out-own.txt"
            own.write_text(Path(os.path.relpath(HERE / "test_package.py", T.CORE)).as_posix() + "\n", encoding="utf-8")
            T.LEAVE = ("--leave-out", str(own))
        base = T.plant(tmp)
        reg = json.loads((base / "agents" / "registry.json").read_text())
        fp = next(a["fingerprint"] for a in reg["agents"] if a["slug"] == "fixkin")
        keyfile = "agents/fixkin/identity/fixkin-public-key.bin"
        other_key = (base / "agents" / "fixother" / "identity" / "fixother-public-key.bin").read_bytes()

        # ---- K: the key this package carries
        g = shipped_garden(base, tmp / "k0")
        rc, out, z = build_with(g, key="shipped")
        out0 = out
        T.expect("K0 control: `key: shipped` packages, gates PASS", rc == 0 and "gates PASS" in out, out)
        pkg = T.extract(z, tmp / "k0x") if z.is_file() else tmp / "k0-missing"
        page = (pkg / "references" / "integrity.md").read_text("utf-8") if pkg.is_dir() else ""
        T.expect(
            "K0 the package carries the signer's key and no .hex of it (one key, one file)",
            pkg.is_dir() and (pkg / "identity" / "fixkin-public-key.bin").is_file() and not list(pkg.rglob("*.hex")),
            ", ".join(sorted(p.name for p in (pkg / "identity").glob("*"))) if pkg.is_dir() else "no package",
        )
        T.expect(
            "K0 the marker and the registry-entry note say what is true: the check takes the key this package carries",
            pkg.is_dir()
            and "takes no key from the package" not in (pkg / "agents" / "registry.json").read_text("utf-8")
            and "fetches the key" not in (pkg / "identity" / "registry-entry.json").read_text("utf-8")
            and "takes it by hand" not in (pkg / "identity" / "registry-entry.json").read_text("utf-8")
            and "takes the key this package carries" in (pkg / "identity" / "registry-entry.json").read_text("utf-8"),
            (pkg / "identity" / "registry-entry.json").read_text("utf-8")[:300] if pkg.is_dir() else "",
        )

        # K2 the builder refuses what is not one key
        def refused(name: str, g: Path, why_part: str, **e) -> None:
            rc, out, _ = build_with(g, f"{name}.json", **e)
            T.expect(name, rc != 0 and why_part in out and not (g / "out" / "fixkin.zip").is_file(), out)

        g = shipped_garden(base, tmp / "k2a0")
        moved_body(g)
        rc, out, z = build_with(g, "k2a0.json", key="shipped", body="f:bodies/fixkin")
        T.expect("K2a0 control: the body kept apart from the roster, its own key the pinned one, packages (the case below can fail only for the key)", rc == 0 and z.is_file(), out)
        g = shipped_garden(base, tmp / "k2a")
        moved_body(g, other_key)
        refused("K2a a shipped key that is another kin's (sealed by fixkin, committed): refused by the pin, both fingerprints named", g, fp[:8], key="shipped", body="f:bodies/fixkin")
        g = shipped_garden(base, tmp / "k2b")
        os.remove(g / keyfile)
        T.commit(g)  # under --keys garden the roster's copy is what verifies a seal, so this one asks the builder's own function
        stub = type("U", (), {"name": "fixkin", "owner": "fixkin", "src": g / "agents" / "fixkin", "spec": {}})()
        try:
            P._text_integrity_shipped(stub, None, "fixkin", "owner", fp, fp)
            said = "no refusal"
        except P.Refused as e:
            said = str(e)
        T.expect("K2b no shipped key committed in the body: refused, named", "public-key.bin" in said and "not committed" in said, said)
        g = shipped_garden(base, tmp / "k2c")
        refused("K2c a `key-url` beside `key: shipped`: refused, one source of the key", g, "key-url", key="shipped", **{"key-url": X.KEY_URL})
        refused("K2d a value of `key` the builder does not know: refused", g, "`key`", key="fetch")
        g = shipped_garden(base, tmp / "k2e", line=P.INTEGRITY_LINE)
        refused("K2e `key: shipped` on a coded body: refused (the setting is a text-only package's)", g, "text-only", key="shipped", code=None)
        g = shipped_garden(base, tmp / "k2f", line=P.TEXT_INTEGRITY_LINE)
        refused("K2f `key: shipped` with the fetch line in SKILL.md: refused, the line named", g, "integrity line", key="shipped")
        g = shipped_garden(base, tmp / "k2g")
        sk = g / "agents" / "fixkin" / "SKILL.md"
        sk.write_text(sk.read_text("utf-8") + "\nIf block 2 stops, the room gives you the key: `given-ok`.\n", "utf-8")
        T.reseal(g, "fixkin")
        T.commit(g)
        refused("K2g SKILL.md still names the download (given-ok): refused, file and word named", g, "given-ok", key="shipped")
        g = shipped_garden(base, tmp / "k2h")
        X.newborn(g)
        refused("K2h `key: shipped` on a newborn's package: refused (the sealing key is the guardian's, not the body's)", g, "newborn", key="shipped", newborn="fixother")
        g = shipped_garden(base, tmp / "k2i")
        refused("K2i the withdrawn `face` setting: refused by name, never ignored (2.23.0 briefly had `face: embedded`)", g, "`face`", key="shipped", face="embedded")

        # K4 the line
        g = X.fresh(base, tmp / "k4")
        sk = g / "agents" / "fixkin" / "SKILL.md"
        r = subprocess.run(
            [sys.executable, str(P.__file__), "--write-integrity-line", str(sk), "--text-only", "--key", "shipped"],
            capture_output=True, text=True,
        )
        T.expect(
            "K4 --write-integrity-line --text-only --key shipped writes the shipped line over the coded one",
            r.returncode == 0 and "TEXT_INTEGRITY_LINE_SHIPPED" in dir(P) and P.TEXT_INTEGRITY_LINE_SHIPPED in sk.read_text("utf-8"),
            r.stdout + r.stderr,
        )
        T.expect(
            "K4 the shipped line names no download, no key by hand and no held answer, and keeps the stop",
            "TEXT_INTEGRITY_LINE_SHIPPED" in dir(P)
            and not any(w in P.TEXT_INTEGRITY_LINE_SHIPPED for w in ("fetched", "given-ok", "by hand"))
            and "`1 ok` and `2 ok`" in P.TEXT_INTEGRITY_LINE_SHIPPED,
            getattr(P, "TEXT_INTEGRITY_LINE_SHIPPED", "no such line"),
        )
        if pkg.is_dir():
            rcg, og = T.run([sys.executable, str(T.SKILL_GATE), "--packaged", str(pkg), "--keys", "garden", "--garden", str(g)])
            T.expect("K4 the skill gate accepts the shipped-key package", rcg == 0 and "FAIL" not in og, og)

        # M each guard watched to fail: a copy of the builder with one guard removed ships what that guard refuses
        def mutated(name: str, old: str, new: str, case) -> None:
            try:
                mp = T.mutant(Path(P.__file__), HERE / f".mutant-{name}-{os.getpid()}.py", old, new)
            except AssertionError as e:
                T.expect(f"M {name}: the anchor is found", False, str(e))
                return
            try:
                case(mp)
            finally:
                mp.unlink(missing_ok=True)

        def ships(name: str, g: Path, mp: Path, **e) -> None:
            X.text_list(g, f"m-{name}.json", **entry(**e))
            rc, out = T.build(g, f"m-{name}.json", pkg=mp)
            T.expect(f"M {name}: with the guard removed the refused package ships (so the guard is what refused it)", rc == 0 and (g / "out" / "fixkin.zip").is_file(), out)

        g = shipped_garden(base, tmp / "m1")
        moved_body(g, other_key)
        # the pin and the page run hold each other (a wrong shipped key is refused by the pin before the page is made, and by block 2 of
        # the page after it): each alone, then both
        PIN_OFF = ("    if len(head) != 32 or got != owner_fp:\n", "    if False:\n")
        RUN_OFF = ("        r = run_page_blocks(stage, u.name)\n", "        r = None\n")
        for label, pairs, ships_it in (("pin alone", [PIN_OFF], False), ("pin and page run", [PIN_OFF, RUN_OFF], True)):
            dst = HERE / f".mutant-pin-{os.getpid()}.py"
            try:
                cur = Path(P.__file__)
                for o, n in pairs:
                    cur = T.mutant(cur, dst, o, n)
                X.text_list(g, "m-pin.json", **entry(key="shipped", body="f:bodies/fixkin"))
                rc, out = T.build(g, "m-pin.json", pkg=dst)
                got_zip = rc == 0 and (g / "out" / "fixkin.zip").is_file()
                T.expect(
                    f"M {label}: a shipped key that is another kin's "
                    + ("is still refused (the page run holds when the pin is off)" if not ships_it else "ships (so the pin and the run are what refused it)"),
                    got_zip == ships_it and (ships_it or "the page that ships" in out),
                    out[-400:],
                )
            except AssertionError as e:
                T.expect(f"M {label}: the anchors are found", False, str(e))
            finally:
                dst.unlink(missing_ok=True)
        g = shipped_garden(base, tmp / "m2")
        sk = g / "agents" / "fixkin" / "SKILL.md"
        sk.write_text(sk.read_text("utf-8") + "\nIf block 2 stops, the room gives you the key: `given-ok`.\n", "utf-8")
        T.reseal(g, "fixkin")
        T.commit(g)
        mutated("stale-words", "    for problem in stale_words(u, repo_skill, shipped):\n", "    for problem in ():\n", lambda mp: ships("stale-words", g, mp, key="shipped"))
        g = shipped_garden(base, tmp / "m5")
        mutated("withdrawn-face", '    if u.spec.get("face") is not None:\n', "    if False:\n", lambda mp: ships("withdrawn-face", g, mp, key="shipped", face="embedded"))

    fails = [r for r in T.RESULTS if not r[1]]
    print(f"\n{len(T.RESULTS) - len(fails)} of {len(T.RESULTS)} expectations hold")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
