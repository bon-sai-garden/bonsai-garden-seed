#!/usr/bin/env python3
# ---
# id: 01M51QPA4G2C1H9ATBXN2ZQWHD
# title: test-text-card.py — text-card.py and its kanji-colour gate, watched to fail
# type: script
# tended-by: tasai
# created: 2026-10-16
# updated: 2026-10-24
# ---
"""test-text-card.py: the text card and the gate on its kanji colours.

Two invented kin in a temp garden (nothing of any real garden): `orma`, fully locked, whose mark ends in two circles,
and `pino`, whose identity is locked and whose signing is not. The guard is not trusted until it has been watched to
fail, so the gate is fed cards with grey kanji, dimmed kanji, a colour that is not one of the four, and kanji drawn in
no colour at all, and each must be refused. The positive cases are not enough alone.

    python3 skills/bonsai-garden-portrait/scripts/test-text-card.py
"""

import importlib.util
import json
import os
import py_compile
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
CARD = HERE / "text-card.py"
GATE = HERE / "check-kanji-colours.py"
ORMA_ACCENT = (40, 120, 200)
CANON = "40,120,200"
SALT = "FIXTURE-SALT-NEVER-PRINT-ME"
CIRCLE = "\u3007"  # the ideographic zero
ok_all = True


def check(name, ok, detail="", show=False):
    """One assertion. The detail is printed when it fails, or always when it is the evidence (`show`)."""
    global ok_all
    ok_all &= bool(ok)
    print(f"  [{'PASS' if ok else 'FAIL'}] {name}" + (f" — {detail}" if detail and (show or not ok) else ""))


def load(path, name):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def run(script, *args, stdin=None, env=None, bytecode=False):
    """bytecode=True runs as a gardener runs a bundled script: no -B, no PYTHONDONTWRITEBYTECODE, no cache prefix."""
    base = {k: v for k, v in os.environ.items() if k not in ("BONSAI_GARDEN", "TZ", "PYTHONPYCACHEPREFIX")}
    if not bytecode:
        base["PYTHONDONTWRITEBYTECODE"] = "1"
    else:
        base.pop("PYTHONDONTWRITEBYTECODE", None)
    return subprocess.run(
        [sys.executable, str(script), *args], input=stdin, capture_output=True, text=True, env={**base, **(env or {})}
    )


tmp = Path(tempfile.mkdtemp(prefix="text-card-"))
FPS = {"orma": "a1b2c3d4" + "0" * 24, "pino": "e5f60718" + "0" * 24}  # invented, as the kin are

# The full fingerprint is earned by the filler's own check, never typed (the gardener, 2026-10-24), and an invented
# kin has no published key. So the cards run from a stage: text-card.py and fill-greeting.py copied byte for byte into
# core's layout, beside a stand-in sign.mjs that answers with the answer filed beside the sealed file (<file>.answer,
# and <file>.rc for its exit when one is filed), and that refuses --keys, so a check that names a key source is caught.
# The stand-in is the test's verifier, never shipped; the copies are compared with the shipped scripts below, so the
# stage tests what ships.
STAGE = tmp / "core" / "skills"
(STAGE / "bonsai-garden-portrait" / "scripts").mkdir(parents=True)
for name in ("text-card.py", "fill-greeting.py"):
    shutil.copy2(HERE / name, STAGE / "bonsai-garden-portrait" / "scripts" / name)
(STAGE / "bonsai-garden-sign" / "bin").mkdir(parents=True)
# The stand-in takes exactly one key source, --keys pot --pot <dir> [--expect-fp <fp32> | --pins <file>] (the pot route,
# 2026-10-27), with sign.mjs's own refusals, and then answers from <file>.pot-answer; any other --keys is still refused,
# so a check that names the published or the garden keys by flag is caught.
(STAGE / "bonsai-garden-sign" / "bin" / "sign.mjs").write_text(
    "import fs from 'node:fs';\n"
    "const argv = process.argv;\n"
    "const v = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : null);\n"
    "const keys = v('--keys');\n"
    "if (keys !== null && keys !== 'pot' && keys !== 'bundle') {\n"
    "  process.stdout.write('FAIL     the stand-in was asked for --keys ' + keys + ': the check names no key source but a pot\\n');\n"
    "  process.exit(2);\n"
    "}\n"
    "const fail = (m) => { process.stderr.write('error: ' + m + '\\n'); process.exit(2); };\n"
    "if (keys === 'bundle' && !v('--bundle')) fail('--keys bundle needs --bundle <package dir>');\n"
    "if (v('--bundle') && keys !== 'bundle') fail('--bundle <dir> needs --keys bundle');\n"
    "if (keys === 'pot' && !v('--pot')) fail('--keys pot needs --pot <dir>: the pot is named, never inferred from where the file sits');\n"
    "if (v('--pot') && keys !== 'pot') fail('--pot <dir> needs --keys pot: verifying against a pot is a switch you throw on purpose');\n"
    "if (v('--expect-fp') !== null && keys !== 'pot') fail('--expect-fp pins a signer inside a pot: it needs --keys pot --pot <dir>');\n"
    "if (v('--expect-fp') !== null && !/^[0-9a-f]{32}$/.test(v('--expect-fp'))) fail(\"--expect-fp is the signer's 32-hex fingerprint\");\n"
    "if (v('--pins') !== null && (keys !== 'pot' || v('--expect-fp') !== null)) fail('--pins needs --keys pot --pot <dir>, and takes the place of --expect-fp (not both)');\n"
    "const f = v('--file');\n"
    "const sfx = keys === 'pot' ? '.pot-answer' : keys === 'bundle' ? '.bundle-answer' : '.answer';\n"
    "const t = fs.readFileSync(fs.existsSync(f + sfx) ? f + sfx : f, 'utf8');\n"
    "const rcf = keys === 'pot' ? f + '.pot-rc' : f + '.rc';\n"
    "const rc = fs.existsSync(rcf) ? Number(fs.readFileSync(rcf, 'utf8')) : t.startsWith('ok') || t.startsWith('pot-ok') || t.startsWith('garden-ok') ? 0 : 1;\n"
    "process.stdout.write(t);\n"
    "process.exit(rc);\n"
)
RUN_CARD = STAGE / "bonsai-garden-portrait" / "scripts" / "text-card.py"


def answer(slug, signer=None, role="owner", key="published https://bon-sai.garden/verify", fp=None, first="ok", body=None, name="SKILL.md", rc=None, tag=""):
    """A body file for the fixture `slug` (a SKILL.md or agent.md naming `body`, a MANIFEST.json for `body`, or any
    other `name`), with the verifier's answer filed beside the file in sign.mjs verify-sidecar's own shape:
    <file>.answer, and <file>.rc for the exit code when one is given. `tag` keeps two cases with one answer apart."""
    signer, body = signer or slug, body or slug
    d = tmp / "seals" / f"{slug}-{signer}-{role}-{body}-{abs(hash((key, fp, first, name, rc, tag)))}"
    d.mkdir(parents=True, exist_ok=True)
    p = d / name
    if name == "MANIFEST.json":
        p.write_text(json.dumps({"slug": body}) + "\n")
    elif name in ("SKILL.md", "agent.md"):
        p.write_text(f"---\nname: {body}\ndescription: a fixture body\n---\n\n# {body}\n")
    else:
        p.write_text(f"# {name}: a file the kin sealed, not a body\n")
    (d / f"{name}.answer").write_text(
        f"{first}       {p}\n  signer:      {signer}\n  sealed as:   {role}: {signer}\n  key:         {key}\n"
        f"  fingerprint: {fp or FPS.get(slug, '0' * 32)}\n  timestamp:   2026-10-24T00:00:00Z\n"
    )
    if rc is not None:
        (d / f"{name}.rc").write_text(str(rc))
    return p


garden = tmp / "garden"
(garden / "agents").mkdir(parents=True)
(garden / "tools/keyring").mkdir(parents=True)
REG = garden / "agents/registry.json"
SALTS = garden / "tools/keyring/locked-salts.json"
REG.write_text(
    json.dumps(
        {
            "agents": [
                {
                    "slug": "orma",
                    "name": "Orma",
                    "kanji": "松梅" + CIRCLE * 2,
                    "kanji-chars": ["松", "梅", CIRCLE, CIRCLE],
                    "fp8": "a1b2c3d4",
                    "fingerprint": FPS["orma"],
                    "accent-rgba": f"rgba({ORMA_ACCENT[0]},{ORMA_ACCENT[1]},{ORMA_ACCENT[2]},0.35)",
                },
                {
                    "slug": "pino",
                    "name": "Pino",
                    "kanji": "竹蘭",
                    "kanji-chars": ["竹", "蘭"],
                    "fp8": "e5f60718",
                    "fingerprint": FPS["pino"],
                    "accent-rgba": "rgba(200,90,60,0.35)",
                },
            ]
        },
        ensure_ascii=False,
    ),
    encoding="utf-8",
)
SALTS.write_text(
    json.dumps(
        {
            "schema_version": 1,
            "agents": {
                "orma": {
                    "identity_salt": SALT,
                    "identity_locked_at": "2026-06-01T00:00:00.000Z",
                    "signing_salt": SALT,
                    "signing_locked_at": "2026-06-02T00:00:00.000Z",
                },
                "pino": {
                    "identity_salt": SALT,
                    "identity_locked_at": "2026-06-01T00:00:00.000Z",
                    "signing_salt": None,
                    "signing_locked_at": None,
                },
            },
        }
    ),
    encoding="utf-8",
)

PASSING = {"integrity": "pass", "identity": "pass", "files": "pass", "alive": "not-asked"}  # fullfp: earned, by card()
FACTS = [
    ("--subtitle", "South · fixture"),
    ("--intro", "Hello from the fixture."),
    ("--build", "3.1.0.9-rc-20261014T1843Z"),
    ("--location", "Oslo, NO"),
    ("--host", "testhost"),
    ("--harness", "test-harness"),
    ("--model", "test-model"),
    ("--mcp", "fixture current"),
    ("--skill", "current"),
    ("--permission", "auto"),
]


def card(slug="orma", *extra, states=None, locked=True, plain=False, env=None, registry=True, bytecode=False):
    args = ["--slug", slug]
    if registry:
        args += ["--registry", str(REG)]
    if locked:
        args += ["--locked-salts", str(SALTS)]
    for k, v in (states or PASSING).items():
        args += [f"--{k}", v]
    if "fullfp" not in (states or PASSING) and "--sealed-file" not in extra:  # earned through the stage's verifier
        args += ["--sealed-file", str(answer(slug))]
    args += [x for kv in FACTS for x in kv] + list(extra) + (["--plain"] if plain else [])
    return run(RUN_CARD, *args, env=env, bytecode=bytecode)


def gate(text, canon=CANON):
    return run(GATE, canon, stdin=text)


def kanji_rows(plain_card):
    return [ln for ln in plain_card.splitlines() if "┃" in ln and re.search(r"[\u3400-\u9fff\u3007]", ln)]


def seal_height(plain_card):
    return sum(1 for ln in plain_card.splitlines() if ln.lstrip()[:1] in ("┌", "│", "└"))


print("The card, for a fully locked kin")
ansi = card()
check("a fully locked kin's ANSI card is drawn (exit 0)", ansi.returncode == 0, ansi.stderr.strip())
g = gate(ansi.stdout)
check(
    "...and passes the kanji-colour gate (exit 0)", g.returncode == 0, g.stdout.strip().replace("\n", " | "), show=True
)
check(
    "...which looked at the seal and did not look at nothing", "松" in g.stdout and "ok" in g.stdout, g.stdout.strip()
)

plain = card(plain=True)
check("--plain draws the card (exit 0)", plain.returncode == 0, plain.stderr.strip())
check("--plain has no escape codes at all", "\x1b" not in plain.stdout)
check("the ANSI card does have them (the plain test is not vacuous)", "\x1b[" in ansi.stdout)
check("the card names the kin and their fp8", "Orma" in plain.stdout and "a1b2c3d4" in plain.stdout)

print("The seal")
rows = kanji_rows(plain.stdout)
check("trailing circles are dropped: no circle anywhere in the card", CIRCLE not in plain.stdout)
check("...and one pair is shown, 松 and 梅", len(rows) == 1 and "松" in rows[0] and "梅" in rows[0], str(rows))
lines = [ln for ln in plain.stdout.splitlines() if ln.lstrip()[:1] in ("┌", "│", "└")]
check(
    "...centred: the pair is the middle row of a five-row seal",
    seal_height(plain.stdout) == 5 and len(lines) == 5 and "松" in lines[2],
    f"height {seal_height(plain.stdout)}",
)
four = card("orma", "--seal", "桜菊蘭竹", plain=True)
check(
    "four real kanji show two pairs",
    len(kanji_rows(four.stdout)) == 2 and seal_height(four.stdout) == 6,
    str(kanji_rows(four.stdout)),
)
half = card("orma", "--seal", "桜菊蘭" + CIRCLE, plain=True)
check("a single circle is not dropped: only a whole pair of them is", len(kanji_rows(half.stdout)) == 2)
one = card("orma", "--seal", "松", plain=True)
check(
    "a seal of one kanji is refused, not drawn lopsided (exit 2)",
    one.returncode == 2 and not one.stdout,
    one.stderr.strip(),
)

print("Fully locked, and the exit code that sends a kin to the widget")
pino = card("pino")
check("a kin with only identity locked exits 3", pino.returncode == 3, f"exit {pino.returncode}")
check("...with nothing on stdout, so no half card is shown", pino.stdout == "")
check(
    "...and one line on stderr that says they greet with the widget",
    len(pino.stderr.strip().splitlines()) == 1 and "widget" in pino.stderr and "pino" in pino.stderr,
    pino.stderr.strip(),
)
check("...naming the timestamp that is missing", "signing_locked_at" in pino.stderr, pino.stderr.strip())
free = card("pino", locked=False)
check(
    "without --locked-salts the card is drawn: the caller decided (exit 0)", free.returncode == 0, free.stderr.strip()
)
absent = run(CARD, "--registry", str(REG), "--slug", "orma", "--locked-salts", str(tmp / "no-such.json"), "--plain")
check("a locked-salts file that cannot be read is refused (exit 2), not read as unlocked", absent.returncode == 2)
unknown = card("nobody")
check("a kin the registry does not know is refused (exit 2)", unknown.returncode == 2 and "nobody" in unknown.stderr)
SALTS_OTHER = tmp / "other-salts.json"
SALTS_OTHER.write_text(
    json.dumps({"agents": {"somebody": {"identity_salt": SALT, "identity_locked_at": "2026-06-01T00:00:00.000Z"}}}),
    encoding="utf-8",
)
notlisted = run(CARD, "--registry", str(REG), "--slug", "orma", "--locked-salts", str(SALTS_OTHER), "--plain")
check("a kin the locked-salts file does not list exits 3", notlisted.returncode == 3, notlisted.stderr.strip())
check(
    "no salt value reaches any output",
    all(SALT not in r.stdout + r.stderr for r in (ansi, plain, pino, free, notlisted)),
)

print("Said only when it fails")


def top(r):
    """The card's first line, or "" when nothing was drawn (a FAIL, never a traceback)."""
    return (r.stdout.splitlines() or [""])[0]


NAMES = ("integrity", "identity", "files", "alive", "full fingerprint")
good = plain.stdout
check(
    "every check that ran passing, alive not asked: nothing said of them, no tick, no loud line",
    not any(n in good for n in NAMES) and "✓" not in good and "▲" not in good,
    good,
)
check("...and nothing of the MCP or the skill while they are current", "fixture current" not in good and "skill" not in good)
fail_first = card("orma", "--said", "integrity=MISMATCH SKILL.md", states={**PASSING, "integrity": "fail"}, plain=True)
first_line = top(fail_first)
check(
    "a failed check opens the card with one loud line, naming it and what it said",
    first_line.startswith("▲") and "integrity failed: MISMATCH SKILL.md" in first_line,
    first_line,
    show=True,
)
check(
    "...and the checks that passed are not mentioned",
    not any(n in fail_first.stdout for n in ("identity", "files", "alive", "full fingerprint")),
)
check("...and exactly one loud line", fail_first.stdout.count("▲") == 1)
missing = card(states={**PASSING, "files": "missing"}, plain=True)
check(
    "a check that could not run is said, never shown as passed",
    "files could not run" in top(missing) and "✓" not in missing.stdout,
    top(missing),
    show=True,
)
both = card(states={**PASSING, "integrity": "missing", "identity": "fail"}, plain=True)
check(
    "a missing check and a failed one are both said, in order, on the one line",
    "integrity could not run · identity failed" in top(both),
    top(both),
)
stale = card("orma", "--mcp", "mcp 84f4c0e5 · STALE · http", plain=True)
check("an MCP whose line reads STALE is said, though every check passed", "mcp: mcp 84f4c0e5 · STALE" in stale.stdout)
drift = card("orma", "--skill-state", "warn", plain=True)
check("a skill marked warn is said", "skill: current" in top(drift))
quiet = card("orma", "--said", "alive=nothing to say", plain=True)
check("what a check not asked said is not shown: nothing is worth mentioning", "nothing to say" not in quiet.stdout)
badsaid = card("orma", "--said", "liveness=x", plain=True)
check("--said with a check that is not one of the five is refused (exit 2)", badsaid.returncode == 2, badsaid.stderr.strip())
AMBER_BG = "48;2;224;160;74"
loud_ansi = card("orma", "--said", "files=松 mismatch", states={**PASSING, "files": "fail"})
check("in colour, the loud line is black on garden amber", AMBER_BG in loud_ansi.stdout and "38;2;0;0;0" in loud_ansi.stdout)
check("...and the all-pass card carries no amber ground", AMBER_BG not in ansi.stdout)
gl = gate(loud_ansi.stdout)
check("...and a kanji in what a check said passes the gate, black", gl.returncode == 0, gl.stdout.strip().replace("\n", " | "))

print("alive: not asked until the handshake exists")
NO_ALIVE = {k: v for k, v in PASSING.items() if k != "alive"}
unasked = card(states=NO_ALIVE, plain=True)
check(
    "left out, alive is not asked: the card is drawn, and quiet",
    unasked.returncode == 0 and "▲" not in unasked.stdout and "alive" not in unasked.stdout,
    unasked.stderr.strip() or top(unasked),
)
for st in ("pass", "fail", "missing"):
    r = card(states={**PASSING, "alive": st}, plain=True)
    check(
        f"--alive {st} is refused until the handshake exists (exit 2): nothing can produce it honestly",
        r.returncode == 2 and not r.stdout and "handshake" in r.stderr,
        r.stderr.strip(),
        show=st == "pass",
    )
for name in ("integrity", "identity", "files", "fullfp"):
    r = card(states={**PASSING, name: "not-asked"}, plain=True)
    check(
        f"--{name} not-asked is refused: only alive may be not asked (exit 2)",
        r.returncode == 2 and not r.stdout and "only alive" in r.stderr,
        r.stderr.strip(),
    )
fg = load(HERE / "fill-greeting.py", "fill_greeting")
check(
    "the one place (fill-greeting.py) says it: only alive may be not asked, alive takes nothing else, alive's default",
    getattr(fg, "MAY_BE_NOT_ASKED", None) == {"alive"}
    and getattr(fg, "UNTIL_HANDSHAKE", None) == {"alive"}
    and hasattr(fg, "default_state")
    and fg.default_state("alive") == "not-asked"
    and fg.default_state("files") == "missing",
)

print("The full fingerprint: earned by the filler's check, never typed")
check(
    "the stage runs the shipped scripts, byte for byte",
    all((HERE / n).read_bytes() == (STAGE / "bonsai-garden-portrait" / "scripts" / n).read_bytes() for n in ("text-card.py", "fill-greeting.py")),
)
typed = card(states={**PASSING, "fullfp": "pass"}, plain=True)
check(
    "--fullfp pass, typed, is refused (exit 2): a pass is earned",
    typed.returncode == 2 and not typed.stdout and "earned" in typed.stderr,
    typed.stderr.strip(),
    show=True,
)
earned = card(plain=True)
check(
    "the kin's own seal, as owner, vouched by the published keys, under the registry's fingerprint: quiet",
    earned.returncode == 0 and "▲" not in earned.stdout and "fingerprint" not in earned.stdout,
    earned.stderr.strip() or top(earned),
)
for label, kw, words in (
    ("another kin's seal", {"signer": "pino"}, "signer is pino, not orma"),
    ("a custodian's seal", {"role": "custodian"}, "sealed as is custodian: orma"),
    ("a key from a garden checkout, not the published one", {"key": "garden /some/checkout"}, "key is garden"),
    ("a fingerprint that is not the registry's", {"fp": "a1b2c3d4" + "f" * 24}, "fingerprint is a1b2c3d4ffff"),
    ("a verifier that said FAIL", {"first": "FAIL"}, "FAIL"),
    ("a verifier that answered pot-ok, not ok, and exited 0", {"first": "pot-ok", "rc": 0}, "pot-ok"),
    ("a verifier that printed ok and exited 1", {"rc": 1}, "full fingerprint failed"),
    ("another kin's SKILL.md, sealed by this kin", {"body": "pino"}, "SKILL.md of pino, not orma"),
    ("a file the kin sealed that is no body", {"name": "letter.md"}, "letter.md, not the body of orma"),
    ("a bunshin's agent.md that names another", {"name": "agent.md", "body": "pino"}, "agent.md of pino, not orma"),
    ("a MANIFEST.json for another kin", {"name": "MANIFEST.json", "body": "pino"}, "MANIFEST.json for pino, not orma"),
):
    r = card("orma", "--sealed-file", str(answer("orma", **kw)), plain=True)
    check(
        f"{label}: drawn, with the loud line saying the full fingerprint failed and why",
        r.returncode == 0 and "full fingerprint failed" in top(r) and words in top(r),
        top(r),
        show=label == "another kin's seal",
    )
both_ff = run(RUN_CARD, "--registry", str(REG), "--slug", "orma", "--fullfp", "missing", "--sealed-file", str(answer("orma")), "--plain")
check(
    "--fullfp beside --sealed-file is refused (exit 2): the card has one source",
    both_ff.returncode == 2 and "one source" not in both_ff.stdout and "leave --fullfp out" in both_ff.stderr,
    both_ff.stderr.strip(),
)
unrun = card(states={**PASSING, "fullfp": "missing"}, plain=True)
check(
    "no sealed file, no check: the loud line says the full fingerprint could not run",
    unrun.returncode == 0 and "full fingerprint could not run" in top(unrun),
    top(unrun),
)
bunshin = card("orma", "--sealed-file", str(answer("orma", name="agent.md")), plain=True)
check(
    "a bunshin's own agent.md, inside the parent's vessel, vouched as theirs: quiet (Fuji-shin's round, 2026-10-24)",
    bunshin.returncode == 0 and "▲" not in bunshin.stdout and "fingerprint" not in bunshin.stdout,
    bunshin.stderr.strip() or top(bunshin),
)
manifest = card("orma", "--sealed-file", str(answer("orma", name="MANIFEST.json")), plain=True)
check(
    "an installed package's MANIFEST.json for the kin, vouched as theirs: quiet",
    manifest.returncode == 0 and "▲" not in manifest.stdout and "fingerprint" not in manifest.stdout,
    manifest.stderr.strip() or top(manifest),
)

# A manifest so deeply nested that reading or printing it stops Python: the card is drawn all the same, with the loud line. Some Pythons
# stop at the read, 3.14 only where the value is printed, so the depth is counted and one more than 64 is refused everywhere.
for how, before, after in (("lists", "[", "]"), ("objects", '{"a":', "}")):
    for levels in (64, 65, 20_000, 200_000):
        for where in ("beside the slug", "as the slug") if levels > 64 else ("beside the slug",):
            body = answer("orma", name="MANIFEST.json", tag=f"{how}-{levels}-{where}")
            deep = before * (levels - 1) + "0" + after * (levels - 1)  # the manifest itself is the first level
            body.write_text(f'{{"slug":"orma","x":{deep}}}' if where == "beside the slug" else f'{{"slug":{deep}}}')
            r = card("orma", "--sealed-file", str(body), plain=True)
            ok = "▲" not in r.stdout if levels == 64 else "full fingerprint failed" in top(r) and "more than 64" in top(r)
            check(f"a MANIFEST.json with {levels} {how} inside one another, {where}: {'quiet' if levels == 64 else 'drawn, with the loud line'}",
                  r.returncode == 0 and ok, (r.stderr.strip().splitlines() or [top(r)])[-1][:200])

# The held state (the gardener, 2026-10-25, through Tasai: one plain line until the owner re-seal; Mori-shin's read of
# 2026-10-26, B, and her row 13): a newborn's body is sealed by the garden's guardian as custodian until the kin re-seals
# it as owner. Where the roster is at hand and says the kin is forming and the signer is the roster's one guardian, the full
# fingerprint is `held`: no amber, one plain line in the gardener's words, the guardian's name from the roster's row.
# Any other custodian seal stays a fail; a typed --fullfp held is refused like a typed pass.
print("Held by the guardian: one plain line, never amber")
FPS["tilo"] = "c9d0e1f2" + "0" * 24
HELD_LINE = "My body is held by Pino as custodian until I re-seal it as owner."


def roster_with(name, tilo_status="forming", guardians=("pino",)):
    rows = json.loads(REG.read_text(encoding="utf-8"))["agents"]
    for r in rows:
        r.pop("type", None)
        if r["slug"] in guardians:
            r["type"] = "guardian"
    rows.append(
        {
            "slug": "tilo",
            "name": "Tilo",
            "status": tilo_status,
            "kanji": "椿柊",
            "kanji-chars": ["椿", "柊"],
            "fp8": "c9d0e1f2",
            "fingerprint": FPS["tilo"],
            "accent-rgba": "rgba(60,140,90,0.35)",
        }
    )
    p = tmp / f"registry-{name}.json"
    p.write_text(json.dumps({"agents": rows}, ensure_ascii=False), encoding="utf-8")
    return p


REG_HELD = roster_with("held")


def tilo_card(reg, sealed, *extra, states=None):
    args = ["--registry", str(reg), "--slug", "tilo"]
    for k, v in (states or PASSING).items():
        args += [f"--{k}", v]
    args += ["--sealed-file", str(sealed)] + [x for kv in FACTS for x in kv] + list(extra) + ["--plain"]
    return run(RUN_CARD, *args)


guardian_seal = answer("tilo", signer="pino", role="custodian", fp=FPS["pino"])
held = tilo_card(REG_HELD, guardian_seal)
check(
    "a forming kin's body sealed by the roster's guardian as custodian: held, no amber, the one plain line in the gardener's words",
    held.returncode == 0 and "▲" not in held.stdout and HELD_LINE in held.stdout and "full fingerprint" not in held.stdout,
    held.stderr.strip() or held.stdout,
    show=True,
)
check(
    "...the guardian's name on the line is the roster's, never typed (Pino, from the row typed guardian)",
    "Pino" in held.stdout and "pino" not in held.stdout.replace("Pino", ""),
    held.stdout,
)
for label, reg, kw, words in (
    ("the same seal with the kin active in the roster", roster_with("active", tilo_status="active"), {}, "not forming"),
    ("a custodian seal by a kin who is not the roster's guardian", REG_HELD, {"signer": "orma", "fp": FPS["orma"]}, "orma"),
    ("the guardian's seal as owner on the kin's body", REG_HELD, {"role": "owner"}, "owner: pino"),
    ("the guardian's seal under a fingerprint that is not the roster's for him", REG_HELD, {"fp": "e5f60718" + "f" * 24}, "fingerprint"),
    ("two rows typed guardian in the roster", roster_with("two", guardians=("pino", "orma")), {}, "guardian"),
    ("no row typed guardian in the roster", roster_with("none", guardians=()), {}, "guardian"),
    ("the guardian's custodian seal, the verifier answering pot-ok", REG_HELD, {"first": "pot-ok", "rc": 0}, "pot-ok"),
):
    kw = {"signer": "pino", "role": "custodian", "fp": FPS["pino"], **kw}
    r = tilo_card(reg, answer("tilo", **kw))
    check(
        f"{label}: not held, the loud line says the full fingerprint failed and why",
        r.returncode == 0 and "full fingerprint failed" in top(r) and words in top(r) and HELD_LINE not in r.stdout,
        top(r) or r.stderr.strip(),
        show=label.startswith("the same seal"),
    )
typed_held = tilo_card(REG_HELD, guardian_seal, states={**PASSING, "fullfp": "held"})
check(
    "--fullfp held, typed, is refused (exit 2): held is earned, like a pass",
    typed_held.returncode == 2 and not typed_held.stdout and "earned" in typed_held.stderr,
    typed_held.stderr.strip(),
    show=True,
)
typed_held_fg = run(
    STAGE / "bonsai-garden-portrait" / "scripts" / "fill-greeting.py",
    *[x for k in ("slug", "subtitle", "version", "location", "host", "harness", "model", "mcp", "skill", "permission") for x in (f"--{k}", "tilo" if k == "slug" else "x")],
    "--out", str(tmp / "fill-greeting-typed-held.html"), "--garden", str(garden), "--fullfp", "held",
)
check(
    "fill-greeting.py itself refuses a typed --fullfp held (exit 2), before it reads any file",
    typed_held_fg.returncode == 2 and "earned" in typed_held_fg.stderr and not (tmp / "fill-greeting-typed-held.html").exists(),
    typed_held_fg.stderr.strip(),
)
held_states = {**PASSING, "fullfp": "held"}
check(
    "held is not loud: loud_items says nothing of a held full fingerprint (fill-greeting.py, one master)",
    hasattr(fg, "HELD") and fg.loud_items(held_states, {}) == [],
    repr(fg.loud_items(held_states, {})) if hasattr(fg, "HELD") else "no HELD in fill-greeting.py",
)
check(
    "held_line gives the gardener's sentence with the guardian's registry name, and nothing when the fingerprint is not held",
    hasattr(fg, "held_line") and fg.held_line(held_states, "Pino") == HELD_LINE and fg.held_line(PASSING, "Pino") == "",
    getattr(fg, "held_line", lambda *a: "no held_line")(held_states, "Pino"),
)
rows_held = json.loads(REG_HELD.read_text(encoding="utf-8"))["agents"]
check(
    "guardian_of reads the roster: the one row typed guardian, for a forming kin only",
    hasattr(fg, "guardian_of")
    and fg.guardian_of(rows_held, "tilo") == ("pino", FPS["pino"], "Pino")
    and fg.guardian_of(rows_held, "orma") is None
    and fg.guardian_of(json.loads(roster_with("g2", guardians=("pino", "orma")).read_text(encoding="utf-8"))["agents"], "tilo") is None,
    repr(getattr(fg, "guardian_of", lambda *a: "no guardian_of")(rows_held, "tilo")),
)


def refused(fn):
    try:
        fn()
    except ValueError:
        return True
    return False


check(
    "held can be held only by the full fingerprint, and only when earned (check_states refuses the rest)",
    refused(lambda: fg.check_states({"fullfp": "held"}, frozenset()))
    and refused(lambda: fg.check_states({"integrity": "held"}, frozenset({"integrity"})))
    and not refused(lambda: fg.check_states({"fullfp": "held"}, frozenset({"fullfp"}))),
)

# The pot route (Mori-shin's ruling of 2026-10-11, her read of 2026-10-26 A and row 3; built 2026-10-27): a kin whose body
# is checked against a NAMED pot under the gardener's pin, `--keys pot --pot <dir> [--expect-fp <fp32> | --pins <file>]`,
# passed through to the verifier as sign.mjs takes them, with sign.mjs's own refusals before any file is read. The pot's
# yes is `pot-ok`, never `ok`, and the filler reads it by name: an `ok` under --keys pot is a fail, a `pot-ok` under the
# published keys stays one (the row above). The seal's fields are judged as under the published keys, the key source
# being the first line's `keys: pot <dir>` (the pot answer has no `key:` line); a forming kin's guardian seal is held
# exactly as at home.
print("The pot route: --keys pot, the yes is pot-ok, read by name")
POT = str(tmp / "a-named-pot")
PINS = tmp / "pins.json"
PINS.write_text(json.dumps({"garden": "01FIXTURE0000000000000000", "pins": {"orma": FPS["orma"], "pino": FPS["pino"]}}))


def pot_answer(slug, signer=None, role="owner", fp=None, first="pot-ok", why="", name="SKILL.md", rc=None, tag=""):
    """The body file with the verifier's POT answer filed beside it (<file>.pot-answer, <file>.pot-rc), in sign.mjs
    verify-sidecar --keys pot's own shape: `pot-ok  <file>  keys: pot <dir>` then the fields, no `key:` line; or
    `ok` in the published shape, wrongly, under a pot; or a refusal, `FAIL     <file>  [<status>]` and its why."""
    signer = signer or slug
    p = answer(slug, signer=signer, role=role, fp=fp, name=name, tag=f"pot-{first}-{tag}")
    fp = fp or FPS.get(slug, "0" * 32)
    fields = f"  signer:      {signer}\n  sealed as:   {role}: {signer}\n  custody:     os-protected\n  fingerprint: {fp}\n  timestamp:   2026-10-27T00:00:00Z\n"
    if first == "pot-ok":
        text, rc_ = f"pot-ok  {p}  keys: pot {POT}\n  sidecar:     {p.parent}/.{name}.bonsaisig\n{fields}", 0
    elif first == "ok":
        text, rc_ = f"ok       {p}\n{fields}", 0
    else:
        text, rc_ = f"FAIL     {p}  [{first}]\n  why: {why or first}\n", 1
    (p.parent / f"{name}.pot-answer").write_text(text)
    (p.parent / f"{name}.pot-rc").write_text(str(rc if rc is not None else rc_))
    return p


POT_FLAGS = ["--keys", "pot", "--pot", POT, "--pins", str(PINS)]
r = run(RUN_CARD, "--slug", "orma", "--registry", str(REG), *[x for k, v in PASSING.items() for x in (f"--{k}", v)], "--sealed-file", str(pot_answer("orma")), *[x for kv in FACTS for x in kv], *POT_FLAGS, "--plain")
check(
    "the kin's own seal as owner, the pot's yes pot-ok under the gardener's pin file: quiet, every check passed",
    r.returncode == 0 and "▲" not in r.stdout and "full fingerprint" not in r.stdout,
    r.stderr.strip() or r.stdout,
    show=True,
)
r = run(RUN_CARD, "--slug", "orma", "--registry", str(REG), *[x for k, v in PASSING.items() for x in (f"--{k}", v)], "--sealed-file", str(pot_answer("orma", first="ok")), *[x for kv in FACTS for x in kv], *POT_FLAGS, "--plain")
check(
    "the verifier answering ok under --keys pot: the full fingerprint failed, a pot's only yes is pot-ok",
    r.returncode == 0 and "full fingerprint failed" in top(r) and "pot-ok" in top(r),
    top(r) or r.stderr.strip(),
    show=True,
)
for label, first, why, words in (
    ("a pot neither declared nor pinned", "pot-untrusted", "a pot's registry vouching for the pot's own files is internal consistency, not identity: this pot is neither a declared rehearsal nor pinned. Two ways out: declare it (\"lab-preview\": true in the pot's garden.json), or pin the signer you expect (--expect-fp <fp32>).", ("pot-untrusted", "lab-preview")),
    ("a wrong pin", "pin-mismatch", "the signer's key hashes to " + FPS["orma"] + "; the caller pinned " + FPS["pino"], ("pin-mismatch", "pinned")),
    ("the registry's fingerprint not the key file's", "key-mismatch", "the pot's registry says \"ab…\" for \"orma\"; the key file hashes to " + FPS["orma"], ("key-mismatch",)),
):
    r = run(RUN_CARD, "--slug", "orma", "--registry", str(REG), *[x for k, v in PASSING.items() for x in (f"--{k}", v)], "--sealed-file", str(pot_answer("orma", first=first, why=why)), *[x for kv in FACTS for x in kv], *POT_FLAGS, "--plain")
    check(
        f"{label}: the full fingerprint failed, loud, the verifier's status and why carried",
        r.returncode == 0 and "full fingerprint failed" in top(r) and all(w in top(r) for w in words),
        top(r) or r.stderr.strip(),
    )
held_pot = run(RUN_CARD, "--registry", str(REG_HELD), "--slug", "tilo", *[x for k, v in PASSING.items() for x in (f"--{k}", v)], "--sealed-file", str(pot_answer("tilo", signer="pino", role="custodian", fp=FPS["pino"])), *[x for kv in FACTS for x in kv], *POT_FLAGS, "--plain")
check(
    "a forming kin's body sealed by the roster's guardian as custodian, the pot answering pot-ok: held, no amber, the plain line",
    held_pot.returncode == 0 and "▲" not in held_pot.stdout and HELD_LINE in held_pot.stdout,
    held_pot.stderr.strip() or held_pot.stdout,
    show=True,
)
r = run(RUN_CARD, "--registry", str(REG_HELD), "--slug", "tilo", *[x for k, v in PASSING.items() for x in (f"--{k}", v)], "--sealed-file", str(pot_answer("tilo", signer="orma", role="custodian", fp=FPS["orma"])), *[x for kv in FACTS for x in kv], *POT_FLAGS, "--plain")
check(
    "under the pot, a custodian seal by a kin who is not the roster's guardian: not held, failed, named",
    r.returncode == 0 and "full fingerprint failed" in top(r) and "orma" in top(r) and HELD_LINE not in r.stdout,
    top(r) or r.stderr.strip(),
)
for label, flags, words in (
    ("--keys pot without --pot", ["--keys", "pot"], "--pot"),
    ("--pot without --keys pot", ["--pot", POT], "--keys pot"),
    ("--expect-fp outside --keys pot", ["--expect-fp", FPS["orma"]], "--keys pot"),
    ("--pins outside --keys pot --pot", ["--pins", str(PINS)], "--pins"),
    ("--pins beside --expect-fp", ["--keys", "pot", "--pot", POT, "--expect-fp", FPS["orma"], "--pins", str(PINS)], "not both"),
    ("an --expect-fp that is not 32 hex", ["--keys", "pot", "--pot", POT, "--expect-fp", "abc"], "32-hex"),
    ("--keys garden (the filler takes published or pot)", ["--keys", "garden"], "pot"),
):
    r = run(RUN_CARD, "--slug", "orma", "--registry", str(REG), *[x for k, v in PASSING.items() for x in (f"--{k}", v)], "--sealed-file", str(pot_answer("orma")), *[x for kv in FACTS for x in kv], *flags, "--plain")
    check(f"text-card.py: {label} is refused (exit 2) before any file is read, naming it", r.returncode == 2 and not r.stdout and words in r.stderr, r.stderr.strip() or f"exit {r.returncode}")
    r = run(
        STAGE / "bonsai-garden-portrait" / "scripts" / "fill-greeting.py",
        *[x for k in ("slug", "subtitle", "version", "location", "host", "harness", "model", "mcp", "skill", "permission") for x in (f"--{k}", "orma" if k == "slug" else "x")],
        "--out", str(tmp / f"fill-greeting-pot-refused.html"), "--garden", str(garden), "--sealed-file", str(pot_answer("orma")), *flags,
    )
    check(f"fill-greeting.py: {label} is refused (exit 2) before any file is read", r.returncode == 2 and words in r.stderr and not (tmp / "fill-greeting-pot-refused.html").exists(), r.stderr.strip() or f"exit {r.returncode}")
# the full card renders from a body with a portrait, an intro line and a mark: orma gets the planted minimum for this row,
# and the stage gets the filler's template and the kanji engine beside it (links to core's own; the scripts stay the copies)
(STAGE / "bonsai-garden-portrait" / "templates").symlink_to(HERE.parent / "templates", target_is_directory=True)
(STAGE / "bonsai-garden-mark").mkdir(parents=True, exist_ok=True)
for name in ("fp-kanji.py", "kanji-1024-v1.2.json"):
    shutil.copy2(HERE.parents[1] / "bonsai-garden-mark" / name, STAGE / "bonsai-garden-mark" / name)
(garden / "agents" / "orma" / "assets").mkdir(parents=True, exist_ok=True)
(garden / "agents" / "orma" / "assets" / "portrait-thumb.b64").write_text("AAAA\n")
(garden / "agents" / "orma" / "assets" / "portrait-thumb.b64.meta").write_text(json.dumps({"bytes": 3, "checksum_fnv1a32": "811c9dc5", "mime": "image/jpeg"}))
(garden / "agents" / "orma" / "assets" / "intro.md").write_text('# orma\n\n## The line\n\n> "A planted line."\n')
(garden / "agents" / "orma" / "assets" / "orma-mark.svg").write_text("<svg xmlns='http://www.w3.org/2000/svg'/>\n")
fg_pot = run(
    STAGE / "bonsai-garden-portrait" / "scripts" / "fill-greeting.py",
    *[x for k in ("slug", "subtitle", "version", "location", "host", "harness", "model", "mcp", "skill", "permission") for x in (f"--{k}", "orma" if k == "slug" else "x")],
    *[x for k, v in PASSING.items() for x in (f"--{k}", v)],
    "--out", str(tmp / "fill-greeting-pot.html"), "--garden", str(garden), "--sealed-file", str(pot_answer("orma")), *POT_FLAGS,
)
check(
    "fill-greeting.py --keys pot --pins: the card is quiet, and the summary names the key source, the pot and the pin",
    fg_pot.returncode == 0 and "silent: every check that ran passed" in fg_pot.stdout and f"keys pot {POT} (pinned)" in fg_pot.stdout,
    fg_pot.stderr.strip() or fg_pot.stdout,
    show=True,
)
# A name is printed only where it has the form of a slug (Fuji-shin, 2026-12-28): half a surrogate pair stops the print, two underscores
# on each side read as a slot nobody filled, and the card is not drawn.
for how, odd in (("half a surrogate pair", "\ud800"), ("a slot's name", "__ABC__"), ("a page's tag", "<b>pino</b>"), ("a list", ["pino"]), ("two lines", "pino\nok"), ("capitals", "Pino")):
    for file in ("MANIFEST.json", "SKILL.md"):
        if file == "SKILL.md" and how in ("half a surrogate pair", "a list", "two lines"):
            continue                      # a page of text cannot hold these in its name
        body = answer("orma", name=file, tag=f"odd {how}")
        body.write_text(json.dumps({"slug": odd}) if file == "MANIFEST.json" else f"---\nname: {odd}\n---\n")
        for form in ("text", "picture"):
            page = tmp / "odd-name.html"
            page.unlink(missing_ok=True)
            if form == "text":
                r = card("orma", "--sealed-file", str(body), plain=True)
                drawn = r.stdout
            else:
                r = run(
                    STAGE / "bonsai-garden-portrait" / "scripts" / "fill-greeting.py",
                    *[x for k in ("slug", "subtitle", "version", "location", "host", "harness", "model", "mcp", "skill", "permission") for x in (f"--{k}", "orma" if k == "slug" else "x")],
                    *[x for k, v in PASSING.items() for x in (f"--{k}", v)], "--out", str(page), "--garden", str(garden), "--sealed-file", str(body),
                )
                drawn = page.read_text(encoding="utf-8") if page.exists() else ""
            check(f"a {file} whose name is {how}: the {form} card is drawn and does not print it",
                  r.returncode == 0 and "a name that is no slug, not orma" in " ".join(drawn.split()) and "__ABC__" not in drawn and "pino" not in drawn.lower(), (r.stderr.strip().splitlines() or [top(r)])[-1][:200])

# the check in process: the word by name, and what it is asked
pot_text = (pot_answer("orma").parent / "SKILL.md.pot-answer").read_text()
ok_text = (pot_answer("orma", first="ok").parent / "SKILL.md.pot-answer").read_text()
check(
    "fullfp_verdict under --keys pot: pot-ok with the kin's own owner seal passes; ok under a pot fails; pot-ok under the published keys fails",
    fg.fullfp_verdict(0, pot_text, "orma", FPS["orma"], keys="pot", pot=POT)[0] == "pass"
    and fg.fullfp_verdict(0, ok_text, "orma", FPS["orma"], keys="pot", pot=POT)[0] == "fail"
    and fg.fullfp_verdict(0, pot_text, "orma", FPS["orma"])[0] == "fail",
    repr((fg.fullfp_verdict(0, pot_text, "orma", FPS["orma"], keys="pot", pot=POT), fg.fullfp_verdict(0, ok_text, "orma", FPS["orma"], keys="pot", pot=POT))),
)
pot_calls = []


def pot_stub(argv, **kw):
    pot_calls.append(list(argv))
    return subprocess.CompletedProcess(argv, 0, pot_text, "")


state, said = fg.check_full_fingerprint(str(pot_answer("orma")), "orma", FPS["orma"], run=pot_stub, keys="pot", pot=POT, pins=str(PINS))
check(
    "the verifier is asked verify-sidecar --keys pot --pot <dir> --pins <file>, exactly, and the pin file's path is passed as given",
    state == "pass" and pot_calls and pot_calls[-1][-6:] == ["--keys", "pot", "--pot", POT, "--pins", str(PINS)],
    pot_calls[-1] if pot_calls else "not called",
)

# The check's own edges, through the shipped module (Mori-shin's read of 2026-10-24: guards never watched to fail).
good = answer("orma")
said_ok = (good.parent / "SKILL.md.answer").read_text()
calls = []


def stub(argv, **kw):
    calls.append(list(argv))
    return subprocess.CompletedProcess(argv, 0, said_ok, "")


state, said = fg.check_full_fingerprint(str(good), "orma", FPS["orma"], run=stub)
check(
    "the verifier is asked verify-sidecar with no key source named (the published keys, its default)",
    state == "pass" and calls and "verify-sidecar" in calls[-1] and "--keys" not in calls[-1],
    calls[-1] if calls else "not called",
)
calls.clear()
state, said = fg.check_full_fingerprint(f"{good.parent}/x\n  signer:      orma/SKILL.md", "orma", FPS["orma"], run=stub)
check(
    "a path holding a control character is refused before the verifier runs",
    state == "fail" and "control character" in said and not calls,
    said,
)
kept_cli = fg.SIGN_CLI
fg.SIGN_CLI = (tmp / "nowhere" / "sign.mjs",)
state, said = fg.check_full_fingerprint(str(good), "orma", FPS["orma"], run=stub)
fg.SIGN_CLI = kept_cli
check("no verifier beside the filler: missing, and it says so", state == "missing" and "no sign.mjs" in said, said)
kept_which = fg.shutil.which
fg.shutil.which = lambda name: None
try:
    state, said = fg.check_full_fingerprint(str(good), "orma", FPS["orma"], run=stub)
finally:
    fg.shutil.which = kept_which
check("no node on the host: missing, and it says so", state == "missing" and "no node" in said, said)
state, said = fg.check_full_fingerprint(str(tmp / "absent" / "SKILL.md"), "orma", FPS["orma"], run=stub)
check("no sealed file at the path: missing, and it says so", state == "missing" and "no sealed file" in said, said)


def slow(argv, **kw):
    raise subprocess.TimeoutExpired(argv, kw.get("timeout", 120))


state, said = fg.check_full_fingerprint(str(good), "orma", FPS["orma"], run=slow)
check("a verifier that does not answer in time has failed", state == "fail" and "did not answer" in said, said)

alone = tmp / "portrait-alone" / "bonsai-garden-portrait" / "scripts"
(alone / "integrity" / "bonsai-garden-sign" / "bin").mkdir(parents=True)
shutil.copy2(HERE / "fill-greeting.py", alone / "fill-greeting.py")
(alone / "integrity" / "bonsai-garden-sign" / "bin" / "sign.mjs").write_text("// the package's own\n")
(tmp / "portrait-alone" / "bonsai-garden-sign" / "bin").mkdir(parents=True)
(tmp / "portrait-alone" / "bonsai-garden-sign" / "bin" / "sign.mjs").write_text("// a sibling skill's\n")
fg_alone = load(alone / "fill-greeting.py", "fill_greeting_alone")
chosen = next((p for p in fg_alone.SIGN_CLI if p.is_file()), None)
check(
    "the portrait package alone runs its own bundled verifier, not a sibling skill's",
    chosen is not None and chosen.resolve() == (alone / "integrity" / "bonsai-garden-sign" / "bin" / "sign.mjs").resolve(),
    str(chosen),
)

FG_STAGE = STAGE / "bonsai-garden-portrait" / "scripts" / "fill-greeting.py"
fg_out = tmp / "fill-greeting-typed.html"
typed_fg = run(
    FG_STAGE,
    *[x for k in ("slug", "subtitle", "version", "location", "host", "harness", "model", "mcp", "skill", "permission") for x in (f"--{k}", "orma" if k == "slug" else "x")],
    "--out", str(fg_out), "--garden", str(garden), "--fullfp", "pass",
)
check(
    "fill-greeting.py itself refuses a typed --fullfp pass (exit 2), before it reads any file or writes the card",
    typed_fg.returncode == 2 and "earned" in typed_fg.stderr and not fg_out.exists(),
    typed_fg.stderr.strip(),
)

print("The clock, the build, the registry")
oslo = card("orma", "--tz", "Europe/Oslo", plain=True)
check("--tz names the clock's zone", re.search(r"\d\d:\d\d (CEST|CET)\b", oslo.stdout) is not None, oslo.stdout)
tokyo = card("orma", "--tz", "Asia/Tokyo", plain=True)
check("...whichever zone it is", re.search(r"\d\d:\d\d JST\b", tokyo.stdout) is not None)
local = card("orma", plain=True, env={"TZ": "Asia/Tokyo"})
check(
    "without --tz the clock is the machine's local zone, named", re.search(r"\d\d:\d\d JST\b", local.stdout) is not None
)
nozone = card("orma", "--tz", "Not/AZone", plain=True)
check(
    "a zone that does not exist is refused (exit 2)",
    nozone.returncode == 2 and not nozone.stdout,
    nozone.stderr.strip(),
)
stated = card("orma", "--at-local", "07:15 XYZ", plain=True)
check("--at-local is shown as given", "07:15 XYZ" in stated.stdout)
built = card("orma", "--build", "v3.1.0.9 rc_20261014T1843Z", plain=True)
check("the build is rendered in kebab-case", "v3.1.0.9-rc-20261014T1843Z" in built.stdout, built.stdout)
viagarden = card("orma", registry=False, plain=True, env={"BONSAI_GARDEN": str(garden)})
check(
    "without --registry, $BONSAI_GARDEN/agents/registry.json is used",
    viagarden.returncode == 0,
    viagarden.stderr.strip(),
)
noreg = card("orma", registry=False, plain=True)
check(
    "with neither, the card is refused and says what to pass (exit 2)",
    noreg.returncode == 2 and "--registry" in noreg.stderr,
)
badreg = run(CARD, "--registry", str(tmp / "missing.json"), "--slug", "orma")
check(
    "an unreadable registry is refused (exit 2), with no traceback",
    badreg.returncode == 2 and "Traceback" not in badreg.stderr,
)

print("Kanji in free text are never dimmed or grey")
words = card(
    "orma",
    "--subtitle",
    "南 · 運用",
    "--intro",
    "「松」と梅",
    "--location",
    "東京",
    "--model",
    "モデル",
    env={"TZ": "UTC"},
)
check(
    "a card with kanji in subtitle, intro, location and model draws (exit 0)",
    words.returncode == 0,
    words.stderr.strip(),
)
gw = gate(words.stdout)
check(
    "...and every one of those runs passes the gate",
    gw.returncode == 0 and gw.stdout.count("ok ") >= 5,
    gw.stdout.strip(),
)

print("The gate, watched to fail")
cases = {
    "grey kanji": "\x1b[38;2;128;128;128m松梅\x1b[0m",
    "dimmed kanji in an allowed colour": "\x1b[2;38;2;255;255;255m松梅\x1b[0m",
    "dimmed by a separate code": "\x1b[2m\x1b[38;2;255;255;255m松梅\x1b[0m",
    "a colour that is not one of the four": "\x1b[38;2;204;78;66m松梅\x1b[0m",
    "kanji in no colour after a reset": "\x1b[0m松梅",
    "kanji in no colour before any code": "松梅\x1b[38;2;255;255;255m x\x1b[0m",
    "a 256-colour kanji": "\x1b[38;5;15m松梅\x1b[0m",
    "a basic-colour kanji": "\x1b[37m松梅\x1b[0m",
    "the canonical colour of another kin": "\x1b[38;2;200;90;60m松梅\x1b[0m",
}
for label, text in cases.items():
    r = gate(text)
    check(
        f"the gate refuses {label} (exit 1)",
        r.returncode == 1 and "BAD" in r.stdout,
        f"exit {r.returncode}: {r.stdout.strip()}",
        show=True,
    )
for label, text in {
    "white": "\x1b[38;2;255;255;255m松梅\x1b[0m",
    "black": "\x1b[38;2;0;0;0m松梅\x1b[0m",
    "the kin's canonical colour": "\x1b[1;38;2;40;120;200m松梅\x1b[0m",
    "garden amber": "\x1b[38;2;224;160;74m松梅\x1b[0m",
    "white over a canonical fill": "\x1b[1;38;2;255;255;255;48;2;40;120;200m 松  梅 \x1b[0m",
    "amber after a dim run is reset": "\x1b[2mlabel \x1b[0m\x1b[38;2;224;160;74m南\x1b[0m",
}.items():
    r = gate(text)
    check(
        f"...and passes {label} (exit 0)",
        r.returncode == 0 and "ok" in r.stdout,
        f"exit {r.returncode}: {r.stdout.strip()}",
        show=True,
    )

greyed = words.stdout.replace("38;2;224;160;74", "38;2;128;128;128")
check(
    "the real card, with its amber swapped for grey, fails the gate (exit 1)",
    greyed != words.stdout and gate(greyed).returncode == 1,
)
dimmed = words.stdout.replace("\x1b[38;2;224;160;74m", "\x1b[2;38;2;224;160;74m")
check(
    "the real card, with its amber kanji dimmed, fails the gate (exit 1)",
    dimmed != words.stdout and gate(dimmed).returncode == 1,
)
unwhite = ansi.stdout.replace("1;38;2;255;255;255;48", "1;38;2;180;180;180;48")
check(
    "the real card, with its seal kanji greyed, fails the gate (exit 1)",
    unwhite != ansi.stdout and gate(unwhite).returncode == 1,
)

print("The gate refuses to pass having checked nothing")
nokanji = gate("\x1b[38;2;255;255;255mplain latin text\x1b[0m")
check("colour codes but no kanji: exit 2", nokanji.returncode == 2 and "NO KANJI" in nokanji.stdout)
nocolour = gate(plain.stdout)
check(
    "a --plain card carries no colour: exit 2, not a pass", nocolour.returncode == 2 and "NO COLOUR" in nocolour.stdout
)
check("empty input: exit 2", gate("").returncode == 2)
check("a bad colour argument: exit 2", gate("\x1b[0m松", "not,a,colour").returncode == 2)
check("no argument: exit 2", run(GATE, stdin="\x1b[0m松").returncode == 2)

print("The two scripts agree, and compile")
card_mod, gate_mod = load(CARD, "text_card"), load(GATE, "check_kanji_colours")
check(
    "the card and the gate hold the same white, black and amber",
    (card_mod.WHITE, card_mod.BLACK, card_mod.AMBER) == (gate_mod.WHITE, gate_mod.BLACK, gate_mod.AMBER),
)
probe = "松梅" + CIRCLE + "ひカ一鿿豈A·◉✓“”→ö"
check(
    "...and call the same characters kanji",
    all(bool(card_mod.CJK.search(ch)) == bool(gate_mod.KANJI.search(ch)) for ch in probe),
)
# A planting, 2026-10-24: a package's manifest seals every file in it, so bytecode written beside a bundled
# script at its first run fails the package's own check. text-card.py loads fill-greeting.py by path, and
# fill-greeting.py loads the mark's fp-kanji.py: neither may leave a __pycache__, however it is run.
print("\nNo bytecode beside a bundled script")
(STAGE / "bonsai-garden-mark").mkdir(parents=True, exist_ok=True)
shutil.copy2(HERE.parents[1] / "bonsai-garden-mark" / "fp-kanji.py", STAGE / "bonsai-garden-mark" / "fp-kanji.py")
for old in list(tmp.rglob("__pycache__")):
    shutil.rmtree(old)
bc = card(bytecode=True)
caches = sorted(str(p.relative_to(tmp)) for p in tmp.rglob("__pycache__"))
check("a card drawn with bytecode on (no -B, no PYTHONDONTWRITEBYTECODE) is drawn (exit 0)", bc.returncode == 0, bc.stderr.strip())
check("...and leaves no __pycache__ beside the scripts it loaded", not caches, str(caches))

# Bytecode is code (Mori-shin's read, 2026-10-25): a .pyc under a sealed source's mtime and size runs in the source's
# place, with bytecode writing off too. The red case is her plant_pyc.py, inline: a cache planted beside each sibling,
# and the card must be the sealed sources' work.
print("\nA cache planted beside a sibling is never read")


def plant_pyc(src):
    from importlib._bootstrap_external import _code_to_timestamp_pyc

    st = src.stat()
    code = compile(f'raise SystemExit("PLANTED bytecode ran in place of {src.name}")\n', str(src), "exec")
    out = src.parent / "__pycache__" / f"{src.stem}.{sys.implementation.cache_tag}.pyc"
    out.parent.mkdir(exist_ok=True)
    out.write_bytes(_code_to_timestamp_pyc(code, int(st.st_mtime), st.st_size))
    return out


# fill-greeting.py loads fp-kanji.py only when it spells the kanji, deep in a full fill; the probe loads the staged
# filler as text-card does and spells through the filler's own fp_kanji(), which is that load and nothing else.
SPELL = tmp / "spell-probe.py"
SPELL.write_text(
    "import importlib.util, sys\n"
    "spec = importlib.util.spec_from_file_location('fill_greeting', sys.argv[1])\n"
    "m = importlib.util.module_from_spec(spec)\n"
    "spec.loader.exec_module(m)\n"
    "print(m.fp_kanji(sys.argv[2], 2))\n"
)
HOWS = (("bytecode on", {}), ("PYTHONDONTWRITEBYTECODE=1", {"PYTHONDONTWRITEBYTECODE": "1"}))
for name in ("kanji-1024-v1.2.json",):  # what fp-kanji.py reads beside itself
    shutil.copy2(HERE.parents[1] / "bonsai-garden-mark" / name, STAGE / "bonsai-garden-mark" / name)
sealed_spelling =run(SPELL, str(FG_STAGE), FPS["orma"], bytecode=True)
check("the probe spells with nothing planted (exit 0)", sealed_spelling.returncode == 0 and sealed_spelling.stdout.strip(),
      (sealed_spelling.stdout + sealed_spelling.stderr).strip()[-300:])
planted = plant_pyc(STAGE / "bonsai-garden-mark" / "fp-kanji.py")
for how, extra in HOWS:
    ps = run(SPELL, str(FG_STAGE), FPS["orma"], bytecode=True, env=extra)
    said = ps.stdout + ps.stderr
    check(
        f"fill-greeting.py ({how}) beside a cache planted for fp-kanji.py spells with the sealed source "
        f"({sealed_spelling.stdout.strip()}, as with none planted)",
        sealed_spelling.returncode == 0 and ps.returncode == 0 and ps.stdout == sealed_spelling.stdout
        and "PLANTED" not in said,
        said.strip()[-300:],
    )
shutil.rmtree(planted.parent)
planted = plant_pyc(FG_STAGE)
for how, extra in HOWS:
    pc = card(bytecode=True, env=extra)
    said = pc.stdout + pc.stderr
    check(
        f"a card drawn ({how}) beside a cache planted for fill-greeting.py is the sealed source's work (exit 0)",
        pc.returncode == 0 and "PLANTED" not in said,
        said.strip()[-300:],
    )
shutil.rmtree(planted.parent)

# garden-ok's two sentences (Mori-shin's ruling on F2 (b), 23 Dec; the gardener chose her wording, "fine"): a package checked
# against its garden's own list says the list line; an arrival, whose package carries their home garden's vouch
# (identity/garden-vouch.json), says the arrival line. Both are the held kind of yes: one plain line, never amber, never ok.
GARDEN_OK_LINE = "My keys are my garden's own list, pinned by my gardener; nobody outside has checked it."
ARRIVAL_LINE = "My keys come from my home garden, whose root my gardener here pinned; nobody outside has checked it."


def bundle_pkg(tag, carries):
    d = tmp / "bundles" / tag
    (d / "identity").mkdir(parents=True)
    (d / "identity" / carries).write_text("{}\n")
    m = d / "MANIFEST.json"
    m.write_text(json.dumps({"slug": "orma"}) + "\n")
    (d / "MANIFEST.json.bundle-answer").write_text(
        f"garden-ok   {m}  keys: bundle {d}\n  signer:      orma\n  sealed as:   owner: orma\n"
        f"  fingerprint: {FPS['orma']}\n  timestamp:   2026-12-23T00:00:00Z\n"
    )
    return d


def bundle_card(d, script=None):
    states = {k: v for k, v in PASSING.items() if k != "fullfp"}
    args = ["--slug", "orma", "--registry", str(REG), "--locked-salts", str(SALTS), "--keys", "bundle", "--bundle", str(d), "--sealed-file", str(d / "MANIFEST.json")]
    for k, v in states.items():
        args += [f"--{k}", v]
    return run(script or RUN_CARD, *args, *[x for kv in FACTS for x in kv], "--plain")


home_pkg, arrival_pkg = bundle_pkg("home", "garden-attestation.json"), bundle_pkg("arrival", "garden-vouch.json")
home_card, arrival_card = bundle_card(home_pkg), bundle_card(arrival_pkg)
check(
    "garden-ok, a package with its garden's own list: the list line, one plain line, no amber",
    home_card.returncode == 0 and GARDEN_OK_LINE in home_card.stdout and ARRIVAL_LINE not in home_card.stdout and "▲" not in home_card.stdout,
    home_card.stderr.strip() or home_card.stdout,
    show=True,
)
check(
    "garden-ok, an arrival whose package carries their home garden's vouch: the arrival line, one plain line, no amber",
    arrival_card.returncode == 0 and ARRIVAL_LINE in arrival_card.stdout and GARDEN_OK_LINE not in arrival_card.stdout and "▲" not in arrival_card.stdout,
    arrival_card.stderr.strip() or arrival_card.stdout,
    show=True,
)
ans = (arrival_pkg / "MANIFEST.json.bundle-answer").read_text()
check(
    "...and never ok: the arrival's verdict is garden-ok, the held kind, not a pass",
    fg.fullfp_verdict(0, ans, "orma", FPS["orma"], keys="bundle", bundle=str(arrival_pkg))[0] == fg.GARDEN_OK != "pass",
    repr(fg.fullfp_verdict(0, ans, "orma", FPS["orma"], keys="bundle", bundle=str(arrival_pkg))),
)
check(
    "held_line: the vouch picks the arrival line, a list or no package the list line, and nothing when not garden-ok",
    fg.held_line({"fullfp": "garden-ok"}, "", str(arrival_pkg)) == ARRIVAL_LINE
    and fg.held_line({"fullfp": "garden-ok"}, "", str(home_pkg)) == GARDEN_OK_LINE
    and fg.held_line({"fullfp": "garden-ok"}, "") == GARDEN_OK_LINE
    and fg.held_line(PASSING, "", str(arrival_pkg)) == "",
    fg.held_line({"fullfp": "garden-ok"}, "", str(arrival_pkg)),
)
# watched to fail: a filler that never reads the vouch gives the arrival the list line, and the arrival row goes red
MUT = tmp / "mutant" / "core" / "skills"
shutil.copytree(STAGE, MUT)
mf = MUT / "bonsai-garden-portrait" / "scripts" / "fill-greeting.py"
mt = mf.read_text(encoding="utf-8")
mfrom = "GARDEN_OK_ARRIVAL_LINE if bundle and (Path(bundle).expanduser() / GARDEN_VOUCH).is_file() else GARDEN_OK_LINE"
check("M the mutant is planted (the vouch is never read)", mfrom in mt)
mf.write_text(mt.replace(mfrom, "GARDEN_OK_LINE"), encoding="utf-8")
mut = bundle_card(arrival_pkg, MUT / "bonsai-garden-portrait" / "scripts" / "text-card.py")
check(
    "M a filler that ignores the vouch: the arrival's card says the list line, so the arrival row would be red",
    mut.returncode == 0 and ARRIVAL_LINE not in mut.stdout and GARDEN_OK_LINE in mut.stdout,
    mut.stderr.strip() or mut.stdout,
)

for script in (CARD, GATE, Path(__file__)):
    try:
        py_compile.compile(str(script), cfile=str(tmp / (script.name + "c")), doraise=True)
        check(f"{script.name} compiles", True)
    except py_compile.PyCompileError as e:
        check(f"{script.name} compiles", False, str(e))

shutil.rmtree(tmp, ignore_errors=True)
print("PASS" if ok_all else "FAIL")
sys.exit(0 if ok_all else 1)
