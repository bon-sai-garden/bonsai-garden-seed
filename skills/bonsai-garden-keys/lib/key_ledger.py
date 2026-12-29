#!/usr/bin/env python3
# ---
# id: 01MAW2PVZGWMDS5DNXY3ET5ENT
# title: key_ledger.py — the verdicts of key architecture v2, in Python
# type: script
# tended-by: baisai
# created: 2026-12-27
# updated: 2026-12-28
# copyright: © 2026 Bonsai Garden · bon-sai.garden
# ---
"""
key_ledger.py — what a seal, a statement or a release is worth under the root certificate, the key ledger and the
frozen set.

Written from `references/key-ledger-format.md` and `fixtures/key-v2-vectors.json` alone, and not from any Node or Swift
code: the verifiers are compared with each other, and a comparison only finds a mistake that the two do not share. Keep it
so. A rule is changed in the format first, on the trust machinist's ruling, and then here.

It decides and does nothing else: no file, no network, no clock, no key. The caller brings the bytes and the time.

    v = Verifier(pins, at="2030-07-01T00:00:00Z", certificate=bytes, ledger=bytes, seen=(cert_bytes, ledger_bytes))
    v.seal(seal, file_bytes, frozen=bytes, proof=bytes)      -> a verdict

**With no ledger at all, given or accepted before, nothing is judged here:** `NoLedger` is raised, and the caller keeps
the path it has today. A ledger that is there and bad is a verdict, `ledger-refused` or `lapsed`, and never this error.

Signed documents come as bytes, because a document is its canonical form byte for byte. A seal comes parsed. A proof
comes as its file's bytes, or parsed by a caller that has read them strictly.

A key whose entry asks for a bond is not decided here: the rule is not settled (S55). `BondNotSettled` is raised, and every
caller treats it as a refusal.

Held against format 0.19.0 and the trust machinist's rulings after the freeze (27 and 28 Dec 2026,
`format-rulings-after-the-freeze.md`, 1.15.0: R1 to R39, A1 to A12, B1 to B14).
"""

from __future__ import annotations

import base64
import binascii
import hashlib
import json
import re
from datetime import datetime, timedelta
from functools import lru_cache

CERTIFICATE = "bonsai-garden-root-certificate/1"
LEDGER = "bonsai-garden-key-ledger/1"
ROOT_PIN = "bonsai-garden-root-pin/1"
FROZEN_SET = "bonsai-garden-frozen-set/1"
COUNTERSIGN = "bonsai-garden-countersign/1"
SUCCESSION = "bonsai-garden-succession/1"
RE_ATTESTATION = "bonsai-garden-re-attestation/1"
ANCHOR = "bonsai-garden-anchor/1"
SEAL_LINE = "bonsai-seal-v2"
SEAL_FORMAT = "bonsaisig/2"
SEAL_ALGORITHM = "ed25519+blake2b512"

# The test garden. A verifier in production refuses it by name (its keys are made from a public seed).
FIXTURE_GARDEN = "0" * 26

VERDICT_FIELDS = ("verdict", "until", "since", "revoked-since", "successor", "window", "reason", "note", "pin")

LEDGER_DAYS = 200
CERTIFICATE_DAYS = 1900
PIN_DAYS = 200
CLOCK_ALLOWANCE = timedelta(hours=24)

SPEAKING_ROLES = ("garden-root", "person", "kin")
CERTIFICATE_ROLES = ("garden-root", "person", "verifier", "recovery")
LEDGER_ROLES = ("garden-root", "person", "kin", "principal")
RANK = {"active": 0, "retired": 1, "revoked": 2}


class NotCanonical(ValueError):
    """The bytes are not the canonical form of what they say."""


class Malformed(ValueError):
    """A field is missing, unknown, or not in its one spelling."""


class BondNotSettled(NotImplementedError):
    """An active key that speaks only with a bond. The rule waits for the gardener (S55)."""


class NoLedger(LookupError):
    """No ledger was given and none was accepted before: this format says nothing, and today's path stands."""


class _Refused(Exception):
    def __init__(self, reason: str, verdict: str = "ledger-refused"):
        super().__init__(reason)
        self.reason, self.verdict = reason, verdict


def _need(condition, what: str) -> None:
    if not condition:
        raise Malformed(what)


# ── canonical JSON ───────────────────────────────────────────────────────────────────────────────────────────────────

def utf16(s: str) -> bytes:
    """The order of strings here: by UTF-16 code units. Python's own order is by code point."""
    return s.encode("utf-16-be", "surrogatepass")


_SHORT = {'"': '\\"', "\\": "\\\\", "\b": "\\b", "\t": "\\t", "\n": "\\n", "\f": "\\f", "\r": "\\r"}
_ESCAPED = re.compile(r'[\x00-\x1f"\\]')


def _string(s: str) -> str:
    if any(0xD800 <= ord(c) <= 0xDFFF for c in s):
        raise NotCanonical("a lone surrogate")
    return '"' + _ESCAPED.sub(lambda m: _SHORT.get(m[0]) or f"\\u{ord(m[0]):04x}", s) + '"'


MAX_LEVELS = 64


def canonical(v, level: int = 1) -> str:
    """RFC 8785, for strings, integers, booleans, null, lists and objects. Anything else is refused, and so is what has more
    than 64 objects and lists inside one another: the outermost one counts, a value inside does not (ruling R36)."""
    if v is None:
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, str):
        return _string(v)
    if isinstance(v, int):
        if abs(v) >= 2 ** 53:
            raise NotCanonical("an integer past 2^53 - 1")
        return str(v)
    if isinstance(v, (list, dict)) and level > MAX_LEVELS:
        raise NotCanonical(f"more than {MAX_LEVELS} levels")
    if isinstance(v, list):
        return "[" + ",".join(canonical(x, level + 1) for x in v) + "]"
    if isinstance(v, dict):
        if not all(isinstance(k, str) for k in v):
            raise NotCanonical("a key that is no string")
        return "{" + ",".join(f"{_string(k)}:{canonical(v[k], level + 1)}" for k in sorted(v, key=utf16)) + "}"
    raise NotCanonical(f"a {type(v).__name__} has no canonical form")


TOO_DEEP = f"more than {MAX_LEVELS} objects and lists stand inside one another"


def shallow(text: str | bytes):
    """Any JSON paper from outside, for a program that is no reader of the ledger: its value, or a ValueError, never a RecursionError.
    Some Pythons stop while they read a deep paper, 3.14 only when the value is printed or compared; so the depth is held here (R36),
    by a list and no call to itself, before anyone walks the value."""
    try:
        value = json.loads(text)
    except RecursionError:
        raise NotCanonical(TOO_DEEP) from None
    left = [(value, 1)]
    while left:
        v, level = left.pop()
        if isinstance(v, (list, dict)):
            if level > MAX_LEVELS:
                raise NotCanonical(TOO_DEEP)
            left.extend((x, level + 1) for x in (v.values() if isinstance(v, dict) else v))
    return value


def _no_float(text):
    raise NotCanonical(f"not an integer: {text[:40]}")


def parse(data: bytes):
    """The value of a document, only when the bytes are its canonical form and nothing more."""
    if not isinstance(data, (bytes, bytearray)):
        raise TypeError("a signed document is given as its bytes")
    data = bytes(data)
    try:
        value = json.loads(data.decode("utf-8"), parse_float=_no_float, parse_constant=_no_float)
        same = canonical(value).encode("utf-8") == data
    except (ValueError, RecursionError) as e:      # UnicodeDecodeError and JSONDecodeError are ValueErrors
        raise NotCanonical(str(e)) from None
    if not same:
        raise NotCanonical("the bytes are not their own canonical form")
    return value


def _whole(text: str) -> int:
    if text == "-0" or len(text) > 17 or not text.isascii():
        raise NotCanonical(f"not a plain whole number below 2^53: {text[:40]}")      # up to 17 characters `canonical` asks the rest
    return int(text)


_ESCAPE = re.compile(r'\\(?:["\\/bfnrt]|u[0-9A-Fa-f]{4})')


def _ascii_digits(text: str) -> str:
    """The text, when every escape in it is one of JSON's and every `\\u` has four plain digits. Where Python runs without its C
    reader, 3.9 to 3.11 take any script's digits there (ruling R41)."""
    if "\\" in _ESCAPE.sub("", text):
        raise NotCanonical("an escape that JSON does not have")
    return text


def _each_key_once(pairs: list) -> dict:
    d = dict(pairs)
    if len(d) != len(pairs):
        raise NotCanonical("a key stands twice in one object")
    return d


def parse_answer(data: bytes) -> dict:
    """A site's answer from its bytes, by the strict rules for values: spaces and the order of keys are free, and nothing that two
    readers could take in two ways is (rulings R26 and R27)."""
    try:
        value = json.loads(_ascii_digits(bytes(data).decode("utf-8")), parse_float=_no_float, parse_constant=_no_float, parse_int=_whole,
                           object_pairs_hook=_each_key_once)      # a byte order mark is refused by json.loads itself
        canonical(value)                                          # a lone surrogate, in a key or a text; 2^53
    except (ValueError, RecursionError) as e:
        raise NotCanonical(str(e)) from None
    if not isinstance(value, dict):
        raise NotCanonical("an answer is an object")
    return value


def signed_bytes(body: dict) -> bytes:
    """What a signature covers: the format line, then the body. A document's hash is the sha256 of the same bytes."""
    return f"{body['format']}\n{canonical(body)}".encode("utf-8")


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


# ── one spelling for every field ─────────────────────────────────────────────────────────────────────────────────────

def _hex(v, length: int) -> bool:
    return isinstance(v, str) and re.fullmatch(f"[0-9a-f]{{{length}}}", v) is not None


def _is_int(v) -> bool:
    return isinstance(v, int) and not isinstance(v, bool)


def _text(v) -> bool:
    return isinstance(v, str) and v != ""


_TIME = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z")


def moment(v) -> datetime:
    _need(isinstance(v, str) and _TIME.fullmatch(v), "a time is YYYY-MM-DDTHH:MM:SSZ")
    try:
        return datetime(*(int(p) for p in re.findall("[0-9]+", v)))
    except ValueError:
        raise Malformed(f"no such time: {v}") from None


def _b64(v) -> bytes | None:
    """Bytes in padded standard base64 that re-encode to the same text; else None."""
    if not isinstance(v, str):
        return None
    try:
        raw = base64.b64decode(v.encode("ascii"), validate=True)
    except (UnicodeEncodeError, binascii.Error):
        return None
    return raw if base64.b64encode(raw).decode("ascii") == v else None


def _fields(v, names, what: str) -> None:
    _need(isinstance(v, dict) and set(v) == set(names), f"{what}: not exactly its fields")


def _ascending(keys: list, what: str) -> None:
    _need(all(a < b for a, b in zip(keys, keys[1:])), f"{what}: not strictly ascending")


def _span(start, end, days: int, what: str) -> None:
    a, b = moment(start), moment(end)
    _need(a < b, f"{what}: ends before it starts")
    _need(b - a <= timedelta(days=days), f"{what}: runs longer than {days} days")


# ── keys and signatures ──────────────────────────────────────────────────────────────────────────────────────────────

_P = 2 ** 255 - 19
_D = -121665 * pow(121666, -1, _P) % _P
_Y8 = 2707385501144840649318225287225658788936804267575313519463743609750303402022      # of order 8; decimal, so no 64 hex digits stand here
_SMALL_ORDER_Y = {0, 1, _P - 1, _Y8, _P - _Y8}


def good_public_key(pk) -> bool:
    """One point on the curve, spelled one way, and not of small order."""
    return _hex(pk, 64) and _good_point(pk)


@lru_cache(maxsize=1024)
def _good_point(pk: str) -> bool:
    y = int.from_bytes(bytes.fromhex(pk), "little") & (2 ** 255 - 1)
    if y >= _P or y in _SMALL_ORDER_Y:
        return False
    square = (y * y - 1) * (_D * y * y + 1) % _P
    return pow(square, (_P - 1) // 2, _P) in (0, 1)


def fingerprint(pk: str) -> str:
    return sha256(bytes.fromhex(pk))[:32]


def holds(pk: str, sig, message: bytes) -> bool:
    """Whether the signature holds. The library refuses an S out of range (RFC 8032 §5.1.7)."""
    from cryptography.exceptions import InvalidSignature
    from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey
    raw = _b64(sig)
    if raw is None or len(raw) != 64 or not good_public_key(pk):
        return False
    try:
        Ed25519PublicKey.from_public_bytes(bytes.fromhex(pk)).verify(raw, message)
    except InvalidSignature:
        return False
    return True


def _signature(v, what: str) -> None:
    _need(_hex(v["fp"], 32), f"{what}: fingerprint")
    raw = _b64(v["sig"])
    _need(raw is not None and len(raw) == 64, f"{what}: signature")


def _signatures(v, roles: tuple, what: str) -> None:
    """A list of { role, fp, sig }, each role at most once and in this order. Whether one is missing is asked later."""
    _need(isinstance(v, list), f"{what}: signatures")
    for s in v:
        _fields(s, ("role", "fp", "sig"), f"{what}: a signature")
        _need(s["role"] in roles, f"{what}: a signature's role")
        _signature(s, what)
    _ascending([roles.index(s["role"]) for s in v], f"{what}: signatures")


def _by(doc: dict, role: str) -> dict | None:
    return next((s for s in doc["signatures"] if s["role"] == role), None)


# ── the shapes of the documents ──────────────────────────────────────────────────────────────────────────────────────

_ENTRY = ("fp", "pk", "holder", "role", "status", "from", "until", "since", "successor")


def _entry(e, names, roles) -> None:
    _fields(e, names, "an entry")
    _need(_hex(e["fp"], 32), "an entry's fingerprint")
    _need(good_public_key(e["pk"]) and fingerprint(e["pk"]) == e["fp"], "an entry's public key")
    _need(_text(e["holder"]), "an entry's holder")
    _need(isinstance(e["role"], str) and e["role"] in roles, "an entry's role")
    _need(isinstance(e["status"], str) and e["status"] in RANK, "an entry's status")
    moment(e["from"])
    ended, revoked = e["status"] != "active", e["status"] == "revoked"
    _need((e["until"] is not None) == ended, "an entry's until")
    _need((e["since"] is not None) == revoked, "an entry's since")
    for t in (e["until"], e["since"]):
        if t is not None:
            moment(t)
    _need(e["successor"] is None or (ended and _hex(e["successor"], 32) and e["successor"] != e["fp"]), "an entry's successor")


def _head(b, days: int, what: str) -> None:
    _need(_text(b["garden"]), f"{what}: garden")
    _need(_is_int(b["seq"]) and b["seq"] >= 1, f"{what}: seq")
    _span(b["issued"], b["expires"], days, what)
    _need(b["previous"] is None or (_hex(b["previous"], 64) and b["seq"] > 1), f"{what}: previous")
    _need(isinstance(b["keys"], list), f"{what}: keys")


def _certificate_shape(d) -> None:
    _fields(d, ("certificate", "signatures"), "a certificate")
    b = d["certificate"]
    _fields(b, ("format", "garden", "seq", "issued", "expires", "previous", "keys"), "a certificate")
    _need(b["format"] == CERTIFICATE, "a certificate's format")
    _head(b, CERTIFICATE_DAYS, "a certificate")
    for e in b["keys"]:
        _entry(e, _ENTRY, CERTIFICATE_ROLES)
    _ascending([e["fp"] for e in b["keys"]], "a certificate's keys")
    for role in ("garden-root", "person"):
        _need([e["status"] for e in b["keys"] if e["role"] == role] == ["active"], f"exactly one active {role} key")
    _signatures(d["signatures"], ("garden-root",), "a certificate")


def _ledger_shape(d) -> None:
    _fields(d, ("ledger", "signatures"), "a ledger")
    b = d["ledger"]
    _fields(b, ("format", "garden", "epoch", "seq", "issued", "expires", "previous", "certificate", "keys"), "a ledger")
    _need(b["format"] == LEDGER, "a ledger's format")
    _head(b, LEDGER_DAYS, "a ledger")
    _need(_is_int(b["epoch"]) and b["epoch"] >= 2, "a ledger's epoch")
    _need(_hex(b["certificate"], 64), "a ledger's certificate")
    for e in b["keys"]:
        _entry(e, _ENTRY + ("epoch", "frozen", "bond"), LEDGER_ROLES)
        active = e["status"] == "active"
        _need(not (active and e["role"] in ("garden-root", "person")), "a key in office is the certificate's to list")
        _need(_is_int(e["epoch"]) and 1 <= e["epoch"] <= b["epoch"], "an entry's epoch")
        _need(not (active and e["epoch"] == 1), "a key of epoch 1 is never active")
        _need(e["frozen"] is None or (not active and _hex(e["frozen"], 64)), "an entry's frozen")
        _need(e["bond"] is False or (e["bond"] is True and e["role"] == "kin"), "an entry's bond")
    _ascending([e["fp"] for e in b["keys"]], "a ledger's keys")
    _signatures(d["signatures"], ("garden-root", "person"), "a ledger")


def _pin_shape(d) -> None:
    _fields(d, ("pin", "signature"), "a pin")
    b = d["pin"]
    _fields(b, ("format", "garden", "root", "issued", "expires"), "a pin")
    _need(b["format"] == ROOT_PIN and _text(b["garden"]) and _hex(b["root"], 32), "a pin")
    _span(b["issued"], b["expires"], PIN_DAYS, "a pin")
    _fields(d["signature"], ("fp", "sig"), "a pin's signature")
    _signature(d["signature"], "a pin")


def _set_shape(d) -> None:
    _fields(d, ("set", "signatures"), "a set")
    b = d["set"]
    _fields(b, ("format", "garden", "size", "root", "signers", "window", "built"), "a set")
    _need(b["format"] == FROZEN_SET and _text(b["garden"]), "a set")
    _need(_is_int(b["size"]) and b["size"] >= 1, "a set's size")
    _need(_hex(b["root"], 64), "a set's root")
    _need(isinstance(b["signers"], list) and b["signers"] and all(_hex(s, 32) for s in b["signers"]), "a set's signers")
    _ascending(b["signers"], "a set's signers")
    if b["window"] is not None:
        _fields(b["window"], ("from", "until"), "a set's window")
        _need(moment(b["window"]["from"]) <= moment(b["window"]["until"]), "a set's window ends before it begins")
    moment(b["built"])
    _signatures(d["signatures"], ("garden-root", "person"), "a set")


_LINE = re.compile(r"[a-z0-9-]+(/[0-9]+)?")


def _statement_line(line) -> bool:
    return isinstance(line, str) and _LINE.fullmatch(line) is not None and line != SEAL_LINE


def _proof_shape(p) -> None:
    _fields(p, ("leaf", "index", "size", "path"), "a proof")
    leaf = p["leaf"]
    _need(isinstance(leaf, dict), "a leaf")
    if leaf.get("kind") == "seal":
        _fields(leaf, ("kind", "file", "signer", "seal", "window"), "a leaf")
        _need(_hex(leaf["file"], 128) and _hex(leaf["seal"], 64), "a seal's leaf")
    else:
        _fields(leaf, ("kind", "format", "signer", "statement", "window"), "a leaf")
        _need(leaf["kind"] == "statement" and _statement_line(leaf["format"]), "a statement's leaf")
        _need(_hex(leaf["statement"], 64), "a statement's leaf")
    _need(_hex(leaf["signer"], 32) and isinstance(leaf["window"], bool), "a leaf")
    _need(_is_int(p["index"]) and _is_int(p["size"]) and 0 <= p["index"] < p["size"] < 2 ** 53, "a proof's numbers")
    _need(isinstance(p["path"], list) and all(_hex(h, 64) for h in p["path"]), "a proof's path")


def _countersign_shape(d) -> None:
    _fields(d, ("statement", "signature"), "a counter-sign")
    b = d["statement"]
    _fields(b, ("format", "garden", "release", "issued", "ledger", "artifacts"), "a counter-sign")
    _need(b["format"] == COUNTERSIGN and _text(b["garden"]) and _text(b["release"]), "a counter-sign")
    moment(b["issued"])
    _need(_hex(b["ledger"], 64) and isinstance(b["artifacts"], list) and b["artifacts"], "a counter-sign")
    for a in b["artifacts"]:
        _fields(a, ("name", "sha256"), "an artifact")
        _need(_text(a["name"]) and _hex(a["sha256"], 64), "an artifact")
    _ascending([utf16(a["name"]) for a in b["artifacts"]], "the artifacts")
    _fields(d["signature"], ("fp", "sig"), "a counter-sign's signature")
    _signature(d["signature"], "a counter-sign")


def _succession_shape(d) -> None:
    _fields(d, ("succession", "signatures"), "a succession")
    b = d["succession"]
    _fields(b, ("format", "garden", "holder", "role", "form", "from", "to", "issued"), "a succession")
    _need(b["format"] == SUCCESSION and _text(b["garden"]) and _text(b["holder"]), "a succession")
    _need(b["role"] in ("kin", "principal", "person"), "a succession's role")
    _need(b["form"] in ("planned", "after-revoke"), "a succession's form")
    _need(_hex(b["from"], 32) and _hex(b["to"], 32), "a succession's keys")
    moment(b["issued"])
    roles = ("old", "certifier") if b["form"] == "planned" else ("certifier",)
    _signatures(d["signatures"], roles, "a succession")


def _attestation_shape(d) -> None:
    _fields(d, ("attestation", "signature"), "a re-attestation")
    b = d["attestation"]
    _fields(b, ("format", "garden", "holder", "issued", "leaves"), "a re-attestation")
    _need(b["format"] == RE_ATTESTATION and _text(b["garden"]) and _text(b["holder"]), "a re-attestation")
    moment(b["issued"])
    _need(isinstance(b["leaves"], list) and all(_hex(h, 64) for h in b["leaves"]), "a re-attestation's leaves")
    _ascending(b["leaves"], "a re-attestation's leaves")
    _fields(d["signature"], ("fp", "sig"), "a re-attestation's signature")
    _signature(d["signature"], "a re-attestation")


# An OpenTimestamps file: this magic, version 1, the sha256 operation, 32 bytes of digest, and then the proof.
_OTS = b"\x00OpenTimestamps\x00\x00Proof\x00\xbf\x89\xe2\xe8\x84\xe8\x92\x94" + b"\x01" + b"\x08"


def _anchor_shape(d) -> str:
    """Checks the record; returns the digest that the Bitcoin proof's header names."""
    _fields(d, ("format", "set", "opentimestamps", "rfc3161"), "an anchor")
    _need(d["format"] == ANCHOR and _hex(d["set"], 64), "an anchor")
    ots = _b64(d["opentimestamps"])
    _need(ots is not None and ots.startswith(_OTS) and len(ots) > len(_OTS) + 32, "an anchor's Bitcoin proof")
    _need(isinstance(d["rfc3161"], list) and len(d["rfc3161"]) >= 2, "an anchor needs two authorities")
    for t in d["rfc3161"]:
        _fields(t, ("authority", "token", "chain"), "a token")
        _need(_text(t["authority"]) and _b64(t["token"]), "a token")
        _need(isinstance(t["chain"], list) and t["chain"] and all(_b64(c) for c in t["chain"]), "a token's chain")
    _ascending([utf16(t["authority"]) for t in d["rfc3161"]], "the authorities")
    return ots[len(_OTS):len(_OTS) + 32].hex()


def _read(data: bytes, shape):
    d = parse(data)
    shape(d)
    return d


# ── the tree ─────────────────────────────────────────────────────────────────────────────────────────────────────────

def leaf_hash(leaf: dict) -> str:
    prefix = b"\x00" if leaf["kind"] == "seal" else b"\x02"
    return sha256(prefix + canonical(leaf).encode("utf-8"))


def walks_to(leaf: str, index: int, size: int, path: list, root: str) -> bool:
    """RFC 9162 §2.1.3.2, for an index below the size: a proof's shape has been asked."""
    fn, sn, r = index, size - 1, bytes.fromhex(leaf)
    for p in (bytes.fromhex(h) for h in path):
        if sn == 0:
            return False
        if fn & 1 or fn == sn:
            r = hashlib.sha256(b"\x01" + p + r).digest()
            while not fn & 1 and fn != 0:
                fn, sn = fn >> 1, sn >> 1
        else:
            r = hashlib.sha256(b"\x01" + r + p).digest()
        fn, sn = fn >> 1, sn >> 1
    return sn == 0 and r.hex() == root


def seal_leaf(seal: dict) -> dict:
    """A seal's leaf, all but its window mark."""
    return {"kind": "seal", "file": seal["file-hash"], "signer": seal["fingerprint"],
            "seal": sha256(canonical(seal).encode("utf-8"))}


def statement_leaf(data: bytes, signer: str) -> dict | None:
    """A statement's leaf, all but its window mark; None when the bytes carry no format line of a statement."""
    head, newline, _ = data.partition(b"\n")
    line = head.decode("ascii", "replace")
    if not newline or not _statement_line(line):
        return None
    return {"kind": "statement", "format": line, "signer": signer, "statement": sha256(data)}


# ── the verifier ─────────────────────────────────────────────────────────────────────────────────────────────────────

def _garden_in(data, body: str) -> str | None:
    """The garden a document names, read before anything is believed. None when it cannot be read: bytes that are not a
    canonical document name no garden (ruling R23)."""
    try:
        return parse(data)[body]["garden"]
    except (ValueError, KeyError, TypeError, RecursionError):
        return None


class Verifier:
    """One certificate and one ledger, judged once at one time; then any number of questions under them.

    pins         { "release": { garden, root } | None, "site": bytes | None, "verifiers": [public key, …] }
                 what this verifier was built with, and the pin the site gave
    at           this verifier's clock, YYYY-MM-DDTHH:MM:SSZ
    certificate  the root certificate's bytes, or None
    ledger       the ledger's bytes, or None
    seen         (certificate bytes | None, ledger bytes | None): the last ones accepted, whole. A verifier with no memory
                 gives the pair bundled in its release. It is also what is used when no document is given: a ledger cannot
                 be avoided by leaving it out
    mode         "test" lets the fixture garden pass. Anything else is production
    """

    def __init__(self, pins: dict, at: str, certificate: bytes | None = None, ledger: bytes | None = None,
                 seen: tuple = (None, None), mode: str = "production", pins_at: str | None = None):
        seen = seen or (None, None)
        if certificate is None and ledger is None:
            certificate, ledger = seen
        self._stands_in = certificate is not None and ledger is None      # the held ledger, if there is one, is judged by
        self._now = moment(at)
        self._pins_now = moment(pins_at or at)       # a shipped ledger is judged on its own day, the pins never are
        self._seen_ledger_bytes = seen[1]
        self._pins, self._test = pins, mode == "test"
        self._for_answers = (at, certificate, seen[0], mode, pins_at)
        self._certificate = self._ledger = None      # set only when accepted
        self._entries: dict = {}
        self.pin = None
        # What was accepted before was judged then. It is read again and not judged again.
        self._seen_certificate = _read(seen[0], _certificate_shape) if seen[0] is not None else None
        self._seen_ledger = _read(seen[1], _ledger_shape) if seen[1] is not None else None
        self._stop = None
        try:
            # Only what the question is judged by (ruling R25): not the pin, and not a held pair that is only compared with.
            self._production(_garden_in(certificate, "certificate"), _garden_in(ledger, "ledger"))
            if certificate is not None:
                pin = self._check_certificate(certificate)
            if ledger is not None:
                if certificate is None:
                    raise _Refused("no-certificate")
                self._check_ledger(ledger, pin)
            if certificate is not None:
                self._accept(pin)
        except _Refused as r:
            self._stop = r
        self._on_the_documents = self._stopped() if self._stop else self._say("ledger-accepted") if self._ledger is not None \
            else self._say("certificate-accepted") if self._certificate is not None else None

    def _accept(self, pin: str) -> None:
        self.pin = pin
        self._entries = {e["fp"]: e for d in (self._certificate["certificate"], (self._ledger or {}).get("ledger"))
                         if d for e in d["keys"]}

    # — verdicts —

    def _say(self, verdict: str, **fields) -> dict:
        v = dict.fromkeys(VERDICT_FIELDS)
        v.update(verdict=verdict, pin=self.pin)
        v.update({k.replace("_", "-"): x for k, x in fields.items()})
        return v

    def _stopped(self) -> dict:
        return self._say(self._stop.verdict, reason=self._stop.reason)

    def _production(self, *gardens) -> None:
        if not self._test and FIXTURE_GARDEN in gardens:
            raise _Refused(None, "fixture-refused")

    def _asked(self, *gardens) -> dict | None:
        """The verdict that stands before the question is read, if there is one. `gardens` is what a document that is itself
        being checked names, and never what one laid beside it does: a stray paper must not turn an `ok` into a refusal.
        That comes first, as in the format's order of checks, also under a certificate or a ledger that is refused. A held
        ledger that stands in for one that was not handed over is judged by, so its garden is asked as well (R25)."""
        try:
            self._production(*gardens, _garden_in(self._seen_ledger_bytes, "ledger") if self._stands_in else None)
        except _Refused as r:
            return dict(self._say(r.verdict), pin=None)
        if self._stop is None and self._ledger is None and self._seen_ledger is not None:
            # A certificate came alone. The ledger accepted before is the one in force, if it stands under it.
            pin = self.pin
            try:
                self._check_ledger(self._seen_ledger_bytes, pin)
                self._accept(pin)
            except _Refused as r:
                self._stop, self.pin = r, None
        return self._stopped() if self._stop else None

    def _under_ledger(self) -> None:
        if self._ledger is None:
            raise NoLedger("no ledger was given, and none was accepted before")

    def documents(self) -> dict | None:
        """The verdict on the certificate and the ledger that were handed over, or on the held pair when nothing was. A question
        asked later does not change it, though a held ledger may stand in for that question."""
        return dict(self._on_the_documents) if self._on_the_documents else None

    # — step 2, the certificate —

    def _root_pin(self, garden: str) -> tuple:
        """(root, "release" | "site"). A pin that is not good for this garden now is no pin."""
        release = self._pins.get("release")
        release = release["root"] if release and release["garden"] == garden else None
        site = self._site_pin(garden)
        if release and site and release != site:
            raise _Refused("root-pin-conflict")
        if not release and not site:
            raise _Refused("no-root-pin")
        return (release, "release") if release else (site, "site")

    def pins_differ(self, garden: str) -> bool:
        """Whether the release and the site name two roots for this garden. A finder asks before it judges any pair."""
        try:
            self._root_pin(garden)
        except _Refused as r:
            return r.reason == "root-pin-conflict"
        return False

    def _site_pin(self, garden: str) -> str | None:
        data = self._pins.get("site")
        if data is None:
            return None
        try:
            d = _read(data, _pin_shape)
        except (NotCanonical, Malformed):
            return None
        b, s = d["pin"], d["signature"]
        if b["garden"] != garden or self._pins_now >= moment(b["expires"]) \
                or moment(b["issued"]) - self._pins_now > CLOCK_ALLOWANCE:
            return None
        signer = {fingerprint(pk): pk for pk in self._built_in()}.get(s["fp"])
        return b["root"] if signer and holds(signer, s["sig"], signed_bytes(b)) else None

    def _built_in(self) -> list:
        return [pk for pk in self._pins.get("verifiers") or [] if good_public_key(pk)]

    def _dates(self, body: dict, name: str) -> None:
        if moment(body["issued"]) - self._now > CLOCK_ALLOWANCE:       # not `now` plus a day: the calendar ends with the year 9999 (R31)
            raise _Refused("not-yet-valid")
        if self._now >= moment(body["expires"]):
            raise _Refused(name, "lapsed")

    @staticmethod
    def _open(data: bytes, shape):
        try:
            return _read(data, shape)
        except NotCanonical:
            raise _Refused("not-canonical") from None
        except Malformed:
            raise _Refused("malformed") from None

    @staticmethod
    def _signed_by(doc: dict, body: dict, role: str, key: dict) -> None:
        s = _by(doc, role)
        if s is None or s["fp"] != key["fp"]:
            raise _Refused(f"{role}-signature")
        if not holds(key["pk"], s["sig"], signed_bytes(body)):
            raise _Refused("bad-signature")

    @staticmethod
    def _follows(body: dict, accepted: dict) -> None:
        """`seq` and `previous` against the last accepted document of the same kind."""
        ours, theirs = sha256(signed_bytes(body)), sha256(signed_bytes(accepted))
        if body["seq"] < accepted["seq"]:
            raise _Refused("seq-behind")
        if body["seq"] == accepted["seq"]:
            if ours != theirs:
                raise _Refused("seq-fork")
        elif body["previous"] is None or (body["seq"] == accepted["seq"] + 1 and body["previous"] != theirs):
            raise _Refused("chain-broken")

    @staticmethod
    def _office(certificate: dict, role: str) -> dict:
        return next(e for e in certificate["certificate"]["keys"] if e["role"] == role and e["status"] == "active")

    def _check_certificate(self, data: bytes) -> str:
        d = self._open(data, _certificate_shape)
        body, root = d["certificate"], self._office(d, "garden-root")
        pinned, pin = self._root_pin(body["garden"])
        if root["fp"] != pinned:
            raise _Refused("root-not-pinned")
        self._signed_by(d, body, "garden-root", root)
        self._dates(body, "certificate")
        # A new root that a release brings is not held against what the old root signed: a thief may have signed it.
        accepted = self._seen_certificate
        if accepted is not None and pin == "release" and self._office(accepted, "garden-root")["fp"] != root["fp"]:
            self._seen_certificate = accepted = None
        if accepted is not None:
            self._follows(body, accepted["certificate"])
        self._certificate = d
        return pin

    # — step 3, the ledger —

    def _check_ledger(self, data: bytes, pin: str) -> None:
        d = self._open(data, _ledger_shape)
        body, certificate = d["ledger"], self._certificate["certificate"]
        if body["garden"] != certificate["garden"] or body["certificate"] != sha256(signed_bytes(certificate)):
            raise _Refused("certificate-mismatch")
        listed = {e["fp"]: e for e in certificate["keys"]}
        if any(e["fp"] in listed for e in body["keys"]):
            raise _Refused("malformed")
        listed.update((e["fp"], e) for e in body["keys"])
        for e in listed.values():
            if e["successor"] is not None:
                next_ = listed.get(e["successor"])
                if next_ is None or (next_["holder"], next_["role"]) != (e["holder"], e["role"]):
                    raise _Refused("malformed")
        if pin == "site" and body["epoch"] > 2:
            raise _Refused("no-root-pin")
        by_root = _by(d, "garden-root") is not None
        if by_root:
            self._signed_by(d, body, "garden-root", self._office(self._certificate, "garden-root"))
        person = self._office(self._certificate, "person")
        self._signed_by(d, body, "person", person)
        if body["previous"] is None and not by_root:
            raise _Refused("garden-root-signature")
        self._dates(body, "ledger")
        if self._seen_ledger is not None:
            accepted = self._seen_ledger["ledger"]
            is_next = body["previous"] == sha256(signed_bytes(accepted))
            its_person = _by(self._seen_ledger, "person")
            if its_person is None:           # an error of whoever holds it, and no verdict on what was handed over
                raise Malformed("the ledger that was accepted before carries no signature by the person key")
            if its_person["fp"] != person["fp"]:
                # The repair: another person key than the accepted ledger's. The two are not compared.
                if is_next and not by_root:
                    raise _Refused("garden-root-signature")
            else:
                self._follows(body, accepted)
                if body["epoch"] < accepted["epoch"]:
                    raise _Refused("epoch-behind")
                had = {e["fp"] for e in accepted["keys"] if e["frozen"] is not None}
                names_a_set = any(e["frozen"] is not None and e["fp"] not in had for e in body["keys"])
                if is_next and not by_root and (body["epoch"] > accepted["epoch"] or names_a_set):
                    raise _Refused("garden-root-signature")
                self._unchanged(listed)
        self._ledger = d

    def _unchanged(self, listed: dict) -> None:
        """What may not change: every key of the last accepted pair against this one, one rule after the other."""
        old = list(self._seen_ledger["ledger"]["keys"])
        if self._seen_certificate is not None:
            old += self._seen_certificate["certificate"]["keys"]
        for o in old:
            n = listed.get(o["fp"])
            if n is None or (n["holder"], n["role"]) != (o["holder"], o["role"]):
                raise _Refused("key-dropped")
        pairs = [(o, listed[o["fp"]]) for o in old]
        if any(RANK[n["status"]] < RANK[o["status"]] for o, n in pairs):
            raise _Refused("key-returned")
        if any(o.get("frozen") is not None and n.get("frozen") != o["frozen"] for o, n in pairs):
            raise _Refused("frozen-changed")
        for o, n in pairs:
            if n["from"] != o["from"] or ("epoch" in o and "epoch" in n and n["epoch"] != o["epoch"]) \
                    or any(o[k] is not None and n[k] != o[k] for k in ("until", "successor")) \
                    or (o["since"] is not None and moment(n["since"]) > moment(o["since"])):
                raise _Refused("key-changed")

    # — steps 4 to 7 —

    def seal(self, seal: dict, file: bytes, frozen: bytes | None = None, proof: dict | None = None,
             attest: dict | None = None) -> dict:
        """A seal v2 over these bytes. Its shape is the caller's to have checked, as today."""
        return self._sealed(seal, hashlib.blake2b(file, digest_size=64).hexdigest(), frozen, proof, attest)

    def open_seal(self, seal: dict) -> dict:
        """What the key's word is worth, for a seal whose owner has opened the document. Seal v2's own check has said `open`
        already, and the file is not asked about here: **the caller says `open` on `ok` alone** and refuses on everything else,
        an ended key's `retired` too. A seal that declares nothing open is `rejected`, as a changed file is."""
        return self._sealed(seal, seal.get("file-hash") if isinstance(seal.get("open"), dict) else None, None, None, None)

    def _sealed(self, seal: dict, file_hash: str | None, frozen, proof, attest) -> dict:
        stop = self._asked()
        if stop:
            return stop
        self._under_ledger()
        if file_hash is None or file_hash != seal.get("file-hash"):
            return self._say("rejected", reason="file-hash")
        entry = self._entries.get(seal["fingerprint"]) if isinstance(seal.get("fingerprint"), str) else None
        if entry is None:
            return self._say("unknown-signer")
        try:
            message = f"{SEAL_LINE}\n{canonical({k: x for k, x in seal.items() if k != 'signature'})}".encode("utf-8")
        except (NotCanonical, RecursionError):
            message = None
        if message is None or seal.get("format") != SEAL_FORMAT or seal.get("algorithm") != SEAL_ALGORITHM \
                or not holds(entry["pk"], seal.get("signature"), message):
            return self._say("rejected", reason="bad-signature")
        if entry["role"] not in SPEAKING_ROLES:
            return self._say("rejected", reason="role")
        if seal.get("signer") != entry["holder"]:
            return self._say("rejected", reason="holder")
        return self._standing(entry, seal_leaf(seal), frozen, proof, attest)

    def statement(self, data: bytes, signature: dict, frozen: bytes | None = None, proof: dict | None = None,
                  attest: dict | None = None) -> dict:
        """One signature, { fp, sig }, over a statement's exact bytes. A second signer is a second question."""
        stop = self._asked()
        if stop:
            return stop
        self._under_ledger()
        fp = signature.get("fp")
        leaf = statement_leaf(data, fp)
        if leaf is None:
            return self._say("rejected", reason="format-line")
        entry = self._entries.get(fp) if isinstance(fp, str) else None
        if entry is None:
            return self._say("unknown-signer")
        if not holds(entry["pk"], signature.get("sig"), data):
            return self._say("rejected", reason="bad-signature")
        if entry["role"] not in SPEAKING_ROLES:
            return self._say("rejected", reason="role")
        return self._standing(entry, leaf, frozen, proof, attest)

    def _standing(self, entry: dict, leaf: dict, frozen, proof, attest) -> dict:
        if entry["status"] == "active":
            if entry.get("bond"):
                raise BondNotSettled(f"{entry['fp']} speaks only with a bond, and that rule is not settled (S55)")
            return self._say("ok")
        revoked = entry["status"] == "revoked"
        ended = {"until": entry["until"], "successor": entry["successor"]}
        reason, window = self._prove(entry, leaf, frozen, proof)
        if reason is not None:
            if revoked:
                return self._say("revoked", since=entry["since"], reason=reason, **ended)
            missing = reason in ("no-frozen-set", "no-proof")
            return self._say("proof-unavailable" if missing else "retired-unproven", reason=reason, **ended)
        if not revoked:
            return self._say("retired", window=window, **ended)
        if window:
            reason = "needs-re-attestation" if attest is None else \
                None if self._re_attested(entry, dict(leaf, window=True), attest) else "re-attestation-refused"
            if reason is not None:
                return self._say("revoked", since=entry["since"], window=True, reason=reason, **ended)
        return self._say("retired", revoked_since=entry["since"], window=window, **ended)

    def _prove(self, entry: dict, leaf: dict, frozen: bytes | None, proof: dict | None) -> tuple:
        """(None, the leaf's window mark) when this leaf is in the set this entry names; else (reason, None)."""
        if entry.get("frozen") is None:
            return "no-set-named", None
        if frozen is None:
            return "no-frozen-set", None
        try:
            d = _read(frozen, _set_shape)
        except (NotCanonical, Malformed):
            return "frozen-set-malformed", None
        body = d["set"]
        message = signed_bytes(body)
        if body["garden"] != self._certificate["certificate"]["garden"] or sha256(message) != entry["frozen"]:
            return "frozen-set-not-named", None
        for role in ("garden-root", "person"):
            s = _by(d, role)
            key = self._entries.get(s["fp"]) if s else None
            if key is None or key["role"] != role or key.get("epoch") == 1 or not holds(key["pk"], s["sig"], message):
                return "frozen-set-unsigned", None
        if entry["fp"] not in body["signers"]:
            return "signer-not-covered", None
        if proof is None:
            return "no-proof", None
        try:
            if isinstance(proof, (bytes, bytearray)):         # a file is read strictly (rulings R32 and R37)
                proof = parse(proof)
            _proof_shape(proof)
        except (NotCanonical, Malformed):
            return "proof-malformed", None
        window = proof["leaf"]["window"]
        if proof["leaf"] != dict(leaf, window=window):
            return "proof-other-leaf", None
        if proof["size"] != body["size"]:
            return "proof-size", None
        if not walks_to(leaf_hash(proof["leaf"]), proof["index"], proof["size"], proof["path"], body["root"]):
            return "proof-root", None
        return None, window

    def _vouches(self, key: dict, message: bytes, frozen, proof) -> bool:
        """Whether a key may stand behind another's word: active, or ended with this very statement proved in its set and
        not marked. Never a key of epoch 1, and never one that needs a bond, active or ended."""
        if key.get("epoch") == 1 or key.get("bond"):
            return False
        if key["status"] == "active":
            return True
        reason, window = self._prove(key, statement_leaf(message, key["fp"]), frozen, proof)
        return reason is None and window is False

    def _re_attested(self, entry: dict, leaf: dict, attest: dict) -> bool:
        """The owner's re-attestation of this very leaf. attest = { attestation: bytes, frozen: bytes, proof }"""
        try:
            d = _read(attest["attestation"], _attestation_shape)
        except (NotCanonical, Malformed):
            return False
        body, s = d["attestation"], d["signature"]
        key, message = self._entries.get(s["fp"]), signed_bytes(body)
        return body["garden"] == self._certificate["certificate"]["garden"] \
            and body["holder"] == entry["holder"] \
            and leaf_hash(leaf) in body["leaves"] \
            and key is not None and key["holder"] == entry["holder"] and key["role"] in SPEAKING_ROLES \
            and holds(key["pk"], s["sig"], message) \
            and self._vouches(key, message, attest.get("frozen"), attest.get("proof"))

    # — the site's answers —

    def answer(self, answer: dict | bytes, receipt: bool = False) -> dict:
        """Whether an answer key signed this answer; `receipt` for one that somebody kept. **A caller gives the bytes it got:** a
        value that another reader has already taken in no longer shows a doubled key or 1.0. Only the certificate counts here:
        the question goes to a verifier that knows of no ledger, so that a bad one, or one that has run out, blocks no answer."""
        at, certificate, seen, mode, pins_at = self._for_answers
        return Verifier(self._pins, at, certificate, None, (seen, None), mode, pins_at)._answer(answer, receipt)

    def _answer(self, answer: dict, receipt: bool) -> dict:
        if self._stop:
            return self._stopped()                   # before the answer is even opened
        if isinstance(answer, (bytes, bytearray)):
            try:
                answer = parse_answer(answer)
            except NotCanonical:
                return self._say("answer-refused", reason="verifier-key")
        keys = self._built_in()
        if self._certificate is not None and self.pin == "release":
            entries = [e for e in self._certificate["certificate"]["keys"] if e["role"] == "verifier"]
            if entries:
                good = ("active", "retired") if receipt else ("active",)
                keys = [e["pk"] for e in entries if e["status"] in good]
        # The canonical form, objects inside included, and no format line. An answer that has none carries no good signature.
        try:
            message = canonical({k: x for k, x in answer.items() if k != "response_sig"}).encode("utf-8")
        except (NotCanonical, RecursionError):
            keys = []
        if any(holds(pk, answer.get("response_sig"), message) for pk in keys):
            return self._say("answer-believed")
        return self._say("answer-refused", reason="verifier-key")

    # — the counter-sign —

    def countersign(self, countersign: bytes | None, artifact: dict, shipped: tuple | None = None) -> dict:
        """Whether the gardener let this artifact, { name, sha256 }, out. `shipped` is the (certificate, ledger) that came
        with the release."""
        stop = self._asked(_garden_in(countersign, "statement"))
        if stop:
            return stop
        if self._certificate is None:
            return self._say("not-required")      # and no pin: only an accepted certificate gives one
        self._under_ledger()        # a good certificate shows that this garden has the new keys (ruling R22)

        def missing(reason):
            return self._say("countersign-missing", reason=reason)
        if countersign is None:
            return missing("no-signature")
        try:
            d = parse(countersign)
            if isinstance(d, dict) and d.get("signature") is None:      # left out, or null (ruling R42)
                return missing("no-signature")
            _countersign_shape(d)
        except (NotCanonical, Malformed):
            return missing("malformed")
        body, s = d["statement"], d["signature"]
        if body["garden"] != self._certificate["certificate"]["garden"]:
            return missing("other-ledger")
        if body["ledger"] != sha256(signed_bytes(self._ledger["ledger"])) and not self._was_in_force(body, shipped):
            return missing("other-ledger")
        person = self._office(self._certificate, "person")
        if s["fp"] != person["fp"]:
            return missing("not-the-person-key")
        if not holds(person["pk"], s["sig"], signed_bytes(body)):
            return missing("bad-signature")
        if {"name": artifact["name"], "sha256": artifact["sha256"]} not in body["artifacts"]:
            return self._say("not-in-release")
        return self._say("countersigned")

    def _was_in_force(self, body: dict, shipped: tuple | None) -> bool:
        if not shipped or shipped[0] is None or shipped[1] is None:
            return False
        then = Verifier(self._pins, body["issued"], shipped[0], shipped[1], mode="test" if self._test else "production",
                        pins_at=self._pins_now.strftime("%Y-%m-%dT%H:%M:%SZ"))
        return then._stop is None and body["ledger"] == sha256(signed_bytes(then._ledger["ledger"])) \
            and then._ledger["ledger"]["seq"] <= self._ledger["ledger"]["seq"]

    # — part B: the succession statement and the anchor record —

    def succession(self, succession: bytes, frozen: bytes | None = None, proof: dict | None = None) -> dict:
        """Whether the garden confirms that a name goes on under a new key. The proof is the certifier's."""
        stop = self._asked(_garden_in(succession, "succession"))
        if stop:
            return stop
        self._under_ledger()

        def refused(reason):
            return self._say("succession-refused", reason=reason)
        try:
            d = _read(succession, _succession_shape)
        except (NotCanonical, Malformed):
            return refused("malformed")
        body = d["succession"]
        message = signed_bytes(body)
        if body["garden"] != self._certificate["certificate"]["garden"]:
            return refused("other-garden")
        old = self._entries.get(body["from"])
        if old is None:
            return refused("not-listed")
        if body["form"] == "planned":
            fits = old["status"] == "retired" or \
                (old["status"] == "revoked" and moment(old["since"]) > moment(body["issued"]))
        else:
            fits = old["status"] == "revoked"
        if not fits or (old["holder"], old["role"], old["successor"]) != (body["holder"], body["role"], body["to"]):
            return refused("ledger-disagrees")
        if body["form"] == "planned":
            s = _by(d, "old")
            if s is None or s["fp"] != old["fp"]:
                return refused("old-key-signature")
            if not holds(old["pk"], s["sig"], message):
                return refused("bad-signature")
        s = _by(d, "certifier")
        certifier = self._entries.get(s["fp"]) if s else None
        if certifier is None or certifier["role"] != ("garden-root" if body["role"] == "person" else "person"):
            return refused("certifier-signature")
        if not holds(certifier["pk"], s["sig"], message):
            return refused("bad-signature")
        if not self._vouches(certifier, message, frozen, proof):
            return refused("certifier-standing")
        return self._say("succession-confirmed", successor=body["to"])


def anchor(record: bytes, frozen: bytes, mode: str = "production") -> dict:
    """Whether an anchor record belongs to this set. It does not say when, and is no proof of time."""
    def say(verdict, reason=None):
        return dict(dict.fromkeys(VERDICT_FIELDS), verdict=verdict, reason=reason)
    if mode != "test" and _garden_in(frozen, "set") == FIXTURE_GARDEN:
        return say("fixture-refused")
    try:
        digest = _anchor_shape(d := parse(record))
    except (NotCanonical, Malformed):
        return say("anchor-refused", "malformed")
    try:
        named = sha256(signed_bytes(_read(frozen, _set_shape)["set"])) if frozen is not None else None
    except (NotCanonical, Malformed):
        named = None                     # a set that cannot be read has no hash, so no record names it (ruling R29)
    if d["set"] != named:
        return say("anchor-refused", "other-set")
    if digest != named:
        return say("anchor-refused", "other-digest")
    return say("anchor-names-set")


# ── the words shown ──────────────────────────────────────────────────────────────────────────────────────────────────
# The trust-keeper's sentences, as the format gives them. Not to be reworded here.

_MARKED = "The gardener has marked the period it comes from as one to read with care."
_REVOKED = "refused: the key was revoked (since {since}), "
_WORDS = {
    "retired-unproven": {
        None: "refused: made with a retired key, and not in the record kept at the change.",
        "frozen-set-malformed": "Nothing could be confirmed: the record given from the change cannot be relied on.",
        "frozen-set-not-named": "Nothing could be confirmed: the record given from the change cannot be relied on.",
        "frozen-set-unsigned": "Nothing could be confirmed: the record made at the change does not carry the signatures it "
                               "needs."},
    "proof-unavailable": {
        None: "not confirmed: the proof that this was recorded at the change is not to hand; fetch it and check again."},
    "revoked": {
        None: _REVOKED + "and this is not in the record kept at the change.",
        "no-proof": _REVOKED + "and the record or the proof from the change is not to hand, so this could not be checked "
                               "against it.",
        "no-frozen-set": _REVOKED + "and the record or the proof from the change is not to hand, so this could not be "
                                    "checked against it.",
        "frozen-set-malformed": _REVOKED + "and the record given from the change cannot be relied on.",
        "frozen-set-not-named": _REVOKED + "and the record given from the change cannot be relied on.",
        "frozen-set-unsigned": _REVOKED + "and the record made at the change does not carry the signatures it needs.",
        "needs-re-attestation": "refused: the key was revoked (since {since}); this comes from a period the gardener has "
                                "marked to read with care, and its owner has not confirmed it.",
        "re-attestation-refused": "refused: the key was revoked (since {since}); this comes from a period the gardener has "
                                  "marked to read with care, and the confirmation given for it does not count."},
    "lapsed": {
        None: "Nothing was confirmed either way: the list of keys is out of date, so fetch a newer one and check again."},
    "ledger-refused": {
        None: "Nothing was checked: the list of keys this check depends on cannot be believed.",
        "not-yet-valid": "Nothing was checked: the list of keys is dated later than this device's clock; check that the "
                         "clock is right, and try again."},
    "succession-confirmed": {
        None: "the key has changed, and the garden confirms that the name goes on under the new one."},
    "succession-refused": {
        None: "Not confirmed: this statement does not show that the name goes on under the new key."},
    "anchor-refused": {
        None: "Nothing was confirmed: this timestamp record does not fit the record kept at the change."},
}


def words(v: dict) -> str | None:
    """The sentence for a verdict, or None where the format gives none."""
    if v["verdict"] == "retired":
        if v["revoked-since"] is None:
            text = "retired: this existed then, under a key that ended on {until}."
            text += f" {_MARKED}" if v["window"] else ""
        elif v["window"]:
            text = "retired; the key was revoked later (since {revoked-since}). This comes from a period the gardener has " \
                   "marked to read with care, and its owner has since confirmed it."
        else:
            text = "retired; the key was revoked later (since {revoked-since}); this seal predates that, by the gardener's " \
                   "review."
    else:
        by_reason = _WORDS.get(v["verdict"])
        if by_reason is None:
            return None
        text = by_reason.get(v["reason"], by_reason[None])
    return text.format_map(v)
