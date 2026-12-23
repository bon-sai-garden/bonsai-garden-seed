#!/usr/bin/env python3
# ---
# id: 01MAFB97JTX45SN0YTAV6C1T6Z
# title: where another key of the garden may ride out in a package: a bunshin's attestation (the parent's) and the bundled shared documents (their tender's), in those files and their seals, and nowhere else
# type: script
# tended-by: baisai
# created: 2026-12-22
# updated: 2026-12-22
# ---
"""test_lineage_travels.py: key-travels and a bunshin's attestation (arrival rehearsal F7; the security ruling, 22 Dec 2026).

A package that leaves with an open exit carries the vouch's three keys and no other key of the garden's list (spec-passport §5.2). A bunshin's
attestation is the parent's word, sealed by the parent as owner (AGENTS.md, the attestation exception), so the parent's key rides in it. The
builder lets it ride in exactly identity/bunshin-attestation.md and identity/.bunshin-attestation.md.bonsaisig, and only when the seal is the
parent that the package's own record names (read by core's one reader, bin/lineage-of.mjs), under the parent's fingerprint, for this child.

  LT0  control: the attestation and its seal ride; the build passes the key search
  LT1  the parent's seal on any other file in the package: refused
  LT2  an attestation sealed by a kin who is not the named parent: refused
  LT3  the right parent, but the record names another child's fingerprint: refused
  LT4  the seal at a wrong path (beside the attestation, but not at identity/.bunshin-attestation.md.bonsaisig): refused
  LT5  a parent-signed copy that is not byte for byte the origin's: refused
  LT6  two parents (a second attestation rides): refused
  LT7  the parent's public key anywhere else in the package: refused
  LT2b the parent's own key, as custodian: refused
  LT8  a seal that does not verify under the published keys: refused
  SD0  control: the bundled codex and routines ride with their tender's seal (custodian, as AGENTS.md has a shared document sealed)
  SD1  the tender's seal on a file that is no shared document: refused
  SD2  a bundled document whose bytes differ from its home's: refused
  SD3  a bundled document whose seal was made by another kin than its home's: refused
  SD3b a home seal by a signer the registry does not name: refused
  SD4  a file under assets/ outside the three, in the bundle, carrying its tender's seal: refused
  SD5  `tended-by: workshop` on a bundled path off the list: refused
  SD6  the tender's key in a second place: refused
  SD7  a shared document without `tended-by: workshop`: refused
  SD8  a seal that does not verify: refused
  M    each condition of the grant watched to fail: a copy of the builder with ONE condition taken out lets its row's leak through. LT2, LT4,
       LT6 and LT7 are held twice (the other key is found by the search itself), so no single condition shows a leak there; the rows stay.

The key search, the reader and the record are the real ones; only the seal's verification is stood in (verify_seal), since a fixture holds no
key the published list knows: what verify_seal proves is core's own suite's to hold. A stranger's flag never turns any of this off.

    python3 -B test_lineage_travels.py [--package <a copy of package.py>]
"""

from __future__ import annotations

import base64
import hashlib
import importlib.util
import json
import secrets
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
results: list[bool] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    results.append(bool(ok))
    print(f"  [{'PASS' if ok else 'FAIL'}] {name}" + (f" — {detail}" if detail else ""))


def load(path: Path, name: str):
    spec = importlib.util.spec_from_file_location(name, path)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def key() -> tuple[str, str]:
    """(fingerprint hex, public key base64): a fixture's, random, known to no list."""
    pub = secrets.token_bytes(32)
    return hashlib.sha256(pub).hexdigest()[:32], base64.b64encode(pub).decode()


ROOT, GARDENER, GUARDIAN, PARENT, CHILD, OTHER, TENDER = (key() for _ in range(7))


def record(parent="kiko", pfp=None, cfp=None) -> str:
    return (
        "---\ntitle: attestation\n---\n\n# Bunshin attestation\n\n```\nbunshin-attestation:\n"
        f"  parent: {parent}\n  parent_fingerprint: {pfp or PARENT[0]}\n  child: tsumugi\n  child_fingerprint: {cfp or CHILD[0]}\n"
        "  rite: bunshin\n```\n"
    )


def seal(target: str, signer="kiko", fp=None) -> str:
    return json.dumps({"format": "bonsaisig/2", "signer": signer, "role": "owner", "fingerprint": fp or PARENT[0], "target": target, "signature": "x"})


def world(tmp: Path, **change):
    """A pot with its key list, a registry, the child's source body, and a stage the builder would ship."""
    pot = tmp / "pot"
    (pot / "agents").mkdir(parents=True)
    body = {"garden": {"root-fingerprint": ROOT[0], "root-public-key": ROOT[1]}, "guardian": {"fingerprint": GUARDIAN[0], "public-key": GUARDIAN[1]},
            "gardener": {"fingerprint": GARDENER[0], "public-key": GARDENER[1]},
            "shin": [{"fingerprint": PARENT[0], "public-key": PARENT[1]}, {"fingerprint": CHILD[0], "public-key": CHILD[1]}, {"fingerprint": OTHER[0], "public-key": OTHER[1]},
                     {"fingerprint": TENDER[0], "public-key": TENDER[1]}]}
    (pot / "garden-attestation.json").write_text(json.dumps({"body": body}))
    (pot / "agents/registry.json").write_text(json.dumps({"agents": [
        {"slug": "kiko", "type": "shin", "fingerprint": PARENT[0]},
        {"slug": "tsumugi", "type": "shin", "fingerprint": CHILD[0], "parent": "kiko"},
        {"slug": "other", "type": "shin", "fingerprint": OTHER[0]},
        {"slug": "tenda", "type": "sai", "fingerprint": TENDER[0]},
    ]}))
    bundle = change.get("bundle", {})
    (tmp / "list.json").write_text(json.dumps({"roots": {"pot": str(pot)}, "registries": ["pot"], **({"bundle": {"files": bundle}} if bundle else {})}))
    for dest, ref in bundle.items():
        home = pot / ref.split(":", 1)[1]
        home.parent.mkdir(parents=True, exist_ok=True)
        home.write_text(shared(Path(dest).name, workshop=change.get("workshop", True) or Path(dest).name != "codex.md"))
        (home.parent / f".{home.name}.bonsaisig").write_text(tender_seal(home.relative_to(pot).as_posix(), **change.get("home_seal", {})))
    if bundle:
        subprocess.run(["git", "-C", str(pot), "init", "-q"], check=True)
        subprocess.run(["git", "-C", str(pot), "add", "-A"], check=True)
        subprocess.run(["git", "-C", str(pot), "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "fixture"], check=True)
    src = pot / "agents/tsumugi"
    (src / "identity").mkdir(parents=True)
    (src / "SKILL.md").write_text("# tsumugi\n")
    (src / "identity/bunshin-attestation.md").write_text(change.get("record", record()))
    (src / "identity/.bunshin-attestation.md.bonsaisig").write_text(change.get("seal", seal("identity/bunshin-attestation.md")))
    stage = tmp / "stage"
    shutil.copytree(src, stage)
    for dest, ref in bundle.items():  # as the builder lays a bundled document: byte for byte, its home's seal beside it
        home = pot / ref.split(":", 1)[1]
        (stage / dest).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(home, stage / dest)
        shutil.copyfile(home.parent / f".{home.name}.bonsaisig", (stage / dest).parent / f".{Path(dest).name}.bonsaisig")
    return pot, src, stage


def shared(name: str, workshop: bool = True) -> str:
    return f"---\nid: 01MAF00000000000000000SHRD\ntitle: {name}\n" + ("tended-by: workshop\n" if workshop else "tended-by: tenda\n") + "---\n\nThe garden's shared word.\n"


def tender_seal(target: str, signer="tenda", fp=None, role="custodian") -> str:
    return json.dumps({"format": "bonsaisig/2", "signer": signer, "role": role, "fingerprint": fp or TENDER[0], "target": target, "signature": "y"})


BUNDLE = {"assets/codex.md": "pot:lore/shared/codex.md", "assets/routines.md": "pot:lore/shared/routines.md"}


def verdict(pkg, tmp: Path, mutate=None, verified=True, **change) -> str:
    """'pass' when the key search lets the stage leave, else the refusal."""
    pot, src, stage = world(tmp, **change)
    if mutate:
        mutate(pot, src, stage)
    pl = pkg.PackageList(tmp / "list.json")
    u = pkg.Unit("tsumugi", "tsumugi", src, "pot", pot, "body", {})
    real_verify = pkg.verify_seal
    # verified: True (every seal verifies), False (none does), or the one `who` whose seals do not
    pkg.verify_seal = lambda path, form, keys, root, pl_, owner=None, who="owner": "ok" if verified is True or (verified is not False and who != verified) else "unknown-signer"
    try:
        pkg._refuse_key_travels(u, stage, pl)
        return "pass"
    except pkg.Refused as e:
        return str(e)
    finally:
        pkg.verify_seal = real_verify


def rows(pkg) -> dict[str, str]:
    out = {}

    def run(tag, **kw):
        with tempfile.TemporaryDirectory(prefix="lineage-travels-") as t:
            out[tag] = verdict(pkg, Path(t), **kw)

    run("LT0")
    def other_file(pot, src, stage):
        (stage / "notes.md").write_text("x")
        (stage / ".notes.md.bonsaisig").write_text(seal("notes.md"))
    run("LT1", mutate=other_file)
    run("LT2", seal=seal("identity/bunshin-attestation.md", signer="other", fp=OTHER[0]))
    # the parent's own key, as custodian: only the grant's role condition stands between this and the leak
    run("LT2b", seal=json.dumps({**json.loads(seal("identity/bunshin-attestation.md")), "role": "custodian"}))
    # a child's fingerprint known to no list: only the grant's child condition stands between this and the leak
    run("LT3", record=record(cfp=key()[0]))
    def wrong_place(pot, src, stage):
        for root in (src, stage):
            (root / "identity/.bunshin-attestation.md.bonsaisig").rename(root / "identity/bunshin-attestation.md.bonsaisig")
    run("LT4", mutate=wrong_place)
    run("LT5", mutate=lambda pot, src, stage: (stage / "identity/bunshin-attestation.md").write_text(record() + "\nchanged after the parent's word\n"))
    run("LT6", mutate=lambda pot, src, stage: (stage / "identity/bunshin-attestation-two.md").write_text(record(parent="other", pfp=OTHER[0])))
    run("LT7", mutate=lambda pot, src, stage: (stage / "identity/kiko-public-key.bin").write_bytes(base64.b64decode(PARENT[1])))
    run("LT8", verified=False)
    run("SD0", bundle=BUNDLE)
    def tender_elsewhere(pot, src, stage):
        (stage / "notes.md").write_text("x")
        (stage / ".notes.md.bonsaisig").write_text(tender_seal("notes.md"))
    run("SD1", bundle=BUNDLE, mutate=tender_elsewhere)
    run("SD2", bundle=BUNDLE, mutate=lambda pot, src, stage: (stage / "assets/codex.md").write_text(shared("codex.md") + "\nchanged in the body\n"))
    run("SD3", bundle=BUNDLE, mutate=lambda pot, src, stage: (stage / "assets/.codex.md.bonsaisig").write_text(
        tender_seal("lore/shared/codex.md", signer="other", fp=OTHER[0]).replace(OTHER[0], OTHER[0]) + json.dumps({"also": TENDER[0]})))
    run("SD3b", bundle=BUNDLE, home_seal={"signer": "stranger"})
    run("SD4", bundle={**BUNDLE, "assets/notes.md": "pot:lore/shared/notes.md"})
    run("SD5", bundle={"assets/extra.md": "pot:lore/shared/extra.md"})
    run("SD6", bundle=BUNDLE, mutate=lambda pot, src, stage: (stage / "identity/tenda-public-key.bin").write_bytes(base64.b64decode(TENDER[1])))
    run("SD7", bundle=BUNDLE, workshop=False)
    run("SD8", bundle=BUNDLE, verified="tender")
    return out


ROW_WORDS = {
    "LT0": "the attestation and its seal ride (control)",
    "LT1": "the parent's seal on another file: refused",
    "LT2": "an attestation sealed by a kin who is not the named parent: refused",
    "LT2b": "the parent's seal, but as custodian: refused",
    "LT3": "the record names another child: refused",
    "LT4": "the seal at a wrong path: refused",
    "LT5": "a copy not byte for byte the origin's: refused",
    "LT6": "two parents: refused",
    "LT7": "the parent's public key elsewhere: refused",
    "LT8": "a seal that does not verify under the published keys: refused",
    "SD0": "the bundled shared documents ride with their tender's seal (control)",
    "SD1": "the tender's seal on another file: refused",
    "SD2": "a bundled document changed from its home: refused",
    "SD3": "a bundled document's seal not its home's: refused",
    "SD3b": "a tender the registry does not name: refused",
    "SD4": "an assets/ file outside the three with its tender's seal: refused",
    "SD5": "the workshop header on a bundled path off the list: refused",
    "SD6": "the tender's key in a second place: refused",
    "SD7": "a shared document without the workshop header: refused",
    "SD8": "a tender's seal that does not verify: refused",
}

# one condition of the grant taken out, and the row whose leak it lets through
MUTANTS = [
    ("the-seal-need-not-be-the-owners", 'if sd.get("signer") != parent or sd.get("role") != "owner" or', 'if sd.get("signer") != parent or False or', "LT2b"),
    ("the-child-is-not-asked", 'if str(row.get("fingerprint") or "").lower() != cfp:', "if False:", "LT3"),
    ("the-origin-bytes-are-not-asked", "if not src.is_file() or src.read_bytes() != (stage / rel).read_bytes():", "if False:", "LT5"),
    ("the-seal-is-not-verified", 'v = verify_seal(att, "sidecar", keys, u.root, pl, owner=parent)', 'v = "ok"', "LT8"),
    ("the-exemption-covers-every-file", "s = searches[allow[rel]] if rel in allow else search", "s = searches[next(iter(allow.values()))] if allow else search", "LT1"),
    ("a-shared-document-need-not-be-its-homes", "if doc.read_bytes() != src.read_bytes() or side.read_bytes() != home_side.read_bytes():", "if False:", "SD2"),
    ("the-workshop-header-is-not-asked", "        if not fm or not re.search(", "        if False and not re.search(", "SD7"),
    ("any-bundled-path-may-carry-a-tender", "    for rel in SHARED_DOCS:\n        doc = stage / rel", "    for rel in dests:\n        doc = stage / rel", "SD5"),
    ("the-tender-need-not-be-in-the-registry", "pl.fingerprints().get(tender) != {fp}:", "False:", "SD3b"),
    ("the-tenders-seal-is-not-verified", 'v = verify_seal(doc, "sidecar", keys, u.root, pl, owner=tender, who="tender")', 'v = "ok"', "SD8"),
]


def main() -> int:
    pkg_path = Path(sys.argv[sys.argv.index("--package") + 1]) if "--package" in sys.argv else HERE / "package.py"
    pkg = load(pkg_path, "pkg_under_test")
    print("key-travels and a bunshin's attestation")
    got = rows(pkg)
    for tag, words in ROW_WORDS.items():
        want_pass = tag in ("LT0", "SD0")
        ok = (got[tag] == "pass") if want_pass else ("key-travels" in got[tag])
        check(f"{tag} {words}", ok, got[tag][:180])
    if "--package" not in sys.argv:
        print("M: each condition of the grant watched to fail")
        text = pkg_path.read_text(encoding="utf-8")
        with tempfile.TemporaryDirectory(prefix="lineage-mutants-") as t:
            for name, old, new, row in MUTANTS:
                if text.count(old) != 1:
                    check(f"M {name}", False, f"its anchor is in package.py {text.count(old)} times, not once")
                    continue
                hidden = HERE / f".mutant-lineage-{name}.py"
                try:
                    hidden.write_text(text.replace(old, new), encoding="utf-8")
                    m = load(hidden, f"mutant_{name.replace('-', '_')}")
                    leaked = rows(m)[row] == "pass"
                    check(f"M {name}: {row} lets the leak through", leaked)
                finally:
                    hidden.unlink(missing_ok=True)
    failed = results.count(False)
    print(f"\n{len(results) - failed}/{len(results)} pass")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
