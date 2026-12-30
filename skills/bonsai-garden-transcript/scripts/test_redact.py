#!/usr/bin/env python3
# ---
# id: 01M9YX9K68AV5KPV3PCF7S1CEC
# title: test_redact.py — redact.py watched to fail, layer by layer
# type: script
# tended-by: baisai
# created: 2026-12-16
# updated: 2026-12-30
# copyright: © 2026 Bonsai Garden · bon-sai.garden
# ---
"""
Tests for redact.py. Rules of the house, applied:

  - Every planted fake is assembled at run time from parts, fresh per run (secrets.*). No literal
    that a scanner matches sits in this file, so the gate does not flag its own tests. Never a real
    credential, never one read from the keychain, a .env or the process environment.
  - A guard is not trusted until it has been watched to fail: every layer has a MUTANT (the layer
    switched off) and the named test must fail under it.
  - Isolation: HOME and the state dir are a temp tree; the test refuses to run if either resolves
    under the real home. It never runs `security`, never reads ~/.claude, never signs.
  - Canary: after everything, every file the test wrote and every captured stream is searched for
    every planted value (raw, JSON-escaped, URL-encoded).

Run:  python3 test_redact.py
"""

from __future__ import annotations

import hashlib
import importlib.util
import json
import os
import re
import secrets
import shutil
import string
import subprocess
import sys
import tempfile
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
REAL_HOME = Path(os.path.expanduser("~")).resolve()
TMP = Path(tempfile.mkdtemp(prefix="redact-test-")).resolve()
assert not str(TMP).startswith(str(REAL_HOME) + os.sep + ".bonsai-garden"), "isolation"
os.environ["HOME"] = str(TMP / "home")
os.environ["BONSAI_STATE_DIR"] = str(TMP / "state")
(TMP / "home").mkdir()
assert not str(Path(os.environ["BONSAI_STATE_DIR"]).resolve()).startswith(str(REAL_HOME / ".bonsai-garden")), "isolation"

# a planted copy of the scripts dir: rules + a hash-only sidecar, so the gates run offline and a
# mutant of the rules never touches the real table
PLANT = TMP / "plant"
PLANT.mkdir()
for n in ("redact.py", "redaction-rules.json", "credential-tripwire.py"):
    shutil.copy(HERE / n, PLANT / n)


def seal_hash_only(d: Path):
    data = (d / "redaction-rules.json").read_bytes()
    (d / ".redaction-rules.json.bonsaisig").write_text(
        json.dumps({"format": "bonsaisig/2", "file-hash": hashlib.blake2b(data, digest_size=64).hexdigest()})
    )


seal_hash_only(PLANT)
spec = importlib.util.spec_from_file_location("redact_under_test", PLANT / "redact.py")
R = importlib.util.module_from_spec(spec)
spec.loader.exec_module(R)

ALNUM = string.ascii_letters + string.digits
UP = string.ascii_uppercase + string.digits
PLANTED: list[str] = []


def fake(n: int, alpha: str = ALNUM) -> str:
    v = "".join(secrets.choice(alpha) for _ in range(n))
    PLANTED.append(v)
    return v


def fake_ghp() -> str:
    return "gh" + "p_" + fake(36)


def fake_aws() -> str:
    return "AK" + "IA" + fake(16, UP)


def fake_sk() -> str:
    return "sk-" + "ant-" + fake(48, ALNUM + "_-")


def fake_pem(escaped=False) -> str:
    body = fake(160, ALNUM + "+/")
    nl = "\\n" if escaped else "\n"
    return "-----BEGIN " + "PRIVATE KEY-----" + nl + body + nl + "-----END " + "PRIVATE KEY-----"


def rec(role: str, content) -> str:
    return json.dumps({"type": role, "message": {"role": role, "content": content}}, ensure_ascii=False)


def use(i: str, cmd: str, name="Bash", key="command") -> str:
    return rec("assistant", [{"type": "tool_use", "id": i, "name": name, "input": {key: cmd}}])


def result(i: str, text: str) -> str:
    return json.dumps(
        {"type": "user", "message": {"role": "user", "content": [{"type": "tool_result", "tool_use_id": i, "content": text}]}, "toolUseResult": {"stdout": text}}
    )


KEY = b"k" * 32
RULES = R.load_rules(PLANT / "redaction-rules.json")
R_PRE_C0 = RULES.pre_c[0]


def run(lines: list[str]):
    data = ("\n".join(lines) + "\n").encode()
    out, rep = R.redact_jsonl(data, RULES, KEY)
    return out.decode(), rep


def must_not_contain(out: str, *vals: str):
    for v in vals:
        assert v not in out, "a planted value survived"
        assert json.dumps(v)[1:-1] not in out


# ── the tests, one per layer (each has a mutant below) ───────────────────────


def t_A_header_in_escaped_json():
    tok = fake(40)
    out, rep = run([use("t1", f"curl -s -H 'Authorization: Bearer {tok}' http://127.0.0.1:9/where"),
                    use("t2", f'curl -H "Authorization: Bearer {fake(36)}" http://127.0.0.1:9/')])
    must_not_contain(out, *PLANTED[-2:])
    assert "Authorization: Bearer [REDACTED:header:" in out
    assert rep["counts_by_kind"].get("header", 0) >= 2
    for ln in out.strip().split("\n"):
        json.loads(ln)


def t_A_cookie_userinfo_query():
    c, p, q = fake(30), fake(24), fake(32)
    out, _ = run([rec("user", f"Cookie: sid={c}"), rec("user", f"see https://me:{p}@host.example/x"), rec("user", f"open https://host.example/x?code={q}")])
    must_not_contain(out, c, p, q)


def t_B_named_and_flags():
    w = secrets.token_hex(20)
    PLANTED.append(w)
    s2, s3, s4 = fake(30), fake(30), fake(30)
    out, _ = run([use("b", f"WHERE_TOKEN={w} ./go --token {s2} --api-key={s3}"),
                  rec("assistant", f'config {{"client_secret": "{s4}", "max_tokens": 4096}}')])
    must_not_contain(out, w, s2, s3, s4)
    assert "4096" in out and "WHERE_TOKEN=[REDACTED:assign:" in out


def t_C_prefixes_and_pem():
    g, a, k = fake_ghp(), fake_aws(), fake_sk()
    pem = fake_pem(escaped=False)
    pem2 = fake_pem(escaped=False)
    trunc = "-----BEGIN " + "PRIVATE KEY-----\n" + fake(80, ALNUM + "+/")
    out, _ = run([rec("user", f"here {g} and {a} and {k}"), rec("assistant", pem), rec("assistant", pem2.replace("-----END " + "PRIVATE KEY-----", "")),
                  rec("user", trunc)])
    must_not_contain(out, g, a, k, *PLANTED[-5:])


def t_D_command_results_and_read():
    plain = fake(30) + " plain words that no other layer would catch " + fake(12)
    other = fake(20) + " more plain words"
    out, _ = run([use("d1", "cd /x && cat .env"), result("d1", plain),
                  use("d2", "/Users/me/proj/.env", name="Read", key="file_path"), result("d2", other),
                  use("d3", "security find-generic-password -s x -w"), result("d3", "zz" + fake(10)),
                  use("d4", "ls"), result("d4", "visible listing")])
    must_not_contain(out, *PLANTED[-4:])
    assert "[REDACTED:cmd-output:cat:" in out and "visible listing" in out


def t_F_entropy_in_command_only():
    tok = fake(40, ALNUM + "_-")
    out, _ = run([use("f", f"curl -H 'X-Custom-Thing: {tok}' https://example.invalid/")])
    must_not_contain(out, tok)
    prose = fake(40, ALNUM + "_-")
    out2, _ = run([rec("assistant", f"the word {prose} is just prose, no command around it")])
    assert prose in out2  # F never runs over free text (the false-positive factory)


def t_walk_decodes_strings():
    tok = fake(40)
    inner = json.dumps({"headers": {"Authorization": "Bearer " + tok}})
    out, _ = run([rec("user", [{"type": "tool_result", "tool_use_id": "x", "content": inner}])])
    must_not_contain(out, tok)


def _letters(n: int) -> str:
    return "".join(secrets.choice(string.ascii_lowercase) for _ in range(n))


def t_led_values():
    """A value its label leads, with no shape of its own (2026-12-23): an app password (letters only, joined or spaced in
    fours) and a hex token after a credential word. Each is masked; the tripwire sees each raw and none after masking;
    a commit hash, a fingerprint and four-letter prose after "password" stay as they are."""
    h, h2 = secrets.token_hex(20), secrets.token_hex(20)
    sp = " ".join(_letters(4) for _ in range(4))
    jo = _letters(16)
    sp2 = " ".join(_letters(4) for _ in range(4))   # "app password" then the groups, no marker (1.2.3)
    PLANTED.extend([h, sp, jo, sp2])
    raw = [rec("user", f"Strava token {h} works"), rec("assistant", f"App password: {sp}"), rec("user", f"| Gmail app password | {sp} |"),
           rec("assistant", f"Gmail password for x@y.example: {jo}"), rec("user", f"app password {sp2}"),
           rec("assistant", f"the **App-Password** `{sp2}`")]
    out, rep = run(raw)
    must_not_contain(out, h, sp, jo, sp2)
    assert rep["counts_by_kind"].get("credhex", 0) >= 1 and rep["counts_by_kind"].get("apppw", 0) >= 4, "the led kinds are not counted"
    spec2 = importlib.util.spec_from_file_location("tw_led", PLANT / "credential-tripwire.py")
    T = importlib.util.module_from_spec(spec2)
    spec2.loader.exec_module(T)
    assert {k for _, k in T.trip_jsonl(("\n".join(raw) + "\n").encode())} >= {"apppw", "credhex"}, "the tripwire misses a raw led value"
    assert T.trip_jsonl(out.encode()) == [], "the tripwire trips on masked led values"
    bare = rec("user", f"app password {sp2}") + "\n"   # no marker: the label names the shape (1.2.3)
    assert "apppw" in {k for _, k in T.trip_jsonl(bare.encode())}, "the tripwire misses an app password with no marker"
    keep = [f"commit {h2}", f"the token sha {h2}", f"secret key fingerprint {h2[:32]}", "the password like this that will help", "my password must have some more", "the app password page loads fast"]
    out2, _ = run([rec("user", k) for k in keep])
    for k in keep:
        assert json.dumps(k)[1:-1] in out2, "a led-value false positive"


def t_assign_password_letters():
    """A password word's value of 12 or more letters counts with no digit; the same line without that rule leaks it."""
    v = _letters(1).upper() + _letters(12)
    PLANTED.append(v)
    out, _ = run([rec("user", f"password: {v}")])
    must_not_contain(out, v)
    src = (PLANT / "redact.py").read_text()
    cut = ' \\\n                and not (len(v) >= 12 and re.search(r"(?i)passw|passphrase|kennwort|pwd", name))'
    assert src.count(cut) == 1, "the source mutant's anchor moved"
    mpath = TMP / "mutant-assign" / "redact.py"
    mpath.parent.mkdir(exist_ok=True)
    mpath.write_text(src.replace(cut, ""))
    spec3 = importlib.util.spec_from_file_location("redact_mut", mpath)
    M = importlib.util.module_from_spec(spec3)
    spec3.loader.exec_module(M)
    M.Redactor._led = lambda self, s: s  # the led step would mask it too: this mutant tests the assignment rule alone
    leaked = v in M.Redactor(RULES, KEY).text(f"password: {v}")
    mpath.unlink()
    assert leaked, "mutant: removing the letters rule did not let the value through (a dead rule)"


def t_led_password_markdown():
    """A password word's value in Markdown (2026-12-23, Triu's find): bold label with the colon inside or outside, a table
    cell, backticks, mixed case with symbols. Masked whole; the tripwire sees each raw (and is watched to fail without its
    rule); a plain word, a reference and code after the label stay."""
    al = string.ascii_letters + string.digits + "!#%&+/=?@^_~.-"
    v = "".join(secrets.choice(al) for _ in range(40)) + "7"
    PLANTED.append(v)
    forms = ["- **password:** {}", "**password**: {}", "| password | {} |", "password: `{}`", "| **Password** | `{}` |"]
    raw = [rec("user", f.format(v)) for f in forms]
    out, rep = run(raw)
    must_not_contain(out, v, v[4:-4])
    assert rep["counts_by_kind"].get("pwval", 0) >= 4, "the Markdown forms are not counted as pwval"
    spec2 = importlib.util.spec_from_file_location("tw_md", PLANT / "credential-tripwire.py")
    T = importlib.util.module_from_spec(spec2)
    spec2.loader.exec_module(T)
    assert len({i for i, k in T.trip_jsonl(("\n".join(raw) + "\n").encode()) if k == "pwmd"}) == len(forms), "the tripwire misses a Markdown form"
    assert T.trip_jsonl(out.encode()) == [], "the tripwire trips on masked Markdown forms"
    src = (PLANT / "credential-tripwire.py").read_text()
    lines = [ln for ln in src.split("\n") if not ln.lstrip().startswith('("pwmd"')]
    assert len(lines) == len(src.split("\n")) - 1, "the tripwire mutant's anchor moved"
    mpath = TMP / "mutant-pwmd" / "tw.py"
    mpath.parent.mkdir(exist_ok=True)
    mpath.write_text("\n".join(lines))
    spec3 = importlib.util.spec_from_file_location("tw_mut", mpath)
    M = importlib.util.module_from_spec(spec3)
    spec3.loader.exec_module(M)
    assert M.trip_text(forms[0].format(v)) == [], "mutant: the tripwire still sees the bold form without its rule (a dead rule)"
    keep = ["| password | required |", "**password:** see the vault", "password: `$GMAIL_PASSWORD`", "| password | `getpass()` |",
            '**password:** os.environ["PW_2024_KEY"]', "| password | self.config.pw1234 |"]
    out2, _ = run([rec("user", k) for k in keep])
    for k in keep:
        assert json.dumps(k)[1:-1] in out2, "a Markdown false positive"
    assert T.trip_jsonl(out2.encode()) == [], "the tripwire trips on what the masker rightly keeps"


PW_FORMS = ["- **password:** {}", "**password**: {}", "| password | {} |", "password: `{}`", '> **Password:** "{}"', "- [password]: {}",
            "* _password_: {}", "## Password: {}"]


def _pw_values() -> dict:
    sym = "!#%&+/=?@^_~.-"
    return {"upper+digit": "".join(secrets.choice(string.ascii_uppercase + string.digits) for _ in range(20)) + "9",
            "lower+digit": "".join(secrets.choice(string.ascii_lowercase + string.digits) for _ in range(20)) + "9",
            "mixed": "".join(secrets.choice(string.ascii_letters) for _ in range(20)),
            "symbols": "".join(secrets.choice(string.ascii_letters + string.digits + sym) for _ in range(30)) + "3",
            "upper letters": "".join(secrets.choice(string.ascii_uppercase) for _ in range(13))}


def t_led_matrix():
    """Every Markdown or quoting form of a password label, by every value class (Mori-shin's musts, 23 Dec): masked whole."""
    vals = _pw_values()
    PLANTED.extend(vals.values())
    raw = [rec("user", f.format(v)) for v in vals.values() for f in PW_FORMS]
    out, _ = run(raw)
    must_not_contain(out, *vals.values(), *[v[2:-2] for v in vals.values()])


def t_led_normaliser_mutant():
    """The gap's normaliser is what carries the quoted and bracketed forms: narrowed to the first fix's marks, they leak."""
    orig = R._LED_PWGAP
    R._LED_PWGAP = R.re.compile(r"[\s*_`|:=]*")
    try:
        v = _pw_values()["symbols"]
        PLANTED.append(v)
        out, _ = run([rec("user", '> **Password:** "{}"'.format(v)), rec("user", "- [password]: {}".format(v))])
    finally:
        R._LED_PWGAP = orig
    assert v in out, "mutant: the narrowed gap still masks the quoted and bracketed forms (a dead normaliser)"


def t_tripwire_reports_coverage():
    """A scan that finds nothing says what it covered; an empty scan is not covered. The label-free check flags a bare
    token near a credential word, by line number only, and not a commit hash."""
    spec2 = importlib.util.spec_from_file_location("tw_cov", PLANT / "credential-tripwire.py")
    T = importlib.util.module_from_spec(spec2)
    spec2.loader.exec_module(T)
    empty = T.report_jsonl(b"")
    assert empty["covered"] is False and empty["lines"] == 0, "an empty scan reads as covered"
    bare = "".join(secrets.choice(string.ascii_letters + string.digits + "-_") for _ in range(31)) + "7Q"
    PLANTED.append(bare)
    raw = ("\n".join([rec("user", "the Strava token is in the next line"), rec("user", f"see:\n| Strava | {bare} |\nmy token"),
                      rec("user", f"commit {secrets.token_hex(20)}")]) + "\n").encode()
    rep = T.report_jsonl(raw)
    assert rep["covered"] and rep["lines"] == 3 and rep["strings"] >= 3, "the scan does not say what it covered"
    assert {"apppw", "credhex", "pwmd", "assign"} <= set(rep["rules"]), "the report does not name the rules it knows"
    assert rep["near_credential_word"] == [2], f"the label-free check flagged {rep['near_credential_word']}, wanted [2]"
    assert bare not in json.dumps(rep), "the report carries a value"
    src = (PLANT / "credential-tripwire.py").read_text()
    assert src.count('"covered": lines > 0') == 1, "the coverage mutant's anchor moved"
    mpath = TMP / "mutant-cov" / "tw.py"
    mpath.parent.mkdir(exist_ok=True)
    mpath.write_text(src.replace('"covered": lines > 0', '"covered": True'))
    spec3 = importlib.util.spec_from_file_location("tw_cov_mut", mpath)
    M = importlib.util.module_from_spec(spec3)
    spec3.loader.exec_module(M)
    assert M.report_jsonl(b"")["covered"] is True, "mutant: a scan of nothing still reads as not covered (a dead check)"


def t_led_plain_word_explicit():
    """After a password label and an explicit ":" or "=", any value of 6 or more is masked, a plain lowercase word, six
    digits and camelCase included (Mori-shin, 23 Dec); a placeholder, a reference or code stays. The tripwire sees a raw
    lowercase word of 8 or more, and nothing after masking."""
    w = _letters(8)
    vals = [w, _letters(6), "".join(secrets.choice(string.digits) for _ in range(6)), _letters(5) + _letters(1).upper() + _letters(5)]
    PLANTED.extend([w, vals[3]])  # the six-character ones are checked in the output below, not by the file canary: six
                                  # random digits or letters turn up by chance in what other tests write (timestamps)
    forms = ["password: {}", "**password:** {}", "- **password**: {}", 'password = "{}"', "Passwort: {}", "password: `{}`"]
    raw = [rec("user", f.format(v)) for v in vals for f in forms]
    out, _ = run(raw)
    must_not_contain(out, *vals)
    spec2 = importlib.util.spec_from_file_location("tw_word", PLANT / "credential-tripwire.py")
    T = importlib.util.module_from_spec(spec2)
    spec2.loader.exec_module(T)
    assert "pwword" in T.trip_text(f"password: {w}"), "the tripwire misses a raw lowercase password"
    assert T.trip_jsonl(out.encode()) == [], "the tripwire trips on masked plain words"
    d = lambda n: "".join(secrets.choice(string.digits) for _ in range(n))
    shaped = ["my-dog-" + _letters(3), "your-name-" + d(4), "my_cat_" + _letters(6), "example" + d(1), "placeholder" + _letters(1),
              "my-pass" + d(4), "my-key-" + d(4), "my-secret" + d(1), "your-token" + d(2), "example-password" + d(3)]
    PLANTED.extend(shaped)
    out3, _ = run([rec("user", f"password: {v}") for v in shaped])
    must_not_contain(out3, *shaped)
    keep = ["password: required", "password: none", "password: optional", "password: ********", "password: `$GMAIL_PASSWORD`",
            "password: <in the vault>", "password: your-password", "password: your-password-here", "password: my_api_key",
            "password: example", "password: placeholder_token", "password: your-api-key-value", "password: your-password-goes-here", "password: getPasswordFromKeychain", "password = getpass()",
            'password: os.environ["PW"]', "the password policy: rotate yearly"]
    out2, _ = run([rec("user", k) for k in keep])
    for k in keep:
        assert json.dumps(k)[1:-1] in out2, "a placeholder or code after the label was masked"
    assert T.trip_jsonl(out2.encode()) == [], "the tripwire trips on what the masker rightly keeps"


def t_known_misses():
    """Gaps a reader must know about, recorded so a change to them is seen (Mori-shin, 23 Dec: a known gap in a trust
    control is written down). If one of these starts to be masked, update this test and the changelog together. These
    values are expected to survive, so they are not in PLANTED: the canary is for what must be masked."""
    word, hx = _letters(9), secrets.token_hex(20)
    out, _ = run([rec("user", f"| password | {word} |"), rec("user", f"| Strava | {hx} |")])
    assert word in out, "known miss closed: a plain word in a table cell with no ':' is now masked; update the record"
    assert hx in out, "known miss closed: a bare hex token with no label is now masked; update the record"
    short, dotted, camel = _letters(5), _letters(5) + "." + _letters(5), "from" + _letters(1).upper() + _letters(6)
    out2, _ = run([rec("user", f"password: {short}"), rec("user", f"password: {dotted}"), rec("user", f"password: {camel}"),
                   rec("user", "password: example")])
    assert short in out2, "known miss closed: a value under 6 after an explicit marker is now masked; update the record"
    assert dotted in out2 and camel in out2, "known miss closed: a dotted name, or a get/from-style name with no digit, is now masked; update the record"
    assert "password: example" in out2, "known miss closed: a password that is a placeholder word itself is now masked; update the record"
    # the tripwire's alone (1.2.3, Mori-shin's read): a passphrase of capitalised words, dots and a final digit looks like
    # self.config.pw1234 to its dotted-reference guard, so the backstop skips it; the redactor masks it. A gap in the
    # second check, not a leak, written down so nobody believes the tripwire covers it.
    pp = ".".join(_letters(1).upper() + _letters(5) for _ in range(3)) + "1"
    sp3 = importlib.util.spec_from_file_location("tw_km", PLANT / "credential-tripwire.py")
    T = importlib.util.module_from_spec(sp3)
    sp3.loader.exec_module(T)
    assert T.trip_text(f"**password:** {pp}") == [], "known tripwire miss closed: a dotted passphrase now trips; update the record"
    out3, _ = run([rec("user", f"**password:** {pp}")])
    assert pp not in out3, "the redactor no longer masks a dotted passphrase: this is now a leak, not a tripwire gap"
    # and the known over-mask (1.2.3, accepted): four four-letter words straight after "app password" are masked as one
    out4, _ = run([rec("user", "app password will work with that")])
    assert "will work with that" not in out4, "known over-mask gone: prose after 'app password' now stays; update the record"


def t_led_fuzz():
    """200 fresh values in each of 8 classes, in each of 10 label forms: none survives (the known misses excepted)."""
    sym = "!#%&+/=?@^_~.-"
    forms = PW_FORMS + ["_password_ = {}", "| **Password** | `{}` |"]
    def ch(a, n):
        return "".join(secrets.choice(a) for _ in range(n))
    lines, vals = [], []
    for _ in range(200):
        for cls, v in (("upd", ch(string.ascii_uppercase + string.digits, 20) + "9"), ("lowd", ch(string.ascii_lowercase + string.digits, 20) + "9"),
                       ("mixed", ch(string.ascii_letters, 20)), ("sym", ch(string.ascii_letters + string.digits + sym, 30) + "3"),
                       ("up13", ch(string.ascii_uppercase, 13)), ("low8", ch(string.ascii_lowercase, 8)), ("low6", ch(string.ascii_lowercase, 6)),
                       ("dig6", ch(string.digits, 6))):
            for f in forms:
                if f.startswith("|") and cls in ("low8", "low6", "dig6"):
                    continue  # t_known_misses: a table cell needs a value that is not a plain word, and 8 or more
                lines.append(rec("user", f.format(v)))
            vals.append(v)
    out, _ = run(lines)
    # a mask's own tag is short hex, so a six-digit value can equal another record's tag by chance (about one run in ten);
    # the count is taken over the text outside the masks, where a surviving value would be (1.2.3)
    bare = re.sub(re.escape(R.PLACEHOLDER) + r"[a-z0-9_]+:[0-9a-f]+\]", "", out)
    survived = sum(1 for v in vals if v in bare)
    assert survived == 0, f"{survived} of {len(vals)} fuzzed values survived"


TESTS_WITH_MUTANT = {
    "A": [t_A_header_in_escaped_json, t_A_cookie_userinfo_query],
    "B": [t_B_named_and_flags],
    "C": [t_C_prefixes_and_pem],
    "D": [t_D_command_results_and_read],
    "F": [t_F_entropy_in_command_only],
    "walk": [t_walk_decodes_strings],
    "led": [t_led_values, t_led_password_markdown, t_led_matrix, t_led_plain_word_explicit, t_led_fuzz],
}

# ── properties ───────────────────────────────────────────────────────────────


def t_tripwire_independent():
    spec2 = importlib.util.spec_from_file_location("tw", PLANT / "credential-tripwire.py")
    T = importlib.util.module_from_spec(spec2)
    spec2.loader.exec_module(T)
    g, tok = fake_ghp(), fake(40)
    raw = ("\n".join([rec("user", f"k {g}"), use("w", f"curl -H 'Authorization: Bearer {tok}' http://x/"),
                      rec("assistant", fake_pem(escaped=True))]) + "\n").encode()
    assert {k for _, k in T.trip_jsonl(raw)} >= {"prefix", "bearer", "pem"}, "the tripwire did not trip on raw secrets"
    out, _ = R.redact_jsonl(raw, RULES, KEY)
    assert T.trip_jsonl(out) == [], "the tripwire trips on redacted output"


def t_idempotent_and_valid():
    g = fake_ghp()
    lines = [use("i", f"curl -H 'Authorization: Bearer {fake(40)}' -u a:{fake(40, ALNUM + '_-')} http://x/?token={fake(20)}"),
             rec("user", f"key {g}"), use("j", "cat .env"), result("j", "stuff " + fake(20))]
    out1, _ = run(lines)
    out2, rep2 = R.redact_jsonl(out1.encode(), RULES, KEY)
    assert out2.decode() == out1, "redact(redact(x)) != redact(x)"
    assert rep2["lines_changed"] == 0
    for ln in out1.strip().split("\n"):
        json.loads(ln)


def t_tags():
    a, b = fake(40), fake(40)
    out, _ = run([use("t", f"X_TOKEN={a}"), use("u", f"X_TOKEN={a} Y_TOKEN={b}")])
    tags = [m for m in __import__("re").findall(r"REDACTED:assign:([0-9a-f]{6})", out)]
    assert len(tags) == 3 and tags[0] == tags[1] and tags[0] != tags[2]
    out3, _ = R.redact_jsonl((use("t", f"X_TOKEN={a}") + "\n").encode(), RULES, b"z" * 32)
    assert tags[0] not in out3.decode(), "tag must depend on the host key"


def t_corpus_survives():
    sidecar = (HERE / ".shape-jsonl.py.bonsaisig")
    parts = [
        "".join(secrets.choice("0123456789ABCDEFGHJKMNPQRSTVWXYZ") for _ in range(26)),
        __import__("uuid").uuid4().hex,
        str(__import__("uuid").uuid4()),
        hashlib.sha256(b"x").hexdigest(),
        "03001aee3fa7a4bd5177ce1e87c73ad3",
        "git commit 94ca191e63a7fa and tree 0ea930b9",
        "/Users/someone/dev/agentic/garden/tools/hooks/claude-code/transcript-capture.py",
        "max_tokens: 8192 and author: Someone and token_count=19000 and tokens=9",
        "export WHERE_TOKEN=$WHERE_TOKEN; Authorization: Bearer ${TOKEN}; password=<your password>",
    ]
    if sidecar.is_file():
        parts.append(sidecar.read_text())
    lines = [rec("assistant", p) for p in parts] + [use("c", "curl -H 'X-Foo: bar' http://127.0.0.1/" + parts[0]), result("c", "ok")]
    data = ("\n".join(lines) + "\n").encode()
    out, rep = R.redact_jsonl(data, RULES, KEY)
    assert out == data, f"false positive: {rep['counts_by_kind']}"


def t_fail_closed():
    bad = TMP / "bad"
    bad.mkdir()
    shutil.copy(HERE / "redaction-rules.json", bad / "redaction-rules.json")
    for case in ("no-sidecar", "wrong-hash", "garbage"):
        if case == "no-sidecar":
            pass
        elif case == "wrong-hash":
            (bad / ".redaction-rules.json.bonsaisig").write_text(json.dumps({"file-hash": "00"}))
        else:
            (bad / "redaction-rules.json").write_text("{not json")
            seal_hash_only(bad)
        try:
            R.load_rules(bad / "redaction-rules.json")
        except R.RedactError:
            continue
        raise AssertionError(f"rule table accepted: {case}")
    try:
        R.load_rules(TMP / "nope" / "redaction-rules.json")
    except R.RedactError:
        pass
    else:
        raise AssertionError("missing table accepted")
    try:
        R.redact_jsonl(b"\xff\xfe\x00bad", RULES, KEY)
    except R.RedactError:
        pass
    else:
        raise AssertionError("non-UTF-8 record accepted")


def t_errors_carry_no_value():
    v = fake(40)
    orig = R.Redactor.text

    def boom(self, s, *a, **k):
        raise ValueError("snippet " + v)

    R.Redactor.text = boom
    try:
        try:
            R.redact_jsonl((rec("user", "hello there friend") + "\n").encode(), RULES, KEY)
        except R.RedactError as e:
            assert v not in str(e) and "ValueError" in str(e)
        else:
            raise AssertionError("a failing redactor did not fail the record")
    finally:
        R.Redactor.text = orig


def t_host_key_modes():
    os.environ["BONSAI_STATE_DIR"] = str(TMP / "state2")
    k = R.host_key()
    assert len(k) == 32 and R.host_key() == k
    f = TMP / "state2" / "redaction-host.key"
    os.chmod(f, 0o644)
    try:
        R.host_key()
    except R.RedactError:
        pass
    else:
        raise AssertionError("a loose host key was accepted")
    os.environ["BONSAI_STATE_DIR"] = str(TMP / "state")


def t_speed():
    line = rec("assistant", "plain prose about a build and a test run " * 40)
    cmd = use("s", "git log --oneline | head -20 && ls -la /Users/x/dev")
    big = ("\n".join([line, cmd] * 15000) + "\n").encode()
    t = time.time()
    R.redact_jsonl(big, RULES, KEY)
    dt = time.time() - t
    mb = len(big) / 1e6
    print(f"   speed: {mb:.0f} MB in {dt:.1f}s ({mb / max(dt, 1e-9):.1f} MB/s)")
    assert dt < 60, "redaction is the new bottleneck"


def t_led_placeholder_linear():
    for p in ("your-password", "my_api_key", "your_db_admin-password-here", "my-x_y-token", "example", "placeholder_value", "example-pw_db_key"):
        assert R._LED_PW_PLACEHOLDER.fullmatch(p), f"a placeholder is no longer read as one: {p}"
    for p in ("your-password99", "your--password", "my-_key", "example_abc", "example__secret"):
        assert not R._LED_PW_PLACEHOLDER.fullmatch(p), f"read as a placeholder: {p}"
    for head in ("your_", "my-", "example_"):
        for unit in ("a__", "a_-", "_"):
            _, dt = bounded(5, R._LED_PW_PLACEHOLDER.fullmatch, head + unit * 5000 + "!")
            assert dt < 1, f"took {dt:.1f}s"


# ── bounded time: a planted input that hung the sweep must finish (2026-12-19) ──


class _Hang(Exception):
    pass


def bounded(seconds, fn, *a, **k):
    """Run fn under a wall clock of our own, so a regression fails the test instead of hanging it."""
    import signal

    def h(*_):
        raise _Hang()

    old = signal.signal(signal.SIGALRM, h)
    signal.alarm(seconds)
    t = time.time()
    try:
        return fn(*a, **k), time.time() - t
    except _Hang:
        raise AssertionError(f"did not finish in {seconds}s (a regex backtracks)") from None
    finally:
        signal.alarm(0)
        signal.signal(signal.SIGALRM, old)


def _blob(n):
    # a long base64-looking run with many 'n' and '/' in it, no whitespace, no END marker
    return "".join(secrets.choice("abcdefghijklmnopqrstuvwxyzn" * 3 + "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+/=") for _ in range(n))


def t_bounded_pem_tail_split_blocks():
    # a list of text blocks (a diff's lines) where one block is a long opaque run, and a layer C prefix sits in another
    blob = _blob(12000)
    content = [{"type": "text", "text": "x " + R_PRE_C0 + " y"}, {"type": "text", "text": blob}, {"type": "text", "text": "tail"}]
    (out, rep), dt = bounded(20, run, [rec("assistant", content)])
    assert dt < 10, f"took {dt:.1f}s"


def t_bounded_pem_tail_with_end_marker():
    blob = _blob(12000)
    s = blob + " and then " + "-----END " + "PRIVATE KEY-----"
    (out, _), dt = bounded(20, R.redact_text, s, RULES, KEY)
    assert dt < 10, f"took {dt:.1f}s"


def t_bounded_record_budget_fails_closed():
    # a rule that backtracks catastrophically, planted into a copy of the table: the record is masked whole,
    # the neighbours are untouched, the line is reported, and the time spent is the budget, not forever
    import copy

    raw = json.loads((PLANT / "redaction-rules.json").read_text())
    raw["prefixes"] = raw["prefixes"] + [{"name": "evil", "pattern": "(?:a+)+Z"}]
    raw["prefilter_c"] = list(raw["prefilter_c"]) + ["aaaa"]
    bad = R.Rules(raw)
    before = rec("assistant", "plain words before the bad record")
    after = rec("assistant", "plain words after the bad record")
    evil = rec("assistant", "aaaa" + "a" * 60 + "!")
    data = ("\n".join([before, evil, after]) + "\n").encode()
    (res, dt) = bounded(30, R.redact_jsonl, data, bad, KEY, None, 1.0)
    out, rep = res
    ol = out.decode().split("\n")
    assert ol[0] == before and ol[2] == after, "neighbours changed"
    assert "[REDACTED:timeout:" in ol[1] and "aaaa" not in ol[1], "the slow record was not masked whole"
    assert rep["timed_out_line_numbers"] == [2], rep.get("timed_out_line_numbers")
    assert dt < 10, f"took {dt:.1f}s for a 1s budget"
    json.loads(ol[1])  # still one valid JSON line


def t_bounded_oversize_string_masked_whole():
    old = R.MAX_STRING
    R.MAX_STRING = 5000
    try:
        v = "p" * 6000
        out, rep = run([rec("assistant", v)])
        assert v not in out and "[REDACTED:oversize:" in out
        small = rec("assistant", "p" * 4000)
        out2, _ = run([small])
        assert out2.strip() == small
    finally:
        R.MAX_STRING = old


def t_bounded_scan_lines_budget():
    old = R.LINE_BUDGET_S
    R.LINE_BUDGET_S = 1.0
    try:
        import copy

        raw = json.loads((PLANT / "redaction-rules.json").read_text())
        raw["prefixes"] = raw["prefixes"] + [{"name": "evil", "pattern": "(?:a+)+Z"}]
        raw["prefilter_c"] = list(raw["prefilter_c"]) + ["aaaa"]
        bad = R.Rules(raw)
        text = "fine\n" + "aaaa" + "a" * 60 + "!\nfine again\n"
        hits, dt = bounded(30, R.scan_lines, text, bad, KEY)
        assert any(h[1] == "timeout" and h[0] == 2 for h in hits), hits
        assert dt < 15
    finally:
        R.LINE_BUDGET_S = old


def t_sweep_is_incremental_and_bounded():
    root = TMP / "sweep-root"
    (root / "k" / "s1").mkdir(parents=True)
    tok = fake_ghp()
    (root / "k" / "s1" / "session.jsonl").write_text(use("u1", f"echo {tok}") + "\n" + rec("assistant", "hello there friend") + "\n")
    (root / "k" / "s1" / "notes.md").write_text("nothing here at all\n")
    out = TMP / "sweep-out" / "report.json"
    env = {"HOME": os.environ["HOME"], "BONSAI_STATE_DIR": os.environ["BONSAI_STATE_DIR"]}
    p = sh(sys.executable, str(PLANT / "redact.py"), "sweep", "--root", str(root), "--out", str(out), "--jobs", "2", env=env)
    assert p.returncode == 0, p.stderr[-200:]
    prog = Path(str(out) + ".progress.jsonl")
    assert prog.exists() and (prog.stat().st_mode & 0o777) == 0o600 and (out.stat().st_mode & 0o777) == 0o600
    rows = [json.loads(x) for x in prog.read_text().splitlines()]
    assert {r["file"] for r in rows} == {"k/s1/session.jsonl", "k/s1/notes.md"} and all(r["status"] == "ok" for r in rows), rows
    rep = json.loads(out.read_text())
    assert rep["files_timed_out"] == 0 and rep["files_with_hits"] == 1
    # a budget no file can meet: every file is listed timed-out, the sweep still ends and says so
    out2 = TMP / "sweep-out" / "report2.json"
    p = sh(sys.executable, str(PLANT / "redact.py"), "sweep", "--root", str(root), "--out", str(out2), "--file-budget", "0.01", env=env)
    assert p.returncode == 0, p.stderr[-200:]
    rep2 = json.loads(out2.read_text())
    assert rep2["files_timed_out"] == 2 and sorted(rep2["timed_out"]) == ["k/s1/notes.md", "k/s1/session.jsonl"], rep2
    for f in (out, out2, prog, Path(str(out2) + ".progress.jsonl")):
        assert tok not in f.read_text(), "a value sits in a report"



def t_pem_tail_separators_and_linear():
    end = "-----END " + "PRIVATE KEY-----"
    for sep in ("\n", "\r\n", "\\n", "\\r\\n", "\\\\n", "\\", " ", "\t"):
        body = [fake(64, ALNUM + "+/") for _ in range(4)]
        s = "key was: " + sep.join(body) + sep + end
        out, _ = R.redact_text(s, RULES, KEY)
        must_not_contain(out, *body)
        out2, _ = run([rec("assistant", [{"type": "text", "text": s}])])
        must_not_contain(out2, *body)
    # many blocks with an END at the end: linear, not quadratic (200 KB used to take seconds)
    big = "\n".join(fake(40, ALNUM + "+/") for _ in range(5000)) + "\n" + end
    _, dt = bounded(20, R.redact_text, big, RULES, KEY)
    assert dt < 3, f"took {dt:.1f}s"


def t_bounded_first_pass_and_xml():
    cmd = "security " * 25000
    (res, dt) = bounded(30, run, [use("z1", cmd)])
    assert dt < 8, f"took {dt:.1f}s"
    xml = "<a " * 30000 + " token"
    _, dt = bounded(30, R.redact_text, xml, RULES, KEY)
    assert dt < 8, f"took {dt:.1f}s"


# ── the gates, in a scratch repo ─────────────────────────────────────────────


def sh(*a, cwd=None, env=None):
    e = dict(os.environ, **(env or {}))
    return subprocess.run(list(a), cwd=cwd, capture_output=True, text=True, env=e)


def mkrepo(name):
    d = TMP / name
    d.mkdir()
    for c in (["init", "-q"], ["config", "user.email", "t@example.invalid"], ["config", "user.name", "t"], ["config", "commit.gpgsign", "false"]):
        sh("git", *c, cwd=d)
    return d


def t_gate_staged_and_range():
    repo = mkrepo("gate")
    (repo / "transcripts").mkdir()
    tok = fake(40)
    f = repo / "transcripts" / "x.md"
    f.write_text(f"- curl -H 'Authorization: Bearer {tok}' http://127.0.0.1/\n")
    sh("git", "add", "-A", cwd=repo)
    r = sh(sys.executable, str(PLANT / "redact.py"), "scan-staged", "--repo", str(repo))
    assert r.returncode == 1, "the gate let a planted bearer through"
    assert "transcripts/x.md" in r.stdout and "header" in r.stdout
    assert tok not in r.stdout + r.stderr
    masked, _ = R.redact_text(f.read_text(), RULES, KEY)
    f.write_text(masked)
    sh("git", "add", "-A", cwd=repo)
    r = sh(sys.executable, str(PLANT / "redact.py"), "scan-staged", "--repo", str(repo))
    assert r.returncode == 0, "the gate refused a masked file"
    # a secret added in one commit and removed in the next is still in the range
    f.write_text(f"WHERE_TOKEN={tok}\n")
    sh("git", "add", "-A", cwd=repo)
    sh("git", "commit", "-qm", "one", cwd=repo)
    base = sh("git", "rev-parse", "HEAD", cwd=repo).stdout.strip()
    f.write_text(f"- curl -H 'Authorization: Bearer {tok}' http://127.0.0.1/\n")
    sh("git", "add", "-A", cwd=repo)
    sh("git", "commit", "-qm", "two", cwd=repo)
    f.write_text("nothing here\n")
    sh("git", "add", "-A", cwd=repo)
    sh("git", "commit", "-qm", "three", cwd=repo)
    r = sh(sys.executable, str(PLANT / "redact.py"), "scan-range", f"{base}~0..HEAD", "--repo", str(repo))
    assert r.returncode == 1 and tok not in r.stdout + r.stderr, "range scan missed a secret removed by a later commit"
    first = sh("git", "rev-list", "--max-parents=0", "HEAD", cwd=repo).stdout.split()[0]
    r = sh(sys.executable, str(PLANT / "redact.py"), "scan-range", f"{first}..HEAD", "--repo", str(repo))
    assert r.returncode == 1
    r = sh(sys.executable, str(PLANT / "redact.py"), "scan-range", "HEAD..HEAD", "--repo", str(repo))
    assert r.returncode == 0


def t_fuji_evasions_masked():
    g = fake_ghp()
    split_a, split_b = fake_ghp()[:20], None
    full = fake_ghp()
    pp, gk, xa, ya = "pplx" + "-" + fake(40), "gsk" + "_" + fake(48), "xai" + "-" + fake(60), "ya" + "29." + fake(60, ALNUM + "_-")
    pw1, pw2, pw3, pw4, pw5, pw6, pw7 = (fake(14) + "7" for _ in range(7))
    lines = [
        json.dumps({"type": "user", "message": {"role": "user", "content": "x"}, g: "value"}),
        rec("user", [{"type": "text", "text": "key part one " + full[:22]}, {"type": "text", "text": full[22:] + " end"}]),
        rec("user", f"{pp} {gk} {xa} {ya}"),
        use("c1", f"curl -u admin:{pw1} https://example.invalid/ && curl --user bob:{pw2} https://example.invalid/"),
        use("c2", f"mysql -u root -p{pw3} -h example.invalid && docker login -u me -p {pw4} reg.example.invalid"),
        rec("user", f"see https://{fake(40)}@host.example/x and https://:{pw5}@host.example/y"),
        rec("user", f"DB_PASS={pw6} and SERVICE_PW={pw7}"),
        rec("user", f"<password>{fake(16)}1</password> Passwort: {fake(16)}2 Kennwort: {fake(16)}3"),
        rec("user", "Authorization\t" + "Bearer " + fake(30) + "5"),
        rec("assistant", "-----BEGIN " + "PRIVATE KEY-----\n" + fake(64, ALNUM + "+/") + "\n" + fake(64, ALNUM + "+/") + "\n-----END " + "PRIVATE KEY-----"),
        rec("assistant", fake(64, ALNUM + "+/") + "\n" + fake(60, ALNUM + "+/") + "\n-----END " + "PRIVATE KEY-----"),
        use("e1", "source .envrc"), result("e1", "plain words " + fake(12)),
        use("e2", "python3 -c \"print(open('.env').read())\""), result("e2", "plain words " + fake(12)),
        use("e3", "sudo cat /etc/shadow"), result("e3", "plain words " + fake(12)),
    ]
    out, _ = run(lines)
    must_not_contain(out, *[v for v in PLANTED[-60:] if len(v) >= 12])
    for ln in out.strip().split("\n"):
        json.loads(ln)


def t_layer_d_inside_shell_wrappers():
    outs = []
    for i, cmd in enumerate(["bash -c 'cat .env'", "sh -c \"cat ./.env.local\"", "security find-generic-password -s bonsai-gate", "cat .env"]):
        outs.append((use(f"w{i}", cmd), result(f"w{i}", "plain words " + fake(14))))
    out, _ = run([x for pair in outs for x in pair])
    must_not_contain(out, *PLANTED[-4:])
    gk = fake(40)
    out2, _ = run([rec("user", f"export MASTER_SALT={gk} and VAULT_PASS={fake(20)}1 and peer_token: {fake(29)}7")])   # a digit, as for VAULT_PASS: letters only after "token:" are code by design (1.2.3: the flake, ~1 in 200)
    must_not_contain(out2, *PLANTED[-3:])


def t_fuji_false_positives_stay():
    code = ["token = os.environ['X']", "api_key = get_key()", "password = getpass()", "token = self.token", "secret = secrets.token_hex(32)",
            "const token = await getToken()", "cookie = jar.get('a')", "token: refreshTokenRotationPolicyName", "password: getPasswordFromKeychain"]
    out, _ = R.redact_jsonl((rec("assistant", "\n".join(code)) + "\n").encode(), RULES, KEY)
    assert json.loads(out.decode())["message"]["content"] == "\n".join(code), "code was corrupted"
    u = "https://u:" + fake(20) + "@h.example/x"
    o1, _ = R.redact_jsonl((rec("user", u) + "\n").encode(), RULES, KEY)
    o2, rep = R.redact_jsonl(o1, RULES, KEY)
    assert o1 == o2 and rep["lines_changed"] == 0, "userinfo is not idempotent"
    spec2 = importlib.util.spec_from_file_location("tw2", PLANT / "credential-tripwire.py")
    T = importlib.util.module_from_spec(spec2)
    spec2.loader.exec_module(T)
    assert T.trip_jsonl(("\n".join(rec("assistant", c) for c in code + ["Bearer abcdefghijklmnopqrstuvwxyz"]) + "\n").encode()) == [], "tripwire and masker disagree on prose"


def t_gate_fuji_evasions():
    repo = mkrepo("fuji")
    g = fake_ghp()
    (repo / "a").mkdir()
    (repo / "a" / "redaction-rules.json").write_text(f"K = '{g}'\n")           # same basename as core's table
    (repo / "nul.txt").write_bytes(b"\x00" * 10 + f"K = '{g}'\n".encode())      # a NUL must not switch the scan off
    (repo / "ünï.txt").write_text(f"K = '{g}'\n")                              # non-ASCII path
    (repo / "orig.txt").write_text("hello there general kenobi, plenty of unchanged text here\n" * 20)
    sh("git", "add", "-A", cwd=repo)
    sh("git", "commit", "-qm", "base", cwd=repo)
    r = sh(sys.executable, str(PLANT / "redact.py"), "scan-range", "--repo", str(repo), "--under", "zzz", "HEAD~0..HEAD")
    first = sh("git", "rev-list", "--max-parents=0", "HEAD", cwd=repo).stdout.split()[0]
    r = sh(sys.executable, str(PLANT / "redact.py"), "scan-range", "--repo", str(repo), f"{first}~0..HEAD") if False else r
    r = sh(sys.executable, str(PLANT / "redact.py"), "scan-range", "--repo", str(repo), f"{first}^!")
    assert r.returncode == 1, "scan-range missed a key"
    for name in ("a/redaction-rules.json", "nul.txt", "ünï.txt"):
        assert name in r.stdout, f"scan-range skipped {name}"
    assert g not in r.stdout + r.stderr
    # rename plus edit, staged
    sh("git", "mv", "orig.txt", "renamed.txt", cwd=repo)
    (repo / "renamed.txt").write_text((repo / "renamed.txt").read_text() + f"K = '{g}'\n")
    sh("git", "add", "-A", cwd=repo)
    r = sh(sys.executable, str(PLANT / "redact.py"), "scan-staged", "--repo", str(repo))
    assert "renamed.txt" in r.stdout, "scan-staged skipped a rename-plus-edit"
    # a content line that looks like a diff header must not blind the rest of the file
    (repo / "plus.txt").write_text("++ x\n" + f"K = '{g}'\n")
    sh("git", "add", "-A", cwd=repo)
    sh("git", "commit", "-qm", "two", cwd=repo)
    r = sh(sys.executable, str(PLANT / "redact.py"), "scan-range", "--repo", str(repo), "HEAD^!")
    assert "plus.txt" in r.stdout, "a '++ x' line blinded scan-range"


def t_archives_scanned_by_member():
    """A .skill or .plugin is a zip: its compressed bytes are no text, and reading them as text both misses a key inside and
    finds keys that are not there (found 2026-12-21: a userpass hit in a build's deflate stream, no member holding one).
    Every archive is scanned member by member, nested ones too; one that does not open is read as it is (fail closed)."""
    import io, zipfile
    repo = mkrepo("archives")
    g = fake_ghp()
    def arc(members, method=zipfile.ZIP_DEFLATED):
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w", method) as z:
            for n, b in members.items():
                z.writestr(n, b)
        return buf.getvalue()
    for name in ("k.skill", "k.plugin", "k.zip"):
        (repo / name).write_bytes(arc({"pkg/notes.md": f"K = '{g}'\n" * 3, "pkg/a.png": b"\x89PNG"}))
    (repo / "nested.plugin").write_bytes(arc({"skills/inner.skill": arc({"inner/x.py": f"K = '{g}'\n"})}))
    noise = b"".join([b"https:/", b"/us", b"er:", b"pa", b"ss", b"@example.org/x\n"])  # built, so this source holds none
    (repo / "noise.skill").write_bytes(arc({"pkg/blob.bin": noise * 4}, zipfile.ZIP_STORED))
    (repo / "broken.skill").write_bytes(f"not a zip at all\nK = '{g}'\n".encode())
    sh("git", "add", "-A", cwd=repo)
    r = sh(sys.executable, str(PLANT / "redact.py"), "scan-staged", "--repo", str(repo))
    out = r.stdout + r.stderr
    assert r.returncode == 1 and g not in out, "scan-staged: a key inside an archive was missed, or printed"
    for want in ("k.skill!pkg/notes.md", "k.plugin!pkg/notes.md", "k.zip!pkg/notes.md", "nested.plugin!skills/inner.skill!inner/x.py", "broken.skill:"):
        assert want in r.stdout, f"scan-staged did not name {want}"
    assert "noise.skill" not in r.stdout, "scan-staged read an archive's raw bytes as text"
    # past the depth limit an archive is a loud finding, never skipped: a .zip read raw would hide its key in deflate
    deep = arc({"in.txt": f"K = '{g}'\n"})
    for i in range(5):
        deep = arc({f"l{i}.zip": deep})
    (repo / "deep.zip").write_bytes(deep)
    sh("git", "add", "-A", cwd=repo)
    r = sh(sys.executable, str(PLANT / "redact.py"), "scan-staged", "--repo", str(repo))
    assert "unscanned" in r.stdout and "nests past" in r.stdout and "deep.zip!" in r.stdout, "an archive past the depth limit was skipped in silence"
    (repo / "deep.zip").unlink()
    sh("git", "add", "-A", cwd=repo)
    r = sh(sys.executable, str(PLANT / "redact.py"), "scan-file", str(repo / "k.skill"), str(repo / "noise.skill"))
    assert r.returncode == 1 and "k.skill!pkg/notes.md" in r.stdout and "noise.skill" not in r.stdout and g not in r.stdout + r.stderr, "scan-file and archives"


def t_gate_broad_vs_narrow():
    repo = mkrepo("broad")
    (repo / "src").mkdir()
    (repo / "src" / "a.py").write_text("token = os.environ['X']\npassword = get_it()\nmax_tokens = 4096\n")
    sh("git", "add", "-A", cwd=repo)
    r = sh(sys.executable, str(PLANT / "redact.py"), "scan-staged", "--repo", str(repo))
    assert r.returncode == 0, "the broad scan flagged ordinary code (layer B is for transcript paths)"
    g = fake_ghp()
    (repo / "src" / "b.py").write_text(f"K = '{g}'\n")
    sh("git", "add", "-A", cwd=repo)
    r = sh(sys.executable, str(PLANT / "redact.py"), "scan-staged", "--repo", str(repo))
    assert r.returncode == 1 and g not in r.stdout + r.stderr


def t_tampered_rules_refuse_in_cli():
    d = TMP / "tampered"
    shutil.copytree(PLANT, d, ignore=shutil.ignore_patterns("__pycache__"))
    (d / "redaction-rules.json").write_text((d / "redaction-rules.json").read_text().replace('"version": "1.0.0"', '"version": "9.9.9"'))
    r = sh(sys.executable, str(d / "redact.py"), "scan-file", str(d / "redact.py"))
    assert r.returncode == 2 and "REFUSED" in r.stderr


def t_gate_link_to_file():
    """A link that becomes a regular file (git's kind T) is scanned, staged and in a range. The mutant is the old filter."""
    repo = mkrepo("linkfile")
    (repo / "seen.txt").write_text("plain\n")
    (repo / "note.txt").symlink_to("seen.txt")
    sh("git", "add", "-A", cwd=repo)
    sh("git", "commit", "-qm", "a link", cwd=repo)
    g = fake_ghp()
    (repo / "note.txt").unlink()
    (repo / "note.txt").write_text(f"K = '{g}'\n")
    sh("git", "add", "-A", cwd=repo)
    status = sh("git", "diff", "--cached", "--name-status", cwd=repo).stdout.split()
    assert status == ["T", "note.txt"], f"the fixture is not a type change: {status}"
    r = sh(sys.executable, str(PLANT / "redact.py"), "scan-staged", "--repo", str(repo))
    assert r.returncode == 1 and "note.txt" in r.stdout and g not in r.stdout + r.stderr, "scan-staged did not see a link turned into a file"
    d = TMP / "mutant-linkfile"
    shutil.copytree(PLANT, d, ignore=shutil.ignore_patterns("__pycache__"))
    src = (d / "redact.py").read_text()
    for args, anchor in ((["scan-staged"], '"--name-only", "--diff-filter=ACMRT"'), (["scan-range", "HEAD^!"], '"--no-renames", "--diff-filter=ACMRT"')):
        if args[0] == "scan-range":
            sh("git", "commit", "-qm", "now a file", cwd=repo)
            r = sh(sys.executable, str(PLANT / "redact.py"), *args, "--repo", str(repo))
            assert r.returncode == 1 and "note.txt" in r.stdout and g not in r.stdout + r.stderr, "scan-range did not see a link turned into a file"
        assert src.count(anchor) == 1, "the source mutant's anchor moved"
        (d / "redact.py").write_text(src.replace(anchor, anchor.replace("ACMRT", "ACMR")))
        r = sh(sys.executable, str(d / "redact.py"), *args, "--repo", str(repo))
        assert r.returncode == 0 and "note.txt" not in r.stdout, f"mutant: {args[0]} still sees it without T (a dead row)"
    shutil.rmtree(repo)
    shutil.rmtree(d)


# ── the mutants: a layer with no failing test is dead weight ─────────────────


def mutant(layer: str):
    orig_text, orig_d, orig_walk, orig_led = R.Redactor.text, R.Redactor.d_label_for_tool, R._walk, R.Redactor._led
    if layer in "ABCF" and len(layer) == 1:
        def text(self, s, entropy=False, layers="ABCF"):
            return orig_text(self, s, entropy, layers.replace(layer, ""))
        R.Redactor.text = text
    elif layer == "D":
        R.Redactor.d_label_for_tool = lambda self, n, i: None
    elif layer == "walk":
        R._walk = lambda red, v, entropy=False, layers="ABCF": (v, False)
    elif layer == "led":
        R.Redactor._led = lambda self, s: s
    return orig_text, orig_d, orig_walk, orig_led


def unmutate(o):
    R.Redactor.text, R.Redactor.d_label_for_tool, R._walk, R.Redactor._led = o


def main() -> int:
    plain = [t_A_header_in_escaped_json, t_A_cookie_userinfo_query, t_B_named_and_flags, t_C_prefixes_and_pem, t_D_command_results_and_read,
             t_F_entropy_in_command_only, t_walk_decodes_strings, t_tripwire_independent, t_idempotent_and_valid, t_tags, t_corpus_survives, t_fail_closed,
             t_errors_carry_no_value, t_host_key_modes, t_speed, t_gate_staged_and_range, t_archives_scanned_by_member, t_fuji_evasions_masked, t_layer_d_inside_shell_wrappers, t_fuji_false_positives_stay, t_gate_fuji_evasions, t_gate_broad_vs_narrow, t_tampered_rules_refuse_in_cli, t_gate_link_to_file,
             t_bounded_pem_tail_split_blocks, t_bounded_pem_tail_with_end_marker, t_bounded_record_budget_fails_closed, t_bounded_oversize_string_masked_whole,
             t_bounded_scan_lines_budget, t_pem_tail_separators_and_linear, t_bounded_first_pass_and_xml, t_sweep_is_incremental_and_bounded, t_led_values, t_assign_password_letters, t_led_password_markdown, t_led_matrix, t_led_normaliser_mutant, t_tripwire_reports_coverage, t_led_plain_word_explicit, t_led_placeholder_linear, t_known_misses, t_led_fuzz]
    failed = 0
    for t in plain:
        try:
            t()
            print(f"ok    {t.__name__}")
        except Exception as e:  # message is the assertion text, never a value
            failed += 1
            print(f"FAIL  {t.__name__}: {type(e).__name__}: {str(e)[:160]}")
    for layer, tests in TESTS_WITH_MUTANT.items():
        for t in tests:
            o = mutant(layer)
            try:
                t()
            except Exception:
                print(f"ok    mutant {layer:4} makes {t.__name__} fail")
            else:
                failed += 1
                print(f"FAIL  mutant {layer} did NOT make {t.__name__} fail (a dead layer)")
            finally:
                unmutate(o)
    # canary: nothing planted may sit in anything this run wrote
    leaked = 0
    for p in TMP.rglob("*"):
        if p.is_file() and ".git/" not in str(p) and p.parent != PLANT:
            try:
                b = p.read_text(errors="ignore")
            except OSError:
                continue
            if p.name in ("x.md", "b.py") or "fuji" in p.parts or "gate" in p.parts or "broad" in p.parts or "sweep-root" in p.parts or "archives" in p.parts:
                continue  # the deliberately planted staging files
            leaked += sum(1 for v in PLANTED if v in b)
    if leaked:
        failed += 1
        print(f"FAIL  canary: {leaked} planted value(s) found in files the run wrote")
    else:
        print("ok    canary: no planted value in any file the run wrote")
    shutil.rmtree(TMP, ignore_errors=True)
    print(f"\n{'ALL PASS' if not failed else str(failed) + ' FAILED'}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
