#!/usr/bin/env python3
# ---
# id: 01MAWE4W4HMJSDGMZF6ZZYYM51
# title: test-key-sources-py.py — which pair, set, proof and re-attestation a Python verifier uses
# type: script
# tended-by: baisai
# created: 2026-12-27
# updated: 2026-12-28
# copyright: © 2026 Bonsai Garden · bon-sai.garden
# ---
"""
test-key-sources-py.py — lib/key_sources.py against references/key-ledger-sources.md. The seals and statements of the shared
vectors are asked again with their papers in folders on disk; everything about pairs and the kept file uses keys made for this run and
thrown away with it. Nothing outside a temporary folder is read or written.

    python3 test-key-sources-py.py [--module PATH] [--quiet] [--first]
"""

from __future__ import annotations

import argparse
import base64
import fcntl
import importlib.util
import json
import multiprocessing
import shutil
import sys
import tempfile
import threading
from pathlib import Path

HERE = Path(__file__).resolve().parent
ap = argparse.ArgumentParser()
ap.add_argument("--module", default=str(HERE / "lib" / "key_sources.py"))
ap.add_argument("--quiet", action="store_true")
ap.add_argument("--first", action="store_true", help="stop at the first failure (for the mutants)")
A = ap.parse_args() if __name__ == "__main__" else ap.parse_args([])

sys.dont_write_bytecode = True


def load(path: str):
    spec = importlib.util.spec_from_file_location("key_sources_under_test", path)
    module = sys.modules[spec.name] = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def keep_one(module: str, folder: str, garden: str, pair: tuple, pins: dict, at: str) -> None:
    """One of two programs that write at once."""
    load(module).Kept(Path(folder)).keep(garden, pair, pins, at)


def main() -> int:
    from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
    S = load(A.module)
    K = S.K
    the_finder = S.find

    def find(*args, **kwargs):               # a finder that falls over gives a wrong answer, and its row fails (S.Garden asks this one too)
        try:
            return the_finder(*args, **kwargs)
        except IndexError as e:
            return S.Found(stop={"verdict": f"fell over: {e}", "reason": None}, message="")
    S.find = find
    T = Path(tempfile.mkdtemp(prefix="key-sources-"))
    count = {"all": 0, "failed": 0}

    def check(name: str, got, want=True) -> None:
        count["all"] += 1
        if got == want:
            if not A.quiet:
                print(f"  ok    {name}")
            return
        count["failed"] += 1
        print(f"  FAIL  {name}\n        want {want!r}\n        got  {got!r}")
        if A.first:
            print("FAILED: at the first failure")
            shutil.rmtree(T)
            sys.exit(1)

    def lay(files: dict) -> Path:
        d = Path(tempfile.mkdtemp(dir=T))
        for name, data in files.items():
            (d / name).parent.mkdir(parents=True, exist_ok=True)
            (d / name).write_bytes(data)
        return d

    # ── the shared vectors, their papers on disk ──
    V = json.loads((HERE / "fixtures" / "key-v2-vectors.json").read_bytes())

    def doc(section, name):
        if name in V["papersAsBytes"].get(section, {}):       # a paper's file, as its bytes
            return base64.b64decode(V["papersAsBytes"][section][name])
        return None if name is None else K.canonical(V[section][name]).encode("utf-8")

    def site_of(name):
        if name in V["papersAsBytes"]["pins"]:
            return doc("pins", name)
        return V["pins"][name]["site"] and K.canonical(V["pins"][name]["site"]).encode()

    def proof_file(name):
        if name in V["papersAsBytes"]["proofs"]:
            return doc("proofs", name)
        return json.dumps(V["proofs"][name], sort_keys=True, separators=(",", ":")).encode()     # S149 has no canonical form

    asked = 0
    for c in V["cases"]:
        if c["kind"] not in ("seal", "statement") or c["id"] == "S55":
            continue
        p = V["pins"][c["pins"]]
        seen = V["seen"][c["seen"]] if c["seen"] else {"certificate": None, "ledger": None}
        v = K.Verifier(dict(p, site=site_of(c["pins"])), c["at"], doc("certificates", c["certificate"]),
                       doc("ledgers", c["ledger"]), (doc("certificates", seen["certificate"]), doc("ledgers", seen["ledger"])), c["mode"])
        if v._stop or v._asked():
            continue                          # refused before any paper is looked for
        if c["kind"] == "seal":
            seal, data = V["seals"][c["seal"]], V["files"][c["file"]].encode()
            fp, name = seal["fingerprint"], K.seal_leaf(seal)["seal"]
        else:
            s = V["statements"][c["statement"]]
            data, signature = s["bytes"].encode(), s["signatures"][c["signature"]]
            fp, name = signature["fp"], f"{K.sha256(data)}-{signature['fp']}"
        entry, files = v._entries.get(fp) or {}, {}
        if c["frozen"] and entry.get("frozen"):
            files[f"frozen/{entry['frozen']}.json"] = doc("frozen", c["frozen"])
        if c["proof"]:
            files[f"proofs/{name}.json"] = proof_file(c["proof"])
        attest = c.get("attest")
        if attest:
            its_file = doc("attestations", attest["attestation"])
            word = json.loads(its_file) or {}
            files[f"re-attestations/{name}.json"] = its_file
            its = v._entries.get(word.get("signature", {}).get("fp")) or {}
            if attest["frozen"] and its.get("frozen"):
                files.setdefault(f"frozen/{its['frozen']}.json", doc("frozen", attest["frozen"]))
            if attest["proof"]:
                files[f"proofs/{K.sha256(K.signed_bytes(word['attestation']))}-{word['signature']['fp']}.json"] = \
                    proof_file(attest["proof"])
        places, found = [S.folder("a folder", lay(files))], S.Found(verifier=v)
        try:
            got = S.seal(found, seal, data, places) if c["kind"] == "seal" else S.statement(found, data, signature, places)
        except Exception as e:  # noqa: BLE001 — a finder that stops gives no verdict, and that is a failure like any other
            got = f"stopped: {type(e).__name__}"
        # A paper for something else was not found, by the page; the vectors hand it over by name.
        # Nor was one that cannot be read (W18). By name it stays malformed.
        missing = {"frozen-set-not-named": "no-frozen-set", "proof-other-leaf": "no-proof", "frozen-set-malformed": "no-frozen-set",
                   "proof-malformed": "no-proof"}
        want = dict(c["want"])
        if want["reason"] in missing:
            want["reason"] = missing[want["reason"]]
            want["verdict"] = "proof-unavailable" if want["verdict"] == "retired-unproven" else want["verdict"]
        if want["reason"] == "re-attestation-refused":
            read = attest["attestation"] not in V["papersAsBytes"]["attestations"]        # one that cannot be read covers nothing
            covers = read and K.leaf_hash({**K.seal_leaf(seal), "window": True}) in word["attestation"].get("leaves", []) \
                if c["kind"] == "seal" else True
            want["reason"] = want["reason"] if covers else "needs-re-attestation"
        check(f"{c['id']} with its papers on disk", got, want)
        asked += 1
    check("the vectors asked this way are not few", asked >= 60, True)

    # ── a garden of its own, with keys made for this run ──
    GARDEN = "01THR0WAWAYGARDEN000000001"[:26].replace("O", "0")
    START, NOW, LATER, END = "2030-01-01T00:00:00Z", "2030-02-01T00:00:00Z", "2030-03-01T00:00:00Z", "2030-06-01T00:00:00Z"

    class Key:
        def __init__(self, holder, role):
            self.secret, self.holder, self.role = Ed25519PrivateKey.generate(), holder, role
            self.pk = self.secret.public_key().public_bytes_raw().hex()
            self.fp = K.fingerprint(self.pk)

        def entry(self, **more):
            return {"fp": self.fp, "pk": self.pk, "holder": self.holder, "role": self.role, "status": "active", "from": START,
                    "until": None, "since": None, "successor": None, **more}

        def sign(self, m):
            return {"fp": self.fp, "sig": base64.b64encode(self.secret.sign(m)).decode()}

    def signed(name, body, *keys):
        return K.canonical({name: body, "signatures": [{"role": k.role, **k.sign(K.signed_bytes(body))} for k in keys]}).encode()

    def named(document, name):
        return K.sha256(K.signed_bytes(json.loads(document)[name]))

    root, root2 = Key("garden", "garden-root"), Key("garden", "garden-root")
    person, person2, kin, lost = Key("gardener", "person"), Key("gardener", "person"), Key("alpha", "kin"), Key("alpha", "kin")
    by_fp = lambda entries: sorted(entries, key=lambda e: e["fp"])  # noqa: E731
    more = {"epoch": 2, "frozen": None, "bond": False}

    def certificate(r=root, p=person, seq=1, previous=None, garden=GARDEN, issued=START, expires="2034-01-01T00:00:00Z", ended=()):
        return signed("certificate", {"format": K.CERTIFICATE, "garden": garden, "seq": seq, "issued": issued, "expires": expires,
                                      "previous": previous, "keys": by_fp([r.entry(), p.entry(), *ended])}, r)

    def ledger(cert, entries, seq=1, previous=None, by=(root, person), issued=START, expires=END):
        body = json.loads(cert)["certificate"]
        return signed("ledger", {"format": K.LEDGER, "garden": body["garden"], "epoch": 2, "seq": seq, "issued": issued, "expires": expires,
                                 "previous": previous, "certificate": named(cert, "certificate"), "keys": by_fp(entries)}, *by)

    def pin(r=root, garden=GARDEN):
        return {"release": {"garden": garden, "root": r.fp}, "site": None, "verifiers": []}

    def place(name, pair):
        return S.folder(name, lay({f: d for f, d in zip(("certificate.json", "ledger.json"), pair) if d}))

    def short(found):
        return (found.source, (found.stop or {}).get("verdict"), (found.stop or {}).get("reason"))

    def kept_with(pair=None, raw=None, garden=GARDEN):
        k = S.Kept(Path(tempfile.mkdtemp(dir=T)))
        if pair or raw is not None:
            both = raw if raw is not None else K.canonical({"certificate": json.loads(pair[0]), "ledger": json.loads(pair[1])}).encode()
            k.path(garden).write_bytes(both)
        return k

    S._now = lambda: NOW                      # the real clock, as far as this program knows
    cert, entries = certificate(), [kin.entry(**more)]
    one = (cert, ledger(cert, entries))
    two = (cert, ledger(cert, entries, 2, named(one[1], "ledger"), issued="2030-01-10T00:00:00Z"))
    fork = (cert, ledger(cert, entries, 2, named(one[1], "ledger"), issued="2030-01-11T00:00:00Z"))
    PACKAGE, GARDENS = S.PACKAGE, S.GARDEN

    check("nothing anywhere: no pair, no refusal, no word", S.find([place(PACKAGE, (None, None))], pin(), kept_with()), S.Found())
    check("the pins this program is built with name no root yet", S.PINS, {"release": None, "site": None, "verifiers": []})
    check("so a pair found today is refused", short(S.find([place(PACKAGE, one)], None, kept_with())), (None, "ledger-refused", "no-root-pin"))
    for name, places, want in (("one pair", [(PACKAGE, one)], PACKAGE), ("a newer one after it", [(PACKAGE, one), (GARDENS, two)], GARDENS),
                               ("an older one after it", [(PACKAGE, two), (GARDENS, one)], PACKAGE),
                               ("the same twice", [(PACKAGE, two), (GARDENS, two)], PACKAGE)):
        found = S.find([place(*p) for p in places], pin(), kept_with())
        check(f"{name}: the pair used", (short(found), found.notes), ((want, None, None), []))
    found = S.find([place(PACKAGE, two), place(GARDENS, fork)], pin(), kept_with())
    check("a contradiction stops", (found.verifier, short(found)[1:]), (None, ("ledger-refused", "seq-fork")))
    check("and names both sources, numbers and hashes", all(x in (found.message or "") for x in (
        PACKAGE, GARDENS, "ledger 2", "certificate 1", named(two[1], "ledger"), named(fork[1], "ledger"))), True)

    bad = (cert, two[1][:-2])
    found = S.find([place(PACKAGE, bad), place(GARDENS, one)], pin(), kept_with())
    check("a damaged source is reported, and the next one is used", (short(found), found.notes),
          ((GARDENS, None, None), [f"{PACKAGE}: ledger-refused, not-canonical"]))
    found = S.find([place(PACKAGE, bad)], pin(), kept_with())
    check("the only pair is a bad one: refused, not today's path", (found.verifier, short(found)[1:]), (None, ("ledger-refused", "not-canonical")))
    found = S.find([place(PACKAGE, (None, one[1]))], pin(), kept_with())
    check("a ledger without its certificate is refused when it is all there is", short(found)[1:], ("ledger-refused", "no-certificate"))
    folder_ = lay({})
    (folder_ / "certificate.json").mkdir()
    found = S.find([S.folder(PACKAGE, folder_), place(GARDENS, one)], pin(), kept_with())
    check("a source that cannot be read is reported, and the next one is used", (found.source, len(found.notes)), (GARDENS, 1))
    found = S.find([S.folder(PACKAGE, folder_)], pin(), kept_with())
    check("W16: the only one, and it cannot be opened", (short(found)[1:], found.own, str(folder_) in (found.message or ""), found.lists_all), (("ledger-damaged", None), True, True, False))
    found = S.find([place(PACKAGE, bad), S.folder(GARDENS, folder_)], pin(), kept_with())
    check("W16: a pair that opens and is wrong inside keeps the format's word", (short(found)[1:], found.own), (("ledger-refused", "not-canonical"), False))
    no_answer = S.Place(S.SITE, lambda kind, key=None: (_ for _ in ()).throw(TimeoutError("timed out")))
    found = S.find([no_answer], pin(), kept_with(), ships=True)
    check("W16: the site does not answer: that is no pair", (short(found)[1:], len(found.notes)), (("no-ledger", None), 1))
    found = S.find([place(PACKAGE, (cert, None))], pin(), kept_with())
    check("W1: a certificate alone and no ledger anywhere: refused by this program's own word", (short(found)[1:], found.own), (("ledger-missing", None), True))
    lapsed_cert = certificate(expires="2030-01-31T00:00:00Z")
    check("W1: one that has run out says so first", short(S.find([place(PACKAGE, (lapsed_cert, None))], pin(), kept_with()))[1:], ("lapsed", "certificate"))
    found = S.find([place(PACKAGE, (None, one[1])), place(GARDENS, bad)], pin(), kept_with())
    check("W1: of two bad pairs the first source gives the reason, and both are said", (short(found)[1:], len(found.notes)), (("ledger-refused", "no-certificate"), 2))

    newer_cert = certificate(p=person2, seq=2, previous=named(cert, "certificate"), issued="2030-01-20T00:00:00Z")
    found = S.find([place(PACKAGE, one), place(GARDENS, (newer_cert, None))], pin(), kept_with())
    check("a newer certificate alone is not ignored", short(found)[1:], ("ledger-refused", "certificate-mismatch"))
    found = S.find([place(GARDENS, (newer_cert, None)), place(PACKAGE, one)], pin(), kept_with())
    check("in whichever order the sources stand", short(found)[1:], ("ledger-refused", "certificate-mismatch"))
    repaired = (newer_cert, ledger(newer_cert, entries, 1, None, (root, person2), "2030-01-20T00:00:00Z"))
    found = S.find([place(PACKAGE, two), place(GARDENS, repaired)], pin(), kept_with())
    check("after a stolen person key the repaired ledger is newer, though its number is lower", short(found), (GARDENS, None, None))
    found = S.find([place(PACKAGE, repaired), place(GARDENS, (cert, None))], pin(), kept_with())
    check("an older certificate alone is passed over", short(found), (PACKAGE, None, None))

    # ── named by hand ──
    k = kept_with(one)
    before = k.path(GARDEN).read_bytes()
    found = S.find([place(PACKAGE, one), place(GARDENS, bad)], pin(), k, by_hand=two)
    check("a pair named by hand takes the place of the garden's copy", (short(found), found.notes), (("named by hand", None, None), []))
    check("and is not kept", k.path(GARDEN).read_bytes(), before)
    check("one that is only older is refused, for a person named it", short(S.find([], pin(), kept_with(two), by_hand=one))[1:],
          ("ledger-refused", "seq-behind"))
    found = S.find([], pin(), kept_with(), by_hand=(cert, None))
    check("a certificate named by hand, and no ledger anywhere", (short(found)[1:], found.own, found.verifier), (("ledger-missing", None), True, None))
    found = S.find([], pin(), kept_with(one), by_hand=(cert, None))
    check("with one held, that ledger is the one", (short(found), K.canonical(found.verifier._ledger).encode()), (("named by hand", None, None), one[1]))

    alone = place(PACKAGE, (newer_cert, None))
    found = S.find([alone], pin(), kept_with(), by_hand=one)
    check("R20: an older pair named by hand, a newer certificate alone in the package", (short(found)[1:], found.verifier, PACKAGE in (found.message or "")),
          (("ledger-refused", "seq-behind"), None, True))
    check("R20: the same with the older pair kept", short(S.find([alone], pin(), kept_with(one), by_hand=one))[1:], ("ledger-refused", "seq-behind"))
    check("R20: the same with its certificate alone named by hand", short(S.find([alone], pin(), kept_with(one), by_hand=(cert, None)))[1:], ("ledger-refused", "seq-behind"))
    check("W20: the pair that goes with the newer certificate, named by hand, is good beside an older kept one",
          short(S.find([alone], pin(), kept_with(one), by_hand=repaired)), ("named by hand", None, None))
    # W25: two certificates, each truly signed, that cannot both stand, and a good pair named by hand
    other_cert = certificate(p=person2, seq=2, previous=named(cert, "certificate"), issued="2030-01-21T00:00:00Z")
    forked = lambda by_hand: S.find([place(PACKAGE, (other_cert, None))], pin(), kept_with(repaired), by_hand=by_hand)  # noqa: E731
    next_cert = certificate(p=person2, seq=3, previous=named(newer_cert, "certificate"), issued="2030-01-25T00:00:00Z")
    far_cert = certificate(p=person2, seq=4, previous=named(next_cert, "certificate"), issued="2030-01-27T00:00:00Z")
    under = lambda c, n, by=(root, person2): (c, ledger(c, entries, n, named(repaired[1], "ledger"), by, json.loads(c)["certificate"]["issued"]))  # noqa: E731
    for how, pair_ in (("one certificate on", under(next_cert, 2)), ("two on", under(far_cert, 2)), ("its certificate alone", (newer_cert, None)), ("an older certificate alone", (cert, None))):
        found = forked(pair_)
        check(f"W25: a certificate alone contradicts the kept pair, and by hand a good pair, {how}",
              (short(found)[1:], found.verifier, all(x in (found.message or "") for x in ("the kept pair", PACKAGE))), (("ledger-refused", "seq-fork"), None, True))
    check("W25: a pair by hand that is bad in itself keeps its own reason", short(forked(under(next_cert, 2, (root,))))[1:], ("ledger-refused", "person-signature"))
    check("W25: a certificate alone that is only older is no contradiction",
          short(S.find([place(PACKAGE, (cert, None))], pin(), kept_with(repaired), by_hand=repaired)), ("named by hand", None, None))
    # W21: a certificate alone is no bad pair
    cut = place(GARDENS, bad)
    found = S.find([place(PACKAGE, (cert, None)), cut], pin(), kept_with())
    check("W21: a certificate alone in the package, a truncated ledger in the garden's folder: the bad pair's word", (short(found)[1:], found.own), (("ledger-refused", "not-canonical"), False))
    found = S.find([place(PACKAGE, (newer_cert, None)), place(GARDENS, (other_cert, None))], pin(), kept_with())
    check("two certificates alone that contradict each other, and nothing else", (short(found)[1:], all(x in (found.message or "") for x in (PACKAGE, GARDENS))),
          (("ledger-refused", "seq-fork"), True))
    check("the same beside a bad pair", short(S.find([place(PACKAGE, (newer_cert, None)), place(GARDENS, (other_cert, None)), place(S.RUNNING, bad)], pin(), kept_with()))[1:],
          ("ledger-refused", "seq-fork"))
    for order in ((cert, newer_cert), (newer_cert, cert)):
        check("two certificates alone, one after the other: only the ledger is missing",
              short(S.find([place(n, (c, None)) for n, c in zip((PACKAGE, GARDENS), order)], pin(), kept_with()))[1:], ("ledger-missing", None))
    check("three alone: the third is held against the newer of the first two",
          short(S.find([place(PACKAGE, (cert, None)), place(GARDENS, (newer_cert, None)), place(S.RUNNING, (other_cert, None))], pin(), kept_with()))[1:], ("ledger-refused", "seq-fork"))
    found = S.find([alone, place(GARDENS, fork)], pin(), kept_with(two))
    check("W20: two pairs that contradict each other go before a certificate alone",
          (short(found)[1:], all(x in (found.message or "") for x in ("the kept pair", GARDENS))), (("ledger-refused", "seq-fork"), True))

    # ── the kept pair ──
    k = kept_with()
    S.find([place(PACKAGE, one)], pin(), k)
    check("a pair that passed is kept, whole", k.read(GARDEN), (one, None))
    S.find([place(PACKAGE, two)], pin(), k)
    check("a newer one takes its place", k.read(GARDEN), (two, None))
    found = S.find([place(PACKAGE, one)], pin(), k)
    check("an older bundle does not go back", (short(found), k.read(GARDEN)[0]), ((k.name, None, None), two))
    check("no draft is left behind", sorted(p.name for p in k.directory.iterdir()), [".lock", f"{GARDEN}.json"])
    k = kept_with()
    S.find([place(PACKAGE, one)], pin(), k, at=NOW)
    check("with a time of the caller's own nothing is kept", list(k.directory.iterdir()), [])
    S.find([place(PACKAGE, one)], pin(), k, mode="test")
    check("nor in a test", list(k.directory.iterdir()), [])
    S.find([place(PACKAGE, bad)], pin(), k)
    check("nor a pair that did not pass", list(k.directory.iterdir()), [])
    for garden in ("../x", "a/b", "THROWAWAYGARDEN", GARDEN.lower(), GARDEN + "\n"):
        other = certificate(garden=garden)
        k = kept_with()
        found = S.find([place(PACKAGE, (other, ledger(other, entries)))], pin(garden=garden), k)
        check(f"a garden id {garden!r} writes nothing", (list(k.directory.iterdir()), list(T.glob("x*"))), ([], []))
    late = {**json.loads(one[1])["ledger"], "issued": "9999-12-31T00:00:00Z", "expires": "9999-12-31T23:59:59Z"}
    last_day = K.canonical({"certificate": json.loads(cert), "ledger": {**json.loads(one[1]), "ledger": late}}).encode()      # its signatures are the old ones
    for name, raw in (("no JSON", b"no"), ("cut short", before[:-3]), ("without its ledger", b'{"certificate":{}}'), ("an empty file", b""),
                      ("a badly signed ledger issued on the last day there is", last_day),
                      ("signatures that do not hold", before.replace(person.sign(K.signed_bytes(json.loads(one[1])["ledger"]))["sig"].encode(),
                                                                     person.sign(b"").get("sig").encode()))):
        k = kept_with(raw=raw)
        for turn in ("first", "second"):
            found = S.find([place(PACKAGE, one)], pin(), k)
            check(f"W9: a kept file of {name}, the {turn} run: reported, the bundle is used, and not a byte of the file changes",
                  (short(found), len(found.notes), k.path(GARDEN).read_bytes() == raw), ((PACKAGE, None, None), 1, True))
        check(f"W9: {name}: the note names the file and says to move it", all(x in " ".join(found.notes) for x in (str(k.path(GARDEN)), "older ledger", "move the file aside", "Do not delete")))
        found = S.find([place(PACKAGE, bad)], pin(), k)
        check(f"W16: {name}, and a bad bundle: the kept one comes first, by its path", (short(found)[1:], found.own, str(k.path(GARDEN)) in (found.message or "")),
              (("ledger-damaged", None), True, True))
        found = S.find([], pin(), k)
        check(f"W16: {name}, and nothing else: refused", (short(found)[1:], found.own, found.lists_all), (("ledger-damaged", None), True, False))
        k.keep(GARDEN, one, pin(), NOW)
        check(f"W9: {name}: the writer itself leaves it", k.path(GARDEN).read_bytes(), raw)
    raised = {name: before.replace(old, old[:-1] + b"2") for name, old in (("the ledger", b"bonsai-garden-key-ledger/1"),
                                                                           ("the certificate", b"bonsai-garden-root-certificate/1"))}
    for name, raw in raised.items():
        k = kept_with(raw=raw)
        found = S.find([place(PACKAGE, one)], pin(), k)
        check(f"W4: a kept pair with {name} in a later format stops",
              (short(found)[1:], found.own, found.verifier, k.path(GARDEN).read_bytes() == raw), (("ledger-too-new", None), True, None, True))
        check(f"W4: {name}: the message names the file and both possibilities",
              all(x in (found.message or "") for x in (str(k.path(GARDEN)), "must be updated", "not genuine")))
        k.keep(GARDEN, one, pin(), NOW)
        check(f"W4: {name}: nor does the writer touch it", k.path(GARDEN).read_bytes(), raw)
    for name, line in (("version 0", b"bonsai-garden-key-ledger/0"), ("02", b"bonsai-garden-key-ledger/02"), ("another name", b"bonsai-garden-other/2")):
        found = S.find([place(PACKAGE, one)], pin(), kept_with(raw=before.replace(b"bonsai-garden-key-ledger/1", line)))
        check(f"W4: a format line of {name} is damage, and no later format", (short(found), len(found.notes)), ((PACKAGE, None, None), 1))
    for i, old in enumerate((b"root-certificate/1", b"key-ledger/1")):
        later = tuple(d.replace(old, old[:-1] + b"2") for d in one)
        found = S.find([place(PACKAGE, later)], pin(), kept_with())
        check(f"W5: a bundled pair in a later format, and nothing else ({i})", (short(found)[1:], found.own), (("ledger-too-new", None), True))
        check(f"W5: it names the place and both possibilities ({i})", all(x in (found.message or "") for x in (str(T), "must be updated", "not genuine")))
        found = S.find([place(PACKAGE, later), place(GARDENS, one)], pin(), kept_with())
        check(f"W5: beside a good one it is reported ({i})", (short(found), len(found.notes)), ((GARDENS, None, None), 1))
        check(f"W5: from the site it is no pair ({i})", S.find([place(S.SITE, later)], pin(), kept_with()).stop, None)
    for name, sent in (("a certificate alone", (cert, None)), ("a ledger alone", (None, one[1])), ("an error page", (b"<html>", b"<html>"))):
        found = S.find([place(S.SITE, sent)], pin(), kept_with())
        check(f"W1: the site sends {name}: no pair, today's path", (found.verifier, found.stop, len(found.notes)), (None, None, 1))
    check("W1: the site sends a pair that is not ours", short(S.find([place(S.SITE, one)], pin(root2), kept_with()))[1:], ("ledger-refused", "root-not-pinned"))
    k = kept_with(one)
    k.directory.chmod(0o500)
    try:
        found = S.find([place(PACKAGE, two)], pin(), k)
        got = short(found), len(found.notes)
    except OSError as e:
        got = repr(e)
    k.directory.chmod(0o700)
    check("a folder that cannot be written changes no verdict, and is said", got, ((PACKAGE, None, None), 1))
    check("the fixture garden names no kept file", kept_with().path(K.FIXTURE_GARDEN), None)

    ran_out = (cert, ledger(cert, entries, 2, named(one[1], "ledger"), expires="2030-01-31T00:00:00Z"))
    found = S.find([place(PACKAGE, one)], pin(), kept_with(ran_out))
    check("a kept pair that has run out, and an older bundle that has not", short(found)[1:], ("lapsed", "ledger"))

    new_cert = certificate(root2, person, 2, named(cert, "certificate"), issued="2030-01-20T00:00:00Z")
    under_new = (new_cert, ledger(new_cert, entries, 2, named(one[1], "ledger"), (root2, person), "2030-01-20T00:00:00Z"))
    k = kept_with(one)
    check("the new root, a kept pair under the old one: the new pair is used", short(S.find([place(PACKAGE, under_new)], pin(root2), k)),
          (PACKAGE, None, None))
    check("and kept in its place", k.read(GARDEN)[0], under_new)
    behind = (new_cert, ledger(new_cert, entries, 1, None, (root2, person), "2030-01-20T00:00:00Z"))
    check("the old pair is compared with, whatever its root", short(S.find([place(PACKAGE, behind)], pin(root2), kept_with(two)))[1], "ledger-refused")
    check("the new root, and no source has a pair under it", short(S.find([], pin(root2), kept_with(one)))[1:], ("ledger-refused", "root-not-pinned"))
    found = S.find([place(PACKAGE, one), place(GARDENS, under_new)], pin(), kept_with(one))
    check("an older program that meets a pair under a new root goes on, and says so",
          (short(found), found.notes), (("the kept pair", None, None), [f"{GARDENS}: ledger-refused, root-not-pinned"]))
    k = kept_with(under_new)
    found = S.find([place(PACKAGE, one)], pin(), k)
    check("an older program that meets a kept pair under a new root stops, and says why",
          (short(found)[1:], "must be updated" in (found.message or ""), k.read(GARDEN)[0] == under_new), (("ledger-refused", "root-not-pinned"), True, True))

    for turn in range(3):
        k = kept_with()
        runs = [multiprocessing.get_context("spawn").Process(target=keep_one, args=(A.module, str(k.directory), GARDEN, p, pin(), NOW))
                for p in ((one, two) if turn % 2 else (two, one))]
        for r in runs:
            r.start()
        for r in runs:
            r.join()
        check(f"two programs at once, turn {turn + 1}: the newer pair stays", k.read(GARDEN)[0] == two, True)

    k = kept_with()
    with open(k.directory / ".lock", "a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        writer = threading.Thread(target=k.keep, args=(GARDEN, one, pin(), NOW))
        writer.start()
        writer.join(0.3)
        check("while another program holds the lock nothing is written", (writer.is_alive(), k.read(GARDEN)[0]), (True, None))
        k.path(GARDEN).write_bytes(K.canonical({"certificate": json.loads(two[0]), "ledger": json.loads(two[1])}).encode())
    writer.join()
    check("and after it the newer pair, written meanwhile, stays", k.read(GARDEN)[0] == two, True)

    c = next(c for c in V["cases"] if c["want"]["reason"] == "root-pin-conflict" and c["ledger"])
    p = V["pins"][c["pins"]]
    found = S.find([place(PACKAGE, (doc("certificates", c["certificate"]), doc("ledgers", c["ledger"])))],
                   dict(p, site=K.canonical(p["site"]).encode()), at=c["at"], mode=c["mode"])
    check("a release and a site that name two roots stop everything", (found.verifier, short(found)[1:]), (None, ("ledger-refused", "root-pin-conflict")))

    c = next(c for c in V["cases"] if c["id"] == "S122")       # a repair, and here only the certificate of the pair before it is held
    p = V["pins"][c["pins"]]
    v = K.Verifier(dict(p, site=site_of(c["pins"])), c["at"], doc("certificates", c["certificate"]), doc("ledgers", c["ledger"]),
                   (doc("certificates", V["seen"][c["seen"]]["certificate"]), None), c["mode"])
    got = v.seal(V["seals"][c["seal"]], V["files"][c["file"]].encode(), doc("frozen", c["frozen"]), V["proofs"][c["proof"]] if c["proof"] else None)
    check("R34: S122 with the certificate alone held: no list of keys is compared", (got["verdict"], got["reason"]), ("retired-unproven", "frozen-set-unsigned"))

    # ── an answer rests on the certificate alone (R18) ──
    site = Ed25519PrivateKey.generate()
    body = {"signer": "alpha", "kanji": "栽培家"}
    body["response_sig"] = base64.b64encode(site.sign(K.canonical(body).encode())).decode()
    sent = json.dumps(body, ensure_ascii=False, indent=1).encode()
    with_site = dict(pin(), verifiers=[site.public_key().public_bytes_raw().hex()])
    late_cert = certificate(p=person2, seq=1, issued="2030-01-02T00:00:00Z")
    for name, places, want in (("a good pair", [(PACKAGE, one)], "answer-believed"), ("a bad ledger", [(PACKAGE, bad)], "answer-believed"),
                               ("a ledger that ran out", [(PACKAGE, ran_out)], "answer-believed"),
                               ("a bad certificate", [(PACKAGE, (cert[:-2], one[1]))], "ledger-refused"),
                               ("two certificates that contradict, after a bad ledger", [("another folder", bad), (PACKAGE, one), (GARDENS, (late_cert, ledger(late_cert, entries, by=(root, person2))))],
                                "ledger-refused")):
        got = S.answer(S.find([place(*x) for x in places], with_site, kept_with()), sent)
        check(f"an answer, under {name}", (got or {}).get("verdict"), want)
    check("an answer that was changed", S.answer(S.find([place(PACKAGE, one)], with_site, kept_with()), sent.replace(b"alpha", b"b"))["verdict"], "answer-refused")
    lone_cert = S.find([place(PACKAGE, (cert, None))], with_site, kept_with())
    check("an answer needs no ledger, though everything else does", (lone_cert.stop["verdict"], S.answer(lone_cert, sent)["verdict"]), ("ledger-missing", "answer-believed"))
    same = S.find([place(PACKAGE, (cert, None))], with_site, kept_with(ran_out))
    check("R18: the kept ledger has run out, and its own certificate lies alone in the package: no contradiction, and an answer is believed",
          (short(same), same.message, S.answer(same, sent)["verdict"]), (("the kept pair", "lapsed", "ledger"), None, "answer-believed"))
    check("R20: no answer under an older pair named by hand, beside a newer certificate",
          S.answer(S.find([place(PACKAGE, (newer_cert, None))], with_site, kept_with(), by_hand=one), sent)["verdict"], "ledger-refused")
    check("bytes that are no text", S.answer(S.find([place(PACKAGE, one)], with_site, kept_with()), b"\xff")["verdict"], "answer-refused")

    # ── the gardener's pin file ──
    def pin_file(raw=None, **d):
        folder = Path(tempfile.mkdtemp(dir=T))
        (folder / f"{GARDEN}.json").write_bytes(raw if raw is not None else json.dumps(d).encode())
        return folder

    none = {"release": None, "site": None, "verifiers": []}
    kin_pins = {"garden": GARDEN, "pins": {"alpha": kin.fp}}
    asked_with = lambda pins, files, pair=one: S.find([place(PACKAGE, pair)], pins, kept_with(), garden=GARDEN, pin_files=files)  # noqa: E731
    found = asked_with(none, pin_file(**kin_pins, root=root.fp))
    check("pin file: its root is a release pin, and that is said", (short(found), (found.verifier and found.verifier.documents() or {}).get("pin"), "pin file" in " ".join(found.notes)),
          ((PACKAGE, None, None), "release", True))
    check("pin file: it agrees with the release", (short(asked_with(pin(), pin_file(**kin_pins, root=root.fp)))), (PACKAGE, None, None))
    check("pin file: it names another root than the release", short(asked_with(pin(), pin_file(**kin_pins, root=root2.fp)))[1:], ("ledger-refused", "root-pin-conflict"))
    for name, files in (("another root", pin_file(**kin_pins, root=root2.fp)), ("no JSON", pin_file(raw=b"{"))):
        check(f"W16: no pair anywhere, and a pin file with {name}: today's path", asked_with(pin(), files, (None, None)), S.Found())
        found = S.find([], pin(), kept_with(), garden=GARDEN, pin_files=files, ships=True)
        check(f"W16: the same in a release that ships a pair: {name}", short(found)[1:], ("no-ledger", None))
    k = kept_with(raw=raised["the ledger"])
    found = S.find([], pin(), k, pin_files=pin_file(raw=b"{"))
    check("W16: the pin file goes before a kept pair in a later format", short(found)[1:], ("pin-file", None))
    found = S.find([], pin(), k, pin_files=pin_file(**kin_pins, root=root2.fp))
    check("W16: and so do two pins that differ", short(found)[1:], ("ledger-refused", "root-pin-conflict"))
    found = S.find([place(PACKAGE, two), place(GARDENS, fork)], pin(), k)
    check("W16: two pins that differ go before a bad pair too", short(S.find([place(PACKAGE, (b"{}", b"{}"))], pin(), kept_with(), garden=GARDEN,
          pin_files=pin_file(**kin_pins, root=root2.fp)))[1:], ("ledger-refused", "root-pin-conflict"))
    for i, pair_ in enumerate(((cert, one[1].replace(b"key-ledger/1", b"key-ledger/2")), (cert.replace(b"certificate/1", b"certificate/2"), one[1]))):
        by_name = S.find([place(PACKAGE, one)], pin(), kept_with(one), by_hand=pair_)
        check(f"W16: a pair named by hand in a later format, beside a good kept one ({i})", (short(by_name)[1:], by_name.own, by_name.verifier),
              (("ledger-too-new", None), True, None))
    by_name = S.find([], pin(), kept_with(one), garden=GARDEN, pin_files=pin_file(**kin_pins, root=root2.fp), by_hand=(cert, one[1].replace(b"key-ledger/1", b"key-ledger/2")))
    check("W16: the pins go before that one as well", short(by_name)[1:], ("ledger-refused", "root-pin-conflict"))
    check("W16: a kept pair in a later format goes before a contradiction", short(found)[1:], ("ledger-too-new", None))
    site_pin = {"format": K.ROOT_PIN, "garden": GARDEN, "root": root2.fp, "issued": START, "expires": END}
    m = K.signed_bytes(site_pin)
    raw_site = K.canonical({"pin": site_pin, "signature": {"fp": K.fingerprint(site.public_key().public_bytes_raw().hex()),
                                                           "sig": base64.b64encode(site.sign(m)).decode()}}).encode()
    two_roots = {**with_site, "release": pin()["release"], "site": raw_site}
    for name, (places_, kept_, more_) in {"a bad pair": ([place(PACKAGE, (b"{}", b"{}"))], kept_with(), {}), "a damaged kept file": ([], kept_with(raw=b"no"), {}),
                                  "a kept pair in a later format": ([], k, {}), "a pair that cannot be opened by name": ([], kept_with(), {"by_hand": (b"{}", b"{}")})}.items():
        found = S.find(places_, two_roots, kept_, garden=GARDEN, **more_)
        check(f"W16: the release's pin and the site's differ, beside {name}", short(found)[1:], ("ledger-refused", "root-pin-conflict"))
    check("W16: the same with no pair anywhere: today's path", S.find([], two_roots, kept_with(), garden=GARDEN), S.Found())
    check("pin file: it names another root than the site", short(asked_with({**with_site, "release": None, "site": raw_site}, pin_file(**kin_pins, root=root.fp)))[1:],
          ("ledger-refused", "root-pin-conflict"))
    test_pin = K.canonical({**json.loads(raw_site), "pin": {**site_pin, "garden": K.FIXTURE_GARDEN}}).encode()
    from_the_site = lambda release, places_=None, **more_: S.find([place(PACKAGE, one)] if places_ is None else places_,  # noqa: E731
                                                                  {**with_site, "release": release, "site": test_pin}, kept_with(), garden=GARDEN, **more_)
    found = from_the_site(pin()["release"])
    check("R25: the site sends a pin of the fixture garden: it is said, and changes nothing", (short(found), [("fixture garden" in n) for n in found.notes]), ((PACKAGE, None, None), [True]))
    found = from_the_site(None, pin_files=pin_file(**kin_pins, root=root.fp))
    check("R25: the same beside the gardener's pin file, which counts", (short(found), len(found.notes)), ((PACKAGE, None, None), 2))
    check("R25: with no pair anywhere, not a word", from_the_site(None, []), S.Found())
    check("R25: in a test it is a pin like any other", [n for n in from_the_site(pin()["release"], mode="test").notes if "fixture garden" in n], [])
    check("pin file: without a root it pins none", short(asked_with(none, pin_file(**kin_pins)))[1:], ("ledger-refused", "no-root-pin"))
    check("pin file: none there", short(asked_with(none, lay({})))[1:], ("ledger-refused", "no-root-pin"))
    for name, files in (("of another garden", pin_file(garden="01" + "A" * 24, root=root.fp)), ("that names no garden", pin_file(root=root.fp)),
                        ("with a root in capitals", pin_file(garden=GARDEN, root=root.fp.upper())), ("with a root of null", pin_file(garden=GARDEN, root=None)),
                        ("with an empty root", pin_file(garden=GARDEN, root="")), ("that is no JSON", pin_file(raw=b"{")), ("that is a list", pin_file(raw=b"[]")),
                        ("with two roots", pin_file(raw=f'{{"garden":"{GARDEN}","root":"{root2.fp}","root":"{root.fp}"}}'.encode()))):
        found = asked_with(pin(), files)
        check(f"pin file {name}: the check stops, and the file is named", (short(found)[1:], found.own, str(files) in (found.message or "")), (("pin-file", None), True, True))

    # ── a release that ships a pair (W10) ──
    nothing = lambda **more_: S.find([place(PACKAGE, (None, None))], pin(), kept_with(), **more_)  # noqa: E731
    check("W10: a root pin, no pair and no word that one is shipped: today's path", (nothing().stop, nothing().verifier), (None, None))
    check("W10: the same with the root in the pin file", asked_with(none, pin_file(**kin_pins, root=root.fp), (None, None)).stop, None)
    found = nothing(ships=True)
    check("W10: a pair is shipped, and there is none", (short(found)[1:], found.own, found.lists_all), (("no-ledger", None), True, False))
    found = S.find([place(PACKAGE, (None, None))], pin(), kept_with(one), ships=True)
    check("W10: the shipped one is gone and a kept one is good: goes on, and says it", (short(found), len(found.notes)), (("the kept pair", None, None), 1))
    found = S.find([place(PACKAGE, one)], pin(), kept_with(), ships=True)
    check("W10: it is there: not a word", (short(found), found.notes), ((PACKAGE, None, None), []))
    check("W10: this release ships none yet", S.SHIPS_A_PAIR, False)

    # ── whose ledger answers (W7, W12, W13) ──
    HERS = "01" + "B" * 24
    planted, stranger = Key("alpha", "kin"), Key("omega", "kin")
    her_root, her_person = Key("garden", "garden-root"), Key("her", "person")
    her_cert = certificate(her_root, her_person, garden=HERS)
    hers = (her_cert, ledger(her_cert, [planted.entry(**more)], by=(her_root, her_person)))
    old_key = kin.entry(**{**more, "status": "revoked", "until": "2030-01-15T00:00:00Z", "since": "2030-01-15T00:00:00Z"})
    with_old = (cert, ledger(cert, [old_key]))

    def home(named=None, pair=None, marker=True):
        d = lay({f"key-ledger/{f}": x for f, x in zip(("certificate.json", "ledger.json"), pair or ()) if x} | {"agents/registry.json": b"{}"})
        if marker:
            (d / "garden.json").write_bytes(named if isinstance(named, bytes) else json.dumps({"garden": named} if named else {}).encode())
        return d

    def bundle(pair):
        return lay({f: x for f, x in zip(("certificate.json", "ledger.json"), pair) if x})

    def who(at_home, fp, pair=one, k=None, pins=None, files=None, **more_):
        """Which ledger answers: the source's name, the word of a stop, or None for today's path."""
        g = S.Garden(at_home, bundle(pair) if pair else None, pins or pin(), k or kept_with(), files, **more_)
        got = g.answering(fp)
        return got and (got[0].stop["verdict"] if got[0].stop else got[0].source)

    check("W7: our own garden", who(home(GARDEN), stranger.fp), PACKAGE)
    check("W7: a root that names no garden", who(home(), stranger.fp), PACKAGE)
    for name, raw in (("in lower case", json.dumps({"garden": GARDEN.lower()}).encode()), ("twice", f'{{"garden":"{GARDEN}","garden":"{HERS}"}}'.encode()),
                      ("in no JSON", b"{"), ("as a number", b'{"garden":7}')):
        check(f"W7: a garden named {name} is not named clearly: ours is asked", who(home(raw), stranger.fp), PACKAGE)
    check("W7: another garden, and a key that ours does not list: today's check", who(home(HERS), planted.fp), None)
    check("W7: ours lists the key, active", who(home(HERS), kin.fp), PACKAGE)
    check("W7: ours lists it, revoked", who(home(HERS), kin.fp, with_old), PACKAGE)
    check("W7: ours lists it in the certificate", who(home(HERS), root.fp), PACKAGE)
    check("W7: ours has run out, and does not list the key", who(home(HERS), planted.fp, ran_out), None)
    check("W7: ours has run out, and lists it", who(home(HERS), kin.fp, ran_out), "lapsed")
    check("W7: ours cannot be read, and nothing better is held", who(home(HERS), planted.fp, bad), "ledger-refused")
    check("W7: the same with a good pair kept", who(home(HERS), planted.fp, bad, kept_with(one)), None)
    check("W10 and W7: ours is lost, so nobody can say whose key it is", who(home(HERS), planted.fp, None, ships=True), "no-ledger")
    check("W12: our pot with its folder taken away, and a pair kept", who(home(GARDEN), stranger.fp, None, kept_with(one)), "the kept pair")
    check("W12: our pot's own newer copy", who(home(GARDEN, two), kin.fp), GARDENS)
    check("W12: another garden without a ledger, beside our kept pair", who(home(HERS), planted.fp, None, kept_with(one)), None)
    check("W12: the same, a seal by one of our ended keys", who(home(HERS), kin.fp, None, kept_with(with_old)), "the kept pair")
    her_pin = lay({f"{HERS}.json": json.dumps({"garden": HERS, "pins": {}, "root": her_root.fp}).encode()})
    wrong_pin = lay({f"{HERS}.json": json.dumps({"garden": HERS, "pins": {}, "root": root.fp}).encode()})
    for name, files, want in (("no root pin for it", lay({}), "no-root-pin"), ("another root pinned for it", wrong_pin, "root-not-pinned")):
        g = S.Garden(home(HERS, hers), bundle(one), pin(), kept_with(), files)
        check(f"W12: another garden's own pair, with {name}", short(g.answering(planted.fp)[0])[1:], ("ledger-refused", want))
    k = kept_with()
    g = S.Garden(home(HERS, hers), bundle(one), pin(), k, her_pin)
    found, papers = g.answering(planted.fp)
    check("W12: with its root pinned: its own ledger judges", (short(found), (found.verifier and found.verifier.documents() or {}).get("verdict"), [p.name for p in papers]), ((GARDENS, None, None), "ledger-accepted", [GARDENS]))
    check("W12: and each garden's pair is kept under its own name", sorted(p.name for p in k.directory.glob("*.json")), sorted((f"{GARDEN}.json", f"{HERS}.json")))
    for what, at_home in (("without its folder", home(HERS)), ("with the same copy in it", home(HERS, hers))):
        for name, files, want in (("its root pinned", her_pin, "the kept pair"), ("no root pinned any more", lay({}), "ledger-refused")):
            check(f"W12: another garden's pot {what}, its pair kept here, {name}", who(at_home, planted.fp, one, kept_with(hers, garden=HERS), files=files), want)
    check("W12: there too a key of ours is ours", who(home(HERS), kin.fp, one, kept_with(hers, garden=HERS), files=her_pin), PACKAGE)
    check("W12: a key that neither lists, under that garden's kept pair", who(home(HERS), stranger.fp, one, kept_with(hers, garden=HERS), files=her_pin), "the kept pair")
    check("W12: a key of ours there is still ours", short(g.answering(kin.fp)[0]), (PACKAGE, None, None))
    found = S.Garden(home(GARDEN, two, marker=False), bundle(one), pin(), kept_with(), None).answering(kin.fp)[0]
    check("W13: a root without garden.json: its folder is not read, and that is said", (short(found), len(found.notes), "garden.json" in " ".join(found.notes)), ((PACKAGE, None, None), 1, True))
    check("W13: no garden at all", who(T / "nowhere", kin.fp), PACKAGE)
    check("W13: nothing found: not a word", S.Garden(T / "nowhere", None, pin(), kept_with(), None).ours, S.Found())
    for why, link in (("no garden.json", None), ("one that is a link to nothing", "gone"), ("one that is a link to itself", "garden.json")):
        for what, there_ in (("a pair", two), ("a certificate alone", (two[0], None)), ("a ledger alone", (None, two[1])), ("no pair", None)):
            at_home = home(None, there_, marker=False)
            if link:
                (at_home / "garden.json").symlink_to(link)
            g = S.Garden(at_home, None, pin(), kept_with(), None)
            notes = [f"{GARDENS} was not asked: {at_home} has no garden.json"] if there_ else []
            check(f"W13: {why}, {what} in the folder, and nothing else: today's path" + (", and one note" if there_ else ", not a word"),
                  (g.answering(kin.fp), g.ours.notes), (None, notes))
    folder_marker = home(None, two, marker=False)
    (folder_marker / "garden.json").mkdir()
    g = S.Garden(folder_marker, None, pin(), kept_with(), None)
    check("W24: a garden.json that is a folder, and a pair beside it: today's path, and one note",
          (g.answering(kin.fp), g.ours.notes), (None, [f"{GARDENS} was not asked: {folder_marker} has no garden.json"]))

    # ── a copy of the garden that is running here (W26 to W29) ──
    THIRD, FOURTH = "01" + "C" * 24, "01" + "D" * 24
    third_root, odd_root = Key("garden", "garden-root"), Key("garden", "garden-root")
    dead = {"status": "revoked", "until": "2030-01-15T00:00:00Z", "since": "2030-01-15T00:00:00Z"}

    def pair_of(garden, r, entry, pair_before=None, issued="2030-01-10T00:00:00Z"):
        c = pair_before[0] if pair_before else certificate(r, her_person, garden=garden)
        return c, ledger(c, [entry], 2 if pair_before else 1, named(pair_before[1], "ledger") if pair_before else None, (r, her_person), issued)

    first, omega = hers, stranger.entry(**more)
    second = pair_of(HERS, her_root, planted.entry(**{**more, **dead}), first, "2030-01-20T00:00:00Z")
    other_first = pair_of(HERS, her_root, planted.entry(**more))
    third = pair_of(THIRD, third_root, planted.entry(**more))
    third_silent = pair_of(THIRD, third_root, omega)
    third_new = pair_of(THIRD, third_root, planted.entry(**{**more, **dead}), third, "2030-01-20T00:00:00Z")
    odd = pair_of(HERS, odd_root, planted.entry(**more))              # a stranger's, under her id
    odd_silent = pair_of(HERS, odd_root, omega)
    pins_of = lambda **roots: lay({f"{g}.json": json.dumps({"garden": g, "pins": {}, "root": r.fp}).encode() for g, r in roots.items()})  # noqa: E731
    PINNED, NOT_PINNED, BOTH = pins_of(**{HERS: her_root}), lay({}), pins_of(**{HERS: her_root, THIRD: third_root})
    RELEASES = {"no pin of ours": none, "our pin": pin()}

    def on_copy(copy, runs, files, pins, package=None, k=None, fp=planted.fp, **more_):
        """The word for a seal by her kin's key, and whether a note was said."""
        got = S.Garden(copy, bundle(package) if package else None, pins, k or kept_with(), files, at=NOW, running=runs, **more_).answering(fp)      # with a time of its own nothing is kept, so no kept pair hides a gap
        if got is None:
            return "today"
        f = got[0]
        return f"{f.stop['verdict']}: {f.stop['reason']}" if f.stop else (f.verifier._entries.get(fp) or {"status": "not listed"})["status"]

    def rows(name, want, copy, runs, files, releases=RELEASES, **more_):
        for beside_, pins in releases.items():
            check(f"{name} ({beside_})", on_copy(copy(), runs(), files, pins, **more_), want)

    NO_PIN = "ledger-refused: no-root-pin"
    UNPINNED, WITH_OURS = {"no pin of ours": none}, {"our pin": pin()}
    for how, files, revoked_ in (("her root pinned", PINNED, "revoked"), ("not pinned", NOT_PINNED, NO_PIN)):
        rows(f"W26: a copy without its ledger, the running garden's revokes the key, {how}", revoked_, lambda: home(HERS), lambda: home(HERS, second), files)
        rows(f"W26: a copy with an older ledger, {how}", revoked_, lambda: home(HERS, first), lambda: home(HERS, second), files)
        rows(f"W26: a copy with another ledger of the same number, {how}", "ledger-refused: seq-fork" if files is PINNED else NO_PIN, lambda: home(HERS, other_first), lambda: home(HERS, first), files)
        rows(f"W27: the running garden.json names none, the pair beside it says it, {how}", revoked_, lambda: home(HERS), lambda: home(None, second), files)
        rows(f"W27: the running garden.json names another, the pair beside it says it, {how}", revoked_, lambda: home(HERS), lambda: home(FOURTH, second), files)
        rows(f"W12: a planted garden with its own ledger, a release with our pin alone, {how}", "active" if files is PINNED else NO_PIN, lambda: home(HERS, first), lambda: home(FOURTH), files, WITH_OURS)
    rows("W26: the running garden is a third one", "today", lambda: home(HERS), lambda: home(THIRD, third_silent), PINNED)
    rows("W19: the same, and its pair lists the key: it may be ours", NO_PIN, lambda: home(HERS), lambda: home(THIRD, third), PINNED, UNPINNED)
    rows("W19: with our pin it is not", "today", lambda: home(HERS), lambda: home(THIRD, third), PINNED, WITH_OURS)
    rows("W23: the same silent pair, and a damaged kept file of its garden", "ledger-damaged: None", lambda: home(HERS), lambda: home(THIRD, third_silent), PINNED, UNPINNED, k=kept_with(raw=b"{", garden=THIRD))
    rows("W19: a running folder that cannot be read may hold our pair", "ledger-refused: not-canonical", lambda: home(HERS), lambda: home(THIRD, (b"{", b"{")), PINNED, UNPINNED)
    rows("W19: one document alone cannot say that it has nothing to say", NO_PIN, lambda: home(HERS), lambda: home(THIRD, (third_silent[0], None)), PINNED, UNPINNED)
    rows("W19: nor a pair in a later format", "ledger-too-new: None", lambda: home(HERS), lambda: home(THIRD, tuple(d.replace(b"-certificate/1", b"-certificate/2").replace(b"-ledger/1", b"-ledger/2") for d in third_silent)), PINNED, UNPINNED)
    later_one = tuple(d.replace(b"-certificate/1", b"-certificate/2").replace(b"-ledger/1", b"-ledger/2") for d in one)
    rows("W7: ours is held, the package has one in a later format: her garden's own ledger judges her kin", "active", lambda: home(HERS, first), lambda: home(GARDEN, one), PINNED, WITH_OURS, package=later_one)
    no_marker = home(None, two, marker=False)
    noted_ = S.Garden(no_marker, bundle(one), pin(), kept_with(), None, at=NOW, running=home(GARDEN)).answering(kin.fp)[0].notes
    check("W13: a pot without garden.json is named, beside a running garden that has one", noted_, [f"{GARDENS} was not asked: {no_marker} has no garden.json"])
    rows("W26: a running root without garden.json", "active", lambda: home(HERS, first), lambda: home(HERS, second, marker=False), PINNED)
    for how, ours_first in (("bundled", {"package": one}), ("not bundled", {})):
        revoked_here = (cert, ledger(cert, [old_key], 2, named(one[1], "ledger"), issued="2030-01-20T00:00:00Z"))
        rows(f"W26: our own garden, a copy with an older pair, {how}: the running garden's newer one counts", "revoked",
             lambda: home(GARDEN, one), lambda: home(GARDEN, revoked_here), None, WITH_OURS, fp=kin.fp, **ours_first)
    rows("W28: a copy whose garden.json names none, an older pair in it", "revoked", lambda: home(None, first), lambda: home(HERS, second), PINNED, UNPINNED)
    for how, no_id in (("a word", b'{"garden":"hers"}'), ("a number", b'{"garden":7}'), ("an empty text", b'{"garden":""}'), ("an id in small letters", json.dumps({"garden": HERS.lower()}).encode())):
        rows(f"W28: one whose garden.json holds {how} for an id", "revoked", lambda: home(no_id, first), lambda: home(HERS, second), PINNED, UNPINNED)
    rows("W28: that copy, not pinned", NO_PIN, lambda: home(None, first), lambda: home(HERS, second), NOT_PINNED, UNPINNED)
    rows("W28: under our pin another garden's pair is refused", NO_PIN, lambda: home(None, first), lambda: home(HERS, second), PINNED, WITH_OURS)
    rows("W12: the copy names her garden and holds a third garden's pair", "revoked", lambda: home(HERS, third), lambda: home(HERS, second), BOTH)
    rows("W12: the same, and nothing of hers anywhere", NO_PIN, lambda: home(HERS, third), lambda: home(FOURTH), BOTH)
    rows("W29: the running garden names hers and holds the third's, the copy her newer pair", "revoked", lambda: home(HERS, second), lambda: home(HERS, third), BOTH)
    rows("W29: the same, and nothing of hers", NO_PIN, lambda: home(HERS), lambda: home(HERS, third), BOTH)
    rows("W29: a fourth garden's garden.json beside the third's pair, asked for hers", "revoked", lambda: home(HERS, second), lambda: home(FOURTH, third), BOTH)
    rows("W29: that pair answers for its own garden", "active", lambda: home(THIRD), lambda: home(HERS, third), BOTH)
    rows("W29: also beside an older copy of it", "revoked", lambda: home(THIRD, third), lambda: home(HERS, third_new), BOTH)
    rows("W7: a third garden that names itself in both places answers for a key it lists", "active", lambda: home(HERS), lambda: home(THIRD, third), BOTH, UNPINNED)
    at_root = home(HERS, third)
    rows("W29: a root that names hers and holds the third's", NO_PIN, lambda: at_root, lambda: at_root, BOTH)
    # a running folder whose garden.json names our garden is ours, whatever the pair beside it says (W27, made exact)
    for what, strange in (("lists the key", odd), ("does not list it", odd_silent)):
        rows(f"W27: our garden.json beside a stranger's pair under her id, which {what}", NO_PIN, lambda: home(HERS, first), lambda: home(GARDEN, strange), PINNED, WITH_OURS)
        rows(f"W27: the same with our pair held, {what}", "active", lambda: home(HERS, first), lambda: home(GARDEN, strange), PINNED, WITH_OURS, package=one)
        rows(f"W27: the same without a pin of ours, {what}", "active", lambda: home(HERS, first), lambda: home(GARDEN, strange), PINNED, UNPINNED)
    noted_ = S.Garden(home(HERS, first), bundle(one), pin(), kept_with(), PINNED, running=home(GARDEN, odd)).answering(planted.fp)[0]
    check("W27: and a note names the stranger's", [n for n in noted_.notes if n.startswith(S.RUNNING)], [f"{S.RUNNING}: ledger-refused, root-not-pinned"])
    rows("W16: her good pair in the copy, a damaged one in the running garden's folder", "active", lambda: home(HERS, first), lambda: home(HERS, (b"{", b"{")), PINNED)
    rows("W27: a damaged pair in our own running folder, our pin alone, stops", "ledger-refused: malformed", lambda: home(HERS, first), lambda: home(GARDEN, (b"{}", b"{}")), PINNED, WITH_OURS)
    # what our own ledger can say about another garden's key (W31): `kin.fp` is one that ours lists, `planted.fp` is not
    def last_day(c, entries_, seq=1, previous=None):
        return c, ledger(c, entries_, seq, previous, expires="2030-01-25T00:00:00Z")

    our_next = lambda entry, day: (cert, ledger(cert, [entry], 2, named(one[1], "ledger"), issued=day))  # noqa: E731
    ran, our_second, our_fork = last_day(cert, entries), our_next(old_key, "2030-01-20T00:00:00Z"), our_next(kin.entry(**more), "2030-01-21T00:00:00Z")
    ran_kept = lambda: kept_with(ran)  # noqa: E731
    twice = {"package": our_second, "k": kept_with(our_fork)}
    FORK, MISMATCH = "ledger-refused: seq-fork", "ledger-refused: certificate-mismatch"
    a_pot = (lambda: home(HERS, first), lambda: home(FOURTH))
    a_root = (lambda: at_hers, lambda: at_hers)
    at_hers = home(HERS, first)
    for where, (copy_, runs_) in (("a pot", a_pot), ("a root", a_root)):
        for what, mine_ in (("bundled", {"package": ran}), ("kept", {"k": ran_kept()}), ("kept, the package in a later format", {"package": later_one, "k": ran_kept()})):
            rows(f"W31: {where}, ours has run out, {what}, and lists the key", "lapsed: ledger", copy_, runs_, PINNED, WITH_OURS, fp=kin.fp, **mine_)
            rows(f"W31: {where}, ours has run out, {what}, and does not list it: hers judges", "active", copy_, runs_, PINNED, WITH_OURS, **mine_)
        for whose, fp_ in (("ours lists", kin.fp), ("ours does not list", planted.fp)):
            rows(f"W31: {where}, two of ours contradict each other, a key that {whose}", FORK, copy_, runs_, PINNED, WITH_OURS, fp=fp_, **twice)
            rows(f"W31: {where}, ours is damaged and no good one is held, a key that {whose}", "ledger-refused: malformed", copy_, runs_, PINNED, WITH_OURS, fp=fp_, package=(b"{}", b"{}"))
            rows(f"W31: {where}, ours is in a later format and no good one is held, a key that {whose}", "ledger-too-new: None", copy_, runs_, PINNED, WITH_OURS, fp=fp_, package=later_one)
            rows(f"W31: {where}, of ours the certificate alone, a key that {whose}", "ledger-missing: None", copy_, runs_, PINNED, WITH_OURS, fp=fp_, package=(cert, None))
            rows(f"W31: {where}, of ours a certificate alone that has run out, a key that {whose}", "lapsed: certificate", copy_, runs_, PINNED, WITH_OURS, fp=fp_, package=(lapsed_cert, None))
    rows("W31: a third garden's folder holds our run-out pair, without a pin of ours", "active", lambda: home(HERS, first), lambda: home(THIRD, ran), pins_of(**{HERS: her_root, GARDEN: root}), UNPINNED, k=ran_kept())
    # a good pair of ours counts wherever it lies, and only its own stop is lifted
    for runs_as, says_ in (("her garden", HERS), ("a third garden", THIRD)):
        for of_what, copy_ in (("her pot without a pair", lambda: home(HERS)), ("our pot without a pair", lambda: home(GARDEN)), ("a pot that names none", home), ("a pot with an odd id", lambda: home(b'{"garden":7}'))):
            rows(f"W31: number 1 bundled, our number 2 in the running folder of {runs_as} revokes the key, {of_what}", "revoked", copy_, lambda: home(says_, our_second), PINNED, WITH_OURS, fp=kin.fp, package=one)
            rows(f"W31: nothing bundled, that number 2 alone, {runs_as}, {of_what}", "revoked", copy_, lambda: home(says_, our_second), PINNED, WITH_OURS, fp=kin.fp)
            rows(f"W31: our newer certificate alone there, {runs_as}, {of_what}", MISMATCH, copy_, lambda: home(says_, (newer_cert, None)), PINNED, WITH_OURS, fp=kin.fp, package=one)
            rows(f"W31: one that contradicts ours there, {runs_as}, {of_what}", FORK, copy_, lambda: home(says_, our_fork), PINNED, WITH_OURS, fp=kin.fp, package=our_second)
            for what, bad_ in (("a damaged pair", (cert, b"{}")), ("a run-out one", last_day(cert, [old_key], 2, named(one[1], "ledger"))), ("one under another root", pair_of(GARDEN, odd_root, old_key)),
                               ("one in a later format", tuple(d.replace(b"-ledger/1", b"-ledger/2") for d in our_second)), ("a ledger alone", (None, our_second[1]))):
                rows(f"W31: {what} there: our number 1 counts, {runs_as}, {of_what}", "active", copy_, lambda: home(says_, bad_), PINNED, WITH_OURS, fp=kin.fp, package=one)
        in_place = home(says_, our_second)
        rows(f"W31: the same folder asked as a root, {runs_as}", "revoked", lambda: in_place, lambda: in_place, PINNED, WITH_OURS, fp=kin.fp, package=one)
        rows(f"W31: a certificate alone there and nothing else of ours stops nothing, {runs_as}", "today", lambda: home(GARDEN), lambda: home(says_, (cert, None)), PINNED, WITH_OURS, fp=kin.fp)
    rows("W31: without a pin of ours that folder's pair is not ours", "active", lambda: home(HERS), lambda: home(THIRD, our_second), pins_of(**{GARDEN: root}), UNPINNED, fp=kin.fp, package=one)
    # a pot that names no garden takes nothing away from it, also when it holds a pair of its own (W33)
    for of_what, copy_ in (("a pot without an id that holds her pair", lambda: home(None, first)), ("one with an odd id that does", lambda: home(b'{"garden":7}', first)),
                           ("one without an id that holds a damaged pair", lambda: home(None, (b"{", b"{")))):
        for runs_as, says_ in (("our garden", GARDEN), ("none", None), ("her garden", HERS), ("a third garden", THIRD)):
            rows(f"W33: number 1 bundled, our number 2 in the running folder of {runs_as} revokes the key, {of_what}", "revoked", copy_, lambda: home(says_, our_second), PINNED, WITH_OURS, fp=kin.fp, package=one)
            for whose, fp_ in (("ours lists", kin.fp), ("ours does not list", planted.fp)):
                rows(f"W33: our newer certificate alone there, {runs_as}, {of_what}, a key that {whose}", MISMATCH, copy_, lambda: home(says_, (newer_cert, None)), PINNED, WITH_OURS, fp=fp_, package=one)
                rows(f"W33: one that contradicts ours there, {runs_as}, {of_what}, a key that {whose}", FORK, copy_, lambda: home(says_, our_fork), PINNED, WITH_OURS, fp=fp_, package=our_second)
            for what, bad_ in (("a damaged pair", (cert, b"{}")), ("one under another root", pair_of(GARDEN, odd_root, old_key))):
                rows(f"W33: {what} there: our number 1 counts, {runs_as}, {of_what}", "active", copy_, lambda: home(says_, bad_), PINNED, WITH_OURS, fp=kin.fp, package=one)
        rows(f"W33: without a pin of ours a third garden's folder still has no say, {of_what}", "active", copy_, lambda: home(THIRD, our_second), pins_of(**{HERS: her_root, GARDEN: root}), UNPINNED, fp=kin.fp, package=one)
        for runs_as, says_ in (("our garden", GARDEN), ("none", None)):
            for what, theirs_, want_ in (("our number 2 revokes the key", our_second, "revoked"), ("our newer certificate alone", (newer_cert, None), MISMATCH)):
                rows(f"W33: the same with our root pinned by the gardener alone, {what}, {runs_as}, {of_what}", want_, copy_, lambda: home(says_, theirs_), pins_of(**{HERS: her_root, GARDEN: root}), UNPINNED, fp=kin.fp, package=one)
        rows(f"W33: ours in a later format in a third garden's folder: its stop is only its own, {of_what}", "active", copy_, lambda: home(THIRD, later_one), PINNED, WITH_OURS, fp=kin.fp, package=one)
    rows("W33: without a pin or a pair of ours nothing changes: her pair in a pot without an id answers for her kin", "active", lambda: home(None, first), lambda: home(GARDEN, later_one), PINNED, UNPINNED)
    message = S.Garden(home(None, one), bundle(our_second), pin(), kept_with(), None, at=NOW, running=home(GARDEN, our_fork)).answering(kin.fp)[0].message
    check("W33: a contradiction there names the running folder", f"{S.RUNNING}: " in (message or ""), True)
    OURS_TOO = pins_of(**{HERS: her_root, GARDEN: root})
    for whose, fp_ in (("ours lists", kin.fp), ("only the folder lists", stranger.fp)):
        rows(f"W31: without a pin of ours, a third garden's folder holds one that contradicts ours, a key that {whose}", FORK, lambda: home(HERS), lambda: home(THIRD, (cert, ledger(cert, [kin.entry(**more), omega], 2, named(one[1], "ledger"), issued="2030-01-22T00:00:00Z"))),
             OURS_TOO, UNPINNED, fp=fp_, package=our_second)
    rows("W19: the same, a key that the folder does not list", "active", lambda: home(HERS, first), lambda: home(THIRD, our_fork), OURS_TOO, UNPINNED, package=our_second)
    rows("W29: without a pin of ours, our newer certificate alone in a third garden's folder", "active", lambda: home(HERS), lambda: home(THIRD, (newer_cert, None)), OURS_TOO, UNPINNED, fp=kin.fp, package=one)
    # a newer certificate of ours alone beside our older pair, wherever ours is asked, whatever key (W32, made exact)
    for where, copy_, runs_ in (("a pot", lambda: home(HERS, first), lambda: home(GARDEN, (newer_cert, None))), ("our own pot", lambda: home(GARDEN, one), lambda: home(GARDEN, (newer_cert, None))),
                                ("a third garden's running folder", lambda: home(HERS, first), lambda: home(THIRD, (newer_cert, None)))):
        for whose, fp_ in (("ours lists", kin.fp), ("ours does not list", planted.fp)):
            rows(f"W32: our newer certificate alone beside our pair, {where}, a key that {whose}", MISMATCH, copy_, runs_, PINNED, WITH_OURS, fp=fp_, package=one)
            rows(f"W32: the same with the certificate bundled and the pair kept, {where}, a key that {whose}", MISMATCH, copy_, lambda: home(FOURTH), PINNED, WITH_OURS, fp=fp_, package=(newer_cert, None), k=kept_with(one))
    in_root = home(THIRD, (newer_cert, None))
    for whose, fp_ in (("ours lists", kin.fp), ("ours does not list", planted.fp)):
        rows(f"W32: the same, that folder asked as a root, a key that {whose}", MISMATCH, lambda: in_root, lambda: in_root, PINNED, WITH_OURS, fp=fp_, package=one)
        rows(f"W32: without a pin of ours a third garden's folder has no say beside our certificate alone, a key that {whose}", "ledger-missing: None",
             lambda: home(HERS, first), lambda: home(THIRD, one), OURS_TOO, UNPINNED, fp=fp_, package=(cert, None))
    rows("W31: a package in a later format goes before our run-out pair, so nothing is said", "ledger-too-new: None", lambda: home(HERS, first), lambda: home(GARDEN, ran), PINNED, WITH_OURS, package=later_one)
    of_ours = S.Garden(home(HERS), bundle(one), pin(), kept_with(), None, at=NOW, running=home(HERS, our_second)).answering(kin.fp)
    check("W31: that folder is asked for sets and proofs too", (of_ours[0].source, [p.name for p in of_ours[1]]), (GARDENS, [PACKAGE, GARDENS]))
    k = kept_with()
    S.Garden(home(HERS), bundle(one), none, k, OURS_TOO, running=home(THIRD, our_second))
    check("W29: without a pin of ours that folder's pair is not kept either", k.read(GARDEN), (one, None))
    rows("W31: a kept pair of ours that no pin stands behind says nothing", NO_PIN, lambda: home(HERS, first), lambda: home(FOURTH), PINNED, UNPINNED, package=one, k=kept_with(our_second))
    # which keys are ours, the newest good pair says; with none, every readable pair of ours that has run out (W34)
    without_it = lambda day=END: (newer_cert, ledger(newer_cert, [omega], 1, None, (root, person2), "2030-01-20T00:00:00Z", day))  # noqa: E731
    ended_it = (newer_cert, ledger(newer_cert, [old_key], 1, None, (root, person2), "2030-01-20T00:00:00Z"))
    for of_what, copy_, today_ in (("her pot with a good pair", lambda: home(HERS, first), "not listed"), ("her pot without one", lambda: home(HERS), "today")):
        rows(f"W34: number 1 lists the key and the newest does not, {of_what}: hers judges", today_, copy_, lambda: home(GARDEN, without_it()), PINNED, WITH_OURS, fp=kin.fp, package=one)
        rows(f"W34: the same with number 1 kept, {of_what}", today_, copy_, lambda: home(FOURTH), PINNED, WITH_OURS, fp=kin.fp, package=without_it(), k=kept_with(one))
        rows(f"W34: number 1 alone, {of_what}: ours", "active", copy_, lambda: home(GARDEN), PINNED, WITH_OURS, fp=kin.fp, package=one)
        rows(f"W34: the newest lists it as ended, {of_what}", "revoked", copy_, lambda: home(GARDEN, ended_it), PINNED, WITH_OURS, fp=kin.fp, package=one)
        rows(f"W34: the newest lists it and number 1 does not, {of_what}", "active", copy_, lambda: home(GARDEN, repaired), PINNED, WITH_OURS, fp=kin.fp, package=(cert, ledger(cert, [omega])))
        for how, given in (("both here", lambda: {"package": ran, "there": without_it("2030-01-25T00:00:00Z")}), ("number 1 kept", lambda: {"k": ran_kept(), "there": without_it("2030-01-25T00:00:00Z")}),
                           ("the newest kept", lambda: {"k": kept_with(without_it("2030-01-25T00:00:00Z")), "there": ran})):
            given = given()
            there_ = given.pop("there")
            rows(f"W34: both have run out, {how}, and only number 1 lists the key, {of_what}: ours", "lapsed: ledger", copy_, lambda: home(GARDEN, there_), PINNED, WITH_OURS, fp=kin.fp, **given)
    # a certificate of ours alone in the running folder stops the check wherever a ledger alone there does (W35)
    for runs_as, says_ in (("our garden", GARDEN), ("none", None), ("a third garden", THIRD)):
        for what, theirs_, want_ in (("our certificate alone", (cert, None), "ledger-missing: None"), ("our newer certificate alone", (newer_cert, None), "ledger-missing: None"),
                                     ("our ledger alone", (None, one[1]), "ledger-refused: no-certificate")):
            for of_what, copy_ in (("her pot with a good pair", lambda: home(HERS, first)), ("her pot without one", lambda: home(HERS)), ("a pot of a garden nobody knows", lambda: home(FOURTH))):
                for whose, fp_ in (("ours lists", kin.fp), ("ours does not list", planted.fp)):
                    rows(f"W35: {what} in the running folder, which says {runs_as}, {of_what}, a key that {whose}", want_, copy_, lambda: home(says_, theirs_), OURS_TOO, UNPINNED, fp=fp_)
    # a kept pair that no pin stands behind lifts no stop of the running folder; beside a whole pair there that lists other keys it stops nothing (W37)
    her_pots = (("her pot with a good pair", lambda: home(HERS, first), "active"), ("her pot without one", lambda: home(HERS), "today"), ("a pot of a garden nobody knows", lambda: home(FOURTH), "today"))
    for runs_as, says_ in (("our garden", GARDEN), ("none", None)):
        for of_what, copy_, hers_ in her_pots:
            for what, there_, fp_, bare in (("our certificate alone", (cert, None), planted.fp, NO_PIN), ("our ledger alone", (None, one[1]), planted.fp, "ledger-refused: no-certificate"),
                                            ("our pair with a damaged ledger", (cert, b"{"), planted.fp, NO_PIN), ("our whole pair, which lists the key", one, kin.fp, NO_PIN)):
                rows(f"W37: {what} in the running folder, which says {runs_as}, no pin of ours, a pair kept, {of_what}", NO_PIN, copy_, lambda: home(says_, there_), PINNED, UNPINNED, fp=fp_, k=kept_with(without_it() if fp_ == kin.fp else one))
                rows(f"W37: {what} in the running folder, which says {runs_as}, no pin of ours, nothing kept, {of_what}", bare, copy_, lambda: home(says_, there_), PINNED, UNPINNED, fp=fp_)
            rows(f"W37: our whole pair there and a kept one, no pin of ours, neither lists the key, the folder says {runs_as}, {of_what}", hers_, copy_, lambda: home(says_, one), PINNED, UNPINNED, fp=planted.fp, k=kept_with(one))
            rows(f"W37: the same, and the kept one lists the key, the folder says {runs_as}, {of_what}", NO_PIN, copy_, lambda: home(says_, without_it()), PINNED, UNPINNED, fp=kin.fp, k=kept_with(one))
    # a pair that cannot be read at all, in a pot that names no garden, does not outweigh a good pair of ours (W36)
    for of_what, says_ in (("a pot that names none", None), ("a pot with an odd id", b'{"garden":7}')):
        rows(f"W36: our number 2 kept, half a pair of ours in the running folder, a damaged pair in {of_what}", "revoked", lambda: home(says_, (b"{", b"{")), lambda: home(GARDEN, (cert, None)), OURS_TOO, UNPINNED, fp=kin.fp, k=kept_with(our_second))
        rows(f"W36: nothing kept, a good pair in the running folder, {of_what}", "revoked", lambda: home(says_, (b"{", b"{")), lambda: home(GARDEN, our_second), OURS_TOO, UNPINNED, fp=kin.fp)
        # a certificate alone there still says which garden is ours (W35), a whole pair does not (W29)
        for half, there_, want_ in (("our certificate alone", (cert, None), "revoked"), ("our whole older pair", one, "ledger-refused: not-canonical")):
            for how, bundled_ in (("nothing bundled", None), ("an empty folder for the bundled pair", (None, None))):
                rows(f"W36: our number 2 kept, {half} in a third garden's running folder, a damaged pair in {of_what}, {how}", want_, lambda: home(says_, (b"{", b"{")), lambda: home(THIRD, there_), OURS_TOO, UNPINNED, fp=kin.fp, package=bundled_, k=kept_with(our_second))
        rows(f"W29: the same with a bundled pair that cannot be read: the folder has no say, {of_what}", "ledger-refused: not-canonical", lambda: home(says_), lambda: home(THIRD, (cert, None)), OURS_TOO, UNPINNED, fp=kin.fp, package=(b"{", b"{"), k=kept_with(our_second))
        rows(f"W36: nothing good anywhere, {of_what}", "ledger-refused: not-canonical", lambda: home(says_, (b"{", b"{")), lambda: home(GARDEN, (cert, None)), OURS_TOO, UNPINNED, fp=kin.fp)
    # a pair of ours in a folder that names another garden: whole, it has no say and stops only the keys it lists; anything less is a fault and stops (W38)
    broken = (("our ledger alone", (None, one[1]), "ledger-refused: no-certificate"), ("our certificate and a damaged ledger", (cert, b"{"), "ledger-refused: not-canonical"),
              ("a damaged certificate and our ledger", (b"{", one[1]), "ledger-refused: not-canonical"))
    for what, there_, stop_ in broken:
        for of_what, copy_ in (("a pot that names none", lambda: home(None)), ("a pot with an odd id", lambda: home(b'{"garden":7}'))):
            for whose, fp_ in (("ours lists", kin.fp), ("ours does not list", planted.fp)):
                rows(f"W38: {what} in a third garden's running folder, nothing kept, {of_what}, a key that {whose}", stop_, copy_, lambda: home(THIRD, there_), OURS_TOO, UNPINNED, fp=fp_)
            rows(f"W38: the same, our good pair kept: it answers, {what}, {of_what}", "active", copy_, lambda: home(THIRD, there_), OURS_TOO, UNPINNED, fp=kin.fp, k=kept_with(one))
        rows(f"W38: the same, and a damaged pair in a pot that names none, {what}", "active", lambda: home(None, (b"{", b"{")), lambda: home(THIRD, there_), OURS_TOO, UNPINNED, fp=kin.fp, k=kept_with(one))
        for of_what, in_pot in (("which holds nothing", None), ("which holds our pair", one)):
            rows(f"W38: the same, and a pot of a garden nobody knows, {of_what}, {what}", "active", lambda: home(FOURTH, in_pot), lambda: home(THIRD, there_), OURS_TOO, UNPINNED, fp=kin.fp, k=kept_with(one))
    for of_what, in_pot, want_, ours_ in (("her good pair", first, "active", "not listed"), ("a damaged one", (b"{", b"{"), "ledger-refused: not-canonical", None), ("none", None, NO_PIN, None)):
        for whose, fp_, said_ in (("hers lists", planted.fp, want_), ("ours lists", kin.fp, ours_ or want_)):
            rows(f"W38: our certificate alone in her running folder, our pair kept, her pot with {of_what}: hers is asked, a key that {whose}", said_, lambda: home(HERS, in_pot), lambda: home(HERS, (cert, None)), OURS_TOO, UNPINNED, fp=fp_, k=kept_with(one))
    for of_what, copy_, hers_ in her_pots[:2]:
        rows(f"W38: our certificate and a damaged ledger there, our root not pinned, our pair kept, {of_what}", NO_PIN, copy_, lambda: home(THIRD, (cert, b"{")), PINNED, UNPINNED, k=kept_with(one))
    for of_what, copy_, hers_ in (("a pot that names none", lambda: home(None), "today"), *her_pots):
        for how, kept_ in (("an older one kept", lambda: kept_with(one)), ("nothing kept", kept_with)):
            rows(f"W38: our whole pair there, our root not pinned, {how}, {of_what}, a key it lists", NO_PIN, copy_, lambda: home(THIRD, our_second), PINNED, UNPINNED, fp=kin.fp, k=kept_())
        rows(f"W38: the same, a key it does not list, an older one kept, {of_what}", hers_, copy_, lambda: home(THIRD, our_second), PINNED, UNPINNED, k=kept_with(one))
    for whose, fp_, want_ in (("both list", kin.fp, FORK), ("neither lists", stranger.fp, "not listed")):
        rows(f"W38: one that contradicts ours in a third garden's folder, a pot that names none, a key that {whose}", want_, lambda: home(None), lambda: home(THIRD, our_fork), OURS_TOO, UNPINNED, fp=fp_, package=our_second)
    rows("W38: a bundled pair that is damaged keeps its own word beside our ledger alone there", "ledger-refused: not-canonical", lambda: home(None), lambda: home(THIRD, (None, one[1])), OURS_TOO, UNPINNED, fp=kin.fp, package=(b"{", b"{"))
    # a pair in a folder that names another garden has no say for a pot that names none and holds none (W29, made exact)
    for of_what, says_ in (("a pot that names none", None), ("a pot with an odd id", b'{"garden":7}')):
        rows(f"W29: her pair in a third garden's running folder, {of_what} and holds no pair", "today", lambda: home(says_), lambda: home(THIRD, second), PINNED, UNPINNED)
        for whose, fp_, want_ in (("it lists", planted.fp, NO_PIN), ("it does not list", stranger.fp, "today")):
            rows(f"W38: the same, her root not pinned, a key that {whose}, {of_what}", want_, lambda: home(says_), lambda: home(THIRD, second), NOT_PINNED, UNPINNED, fp=fp_)
        rows(f"W29: the same with a damaged pair of ours bundled, {of_what}", "ledger-refused: not-canonical", lambda: home(says_), lambda: home(THIRD, second), OURS_TOO, UNPINNED, package=(cert, b"{"))
        rows(f"W29: the same with an unreadable pair bundled, {of_what}", "ledger-refused: not-canonical", lambda: home(says_), lambda: home(THIRD, second), OURS_TOO, UNPINNED, package=(b"{", b"{"))
        rows(f"W31: a pair of ours in a third garden's folder that contradicts ours still stops, {of_what}", FORK, lambda: home(says_), lambda: home(THIRD, our_fork), OURS_TOO, UNPINNED, fp=kin.fp, package=our_second)
        rows(f"W29: where the folder names her or none, her pair does answer, {of_what}", "revoked", lambda: home(says_), lambda: home(HERS, second), PINNED, UNPINNED)
    bare_pot = home(None, one, marker=False)
    g = S.Garden(bare_pot, None, none, kept_with(), PINNED, at=NOW, running=home(THIRD, second))
    check("W29: there too a pot without garden.json that holds a pair is named", (g.answering(planted.fp), g.ours.notes), (None, [f"{GARDENS} was not asked: {bare_pot} has no garden.json"]))
    third_cert = certificate(p=person2, seq=3, previous=named(newer_cert, "certificate"), issued="2030-01-25T00:00:00Z")
    third_pair = (third_cert, ledger(third_cert, entries, 2, named(repaired[1], "ledger"), (root, person2), "2030-01-25T00:00:00Z"))
    for of_what, copy_, fp_ in (("our own pot", lambda: home(GARDEN), kin.fp), ("her pot, a key of hers", lambda: home(HERS, first), planted.fp)):
        rows(f"W25: an older certificate alone that the held one does not follow, {of_what}", "ledger-refused: seq-behind", copy_, lambda: home(GARDEN), PINNED, WITH_OURS, fp=fp_, package=(other_cert, None), k=kept_with(third_pair))
        rows(f"W25: one that it does follow is passed over, {of_what}", "active", copy_, lambda: home(GARDEN), PINNED, WITH_OURS, fp=fp_, package=(newer_cert, None), k=kept_with(third_pair))
    check("W25: the same beside a good pair named by hand", short(S.find([place(PACKAGE, (other_cert, None))], pin(), kept_with(third_pair), by_hand=third_pair))[1:], ("ledger-refused", "seq-behind"))
    for order in ((third_cert, other_cert), (other_cert, third_cert)):
        found = S.find([place(n, (c, None)) for n, c in zip((PACKAGE, GARDENS), order)], pin(), kept_with())
        check("W25: two certificates alone, and the newer does not follow the older", (found.verifier, short(found)[1] != "ledger-missing"), (None, True))
    # one folder is asked once; both are asked for sets and proofs
    here_ = home(HERS, first)
    link_ = lay({}) / "link"
    link_.symlink_to(here_)
    g = S.Garden(link_, None, none, kept_with(), PINNED, running=here_)
    check("W26: one folder under two names is asked once", (g.answering(planted.fp)[0].source, len(g.answering(planted.fp)[1])), (GARDENS, 1))
    g = S.Garden(home(HERS, first), None, none, kept_with(), PINNED, at=NOW, running=home(HERS, second)).answering(planted.fp)
    check("W26: both folders are asked for sets and proofs", (g[0].source, [p.name for p in g[1]]), (S.RUNNING, [GARDENS, S.RUNNING]))
    message = S.Garden(home(HERS, other_first), None, none, kept_with(), PINNED, at=NOW, running=home(HERS, first)).answering(planted.fp)[0].message
    check("W26: a contradiction names both folders", all(x in (message or "") for x in (f"{GARDENS}: ", f"{S.RUNNING}: ")))
    # the program's own question, a site's answer, goes by what it holds itself
    asked_of = S.Garden(home(HERS, first), None, none, kept_with(), BOTH, running=home(THIRD, third)).answering(None)
    of_a_copy = S.Garden(home(None, second), None, none, kept_with(), PINNED, at=NOW, running=home(HERS, first)).answering(None)
    check("nor is a copy without a name asked, though it holds the newer pair", ([p.name for p in of_a_copy[1]], of_a_copy[0].verifier._ledger["ledger"]["seq"]), ([GARDENS], 1))
    check("a question without a key is asked of the running garden's pair", asked_of and json.loads(K.canonical(asked_of[0].verifier._ledger))["ledger"]["garden"], THIRD)

    try:
        got = S.find([], pin(garden=K.FIXTURE_GARDEN), kept_with())
    except ValueError as e:
        got = "fixture garden" in str(e)
    check("R25: in production no program starts with a pin of the fixture garden", got)
    check("R25: its name in a garden.json is no pin", who(home(K.FIXTURE_GARDEN), planted.fp), None)

    # ── the set, the proof and the re-attestation ──
    data = b"a file\n"

    def seal_by(k):
        import hashlib
        body = {"format": K.SEAL_FORMAT, "id": "X", "signer": k.holder, "role": "owner", "fingerprint": k.fp, "timestamp": START,
                "algorithm": K.SEAL_ALGORITHM, "target": "a.md", "file-hash": hashlib.blake2b(data, digest_size=64).hexdigest()}
        return {**body, "signature": k.sign(f"{K.SEAL_LINE}\n{K.canonical(body)}".encode())["sig"]}

    def set_over(leaf, k, by=(root, person)):
        body = {"format": K.FROZEN_SET, "garden": GARDEN, "size": 1, "root": K.leaf_hash(leaf), "signers": [k.fp], "window": None, "built": START}
        return signed("set", body, *by), K.canonical({"leaf": leaf, "index": 0, "size": 1, "path": []}).encode()

    s = seal_by(lost)
    leaf = {**K.seal_leaf(s), "window": True}
    good_set, good_proof = set_over(leaf, lost)
    unsigned = K.canonical({**json.loads(good_set), "signatures": json.loads(good_set)["signatures"][:1]}).encode()
    att = {"format": K.RE_ATTESTATION, "garden": GARDEN, "holder": "alpha", "issued": START, "leaves": [K.leaf_hash(leaf)]}
    word = K.canonical({"attestation": att, "signature": kin.sign(K.signed_bytes(att))}).encode()
    bad_word = K.canonical({"attestation": att, "signature": kin.sign(b"")}).encode()
    other_att = {**att, "leaves": ["0" * 64]}
    other_word = K.canonical({"attestation": other_att, "signature": kin.sign(K.signed_bytes(other_att))}).encode()
    other_set, other_proof = set_over({**leaf, "seal": "0" * 64}, lost)
    revoked = lost.entry(**{**more, "status": "revoked", "until": NOW, "since": NOW, "frozen": named(good_set, "set")})
    pair = (cert, ledger(cert, [kin.entry(**more), revoked]))
    name = K.seal_leaf(s)["seal"]
    file = lay({"a.md": data}) / "a.md"
    whole = S.folder(PACKAGE, lay({f"frozen/{named(good_set, 'set')}.json": good_set, f"proofs/{name}.json": good_proof,
                                   f"re-attestations/{name}.json": word}))

    noted = [""]                         # what the last question noted

    def ask(near: dict, places=(whole,)):
        for kind in S.BESIDE:
            (file.parent / S.BESIDE[kind].format("a.md")).unlink(missing_ok=True)
        for kind, d in near.items():
            (file.parent / S.BESIDE[kind].format("a.md")).write_bytes(d)
        found = S.find([place(PACKAGE, pair)], pin(), at=LATER)
        try:
            got = S.seal(found, s, data, [S.beside(file), *places])
        except Exception as e:           # a crash is a wrong answer, never the end of the run
            got = {"verdict": type(e).__name__, "reason": None}
        noted[:] = found.notes or [""]
        return got["verdict"], got["reason"], len(found.notes)

    check("every paper in the package", ask({}), ("retired", None, 0))
    check("every paper beside the file", ask({"frozen": good_set, "proof": good_proof, "re-attestation": word}, ()), ("retired", None, 0))
    check("a badly signed set beside the file, a good one in the package", ask({"frozen": unsigned}), ("retired", None, 1))
    check("the badly signed one alone counts", ask({"frozen": unsigned}, ())[:2], ("revoked", "frozen-set-unsigned"))
    unread = {"no JSON": b"{", "of another shape": b"{}", "no bytes": b"", "only the word null": b"null"}
    in_the_note = lambda kind: (file.parent / S.BESIDE[kind].format("a.md")).as_posix()  # noqa: E731
    for what, d in {**unread, "in loose bytes": good_set + b" "}.items():
        check(f"W18: a set, {what}, beside the file, a good one in the package", ask({"frozen": d}), ("retired", None, 1))
        check(f"W18: a set, {what}, and no other: not found, and the note names the file",
              (ask({"frozen": d}, ()), in_the_note("frozen") in noted[0]), (("revoked", "no-frozen-set", 1), True))
    for what, d in {**unread, "in loose bytes": good_proof + b" ", "with a size of 1.0": good_proof.replace(b'"size":1', b'"size":1.0'),
                    "with a size of 2^53": good_proof.replace(b'"size":1', b'"size":%d' % 2 ** 53)}.items():
        check(f"W18: a proof, {what}, beside the file, a good one in the package", ask({"proof": d}), ("retired", None, 1))
        check(f"W18: a proof, {what}, and no other: not found, and the note names the file",
              (ask({"frozen": good_set, "proof": d}, ()), in_the_note("proof") in noted[0]), (("revoked", "no-proof", 1), True))
    for what, d in {**unread, "in loose bytes": word + b" ", "a list": b"[]"}.items():
        check(f"W18: a re-attestation, {what}, beside the file, a good one in the package", ask({"re-attestation": d}), ("retired", None, 1))
        check(f"W18: a re-attestation, {what}, and no other: not found, and the note names the file",
              (ask({"frozen": good_set, "proof": good_proof, "re-attestation": d}, ()), in_the_note("re-attestation") in noted[0]),
              (("revoked", "needs-re-attestation", 1), True))
    check("W18: one that fails beside one that cannot be read: the one that fails counts",
          ask({"frozen": b"{}"}, (S.folder(PACKAGE, lay({f"frozen/{named(good_set, 'set')}.json": unsigned})),))[:2], ("revoked", "frozen-set-unsigned"))
    check("another set beside the file was not found", ask({"frozen": other_set}), ("retired", None, 0))
    check("nor when it is the only one", ask({"frozen": other_set}, ()), ("revoked", "no-frozen-set", 0))
    check("a proof for another leaf beside the file", ask({"proof": other_proof}), ("retired", None, 0))
    check("nor when it is the only one", ask({"frozen": good_set, "proof": other_proof}, ()), ("revoked", "no-proof", 0))
    broken = K.canonical({**json.loads(good_proof), "path": ["0" * 64]}).encode()
    check("a proof that does not walk, beside the file", ask({"proof": broken}), ("retired", None, 1))
    check("alone it counts", ask({"frozen": good_set, "proof": broken}, ())[:2], ("revoked", "proof-root"))
    check("a badly signed re-attestation beside the file, a good one in the package", ask({"re-attestation": bad_word}), ("retired", None, 1))
    check("alone it counts", ask({"frozen": good_set, "proof": good_proof, "re-attestation": bad_word}, ())[:2], ("revoked", "re-attestation-refused"))
    check("one for another leaf was not found", ask({"frozen": good_set, "proof": good_proof, "re-attestation": other_word}, ()),
          ("revoked", "needs-re-attestation", 0))

    shutil.rmtree(T)
    print(f"{'FAILED: ' + str(count['failed']) if count['failed'] else 'ALL PASS'}: {count['all'] - count['failed']} of {count['all']} checks, "
          f"{asked} vectors asked with their papers on disk")
    return 1 if count["failed"] else 0


if __name__ == "__main__":
    sys.exit(main())
