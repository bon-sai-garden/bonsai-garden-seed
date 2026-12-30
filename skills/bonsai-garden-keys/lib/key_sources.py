#!/usr/bin/env python3
# ---
# id: 01MAWE4W2TGYQVMXSZ5K7NSE4N
# title: key_sources.py — where a Python verifier finds the ledger, the frozen set and a proof
# type: script
# tended-by: baisai
# created: 2026-12-27
# updated: 2026-12-28
# copyright: © 2026 Bonsai Garden · bon-sai.garden
# ---
"""
key_sources.py — finds the certificate and ledger, the frozen set, a proof and a re-attestation, and asks key_ledger.py.

Written from `references/key-ledger-sources.md` 0.10.0 and the trust machinist's rulings W1 to W37 on it (W19, W22 and
W23 are about a vouch and a package's list, which no Python tool reads). **A source gives no trust:** every document passes the format's checks, and
the source only decides the order of asking. No verdict on a key is made here.

    held = Garden(home, bundled, kept=Kept(), running=the garden this program finds).answering(the seal's fingerprint)
    if held is None:     no ledger answers for this key here: the caller keeps today's path, to the letter
    found, places = held
    if found.stop:       refuse, with found.stop and found.message. found.own: the word is this program's and no verdict of the format
    else:                seal(found, seal, file_bytes, [beside(file), *places])  -> a verdict

found.notes is what went wrong in a source without deciding anything. The caller shows it beside the verdict.
"""

from __future__ import annotations

import atexit
import importlib.util
import json
import os
import re
import shutil
import sys
import tempfile
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path

try:
    import fcntl
except ImportError:                      # no lock on this system: then nothing is kept
    fcntl = None

# Bytecode is code: no cache beside a sealed source is read, and none is written (tools/test-no-planted-bytecode.py).
sys.pycache_prefix = tempfile.mkdtemp(prefix="bonsai-pycache-")
atexit.register(shutil.rmtree, sys.pycache_prefix, True)


def _beside_me(name: str):
    spec = importlib.util.spec_from_file_location(f"bonsai_{name}", Path(__file__).resolve().parent / f"{name}.py")
    module = sys.modules[spec.name] = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


K = _beside_me("key_ledger")

# What this verifier was built with. **There is no root pin before the cutover,** so any pair found today is refused, and there
# is none to find. A release sets this line; it is never read from the environment, a flag or a package.
PINS: dict = {"release": None, "site": None, "verifiers": []}
# Whether this release ships a pair (ruling W10). The pin comes weeks before the first ledger, so the pin alone closes nothing.
SHIPS_A_PAIR = False

PACKAGE = "the package"                  # the bundled source, by its name for people
PACKAGE_FOLDER = "scripts/integrity/key-ledger"
CORE_FOLDER = "skills/bonsai-garden-sign/key-ledger"     # the same in a checkout of core (ruling W11)
GARDEN = "the garden's own copy"
GARDEN_FOLDER = "key-ledger"             # beside garden.json
RUNNING = "the running garden's own copy"                # beside a copy that says it is of the same garden (ruling W26)
SITE = "the site"
SITE_ADDRESS = "https://bon-sai.garden/key-ledger/"      # until the site's keeper has confirmed it
FILES = {"certificate": "certificate.json", "ledger": "ledger.json", "frozen": "frozen/{}.json", "proof": "proofs/{}.json",
         "re-attestation": "re-attestations/{}.json"}
BESIDE = {"frozen": ".{}.bonsaiset", "proof": ".{}.bonsaiproof", "re-attestation": ".{}.bonsaireattest"}
KEPT_FOLDER = Path.home() / ".bonsai-garden" / "accepted"
PIN_FILES = Path.home() / ".bonsai-garden" / "pins"

# This program's own words for a stop, the same as Node's (ruling W16). None is a verdict of the format, and every caller refuses on each.
LEDGER_TOO_NEW, LEDGER_DAMAGED, LEDGER_MISSING, NO_LEDGER, PIN_FILE = \
    "ledger-too-new", "ledger-damaged", "ledger-missing", "no-ledger", "pin-file"
TWO_REASONS = "Either this program is older than the garden's keys and must be updated, or that file is not genuine."

_ULID = re.compile(r"[0-7][0-9A-HJKMNP-TV-Z]{25}")
_FP = re.compile(r"[0-9a-f]{32}")
_LATER = {"certificate": re.compile(r"bonsai-garden-root-certificate/([1-9][0-9]*)"),
          "ledger": re.compile(r"bonsai-garden-key-ledger/([1-9][0-9]*)")}


@dataclass
class Place:
    """A source: its name for people, and read(kind, key) -> bytes, or None when it has no such document."""
    name: str
    read: object
    where: str = ""                      # what a message names
    file: object = None                  # file(kind, key) -> the one file a note names

    def names(self, kind: str, key: str) -> str:
        return str(self.file(kind, key)) if self.file else f"{self.where or self.name}, {FILES[kind].format(key)}"


def _file(path: Path) -> bytes | None:
    try:
        return path.read_bytes()
    except (FileNotFoundError, NotADirectoryError):
        return None


def folder(name: str, root: Path) -> Place:
    file = lambda kind, key=None: Path(root) / FILES[kind].format(key)  # noqa: E731
    return Place(name, lambda kind, key=None: _file(file(kind, key)), str(root), file)


def garden_of(home: Path) -> str | None:
    """The garden a root names in its garden.json; None when it names none, or not clearly."""
    try:
        gid = json.loads(_file(Path(home) / "garden.json") or b"", object_pairs_hook=K._each_key_once).get("garden")
    except (OSError, ValueError, AttributeError, RecursionError):
        return None
    return gid if isinstance(gid, str) and _ULID.fullmatch(gid) else None


def own_copy(home: Path) -> Place | None:
    """Only beside a garden.json (ruling W13). A root without one has no own copy, and no other place is looked in."""
    return folder(GARDEN, Path(home) / GARDEN_FOLDER) if (Path(home) / "garden.json").is_file() else None


def _claimed(places: list) -> str | None:
    """The garden the first readable document names: only a claim, before anything is judged."""
    for place in places:
        for kind in ("certificate", "ledger"):
            try:
                garden = K._garden_in(place.read(kind), kind)
            except OSError:
                continue
            if garden:
                return garden
    return None


def beside(file: Path) -> Place:
    file = Path(file)
    paper = lambda kind, key=None: file.parent / BESIDE[kind].format(file.name)  # noqa: E731
    return Place("beside the file", lambda kind, key=None: _file(paper(kind)) if kind in BESIDE else None, str(file.parent), paper)


@dataclass
class Found:
    verifier: object = None              # set only when a pair stands, judged in full
    stop: dict | None = None             # a verdict that ends the check before the seal is read
    own: bool = False                    # the stop is this program's own word
    source: str | None = None
    message: str | None = None
    notes: list = field(default_factory=list)
    answers: object = None               # who to ask about an answer: a bad ledger, or one that ran out, blocks none (ruling R18)
    keys: set = field(default_factory=set)       # the keys the newest good pair lists; without one, every key a readable document here does (ruling W34)
    contradicts: str | None = None       # the stop lies between two documents, each truly signed: "fork", they cannot both stand; "newer", one is only newer
    lists_all: bool = False              # `keys` says whose key any is: a pair stands, or has only run out. Every other stop says nothing (ruling W31)


class ProgramTooOld(Exception):
    """A kept pair of a later format than this program reads."""


class PinFileBad(Exception):
    """The gardener's pin file is there, and whether it pins a root, or which, cannot be told."""


def _later(certificate: bytes | None, ledger: bytes | None) -> bool:
    """Whether a document carries one of our two names with a higher number. Read loosely: a later format may have other rules."""
    for name, data in (("certificate", certificate), ("ledger", ledger)):
        try:
            said = _LATER[name].fullmatch(json.loads(data)[name]["format"])
        except (ValueError, KeyError, TypeError, RecursionError):
            continue
        if said and said[1] != "1":
            return True
    return False


def _shaped(certificate: bytes | None, ledger: bytes | None) -> bool:
    try:
        K._read(certificate, K._certificate_shape), K._read(ledger, K._ledger_shape)
    except (K.NotCanonical, K.Malformed, TypeError):
        return False
    return True


def _list_keys(out, certificate: bytes | None, ledger: bytes | None) -> None:
    for name, data in (("certificate", certificate), ("ledger", ledger)):
        if data is not None:
            try:
                out.keys |= {e["fp"] for e in K.parse(data)[name]["keys"]}
            except (ValueError, KeyError, TypeError):
                pass


# ── one pair ─────────────────────────────────────────────────────────────────────────────────────────────────────────

ACCEPTED = "ledger-accepted"


def _own_pins(pair: tuple) -> dict:
    """The pair's own root as its pin: whether the documents hold together, and nothing about whom to believe."""
    body = json.loads(pair[0])["certificate"]
    root = next(e["fp"] for e in body["keys"] if e["role"] == "garden-root" and e["status"] == "active")
    return {"release": {"garden": body["garden"], "root": root}, "site": None, "verifiers": []}


def _own_time(pair: tuple) -> str:
    return max(json.loads(data)[name]["issued"] for name, data in zip(("certificate", "ledger"), pair) if data)


def _accepts(pins: dict, at: str, pair: tuple, seen: tuple, mode: str) -> dict:
    return K.Verifier(pins, at, *pair, seen=seen, mode=mode).documents()


def _holds_together(pair: tuple, mode: str) -> bool:
    try:
        return _accepts(_own_pins(pair), _own_time(pair), pair, (None, None), mode)["verdict"] == ACCEPTED
    except (ValueError, KeyError, TypeError, StopIteration, RecursionError):
        return False


def _hashes(pair: tuple) -> tuple:
    return tuple(K.sha256(K.signed_bytes(json.loads(d)[name])) for d, name in zip(pair, ("certificate", "ledger")))


def _compare(new: tuple, held: tuple, pins: dict, at: str, mode: str) -> tuple:
    """("same" | "newer" | "older" | "contradiction", the format's verdict on the new one after the held one)."""
    if _hashes(new) == _hashes(held):
        return "same", None
    said = _accepts(pins, at, new, held, mode)
    if said["verdict"] == ACCEPTED:
        return "newer", said
    if _accepts(_own_pins(held), _own_time(held), held, new, mode)["verdict"] == ACCEPTED:
        return "older", said
    return "contradiction", said


def _describe(source: str, pair: tuple) -> str:
    parts = []
    for name, data, digest in zip(("certificate", "ledger"), pair, _hashes(pair) if pair[1] else (None, None)):
        if data:
            body = json.loads(data)[name]
            parts.append(f"{name} {body['seq']}, {digest or K.sha256(K.signed_bytes(body))}")
    return f"{source}: {'; '.join(parts)}"


# ── the kept pair ────────────────────────────────────────────────────────────────────────────────────────────────────

class Kept:
    """The pair this machine's verifiers accepted last, one file per garden. Any program of the same user can remove it or put an
    older genuine one back: the verifier then starts as on a first run."""
    name = "the kept pair"

    def __init__(self, directory: Path | None = None):
        self.directory = Path(directory or KEPT_FOLDER)

    def path(self, garden) -> Path | None:
        """Only a ULID names a file: the format allows any text as a garden's id, `../x` too."""
        good = isinstance(garden, str) and _ULID.fullmatch(garden) and garden != K.FIXTURE_GARDEN
        return self.directory / f"{garden}.json" if good else None

    def read(self, garden, mode: str = "production") -> tuple:
        """(the pair | None, what is wrong with the file | None). ProgramTooOld for a pair in a later format."""
        path = self.path(garden)
        try:
            data = _file(path) if path else None
        except OSError as e:
            return None, f"cannot be read ({e.strerror})"
        if data is None:
            return None, None
        try:
            both = json.loads(data)
            if isinstance(both, dict) and _later(*(json.dumps(both.get(name)).encode() for name in ("certificate", "ledger"))):
                raise ProgramTooOld(str(path))
            both = K.parse(data)
            pair = tuple(K.canonical(both[name]).encode("utf-8") for name in ("certificate", "ledger"))
        except (ValueError, KeyError, TypeError, RecursionError):
            return None, "is damaged"
        if set(both) != {"certificate", "ledger"} or not _holds_together(pair, mode) \
                or json.loads(pair[0])["certificate"]["garden"] != garden:
            return None, "is damaged"
        return pair, None

    def keep(self, garden, pair: tuple, pins: dict, at: str) -> str | None:
        """Writes the pair whole, under a lock, over an older one only: never over a file it cannot read, which may
        have held a newer pair and is the only sign of it (ruling W9). Returns what stood in the way, if anything did."""
        path = self.path(garden)
        if path is None or fcntl is None:
            return None
        try:
            self.directory.mkdir(parents=True, exist_ok=True, mode=0o700)
            with open(self.directory / ".lock", "a") as lock:
                fcntl.flock(lock, fcntl.LOCK_EX)
                try:
                    there, wrong = self.read(garden)         # again: another program may have written since
                except ProgramTooOld:
                    return None
                if wrong or there and _compare(pair, there, pins, at, "production")[0] != "newer":
                    return None
                both = {name: json.loads(d) for name, d in zip(("certificate", "ledger"), pair)}
                fd, draft = tempfile.mkstemp(dir=self.directory, prefix=".draft-")
                try:
                    with os.fdopen(fd, "wb") as f:
                        f.write(K.canonical(both).encode("utf-8"))
                        f.flush()
                        os.fsync(f.fileno())
                    os.replace(draft, path)
                except BaseException:
                    os.unlink(draft)
                    raise
        except OSError as e:
            return f"could not be written ({e.strerror})"
        return None


# ── the pair to use ──────────────────────────────────────────────────────────────────────────────────────────────────

def _now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _refusal(reason: str | None, word: str = "ledger-refused") -> dict:
    return dict(dict.fromkeys(K.VERDICT_FIELDS), verdict=word, reason=reason)


def _pin_of_the_gardener(garden, directory: Path | None) -> tuple:
    """(the root in the gardener's pin file | None, the file)."""
    if directory is None or not isinstance(garden, str) or not _ULID.fullmatch(garden):
        return None, None
    path = Path(directory) / f"{garden}.json"
    try:
        data = _file(path)
        d = {} if data is None else json.loads(data, object_pairs_hook=K._each_key_once)
    except (OSError, ValueError, RecursionError):
        raise PinFileBad(f"the gardener's pin file {path} cannot be read, so whether it pins a root is not known") from None
    if not isinstance(d, dict):
        raise PinFileBad(f"the gardener's pin file {path} is no list of pins")
    if "root" not in d:
        return None, path
    if d.get("garden") != garden:
        raise PinFileBad(f"the gardener's pin file {path} pins a root, and does not name this garden, {garden}")
    if not isinstance(d["root"], str) or not _FP.fullmatch(d["root"]):
        raise PinFileBad(f"`root` in the gardener's pin file {path} is not 32 lower-case hex digits")
    return d["root"], path


def find(places: list, pins: dict | None = None, kept: Kept | None = None, by_hand: tuple | None = None, at: str | None = None,
         mode: str = "production", garden: str | None = None, pin_files: Path | None = None, ships: bool = False) -> Found:
    """The one pair to judge by. `places` in the page's order: the package, the garden's own copy, the site. `by_hand` is a
    (certificate, ledger) that a person named; it takes the place of all but the first two sources, and is never kept. With a
    time of the caller's own (`at`) nothing is kept either. `garden` is asked about where no pin names one, `pin_files` is the folder of
    the gardener's pins, and `ships` says that this release ships a pair. Which stop wins when there are several is ruling W16."""
    pins, real_clock, at = dict(pins or PINS), at is None, at or _now()
    out = Found()
    garden = (pins.get("release") or {}).get("garden") or garden or K._garden_in(pins.get("site"), "pin")
    held = wrong = too_new = None

    def own_stop(word: str, message: str):
        out.stop, out.own, out.message = _refusal(None, word), True, message
        return out

    if mode == "production" and (pins.get("release") or {}).get("garden") == K.FIXTURE_GARDEN:
        raise ValueError("this program was started with a pin of the fixture garden")      # ruling R25: an error, and no verdict

    # What is there. Without a pair from any source nothing else is asked, the pins too.
    there = []                           # (place, certificate, ledger, why it cannot be opened)
    for place in places:
        if by_hand and place.name != PACKAGE:
            continue
        try:
            certificate, ledger, why = place.read("certificate"), place.read("ledger"), None
        except OSError as e:
            certificate, ledger, why = None, None, e.strerror or str(e) or type(e).__name__
        if place.name == SITE and (why or (certificate, ledger) != (None, None) and not _shaped(certificate, ledger)):
            out.notes.append(f"{place.name}: " + (f"no answer ({why})" if why else "it sent no pair that this program reads"))
        elif why or (certificate, ledger) != (None, None):
            there.append((place, certificate, ledger, why))
    if kept:
        try:
            held, wrong = kept.read(garden, mode)
        except ProgramTooOld as e:
            too_new = str(e)
    if not (there or held or wrong or too_new or by_hand):
        if ships:
            return own_stop(NO_LEDGER, "this program is shipped with the garden's key ledger, and finds none, here or anywhere else. It does "
                                       "not go back to the way of checking from before the ledger")
        return out

    try:
        root, file = _pin_of_the_gardener(garden, pin_files)
    except PinFileBad as e:
        return own_stop(PIN_FILE, str(e))
    if mode == "production" and K._garden_in(pins.get("site"), "pin") == K.FIXTURE_GARDEN:      # no program is built with one (R25), but a site can send it
        out.notes.append(f"{SITE}: the root pin it sent is of the fixture garden, which is for tests alone, so it counts for nothing")
    if root and pins.get("release") and pins["release"]["root"] != root:
        out.stop = _refusal("root-pin-conflict")
        out.message = f"this program was built with another root than the one in the gardener's pin file {file}"
        return out
    if root and not pins.get("release"):
        pins["release"] = {"garden": garden, "root": root}
        out.notes.append(f"the root pin is from the gardener's pin file {file}")
    if K.Verifier(pins, at, mode=mode).pins_differ(garden):       # before any pair is judged (ruling W16)
        out.stop = _refusal("root-pin-conflict")
        out.message = "the root this program holds as pinned and the root the site names are not the same"
        return out
    if by_hand and _later(*by_hand):
        return own_stop(LEDGER_TOO_NEW, f"the pair named by hand is in a later format than this program reads, and no other stands in for it. {TWO_REASONS}")
    if too_new:
        return own_stop(LEDGER_TOO_NEW, f"the pair kept at {too_new} is in a later format than this program reads. {TWO_REASONS}")
    bad, lone, ran_out = [], [], []      # ran_out: the word of each pair that has only run out. bad: (stop, own, message) of every pair that is there and does not count, the kept one first
    refused = Found()                    # the keys such a pair lists: they count only while no good pair is held
    if held:
        out.source = kept.name
        _list_keys(out, *held)
    if wrong:
        out.notes.append(
            f"{kept.name}, {kept.path(garden)}, {wrong}. Nothing is kept while it lies there, so this check cannot tell an older ledger "
            f"from the newest. First compare the number of the package's ledger with the published one, then move the file aside. Do not "
            f"delete it.")
        bad.append((_refusal(None, LEDGER_DAMAGED), True, f"the pair kept at {kept.path(garden)} {wrong}, and no good one was found"))

    def contradiction(source, new, said, before=None):
        out.stop, out.contradicts = dict(_refusal(said["reason"]), verdict=said["verdict"]), "fork"
        out.answers = None                # which certificate counts is the very question
        out.message = f"two sources contradict each other. {_describe(*before or (out.source, held))}. {_describe(source, new)}"
        return out

    def beside_the_held(certificate) -> tuple:
        """A certificate that lies alone, after the pair held: (its verifier, its verdict, whether the two contradict each other)."""
        v = K.Verifier(pins, at, certificate, None, seen=held, mode=mode)
        said = v.documents()
        return v, said, said["verdict"] != "certificate-accepted" and not older(certificate, held, said)

    def older(certificate, than: tuple, said: dict) -> bool:
        """Whether a certificate alone is only older than what is held, whose certificate then stands after it (ruling W25)."""
        return said["reason"] == "seq-behind" and _accepts(_own_pins(than), _own_time(than), than, (certificate, None), mode)["verdict"] in (
            ACCEPTED, "certificate-accepted")

    for place, certificate, ledger, why in there:
        if why:
            out.notes.append(f"{place.name}: cannot be opened ({why})")
            bad.append((_refusal(None, LEDGER_DAMAGED), True,
                        f"the pair in {place.where or place.name} cannot be opened ({why}), and no good one was found"))
            continue
        if _later(certificate, ledger):
            out.notes.append(f"{place.name}: a pair in a later format than this program reads")
            bad.append((_refusal(None, LEDGER_TOO_NEW), True,
                        f"the pair in {place.where or place.name} is in a later format than this program reads. {TWO_REASONS}"))
            continue
        if certificate is None:
            _list_keys(refused, certificate, ledger)
            out.notes.append(f"{place.name}: a ledger without its certificate")
            bad.append((_refusal("no-certificate"), False, None))
            continue
        alone = _accepts(pins, at, (certificate, ledger), (None, None), mode)
        if alone["verdict"] not in (ACCEPTED, "certificate-accepted"):
            out.notes.append(f"{place.name}: {alone['verdict']}, {alone['reason']}")
            bad.append((alone, False, None))
            if ledger is not None and alone["verdict"] == "lapsed":
                ran_out.append(alone)
            _list_keys(refused, certificate, ledger)
            out.answers = out.answers or K.Verifier(pins, at, certificate, ledger, mode=mode)
            continue
        _list_keys(out, certificate, ledger)
        if ledger is None:                # no bad pair: its word is said only when no source has a ledger at all (ruling W21)
            lone.append((place.name, certificate))
            out.answers = out.answers or K.Verifier(pins, at, certificate, mode=mode)       # an answer needs no more (ruling R17)
        elif held is None:
            held, out.source = (certificate, ledger), place.name
        else:
            order, said = _compare((certificate, ledger), held, pins, at, mode)
            if order == "contradiction":
                return contradiction(place.name, (certificate, ledger), said)
            if order == "newer":
                held, out.source = (certificate, ledger), place.name

    if by_hand:
        v = K.Verifier(pins, at, *by_hand, seen=held or (None, None), mode=mode)
        said = v.documents()
        alone = by_hand[0] is not None and by_hand[1] is None
        if held and (alone or said["verdict"] == ACCEPTED):      # a pair that is bad in itself keeps its own reason (rulings W20 and W25)
            for name, certificate in lone:
                _, its, against = beside_the_held(certificate)
                if against:
                    return contradiction(name, (certificate, None), its)
        _list_keys(out, *by_hand)
        out.source = "named by hand"
        for where, newest in lone if said["verdict"] in (ACCEPTED, "certificate-accepted") else []:
            beside_it = K.Verifier(pins, at, *by_hand, seen=(newest, None), mode=mode)       # a newer certificate is never ignored (rulings R20 and W20)
            if beside_it.documents()["verdict"] not in (ACCEPTED, "certificate-accepted"):
                v, said = beside_it, beside_it.documents()
                out.message = f"the pair named by hand does not stand beside a certificate found elsewhere. {_describe(where, (newest, None))}"
                break
        out.answers = v
        if said["verdict"] == "certificate-accepted":
            if held is None:
                return own_stop(LEDGER_MISSING, "the certificate named by hand has no ledger beside it, and none is held")
            said = v._asked() or dict(said, verdict=ACCEPTED)
        if said["verdict"] == ACCEPTED:
            out.verifier = v
        else:
            out.stop = said
        return out
    if ships and PACKAGE not in {place.name for place, *_ in there}:
        out.notes.append(f"{PACKAGE}: this program is shipped with the garden's key ledger, and it is not in its place")
    if held is None:                     # what is there and bad is refused: today's path is for a garden that has nothing (ruling W1)
        out.keys |= refused.keys
        newest = lone[0] if lone else None
        for name, certificate in lone[1:]:
            said = _accepts(pins, at, (certificate, None), (newest[1], None), mode)
            if said["verdict"] == "certificate-accepted":
                newest = name, certificate
            elif not older(certificate, (newest[1], None), said):
                return contradiction(name, (certificate, None), said, (newest[0], (newest[1], None)))
        out.lists_all = bool(ran_out) and bad[0][0] is ran_out[0]      # its signatures hold, and it can be read
        out.stop, out.own, out.message = bad[0] if bad else (_refusal(None, LEDGER_MISSING), True, (
            f"{lone[0][0]} has the garden's root certificate and no ledger: the ledger is missing, and nothing can be checked without it"))
        return out
    for name, certificate in lone:       # a newer certificate is never ignored (ruling R20)
        if _hashes((certificate,)) == _hashes(held[:1]):
            continue                      # the held pair's own: nothing new, also when that pair has run out (ruling R18)
        v, said, against = beside_the_held(certificate)
        if against:
            return contradiction(name, (certificate, None), said)
        stop = v._asked() if said["verdict"] == "certificate-accepted" else None
        if stop:
            contradiction(name, (certificate, None), stop)
            out.contradicts = "newer"
            return out
    v = out.answers = K.Verifier(pins, at, *held, mode=mode)
    said = v.documents()
    out.lists_all = said["verdict"] in (ACCEPTED, "lapsed")
    if said["verdict"] != ACCEPTED:
        out.keys |= refused.keys          # nothing good is held: any readable pair of ours says whose key it lists (ruling W34)
        out.stop = said
        if said["reason"] == "root-not-pinned" and kept and out.source == kept.name:
            out.message = f"the pair kept at {kept.path(garden)} stands under another root than the one this program pins. {TWO_REASONS}"
        return out
    out.verifier, out.keys = v, set()     # the newest good pair alone says which keys are ours (ruling W34)
    _list_keys(out, *held)
    if kept and out.source != kept.name and real_clock and mode == "production":
        in_the_way = kept.keep(garden, held, pins, at)
        if in_the_way:
            out.notes.append(f"{kept.name} {in_the_way}")
    return out


# ── whose ledger answers ─────────────────────────────────────────────────────────────────────────────────────────────

def _same_folder(a: Path, b: Path) -> bool:
    try:
        return os.path.samefile(a, b)
    except OSError:
        return False


def _lies(place: Place) -> bool:
    """Whether a pair or half of one lies there, readable or not."""
    try:
        return place.read("certificate") is not None or place.read("ledger") is not None
    except OSError:
        return True


def _whole(place: Place) -> bool:
    """Whether both papers lie there and can be read: only such a pair says clearly that it belongs elsewhere (W38)."""
    try:
        return _shaped(place.read("certificate"), place.read("ledger"))
    except OSError:
        return False


class Garden:
    """The ledger that answers for a key in the garden at `home` (rulings W7, W12 to W14, W26 to W29, W31 and W33). The pair this program ships
    speaks for its own garden alone, or no kin of a planted garden could wake. But a garden's name is only a claim: a key that our ledger
    lists is ours wherever it turns up, with any status.

    `running` is the garden this program finds by itself, when `home` is another folder, a named pot. If that one says it is a copy of the
    running garden, it may lack the ledger or hold an older one, so the running garden's own pair is asked beside it (W26). Which garden a
    folder is of, its garden.json or the pair in it says (W27, W28); where the two differ, the pair is nobody's but its own garden's (W29)."""

    def __init__(self, home: Path, bundled: Path | None, pins: dict | None = None, kept: Kept | None = None, pin_files: Path | None = PIN_FILES,
                 ships: bool | None = None, at: str | None = None, mode: str = "production", running: Path | None = None):
        pins, ships = pins or PINS, SHIPS_A_PAIR if ships is None else ships
        package = [folder(PACKAGE, bundled)] if bundled else []
        running = Path(running or home)
        same = _same_folder(home, running) or running == Path(home)
        there = own_copy(running)        # the running garden's pair
        named, says, its = garden_of(home), garden_of(running) if there else None, _claimed([there]) if there else None
        built_for = (pins.get("release") or {}).get("garden")
        ours = built_for or _claimed(package)
        rest = {"kept": kept, "at": at, "mode": mode, "pin_files": pin_files}
        none_of_ours = {"release": None, "site": None, "verifiers": pins.get("verifiers") or []}

        # 1. Our own ledger, as this program finds it without being told of a pot.
        another = ours and (says != ours if says else named not in (None, ours) and its == named)       # then the folder is not ours (W7, W27)
        self.places = package + ([there] if there and not another else [])
        self.here = None
        if another and its == ours:       # a pair of ours in another garden's folder (W31). A stop that is only its own is lifted
            tried = find(package + [there], pins, garden=ours, ships=ships, **rest if built_for else {**rest, "at": at or _now()})
            # under our release pin a good one counts wherever it lies; without that pin the folder has no say (W29), but a contradiction stops
            if (tried.verifier or tried.contradicts) if built_for else tried.contradicts == "fork":
                self.here, self.places = tried, package + [there]
        self.here = self.ours = self.here or find(self.places, pins, garden=ours or its or (named if same else None), ships=ships, **rest)
        self._here, self._aside, self.theirs, unasked, self._stray = self.places, None, None, [], None
        for root in [running] if same else [running, Path(home)]:
            # only looked for, not read. With nothing found the answer is None, and the caller shows ours.notes all the same (ruling W13)
            lies_there = any(os.path.isfile(root / GARDEN_FOLDER / FILES[kind]) for kind in ("certificate", "ledger"))
            if not own_copy(root) and (self.here.stop or self.here.verifier or lies_there):
                unasked.append(f"{GARDEN} was not asked: {root} has no garden.json")
        self.here.notes += unasked

        # 2. Whose the folder asked about is, and what is asked with it.
        is_running = lambda garden: bool(there and garden) and garden in (says, its)  # noqa: E731
        mine = there if same else own_copy(home)
        has_one = bool(mine) and any(os.path.lexists(Path(mine.where) / FILES[kind]) for kind in ("certificate", "ledger"))
        copy_of = named or (_claimed([mine]) if mine else None)
        as_running = [Place(RUNNING, there.read, there.where, there.file)] if there and not same else []
        beside_it = as_running if is_running(copy_of) else []
        without = lambda: find(package, pins, garden=ours, ships=ships, **rest)  # noqa: E731
        strays = there and not built_for and says and its and _ULID.fullmatch(its) and says != its \
            and (is_running(named) or _whole(there) or any(_lies(p) for p in package))       # anything less than a whole pair is a fault here, and stops (W38)
        if there and not built_for:      # this program does not know which garden is ours, so the running folder may not be
            if is_running(named) if self.here.stop else strays:
                self.ours, self.places = without(), package
            elif self.here.stop:
                self._aside = self._of_no_concern(there, kept, without, package, self.here)
        speaks_for = ours or (its or (named if same else None) if self.ours.source else None)
        if named and named != speaks_for:
            places = ([mine] if mine else []) + beside_it
            self.theirs = find(places, none_of_ours, garden=named, **rest), places
        elif has_one and not same:
            if there in self.places:      # what we hold of ours is asked, whatever this folder says of itself (W33)
                beside_it = as_running
            self.places = package + [mine] + beside_it
            # where neither this folder nor its pair says a garden, the pair of ours beside it does (W36)
            self.ours = find(self.places, pins, garden=ours or copy_of or (its if beside_it else None), ships=ships, **rest)
        elif strays:
            # that pair answers for its own garden, and this folder names none: only what is ours without it has a say (W29)
            if self.here.stop and _whole(there):       # a pair that does not stand stops the keys it lists (W19 and W38)
                self.ours, self.places = self.here, self._here
                listed = Found()
                _list_keys(listed, there.read("certificate"), there.read("ledger"))
                self._stray = listed.keys, without(), package
            else:
                self.ours, self.places = without(), package
                self.ours.notes += unasked
        else:
            self.ours, self.places = self.here, self._here

    @staticmethod
    def _of_no_concern(there: Place, kept: Kept | None, without, package: list, here: Found) -> tuple | None:
        """(the keys the running folder's pair lists, what is ours without it, its places) where that pair stops the check and yet has
        nothing to say about any other key: both documents are readable, and nothing is kept of its garden (rulings W19 and W23), or a
        good pair that no pin stands behind either (W37)."""
        try:
            pair = there.read("certificate"), there.read("ledger")
        except OSError:
            return None
        if not _shaped(*pair):           # one alone and a later format have no shape of ours either
            return None
        path = kept.path(_claimed([there])) if kept else None
        if path and os.path.lexists(path) and not (here.source == kept.name and here.stop["reason"] in ("no-root-pin", "root-not-pinned")):
            return None
        listed = Found()
        _list_keys(listed, *pair)
        return listed.keys | here.keys, without(), package

    def answering(self, fp: str | None = None) -> tuple | None:
        """(found, its places) for a seal by the key `fp`, or None where no ledger answers and today's path stands. Without a key the
        question is this program's own, as for the site's answers."""
        found, places = (self.here, self._here) if fp is None else (self.ours, self.places)
        if fp is not None and self._stray and fp not in self._stray[0]:
            found, places = self._stray[1:]
        if self.theirs and fp is not None:
            if self._aside and fp not in self._aside[0]:
                found, places = self._aside[1:]
            if fp not in found.keys and (found.lists_all or not found.stop):
                found, places = self.theirs
        return (found, places) if found.stop or found.verifier else None


# ── the set, the proof and the re-attestation ────────────────────────────────────────────────────────────────────────

def _choose(places: list, kind: str, key: str, worth, notes: list):
    """The first good document of its kind. `worth` says "good", "bad" (for the right thing, and fails), "other" (for something
    else) or "unread" (it cannot be read, or its shape is wrong). A bad one counts only when no source has a good one; the last two
    were not found, and one that cannot be read is named in a note (ruling W18)."""
    bad = None
    for place in places:
        try:
            data = place.read(kind, key)
        except OSError as e:
            notes.append(f"{place.name}: the {kind} cannot be read ({e.strerror or e}): {place.names(kind, key)}")
            continue
        if data is None:
            continue
        said = worth(data)
        if said == "good":
            return data
        if said == "unread":
            notes.append(f"{place.name}: the {kind} is damaged and does not say what it is for, so it was not found: {place.names(kind, key)}")
        if said == "bad":
            notes.append(f"{place.name}: the {kind} there does not hold")
            bad = data if bad is None else bad
    return bad


def _proof(data: bytes | None):
    try:
        proof = None if data is None else K.parse(data)
    except K.NotCanonical:
        return {}                        # there, and no proof: `ask` calls it malformed
    return {} if proof is None and data is not None else proof       # the text `null` is a file too, and None means that there is none


def _set_and_proof(ask, named: str | None, leaf_name: str, places: list, notes: list) -> tuple:
    """(set, proof) for one leaf. `ask(set, proof)` is the verdict with these papers."""
    if named is None or ask(None, None)["reason"] != "no-frozen-set":
        return None, None

    def set_worth(data):
        reason = ask(data, None)["reason"]
        return {"frozen-set-not-named": "other", "frozen-set-malformed": "unread", "frozen-set-unsigned": "bad"}.get(reason, "good")

    frozen = _choose(places, "frozen", named, set_worth, notes)
    if frozen is None or ask(frozen, None)["reason"] != "no-proof":
        return frozen, None

    def proof_worth(data):
        reason = ask(frozen, _proof(data))["reason"]
        return {"proof-other-leaf": "other", "proof-malformed": "unread", "proof-size": "bad", "proof-root": "bad"}.get(reason, "good")

    return frozen, _proof(_choose(places, "proof", leaf_name, proof_worth, notes))


def _judge(found: Found, fp, leaf: dict | None, leaf_name: str, ask, places: list) -> dict:
    v, notes = found.verifier, found.notes
    entry = v._entries.get(fp) if isinstance(fp, str) else None
    if entry is None or leaf is None:
        return ask(None, None, None)
    frozen, proof = _set_and_proof(lambda f, p: ask(f, p, None), entry.get("frozen"), leaf_name, places, notes)
    said = ask(frozen, proof, None)
    if said["reason"] != "needs-re-attestation":
        return said
    marked = K.leaf_hash(dict(leaf, window=True))

    def with_its_papers(data):
        """The owner's word with the set and proof of its own signer, when that key has ended too."""
        d = K._read(data, K._attestation_shape)
        message, signature = K.signed_bytes(d["attestation"]), d["signature"]
        signer = v._entries.get(signature["fp"]) or {}
        its = (None, None)
        if not signer.get("bond"):
            its = _set_and_proof(lambda f, p: v.statement(message, signature, f, p), signer.get("frozen"),
                                 f"{K.sha256(message)}-{signature['fp']}", places, notes)
        return marked in d["attestation"]["leaves"], {"attestation": data, "frozen": its[0], "proof": its[1]}

    def attest_worth(data):
        try:
            covers, attest = with_its_papers(data)
        except (K.NotCanonical, K.Malformed):
            return "unread"
        return "other" if not covers else "good" if ask(frozen, proof, attest)["reason"] is None else "bad"

    data = _choose(places, "re-attestation", leaf_name, attest_worth, notes)
    if data is None:
        return said
    return ask(frozen, proof, with_its_papers(data)[1])


def seal(found: Found, seal: dict, file: bytes, places: list) -> dict:
    """The verdict on a seal v2 whose shape has passed seal v2's check. `places`: beside the file, then as in `find`."""
    leaf = K.seal_leaf(seal)
    return _judge(found, seal["fingerprint"], leaf, leaf["seal"], lambda f, p, a: found.verifier.seal(seal, file, f, p, a), places)


def statement(found: Found, data: bytes, signature: dict, places: list) -> dict:
    fp = signature.get("fp")
    leaf = K.statement_leaf(data, fp)
    return _judge(found, fp, leaf, f"{K.sha256(data)}-{fp}", lambda f, p, a: found.verifier.statement(data, signature, f, p, a), places)


def answer(found: Found, body: bytes) -> dict:
    """The verdict on a site's answer, from the bytes it came in, by the certificate alone (rulings R26 and R27)."""
    return found.answers.answer(body) if found.answers else found.stop
