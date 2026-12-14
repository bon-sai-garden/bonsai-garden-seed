# ---
# id: 01M6XP2MNH3E81MH66VNNWG67T
# title: A passport written by hand in Python, with its own canonical form and its own keys, for T15
# type: script
# tended-by: baisai
# created: 2026-11-08
# updated: 2026-11-08
# ---
#
# test-passport-handwritten.py — spec-passport.md 0.2.2 §8 T15 ("a passport written by hand, byte-correct, in another language, is
# taken as core's own"). It imports nothing of the garden: the canonical form below is this file's own (keys sorted, no blanks, the
# characters as they are), the signed bytes are the format's name, a newline and the body, and the keys are throwaway Ed25519 keys from
# a seed. The only thing it is given is the four-kanji ids, which are the garden's alphabet and which only core has.
#
#   python3 -B test-passport-handwritten.py keys             {"fingerprints": {...}} for the ids to be made
#   python3 -B test-passport-handwritten.py build            reads {"ids": {...}} on stdin, writes the passport (a vouch, an exit, an entry)
#   python3 -B test-passport-handwritten.py build-float      the same, but the vouch's kin has fp-attests 2.0, which this writer's canonical form prints "2.0"
#   python3 -B test-passport-handwritten.py hashes           reads a passport on stdin, writes {"vouch", "exit", "entry"}: the SHA-256 of each signed bytes
#
# The file is written PRETTY-PRINTED and with every object's keys in REVERSE ALPHABETICAL order, on purpose (T15, the other direction): the signatures
# cover the canonical form, so a reader that reads the order or the blanks of the file is a reader that fails here.
#
# THROWAWAY keys: test material only. Needs the `cryptography` package.

import base64
import hashlib
import json
import sys

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

VOUCH = "bonsai-garden-vouch/1"
EXIT = "bonsai-garden-exit/1"
ENTRY = "bonsai-garden-entry/1"
PASSPORT = "bonsai-garden-passport/1"


def canonical(v):
    """Keys sorted, arrays in their order, no blanks, characters as they are; strings, integers and booleans only."""
    return json.dumps(v, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def signed_bytes(fmt, body):
    return (fmt + "\n" + canonical(body)).encode("utf-8")


def key(label):
    seed = hashlib.sha256(("python-handwritten-passport#" + label).encode()).digest()
    sk = Ed25519PrivateKey.from_private_bytes(seed)
    raw = sk.public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)
    return {
        "sk": sk,
        "b64": base64.b64encode(raw).decode(),
        "fp": hashlib.sha256(raw).hexdigest()[:32],
    }


def sign(k, fmt, body):
    return base64.b64encode(k["sk"].sign(signed_bytes(fmt, body))).decode()


ROLES = ["root", "kin", "gardener", "host_root", "host_gardener"]
KEYS = {r: key(r) for r in ROLES}


def entity(role, ids, slug=None):
    e = {
        "id": ids[role],
        "fingerprint": KEYS[role]["fp"],
        "public-key": KEYS[role]["b64"],
        "fp-attests": 2,
    }
    if slug:
        e["slug"] = slug
    return e


def reversed_keys(v):
    """The same value with every object's keys in REVERSE ALPHABETICAL order: the opposite of the canonical form (arrays keep theirs)."""
    if isinstance(v, dict):
        return {k: reversed_keys(v[k]) for k in sorted(v, reverse=True)}
    if isinstance(v, list):
        return [reversed_keys(x) for x in v]
    return v


def build(ids, float_fp_attests=False):
    vouch_body = {
        "garden": {
            "namespace": "木水庭",
            "root-fingerprint": KEYS["root"]["fp"],
            "root-public-key": KEYS["root"]["b64"],
        },
        "kin": entity("kin", ids),
        "gardener": entity("gardener", ids),
        "custody-tier": "software-fallback",
        "lab-preview": True,
        "date": "2026-11-08",
    }
    if float_fp_attests:
        vouch_body["kin"]["fp-attests"] = 2.0
    vouch = {
        "format": VOUCH,
        "body": vouch_body,
        "signature": {"by": "root", "fingerprint": KEYS["root"]["fp"], "signature": sign(KEYS["root"], VOUCH, vouch_body)},
    }
    exit_rest = {
        "kin": entity("kin", ids, "kin-py"),
        "gardener": entity("gardener", ids, "gardener-py"),
        "from": {"root-fingerprint": KEYS["root"]["fp"], "namespace": "木水庭"},
        "to": {"name": "kobun", "root-fingerprint": KEYS["host_root"]["fp"]},
        "vouch": hashlib.sha256(signed_bytes(VOUCH, vouch_body)).hexdigest(),
        "residence": "both",
        "date": "2026-11-08",
    }
    stmt = dict(exit_rest, format=EXIT)
    ex = {
        "statement": stmt,
        "signatures": [
            {"by": "kin", "fingerprint": KEYS["kin"]["fp"], "signature": sign(KEYS["kin"], EXIT, exit_rest)},
            {"by": "gardener", "fingerprint": KEYS["gardener"]["fp"], "signature": sign(KEYS["gardener"], EXIT, exit_rest)},
        ],
    }
    entry_rest = {
        "exit": hashlib.sha256(signed_bytes(EXIT, exit_rest)).hexdigest(),
        "kin": entity("kin", ids, "kin-py"),
        "gardener": entity("host_gardener", ids, "gardener-host-py"),
        "host": {"root-fingerprint": KEYS["host_root"]["fp"], "namespace": "花月庭"},
        "date": "2026-11-09",
    }
    en = {
        "statement": dict(entry_rest, format=ENTRY),
        "signatures": [
            {"by": "kin", "fingerprint": KEYS["kin"]["fp"], "signature": sign(KEYS["kin"], ENTRY, entry_rest)},
            {"by": "gardener", "fingerprint": KEYS["host_gardener"]["fp"], "signature": sign(KEYS["host_gardener"], ENTRY, entry_rest)},
        ],
    }
    return {"format": PASSPORT, "slug": "kin-py", "certificates": [vouch, ex, en]}


def hashes(passport):
    vouch = passport["certificates"][0]

    def statement_rest(i):
        return {k: v for k, v in passport["certificates"][i]["statement"].items() if k != "format"}

    return {
        "vouch": hashlib.sha256(signed_bytes(VOUCH, vouch["body"])).hexdigest(),
        "exit": hashlib.sha256(signed_bytes(EXIT, statement_rest(1))).hexdigest(),
        "entry": hashlib.sha256(signed_bytes(ENTRY, statement_rest(2))).hexdigest(),
    }


def written(passport):
    """The file as this writer puts it down: keys in reverse order, two-space indent, the characters as they are."""
    return json.dumps(reversed_keys(passport), ensure_ascii=False, indent=2)


if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else ""
    if what == "keys":
        print(json.dumps({"fingerprints": {r: KEYS[r]["fp"] for r in ROLES}}))
    elif what == "build":
        print(written(build(json.load(sys.stdin)["ids"])))
    elif what == "build-float":
        print(written(build(json.load(sys.stdin)["ids"], float_fp_attests=True)))
    elif what == "hashes":
        print(json.dumps(hashes(json.load(sys.stdin))))
    else:
        sys.exit("usage: test-passport-handwritten.py keys | build | build-float | hashes")
