#!/usr/bin/env python3
# ---
# id: 01MAWEAC5WC1MFN9RH149P3QM8
# title: test-key-sources-py-mutants.py — each rule of the source finder, taken out once and watched to fail
# type: script
# tended-by: baisai
# created: 2026-12-27
# updated: 2026-12-28
# copyright: © 2026 Bonsai Garden · bon-sai.garden
# ---
"""
test-key-sources-py-mutants.py — changes one rule in a copy of lib/key_sources.py and runs test-key-sources-py.py on it. A mutant
that passes is a rule that nothing holds. The real files are only read.

    python3 test-key-sources-py-mutants.py [--only TEXT] [--jobs N]
"""

from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
SOURCE = (HERE / "lib" / "key_sources.py").read_text("utf-8")
TEST = HERE / "test-key-sources-py.py"

# (what is taken out, the text as it stands, the text in its place)
M = [
    ("a kept file says it is damaged", '        out.notes.append(\n            f"{kept.name}', '        str(\n            f"{kept.name}'),
    ("W1: the site has a pair only in our shape", "(why or (certificate, ledger) != (None, None) and not _shaped(certificate, ledger)):", "why:"),
    ("W16: a site that does not answer has no pair", "(why or (certificate, ledger) != (None, None) and not _shaped(certificate, ledger)):", "(not why and (certificate, ledger) != (None, None) and not _shaped(certificate, ledger)):"),
    ("W16: a damaged kept file alone is something", "if not (there or held or wrong or too_new or by_hand):", "if not (there or held or too_new or by_hand):"),
    ("W16: a kept pair in a later format alone is something", "if not (there or held or wrong or too_new or by_hand):", "if not (there or held or wrong or by_hand):"),
    ("W16: a pair named by hand is something", "if not (there or held or wrong or too_new or by_hand):", "if not (there or held or wrong or too_new):"),
    ("W16: without a pair the pin file is not asked", "        return out\n\n    try:\n        root, file = _pin_of_the_gardener(garden, pin_files)\n",
     "        try:\n            _pin_of_the_gardener(garden, pin_files)\n        except PinFileBad as e:\n            return own_stop(PIN_FILE, str(e))\n        return out\n\n    try:\n        root, file = _pin_of_the_gardener(garden, pin_files)\n"),
    ("W16: the kept one comes first", "        bad.append((_refusal(None, LEDGER_DAMAGED), True, f\"the pair kept", "        there.append((places[0], None, None, \"x\")) if places else bad.append((_refusal(None, LEDGER_DAMAGED), True, f\"the pair kept"),
    ("W16: a file that cannot be opened is damaged", "            bad.append((_refusal(None, LEDGER_DAMAGED), True,\n", "            bad.append((_refusal(\"malformed\"), False,\n"),
    ("W16: a damaged kept file is damaged", "        bad.append((_refusal(None, LEDGER_DAMAGED), True, f\"the pair kept", "        bad.append((_refusal(\"malformed\"), False, f\"the pair kept"),
    ("W10: a lost ledger stops", "        if ships:\n            return own_stop(NO_LEDGER", "        if False:\n            return own_stop(NO_LEDGER"),
    ("W10: only a release that ships one", "        if ships:\n            return own_stop(NO_LEDGER", "        if True:\n            return own_stop(NO_LEDGER"),
    ("W10: the package's own place", "if ships and PACKAGE not in {place.name for place, *_ in there}:", "if False:"),
    ("W10: a package in its place is not said", "if ships and PACKAGE not in {place.name for place, *_ in there}:", "if ships:"),
    ("W7: the kept pair's keys", "        _list_keys(out, *held)\n    if wrong", "    if wrong"),
    ("an unreadable source is passed over", '            out.notes.append(f"{place.name}: cannot be opened ({why})")\n', "            return out\n"),
    ("only a bad pair is not today's path", "        out.stop, out.own, out.message = bad[0] if bad", "        _ = bad[0] if bad"),
    ("no root pin is built in", '"release": None, "site": None, "verifiers": []}\n# Whether', '"release": {"garden": "x", "root": "y"}, "site": None, "verifiers": []}\n# Whether'),
    ("the same pair is the same", "if _hashes(new) == _hashes(held):", "if False:"),
    ("newer is asked of the format", 'if said["verdict"] == ACCEPTED:\n        return "newer", said', 'if True:\n        return "newer", said'),
    ("older is asked too", 'held, new, mode)["verdict"] == ACCEPTED:\n        return "older", said', 'held, new, mode)["verdict"] == "":\n        return "older", said'),
    ("a contradiction is not just older", 'return "contradiction", said', 'return "older", said'),
    ("a contradiction stops", 'if order == "contradiction":\n                return contradiction(place.name, (certificate, ledger), said)', "if False:\n                pass"),
    ("a contradiction names the first source", "{_describe(*before or (out.source, held))}. ", ""),
    ("a contradiction names the hash", "{name} {body['seq']}, {digest or K.sha256(K.signed_bytes(body))}", "{name} {body['seq']}"),
    ("a newer pair takes over", 'if order == "newer":', "if False:"),
    ("only a ULID names a file", "_ULID.fullmatch(garden) and garden !=", "True and garden !="),
    ("the whole ULID", "_ULID.fullmatch(garden) and garden !=", "_ULID.match(garden) and garden !="),
    ("not the fixture garden", " and garden != K.FIXTURE_GARDEN", ""),
    ("W4: a later format stops", "                raise ProgramTooOld(str(path))", "                pass"),
    ("a kept file is checked", "or not _holds_together(pair, mode) \\\n", "or False \\\n"),
    ("W9: the writer leaves a damaged file", "if wrong or there and _compare(", "if there and _compare("),
    ("W4: the writer leaves a later format", "                except ProgramTooOld:\n                    return None\n", "                except ProgramTooOld:\n                    there = wrong = None\n"),
    ("W4: the certificate's format too", 'for name, data in (("certificate", certificate), ("ledger", ledger)):\n        try:\n            said', 'for name, data in (("ledger", ledger),):\n        try:\n            said'),
    ("W4: only a whole number above 1", '([1-9][0-9]*)"),\n          "ledger": re.compile(r"bonsai-garden-key-ledger/([1-9][0-9]*)")', '([0-9]+)"),\n          "ledger": re.compile(r"bonsai-garden-key-ledger/([0-9]+)")'),
    ("W4: both possibilities", 'and must be updated, or that file is not genuine."', 'and must be updated."'),
    ("W5: a later format is a bad pair", "            bad.append((_refusal(None, LEDGER_TOO_NEW), True,\n                        f", "            [].append((_refusal(None, LEDGER_TOO_NEW), True,\n                        f"),
    ("W5: it is seen at all", "        if _later(certificate, ledger):\n", "        if False:\n"),
    ("W1: a lone certificate is refused", "bad[0] if bad else (_refusal(None, LEDGER_MISSING), True, (", "bad[0] if bad else (None, True, ("),
    ("W21: a lone certificate is no bad pair", "            lone.append((place.name, certificate))\n",
     "            lone.append((place.name, certificate))\n            bad.append((_refusal(None, LEDGER_MISSING), True, None))\n"),
    ("W1: the first bad pair gives the reason", "out.stop, out.own, out.message = bad[0] if", "out.stop, out.own, out.message = bad[-1] if"),
    ("two certificates alone are compared", "        for name, certificate in lone[1:]:", "        for name, certificate in []:"),
    ("the newer of two certificates alone", "                newest = name, certificate\n", "                pass\n"),
    ("an older one of two is no contradiction", '            elif not older(certificate, (newest[1], None), said):', "            else:"),
    ("both of the two are named", "said, (newest[0], (newest[1], None)))", "said, (name, (certificate, None)))"),
    ("W31: a refused pair's key list is not sure", "out.lists_all = bool(ran_out) and bad[0][0] is ran_out[0]", "out.lists_all = True"),
    ("W31: one that has run out is", "out.lists_all = bool(ran_out) and bad[0][0] is ran_out[0]", "pass"),
    ("W31: the word that is said, not another pair's", "out.lists_all = bool(ran_out) and bad[0][0] is ran_out[0]", "out.lists_all = bool(ran_out)"),
    ("W31: a certificate alone that has run out lists no kin", 'if ledger is not None and alone["verdict"] == "lapsed":', 'if alone["verdict"] == "lapsed":'),
    ("W31: only running out", 'if ledger is not None and alone["verdict"] == "lapsed":', "if ledger is not None:"),
    ("W31: a kept pair that has run out", 'out.lists_all = said["verdict"] in (ACCEPTED, "lapsed")', 'out.lists_all = said["verdict"] == ACCEPTED'),
    ("W31: a kept pair that is refused", 'out.lists_all = said["verdict"] in (ACCEPTED, "lapsed")', "out.lists_all = True"),
    ("W31: a pair of ours in another garden's folder", "if another and its == ours:", "if False:"),
    ("W31: under our pin a good one counts", "(tried.verifier or tried.contradicts) if built_for", "tried.contradicts if built_for"),
    ("W31: and what lies between two of ours stops", "(tried.verifier or tried.contradicts) if built_for", "tried.verifier if built_for"),
    ("W31: only its own stop is lifted", "(tried.verifier or tried.contradicts) if built_for", "True if built_for"),
    ("W31: without our pin a contradiction stops", 'else tried.contradicts == "fork":', "else False:"),
    ("W29: without our pin a newer certificate has no say", 'else tried.contradicts == "fork":', "else tried.contradicts:"),
    ("W29: nor a good pair", 'else tried.contradicts == "fork":', "else (tried.verifier or tried.contradicts):"),
    ("W34: the newest good pair alone says which keys are ours", "out.verifier, out.keys = v, set()", "out.verifier = v"),
    ("W34: with none, any readable pair of ours does", "        out.keys |= refused.keys          #", "        #"),
    ("W35: a certificate alone stops as a ledger alone does", "        if not _shaped(*pair):           #", "        if pair[1] is None:\n            return set(), without(), package\n        if not _shaped(*pair):           #"),
    ("W33: what we hold of ours is asked for any folder", "if there in self.places:", "if False:"),
    ("W33: also without our release pin", "if there in self.places:", "if built_for and there in self.places:"),
    ("W33: only where the running folder has a say", "if there in self.places:", "if there:"),
    ("W33: under its own name", "                beside_it = as_running\n", "                beside_it = [there]\n"),
    ("W31: that folder is asked for sets and proofs", "self.here, self.places = tried, package + [there]", "self.here = tried"),
    ("W29: a pair without a say is not kept", '**rest if built_for else {**rest, "at": at or _now()})', "**rest)"),
    ("W28: a copy without a name is asked by its pair's id", "garden=ours or copy_of or (", "garden=ours or ("),
    ("W25: an older certificate alone is tested the other way too", 'return said["reason"] == "seq-behind" and _accepts(', 'return said["reason"] == "seq-behind" or _accepts('),
    ("W25: between two certificates alone as well", "elif not older(certificate, (newest[1], None), said):", 'elif said["reason"] != "seq-behind":'),
    ("a refused pair's keys count while no good pair is held", "        out.keys |= refused.keys\n", ""),
    ("W10: a lost package beside a good pair is said", '        out.notes.append(f"{PACKAGE}: this program is shipped', '        str(f"{PACKAGE}: this program is shipped'),
    ("pin file: it is read", "    if root and not pins.get(\"release\"):", "    if False:"),
    ("pin file: another root is a conflict", 'if root and pins.get("release") and pins["release"]["root"] != root:', "if False:"),
    ("pin file: it names this garden", '    if d.get("garden") != garden:', "    if False:"),
    ("pin file: the root's form", 'if not isinstance(d["root"], str) or not _FP.fullmatch(d["root"]):', 'if d["root"] is None:'),
    ("pin file: each field once", 'json.loads(data, object_pairs_hook=K._each_key_once)\n    except (OSError, ValueError, RecursionError):\n        raise PinFileBad', "json.loads(data)\n    except (OSError, ValueError, RecursionError):\n        raise PinFileBad"),
    ("pin file: a damaged one stops", "        raise PinFileBad(f\"the gardener's pin file {path} cannot be read, so whether it pins a root is not known\") from None", "        return None, path"),
    ("pin file: that is said", "        out.notes.append(f\"the root pin is from", "        str(f\"the root pin is from"),
    ("W7: another garden's kin", "if named and named != speaks_for:", "if False:"),
    ("W7: a key of ours is ours anywhere", "fp not in found.keys and (", "("),
    ("W7: a ledger that cannot be read is refused", " and (found.lists_all or not found.stop):", ":"),
    ("W7: the garden's name, once", 'or b"", object_pairs_hook=K._each_key_once).get("garden")', 'or b"").get("garden")'),
    ("W7: the garden's name, a ULID", "isinstance(gid, str) and _ULID.fullmatch(gid) else None", "gid else None"),
    ("W12: the pins of ours are not those of another garden", "find(places, none_of_ours, garden=named", "find(places, pins, garden=named"),
    ("W12: another garden is asked for by its own name", "none_of_ours, garden=named, **rest)", "none_of_ours, garden=ours, **rest)"),
    ("W12: another garden's kept pair is asked", "none_of_ours, garden=named, **rest)", 'none_of_ours, garden=named, **{**rest, "kept": None})'),
    ("W12: our own copy", "self.places = package + ([there] if there and not another else [])", "self.places = package"),
    ("W12: another garden's own folder is not ours", "if there and not another else []", "if there else []"),
    ("W27: the id in the pair, where garden.json names none", "named not in (None, ours) and its == named)", "False)"),
    ("W27 exact: garden.json names our garden, so the folder is ours", "(says != ours if says else named", "(says != ours or its != ours if says else named"),
    ("W26: the running garden's own is asked beside a copy", "beside_it = as_running if is_running(copy_of) else []", "beside_it = []"),
    ("W26: only of the garden that is running", "beside_it = as_running if is_running(copy_of) else []", "beside_it = as_running"),
    ("W26: one folder is asked once", "there.file)] if there and not same else []", "there.file)] if there else []"),
    ("W26: also under two names", "same = _same_folder(home, running) or running == Path(home)", "same = running == Path(home)"),
    ("W27: the running garden.json's id counts", "garden in (says, its)  # noqa", "garden in (its,)  # noqa"),
    ("W27: the pair's id counts", "garden in (says, its)  # noqa", "garden in (says,)  # noqa"),
    ("W28: a copy that names none goes by its pair", "copy_of = named or (_claimed([mine]) if mine else None)", "copy_of = named"),
    ("W28: and is looked at", "        elif has_one and not same:", "        elif False:"),
    ("W29: a folder that contradicts itself is not ours", "is_running(named) if self.here.stop else strays:", "is_running(named) if self.here.stop else False:"),
    ("W29: a folder that is the named garden's is asked as hers", "is_running(named) if self.here.stop else strays:", "False if self.here.stop else strays:"),
    ("W19: a quiet folder of a third garden", "                self._aside = self._of_no_concern(there, kept, without, package, self.here)", "                pass"),
    ("W19: that lists the key", "if self._aside and fp not in self._aside[0]:", "if self._aside:"),
    ("W19: only without a pin of ours", "if there and not built_for:", "if there:"),
    ("W19: one alone, in a later format or not to be read is not quiet", "        if not _shaped(*pair):  ", "        if False:  "),
    ("W23: nor beside a kept file of its garden that is damaged", "if path and os.path.lexists(path) and not (", "if False and not ("),
    ("W37: a kept pair with no pin stops nothing beside a whole one", "if path and os.path.lexists(path) and not (", "if path and os.path.lexists(path) and (True or "),
    ("W37: but the keys it lists are ours", "return listed.keys | here.keys, without()", "return listed.keys, without()"),
    ("W29: another garden's pair says nothing to a pot that names none", "elif strays:", "elif False:"),
    ("W38: anything less than a whole pair in such a folder stops", "(is_running(named) or _whole(there) or any(_lies(p) for p in package))", "True"),
    ("W38: a whole pair there has no say", "(is_running(named) or _whole(there) or any(_lies(p) for p in package))", "(is_running(named) or any(_lies(p) for p in package))"),
    ("W38: a pot that names that garden asks hers", "(is_running(named) or _whole(there) or any(_lies(p) for p in package))", "(_whole(there) or any(_lies(p) for p in package))"),
    ("W38: beside a damaged bundled pair the folder adds nothing", "_whole(there) or any(_lies(p) for p in package))", "_whole(there))"),
    ("W35: an empty folder is no bundled pair", "any(_lies(p) for p in package)", "bool(package)"),
    ("W38: a whole pair that does not stand stops the keys it lists", "if self.here.stop and _whole(there):", "if False:"),
    ("W38: and no others", "if fp is not None and self._stray and fp not in self._stray[0]:", "if False:"),
    ("W29: a pot without garden.json is still named", "                self.ours.notes += unasked\n", ""),
    ("W36: a pair that cannot be read says no garden, and ours beside it does", "or (its if beside_it else None), ships", "or None, ships"),
    ("a question without a key is this program's own", "(self.here, self._here) if fp is None else (self.ours, self.places)", "(self.ours, self.places)"),
    ("nor does another garden answer it", "if self.theirs and fp is not None:", "if self.theirs:"),
    ("W13: only beside a garden.json", ' if (Path(home) / "garden.json").is_file() else None', ""),
    ("W13: that is said", "if not own_copy(root) and (self.here.stop", "if False and (self.here.stop"),
    ("W13: of both folders", "[running] if same else [running, Path(home)]:", "[running]:"),
    ("W13: also when nothing is found", " or self.here.verifier or lies_there):", " or self.here.verifier):"),
    ("W13: only when a file lies there", " or self.here.verifier or lies_there):", " or self.here.verifier or True):"),
    ("W13: a ledger alone is a file too", 'os.path.isfile(root / GARDEN_FOLDER / FILES[kind]) for kind in ("certificate", "ledger"))', 'os.path.isfile(root / GARDEN_FOLDER / FILES[kind]) for kind in ("certificate",))'),
    ("R25: no pin of the fixture garden", '.get("garden") == K.FIXTURE_GARDEN:\n', '.get("garden") == "":\n'),
    ("by hand: a certificate alone", '            if held is None:\n                return own_stop(LEDGER_MISSING', '            if False:\n                return own_stop(LEDGER_MISSING'),
    ("only over an older one", '[0] != "newer":\n                    return None', '[0] == "":\n                    return None'),
    ("the lock", "fcntl.flock(lock, fcntl.LOCK_EX)", "pass"),
    ("an unwritable folder is said", 'return f"could not be written ({e.strerror})"', "return None"),
    ("an unwritable folder changes nothing", "except OSError as e:\n            return f\"could not", "except ZeroDivisionError as e:\n            return f\"could not"),
    ("kept at all", "if kept and out.source != kept.name and real_clock", "if False and real_clock"),
    ("nothing kept at the caller's time", " and real_clock and", " and"),
    ("nothing kept in a test", ' and mode == "production":\n        in_the', ":\n        in_the"),
    ("the kept pair is read", "held, wrong = kept.read(garden, mode)", "held, wrong = None, None"),
    ("by hand replaces the garden's copy", "if by_hand and place.name != PACKAGE:", "if False:"),
    ("by hand is judged after the held pair", "*by_hand, seen=held or (None, None)", "*by_hand, seen=(None, None)"),
    ("a lone ledger is refused", 'bad.append((_refusal("no-certificate"), False, None))', "pass"),
    ("a damaged source is said", "out.notes.append(f\"{place.name}: {alone['verdict']}, {alone['reason']}\")", "pass"),
    ("a newer certificate alone", "    for name, certificate in lone:       #", "    for name, certificate in []:       #"),
    ("W25: a contradiction beside a good pair by hand", "            for name, certificate in lone:\n                _, its", "            for name, certificate in []:\n                _, its"),
    ("W25: a pair by hand that is bad in itself keeps its reason", 'if held and (alone or said["verdict"] == ACCEPTED):', "if held:"),
    ("W25: a certificate alone by hand is not bad in itself", 'if held and (alone or said["verdict"] == ACCEPTED):', 'if held and said["verdict"] == ACCEPTED:'),
    ("an older certificate alone is passed over", " and not older(certificate, held, said)\n", "\n"),
    ("the last word is the format's, with the real pins", 'v = out.answers = K.Verifier(pins, at, *held, mode=mode)', "v = out.answers = K.Verifier(_own_pins(held), at, *held, mode=mode)"),
    ("a pair that ran out is refused", "v = out.answers = K.Verifier(pins, at, *held, mode=mode)", "v = out.answers = K.Verifier(pins, _own_time(held), *held, mode=mode)"),
    ("an old program names both possibilities", 'if said["reason"] == "root-not-pinned" and kept and out.source == kept.name:\n', "if False:\n"),
    ("the first good paper", 'if said == "good":\n            return data', 'if True:\n            return data'),
    ("a bad paper is said", 'notes.append(f"{place.name}: the {kind} there does not hold")', "pass"),
    ("a bad paper counts when it is alone", "bad = data if bad is None else bad\n    return bad", "pass\n    return None"),
    ("another set was not found", '"frozen-set-not-named": "other"', '"frozen-set-not-named": "bad"'),
    ("a badly signed set is bad", ', "frozen-set-unsigned": "bad"', ""),
    ("W18: a set that cannot be read was not found", '"frozen-set-malformed": "unread"', '"frozen-set-malformed": "bad"'),
    ("W18: nor is it good", ', "frozen-set-malformed": "unread"', ""),
    ("W18: a proof that cannot be read was not found", '"proof-malformed": "unread"', '"proof-malformed": "bad"'),
    ("W18: it is said", 'if said == "unread":', "if False:"),
    ("W18: the note names the file", ' so it was not found: {place.names(kind, key)}")', ' so it was not found")'),
    ("W16: the site's pin is compared before a pair is judged", "if K.Verifier(pins, at, mode=mode).pins_differ(garden):", "if False:"),
    ("W16: a pair named by hand in a later format", "if by_hand and _later(*by_hand):", "if False:"),
    ("another proof was not found", '"proof-other-leaf": "other"', '"proof-other-leaf": "bad"'),
    ("a proof that does not walk is bad", ', "proof-root": "bad"', ""),
    ("a proof that is not canonical is there", "return {}                        # there", "return None                      # there"),
    ("W18: a proof file of null is there", "return {} if proof is None and data is not None else proof", "return proof"),
    ("R20: a pair by hand beside a newer certificate", 'for where, newest in lone if said["verdict"] in (ACCEPTED, "certificate-accepted") else []:', "for where, newest in []:"),
    ("R20: the source of that certificate is named", "{_describe(where, (newest, None))}", ""),
    ("R20: no answer under a pair by hand that is refused there", "v, said = beside_it, beside_it.documents()", "said = beside_it.documents()"),
    ("R18: the held pair's own certificate, alone, is nothing new", "if _hashes((certificate,)) == _hashes(held[:1]):", "if False:"),
    ("W20: whole pairs before a certificate alone", "            lone.append((place.name, certificate))\n",
     "            lone.append((place.name, certificate))\n            if held and not by_hand and _hashes((certificate,)) != _hashes(held[:1]):\n"
     "                return contradiction(place.name, (certificate, None), K.Verifier(pins, at, certificate, None, seen=held, mode=mode)._asked())\n"),
    ("R25: a site's pin of the fixture garden is said", 'if mode == "production" and K._garden_in(pins.get("site"), "pin") == K.FIXTURE_GARDEN:', "if False:"),
    ("R25: a test may have it", 'if mode == "production" and K._garden_in(', "if K._garden_in("),
    ("a word for another leaf was not found", '"other" if not covers else', ""),
    ("a badly signed word is bad", '"good" if ask(frozen, proof, attest)["reason"] is None else "bad"', '"good"'),
    ("W18: a word that cannot be read was not found", 'except (K.NotCanonical, K.Malformed):\n            return "unread"', 'except (K.NotCanonical, K.Malformed):\n            return "bad"'),
    ("an answer under a bad ledger", "out.answers = out.answers or K.Verifier(pins, at, certificate, ledger, mode=mode)", "pass"),
    ("an answer under a ledger that ran out", "v = out.answers = K.Verifier(", "v = K.Verifier("),
    ("no answer under a contradiction", "out.answers = None                #", "pass                              #"),
    ("the word's own signer may have ended", "if not signer.get(\"bond\"):", "if False:"),
]


def run(source: str) -> tuple[int, str]:
    with tempfile.TemporaryDirectory(prefix="key-sources-mutant-") as d:
        path = Path(d) / "key_sources.py"
        path.write_text(source, "utf-8")
        shutil.copy(HERE / "lib" / "key_ledger.py", d)
        r = subprocess.run([sys.executable, "-B", str(TEST), "--quiet", "--first", "--module", str(path)],
                           capture_output=True, text=True, timeout=120)
        return r.returncode, r.stdout + r.stderr


ap = argparse.ArgumentParser()
ap.add_argument("--only", default="", help="only the mutants whose name holds this text")
ap.add_argument("--jobs", type=int, default=4, help="how many at a time")
A = ap.parse_args()

code, out = run(SOURCE)
if code != 0:
    sys.exit(f"the unchanged finder does not pass, so no mutant means anything:\n{out[-2000:]}")


def judge(m) -> tuple[str, str]:
    name, old, new = m
    if SOURCE.count(old) != 1:
        return name, f"NOT APPLIED ({SOURCE.count(old)} places)"
    code, out = run(SOURCE.replace(old, new))
    return name, "caught" if code == 1 and "FAILED:" in out else "SURVIVED" if code == 0 else f"BROKE THE RUN: {out[-300:]}"


chosen = [m for m in M if A.only in m[0]]
with ThreadPoolExecutor(A.jobs) as pool:
    results = list(pool.map(judge, chosen))
bad = [(n, r) for n, r in results if r != "caught"]
for n, r in bad:
    print(f"  {r}  {n}")
print(f"{len(results) - len(bad)} of {len(results)} mutants caught")
sys.exit(1 if bad or not results else 0)
