#!/usr/bin/env python3
# ---
# id: 01MAW2PW168D48E23N7DYPFM2D
# title: test-key-ledger-py.py — the Python verifier against the shared vectors
# type: script
# tended-by: baisai
# created: 2026-12-27
# updated: 2026-12-28
# copyright: © 2026 Bonsai Garden · bon-sai.garden
# ---
"""
test-key-ledger-py.py — lib/key_ledger.py must give the verdict of every case in fixtures/key-v2-vectors.json, all nine
fields of it. The vectors are read from where they live and never copied. No key of anybody's is used: the last section
signs a small garden of its own with keys made for the run and thrown away with it.

    python3 test-key-ledger-py.py [--module PATH] [--quiet] [--first]

The drift checks: the vectors are pinned by their hash, so a changed file is read by a person before this passes again; a
case that is not run is a failure, but for the ones that wait for a ruling (`open`), which are named here; and every
sentence shown is held against the table in references/key-ledger-format.md.
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import importlib.util
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ap = argparse.ArgumentParser()
ap.add_argument("--module", default=str(HERE / "lib" / "key_ledger.py"))
ap.add_argument("--quiet", action="store_true", help="print the failures and the last line only")
ap.add_argument("--first", action="store_true", help="stop at the first failure (the mutants ask no more than that)")
A = ap.parse_args()

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("key_ledger_under_test", A.module)
K = importlib.util.module_from_spec(spec)
spec.loader.exec_module(K)

# The vectors as this verifier was last held against them. A new hash here means: somebody read what changed.
# The first half of the hash only: 128 bits show any change, and 64 hex digits are the length of a key, which
# tools/check-no-key-material.py refuses. An entry in its list would pass a real key in this file too.
VECTORS_SHA256 = "d2563989c1d95a6073d9a56d20fcb3bf"
CASES, NO_VERDICT, REFUSED = 382, 5, 6        # three lists: a runner that reads only `cases` passes without the other two
WAITING = {"S55"}                    # the bond: nobody builds it until the gardener has answered
OPEN = WAITING | {"S147", "R16", "R17"}      # they wait with it, and have their verdict until then (ruling R4)
MARKED = {"S17", "S50", "R01", "R02", "R03", "R04", "R05", "R06", "R07", "R08", "R09", "R10", "R11", "R12", "R14", "R15",
          "R16", "R17", "R18", "R19"}

RAW = (HERE / "fixtures" / "key-v2-vectors.json").read_bytes()
V = json.loads(RAW)
FORMAT = (HERE / "references" / "key-ledger-format.md").read_text("utf-8")
failed = total = 0
RULED = set()


def check(name: str, got, want=True) -> None:
    global failed, total
    total += 1
    if re.match(r"R[0-9]+: ", name):
        RULED.add(name.split(":")[0])
    if got == want:
        if not A.quiet:
            print(f"  ok    {name}")
        return
    failed += 1
    print(f"  FAIL  {name}\n        want {want!r}\n        got  {got!r}")
    if A.first:
        print("FAILED: at the first failure")
        sys.exit(1)


def attempt(f, *a, **k):
    """What a call returns, or the name of what it raises: a crash is a wrong answer, never the end of the run."""
    try:
        return f(*a, **k)
    except Exception as e:
        return type(e).__name__


def doc(section: str, name):
    """A document from the vectors as the bytes a verifier gets. The vectors show it parsed."""
    if name in V["papersAsBytes"].get(section, {}):       # a paper's file, as its bytes
        return base64.b64decode(V["papersAsBytes"][section][name])
    return None if name is None else K.canonical(V[section][name]).encode("utf-8")


def proof_of(name):
    """A proof: its file's bytes where the vectors give them, else parsed. One has a size of 2^53, which no file can hold."""
    return doc("proofs", name) if name in V["papersAsBytes"]["proofs"] else V["proofs"][name] if name else None


def pins(name: str) -> dict:
    p = V["pins"][name]
    if name in V["papersAsBytes"]["pins"]:
        return dict(p, site=doc("pins", name))
    return dict(p, site=None if p["site"] is None else K.canonical(p["site"]).encode("utf-8"))


def verifier(c: dict, mode: str | None = None):
    certificate, ledger = doc("certificates", c["certificate"]), doc("ledgers", c["ledger"])
    if c["kind"] == "document":
        d = V["documents"][c["document"]]
        data = base64.b64decode(d["bytes"])
        certificate, ledger = (data, None) if d["kind"] == "certificate" else (certificate, data)
    seen = V["seen"][c["seen"]] if c["seen"] else {"certificate": None, "ledger": None}
    return K.Verifier(pins(c["pins"]), c["at"], certificate, ledger,
                      (doc("certificates", seen["certificate"]), doc("ledgers", seen["ledger"])), mode or c["mode"])


def sent_as(name: str, indent=None) -> bytes:
    """An answer as the bytes that came. Some no JSON text can hold (hex), some no canonical document. A name in none of the three is an error."""
    if name in V["answersAsBytes"]:
        return bytes.fromhex(V["answersAsBytes"][name])
    return (V["answersAsText"].get(name) or json.dumps(V["answers"][name], ensure_ascii=False, indent=indent)).encode("utf-8")


def run(c: dict, mode: str | None = None):
    if c["kind"] == "anchor":
        return K.anchor(doc("anchors", c["anchor"]), doc("frozen", c["frozen"]), mode or c["mode"])
    v = verifier(c, mode)
    if c["kind"] == "document":
        return v.documents()
    if c["kind"] == "answer":
        return v.answer(sent_as(c["answer"]), receipt=c["use"] == "receipt")
    if c["kind"] == "countersign":
        s = c["shipped"]
        shipped = s and (doc("certificates", s["certificate"]), doc("ledgers", s["ledger"]))
        return v.countersign(doc("countersigns", c["countersign"]), c["artifact"], shipped)
    frozen, proof = doc("frozen", c["frozen"]), proof_of(c["proof"])
    if c["kind"] == "succession":
        return v.succession(doc("successions", c["succession"]), frozen, proof)
    attest = c.get("attest")
    if attest:
        attest = {"attestation": doc("attestations", attest["attestation"]), "frozen": doc("frozen", attest["frozen"]),
                  "proof": proof_of(attest["proof"])}
    if c["kind"] == "seal":
        return v.seal(V["seals"][c["seal"]], V["files"][c["file"]].encode("utf-8"), frozen, proof, attest)
    if c["kind"] == "statement":
        s = V["statements"][c["statement"]]
        return v.statement(s["bytes"].encode("utf-8"), s["signatures"][c["signature"]], frozen, proof, attest)
    raise ValueError(f"a case of an unknown kind: {c['kind']}")


BY_ID = {c["id"]: c for c in V["cases"]}

# ── drift ──
check("the vectors are the ones this verifier was held against", hashlib.sha256(RAW).hexdigest()[:32], VECTORS_SHA256)

# The points of small order, worked out here and not read from the verifier: y is 1, -1 or 0, and for order 8 a root of d*y^4 + 2*y^2 = 1.
P_ = 2 ** 255 - 19
D_ = -121665 * pow(121666, -1, P_) % P_


def roots(a):
    r = pow(a, (P_ + 3) // 8, P_)
    return {x for x in (r, r * pow(2, (P_ - 1) // 4, P_) % P_) for x in (x, P_ - x) if x * x % P_ == a % P_}


of_order_8 = {y for s in roots(1 + D_) for y in roots((s - 1) * pow(D_, -1, P_))}
check("there are two of order 8", len(of_order_8), 2)
for y in sorted({0, 1, P_ - 1} | of_order_8):
    for sign in (0, 1):
        check(f"a point of small order is no key: y = {str(y)[:12]}, sign {sign}", K.good_public_key((y | sign << 255).to_bytes(32, "little").hex()), False)
check("every case has its own id, and none is gone", (len(V["cases"]), len(BY_ID)), (CASES, CASES))
check("the cases that wait for a ruling are the ones named here", {c["id"] for c in V["cases"] if "open" in c}, OPEN)
check("the other two lists are whole", (len(V["noVerdict"]), len(V["canonicalRefused"])), (NO_VERDICT, REFUSED))

# ── the vectors ──
for c in V["cases"]:
    if c["id"] in WAITING:
        check(f"{c['id']} waits for a ruling, and is no verdict", attempt(run, c), "BondNotSettled")
    else:
        got = attempt(run, c)
        check(f"{c['id']} {c['title']}", got, c["want"])
        if c.get("shown") and isinstance(got, dict):
            check(f"{c['id']} its words", K.words(got), c["shown"])
for c in V["noVerdict"]:
    check(f"{c['id']} {c['title']}: a named error and no verdict", attempt(run, c), "NoLedger")
for c in V["canonical"]:
    check(f"{c['id']} {c['title']}", attempt(K.canonical, c["input"]), c["canonical"])
for c in V["canonicalRefused"]:
    check(f"{c['id']} {c['title']}", attempt(K.parse, c["json"].encode("utf-8")), "NotCanonical")

# ── the counter-sign is off: every other question, with the counter-sign out of reach ──
def out_of_reach(*_a, **_k):
    raise AssertionError("asked for a counter-sign, and the question is none")


judged, K.Verifier.countersign = K.Verifier.countersign, out_of_reach
for c in V["cases"]:
    if c["kind"] != "countersign":
        check(f"{c['id']}, with no counter-sign in reach", attempt(run, c), "BondNotSettled" if c["id"] in WAITING else c["want"])
K.Verifier.countersign = judged

# ── the marked period (the trust machinist's test for every lane) ──
marked = {c["id"] for c in V["cases"] if c["want"]["window"] is True}
check("the cases with `window` true are the ones named here", marked, MARKED)
for i in sorted(marked):
    got = attempt(run, BY_ID[i])
    said = K.words(got) if isinstance(got, dict) else None
    check(f"{i} says that the period is marked",
          bool(said) and "gardener has marked" in said and "to read with care" in said)
    check(f"{i} does not say that the seal predates the revocation", bool(said) and "predates" not in said)

# ── the words, against the format's own tables ──
table = FORMAT[FORMAT.index("### The words shown"):FORMAT.index("## The order of checks")]
rows = dict(re.findall(r"^\| (.+?) \| (.+?) \|$", table, re.M))
FILL = {"until": "<until>", "since": "<since>", "revoked-since": "<revoked-since>"}


def shown(verdict, reason=None, window=None, later=False):
    v = dict(dict.fromkeys(K.VERDICT_FIELDS), verdict=verdict, reason=reason, window=window, **FILL)
    v["revoked-since"] = "<revoked-since>" if later else None
    return (K.words(v) or "").replace("<", "`<").replace(">", ">`")


ROWS = {
    "`retired`": [("retired",)],
    "`retired` with `revoked-since`, `window` false": [("retired", None, False, True)],
    "`retired-unproven`": [("retired-unproven", r) for r in ("no-set-named", "signer-not-covered", "proof-malformed",
                                                              "proof-other-leaf", "proof-size", "proof-root")],
    "`retired-unproven`, `frozen-set-malformed` or `frozen-set-not-named`":
        [("retired-unproven", "frozen-set-malformed"), ("retired-unproven", "frozen-set-not-named")],
    "`retired-unproven`, `frozen-set-unsigned`": [("retired-unproven", "frozen-set-unsigned")],
    "`proof-unavailable`": [("proof-unavailable", "no-proof"), ("proof-unavailable", "no-frozen-set")],
    "`revoked`, any other reason": [("revoked", r) for r in ("no-set-named", "signer-not-covered", "proof-malformed",
                                                             "proof-other-leaf", "proof-size", "proof-root")],
    "`revoked`, `no-proof` or `no-frozen-set`": [("revoked", "no-proof"), ("revoked", "no-frozen-set")],
    "`revoked`, `frozen-set-malformed` or `frozen-set-not-named`":
        [("revoked", "frozen-set-malformed"), ("revoked", "frozen-set-not-named")],
    "`revoked`, `frozen-set-unsigned`": [("revoked", "frozen-set-unsigned")],
    "`revoked`, `needs-re-attestation`": [("revoked", "needs-re-attestation", True)],
    "`lapsed`": [("lapsed", "certificate"), ("lapsed", "ledger")],
    "`ledger-refused`": [("ledger-refused", "malformed")],
    "`ledger-refused`, `not-yet-valid`": [("ledger-refused", "not-yet-valid")],
    "`retired` with `window` true and `revoked-since`; it stands alone, nothing is added to it": [("retired", None, True, True)],
    "`revoked`, `re-attestation-refused`": [("revoked", "re-attestation-refused", True)],
    "`succession-confirmed`": [("succession-confirmed",)],
    "`succession-refused`": [("succession-refused", "malformed")],
}
ADDED = "`retired` without `revoked-since`, `window` true, added"
check("the format's table has the rows known here, and no other", set(rows) - {"When", "---"}, set(ROWS) | {ADDED})
for when, asked in ROWS.items():
    for a in asked:
        check(f"the words for {' '.join(str(x) for x in a)}", shown(*a), rows.get(when))
check("the words for a retired key's marked seal", shown("retired", None, True), f"{rows.get('`retired`')} {rows.get(ADDED)}")
check("the words for an anchor refused", K.words({"verdict": "anchor-refused", "reason": "malformed"})
      in " ".join(FORMAT.split()))
check("no words where the format gives none", [shown(v) for v in ("ok", "unknown-signer", "anchor-names-set")], ["", "", ""])

# ── the test garden, in production ──
# What is judged decides (rulings R23 and R25). In these no document that is judged names the test garden, and the verdict is the case's own.
NOT_ITS_OWN = {"A01": "no document at all: the keys are the program's own, and `find` refuses to start with that garden's pin",
               "A02": "the same", "D41": "bytes that are not canonical name no garden", "P8": "the same", "K14": "the same",
               "D78": "a file that holds only null names none", "K15": "the same",
               "P3": "a paper beside another garden's documents", "P7": "the same", "P9": "inside a signed statement"}
for c in V["cases"]:
    got = attempt(run, c, "production")
    if c["id"] in NOT_ITS_OWN:
        check(f"{c['id']} in production has its own verdict: {NOT_ITS_OWN[c['id']]}", got, c["want"])
    elif got != dict(dict.fromkeys(K.VERDICT_FIELDS), verdict="fixture-refused"):
        check(f"{c['id']} in production is refused by name", got, "fixture-refused")
check("every other case of the test garden, asked in production, is refused by name", True)
c = BY_ID["S10"]
check("a mode nobody knows is production", run(c, "tset")["verdict"], "fixture-refused")
check("production is what a caller gets who names no mode",
      K.Verifier(pins("release"), c["at"], doc("certificates", "C1"), doc("ledgers", "L1")).documents()["verdict"],
      "fixture-refused")

# ── no ledger: as today. A bad one: refused ──
seal, data = V["seals"]["b"], V["files"]["b"].encode("utf-8")
plain = dict(pins("release"))
check("no ledger at all is no verdict: a named error, and the caller keeps today's path",
      attempt(K.Verifier(plain, c["at"], mode="test").seal, seal, data), "NoLedger")
check("nor with a certificate and no ledger yet",
      attempt(K.Verifier(plain, c["at"], doc("certificates", "C1"), mode="test").seal, seal, data), "NoLedger")
for name, bad in (("empty", b""), ("cut short", doc("ledgers", "L1")[:-1]), ("not JSON", b"no"), ("a list", b"[]"),
                  ("deep", b"[" * 200000), ("a long number", b"1" * 5000)):
    got = attempt(K.Verifier(plain, c["at"], doc("certificates", "C1"), bad, mode="test").seal, seal, data)
    check(f"a ledger that is {name} is refused", isinstance(got, dict) and got["verdict"], "ledger-refused")
had = (doc("certificates", "C1"), doc("ledgers", "L1"))
artifact = BY_ID["C1"]["artifact"]
for name, given in (("neither document", None), ("the certificate alone", had[0])):
    left_out = K.Verifier(plain, c["at"], given, None, had, "test")
    check(f"given {name}, the ledger accepted before is used for a seal", attempt(left_out.seal, seal, data), c["want"])
    got = attempt(K.Verifier(plain, c["at"], given, None, had, "test").countersign, None, artifact)
    check(f"given {name}, the counter-sign is still asked for", isinstance(got, dict) and got["reason"], "no-signature")
newer = K.Verifier(plain, "2030-09-15T00:00:00Z", doc("certificates", "C2"), None, had, "test")
check("a newer certificate alone is accepted as a document", newer.documents()["verdict"], "certificate-accepted")
got = newer.seal(seal, data)
check("and the older ledger does not stand under it", (got["verdict"], got["reason"], got["pin"]),
      ("ledger-refused", "certificate-mismatch", None))

# ── spellings that Python reads more loosely than the format ──
for text, why in (("2030-06-01T08:00:00Z\n", "a newline after it"), ("２030-06-01T08:00:00Z", "a digit that is not ASCII"),
                  ("2030-06-01T24:00:00Z", "an hour that does not exist")):
    check(f"a time with {why}", attempt(K.moment, text), "Malformed")
check("a fingerprint with a newline after it", K._hex("0" * 32 + "\n", 32), False)
check("true is not the number 1", K._is_int(True), False)

# ── rules that no shared case holds: changed vectors, and a small garden with keys made for this run ──
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey  # noqa: E402

check("a lone surrogate has no canonical form", attempt(K.canonical, {"a": "\ud800"}), "NotCanonical")

swapped = json.loads(json.dumps(V["frozen"]["F1"]))
a, b = swapped["signatures"]
a["sig"], b["sig"] = b["sig"], a["sig"]
s11 = BY_ID["S11"]
got = verifier(s11).seal(V["seals"]["a"], V["files"]["a"].encode("utf-8"), K.canonical(swapped).encode("utf-8"), V["proofs"]["a"])
check("the named set, with signatures that do not hold", (got["verdict"], got["reason"]),
      ("retired-unproven", "frozen-set-unsigned"))

GARDEN, START, END, NOW = "THROWAWAYGARDEN", "2030-01-01T00:00:00Z", "2030-06-01T00:00:00Z", "2030-02-01T00:00:00Z"


class Key:
    def __init__(self, holder: str, role: str):
        self.secret, self.holder, self.role = Ed25519PrivateKey.generate(), holder, role
        self.pk = self.secret.public_key().public_bytes_raw().hex()
        self.fp = K.fingerprint(self.pk)

    def entry(self, **more) -> dict:
        return {"fp": self.fp, "pk": self.pk, "holder": self.holder, "role": self.role, "status": "active",
                "from": START, "until": None, "since": None, "successor": None, **more}

    def sign(self, message: bytes) -> dict:
        return {"fp": self.fp, "sig": base64.b64encode(self.secret.sign(message)).decode("ascii")}


def signed(name: str, body: dict, *keys) -> bytes:
    return K.canonical({name: body, "signatures": [{"role": k.role, **k.sign(K.signed_bytes(body))} for k in keys]}).encode()


root, person, site = Key("garden", "garden-root"), Key("gardener", "person"), Key("site", "verifier")
kin, friend, reserve = Key("alpha", "kin"), Key("friend", "principal"), Key("garden", "recovery")


def by_fp(entries: list) -> list:
    return sorted(entries, key=lambda e: e["fp"])


head = {"garden": GARDEN, "seq": 1, "issued": START, "expires": END, "previous": None}
cert_body = {"format": K.CERTIFICATE, **head, "keys": by_fp([k.entry() for k in (root, person, site, reserve)])}
own_cert = signed("certificate", cert_body, root)


MORE = {"epoch": 2, "frozen": None, "bond": False}


def ledger_of(entries: list, **body) -> bytes:
    return signed("ledger", {"format": K.LEDGER, **head, "epoch": 2, "certificate": K.sha256(K.signed_bytes(cert_body)),
                             "keys": by_fp(entries), **body}, root, person)


def own_ledger(**kin_fields) -> bytes:
    return ledger_of([kin.entry(**{**MORE, **kin_fields}), friend.entry(**MORE)])


def own(ledger=None, own_pins=None, certificate=None, seen=(None, None), at=NOW):
    return K.Verifier(own_pins or {"release": {"garden": GARDEN, "root": root.fp}, "site": None, "verifiers": []}, at,
                      certificate or own_cert, ledger or own_ledger(), seen)


def said(v) -> tuple:
    return (v["verdict"], v["reason"]) if isinstance(v, dict) else (v, None)


def hash_of(document: bytes, body: str) -> str:
    return K.sha256(K.signed_bytes(json.loads(document)[body]))


def site_pin(garden=GARDEN, issued=START, expires=END) -> dict:
    pin = {"format": K.ROOT_PIN, "garden": garden, "root": root.fp, "issued": issued, "expires": expires}
    return {"release": None, "verifiers": [site.pk],
            "site": K.canonical({"pin": pin, "signature": site.sign(K.signed_bytes(pin))}).encode("utf-8")}


check("the small garden's ledger is accepted, in production", own().documents()["verdict"], "ledger-accepted")
got = own(own_ledger(successor=kin.fp)).documents()
check("an active key with a successor", (got["verdict"], got["reason"]), ("ledger-refused", "malformed"))
for garden, want in ((GARDEN, "ledger-accepted"), ("ANOTHERGARDEN", "ledger-refused")):
    check(f"a site pin, truly signed, for {garden}", own(own_pins=site_pin(garden)).documents()["verdict"], want)
agreeing = {**site_pin(), "release": {"garden": GARDEN, "root": root.fp}}
for name, p, want in (("agree", agreeing, False), ("differ", {**agreeing, "release": {"garden": GARDEN, "root": person.fp}}, True), ("are not there", {}, False),
                      ("differ, and the site's is for another garden", {**agreeing, "site": site_pin("ANOTHERGARDEN")["site"], "release": {"garden": GARDEN, "root": person.fp}}, False)):
    check(f"the release's pin and the site's {name}", K.Verifier(p, NOW).pins_differ(GARDEN), want)
words_ = b"bonsai-garden-consent/1\n{}"
check("a statement by an active kin", own().statement(words_, kin.sign(words_))["verdict"], "ok")
for k in (friend, site, reserve):
    got = own().statement(words_, k.sign(words_))
    check(f"a statement by a {k.role} key", (got["verdict"], got["reason"]), ("rejected", "role"))
bare = b"bonsai-garden-consent/1"
got = own().statement(bare, kin.sign(bare))
check("a format line with no newline after it", (got["verdict"], got["reason"]), ("rejected", "format-line"))

# ── the rulings after the freeze, each with keys made for this run: R1 to R20, and some of A and B ──
OTHER, ENDED = "ANOTHERGARDEN", "2030-01-15T00:00:00Z"
check("R1: a ledger of another garden", said(own(ledger_of([kin.entry(**MORE)], garden=OTHER)).documents()),
      ("ledger-refused", "certificate-mismatch"))


def set_over(message: bytes, *signers, garden=GARDEN, window=False) -> tuple:
    """A set of one leaf, a statement by the first signer; and its proof."""
    leaf = {**K.statement_leaf(message, signers[0].fp), "window": window}
    body = {"format": K.FROZEN_SET, "garden": garden, "size": 1, "root": K.leaf_hash(leaf),
            "signers": sorted(k.fp for k in signers), "window": None, "built": ENDED}
    return signed("set", body, root, person), {"leaf": leaf, "index": 0, "size": 1, "path": []}


for garden, want in ((GARDEN, ("retired", None)), (OTHER, ("retired-unproven", "frozen-set-not-named"))):
    frozen, proof = set_over(words_, kin, garden=garden)
    v = own(own_ledger(status="retired", until=ENDED, frozen=hash_of(frozen, "set")))
    check(f"R1: a set the entry names, of {garden}", said(v.statement(words_, kin.sign(words_), frozen, proof)), want)


def release(by, ledger: bytes, garden=GARDEN, issued=NOW) -> bytes:
    body = {"format": K.COUNTERSIGN, "garden": garden, "release": "1", "issued": issued, "ledger": hash_of(ledger, "ledger"),
            "artifacts": [artifact]}
    return K.canonical({"statement": body, "signature": by.sign(K.signed_bytes(body))}).encode("utf-8")


first = own_ledger()
second = ledger_of([kin.entry(**MORE), friend.entry(**MORE)], seq=2, previous=hash_of(first, "ledger"))
check("R1: a counter-sign that names another garden", said(own(first).countersign(release(person, first, OTHER), artifact)),
      ("countersign-missing", "other-ledger"))
renewed = own(second, site_pin(issued="2030-03-01T00:00:00Z"), at="2030-04-01T00:00:00Z")
got = renewed.countersign(release(person, first), artifact, (own_cert, first))
check("R2: an older release, under a site pin renewed since", (got["verdict"], got["pin"]), ("countersigned", "site"))
for at, want in (("2030-02-01T00:00:00Z", ("ledger-refused", "no-root-pin")), ("2030-01-31T23:59:59Z", ("ledger-accepted", None))):
    check(f"R3: a site pin that ends at 2030-02-01T00:00:00Z, at {at}", said(own(own_pins=site_pin(expires=NOW), at=at).documents()), want)

lost = Key("alpha", "kin")
marked_set, marked_proof = set_over(words_, lost, window=True)
body = {"format": K.RE_ATTESTATION, "garden": GARDEN, "holder": "alpha", "issued": START,
        "leaves": [K.leaf_hash(marked_proof["leaf"])]}
word = K.canonical({"attestation": body, "signature": kin.sign(K.signed_bytes(body))}).encode("utf-8")
own_set, own_proof = set_over(K.signed_bytes(body), kin)
for bond, want in ((False, ("retired", None)), (True, ("revoked", "re-attestation-refused"))):
    v = own(ledger_of([
        lost.entry(**{**MORE, "status": "revoked", "until": ENDED, "since": ENDED, "frozen": hash_of(marked_set, "set")}),
        kin.entry(**{**MORE, "status": "retired", "until": ENDED, "frozen": hash_of(own_set, "set"), "bond": bond})]))
    got = v.statement(words_, lost.sign(words_), marked_set, marked_proof,
                      {"attestation": word, "frozen": own_set, "proof": own_proof})
    check(f"R4: confirmed by an ended key with a good proof, its bond {bond}", said(got), want)

two = json.loads(own_cert)
two["signatures"].append({"role": "person", **person.sign(K.signed_bytes(cert_body))})
check("B7: a certificate that the person key signed too", said(own(certificate=K.canonical(two).encode("utf-8")).documents()),
      ("ledger-refused", "malformed"))
check("B6: a ledger that lists an answer key", said(own(ledger_of([Key("site", "verifier").entry(**MORE)])).documents()),
      ("ledger-refused", "malformed"))
low, high = sorted((Key("beta", "kin"), Key("gamma", "kin")), key=lambda k: k.fp)
ended = {**MORE, "status": "retired", "until": ENDED}
was = ledger_of([low.entry(**ended), high.entry(**ended)])
now_ = ledger_of([low.entry(**{**ended, "from": "2030-01-02T00:00:00Z"}), high.entry(**MORE)], seq=2, previous=hash_of(was, "ledger"))
check("B10: the first key breaks the last rule, the second an earlier one", said(own(now_, seen=(own_cert, was)).documents()),
      ("ledger-refused", "key-returned"))
check("B10: a counter-sign for another ledger, by the wrong key", said(own(first).countersign(release(kin, second), artifact)),
      ("countersign-missing", "other-ledger"))
check("B12: an entry with an empty holder", said(own(own_ledger(holder="")).documents()), ("ledger-refused", "malformed"))

# R3, for the certificate and the ledger as for the pin
for at, want in (("2030-05-31T23:59:59Z", ("ledger-accepted", None)), (END, ("lapsed", "certificate"))):
    check(f"R3: a certificate and a ledger that end at {END}, at {at}", said(own(at=at).documents()), want)
short = ledger_of([kin.entry(**MORE)], expires=NOW)
check("R3: a ledger alone at its last second", said(own(short).documents()), ("lapsed", "ledger"))

bonded = own_ledger(bond=True)
check("R4: a statement by an active key with a bond", attempt(own(bonded).statement, words_, kin.sign(words_)), "BondNotSettled")
frozen, proof = set_over(words_, kin)
v = own(own_ledger(status="retired", until=ENDED, frozen=hash_of(frozen, "set"), bond=True))
check("R4: a statement by an ended one goes by its set", said(v.statement(words_, kin.sign(words_), frozen, proof)), ("retired", None))
v = own(ledger_of([lost.entry(**{**MORE, "status": "revoked", "until": ENDED, "since": ENDED, "frozen": hash_of(marked_set, "set")}),
                   kin.entry(**{**MORE, "bond": True})]))
check("R4: an active one confirms nothing", said(v.statement(words_, lost.sign(words_), marked_set, marked_proof, {"attestation": word})),
      ("revoked", "re-attestation-refused"))

LARGEST = 2 ** 53 - 1
for n, want in ((LARGEST, f"[{LARGEST}]"), (-LARGEST, f"[-{LARGEST}]"), (LARGEST + 1, "NotCanonical"), (-LARGEST - 1, "NotCanonical")):
    check(f"R5: the integer {n}", attempt(K.canonical, [n]), want)

FILE = b"a file\n"


def seal_by(k, data: bytes = FILE, **more) -> dict:
    body = {"format": K.SEAL_FORMAT, "id": "THROWAWAY", "signer": k.holder, "role": "owner", "fingerprint": k.fp, "timestamp": START,
            "algorithm": K.SEAL_ALGORITHM, "target": "a.md", "file-hash": hashlib.blake2b(data, digest_size=64).hexdigest(), **more}
    return {**body, "signature": k.sign(f"{K.SEAL_LINE}\n{K.canonical(body)}".encode("utf-8"))["sig"]}


def succession_by(old, new, garden=GARDEN) -> bytes:
    body = {"format": K.SUCCESSION, "garden": garden, "holder": old.holder, "role": old.role, "form": "planned", "from": old.fp,
            "to": new.fp, "issued": ENDED}
    m = K.signed_bytes(body)
    return K.canonical({"succession": body, "signatures": [{"role": "old", **old.sign(m)}, {"role": "certifier", **person.sign(m)}]}).encode()


TEST = K.FIXTURE_GARDEN
stray, stray_proof = set_over(words_, kin, garden=TEST)
stray_word = K.canonical({"attestation": {**body, "garden": TEST}, "signature": kin.sign(b"")}).encode("utf-8")
beside = (stray, stray_proof, {"attestation": stray_word, "frozen": stray, "proof": stray_proof})
heir = Key("alpha", "kin")
handed_on = ledger_of([kin.entry(**{**MORE, "status": "retired", "until": ENDED, "successor": heir.fp}), heir.entry(**MORE)])
check("R6: papers of the test garden beside a good seal, in production", said(own().seal(seal_by(kin), FILE, *beside)), ("ok", None))
check("R6: beside a good statement", said(own().statement(words_, kin.sign(words_), *beside)), ("ok", None))
check("R6: beside a good succession", said(own(handed_on).succession(succession_by(kin, heir), stray, stray_proof)),
      ("succession-confirmed", None))
check("R6: a succession of the test garden, itself being checked", said(own(handed_on).succession(succession_by(kin, heir, TEST))),
      ("fixture-refused", None))
check("R6: a counter-sign of the test garden, itself being checked", said(own(first).countersign(release(person, first, TEST), artifact)),
      ("fixture-refused", None))

DECLARED = {"reason": "being edited", "closer": "alpha", "ruled-by": "gardener", "opened-at": START, "expires": END, "open-hash": "0" * 128}
opened = seal_by(kin, open=DECLARED)
check("R7: an open seal beside the changed file", said(own().seal(opened, b"changed")), ("rejected", "file-hash"))
check("R7: what its key's word is worth, while the key is active", said(own().open_seal(opened)), ("ok", None))
frozen, proof = set_over(words_, kin)
over = {"status": "retired", "until": ENDED, "frozen": hash_of(frozen, "set")}
check("R7: once the key has ended it is not `ok`", said(own(own_ledger(**over)).open_seal(opened)), ("proof-unavailable", "no-frozen-set"))
check("R7: nor once it is revoked", said(own(own_ledger(**{**over, "status": "revoked", "since": ENDED})).open_seal(opened)),
      ("revoked", "no-frozen-set"))
check("R7: nor when the declaration was changed",
      said(own().open_seal({**opened, "open": {**DECLARED, "expires": "2031-01-01T00:00:00Z"}})), ("rejected", "bad-signature"))
check("R7: nor by a key nobody lists", said(own().open_seal(seal_by(heir, open=DECLARED))), ("unknown-signer", None))
check("R7: a seal that declares nothing open is not asked this way", said(own().open_seal(seal_by(kin))), ("rejected", "file-hash"))
check("R7: nor does an open seal without a file hash pass", said(own().open_seal({k: x for k, x in opened.items() if k != "file-hash"})),
      ("rejected", "file-hash"))

early = ledger_of([kin.entry(**{**MORE, "successor": heir.fp}), heir.entry(**MORE)])
check("an active key that names a listed successor", said(own(early).documents()), ("ledger-refused", "malformed"))
self_named = own_ledger(status="retired", until=ENDED, successor=kin.fp)
check("R8: a key in the ledger that is its own successor", said(own(self_named).documents()), ("ledger-refused", "malformed"))
gone = Key("site", "verifier")
body8 = {**cert_body, "keys": by_fp(cert_body["keys"] + [gone.entry(status="retired", until=ENDED, successor=gone.fp)])}
check("R8: and one in the certificate", said(own(certificate=signed("certificate", body8, root)).documents()), ("ledger-refused", "malformed"))


def with_set(change: dict) -> tuple:
    """A retired kin's statement, and its set with one thing changed, truly signed and named by the entry."""
    good, proof = set_over(words_, kin)
    changed = signed("set", {**json.loads(good)["set"], **change}, root, person)
    v = own(own_ledger(status="retired", until=ENDED, frozen=hash_of(changed, "set")))
    return said(v.statement(words_, kin.sign(words_), changed, proof))


check("R9: a set with no signers", with_set({"signers": []}), ("retired-unproven", "frozen-set-malformed"))
check("R9: a window that ends before it begins", with_set({"window": {"from": ENDED, "until": START}}),
      ("retired-unproven", "frozen-set-malformed"))
check("R9: a window of one second does not", with_set({"window": {"from": START, "until": START}}), ("retired", None))

for name, listed in (("no artifact", []), ("an artifact with an empty name", [{"name": "", "sha256": "0" * 64}, artifact])):
    b10 = {**json.loads(release(person, first))["statement"], "artifacts": listed}
    paper = K.canonical({"statement": b10, "signature": person.sign(K.signed_bytes(b10))}).encode("utf-8")
    check(f"R10: a counter-sign with {name}", said(own(first).countersign(paper, artifact)), ("countersign-missing", "malformed"))

for ends, want in (("2030-02-01T18:00:00Z", ("ledger-accepted", None)), ("2030-02-01T12:00:00Z", ("ledger-refused", "no-root-pin")),
                   ("2030-02-01T06:00:00Z", ("ledger-refused", "no-root-pin"))):
    p = site_pin(issued="2030-02-01T12:00:00Z", expires=ends)
    check(f"R11: a site pin from 12:00 to {ends[11:16]}, at 00:00", said(own(own_pins=p).documents()), want)

own_frozen, _ = set_over(words_, kin)


def stamped(*authorities) -> dict:
    b64 = lambda x: base64.b64encode(x).decode("ascii")  # noqa: E731
    named = hash_of(own_frozen, "set")
    record = {"format": K.ANCHOR, "set": named, "opentimestamps": b64(K._OTS + bytes.fromhex(named) + b"\x00"),
              "rfc3161": [{"authority": a, "token": b64(b"t"), "chain": [b64(b"c")]} for a in authorities]}
    return said(K.anchor(K.canonical(record).encode("utf-8"), own_frozen))


check("R12: an anchor with two named authorities", stamped("a", "b"), ("anchor-names-set", None))
good_record = K.canonical({"format": K.ANCHOR, "set": hash_of(own_frozen, "set"), "opentimestamps": base64.b64encode(
    K._OTS + bytes.fromhex(hash_of(own_frozen, "set")) + b"\x00").decode(), "rfc3161": [{"authority": a, "token": "dA==", "chain": ["Yw=="]} for a in "ab"]}).encode()
for name, frozen_ in (("in loose bytes", b" " + own_frozen), ("of another shape", b"{}"), ("that is not there", None)):
    check(f"R29: an anchor beside a set {name}", attempt(lambda: said(K.anchor(good_record, frozen_))), ("anchor-refused", "other-set"))
    check(f"R29: a malformed anchor beside a set {name}", attempt(lambda: said(K.anchor(b"{}", frozen_))), ("anchor-refused", "malformed"))
check("R28: the year 0000 is no day", said(own(ledger_of([kin.entry(**MORE)], issued="0000-01-01T00:00:00Z")).documents()), ("ledger-refused", "malformed"))
check("R12: one of them with an empty name", stamped("", "b"), ("anchor-refused", "malformed"))

good_set, good_proof = set_over(words_, kin)
v = own(own_ledger(status="retired", until=ENDED, frozen=hash_of(good_set, "set")))
leaf = good_proof["leaf"]
for name, change, want in (("as it is", {}, ("retired", None)), ("its index is its size", {"index": 1}, ("retired-unproven", "proof-malformed")),
                           ("a leaf's hash in upper case", {"leaf": {**leaf, "statement": leaf["statement"].upper()}},
                            ("retired-unproven", "proof-malformed")),
                           ("a leaf's signer cut short", {"leaf": {**leaf, "signer": leaf["signer"][:-1]}}, ("retired-unproven", "proof-malformed")),
                           ("a leaf's window as a number", {"leaf": {**leaf, "window": 0}}, ("retired-unproven", "proof-malformed")),
                           ("another leaf, well formed", {"leaf": {**leaf, "statement": "0" * 64}}, ("retired-unproven", "proof-other-leaf"))):
    check(f"R13: a proof, {name}", said(v.statement(words_, kin.sign(words_), good_set, {**good_proof, **change})), want)

whole = json.loads(first)
by_root, by_person = whole["signatures"]
for name, signatures, want in (("the root's bad, the person's missing", [{**by_root, "sig": by_person["sig"]}], "bad-signature"),
                               ("the root's missing, the person's bad", [{**by_person, "sig": by_root["sig"]}], "bad-signature"),
                               ("the root's missing, the person's by another key", [{**by_person, "fp": kin.fp}], "person-signature"),
                               ("none at all", [], "person-signature"), ("the root's missing, the person's good", [by_person], "garden-root-signature")):
    paper = K.canonical({**whole, "signatures": signatures}).encode("utf-8")
    check(f"R14: a first ledger's signatures, {name}", said(own(paper).documents()), ("ledger-refused", want))

BUILT_IN = {"release": {"garden": GARDEN, "root": root.fp}, "site": None, "verifiers": [site.pk]}


def answered(unsigned: dict, k=site, message: bytes | None = None) -> dict:
    return {**unsigned, "response_sig": k.sign(message or K.canonical(unsigned).encode("utf-8"))["sig"]}


def ask(answer: dict, certificate=None, ledger=None, seen=(None, None), at=NOW) -> tuple | str:
    got = attempt(K.Verifier(BUILT_IN, at, certificate, ledger, seen).answer, answer)
    return got if isinstance(got, str) else said(got)


plain_answer, held = answered({"ok": True, "signer": "alpha"}), (own_cert, first)
unsigned_cert = K.canonical({"certificate": cert_body, "signatures": []}).encode("utf-8")
for name, seen in (("holds none", (None, None)), ("holds a good one", held)):
    check(f"R15: an answer under an unsigned certificate, by a verifier that {name}", ask(plain_answer, unsigned_cert, seen=seen),
          ("ledger-refused", "garden-root-signature"))
    check(f"R15: under a certificate of no bytes, by a verifier that {name}", ask(plain_answer, b"", seen=seen), ("ledger-refused", "not-canonical"))
    check(f"R15: under a lapsed one, by a verifier that {name}", ask(plain_answer, own_cert, seen=seen, at=END), ("lapsed", "certificate"))
check("R15: with no certificate anywhere the built-in keys answer", ask(plain_answer), ("answer-believed", None))

holding = lambda ledger: K.Verifier(BUILT_IN, NOW, seen=(own_cert, ledger))  # noqa: E731
check("R16: held, for a seal", said(holding(first).seal(seal_by(kin), FILE)), ("ok", None))
check("R16: held, for a statement", said(holding(first).statement(words_, kin.sign(words_))), ("ok", None))
check("R16: held, for a succession", said(holding(handed_on).succession(succession_by(kin, heir))), ("succession-confirmed", None))
check("R16: held, for a counter-sign", said(holding(first).countersign(None, artifact)), ("countersign-missing", "no-signature"))
revoked_site = {**cert_body, "keys": by_fp([k.entry() for k in (root, person)] + [site.entry(status="revoked", until=ENDED, since=ENDED)])}
revoking = signed("certificate", {**revoked_site, "keys": by_fp(revoked_site["keys"] + [gone.entry()])}, root)
check("R16: held, for an answer: a built-in key that the held certificate revokes", ask(plain_answer, seen=(revoking, None)),
      ("answer-refused", "verifier-key"))

lone = lambda: K.Verifier(BUILT_IN, NOW, own_cert)  # noqa: E731
check("R17: a certificate and no ledger, for a seal", attempt(lone().seal, seal_by(kin), FILE), "NoLedger")
check("R17: for an open seal", attempt(lone().open_seal, opened), "NoLedger")
check("R17: for a statement", attempt(lone().statement, words_, kin.sign(words_)), "NoLedger")
check("R17: for a succession", attempt(lone().succession, succession_by(kin, heir)), "NoLedger")
check("R17: an answer needs only the certificate", ask(plain_answer, own_cert), ("answer-believed", None))

for name, ledger in (("has run out", short), ("is no ledger", b"{}"), ("is of the test garden", ledger_of([], garden=TEST))):
    check(f"R18: an answer beside a ledger that {name}", ask(plain_answer, own_cert, ledger), ("answer-believed", None))
check("R18: an answer beside a held ledger that has run out", ask(plain_answer, seen=(own_cert, short)), ("answer-believed", None))
check("R18: a ledger handed over alone does not hide the held certificate",
      ask(plain_answer, None, short, seen=(revoking, None)), ("answer-refused", "verifier-key"))

inner = {"ok": True, "relayed": {"signer": "培才", "garden": "b"}, "list": [{"b": 1, "a": 2}]}
as_sent = json.dumps(dict(sorted(inner.items())), ensure_ascii=False, separators=(",", ":")).encode("utf-8")
check("R19: an answer signed with its inner keys sorted, and sent unsorted", ask(answered(inner), own_cert), ("answer-believed", None))
check("R19: one signed over the order it was sent in", ask(answered(inner, message=as_sent), own_cert), ("answer-refused", "verifier-key"))
check("R19: one that has no canonical form", ask(answered({"n": 1.5}, message=b'{"n":1.5}'), own_cert), ("answer-refused", "verifier-key"))

newer_body = {**cert_body, "seq": 2, "previous": K.sha256(K.signed_bytes(cert_body))}
newer_cert = signed("certificate", newer_body, root)
check("R20: a newer certificate alone, and an older pair held", said(K.Verifier(BUILT_IN, NOW, newer_cert, None, held).seal(seal_by(kin), FILE)),
      ("ledger-refused", "certificate-mismatch"))
fitting = signed("ledger", {**json.loads(second)["ledger"], "certificate": K.sha256(K.signed_bytes(newer_body))}, root, person)
check("R20: with its ledger it is accepted", said(K.Verifier(BUILT_IN, NOW, newer_cert, fitting, held).seal(seal_by(kin), FILE)), ("ok", None))
check("R20: an older certificate alone is refused by its number",
      said(K.Verifier(BUILT_IN, NOW, own_cert, None, (newer_cert, fitting)).seal(seal_by(kin), FILE)), ("ledger-refused", "seq-behind"))

# ── R21 to R25, and the parts of earlier rulings that no vector shows ──
ASKED = {      # every kind of question that asks a ledger
    "a seal": lambda v: v.seal(seal_by(kin), FILE), "an open seal": lambda v: v.open_seal(opened),
    "a statement": lambda v: v.statement(words_, kin.sign(words_)), "a succession": lambda v: v.succession(succession_by(kin, heir)),
    "a counter-sign": lambda v: v.countersign(release(person, first), artifact), "no counter-sign": lambda v: v.countersign(None, artifact)}
for what, ask_it in ASKED.items():
    for name, seen in (("holds none", (None, None)), ("holds a pair", held), ("holds a certificate", (own_cert, None))):
        check(f"R21: a ledger without its certificate, {what}, by a verifier that {name}", said(ask_it(K.Verifier(BUILT_IN, NOW, None, first, seen))),
              ("ledger-refused", "no-certificate"))
    for name, papers in (("handed over", {"certificate": own_cert}), ("only held", {"seen": (own_cert, None)})):
        check(f"R22: a good certificate {name}, and no ledger: {what}", attempt(ask_it, K.Verifier(BUILT_IN, NOW, **papers)), "NoLedger")
        check(f"R22: one that has run out, {name}: {what}", said(ask_it(K.Verifier(BUILT_IN, END, **papers))), ("lapsed", "certificate"))
    for name, papers in (("handed over", {"certificate": unsigned_cert}), ("only held", {"seen": (unsigned_cert, None)})):
        check(f"R22: one the root has not signed, {name}: {what}", said(ask_it(K.Verifier(BUILT_IN, NOW, **papers))),
              ("ledger-refused", "garden-root-signature"))
got = K.Verifier(BUILT_IN, NOW).countersign(None, artifact)
check("R22: not required, and without a pin, only with neither document", (got["verdict"], got["pin"]), ("not-required", None))

loose = lambda document: b" " + document  # noqa: E731
check("R23: a counter-sign of the test garden in loose bytes names no garden", said(own(first).countersign(loose(release(person, first, TEST)), artifact)),
      ("countersign-missing", "malformed"))
check("R23: nor does a succession", said(own(handed_on).succession(loose(succession_by(kin, heir, TEST)))), ("succession-refused", "malformed"))
test_body = {**cert_body, "garden": TEST}
test_cert = signed("certificate", test_body, root)
test_ledger = ledger_of([kin.entry(**MORE)], garden=TEST, certificate=K.sha256(K.signed_bytes(test_body)))
check("R23: nor a certificate", said(own(first, certificate=loose(test_cert)).documents()), ("ledger-refused", "not-canonical"))
inside = b'bonsai-garden-consent/1\n{"garden":"' + TEST.encode() + b'"}'
check("R23: a statement that names it inside is not asked", said(own().statement(inside, kin.sign(inside))), ("ok", None))

for what, ask_it in (("a counter-sign", lambda v: v.countersign(release(person, first, TEST), artifact)),
                     ("a succession", lambda v: v.succession(succession_by(kin, heir, TEST)))):
    for where, papers in (("under an unsigned certificate", (unsigned_cert, first)), ("under a ledger of another certificate", (own_cert, test_ledger.replace(TEST.encode(), GARDEN.encode()))),
                          ("with a ledger and no certificate", (None, first)), ("with neither", (None, None))):
        v = K.Verifier(BUILT_IN, NOW, *papers)
        got = ask_it(v)
        check(f"R23: {what} of the test garden {where} is refused by its name first", (got["verdict"], got["reason"], got["pin"]), ("fixture-refused", None, None))
        if papers != (None, None):
            check(f"R23: in a test it is not, {what} {where}", said(ask_it(K.Verifier(BUILT_IN, NOW, *papers, mode="test")))[0], "ledger-refused")

check("R30: a shipped ledger newer than the one in force does not count",
      said(own(first).countersign(release(person, second), artifact, (own_cert, second))), ("countersign-missing", "other-ledger"))
# The last second there is. A day more is no date in Python, and the clock of a shipped pair is the counter-sign's own `issued`.
LAST = "9999-12-31T23:59:59Z"
for issued in ("9999-12-31T00:00:00Z", LAST):
    check(f"R31: an older release, its counter-sign dated {issued}", attempt(lambda: said(own(second).countersign(release(person, first, issued=issued), artifact, (own_cert, first)))),
          ("countersign-missing", "other-ledger"))
check("R31: this verifier's own clock at that second", attempt(lambda: said(own(at=LAST).documents())), ("lapsed", "certificate"))
check("R31: twelve hours before it, with a site pin that is still good", attempt(lambda: said(own(own_pins=site_pin(issued="9999-12-01T00:00:00Z", expires=LAST), at="9999-12-31T12:00:00Z").documents())),
      ("lapsed", "certificate"))
for size, want in ((2 ** 53, "proof-malformed"), (1.0, "proof-malformed"), (2 ** 53 - 1, "proof-size")):
    check(f"R32: a proof whose size is {size}", said(own(own_ledger(status="retired", until=ENDED, frozen=hash_of(good_set, "set"))).statement(
        words_, kin.sign(words_), good_set, {**good_proof, "size": size})), ("retired-unproven", want))
no_person = signed("ledger", json.loads(first)["ledger"], root)
check("a held ledger without the person's signature is a named error", attempt(K.Verifier, BUILT_IN, NOW, own_cert, second, (own_cert, no_person)), "Malformed")
v = K.Verifier(BUILT_IN, NOW, own_cert, None, (own_cert, first))
before_it = v.documents()
v.seal(seal_by(kin), FILE)
check("the word on the documents stays after a question", (before_it["verdict"], v.documents()), ("certificate-accepted", before_it))
v = K.Verifier(BUILT_IN, NOW, own_cert, None, (own_cert, no_person))
v.seal(seal_by(kin), FILE)
check("also when the held ledger is refused then", v.documents(), before_it)

check("R24: a ledger of the test garden beside an answer", ask(plain_answer, own_cert, test_ledger), ("answer-believed", None))
check("R24: a held one", ask(plain_answer, seen=(own_cert, test_ledger)), ("answer-believed", None))

TEST_PIN = {"release": {"garden": TEST, "root": root.fp}, "site": None, "verifiers": []}
check("R25: a pin of the test garden is not asked", said(own(own_pins=TEST_PIN).documents()), ("ledger-refused", "no-root-pin"))
check("R25: nor a held pair that is only compared with", said(own(first, seen=(test_cert, test_ledger)).documents())[0] == "fixture-refused", False)
check("R25: a held pair that stands in is", said(K.Verifier(BUILT_IN, NOW, seen=(test_cert, test_ledger)).seal(seal_by(kin), FILE)), ("fixture-refused", None))
check("R25: and a held ledger alone, beside a certificate handed over", said(K.Verifier(BUILT_IN, NOW, own_cert, None, (own_cert, test_ledger)).seal(seal_by(kin), FILE)),
      ("fixture-refused", None))
for what, ask_it in ASKED.items():
    for name, bad in (("the root has not signed", unsigned_cert), ("of no bytes", b"")):
        got = ask_it(K.Verifier(BUILT_IN, NOW, bad, None, (own_cert, test_ledger)))
        check(f"R25: also beside a certificate {name}: {what}", (got["verdict"], got["reason"], got["pin"]), ("fixture-refused", None, None))
        check(f"R25: and with a ledger handed over it is only compared with: a certificate {name}, {what}",
              said(ask_it(K.Verifier(BUILT_IN, NOW, bad, first, (own_cert, test_ledger))))[0], "ledger-refused")
check("R24: an answer beside that certificate and that held ledger", ask(plain_answer, unsigned_cert, seen=(own_cert, test_ledger)), ("ledger-refused", "garden-root-signature"))
check("R6: a ledger of the test garden, itself checked, goes before R21", said(K.Verifier(BUILT_IN, NOW, None, test_ledger).documents()), ("fixture-refused", None))

late = "2030-07-01T00:00:00Z"            # after both shipped documents have run out, and before the ones in force do
long_body = {**cert_body, "seq": 2, "previous": K.sha256(K.signed_bytes(cert_body)), "expires": "2031-01-01T00:00:00Z"}
long_cert = signed("certificate", long_body, root)
in_force = signed("ledger", {**json.loads(second)["ledger"], "certificate": K.sha256(K.signed_bytes(long_body)), "issued": "2030-05-01T00:00:00Z",
                             "expires": "2030-10-01T00:00:00Z"}, root, person)
check("R2: a shipped certificate and ledger are judged on their own day",
      said(own(in_force, certificate=long_cert, at=late).countersign(release(person, first), artifact, (own_cert, first))), ("countersigned", None))
check("R6: a stray re-attestation of the test garden is not asked", said(own().seal(seal_by(kin), FILE, attest=beside[2])), ("ok", None))
check("R16: a held ledger that has run out is not passed over", said(holding(short).seal(seal_by(kin), FILE)), ("lapsed", "ledger"))

# ── R26 and R27: an answer comes as bytes, and one text has one reading. Each signature holds over what a loose reader takes in ──
for c in V["cases"]:
    if c["kind"] == "answer":
        check(f"R26: {c['id']} from its bytes, with spaces", attempt(verifier(c).answer, sent_as(c["answer"], indent=1), c["use"] == "receipt"), c["want"])
        if c["answer"] in V["answers"]:
            check(f"{c['id']} from a value that was read already", attempt(verifier(c).answer, V["answers"][c["answer"]], c["use"] == "receipt"), c["want"])


def sent(text: str, loose, k=site) -> bytes:
    """An answer's text, with a signature over `loose`, the value that an ordinary reader makes of it."""
    form = json.dumps(loose, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8", "surrogatepass")
    return (text[:-1] + ',"response_sig":"' + k.sign(form)["sig"] + '"}').encode("utf-8", "surrogatepass")


REFUSED_ANSWER = ("answer-refused", "verifier-key")
check("R26: a good answer, spaced and unsorted", ask(sent('{ "b" : 1,\n "a" : [ 2 ] }', {"a": [2], "b": 1}), own_cert), ("answer-believed", None))
for name, text, loose in (
    ("1.0", '{"n":1.0}', {"n": 1}), ("1e0", '{"n":1e0}', {"n": 1}), ("-0", '{"n":-0}', {"n": 0}), ("NaN", '{"n":NaN}', {"n": None}),
    ("2^53", '{"n":9007199254740992}', {"n": 9007199254740992}), ("2^53 + 1", '{"n":9007199254740993}', {"n": 9007199254740992}),
    ("a number of 5000 digits", '{"n":' + "9" * 5000 + "}", {"n": 1}), ("a doubled key", '{"a":1,"a":2}', {"a": 2}),
    ("the same, written with an escape", '{"a":1,"\\u0061":2}', {"a": 2}), ("a doubled key inside a list", '{"x":[{"a":1,"a":2}]}', {"x": [{"a": 2}]}),
    ("a lone surrogate", '{"a":"\\ud800"}', {"a": "\ud800"}), ("a lone surrogate in a key", '{"\\ud800":1}', {"\ud800": 1}),
    ("10000 lists, one in the other", '{"a":' + "[" * 10000 + "]" * 10000 + "}", {"a": 1}),
):
    check(f"R26: {name}", ask(sent(text, loose), own_cert), REFUSED_ANSWER)
for name, text in (("a lone surrogate", r'{"a":"\ud800"}'), ("2^53", '{"a":%d}' % 2 ** 53), ("-2^53", '{"a":-%d}' % 2 ** 53)):
    check(f"R26: the reading itself refuses {name}", attempt(K.parse_answer, text.encode("ascii")), "NotCanonical")
# R41, where Python runs without its C reader: 3.9 to 3.11 take any script's digits there, so a reader that does stands in for them
class LooseDigits:
    JSONDecodeError = json.JSONDecodeError

    @staticmethod
    def loads(text, **how):
        whole, found = how.pop("parse_int", int), []

        def narrow(m):
            if m[1] or m[0].startswith("\\"):
                return m[0].translate(PLAIN)
            found.append(m[0])
            return m[0].translate(PLAIN)
        text = re.sub(r"\\\\|(\\u)[0-9a-fA-F\uff10-\uff19]{4}|[0-9]*[\uff10-\uff19]+[0-9]*", narrow, text)
        return json.loads(text, parse_int=lambda n: whole(found.pop(0) if found else n), **how)


PLAIN = {0xFF10 + n: str(n) for n in range(10)}
WIDE = {str(n): 0xFF10 + n for n in range(10)}
for name, text in (("an escape", '{"a":"\\u' + "0061".translate({ord(k): v for k, v in WIDE.items()}) + '"}'), ("a number", '{"a":1\uff12}')):
    for reader, module in (("this Python's", json), ("a loose", LooseDigits)):
        K.json = module
        check(f"R41: {name} with full-width digits, {reader} reader", attempt(K.parse_answer, text.encode("utf-8")), "NotCanonical")
        check(f"R41: the same in a document, {reader} reader", attempt(K.parse, text.encode("utf-8")), "NotCanonical")
K.json = LooseDigits
check("R41: a plain escape and an escaped backslash before a u stay free", attempt(K.parse_answer, b'{"a":"\\u0061","b":"\\\\u12","c":12}'), {"a": "a", "b": "\\u12", "c": 12})
K.json = json
check("R26: 2^53 - 1 is still read", ask(sent(f'{{"n":{LARGEST},"m":-{LARGEST}}}', {"n": LARGEST, "m": -LARGEST}), own_cert), ("answer-believed", None))
good_text = sent('{"a":"x"}', {"a": "x"})
for name, data in (("a byte order mark", b"\xef\xbb\xbf" + good_text), ("one bad byte", sent('{"a":"\ufffd"}', {"a": "\ufffd"}).replace("\ufffd".encode(), b"\xff")),
                   ("no bytes", b""), ("a list", b"[]"), ("a text", b'"x"'), ("UTF-16", good_text.decode().encode("utf-16"))):
    check(f"R27: {name}", ask(data, own_cert), REFUSED_ANSWER)
    check(f"R27: {name}, under a certificate that has run out", ask(data, own_cert, at=END), ("lapsed", "certificate"))
    check(f"R27: {name}, under one the root has not signed", ask(data, unsigned_cert), ("ledger-refused", "garden-root-signature"))

# ── R36, R37 and R39 ──
deep = lambda n: b"[" * n + b"]" * n  # noqa: E731
check("R36: 64 lists are read", attempt(lambda: len(K.parse(deep(64)))), 1)
check("R36: 64 lists in a paper read by a program that is no reader of the ledger", attempt(lambda: len(K.shallow(deep(64)))), 1)
check("R36: 65 there are refused, and 65 objects too", [attempt(K.shallow, x) for x in (deep(65), b'{"a":' * 65 + b"1" + b"}" * 65)], ["NotCanonical"] * 2)
for n in (65, 900, 20000, 2000000):
    check(f"R36: {n:,} lists inside one another are no document", attempt(K.parse, deep(n)), "NotCanonical")
    check(f"R36: {n:,} in an answer", ask(b'{"a":' + deep(n) + b"}", own_cert), REFUSED_ANSWER)
s11 = BY_ID["S11"]
for name, data, want in (("parsed by its caller", V["proofs"]["a"], None), ("as its file", doc("proofs", "a"), None), ("an empty file", b"", "proof-malformed"),
                         ("with 2.0 in it", doc("proofs", "a").replace(b'"size":', b'"size":0.'), "proof-malformed")):
    check(f"R37: a proof, {name}", verifier(s11).seal(V["seals"]["a"], V["files"]["a"].encode(), doc("frozen", "F1"), data)["reason"], want)
by_id = {c["id"]: c for c in V["cases"]}
for name in ("S157", "S158", "S159", "A28"):         # the vectors, and that the two spellings are two in the file
    check(f"R40: {name} is among the cases", name in by_id)
check("R40: the two spellings are not equal, and look the same once normalized",
      [V["seals"][s]["signer"] for s in ("byAccent", "byAccentSplit")], ["andr\u00e9", "andre\u0301"])
check("R40: the canonical form keeps each spelling", [K.parse(K.canonical({"a": x}).encode("utf-8"))["a"] for x in ("\u00e9", "e\u0301")], ["\u00e9", "e\u0301"])
good_one = json.loads(release(person, first))
for name, paper, want in (("no `signature`", {"statement": good_one["statement"]}, "no-signature"), ("`null` there", {**good_one, "signature": None}, "no-signature"),
                          ("nothing in it, and a field too many", {"x": 1}, "no-signature"), ("an empty text", {**good_one, "signature": ""}, "malformed"),
                          ("`false`", {**good_one, "signature": False}, "malformed"), ("0", {**good_one, "signature": 0}, "malformed"), ("a list", [], "malformed")):
    check(f"R42: {name}", said(holding(first).countersign(K.canonical(paper).encode("utf-8"), artifact)), ("countersign-missing", want))
for line, want in (("x/0", True), ("x/01", True), ("x/", False), ("x/1\r", False), ("\ufeffx/1", False), ("x/\u0661", False)):
    check(f"R39: the format line {line!r}", K._statement_line(line), want)

check("every ruling from R1 to R32, and R36, R37 and R39 to R42, has a check here", RULED, {f"R{n}" for n in (*range(1, 33), 36, 37, *range(39, 43))})

print(f"{'ALL PASS' if not failed else 'FAILED'}: {total - failed} of {total} checks, "
      f"{CASES - len(WAITING)} of {CASES} cases given the vectors' verdict, "
      f"{NO_VERDICT} of {NO_VERDICT} noVerdict, {REFUSED} of {REFUSED} canonicalRefused" if not failed else f"FAILED: {failed} of {total} checks")
sys.exit(1 if failed else 0)
