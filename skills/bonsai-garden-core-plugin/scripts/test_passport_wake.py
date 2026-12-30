#!/usr/bin/env python3
# ---
# id: 01M6Z6RW960GY9EH8VZRAJHDJN
# title: test_passport_wake.py — the package that travels, built and woken: the sealing key is the vouch's kin, `--keys bundle` reads the vouch, no other kin's key rides in any encoding (batch 5b)
# type: script
# tended-by: baisai
# created: 2026-11-09
# updated: 2026-12-29
# ---
"""test_passport_wake.py: batch 5b of Mori-shin's build order (spec-passport.md 0.2.3 §5.2; her R-green of batch 5 ordered 5, then 5b, then the first crossing).

Batch 5 builds the package that travels (the vouch instead of the list). This batch is what makes it believable and what closes the last ways round it:

  BP20  the sealing key is the vouch's KIN (§5.2, fourth bullet). A vouch package whose sealing key (the key the build signs with, read from the call that signs, not from the roster) is not the vouch's
        kin is refused by the builder, naming both fingerprints in full; the control is a vouch whose kin IS the key the package is sealed with (a), the foreign kin is the one row that is not (b), and a
        newborn's package sealed by the guardian as custodian beside an open exit is refused (e). Then the whole wake: `verify-manifest.mjs --keys bundle` on the built package reads the vouch (§5.2, third
        bullet), under the pin by ROOT fingerprint, and answers `garden-ok` (c); no pin, a pin in a file named by a ULID, and a pin for another fingerprint are each refused by their own word (d); and one
        changed byte of the vouch is refused by the manifest, never garden-ok (f: the vouch is under the owner's seal).
        (The lib's own rows, with no gate and no seal, are the keys skill's test-bundle-vouch.mjs.)
  BP21  S2: a build-time search of a travelling package for any key of the pot's list other than the three the vouch carries (the kin's, the root's, the gardener's), in every encoding, in any file or archive.
        `key-travels` is its word (the whole list, found by name or by bytes, keeps `list-travels`). Re-encoded lists, a subset, one key alone (base64, base64url, hex in both cases, raw bytes, a shin's as well as
        the guardian's), a name or a link target that holds one, and the ARCHIVES: zip, a zip in a zip, gzip, bzip2, xz, tar and the three tarballs, to the depth of four. What the builder cannot read is refused
        `archive-unread`, never skipped: a zip that is not one, truncated, encrypted, with a bad checksum, a truncated gzip, a format it knows and does not open (zstd, 7z, rar, lz4), a fifth level, a bomb past the
        one budget of the whole package, a zip of more members than a real one has. Nothing is extracted to disk: a member called `../../x`, or by an absolute path, writes nothing anywhere. The controls are the
        three allowed keys, harmless archives of every kind, and 32 hex digits that are nobody's. And over a PLUGIN: a package is the whole archive, so a sibling's key in it is a key that travels.
  BM    each guard of the builder's two new gates watched to fail: a copy of the builder with one fault planted (an anchor found exactly once, or the mutant is refused by name) builds what the real one refuses.

The kin's key. The fixtures of batch 1 sign with throwaway keys; to build a vouch package the kin's key must be the one that seals the package, so the passport maker is run with
BONSAI_FIXTURE_KIN_SALT set together with the gate's test master (fixtures-passport.mjs reads both once, at import, and throws on exactly one: the key the gate's test master derives for that agent
salt, the one this suite seals fixkin with). test_passport_package.py makes every passport that way now, the vouch rows with it: a vouch whose kin was a throwaway, which batch 5 built and 5b will not,
is BP20b alone, on purpose.

  BONSAI_GATE_TEST_MASTER_SALT=<throwaway, 64 hex> BONSAI_GATE_BIN=<the gate> python3 -B test_passport_wake.py [--only BP20,BP21,BM]
"""

from __future__ import annotations

import base64
import bz2
import gzip
import hashlib
import importlib.util
import io
import json
import lzma
import os
import shutil
import sys
import tarfile
import tempfile
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("bonsai_test_passport_package", HERE / "test_passport_package.py")
PP = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(PP)
B, T, X, P, N = PP.B, PP.T, PP.X, PP.P, PP.N
SLUG, VOUCH, ENV, PASSPORT = PP.SLUG, PP.VOUCH, PP.ENV, PP.PASSPORT

ONLY = set(sys.argv[sys.argv.index("--only") + 1].split(",")) if "--only" in sys.argv else None
MUTANT = sys.argv[sys.argv.index("--mutant") + 1] if "--mutant" in sys.argv else None  # with --only BM: only the mutants whose label contains this


def section(tag: str) -> bool:
    return ONLY is None or tag in ONLY


MOST_SALTS = 64  # about one guardian's key in four has neither a + nor a /, so 64 misses in a row do not happen by chance


def fitting_salt(tmp: Path) -> int | None:
    """The base64url rows need a guardian's key whose base64 holds a `+` or a `/`; without one they are rows for base64 again. Whether the throwaway master salt gives such a key is chance, so the given
    salt is tried first and then its successors, each the sha256 of the one before: a run can be repeated from the salt it was given. Answers how many were tried; None when none fits, and then the given one stays."""
    given = T.TEST_SALT
    for n in range(1, MOST_SALTS + 1):
        if set(base64.b64encode(T.pubkey(T.KIN["fixother"], tmp))) & set(b"+/"):
            return n
        T.TEST_SALT = hashlib.sha256(T.TEST_SALT.encode()).hexdigest()
    T.TEST_SALT = given
    return None


def garden(base: Path, tmp: Path, name: str, passport: str, real: bool = True, newborn: bool = False, **spec):
    """A planted garden whose fixkin holds the named passport, sealed and committed. With `real`, the passport's kin is fixkin's own key (the hook); without, a throwaway (BP20b). With `newborn`, fixkin is a
    newborn: every file of the body is sealed by the guardian as custodian, the passport too (a newborn's body carries no seal in the kin's name)."""
    g, gid = B.planted(base, tmp, name, newborn=newborn, **spec)
    p = g / "agents" / SLUG / PASSPORT
    PP.passport_file(tmp, passport, p, real=real)
    if newborn:
        rc, o = T.run(["node", str(T.SIGN), "sign-sidecar", "--agent-salt", T.KIN["fixother"], "--file", str(p), "--as", "fixother", "--role", "custodian"], g)
        assert rc == 0, o
    else:
        T.seal_files(g, SLUG, only=[PASSPORT])
    T.run(["git", "-C", str(g), "add", str(p), str(p.parent / ("." + p.name + ".bonsaisig"))])
    T.run(["git", "-C", str(g), "-c", "user.name=fixture", "-c", "user.email=f@x", "commit", "-qm", "passport", "--allow-empty"])
    return g, gid


def vouch_pins(home: Path, root_fp: str, name: str | None = None, **slugs: str) -> Path:
    """The gardener's pin file for a VOUCH, as spec §5.2 writes it: in his home, named by the ROOT's fingerprint, `{ root, pins: { <slug>: <fp32> } }`."""
    p = home / ".bonsai-garden" / "pins" / (name or f"{root_fp}.json")
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps({"root": root_fp, "pins": slugs}), encoding="utf-8")
    return p


def kins_of(node) -> list[str]:
    """Every fingerprint a `kin` entry names, anywhere in a parsed document (the vouch of a passport, wherever it sits)."""
    out: list[str] = []
    if isinstance(node, dict):
        k = node.get("kin")
        if isinstance(k, dict) and isinstance(k.get("fingerprint"), str):
            out.append(k["fingerprint"])
        for v in node.values():
            out += kins_of(v)
    elif isinstance(node, list):
        for v in node:
            out += kins_of(v)
    return out


# ── what a package can carry, made by hand ───────────────────────────────────────────────────────────────────────────────────────────────────────

def zip_of(members: list[tuple[str, bytes]], stored: bool = False) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_STORED if stored else zipfile.ZIP_DEFLATED) as z:
        for name, data in members:
            z.writestr(name, data)
    return buf.getvalue()


def nested(levels: int, payload: bytes) -> bytes:
    """`payload` inside `levels` zips, each holding the one below."""
    for _ in range(levels):
        payload = zip_of([("inner.zip", payload)])
    return payload


def tar_of(members: list[tuple[str, bytes]], comp: str = "") -> bytes:
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w") as t:
        for name, data in members:
            ti = tarfile.TarInfo(name)
            ti.size = len(data)
            t.addfile(ti, io.BytesIO(data))
    raw = buf.getvalue()
    return {"": raw, "gz": gzip.compress(raw), "bz2": bz2.compress(raw), "xz": lzma.compress(raw)}[comp]


def tar_with_link(target: str) -> bytes:
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w") as t:
        ti = tarfile.TarInfo("link")
        ti.type = tarfile.SYMTYPE
        ti.linkname = target
        t.addfile(ti)
    return buf.getvalue()


def encrypted_zip() -> bytes:
    """A zip whose member says it is encrypted (bit 0 of the general purpose flag, in the central directory): the standard library cannot read it without a password."""
    z = bytearray(zip_of([("secret.txt", b"nothing of the garden's keys\n")]))
    i = z.rindex(b"PK\x01\x02")
    z[i + 8] |= 1
    return bytes(z)


def bad_crc_zip() -> bytes:
    """A stored zip with one byte of its member changed: the checksum no longer holds."""
    z = bytearray(zip_of([("a.txt", b"nothing of the garden's keys\n")], stored=True))
    i = z.index(b"nothing")
    z[i] ^= 0xFF
    return bytes(z)


def plugin_with_file(g: Path, name: str, data: bytes) -> None:
    """A list that builds fixkin as a plugin whose own files hold `data` at data/guardian.txt (the `files` of a plugin entry: head-root files, under another name)."""
    (g / "plugin.json").write_text(json.dumps({"name": PP.PLUGIN, "version": "0.0.1", "description": "planted"}), encoding="utf-8")
    (g / "guardian.txt").write_bytes(data)
    T.commit(g)
    T.list_(g, name, "roll.md", [{"kind": "plugin", "name": PP.PLUGIN, "owner": SLUG, "root": "f", "plugin-json": "f:plugin.json", "files": {"data/guardian.txt": "f:guardian.txt"}, "bodies": [{"slug": SLUG, "root": "f"}]}] + PP.PASSPORT_BODY)


def main() -> int:
    stale = PP.leftovers()
    if stale:  # A5: the leftover of a killed run, named; never deleted
        for p in stale:
            print(f"FAIL  the leftover of a killed run stands beside the real gate or builder: {p}. This suite does not start while it stands, and does not delete it: remove it (the gardener's yes), then run again")
        return 1
    bad = T.premises()
    for b in bad:
        print(f"FAIL  premise: {b}")
    if bad:
        return 1
    if not T.TEST_MODE:
        print("SKIP  test_passport_wake.py: the gate's test mode is not set (BONSAI_GATE_TEST_MASTER_SALT, BONSAI_GATE_BIN); nothing was checked")
        return T.NOT_RUN
    made: list[Path] = []
    try:
        with tempfile.TemporaryDirectory(prefix="bonsai-passport-wake-test-") as t:
            tmp = Path(t)
            tried = fitting_salt(tmp)
            print(f"master salts tried until the guardian's key fits the base64url rows: {tried}" if tried else f"none of {MOST_SALTS} master salts gives a guardian's key for the base64url rows; the BP21 premise fails below")
            why = T.custody_ready(tmp)
            if why:
                print(f"SKIP  test_passport_wake.py: {why}; nothing was checked (skipped, not passed)")
                return T.NOT_RUN
            if not P.is_release(T.CORE):
                own = tmp / "leave-out-own.txt"
                own.write_text("\n".join(Path(os.path.relpath(HERE / n, T.CORE)).as_posix() for n in ("test_package.py", "test_passport_package.py", "test_passport_wake.py")) + "\n", encoding="utf-8")
                T.LEAVE = ("--leave-out", str(own))
            base = T.plant(tmp)
            reg = json.loads((base / "agents" / "registry.json").read_text())
            fps = {a["slug"]: a["fingerprint"] for a in reg["agents"]}
            run_all(base, tmp, fps, made)
    finally:
        for m in made:
            m.unlink(missing_ok=True)  # the builder copies this run planted itself

    failed = [r for r in T.RESULTS if not r[1]]
    print(f"\n{len(T.RESULTS) - len(failed)} of {len(T.RESULTS)} expectations hold")
    return 1 if failed else 0


def run_all(base: Path, tmp: Path, fps: dict[str, str], made: list[Path]) -> None:
    # ── BP20 the sealing key is the vouch's kin; the wake reads the vouch ────────────────────────────────────────────────────────────────────
    if section("BP20"):
        g20, _ = garden(base, tmp, "g20", "home-open")
        rc, out, p20 = PP.build(g20, tmp, "p20")
        vouch = json.loads((p20 / VOUCH).read_text(encoding="utf-8")) if p20 and (p20 / VOUCH).is_file() else {}
        kin_fp = vouch.get("body", {}).get("kin", {}).get("fingerprint")
        root_fp = vouch.get("body", {}).get("garden", {}).get("root-fingerprint", "")
        T.expect(
            "BP20a control: a vouch whose kin IS the key the package is sealed with builds (the fixture is honest: the vouch names fixkin's own fingerprint)",
            rc == 0 and p20 is not None and kin_fp == fps[SLUG],
            f"vouch kin {kin_fp}, fixkin {fps[SLUG]}\n{out}",
        )
        gx, _ = garden(base, tmp, "g20b", "home-open", real=False)
        foreign = [k for k in kins_of(json.loads((gx / "agents" / SLUG / PASSPORT).read_text(encoding="utf-8"))) if k != fps[SLUG]]
        rc, out = T.build(gx, "coded.json")
        T.expect(
            "BP20b a vouch whose kin is NOT the key the package is sealed with is refused by the builder, naming the sealing key and the vouch's kin, both in full; nothing is written",
            rc != 0 and bool(foreign) and "vouch" in out and "sealing key" in out and fps[SLUG] in out and all(k in out for k in foreign) and PP.nothing_written(gx),
            f"foreign kin {foreign}, sealing key {fps[SLUG]}\n{out}",
        )
        ge, _ = garden(base, tmp, "g20e", "home-open", newborn=True)
        rc, out = T.build(ge, "coded.json")
        by = "key-travels (every file of the body is sealed by the guardian, and a seal names its signer: the guardian's key is found in the sidecars before the sealing key is made)" if "key-travels" in out else "the sealing-key check" if "sealing key" in out else "nothing named"
        T.expect(
            f"BP20e a newborn's package sealed by the guardian as custodian, beside an open exit, is refused, by {by}; nothing is written",
            rc != 0 and ("key-travels" in out or "sealing key" in out) and PP.nothing_written(ge),
            out,
        )
        if p20 is not None and root_fp:
            home = tmp / "home20"
            vouch_pins(home, root_fp, **{SLUG: fps[SLUG]})
            rc, out = B.wake(p20, home)
            line = N.first_line(out)
            T.expect(
                "BP20c --keys bundle on the vouch package under the pin by root fingerprint: garden-ok, exit 0, the line names the signer's full fingerprint; never `ok`",
                rc == 0 and N.word(out) == "garden-ok" and f"sealed by {SLUG} {fps[SLUG]}" in line,
                out,
            )
            for k, (label, make, code) in enumerate((
                ("no pin at all", lambda h: None, "bundle-untrusted"),
                ("a pin for another slug", lambda h: vouch_pins(h, root_fp, **{"someone-else": fps[SLUG]}), "bundle-untrusted"),
                ("the pin in a file named by a garden ULID (P5's way)", lambda h: vouch_pins(h, root_fp, name="01M6Z6P00MVNZAGCZFF999MDXX.json", **{SLUG: fps[SLUG]}), "bundle-untrusted"),
                ("a pin that names another fingerprint", lambda h: vouch_pins(h, root_fp, **{SLUG: fps["fixother"]}), "pin-mismatch"),
            )):
                h = tmp / f"home20-{k}"
                h.mkdir(parents=True, exist_ok=True)
                make(h)
                rc, out = B.wake(p20, h)
                T.expect(f"BP20d --keys bundle on the vouch package, {label}: refused by its own word [{code}], never garden-ok", rc != 0 and f"[{code}]" in out and N.word(out) != "garden-ok", out)
            changed = tmp / "p20-changed"
            shutil.copytree(p20, changed)
            vf = changed / VOUCH
            raw = vf.read_bytes()
            vf.write_bytes(raw.replace(kin_fp.encode(), kin_fp[:-1].encode() + (b"0" if kin_fp[-1] != "0" else b"1"), 1))
            rc, out = B.wake(changed, home)
            T.expect(
                "BP20f one changed byte of identity/garden-vouch.json in a built package, woken under the right pin: refused by the manifest naming the file, never garden-ok (the vouch is under the owner's seal)",
                vf.read_bytes() != raw and rc != 0 and N.word(out) != "garden-ok" and "garden-vouch.json" in out,
                out,
            )
        else:
            T.expect("BP20c the vouch package is there to be woken (the rows below need it)", False, out)

    # ── BP21 S2: no other key of the pot's list rides, in any encoding, in any file or archive of a package that travels ─────────────────────
    g21 = guardian = None
    if section("BP21") or section("BM"):
        g21, _ = garden(base, tmp, "g21", "home-open")
        env_ = json.loads((g21 / "garden-attestation.json").read_text(encoding="utf-8"))
        body = env_["body"]
        guardian = body["guardian"]  # the garden's other keys: Bonsai's, and any other shin's; the three allowed are the kin's (the shin entry of fixkin), the root's, the gardener's
        shin = next(e for e in body["shin"] if e["fingerprint"] == fps["fixother"]) if any(e["fingerprint"] == fps["fixother"] for e in body["shin"]) else None
        g_raw = base64.b64decode(guardian["public-key"])
        # a foreign key whose standard base64 holds a `+` or a `/`: only then does base64url differ from base64, and a row for it is no longer a row for the other (`fitting_salt` has seen to it, and the premise row below holds it to that)
        url_raw = next((base64.b64decode(e["public-key"]) for e in [guardian, *body["shin"]] if e["fingerprint"] != fps[SLUG] and set(base64.b64encode(base64.b64decode(e["public-key"]))) & set(b"+/")), None)
        g_fp_raw = bytes.fromhex(guardian["fingerprint"])
        listing = (g21 / "garden-attestation.json").read_bytes()
        nobody = os.urandom(16).hex().encode()  # 32 hex digits that are nobody's
        quiet_text = b"nothing of the garden's keys\n"

    def with_payload(g: Path, name: str, data: bytes) -> str:
        (g / "payload.bin").write_bytes(data)
        T.commit(g)
        T.list_(g, name, "roll.md", [{"kind": "body", "slug": SLUG, "root": "f", "include": {"data/payload": "f:payload.bin"}}])
        return name

    if section("BP21"):
        escape1, escape2 = tmp / "escape-relative", tmp / "escape-absolute"
        # (label, bytes, the word it is refused by, text that must be in the refusal)
        key_travels = [
            ("the list re-serialised with another indent", json.dumps(env_, indent=4).encode(), "key-travels", ""),
            ("a subset of the list: the guardian's entry alone", json.dumps({"guardian": guardian}).encode(), "key-travels", "guardian"),
            ("the guardian's public key alone, in base64", guardian["public-key"].encode(), "key-travels", "guardian"),
            ("the guardian's public key alone, in hex", g_raw.hex().encode(), "key-travels", "guardian"),
            ("the guardian's public key alone, in upper-case hex", g_raw.hex().upper().encode(), "key-travels", "guardian"),
            ("a foreign public key alone, in base64url without padding (its base64 holds a + or a /)", base64.urlsafe_b64encode(url_raw or g_raw).rstrip(b"="), "key-travels", "key"),
            ("a foreign public key alone, in base64url with padding", base64.urlsafe_b64encode(url_raw or g_raw), "key-travels", "key"),
            ("the guardian's public key as raw bytes in a binary file", os.urandom(48) + g_raw + os.urandom(48), "key-travels", "guardian"),
            ("the guardian's fingerprint alone, in upper case", guardian["fingerprint"].upper().encode(), "key-travels", "guardian"),
            ("the guardian's fingerprint alone, in mixed case", guardian["fingerprint"][:16].upper().encode() + guardian["fingerprint"][16:].encode(), "key-travels", "guardian"),
            ("the guardian's fingerprint as raw bytes in a binary file", os.urandom(48) + g_fp_raw + os.urandom(48), "key-travels", "guardian"),
        ]
        T.expect("BP21 premise: this master salt's list holds a foreign key whose base64 has a + or a /, so the base64url rows are not rows for base64 (else they are vacuous)", url_raw is not None, "")
        if shin is not None:
            key_travels.append(("a shin's public key alone, in base64", shin["public-key"].encode(), "key-travels", "shin"))
        archives = [
            ("the list inside a zip (deflated) in the package: the archive question", zip_of([("list.json", listing)]), "key-travels", "payload!list.json"),
            ("the list inside a zip inside a zip", nested(2, listing), "key-travels", "inner.zip"),
            ("the list gzipped", gzip.compress(listing), "key-travels", ""),
            ("the list bzip2'd", bz2.compress(listing), "key-travels", ""),
            ("the list xz'd", lzma.compress(listing), "key-travels", ""),
            ("the list in a plain tar (stored as it is: found in the archive's own bytes)", tar_of([("pot/list.json", listing)]), "key-travels", ""),
            ("the list in a tar.gz", tar_of([("pot/list.json", listing)], "gz"), "key-travels", "payload!pot/list.json"),
            ("the list in a tar.bz2", tar_of([("pot/list.json", listing)], "bz2"), "key-travels", "payload!pot/list.json"),
            ("the list in a tar.xz", tar_of([("pot/list.json", listing)], "xz"), "key-travels", "payload!pot/list.json"),
            ("the list at the fourth level of zips in zips", nested(4, listing), "key-travels", ""),
            ("a zip member NAMED for the guardian's fingerprint (a zip's names are stored uncompressed: found in the archive's own bytes)", zip_of([(guardian["fingerprint"] + ".json", b"x")]), "key-travels", ""),
            ("a tar.gz member NAMED for the guardian's fingerprint (the names are compressed with the tarball)", tar_of([(guardian["fingerprint"] + ".json", b"x")], "gz"), "key-travels", guardian["fingerprint"][:8]),
            ("a tar.gz link member that POINTS at the guardian's fingerprint (read as a name, never followed)", gzip.compress(tar_with_link("../" + guardian["fingerprint"])), "key-travels", "link"),
            ("a zip whose member is named `../../x` holds the list (nothing is extracted)", zip_of([("../" * 40 + str(escape1).lstrip("/") + "/x", listing)]), "key-travels", ""),
            ("a zip whose member has an absolute name holds the list (nothing is extracted)", zip_of([(str(escape2 / "x"), listing)]), "key-travels", ""),
        ]
        unread = [
            ("a zip that cannot be read (random bytes after its magic)", b"PK\x03\x04" + os.urandom(64), "archive-unread"),
            ("a truncated zip", zip_of([("a.txt", quiet_text * 20)])[:-30], "archive-unread"),
            ("an encrypted zip", encrypted_zip(), "archive-unread"),
            ("a zip with a bad checksum", bad_crc_zip(), "archive-unread"),
            ("a truncated gzip", gzip.compress(quiet_text * 200)[:-20], "archive-unread"),
            ("zstd, a format the builder knows and does not open", b"\x28\xb5\x2f\xfd" + os.urandom(64), "archive-unread"),
            ("7z, a format the builder knows and does not open", b"7z\xbc\xaf\x27\x1c\x00\x04" + os.urandom(64), "archive-unread"),
            ("rar, a format the builder knows and does not open", b"Rar!\x1a\x07\x01\x00" + os.urandom(64), "archive-unread"),
            ("lz4, a format the builder knows and does not open", b"\x04\x22\x4d\x18" + os.urandom(64), "archive-unread"),
            ("a harmless zip at the FIFTH level (the fourth is opened, a fifth is refused, never skipped)", nested(5, quiet_text), "archive-unread"),
            ("a bomb: a gzip of 140 MiB of zeros, past the one budget of 128 MiB a whole package may inflate", gzip.compress(bytes(140 * 1024 * 1024), 1), "archive-unread"),
            ("a zip of 10,001 empty members, past the member bound", zip_of([(f"m{i}", b"") for i in range(10_001)]), "archive-unread"),
        ]
        controls = [
            ("the three keys the vouch carries, as fingerprints and public keys (the kin's, the root's, the gardener's)", "\n".join([body["gardener"]["fingerprint"], body["garden"]["root-fingerprint"], fps[SLUG], body["gardener"]["public-key"], body["garden"]["root-public-key"]]).encode()),
            ("a harmless zip", zip_of([("notes.txt", quiet_text)])),
            ("harmless archives four levels deep (the fourth is opened)", nested(4, quiet_text)),
            ("a harmless plain tar", tar_of([("notes.txt", quiet_text)])),
            ("a harmless tar.gz", tar_of([("notes.txt", quiet_text)], "gz")),
            ("a harmless tar.bz2", tar_of([("notes.txt", quiet_text)], "bz2")),
            ("a harmless tar.xz", tar_of([("notes.txt", quiet_text)], "xz")),
            ("a harmless gzip", gzip.compress(quiet_text)),
            ("a harmless bzip2", bz2.compress(quiet_text)),
            ("a harmless xz", lzma.compress(quiet_text)),
            ("a zip of a hundred empty members", zip_of([(f"m{i}", b"") for i in range(100)])),
            ("32 hex digits that are nobody's", nobody),
            ("a binary file of random bytes", os.urandom(4096)),
        ]
        # the whole list, byte for byte, as a file under another name keeps its own word: list-travels runs first
        lst = with_payload(g21, "s2-whole.json", listing)
        rc, out = T.build(g21, lst)
        T.expect("BP21 the list byte for byte under another name, beside an open exit: `list-travels` (the whole list keeps its word, found first), the file named; nothing is written", rc != 0 and "list-travels" in out and "data/payload" in out and PP.nothing_written(g21), out)
        for i, (label, data, word, hint) in enumerate([*[(a, b, c, d) for a, b, c, d in key_travels], *archives]):
            lst = with_payload(g21, f"s2-{i}.json", data)
            rc, out = T.build(g21, lst)
            T.expect(
                f"BP21 {label}, beside an open exit: refused `{word}`, the file named; nothing is written",
                rc != 0 and word in out and "data/payload" in out and hint in out and "list-travels" not in out and PP.nothing_written(g21),
                out,
            )
        T.expect("BP21 nothing was created outside the stage by the members named `../../x` and by an absolute path", not (escape1 / "x").exists() and not (escape2 / "x").exists(), f"{escape1 / 'x'} {escape2 / 'x'}")
        go, _ = garden(base, tmp, "g21o", "origin-open")
        lst = with_payload(go, "s2-origin.json", json.dumps(json.loads((go / "garden-attestation.json").read_bytes()), indent=4).encode())
        rc, out = T.build(go, lst)
        T.expect("BP21 the list re-serialised, beside an open exit in the ORIGIN form: refused `key-travels`, the file named; nothing is written", rc != 0 and "key-travels" in out and "data/payload" in out and PP.nothing_written(go), out)
        for i, (label, data, word) in enumerate(unread):
            lst = with_payload(g21, f"s2-u{i}.json", data)
            rc, out = T.build(g21, lst)
            T.expect(f"BP21 {label}, beside an open exit: refused `{word}`, the file named, its content unknown; nothing is written", rc != 0 and word in out and "data/payload" in out and PP.nothing_written(g21), out)
        bomb = [x for x in unread if "bomb" in x[0]][0]
        lst = with_payload(g21, "s2-bomb.json", bomb[1])
        rc, out = T.build(g21, lst)
        T.expect("BP21 and the bomb's refusal names the budget", rc != 0 and "budget of 134,217,728 bytes" in out, out)
        for i, (label, data) in enumerate(controls):
            gc, _ = garden(base, tmp, f"g21c{i}", "home-open")
            lst = with_payload(gc, "s2-control.json", data)
            rc, out, pc = PP.build(gc, tmp, f"p21c{i}", lst)
            T.expect(f"BP21 control: {label} builds, and rides byte for byte", rc == 0 and pc is not None and (pc / "data" / "payload").is_file() and (pc / "data" / "payload").read_bytes() == data, out)
        # the plugin: a package is the whole archive. A key of the list that is no unit of it, among the plugin's OWN files, is a key that travels; a sibling UNIT's seals name it and ride (BP17c)
        gp, _ = garden(base, tmp, "g21p", "home-open")
        plugin_with_file(gp, "plug.json", guardian["public-key"].encode())
        rc, out = T.build(gp, "plug.json")
        T.expect("BP21 over a PLUGIN: the guardian's public key among the plugin's own files, beside a kin with an open exit: refused `key-travels`, naming the file and the plugin; nothing is written", rc != 0 and "key-travels" in out and "data/guardian.txt" in out and PP.PLUGIN in out and PP.nothing_written(gp), out)
        gq, _ = garden(base, tmp, "g21q", "home-open")
        plugin_with_file(gq, "plug.json", quiet_text)
        rc, out = T.build(gq, "plug.json")
        T.expect("BP21 control: the same plugin with a harmless file among its own builds", rc == 0 and PP.plugin_dir(gq, tmp, "p21q") is not None, out)

    # ── BM each guard of the builder's two new gates, watched to fail ────────────────────────────────────────────────────────────────────────
    if section("BM"):
        def mutant(label: str, pairs: tuple[tuple[str, str], ...], data: bytes | None, expect, why: str, *, passport: str = "home-open", real: bool = True):
            if MUTANT and MUTANT not in label:
                return
            gm, _ = garden(base, tmp, f"bm-{label}", passport, real=real)
            lst = with_payload(gm, "m.json", data) if data is not None else "coded.json"
            m, reason = PP.builder_copy(label, pairs)
            if m is None:
                T.expect(f"BM {why}", False, reason)
                return
            made.append(m)
            rc, out = T.build(gm, lst, pkg=m)
            z = gm / "out" / "fixkin.zip"
            pm = T.extract(z, tmp / f"bm-pkg-{label}") if rc == 0 and z.is_file() else None
            T.expect(f"BM {why}", bool(expect(rc, out, pm, gm)), out)

        builds = lambda rc, out, pm, gm: rc == 0 and pm is not None

        mutant("sealing-key-check-off", (("            if fp != kin_fp:\n", "            if False:\n"),), None, builds,
               "the sealing key is held to the vouch's kin: a copy without the check builds a vouch package whose kin is not the key it is sealed with (BP20b's fixture)", real=False)

        def woken(rc, out, pm, gm):
            if rc != 0 or pm is None:
                return False
            home = tmp / "bm-home-closure"
            root_fp = json.loads((pm / VOUCH).read_text(encoding="utf-8"))["body"]["garden"]["root-fingerprint"]
            vouch_pins(home, root_fp, **{SLUG: fps[SLUG]})
            rc2, out2 = B.wake(pm, home)
            return rc2 != 0 and N.word(out2) != "garden-ok"
        mutant("verifier-lacks-the-vouch-reader", (('    (stage / "agents").mkdir(exist_ok=True)\n    # where the files were sealed', '    (idir / "bonsai-garden-sign" / "lib" / "passport-reader.mjs").unlink(missing_ok=True)\n    (stage / "agents").mkdir(exist_ok=True)\n    # where the files were sealed'),),
               None, woken, "the vouch reader travels in every package's verifier: a copy that leaves lib/passport-reader.mjs out builds a package that cannot wake under its own pin (BP20c)")

        mutant("key-search-off", (("        _refuse_key_travels(u, stage, pl)", "        pass"),), guardian["public-key"].encode(), builds,
               "S2 runs: a copy without it builds a package that carries the guardian's public key") if g21 is not None else None
        mutant("archives-not-opened", (("        kind = _archive_kind(data)\n        if kind is None:\n            return None\n        if kind.startswith(", "        kind = None\n        if kind is None:\n            return None\n        if kind.startswith("),), zip_of([("list.json", listing)]), builds,
               "archives are opened: a copy that takes every file for plain bytes builds a package whose zip holds the list")
        mutant("unreadable-archive-skipped", (('            raise _Unread(f"{where} cannot be opened ({type(e).__name__}: {str(e)[:100]})") from None', "            return None"),), b"PK\x03\x04" + os.urandom(64), builds,
               "an archive the builder cannot open is refused: a copy that skips it builds the package")
        mutant("unknown-format-skipped", (('            raise _Unread(f"{where} is {kind.split(\':\', 1)[1]}, a format the builder does not open")', "            return None"),), b"\x28\xb5\x2f\xfd" + os.urandom(64), builds,
               "a format the builder knows and does not open is refused: a copy that skips zstd builds the package")
        mutant("depth-unbounded", (("        if level >= ARCHIVE_DEPTH:", "        if False:"),), nested(5, quiet_text), builds,
               "the fifth level is refused: a copy without the depth bound opens it and builds")
        mutant("budget-never-spent", (("            self.budget -= len(chunk)\n", "            pass\n"),), gzip.compress(bytes(140 * 1024 * 1024), 1), builds,
               "the bytes inflated are counted against the one budget: a copy that never spends it builds the bomb")
        mutant("members-not-counted", (("        self.members += n\n", "        pass\n"),), zip_of([(f"m{i}", b"") for i in range(10_001)]), builds,
               "the members are counted: a copy that does not builds the zip of ten thousand and one")
        mutant("hex-is-case-sensitive", (('out.append((role, f"the {what}, hex", raw.hex().encode(), True))', 'out.append((role, f"the {what}, hex", raw.hex().encode(), False))'),), guardian["fingerprint"].upper().encode(), builds,
               "hex is searched in both cases: a copy that searches lower case only builds a package that carries the guardian's fingerprint in capitals")
        mutant("raw-bytes-not-searched", (('out.append((role, f"the {what}, raw bytes", raw, False))', "pass"),), os.urandom(48) + g_raw + os.urandom(48), builds,
               "raw bytes are searched: a copy that does not builds a binary file that holds the guardian's public key")
        mutant("base64url-not-searched", (('out.append((role, f"the {what}, base64url", base64.urlsafe_b64encode(raw).rstrip(b"="), False))', "pass"),), base64.urlsafe_b64encode(url_raw or g_raw).rstrip(b"="), builds,
               "base64url is searched: a copy that does not builds a package that carries a foreign public key in it")
        mutant("tar-member-names-not-read", (("                for text in (m.name, m.linkname):", "                for text in (m.linkname,):"),), tar_of([(guardian["fingerprint"] + ".json", b"x")], "gz"), builds,
               "a tarball member's name is searched: a copy that reads only the contents and the links builds a tar.gz with a member named for the guardian's fingerprint")
        mutant("link-targets-not-read", (("                for text in (m.name, m.linkname):", "                for text in (m.name,):"),), gzip.compress(tar_with_link("../" + guardian["fingerprint"])), builds,
               "a tar link's target is read as a name: a copy that reads the member's name alone builds a tar.gz whose link points at the guardian's fingerprint")
        # extraction to disk: a copy that writes each zip member where its name says; the member `../../x` lands outside the stage (the row looks where it would go)
        out_dir = tmp / "bm-escape"
        extract_to_disk = (
            ("                    with z.open(zi) as fh:\n                        member = self._read(fh, at)\n",
             "                    with z.open(zi) as fh:\n                        member = self._read(fh, at)\n                    (Path(self.stage) / zi.filename).parent.mkdir(parents=True, exist_ok=True)\n                    (Path(self.stage) / zi.filename).write_bytes(member)\n"),
            ("    search = _KeySearch(_key_needles(list(seen.values())))\n", "    search = _KeySearch(_key_needles(list(seen.values())))\n    search.stage = stage\n"),
        )
        mutant("members-extracted-to-disk", extract_to_disk, zip_of([("../" * 40 + str(out_dir).lstrip("/") + "/x", quiet_text)]),
               lambda rc, out, pm, gm: (out_dir / "x").exists(), "nothing is extracted: a copy that writes each member where its name says writes a member called `../../x` outside the stage")
        # over a plugin
        if not MUTANT or MUTANT in "plugin-key-search-off":
            gq, _ = garden(base, tmp, "bm-plugin", "home-open")
            plugin_with_file(gq, "plug.json", guardian["public-key"].encode())
            m, reason = PP.builder_copy("plugin-key-search-off", (("        _refuse_key_travels_plugin(name, travellers, units, stage, pl, head_name)", "        pass"),))
            if m is None:
                T.expect("BM S2 runs over the whole plugin", False, reason)
            else:
                made.append(m)
                rc, out = T.build(gq, "plug.json", pkg=m)
                T.expect("BM S2 runs over the whole plugin: a copy that searches each unit alone builds an archive whose own files hold the guardian's public key", rc == 0 and (gq / "out" / f"{PP.PLUGIN}.zip").is_file(), out)


if __name__ == "__main__":
    sys.exit(main())
