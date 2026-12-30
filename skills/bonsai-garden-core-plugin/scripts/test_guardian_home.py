#!/usr/bin/env python3
# ---
# id: 01M6XNXZEZD9J97C1WJQ31TYNT
# title: test_guardian_home.py — a newborn's guardian seal is verified at the guardian's own home
# type: script
# tended-by: baisai
# created: 2026-11-08
# updated: 2026-11-08
# ---
"""test_guardian_home.py: a custodian seal by a kin whose identity lives in another repo (core-plugin 2.24.8).

The case (2026-11-08): a newborn's first body is sealed by the guardian as custodian. The guardian's identity bundle
lives in core; the newborn lives in another repository, whose row for the guardian holds no `identity/`. The Node
verifier reads a signer's key from the one root given, so the builder's check of the source SKILL.md seal said
`unknown-signer`, while `sign.py`, which routes, said ok. The fix is in the builder: a seal is asked of the signer's
own home, the root a registry the list names places the identity in. No key is copied or linked into the newborn's repo.

On test_package.py's planted garden (fixture keys through the gate's test mode), with fixother's identity moved out of
the newborn's root `f` into a second root `c` that the list names:

  H0  control: the identity is in `f`, the newborn's own root: the newborn builds, guardian-ok (nothing changed for the common case)
  H1  the identity only in `c`, which the list's registries name: the build is ACCEPTED, sealed by fixother as custodian
      (red before the fix: `unknown-signer`)
  H2  the identity only in `c`, but the list's registries do not name `c`: REFUSED, unknown-signer (no guessing a home)
  H3  `c` named, `c`'s registry places fixother, but the key file is not there: REFUSED, unknown-signer
  H4  `c` holds a key at the routed place that is not fixother's: REFUSED (a key at home is not a pass by being there)

  BONSAI_GATE_TEST_MASTER_SALT=<throwaway> BONSAI_GATE_BIN=<the gate> python3 -B test_guardian_home.py
"""

from __future__ import annotations

import importlib.util
import json
import os
import shutil
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("bonsai_test_text_only", HERE / "test_text_only.py")
X = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(X)
T = X.T


def newborn_garden(base: Path, into: Path) -> Path:
    """The planted garden with fixkin forming: its SKILL.md opens with the newborn's line, every file sealed by fixother."""
    g = X.fresh(base, into)
    rc, out = T.run([sys.executable, str(HERE / "package.py"), "--write-integrity-line", str(g / "agents" / "fixkin" / "SKILL.md"), "--newborn"])
    assert rc == 0, out
    X.newborn(g)  # every file of fixkin sealed by fixother as custodian, committed
    return g


def home_garden(base: Path, tmp: Path, name: str, key: str = "ok", names_c: bool = True) -> Path:
    """A newborn garden whose guardian's identity sits in the sibling root `c`, not in `f`. `key`: ok | missing | wrong."""
    g = newborn_garden(base, tmp / name)
    T.list_(g, "coded.json", "roll.md", [{"kind": "body", "slug": "fixkin", "root": "f", "newborn": "fixother"}])
    lst = json.loads((g / "coded.json").read_text())
    ident = g / "agents" / "fixother" / "identity"
    c = tmp / (name + "-core")
    (c / "agents" / "fixother" / "identity").mkdir(parents=True)
    reg = json.loads((g / "agents" / "registry.json").read_text())
    row = next(a for a in reg["agents"] if a["slug"] == "fixother")
    (c / "agents" / "registry.json").write_text(json.dumps({"agents": [row]}, indent=2))
    pub = ident / "fixother-public-key.bin"
    fpf = ident / "fixother-fingerprint.txt"
    dest = c / "agents" / "fixother" / "identity"
    if key == "ok":
        shutil.copy(pub, dest / pub.name)
        shutil.copy(fpf, dest / fpf.name)
    elif key == "wrong":
        other = g / "agents" / "fixkin" / "identity" / "fixkin-public-key.bin"
        shutil.copy(other, dest / pub.name)  # a real key, at the routed place, that is not the guardian's
    shutil.rmtree(ident)  # the newborn's repo holds no identity bundle for the guardian
    lst["roots"]["c"] = os.path.relpath(c, g)
    lst["registries"] = ["f", "c"] if names_c else ["f"]
    (g / "coded.json").write_text(json.dumps(lst, indent=2))
    T.commit(g)
    return g


def main() -> int:
    bad = T.premises()
    for b in bad:
        print(f"FAIL  premise: {b}")
    if bad:
        return 1
    if not T.TEST_MODE:
        print("SKIP  test_guardian_home.py: the gate's test mode is not set; nothing was checked")
        return T.NOT_RUN
    with tempfile.TemporaryDirectory(prefix="bonsai-guardian-home-") as t:
        tmp = Path(t)
        why = T.custody_ready(tmp)
        if why:
            print(f"SKIP  test_guardian_home.py: {why}; nothing was checked (skipped, not passed)")
            return T.NOT_RUN
        if not T.P.is_release(T.CORE):
            own = tmp / "leave-out-own.txt"
            own.write_text(Path(os.path.relpath(HERE / "test_package.py", T.CORE)).as_posix() + "\n", encoding="utf-8")
            T.LEAVE = ("--leave-out", str(own))
        base = T.plant(tmp)

        g0 = newborn_garden(base, tmp / "h0")
        T.list_(g0, "coded.json", "roll.md", [{"kind": "body", "slug": "fixkin", "root": "f", "newborn": "fixother"}])
        rc, out = T.build(g0, "coded.json")
        T.expect("H0 control: the guardian's identity in the newborn's own root: builds, sealed by fixother as custodian", rc == 0 and "sealed by fixother as custodian" in out, out)

        g1 = home_garden(base, tmp, "h1")
        rc, out = T.build(g1, "coded.json")
        T.expect("H1 the guardian's identity only in the named root `c`: accepted, gates PASS, sealed by fixother as custodian", rc == 0 and "gates PASS" in out and "sealed by fixother as custodian" in out, out)

        g2 = home_garden(base, tmp, "h2", names_c=False)
        rc, out = T.build(g2, "coded.json")
        T.expect("H2 `c` holds the identity but the list's registries do not name it: refused, unknown-signer", rc != 0 and "unknown-signer" in out, out)

        g3 = home_garden(base, tmp, "h3", key="missing")
        rc, out = T.build(g3, "coded.json")
        T.expect("H3 `c` named and routing fixother, no key file at its home: refused, unknown-signer", rc != 0 and "unknown-signer" in out, out)

        g4 = home_garden(base, tmp, "h4", key="wrong")
        rc, out = T.build(g4, "coded.json")
        T.expect("H4 a key at the routed home that is not fixother's: refused, no build", rc != 0 and "gates PASS" not in out, out)

    passed = sum(1 for _, ok, _ in T.RESULTS if ok)
    print(f"\n{passed} of {len(T.RESULTS)} expectations hold")
    return 0 if passed == len(T.RESULTS) else 1


if __name__ == "__main__":
    sys.exit(main())
