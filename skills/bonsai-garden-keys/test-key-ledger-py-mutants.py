#!/usr/bin/env python3
# ---
# id: 01MAW2V1EPN3T0RG227W411MBA
# title: test-key-ledger-py-mutants.py — each rule of the Python verifier, taken out once and watched to fail
# type: script
# tended-by: baisai
# created: 2026-12-27
# updated: 2026-12-28
# copyright: © 2026 Bonsai Garden · bon-sai.garden
# ---
"""
test-key-ledger-py-mutants.py — changes one rule in a copy of lib/key_ledger.py and runs test-key-ledger-py.py on it. A
mutant that passes is a rule that nothing holds. The real file is only read. A third of the machine's
cores at a time, and each run stops at its first failure.

    python3 test-key-ledger-py-mutants.py [--only TEXT] [--jobs N]
"""

from __future__ import annotations

import argparse
import os
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
SOURCE = (HERE / "lib" / "key_ledger.py").read_text("utf-8")
TEST = HERE / "test-key-ledger-py.py"

# (what is taken out, the text as it stands, the text in its place)
M = [
    # bytes and spellings
    ("sort keys by code point", 'return s.encode("utf-16-be", "surrogatepass")', 'return s.encode("utf-32-be", "surrogatepass")'),
    ("integers past 2^53", "if abs(v) >= 2 ** 53:", "if False:"),
    ("R36: 64 levels", "isinstance(v, (list, dict)) and level > MAX_LEVELS:", "False:"),
    ("R36: 64 and not 63", "isinstance(v, (list, dict)) and level > MAX_LEVELS:", "isinstance(v, (list, dict)) and level >= MAX_LEVELS:"),
    ("R36: 64 levels, where a paper is read", "            if level > MAX_LEVELS:", "            if False:"),
    ("R36: 64 and not 63, where a paper is read", "            if level > MAX_LEVELS:", "            if level >= MAX_LEVELS:"),
    ("R36: an object is a level", "isinstance(v, (list, dict)) and level", "isinstance(v, list) and level"),
    ("R37: a proof's file is read strictly", "proof = parse(proof)", "proof = json.loads(proof)"),
    ("a lone surrogate", "if any(0xD800 <= ord(c) <= 0xDFFF for c in s):", "if False:"),
    ("the bytes are the canonical form", "    if not same:\n", "    if False:\n"),
    ("fullmatch on hex", 're.fullmatch(f"[0-9a-f]{{{length}}}", v)', 're.match(f"[0-9a-f]{{{length}}}$", v)'),
    ("upper case hex", '"[0-9a-f]{{{length}}}"', '"[0-9a-fA-F]{{{length}}}"'),
    ("ASCII digits in a time", '_TIME = re.compile(r"[0-9]{4}', '_TIME = re.compile(r"\\d{4}'),
    ("fullmatch on a time", "_TIME.fullmatch(v)", "_TIME.match(v)"),
    ("base64 re-encodes to itself", 'return raw if base64.b64encode(raw).decode("ascii") == v else None', "return raw"),
    ("exactly the fields", "set(v) == set(names)", "set(v) >= set(names)"),
    ("strictly ascending", "all(a < b for a, b in zip(keys, keys[1:]))", "True"),
    ("no two alike", "all(a < b for a, b in zip(keys, keys[1:]))", "all(a <= b for a, b in zip(keys, keys[1:]))"),
    ("ends after it starts", "_need(a < b,", "_need(a <= b,"),
    ("a longest life", "b - a <= timedelta(days=days)", "True"),
    ("200 days for a ledger", "LEDGER_DAYS = 200", "LEDGER_DAYS = 199"),
    ("1,900 days for a certificate", "CERTIFICATE_DAYS = 1900", "CERTIFICATE_DAYS = 1899"),
    ("200 days for a pin", "PIN_DAYS = 200", "PIN_DAYS = 199"),
    ("a day for the clock", "CLOCK_ALLOWANCE = timedelta(hours=24)", "CLOCK_ALLOWANCE = timedelta(hours=24, seconds=-1)"),
    # keys
    ("y below p", "if y >= _P or y in", "if y in"),
    ("small order: one of order 8", "{0, 1, _P - 1, _Y8, _P - _Y8}", "{0, 1, _P - 1, _P - _Y8}"),
    ("small order: the other", "{0, 1, _P - 1, _Y8, _P - _Y8}", "{0, 1, _P - 1, _Y8}"),
    ("small order", "if y >= _P or y in _SMALL_ORDER_Y:", "if y >= _P:"),
    ("the point exists", "return pow(square, (_P - 1) // 2, _P) in (0, 1)", "return True"),
    ("fingerprint of the key", 'and fingerprint(e["pk"]) == e["fp"]', ""),
    ("the signature is checked", "    except InvalidSignature:\n        return False", "    except InvalidSignature:\n        return True"),
    # shapes
    ("an ended key has until", '_need((e["until"] is not None) == ended,', "_need(True,"),
    ("a revoked key has since", '_need((e["since"] is not None) == revoked,', "_need(True,"),
    ("an active key has no successor", '(ended and _hex(e["successor"], 32) and', '(_hex(e["successor"], 32) and'),
    ("the first has no previous", 'and b["seq"] > 1)', ")"),
    ("one root, one person", '== ["active"], f"exactly', '!= [], f"exactly'),
    ("epoch 2 or more", 'b["epoch"] >= 2', 'b["epoch"] >= 1'),
    ("a key in office is not the ledger's", '_need(not (active and e["role"] in ("garden-root", "person")),', "_need(True,"),
    ("an entry's epoch is reached", '<= e["epoch"] <= b["epoch"]', '<= e["epoch"]'),
    ("epoch 1 is never active", '_need(not (active and e["epoch"] == 1),', "_need(True,"),
    ("an active key has no set", "(not active and _hex(e[\"frozen\"], 64))", '_hex(e["frozen"], 64)'),
    ("only a kin has a bond", '(e["bond"] is True and e["role"] == "kin")', 'e["bond"] is True'),
    ("an answer key is not the ledger's", 'LEDGER_ROLES = ("garden-root", "person", "kin", "principal")', 'LEDGER_ROLES = ("garden-root", "person", "kin", "principal", "verifier")'),
    ("a kin is not the certificate's", 'CERTIFICATE_ROLES = ("garden-root", "person", "verifier", "recovery")', 'CERTIFICATE_ROLES = ("garden-root", "person", "verifier", "recovery", "kin")'),
    # pins
    ("two pins that differ", "if release and site and release != site:", "if False:"),
    ("no pin", "        if not release and not site:\n            raise _Refused(\"no-root-pin\")\n", ""),
    ("a release pin for this garden", 'if release and release["garden"] == garden else None', "if release else None"),
    ("a site pin for this garden", 'if b["garden"] != garden or self._pins_now >=', "if self._pins_now >="),
    ("a site pin past its end", 'self._pins_now >= moment(b["expires"]) \\\n                or ', ""),
    ("two pins that differ, asked alone", 'return r.reason == "root-pin-conflict"', "return True"),
    ("the same, never", 'return r.reason == "root-pin-conflict"', "return False"),
    ("a site pin from the future", ' \\\n                or moment(b["issued"]) - self._pins_now > CLOCK_ALLOWANCE:', ":"),
    ("R31: the last second, for a site pin", 'moment(b["issued"]) - self._pins_now > CLOCK_ALLOWANCE', 'moment(b["issued"]) > self._pins_now + CLOCK_ALLOWANCE'),
    ("a site pin is signed", "if signer and holds(signer, s[\"sig\"], signed_bytes(b)) else None", "if signer else None"),
    ("the release's pin is the one used", 'return (release, "release") if release else (site, "site")', 'return (site, "site") if site else (release, "release")'),
    # the certificate
    ("the root is the pinned one", 'if root["fp"] != pinned:', "if False:"),
    ("the certificate is signed", '        self._signed_by(d, body, "garden-root", root)\n', ""),
    ("the signer is the key asked for", 'if s is None or s["fp"] != key["fp"]:', "if s is None:"),
    ("the certificate's dates", '        self._dates(body, "certificate")\n', ""),
    ("not yet valid", 'if moment(body["issued"]) - self._now > CLOCK_ALLOWANCE:', "if False:"),
    ("R31: the last second, for a document", 'moment(body["issued"]) - self._now > CLOCK_ALLOWANCE', 'moment(body["issued"]) > self._now + CLOCK_ALLOWANCE'),
    ("R32: a proof's size of 2^53", '< p["size"] < 2 ** 53,', '< p["size"],'),
    ("at its end is past it", 'if self._now >= moment(body["expires"]):', 'if self._now > moment(body["expires"]):'),
    ("a new root from a release is not compared", 'if accepted is not None and pin == "release" and', "if False and"),
    ("the site's word frees nothing", 'if accepted is not None and pin == "release" and', "if accepted is not None and"),
    ("the skipped certificate's keys", "self._seen_certificate = accepted = None", "accepted = None"),
    ("the certificate follows", '            self._follows(body, accepted["certificate"])\n', "            pass\n"),
    # seq and previous
    ("seq behind", 'if body["seq"] < accepted["seq"]:', "if False:"),
    ("seq fork", "if ours != theirs:", "if False:"),
    ("the first after another", 'elif body["previous"] is None or (', "elif ("),
    ("the next names the last", 'body["seq"] == accepted["seq"] + 1 and body["previous"] != theirs', "False"),
    ("a gap is accepted", 'body["seq"] == accepted["seq"] + 1 and body["previous"] != theirs', 'body["previous"] != theirs'),
    # the ledger
    ("a certificate is needed", '                if certificate is None:\n                    raise _Refused("no-certificate")\n', '                pin = "release"\n'),
    ("the certificate it names", ' or body["certificate"] != sha256(signed_bytes(certificate)):', ":"),
    ("one key in both", 'if any(e["fp"] in listed for e in body["keys"]):', "if False:"),
    ("a successor is listed", "if next_ is None or (", "if next_ is not None and ("),
    ("a site pin past epoch 2", 'if pin == "site" and body["epoch"] > 2:', "if False:"),
    ("the root's signature, when there", "        if by_root:\n", "        if False:\n"),
    ("the person's signature", '        self._signed_by(d, body, "person", person)\n', ""),
    ("the first ledger has the root's", 'if body["previous"] is None and not by_root:', "if False:"),
    ("the ledger's dates", '        self._dates(body, "ledger")\n', ""),
    ("the repair is not compared", 'if its_person["fp"] != person["fp"]:', "if False:"),
    ("the repair, against the signer", 'if its_person["fp"] != person["fp"]:', 'if self._office(self._seen_certificate, "person")["fp"] != person["fp"]:'),
    ("a new person key's first ledger", "if is_next and not by_root:", "if False:"),
    ("the ledger follows", "                self._follows(body, accepted)\n", ""),
    ("the epoch goes on", 'if body["epoch"] < accepted["epoch"]:', "if False:"),
    ("the root opens an epoch", 'body["epoch"] > accepted["epoch"] or names_a_set', "names_a_set"),
    ("the root names a set", 'body["epoch"] > accepted["epoch"] or names_a_set', 'body["epoch"] > accepted["epoch"]'),
    ("after a gap the root is not asked for", "if is_next and not by_root and (", "if not by_root and ("),
    ("what may not change", "                self._unchanged(listed)\n", ""),
    ("a key is gone", "if n is None or (n[", "if n is not None and (n["),
    ("a key is back", 'if any(RANK[n["status"]] < RANK[o["status"]] for o, n in pairs):', "if False:"),
    ("a set is changed", 'if any(o.get("frozen") is not None and', "if any(False and"),
    ("from is fixed", 'if n["from"] != o["from"] or (', "if ("),
    ("epoch is fixed", 'and n["epoch"] != o["epoch"])', "and False)"),
    ("until is fixed", 'for k in ("until", "successor"))', 'for k in ("successor",))'),
    ("successor is fixed", 'for k in ("until", "successor"))', 'for k in ("until",))'),
    ("since is not later", '(o["since"] is not None and moment(n["since"]) > moment(o["since"]))', "False"),
    ("since may be earlier", 'moment(n["since"]) > moment(o["since"])', 'n["since"] != o["since"]'),
    # the seal and the statement
    ("the file's hash", 'if file_hash is None or file_hash != seal.get("file-hash"):', "if False:"),
    ("the seal's signature", 'or not holds(entry["pk"], seal.get("signature"), message):', "or False:"),
    ("the statement's signature", 'if not holds(entry["pk"], signature.get("sig"), data):', "if False:"),
    ("a role that may speak", 'SPEAKING_ROLES = ("garden-root", "person", "kin")', 'SPEAKING_ROLES = ("garden-root", "person", "kin", "principal", "verifier", "recovery")'),
    ("a role that may state", '            return self._say("rejected", reason="bad-signature")\n        if entry["role"] not in SPEAKING_ROLES:\n            return self._say("rejected", reason="role")\n        return self._standing(entry, leaf,', '            return self._say("rejected", reason="bad-signature")\n        return self._standing(entry, leaf,'),
    ("the holder's name", 'if seal.get("signer") != entry["holder"]:', "if False:"),
    ("a line is needed", "if not newline or not _statement_line(line):", "if not _statement_line(line or 'x'):"),
    ("a seal is no statement", " and line != SEAL_LINE", ""),
    ("a bond is not settled", '            if entry.get("bond"):\n', "            if False:\n"),
    # the set and the proof
    ("an entry names a set", '        if entry.get("frozen") is None:\n            return "no-set-named", None\n', ""),
    ("the set is the one named", ' or sha256(message) != entry["frozen"]:', ":"),
    ("both sign the set", 'for role in ("garden-root", "person"):\n            s = _by(d, role)', 'for role in ("person",):\n            s = _by(d, role)'),
    ("both sign the set, the person", 'for role in ("garden-root", "person"):\n            s = _by(d, role)', 'for role in ("garden-root",):\n            s = _by(d, role)'),
    ("no epoch 1 key signs a set", 'or key.get("epoch") == 1 or not holds', "or not holds"),
    ("the set's signature holds", ' or not holds(key["pk"], s["sig"], message):\n                return "frozen-set-unsigned"', ':\n                return "frozen-set-unsigned"'),
    ("the set covers the key", 'if entry["fp"] not in body["signers"]:', "if False:"),
    ("the leaf is this one", 'if proof["leaf"] != dict(leaf, window=window):', "if False:"),
    ("the size is the set's", 'if proof["size"] != body["size"]:', "if False:"),
    ("the walk", 'if not walks_to(', "if False and not walks_to("),
    ("the proof's shape", "            _proof_shape(proof)\n", "            pass\n"),
    ("a statement's own prefix", 'else b"\\x02"', 'else b"\\x00"'),
    ("a proof not to hand is its own state", 'missing = reason in ("no-frozen-set", "no-proof")', "missing = False"),
    ("a missing proof hides no revocation", "            if revoked:\n                return self._say(\"revoked\", since=entry[\"since\"], reason=reason, **ended)\n", ""),
    # the re-attestation
    ("a marked leaf of a revoked key", "        if window:\n            reason =", "        if False:\n            reason ="),
    ("its garden", 'return body["garden"] == self._certificate["certificate"]["garden"] \\', "return True \\"),
    ("its holder", 'and body["holder"] == entry["holder"] \\', "\\"),
    ("the very leaf", 'and leaf_hash(leaf) in body["leaves"] \\', "\\"),
    ("the leaf with its mark", "dict(leaf, window=True)", "dict(leaf, window=False)"),
    ("a key of the same holder", 'and key["holder"] == entry["holder"] and key["role"]', 'and key["role"]'),
    ("its signature", 'and holds(key["pk"], s["sig"], message) \\', "\\"),
    ("the key may vouch", 'and self._vouches(key, message, attest.get("frozen"), attest.get("proof"))', ""),
    ("epoch 1 vouches for nothing", '        if key.get("epoch") == 1 or', "        if"),
    ("a marked word vouches for nothing", "return reason is None and window is False", "return reason is None"),
    ("an ended key needs its proof", "return reason is None and window is False", "return window is not True"),
    # the answers
    ("a certificate's answer keys", 'if self._certificate is not None and self.pin == "release":', "if False:"),
    ("not under the site's pin", 'if self._certificate is not None and self.pin == "release":', "if self._certificate is not None:"),
    ("the built-in keys stay", "            if entries:\n", "            if True:\n"),
    ("a retired key's live answer", 'if receipt else ("active",)', 'if receipt else ("active", "retired")'),
    ("a retired key's receipt", 'good = ("active", "retired") if receipt', 'good = ("active",) if receipt'),
    ("a revoked key's receipt", 'good = ("active", "retired") if receipt', 'good = ("active", "retired", "revoked") if receipt'),
    # the counter-sign
    ("the ledger it names", 'self._was_in_force(body, shipped):\n            return missing("other-ledger")', "self._was_in_force(body, shipped):\n            pass"),
    ("the shipped ledger is checked", "return then._stop is None and body[\"ledger\"] ==", "return then._stop is None or body[\"ledger\"] =="),
    ("the shipped ledger as of its day", 'Verifier(self._pins, body["issued"],', 'Verifier(self._pins, "2036-01-01T00:00:00Z",'),
    ("the person key", 'return missing("not-the-person-key")', "pass"),
    ("the counter-sign's signature", 'if not holds(person["pk"], s["sig"], signed_bytes(body)):', "if False:"),
    ("the artifact is named", 'not in body["artifacts"]:\n            return self._say("not-in-release")', 'not in body["artifacts"]:\n            pass'),
    ("a counter-sign's order", '_ascending([utf16(a["name"]) for a in b["artifacts"]], "the artifacts")', "pass"),
    # part B
    ("a succession's garden", 'if body["garden"] != self._certificate["certificate"]["garden"]:\n            return refused', "if False:\n            return refused"),
    ("the ledger decides", "if not fits or (old[", "if not fits and (old["),
    ("planned, and not revoked by then", 'moment(old["since"]) > moment(body["issued"])', "True"),
    ("after a revoke, revoked", 'fits = old["status"] == "revoked"', "fits = True"),
    ("the old key signs", 'if s is None or s["fp"] != old["fp"]:', "if s is None:"),
    ("the old key's signature holds", 'if not holds(old["pk"], s["sig"], message):', "if False:"),
    ("the certifier's role", 'if certifier is None or certifier["role"] != (', "if certifier is None or None == ("),
    ("the certifier's signature holds", 'if not holds(certifier["pk"], s["sig"], message):', "if False:"),
    ("the certifier's standing", "if not self._vouches(certifier, message, frozen, proof):", "if False:"),
    ("after a revoke no old signature", 'if b["form"] == "planned" else ("certifier",)', 'if b["form"] == "planned" else ("old", "certifier")'),
    ("an anchor's digest", "if digest != named:", "if False:"),
    ("an anchor's set", 'if d["set"] != named:', "if False:"),
    ("two authorities", 'len(d["rfc3161"]) >= 2', 'len(d["rfc3161"]) >= 1'),
    ("something after the digest", "len(ots) > len(_OTS) + 32", "len(ots) >= len(_OTS) + 32"),
    ("a token's chain", 'and t["chain"] and all(', "and all("),
    # the test garden, and no ledger
    ("the test garden in production", "if not self._test and FIXTURE_GARDEN in gardens:", "if False:"),
    ("the test garden's anchor in production", 'if mode != "test" and _garden_in(', "if False and _garden_in("),
    ("only `test` is a test", 'mode == "test"\n', 'mode != "production"\n'),
    ("production unless said", 'mode: str = "production", pins_at', 'mode: str = "test", pins_at'),
    ("a ledger is not left out", "        if certificate is None and ledger is None:\n            certificate, ledger = seen\n", ""),
    ("nor beside a certificate alone", "if self._stop is None and self._ledger is None and", "if False and"),
    ("no ledger is a named error", "        if self._ledger is None:\n            raise NoLedger", "        if False:\n            raise NoLedger"),
    # the rulings after the freeze
    ("the ledger's garden", 'if body["garden"] != certificate["garden"] or', "if"),
    ("the set's garden", 'if body["garden"] != self._certificate["certificate"]["garden"] or', "if"),
    ("the counter-sign's garden", 'if body["garden"] != self._certificate["certificate"]["garden"]:\n            return missing', "if False:\n            return missing"),
    ("pins by today's clock", "moment(pins_at or at)", "moment(at)"),
    ("a bonded key confirms nothing", 'or key.get("bond"):\n            return False', "or False:\n            return False"),
    # the rulings R5 to R20, by their numbers
    ("R5: 2^53 itself", "if abs(v) >= 2 ** 53:", "if abs(v) > 2 ** 53:"),
    ("R5: the low end", "if abs(v) >= 2 ** 53:", "if v >= 2 ** 53:"),
    ("R6: a set beside a seal", "        stop = self._asked()\n        if stop:\n            return stop\n        self._under_ledger()\n        if file_hash", '        stop = self._asked(_garden_in(frozen, "set"))\n        if stop:\n            return stop\n        self._under_ledger()\n        if file_hash'),
    ("R6: a set beside a statement", "        stop = self._asked()\n        if stop:\n            return stop\n        self._under_ledger()\n        fp =", '        stop = self._asked(_garden_in(frozen, "set"))\n        if stop:\n            return stop\n        self._under_ledger()\n        fp ='),
    ("R6: a set beside a succession", 'self._asked(_garden_in(succession, "succession"))', 'self._asked(_garden_in(succession, "succession"), _garden_in(frozen, "set"))'),
    ("R6: a succession itself", 'self._asked(_garden_in(succession, "succession"))', "self._asked()"),
    ("R6: a counter-sign itself", 'self._asked(_garden_in(countersign, "statement"))', "self._asked()"),
    ("R7: only an open seal", 'seal.get("file-hash") if isinstance(seal.get("open"), dict) else None', 'seal.get("file-hash")'),
    ("R7: a file hash is needed", "if file_hash is None or file_hash !=", "if file_hash !="),
    ("R7: the bytes are asked for a seal", "return self._sealed(seal, hashlib.blake2b(file, digest_size=64).hexdigest(), frozen", 'return self._sealed(seal, seal.get("file-hash"), frozen'),
    ("R8: its own successor", ' and e["successor"] != e["fp"])', ")"),
    ("R9: at least one signer", 'isinstance(b["signers"], list) and b["signers"] and', 'isinstance(b["signers"], list) and'),
    ("R9: a window backwards", '_need(moment(b["window"]["from"]) <= moment(b["window"]["until"]),', "_need(True,"),
    ("R9: a window of one second", 'moment(b["window"]["from"]) <= moment', 'moment(b["window"]["from"]) < moment'),
    ("R10: at least one artifact", 'isinstance(b["artifacts"], list) and b["artifacts"],', 'isinstance(b["artifacts"], list),'),
    ("R10: an artifact's name", '_need(_text(a["name"]) and', "_need("),
    ("R11: a pin's dates", '    _span(b["issued"], b["expires"], PIN_DAYS, "a pin")\n', ""),
    ("R12: an authority's name", '_need(_text(t["authority"]) and', "_need("),
    ("R13: the index is below the size", '0 <= p["index"] < p["size"]', '0 <= p["index"] <= p["size"]'),
    ("R13: a leaf's signer", '_need(_hex(leaf["signer"], 32) and', "_need("),
    ("R13: a leaf's window", 'isinstance(leaf["window"], bool)', "True"),
    ("R13: a statement's hash", '        _need(_hex(leaf["statement"], 64), "a statement\'s leaf")\n', ""),
    ("R14: the person's before the missing root's", '        person = self._office(self._certificate, "person")\n        self._signed_by(d, body, "person", person)\n', '        if body["previous"] is None and not by_root:\n            raise _Refused("garden-root-signature")\n        person = self._office(self._certificate, "person")\n        self._signed_by(d, body, "person", person)\n'),
    ("R15: a refused certificate answers nothing", "        if self._stop:\n            return self._stopped()                   # before the answer is even opened\n", ""),
    ("R15: no bytes are a certificate too", "(at, certificate, seen[0], mode, pins_at)", "(at, certificate or seen[0], seen[0], mode, pins_at)"),
    ("R16: the held certificate, for an answer", "certificate, None, (seen, None), mode", "certificate, None, (None, None), mode"),
    ("R17: no verdict without a ledger", "        if self._ledger is None:\n            raise NoLedger", "        if self._certificate is None:\n            raise NoLedger"),
    ("R18: an answer asks no ledger", "return Verifier(self._pins, at, certificate, None, (seen, None), mode, pins_at)._answer(", "return self._answer("),
    ("R19: inner keys sorted", 'message = canonical({k: x for k, x in answer.items() if k != "response_sig"}).encode("utf-8")', 'message = json.dumps({k: answer[k] for k in sorted(answer) if k != "response_sig"}, ensure_ascii=False, separators=(",", ":")).encode("utf-8")'),
    ("R20: the held ledger under a newer certificate", "if self._stop is None and self._ledger is None and", "if False and"),
    ("R21: the held certificate does not step in", '                    raise _Refused("no-certificate")', '                    certificate = seen[0]\n                    pin = self._check_certificate(certificate)'),
    ("R22: a counter-sign and a certificate alone", "        self._under_ledger()        # a good certificate", "        if self._ledger is None:\n            return dict(self._say(\"not-required\"), pin=None)\n        # a good certificate"),
    ("R22: not required with neither document", "if self._certificate is None:\n            return self._say(", "if False:\n            return self._say("),
    ("R23: the paper's own garden before the documents", "self._production(*gardens, ", "self._production(*(() if self._stop else gardens), "),
    ("R23: its verdict names no pin", "return dict(self._say(r.verdict), pin=None)", "return self._say(r.verdict)"),
    ("a shipped ledger is no newer than the one in force", 'and then._ledger["ledger"]["seq"] <= self._ledger["ledger"]["seq"]', ""),
    ("the documents: a held ledger without the person's signature", "            if its_person is None:", "            if False:"),
    ("the documents: their word stays", "return dict(self._on_the_documents) if self._on_the_documents else None",
     'return self._stopped() if self._stop else self._say("ledger-accepted") if self._ledger is not None else self._say("certificate-accepted") if self._certificate is not None else None'),
    ("R29: a malformed set is another set", "        named = None                     #", '        return say("anchor-refused", "malformed")                     #'),
    ("R23: loose bytes name no garden", "        return parse(data)[body]", '        return json.loads(bytes(data).decode("utf-8"))[body]'),
    ("R25: the pin is not asked", 'self._production(_garden_in(certificate, "certificate"), ', 'self._production((pins.get("release") or {}).get("garden"), _garden_in(certificate, "certificate"), '),
    ("R25: nor a held pair that is compared with", 'self._production(_garden_in(certificate, "certificate"), ', 'self._production(_garden_in(seen[0], "certificate"), _garden_in(certificate, "certificate"), '),
    ("R25: a held ledger that stands in", ', _garden_in(self._seen_ledger_bytes, "ledger") if self._stands_in else None)', ")"),
    ("R25: only when none was handed over", ' if self._stands_in else None)', ")"),
    ("R2: a shipped document on its own day", 'then = Verifier(self._pins, body["issued"], shipped[0]', 'then = Verifier(self._pins, self._pins_now.strftime("%Y-%m-%dT%H:%M:%SZ"), shipped[0]'),
    ("R26: no 1.0", 'parse_float=_no_float, parse_constant=_no_float, parse_int=_whole,', 'parse_constant=_no_float, parse_float=lambda t: int(float(t)), parse_int=_whole,'),
    ("R26: no -0", 'text == "-0" or len', "len"),
    ("R26: each key once", "if len(d) != len(pairs):", "if False:"),
    ("R26: a lone surrogate, and 2^53", "        canonical(value)                                          #", "        #"),
    ("R40: a seal's signer to the letter", 'if seal.get("signer") != entry["holder"]:', 'import unicodedata\n        if unicodedata.normalize("NFC", seal.get("signer")) != unicodedata.normalize("NFC", entry["holder"]):'),
    ("R40: a later ledger's holder to the letter", '(n["holder"], n["role"]) != (o["holder"], o["role"])', '(ascii(n["holder"]).replace("e\\\\u0301", "\\\\xe9"), n["role"]) != (ascii(o["holder"]).replace("e\\\\u0301", "\\\\xe9"), o["role"])'),
    ("R41: plain digits in an escape", 'if "\\\\" in _ESCAPE.sub("", text):', "if False:"),
    ("R41: plain digits in a number", " or not text.isascii()", ""),
    ("R42: a missing field is a missing signature", 'd.get("signature") is None', 'd.get("signature", d) is None'),
    ("R42: only a missing one is", 'd.get("signature") is None', 'not d.get("signature")'),
    ("R27: strict UTF-8", '_ascii_digits(bytes(data).decode("utf-8"))', '_ascii_digits(bytes(data).decode("utf-8", "replace"))'),
    ("R27: no byte order mark", '_ascii_digits(bytes(data).decode("utf-8"))', '_ascii_digits(bytes(data).decode("utf-8-sig"))'),
    ("R27: an answer is an object", "    if not isinstance(value, dict):\n        raise NotCanonical", "    if False:\n        raise NotCanonical"),
    ("R27: the certificate before the bytes", "            return self._stopped()                   # before the answer is even opened\n", "            if isinstance(answer, bytes):\n                try:\n                    parse_answer(answer)\n                except NotCanonical:\n                    return self._say(\"answer-refused\", reason=\"verifier-key\")\n            return self._stopped()\n"),
    ("a good seal asks for no counter-sign", '            return self._say("ok")\n        revoked', '            self.countersign(None, {"name": "x", "sha256": "0" * 64})\n            return self._say("ok")\n        revoked'),
    # the words
    ("the added sentence", 'text += f" {_MARKED}" if v["window"] else ""', "pass"),
    ("a marked, confirmed seal keeps its warning", '        elif v["window"]:\n', "        elif False:\n"),
]


def run(source: str) -> tuple[int, str]:
    with tempfile.TemporaryDirectory(prefix="key-ledger-mutant-") as d:
        path = Path(d) / "key_ledger.py"
        path.write_text(source, "utf-8")
        r = subprocess.run([sys.executable, "-B", str(TEST), "--quiet", "--first", "--module", str(path)],
                           capture_output=True, text=True, timeout=300)
        return r.returncode, r.stdout + r.stderr


ap = argparse.ArgumentParser()
ap.add_argument("--only", default="", help="only the mutants whose name holds this text")
ap.add_argument("--jobs", type=int, default=max(2, (os.cpu_count() or 2) // 3), help="how many at a time")
A = ap.parse_args()
only = A.only

code, out = run(SOURCE)
if code != 0:
    sys.exit(f"the unchanged verifier does not pass, so no mutant means anything:\n{out[-2000:]}")


def judge(m) -> tuple[str, str]:
    name, old, new = m
    if SOURCE.count(old) != 1:
        return name, f"NOT APPLIED ({SOURCE.count(old)} places)"
    code, out = run(SOURCE.replace(old, new))
    # Caught means that the test ran to its end and said so. A mutant that breaks the test's own run proves nothing.
    return name, "caught" if code == 1 and "FAILED:" in out else "SURVIVED" if code == 0 else f"BROKE THE RUN: {out[-300:]}"


chosen = [m for m in M if only in m[0]]
with ThreadPoolExecutor(A.jobs) as pool:
    results = list(pool.map(judge, chosen))
bad = [(n, r) for n, r in results if r != "caught"]
for n, r in bad:
    print(f"  {r}  {n}")
print(f"{len(results) - len(bad)} of {len(results)} mutants caught")
sys.exit(1 if bad or not results else 0)
