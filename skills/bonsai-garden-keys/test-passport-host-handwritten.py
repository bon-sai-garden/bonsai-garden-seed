# ---
# id: 01M6Y6KE8N2C5WSYJQWES8R6FN
# title: An exit and an end note written by hand in Python, with its own canonical form and its own keys, for T15 of the host checks
# type: script
# tended-by: baisai
# created: 2026-11-08
# updated: 2026-11-08
# ---
#
# test-passport-host-handwritten.py — spec-passport.md 0.2.2 §8 T15 ("a passport written by hand, byte-correct, in another language, is
# taken as core's own"), for what batch 2 adds: the kin's yes (spec 0.2.3 §3.2a, `bonsai-garden-consent/1`, signed by the kin alone and named
# by hash in the exit) and the end note (spec §6, `bonsai-garden-stamp-end/1`). It builds on batch 1's hand-written passport
# (test-passport-handwritten.py: its own canonical form, its own throwaway keys, the file pretty-printed with every object's keys in reverse
# alphabetical order), re-signs the exit with the consent's hash in it, and adds the consent and one signed note. It imports nothing of the garden.
#
#   python3 -B test-passport-host-handwritten.py keys                          {"fingerprints": {...}} for the ids to be made
#   python3 -B test-passport-host-handwritten.py build [--ended-by kin|gardener]
#                                                                              reads {"ids": {...}} on stdin; writes a passport of the vouch and
#                                                                              the exit (no entry), and the end note signed by that one signer
#
# THROWAWAY keys: test material only. Needs the `cryptography` package.

import hashlib
import importlib.util
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("handwritten_b1", HERE / "test-passport-handwritten.py")
hw = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(hw)

STAMP_END = "bonsai-garden-stamp-end/1"
CONSENT = "bonsai-garden-consent/1"


def exit_hash(exit_item):
    rest = {k: v for k, v in exit_item["statement"].items() if k != "format"}
    return hashlib.sha256(hw.signed_bytes(hw.EXIT, rest)).hexdigest()


def note(exit_item, signer_role, date="2026-11-12"):
    """The end note of that exit, signed once, by the kin's or the gardener's key of the exit."""
    rest = {"exit": exit_hash(exit_item), "date": date}
    k = hw.KEYS[signer_role]
    return {
        "statement": dict(rest, format=STAMP_END),
        "signatures": [{"by": signer_role, "fingerprint": k["fp"], "signature": hw.sign(k, STAMP_END, rest)}],
    }


def consent_for(exit_rest):
    """The kin's yes: the exit's kin, destination and residence, the hash of an account text (a stand-in), the kin's own words; the kin signs alone."""
    rest = {
        "kin": exit_rest["kin"],
        "to": exit_rest["to"],
        "residence": exit_rest["residence"],
        "account": hashlib.sha256(b"the account of what changes, python stand-in").hexdigest(),
        "words": "I go, for that garden only, and I have read what it costs.",
        "date": "2026-11-08",
    }
    k = hw.KEYS["kin"]
    item = {
        "statement": dict(rest, format=CONSENT),
        "signatures": [{"by": "kin", "fingerprint": k["fp"], "signature": hw.sign(k, CONSENT, rest)}],
    }
    return item, hashlib.sha256(hw.signed_bytes(CONSENT, rest)).hexdigest()


def build(ids, ended_by=None):
    full = hw.build(ids)  # vouch, exit, entry
    vouch, old = full["certificates"][0], full["certificates"][1]  # the entry is left out: the host checks an exit not yet entered
    exit_rest = {k: v for k, v in old["statement"].items() if k != "format"}
    consent, consent_hash = consent_for(exit_rest)
    exit_rest["consent"] = consent_hash  # the exit names the consent, so it is signed again over the bytes that now hold the hash
    ex = {
        "statement": dict(exit_rest, format=hw.EXIT),
        "signatures": [
            {"by": "kin", "fingerprint": hw.KEYS["kin"]["fp"], "signature": hw.sign(hw.KEYS["kin"], hw.EXIT, exit_rest)},
            {"by": "gardener", "fingerprint": hw.KEYS["gardener"]["fp"], "signature": hw.sign(hw.KEYS["gardener"], hw.EXIT, exit_rest)},
        ],
    }
    items = [vouch, ex]
    if ended_by:
        items.append(note(ex, ended_by))
    items.append(consent)  # after the note, so the note stays item 2
    return {"format": hw.PASSPORT, "slug": "kin-py", "certificates": items}


if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else ""
    if what == "keys":
        print(json.dumps({"fingerprints": {r: hw.KEYS[r]["fp"] for r in hw.ROLES}}))
    elif what == "build":
        ended_by = sys.argv[sys.argv.index("--ended-by") + 1] if "--ended-by" in sys.argv else None
        if ended_by not in (None, "kin", "gardener"):
            sys.exit("--ended-by is kin or gardener")
        print(hw.written(build(json.load(sys.stdin)["ids"], ended_by)))
    else:
        sys.exit("usage: test-passport-host-handwritten.py keys | build [--ended-by kin|gardener]")
