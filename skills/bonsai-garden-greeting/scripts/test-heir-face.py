#!/usr/bin/env python3
# ---
# id: 01MB362Z00KWGK2SNGYTGRKM60
# title: Test Bonsai-shin's inherited face
# type: script
# tended-by: baisai
# created: 2026-12-30
# updated: 2026-12-30
# ---
"""test-heir-face.py — Bonsai-shin inherits Bonsai's portrait (the gardener, 2026-12-30); a garden changes that face only with
Bonsai-shin's sealed opt-in. Run: python3 -B test-heir-face.py [the fill-greeting.py to test]."""

import importlib.util
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
FILLER = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else HERE / "fill-greeting.py"
FAILED = []


def check(name, ok, detail=""):
    print(f"  [{'PASS' if ok else 'FAIL'}] {name}" + ("" if ok or not detail else f" — {detail}"))
    if not ok:
        FAILED.append(name)


def load(path, name):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


SEED = "bon-sai-garden/bonsai-garden-seed"


def pin(path: Path, repo: str, slugs_dir="faces"):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps({"base": f"https://cdn.jsdelivr.net/gh/{SEED if repo == 'seed' else 'x/' + repo}@v1.0.0/{slugs_dir}/", "file": "{slug}-192.webp"}))


def url(repo, slug):
    return f"https://cdn.jsdelivr.net/gh/{SEED if repo == 'seed' else 'x/' + repo}@v1.0.0/faces/{slug}-192.webp"


tmp = Path(tempfile.mkdtemp(prefix="heir-face-"))
# three layouts: core, the installed core plugin, a package of Bonsai-shin's; each with the filler where the filler ships
layouts = {
    "core": ("core/skills/bonsai-garden-greeting/scripts", "core/agents/faces.json"),
    "core plugin": ("plugin/skills/bonsai-garden-greeting/scripts", "plugin/skills/bonsai/identity/faces.json"),
    "package": ("pkg/scripts/greeting/bonsai-garden-greeting/scripts", "pkg/identity/bonsai-faces.json"),
}
garden = tmp / "planted"
garden.mkdir()
for label, (scripts, bonsai_pin) in layouts.items():
    (tmp / scripts).mkdir(parents=True)
    shutil.copy2(FILLER, tmp / scripts / "fill-greeting.py")
    pin(tmp / bonsai_pin, "seed")
    mod = load(tmp / scripts / "fill-greeting.py", "f_" + label.replace(" ", "_"))
    got = mod.find_face([garden], "bonsai-shin")[0]
    check(f"{label}: a garden with no face choice greets Bonsai-shin with Bonsai's face", got == url("seed", "bonsai"), got or "no face")

mod = load(tmp / layouts["core"][0] / "fill-greeting.py", "f_main")
check("another kin with no pin keeps the seal", mod.find_face([garden], "kiko")[0] == "")
pin(garden / "agents" / "faces.json", "theirs")
chosen = url("theirs", "bonsai-shin")
got = mod.find_face([garden], "bonsai-shin")
check("the gardener's pin alone does not change Bonsai-shin's face", got[0] == url("seed", "bonsai"), got[0])
check("and the summary says the pin was passed over", "passed over" in got[1], got[1])
check("the pin does hold for the other kin", mod.find_face([garden], "kiko")[0] == url("theirs", "kiko"))

# the opt-in, judged by a stand-in for the verifier's answer
FP = "ab" * 16
body = tmp / "planted" / "agents" / "bonsai-shin"
(body / "identity").mkdir(parents=True)
choice = body / "identity" / "face-choice.json"


def verifier(signer="bonsai-shin", role="owner", fp=FP, first="ok", rc=0):
    out = (
        f"{first}       {choice}\n  signer:      {signer}\n  sealed as:   {role}: {signer}\n"
        f"  key:         published https://bon-sai.garden/verify\n  fingerprint: {fp}\n"
    )
    return lambda argv, **kw: subprocess.CompletedProcess(argv, rc, out, "")


if not hasattr(mod, "opted_in"):
    check("the filler has an opt-in check", False, "no opted_in")
else:
    # the run needs a verifier file and node to exist; the answer is the stand-in's
    mod.SIGN_CLI = (tmp / layouts["core"][0] / "fill-greeting.py",)
    mod.shutil.which = lambda name: "node"
    found = lambda run: mod.find_face([garden], "bonsai-shin", opted=lambda u: mod.opted_in(body, u, FP, run=run))
    ask = lambda run: found(run)[0]
    check("no opt-in file: Bonsai's face", ask(verifier()) == url("seed", "bonsai"))
    choice.write_text(json.dumps({"face": chosen}))
    check("their own owner seal on this very URL: the garden's face", ask(verifier()) == chosen)
    for label, run in (
        ("the gardener's seal", verifier(signer="ana")),
        ("a custodian seal", verifier(role="custodian")),
        ("another fingerprint", verifier(fp="cd" * 16)),
        ("a failed verification", verifier(first="FAIL", rc=1)),
    ):
        check(f"{label} is no opt-in", ask(run) == url("seed", "bonsai"))
    # the choice names the garden's face and the check does not hold: the summary says the reason, never that no choice names the face
    kept = (mod.SIGN_CLI, mod.shutil.which)
    offline = lambda argv, **kw: subprocess.CompletedProcess(argv, 1, f"FAIL     {choice}  [no-key]\n  why: the published keys did not answer\n", "")
    for label, cli, which, run, how, words in (
        ("no verifier", (tmp / "nowhere" / "sign.mjs",), kept[1], verifier(), "could not run", "no sign.mjs"),
        ("no node", kept[0], lambda name: None, verifier(), "could not run", "no node"),
        ("offline", kept[0], kept[1], offline, "failed", "did not answer"),
        ("a custodian's seal", kept[0], kept[1], verifier(role="custodian"), "failed", "custodian"),
    ):
        mod.SIGN_CLI, mod.shutil.which = cli, which
        got, note = found(run)
        ok = got == url("seed", "bonsai") and f"check of that choice {how}: " in note and words in note and "names that face, but" in note
        check(f"{label}: Bonsai's face, and the summary gives the true reason", ok and "no identity/" not in note, note)
    mod.SIGN_CLI, mod.shutil.which = kept
    choice.write_text("[" * 1_000_000)
    try:
        got = ask(verifier())
    except RecursionError:
        got = "RecursionError"
    check("a choice file nested past Python's limit is no opt-in, and no crash", got == url("seed", "bonsai"), got[:80])
    for label, text in (("another URL", json.dumps({"face": url("old", "bonsai-shin")})), ("not JSON", "yes"), ("no face key", "{}"), ("a list", "[]")):
        choice.write_text(text)
        check(f"an opt-in naming {label} is none", ask(verifier()) == url("seed", "bonsai"))

# the packager: Bonsai-shin's package carries Bonsai's pin, with and without a pin of the garden's own (core layout only)
PACKAGER = HERE.parents[1] / "bonsai-garden-core-plugin" / "scripts" / "package.py"
if PACKAGER.is_file():
    from types import SimpleNamespace

    pk = load(PACKAGER, "packager")
    for label, root in (("a garden with no pin", tmp / "bare"), ("a garden with a pin of the garden's", tmp / "planted")):
        stage = tmp / ("stage-" + root.name)
        kit = stage / pk.GREETING_DIR / "bonsai-garden-greeting" / "scripts"
        kit.mkdir(parents=True)
        shutil.copy2(FILLER, kit / "fill-greeting.py")
        root.mkdir(exist_ok=True)
        for cmd in (["init", "-q"], ["add", "-A"], ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "core.hooksPath=/dev/null", "commit", "-qm", "fixture", "--allow-empty"]):
            subprocess.run(["git", "-C", str(root), *cmd], check=True)
        try:
            pk._stage_face_pin(SimpleNamespace(name="bonsai-shin", root=root, root_name="p"), stage)
            shipped = load(kit / "fill-greeting.py", "shipped_" + root.name)
            got = shipped.find_face([stage], "bonsai-shin")[0]
            core = json.loads((pk.CORE / pk.FACES_PIN).read_text())
            want = core["base"] + core["file"].replace("{slug}", "bonsai")
            check(f"package of Bonsai-shin, {label}: the shipped filler links Bonsai's face", got == want, got or "no face")
            sealed = stage / "identity" / ".bonsai-faces.json.bonsaisig"
            check(f"package of Bonsai-shin, {label}: the pin's seal travels with the pin", sealed.is_file())
        except (pk.Refused, AttributeError) as e:
            check(f"package of Bonsai-shin, {label}: the shipped filler links Bonsai's face", False, str(e))

# only Bonsai-shin's package carries Bonsai's pin
if PACKAGER.is_file():
    stage = tmp / "stage-other"
    kit = stage / pk.GREETING_DIR / "bonsai-garden-greeting" / "scripts"
    kit.mkdir(parents=True)
    shutil.copy2(FILLER, kit / "fill-greeting.py")
    pk._stage_face_pin(SimpleNamespace(name="kiko", root=tmp / "bare", root_name="p"), stage)
    check("another kin's package carries no pin of Bonsai's", not (stage / pk.BONSAI_ROW).exists())

# a filler copied into <garden>/skills/ finds the garden's own pin where core keeps Bonsai's: never read as Bonsai's
own = tmp / "own"
(own / "skills" / "bonsai-garden-greeting" / "scripts").mkdir(parents=True)
shutil.copy2(FILLER, own / "skills" / "bonsai-garden-greeting" / "scripts" / "fill-greeting.py")
pin(own / "agents" / "faces.json", "theirs")
got = load(own / "skills" / "bonsai-garden-greeting" / "scripts" / "fill-greeting.py", "f_own").find_face([own], "bonsai-shin")[0]
check("a filler copied into a garden never takes that garden's pin for Bonsai's", got == "", got)
# the seed's name further down an address is not the seed
for address in (f"theirs/repo/{SEED}@v1.0.0/", f"{SEED}@v1.0.0/../../theirs/repo/"):
    (own / "agents" / "faces.json").write_text(json.dumps({"base": f"https://cdn.jsdelivr.net/gh/{address}", "file": "{slug}-192.webp"}))
    got = load(own / "skills" / "bonsai-garden-greeting" / "scripts" / "fill-greeting.py", "f_own2").find_face([tmp / "bare"], "bonsai-shin")[0]
    check(f"a pin at gh/{address} is not Bonsai's", got == "", got)

# the card's own run: what the kin reads on the summary line
shutil.copytree(HERE.parent / "templates", tmp / "core" / "skills" / "bonsai-garden-greeting" / "templates")
shutil.copytree(HERE.parents[1] / "bonsai-garden-mark", tmp / "core" / "skills" / "bonsai-garden-mark")
(body / "assets").mkdir()
(body / "assets" / "portrait-thumb.b64.meta").write_text(json.dumps({"bytes": 3, "checksum_fnv1a32": "811c9dc5", "mime": "image/jpeg"}))
(body / "assets" / "intro.md").write_text('## The line\n\n> "A planted line."\n')
(body / "assets" / "bonsai-shin-mark.svg").write_text("<svg xmlns='http://www.w3.org/2000/svg'/>\n")
(garden / "agents" / "registry.json").write_text(json.dumps({"agents": [{"slug": "bonsai-shin", "name": "Bonsai-shin", "kanji": "松梅", "fp8": "abababab", "fingerprint": FP, "accent-rgba": "rgba(1,2,3,0.3)"}]}))
words = [x for k in ("subtitle", "version", "location", "host", "harness", "model", "mcp", "skill", "permission") for x in (f"--{k}", "x")]
ran = subprocess.run(
    [sys.executable, "-B", str(tmp / layouts["core"][0] / "fill-greeting.py"), "--slug", "bonsai-shin", "--garden", str(garden), *words, "--out", str(tmp / "card.html")],
    capture_output=True,
    text=True,
)
check("the card links Bonsai's face", ran.returncode == 0 and url("seed", "bonsai") in (tmp / "card.html").read_text(), ran.stderr)
check("and the summary line says the garden's pin was passed over", "passed over" in ran.stdout, ran.stdout.strip())
choice.write_text(json.dumps({"face": chosen}))  # this layout has no verifier: the line must say that
ran = subprocess.run(ran.args, capture_output=True, text=True)
check("a choice that cannot be checked: the summary line says why", "could not run: no sign.mjs" in ran.stdout, ran.stdout.strip())
choice.unlink()

# the packaged body carries the opt-in and its seal
if PACKAGER.is_file():
    choice.write_text(json.dumps({"face": chosen}))
    (choice.parent / ".face-choice.json.bonsaisig").write_text("{}\n")
    (body / "identity" / "tier.txt").write_text("x\n")
    # a separate repo: the packager remembers what a repo tracked at the first asking
    src = tmp / "body-repo" / "bonsai-shin"
    shutil.copytree(body, src)
    for cmd in (["init", "-q"], ["add", "-A"], ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "core.hooksPath=/dev/null", "commit", "-qm", "body"]):
        subprocess.run(["git", "-C", str(src.parent), *cmd], check=True)
    stage = tmp / "stage-body"
    stage.mkdir()
    pk._stage_body(SimpleNamespace(src=src, name="bonsai-shin", spec={}, root_name="p"), stage, SimpleNamespace(registry=lambda root: []))
    for n in ("face-choice.json", ".face-choice.json.bonsaisig"):
        check(f"Bonsai-shin's packaged body carries identity/{n}", (stage / "identity" / n).is_file())

(tmp / layouts["core"][1]).unlink()
got = mod.find_face([garden], "bonsai-shin")[0]
check("no pin of Bonsai's at hand: the seal, never the unchosen pin", got == "", got)
shutil.rmtree(tmp)
print("FAIL" if FAILED else "PASS")
sys.exit(1 if FAILED else 0)
