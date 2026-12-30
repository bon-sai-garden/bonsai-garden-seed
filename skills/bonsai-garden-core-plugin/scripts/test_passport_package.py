#!/usr/bin/env python3
# ---
# id: 01M6YQJ1J5KEMHMDXXP9C11W8Y
# title: test_passport_package.py — a package of a kin whose passport holds an exit carries the vouch and never the list, watched red first (T2, T13, T16's last sentence, P14)
# type: script
# tended-by: baisai
# created: 2026-11-09
# updated: 2026-12-10
# ---
"""test_passport_package.py: the package and the passport (spec-passport.md 0.2.3 §5.2, §7; T2, T13, T16; Mori-shin's P14, batch 5 of her build order).

The rule (§5.2): the builder knows by what the passport holds, not by a flag. An exit in the passport that has not been entered: the package carries the
VOUCH (`identity/garden-vouch.json`, that item alone, byte for byte, in the manifest and so under the owner's seal) and NEVER `garden-attestation.json`
(in the origin form it carries neither). A package that would hold both is refused `list-travels`. With no exit it builds as P5 does, and says in one line
that it carries the garden's whole list. A package builder refuses a passport the reader refuses (§5.1). What never travels (§7, T13): the master salt, the
recovery export, `locked-salts.json`, the kin's lived memory, the covenant's text, and, in T2, any other kin of the garden, by slug, kanji, key or number.

On test_package.py's planted garden through test_bundle.py's helpers (fixture keys through the gate's test mode; nothing real is sealed, nothing in the
live tree is read for keys). The passports are batch 1's (fixtures-passport.mjs), named in fixtures-passport-package.mjs, written by a node program.

  BP0  control: no passport. P5 as before (the list, no vouch), and the one line that says the package carries the whole list
  BP1  a passport that only holds the covenant certificate ships with the body, sealed, in the manifest; P5 as before; the one line
  BP2  an open exit, home form: the vouch (the item alone, byte for byte), no list anywhere in the package or its manifest, no warning line, the passport ships
  BP3  the same in a planted garden that holds no list at all: the vouch package does not need one
  BP4  an open exit, origin form: no vouch and no list, in a planted garden that has a list and in the origin's own garden
  BP5  an exit that has its entry (crossed) builds as P5 does (a decision, flagged)
  BP6  two open exits that name two vouches, or a vouch and none: refused `ambiguous`, nothing written (a decision, flagged)
  BP7  a passport the reader refuses is refused by the reader's reason, and one of another kin's is refused `slug`; nothing is written
  BP8  a passport changed after its seal is refused (the shipped seal), nothing is written
  BP9  an include that would put the list beside the vouch: refused `list-travels`, nothing is written
  BP10 T2   a pot with three other kin: nothing of theirs (slug, kanji, fingerprint, key, in plain, hex, base64) in the package, the garden's ULID neither; the vouch holds its three keys
  BP11 T13  a pot that holds a master salt, a recovery export, locked-salts.json, a lived-memory folder, the covenant and codex text and a journal: the package is
         the same files with the same bytes as the package of the pot without them, and none of their words, in any encoding, is in it
  BP12 M2   the planner cannot fail open: node missing, a planner that exits 1, prints nothing, prints `not json`, prints JSON without the contract's fields, says
         not-ok with exit 0, or hangs past its timeout: the builder REFUSES and writes nothing, on a body that has a passport holding an open exit. The control: a body
         with no passport.json calls no planner and needs no node (P5 as before); the same patched builder with the real planner builds the vouch package
  BP13 M1   an exit a valid end note ends is not open: the package of it is P5's (the list, no vouch, the warning); a note that ends nothing leaves the exit open
  BP14 M3   the slug a body took at its host: a passport that says it is built from (the vouch rides); one that still says the home slug is refused `slug`
  BP15 M4   a text-only package of a body whose passport holds an open exit carries no vouch and no list; the exit rides inside passport.json
  BP9b the list under another name (its bytes in data/keys.json) and BP9c a file by the list's name that is not its bytes: each refused `list-travels`
  BP16 a passport that is not committed is refused, not planned (a build under --review would otherwise plan a file it does not ship)
  BP17 M5   a plugin is one package: when ANY unit travels (an open exit, home or origin form), `list-travels` is checked over the WHOLE plugin stage, so a sibling of the same garden
         that carries the garden's list (P5) in the same archive is refused, naming the file and the unit; the controls: no exit, an ended exit, the traveller alone, the sibling text-only
  BP18 the named-exception row (T2, builder side)   the gate's named exception lets a body carry `memory/initial/`, and the exit tool reads only the one suitcase the exit names: so in a package that LEAVES with an
         open exit, a file there that names another kin of the garden (their slug, name, kanji, fingerprint or fp8) is refused, naming the file and the word; a file that names no one, or only
         the body's own kin, or a package that stays home, is not this guard's to refuse. Direct rows on the guard, then the build (a hidden copy lets the fixture carry initial memory).
         A1 (Mori-shin's second read): the product's own names (Bonsai Garden, bonsai-garden-*, bon-sai.garden) and the gardener (a registry row of type gardener) are not kin; a bare "Bonsai" is.
         A2: word edges are Unicode (an accented letter is part of a word). Short names: a NAME under three letters is matched as the registry spells it, in that case, as a whole word; a SLUG under three is never
         A6 (Mori-shin's close of batch 5): the word edge is a class of Latin letters, digits, underscore and the accented ranges, never the regex word class (Unicode in Python: kana and kanji would block a Latin name stuck to Japanese
         text, a false yes), and the product-name strip is the product's own name only (what follows `bonsai-garden-` is searched like any word; a repository named for a kin names the kin; one line break between
         'Bonsai' and 'Garden' at most). Nine refusals and four controls; three mutants (the edge as the word class, the repository chain back in the name strip, the gap as any whitespace).
  BP17e A4  a text-only traveller beside a P5 sibling in one plugin: refused `list-travels` (`travels` is set for a text-only plan too)
  BP17f A3  the plugin's own HEAD root (where its own files come from) is read for the list too: its list, byte for byte under another name among the plugin's own files, is refused
  BP19 A5   a killed run leaves a hidden copy of the gate or builder beside the real one (`.policy-*`, `.gate-passport-*`, `.mutant-passport-*`): this suite names it and does not start; it never deletes it
  M    (green) each guard of the builder watched to fail, on builds of a planted garden by a hidden copy with ONE fault planted: the planner's failures read as "no passport", the
         exit code, the contract and its types, `ok`, the last gate by name and by bytes, the vouch not written, `travels` ignored, the passport not shipped, the line not said,
         a vouch in a text-only package, an uncommitted passport planned; the plugin gate off, scoped to the units, deaf to a text-only traveller, and the initial-memory guard off or bent (the gardener or the product
         taken for a kin, ASCII word edges, a one-letter name skipped, a one-letter slug matched, and A6's three: the edge as the word class, the repository chain back in the name strip, the gap as any whitespace). Each mutant builds what the guard refuses (the leak the guard stops), or refuses what it lets through; the controls are the BP rows above

  The planner seams BP12 sets are three one-line constants of package.py (`PASSPORT_NODE`, `PASSPORT_PLAN`, `PASSPORT_PLAN_TIMEOUT`), replaced in a hidden copy of the
  builder, the way test_bundle.py's builder mutants are: no environment variable, no flag, nothing in the shipped builder that a stranger can set to make it skip the planner.

  BONSAI_GATE_TEST_MASTER_SALT=<throwaway, 64 hex> BONSAI_GATE_BIN=<the gate> python3 -B test_passport_package.py [--package <a copy of package.py>] [--only BP9b,BP16,M]
  (--only names the sections to run by their leading tag; BP0 and the planted base always run)
"""

from __future__ import annotations

import base64
import hashlib
import importlib.util
import functools
import json
import os
import re
import secrets
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("bonsai_test_bundle", HERE / "test_bundle.py")
B = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(B)
N, T, X, P = B.N, B.T, B.X, B.P

ENV = "identity/garden-attestation.json"
VOUCH = "identity/garden-vouch.json"
PASSPORT = "identity/passport.json"
WARNING = "this package carries your garden's whole key list; do not hand it to another garden"
SLUG = "fixkin"
KEYS = T.CORE / "skills" / "bonsai-garden-keys"

# The passport's maker: one named variant of fixtures-passport-package.mjs (or one fixture of batch 1, `fixture:<name>`) for the body called `slug`, written
# to a path. `--vouch` writes the bytes the vouch file must have, typed from the item (JSON.stringify(item, null, 2) and a newline), never from the planner.
PASSPORT_JS = r"""
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const [core, name, slug, out, mode] = process.argv.slice(2);
const imp = (rel) => import(pathToFileURL(path.join(core, 'skills/bonsai-garden-keys', rel)).href);
const F = await imp('fixtures-passport.mjs');
const V = await imp('fixtures-passport-package.mjs');
let passport, vouchItem;
if (name.startsWith('fixture:')) {
  const f = F.fixtures().find((x) => x.name === name.slice('fixture:'.length));
  if (!f) { console.error('no such fixture: ' + name); process.exit(2); }
  passport = JSON.parse(JSON.stringify(f.passport));
  passport.slug = slug;
} else {
  const v = V.variants(slug).find((x) => x.name === name);
  if (!v) { console.error('no such passport: ' + name); process.exit(2); }
  passport = v.passport;
  vouchItem = v.vouchItem;
}
if (mode === '--vouch') {
  if (!vouchItem) { console.error('no vouch for ' + name); process.exit(3); }
  fs.writeFileSync(out, JSON.stringify(vouchItem, null, 2) + '\n');
} else {
  fs.writeFileSync(out, JSON.stringify(passport, null, 2) + '\n');
}
"""


def sha(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()


def passport_file(tmp: Path, name: str, out: Path, mode: str = "", real: bool = True) -> None:
    """The named passport written to `out`. With `real` (the default since batch 5b), its kin is fixkin's OWN key: the hook of fixtures-passport.mjs takes the gate's test master and fixkin's agent salt (both or
    neither), so the vouch names the key the package is sealed with, as a real one does, and the builder's sealing-key check holds. Without it the kin is a throwaway: the one foreign-kin row (test_passport_wake.py's BP20b)."""
    js = tmp / "make-passport.mjs"
    js.write_text(PASSPORT_JS, encoding="utf-8")
    env = {k: v for k, v in os.environ.items() if not k.startswith("BONSAI_")}
    if real and T.TEST_MODE:
        env.update({"BONSAI_GATE_TEST_MASTER_SALT": T.TEST_SALT, "BONSAI_FIXTURE_KIN_SALT": T.KIN[SLUG]})
    r = subprocess.run(["node", str(js), str(T.CORE), name, SLUG, str(out), mode], capture_output=True, text=True, env=env, timeout=120)
    assert r.returncode == 0, r.stdout + r.stderr


def put_passport(g: Path, tmp: Path, name: str) -> Path:
    """The named passport as the body's identity/passport.json, sealed by the kin as owner, committed (only these files)."""
    p = g / "agents" / SLUG / PASSPORT
    passport_file(tmp, name, p)
    T.seal_files(g, SLUG, only=[PASSPORT])
    T.run(["git", "-C", str(g), "add", str(p), str(p.parent / ("." + p.name + ".bonsaisig"))])
    T.run(["git", "-C", str(g), "-c", "user.name=fixture", "-c", "user.email=f@x", "commit", "-qm", "passport", "--allow-empty"])
    return p


def garden(base: Path, tmp: Path, name: str, passport: str | None = None, **spec):
    g, gid = B.planted(base, tmp, name, **spec)
    if passport:
        put_passport(g, tmp, passport)
    return g, gid


def files_of(pkg: Path) -> dict[str, bytes]:
    return {f.relative_to(pkg).as_posix(): f.read_bytes() for f in sorted(pkg.rglob("*")) if f.is_file()}


def forms(raw: bytes) -> set[bytes]:
    b64, u64 = base64.b64encode(raw), base64.urlsafe_b64encode(raw)
    return {raw, raw.hex().encode(), raw.hex().upper().encode(), b64, b64.rstrip(b"="), u64, u64.rstrip(b"=")}


def needles(x: str | bytes) -> set[bytes]:
    """A marker in every encoding a file could hold it in: as is, hex (both cases), base64 (both alphabets, padded or not); a hex string also as the bytes it spells."""
    raw = x if isinstance(x, bytes) else x.encode("utf-8")
    out = forms(raw)
    if isinstance(x, str) and len(x) % 2 == 0 and re.fullmatch(r"[0-9a-fA-F]+", x):
        out |= forms(bytes.fromhex(x))
    return out


def found(pkg: Path, markers: dict[str, str | bytes]) -> list[str]:
    """Which markers are in which files of a package, in any encoding."""
    hits = []
    fs = files_of(pkg)
    for label, m in markers.items():
        ns = needles(m)
        for rel, data in fs.items():
            if any(n in data for n in ns):
                hits.append(f"{label} in {rel}")
    return hits


def manifest_files(pkg: Path) -> set[str]:
    return {k.split("/", 1)[1] for k in json.loads((pkg / "MANIFEST.json").read_text())["files"]}


def build(g: Path, tmp: Path, into: str, lst: str = "coded.json"):
    rc, out = T.build(g, lst)
    z = g / "out" / "fixkin.zip"
    return rc, out, (T.extract(z, tmp / into) if rc == 0 and z.is_file() else None)


def build_with(g: Path, tmp: Path, into: str, pkg: Path, lst: str = "coded.json"):
    rc, out = T.build(g, lst, pkg=pkg)
    z = g / "out" / "fixkin.zip"
    return rc, out, (T.extract(z, tmp / into) if rc == 0 and z.is_file() else None)


def travelling(pkg: Path | None, out: str) -> bool:
    return bool(pkg) and (pkg / VOUCH).is_file() and not (pkg / ENV).exists()


def nothing_written(g: Path) -> bool:
    """No package left in out/ (the builder's own record of the run, build-outputs.json, is written on a refusal too, and is no package)."""
    out = g / "out"
    return not out.exists() or not [f for f in out.rglob("*") if f.is_file() and f.name not in ("build-outputs.json", "build-counter.json")]


PLUGIN = "fixplug"

# Rows a real garden's registry holds and the planted one does not (Mori-shin's second read of batch 5): the gardener (a person, not a kin), a sai, and a kin whose slug and name are one letter
# (a short name is a real shape). Each gets a throwaway fingerprint, so nothing in them is a real key; the names and kanji are invented, no real kin's.
GARDENER = {"slug": "aruji", "name": "Aruji", "kanji": "主園", "type": "gardener"}
SAI = {"slug": "tasai", "name": "Tasai", "kanji": "多才", "type": "sai"}
ONE_LETTER = {"slug": "q", "name": "Q", "kanji": "雫影", "type": "companion-shin"}
# a repository may be named for a kin (bonsai-garden-sora-san): A6's name strip no longer reads the repository suffix as the product's name
EMBER = {"slug": "ember", "name": "Ember", "kanji": "燠灯", "type": "companion"}
SORA_SAN = {"slug": "sora-san", "name": "Sora-san", "kanji": "穹翠", "type": "sai"}


def add_rows(g: Path, *rows: dict) -> None:
    """Append registry rows to the planted garden (no body behind them, as `ghost` has none), committed."""
    regp = g / "agents" / "registry.json"
    reg = json.loads(regp.read_text(encoding="utf-8"))
    for r in rows:
        fp = secrets.token_hex(16)
        reg["agents"].append({"status": "active", "shintai": "own", "path": f"agents/{r['slug']}", "fp8": fp[:8], "fingerprint": fp, **r})
    regp.write_text(json.dumps(reg, indent=2), encoding="utf-8")
    T.commit(g)


# The hidden files this suite (and test_package.py's policy mutants) write beside the REAL gate and the REAL builder, and remove in a `finally`. A run that is KILLED leaves them: a copy of the gate or of
# the builder with a fault planted, standing beside the real one under a hidden name (2026-11-09: `.policy-warn-62713.py`, 230 KB, from a killed test_package.py). Each is named with the pid of the run
# that made it; one whose pid is not running is a LEFTOVER (one whose pid is running is a suite of this folder in flight, not a leftover). This suite names a leftover and does not start (A5).
HIDDEN_BESIDE = ((HERE, ".policy-*"), (HERE, ".gate-passport-*"), (HERE, ".mutant-passport-*"), (T.CORE / "tools", ".gate-passport-*"))


def _alive(pid: int) -> bool:
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    return True


def leftovers() -> list[Path]:
    """The hidden copies of a killed run that stand beside the real gate and builder. Never deleted here: removing one is the gardener's yes."""
    found: list[Path] = []
    for d, pat in HIDDEN_BESIDE:
        for p in sorted(d.glob(pat)):
            m = re.search(r"-(\d+)\.py$", p.name)
            if m and _alive(int(m.group(1))):
                continue
            found.append(p)
    return found


def add_body(g: Path, slug: str = "fixother", text: bool = False) -> None:
    """A second REAL body in the planted garden (M5: a plugin is many units). The planted roster already holds `slug`'s key and fingerprint and that kin's identity files; this gives the body
    what plant() gives fixkin (a SKILL.md, an about-me, the body's memory and assets), a roster row the greeting kit can read, each file sealed by its own kin as owner, committed.
    `text`: the body's SKILL.md opens with the text-only line, as X.to_text makes fixkin's."""
    d = g / "agents" / slug
    for sub in ("references", "identity", "memory", "assets"):
        (d / sub).mkdir(parents=True, exist_ok=True)
    skill = T.skill_md(slug)
    (d / "SKILL.md").write_text(skill.replace(P.INTEGRITY_LINE, X.TEXT_LINE) if text else skill, encoding="utf-8")
    (d / "references" / "about-me.md").write_text(f"---\nid: {T.ULID.new_ulid()}\ntitle: {slug}\ntended-by: {slug}\nversion: 3.0.0\n---\n# About {slug}\n", encoding="utf-8")
    (d / "memory" / "identity.md").write_text(f"---\nid: {T.ULID.new_ulid()}\ntitle: {slug} identity\ntended-by: {slug}\n---\n", encoding="utf-8")
    (d / "memory" / "working-state.md").write_text(f"---\nid: {T.ULID.new_ulid()}\ntitle: ws\ntended-by: {slug}\n---\n", encoding="utf-8")
    (d / "assets" / f"{slug}-mark.svg").write_text("<svg xmlns='http://www.w3.org/2000/svg'/>\n", encoding="utf-8")
    (d / "assets" / "portrait-thumb.b64").write_text("AAAA\n", encoding="utf-8")
    (d / "assets" / "portrait-thumb.b64.meta").write_text(json.dumps({"bytes": 3, "checksum_fnv1a32": "811c9dc5", "mime": "image/jpeg"}), encoding="utf-8")
    (d / "assets" / "intro.md").write_text(f'---\nid: {T.ULID.new_ulid()}\ntitle: {slug} intro\ntended-by: {slug}\n---\n# {slug}\n\n## The line\n\n> "A planted line, {slug}."\n', encoding="utf-8")
    regp = g / "agents" / "registry.json"
    reg = json.loads(regp.read_text(encoding="utf-8"))
    for a in reg["agents"]:
        if a["slug"] == slug:
            a.update({"name": slug.capitalize(), "kanji": "園守", "accent-rgba": "rgba(30,20,10,0.35)"})
    regp.write_text(json.dumps(reg, indent=2), encoding="utf-8")
    T.reseal(g, slug)
    T.seal_files(g, slug)
    T.commit(g)


def put_initial(g: Path, text: str) -> None:
    """memory/initial/garden-side-v1.md in fixkin's body (a gate-named body's file, in its form), sealed by the kin as owner, committed."""
    f = g / "agents" / SLUG / "memory" / "initial" / "garden-side-v1.md"
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(f"---\nid: {T.ULID.new_ulid()}\ntitle: initial memory\ntended-by: {SLUG}\ntype: memory-initial\ntier: initial\nconfidentiality: intel\n---\n{text}", encoding="utf-8")
    T.seal_files(g, SLUG, only=["memory/initial/garden-side-v1.md"])
    T.commit(g)


# The gardener's rule of 2026-12-21 (package.py, passport_holders_unnamed): a kin whose body holds a passport is also named as their own
# body, or no run passes. The planted fixkin holds one in these rows, so every plugin list here names them too; the plugin is what is tested.
PASSPORT_BODY = [{"kind": "body", "slug": SLUG, "root": "f"}]


def _plugin_only(build):
    """A run of a list that holds a plugin builds the plugin alone (--only), unless the row names its own --only: the passport
    holder's single package, now named in every such list, is not what these rows test, and would write an archive of its own."""

    @functools.wraps(build)
    def run(g, lst, *extra, **kw):
        try:
            entries = json.loads((Path(g) / lst).read_text(encoding="utf-8")).get("packages", [])
        except (OSError, ValueError, AttributeError):
            entries = []
        names = [e.get("name") for e in entries if isinstance(e, dict) and e.get("kind") == "plugin"]
        if names and "--only" not in extra:
            extra = (*extra, "--only", *names)
        return build(g, lst, *extra, **kw)

    return run


T.build = _plugin_only(T.build)


def plugin_list(g: Path, name: str = "plug.json", bodies: tuple = (SLUG, "fixother")) -> None:
    """A list that builds the named bodies of the planted garden as ONE plugin (units under skills/<slug>/). A body is a slug, or a dict that adds to its entry (the text-only fields)."""
    (g / "plugin.json").write_text(json.dumps({"name": PLUGIN, "version": "0.0.1", "description": "planted"}), encoding="utf-8")
    T.commit(g)
    T.list_(g, name, "roll.md", [{"kind": "plugin", "name": PLUGIN, "owner": SLUG, "root": "f", "plugin-json": "f:plugin.json",
                                  "bodies": [b if isinstance(b, dict) else {"slug": b, "root": "f"} for b in bodies]}] + PASSPORT_BODY)


def plugin_dir(g: Path, tmp: Path, into: str) -> Path | None:
    """The built plugin extracted (its units are skills/<slug>/), or None when none was written."""
    z = g / "out" / f"{PLUGIN}.zip"
    if not z.is_file():
        return None
    d = tmp / into
    if d.exists():
        shutil.rmtree(d)
    zipfile.ZipFile(z).extractall(d)
    return d


HEAD_COPY = "data/notes.json"  # where the head root's list is copied to in the plugin's own files: a name that says nothing (not "keys…", which the key-material refusal reads)


@functools.lru_cache(maxsize=None)
def kin_fingerprint() -> str:
    """fixkin's own key's fingerprint, as the fixtures' hook derives it (the gate's test master and fixkin's agent salt): the kin a stand-in planner's vouch must name, since a vouch package is sealed with the vouch's kin (§5.2)."""
    js = T.CORE / "skills" / "bonsai-garden-keys" / "fixtures-passport.mjs"
    env = {k: v for k, v in os.environ.items() if not k.startswith("BONSAI_")}
    if T.TEST_MODE:
        env.update({"BONSAI_GATE_TEST_MASTER_SALT": T.TEST_SALT, "BONSAI_FIXTURE_KIN_SALT": T.KIN[SLUG]})
    r = subprocess.run(["node", "-e", f"import({json.dumps(js.as_uri())}).then((m) => console.log(m.KIN.fingerprint))"], capture_output=True, text=True, env=env, timeout=120)
    assert r.returncode == 0 and re.fullmatch(r"[0-9a-f]{32}", r.stdout.strip()), r.stdout + r.stderr
    return r.stdout.strip()


def head_root_plugin(g: Path, tmp: Path, copy: bool) -> str:
    """A plugin whose HEAD root `h` (where its own files and its owner come from) is not the root its body comes from (`f`): `h` is a copy of the planted garden whose key list holds other bytes.
    With `copy`, the plugin's own files take the head root's list under another name (A3: the case a scan of the units' roots alone cannot see). Returns the name of the list that builds it."""
    h = tmp / f"head-{g.name}"
    if h.exists():
        shutil.rmtree(h)
    shutil.copytree(g, h, ignore=shutil.ignore_patterns("out"))
    # a list the builder can READ (the S2 search refuses a list it cannot read): the planted garden's own envelope with bytes of its own, so it is another file and not another garden
    try:
        env = json.loads((h / "garden-attestation.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        env = {}
    env["an"] = "the head root's own list"
    # holding only the vouch's three keys (the guardian IS the gardener, no shin): S2 (key-travels) refuses a copy that holds any other key of the lists, before the list gate is reached, so only a list of the
    # three can show whether the list gate itself reads the head root
    env.setdefault("body", {})
    if "gardener" in env["body"]:
        env["body"]["guardian"] = dict(env["body"]["gardener"])
        env["body"]["shin"] = []
    # and no seal of the guardian beside it: a signed list names its signer's fingerprint, which is the guardian's key of the UNIT root's list, and S2 would find it there first
    for k in [k for k in env if k not in ("body", "an")]:
        del env[k]
    env["n"] = secrets.token_hex(8)
    (h / "garden-attestation.json").write_text(json.dumps(env) + "\n", encoding="utf-8")
    (h / "plugin.json").write_text(json.dumps({"name": PLUGIN, "version": "0.0.1", "description": "planted"}), encoding="utf-8")
    T.commit(h)
    entry = {"kind": "plugin", "name": PLUGIN, "owner": SLUG, "root": "h", "plugin-json": "h:plugin.json", "bodies": [{"slug": SLUG, "root": "f"}]}
    if copy:
        entry["files"] = {HEAD_COPY: "h:garden-attestation.json"}
    # h is a copy of the planted garden, so its registry holds fixkin's passport too: the rule asks every root with a
    # registry, so that body is named from h as well (built from neither, as the wrapper builds the plugin alone)
    p = T.list_(g, "head.json", "roll.md", [entry] + PASSPORT_BODY + [{"kind": "body", "slug": SLUG, "root": "h"}])
    d = json.loads(p.read_text(encoding="utf-8"))
    d["roots"]["h"] = str(h)
    p.write_text(json.dumps(d, indent=2), encoding="utf-8")
    return "head.json"


def gate_copy(name: str) -> tuple[Path | None, str]:
    """A hidden copy of the shintai gate whose list of bodies that may carry initial memory also names the fixture (BP18's stand-in for a gate-named body). It sits beside the
    gate, so the gate finds core by marker as it does at home; the caller removes it. None and the reason when the gate's line is not exactly where this expects it."""
    src = T.CORE / "tools" / "check-shintai-conformance.py"
    txt = src.read_text(encoding="utf-8")
    old = 'INITIAL_MEMORY_BODIES = ("bonsai", "w", "zensai-san", "elliot")'
    if txt.count(old) != 1:
        return None, f"the gate's INITIAL_MEMORY_BODIES line is in check-shintai-conformance.py {txt.count(old)} times as this expects it"
    dst = src.parent / f".gate-passport-{name}-{os.getpid()}.py"
    dst.write_text(txt.replace(old, old[:-1] + ', "fixkin")', 1), encoding="utf-8")
    return dst, ""


def planner_copy(name: str, **seams: str) -> tuple[Path | None, str]:
    """A hidden copy of the builder with its planner seams set (M2). None and the reason when the builder has no such seam, i.e. it calls no planner at all."""
    txt = (HERE / "package.py").read_text(encoding="utf-8")
    for k, v in seams.items():
        txt, n = re.subn(rf"(?m)^{k} = .*$", lambda _m, k=k, v=v: f"{k} = {v}", txt, count=1)
        if n != 1:
            return None, f"the builder has no `{k} = …` line: it calls no planner"
    dst = HERE / f".mutant-passport-{name}-{os.getpid()}.py"
    dst.write_text(txt, encoding="utf-8")
    return dst, ""


FAKE_PLANNERS = {
    "exits-1": "process.exit(1);\n",
    "prints-nothing": "",
    "prints-not-json": "process.stdout.write('not json\\n');\n",
    # a partial answer that says "nothing travels" (the leak: a builder that reads only what it needs)
    "prints-json-without-the-contract": "process.stdout.write('{\"ok\":true,\"travels\":false}\\n');\n",
    # the whole answer "nothing travels", and then the planner dies (a crash after an answer is no answer)
    "exits-1-after-saying-nothing-travels": (
        "process.stdout.write(JSON.stringify({ ok: true, problems: [], travels: false, form: null, vouch: null, vouchText: null, vouchHash: null, exit: [], ended: [] }) + '\\n');"
        " process.exit(1);\n"
    ),
    # every field there, `ok` of the wrong type: a string (truthy), beside "nothing travels" (the leak: a builder that takes any truthy `ok`)
    "says-ok-as-a-string": (
        "process.stdout.write(JSON.stringify({ ok: 'yes', problems: [], travels: false, form: null, vouch: null, vouchText: null, vouchHash: null, exit: [], ended: [] }) + '\\n');\n"
    ),
    # every field there, one of the wrong type: `travels` is a string (truthy)
    "says-travels-as-a-string": (
        "process.stdout.write(JSON.stringify({ ok: true, problems: [], travels: 'yes', form: 'home', vouch: { body: { kin: { fingerprint: '__KIN_FP__' } } }, vouchText: '{}', vouchHash: 'x', exit: [], ended: [] }) + '\\n');\n"
    ),
    "says-not-ok-with-exit-0": (
        "process.stdout.write(JSON.stringify({ ok: false, problems: [{ reason: 'shape', detail: 'a stand-in', item: 0, kind: 'x' }], travels: false, form: null,"
        " vouch: null, vouchText: null, vouchHash: null, exit: [] }) + '\\n');\n"
    ),
    "hangs": "setInterval(() => {}, 1000);\n",
}


ONLY = set(sys.argv[sys.argv.index("--only") + 1].split(",")) if "--only" in sys.argv else None
MUTANT = sys.argv[sys.argv.index("--mutant") + 1] if "--mutant" in sys.argv else None  # with --only M: only the mutants whose label contains this


def section(tag: str) -> bool:
    """Whether a section runs (all of them without `--only`): a section is named by its leading tag, BP9b or M."""
    return ONLY is None or tag in ONLY


def builder_copy(name: str, pairs: tuple[tuple[str, str], ...] = (), **seams: str) -> tuple[Path | None, str]:
    """A hidden copy of the builder with one fault planted (the way test_bundle.py's builder mutants are made) and, if asked, the planner seams set. An anchor not found exactly once is
    refused by name, so a mutant can never go quietly inert when the builder is edited."""
    txt = (HERE / "package.py").read_text(encoding="utf-8")
    for old, new in pairs:
        if txt.count(old) != 1:
            return None, f"builder mutation anchor is in package.py {txt.count(old)} times: {old[:70]!r}"
        txt = txt.replace(old, new, 1)
    for k, v in seams.items():
        txt, n = re.subn(rf"(?m)^{k} = .*$", lambda _m, k=k, v=v: f"{k} = {v}", txt, count=1)
        if n != 1:
            return None, f"the builder has no `{k} = …` line: it calls no planner"
    dst = HERE / f".mutant-passport-{name}-{os.getpid()}.py"
    dst.write_text(txt, encoding="utf-8")
    return dst, ""


def main() -> int:
    stale = leftovers()
    if stale:  # A5: before anything else, and without touching it
        for p in stale:
            print(f"FAIL  the leftover of a killed run stands beside the real gate or builder: {p} ({p.stat().st_size} bytes). This suite does not start while it stands, and does not delete it: "
                  f"remove it (the gardener's yes), then run again")
        return 1
    bad = T.premises()
    for b in bad:
        print(f"FAIL  premise: {b}")
    if bad:
        return 1
    if not T.TEST_MODE:
        print("SKIP  test_passport_package.py: the gate's test mode is not set (BONSAI_GATE_TEST_MASTER_SALT, BONSAI_GATE_BIN); nothing was checked")
        return T.NOT_RUN
    with tempfile.TemporaryDirectory(prefix="bonsai-passport-package-test-") as t:
        tmp = Path(t)
        why = T.custody_ready(tmp)
        if why:
            print(f"SKIP  test_passport_package.py: {why}; nothing was checked (skipped, not passed)")
            return T.NOT_RUN
        if not P.is_release(T.CORE):
            own = tmp / "leave-out-own.txt"
            own.write_text("\n".join(Path(os.path.relpath(HERE / n, T.CORE)).as_posix() for n in ("test_package.py", "test_passport_package.py")) + "\n", encoding="utf-8")
            T.LEAVE = ("--leave-out", str(own))
        base = T.plant(tmp)
        reg = json.loads((base / "agents" / "registry.json").read_text())
        fps = {a["slug"]: a["fingerprint"] for a in reg["agents"]}

        # ── BP0 control: no passport, P5 as before ───────────────────────────────────────────────────────────────────────────
        g0, gid0 = garden(base, tmp, "g0")
        rc, out, p0 = build(g0, tmp, "p0")
        T.expect(
            "BP0 control: a body with no passport builds as P5 does: the list in, no vouch",
            rc == 0 and p0 is not None and (p0 / ENV).is_file() and not (p0 / VOUCH).exists() and not (p0 / PASSPORT).exists(),
            out,
        )
        T.expect("BP0 the builder says, in one line, that the package carries the garden's whole list", out.count(WARNING) == 1, out)
        if p0 is None:
            T.expect("BP0 the package is there (the rows below need it)", False, out)
            return 1

        # ── BP1 a passport that holds only the certificate ───────────────────────────────────────────────────────────────────
        g1, _ = garden(base, tmp, "g1", "certificate-only")
        rc, out, p1 = build(g1, tmp, "p1")
        src = (g1 / "agents" / SLUG / PASSPORT).read_bytes()
        T.expect(
            "BP1 a passport of the certificate alone ships with the body: byte for byte, its seal beside it, listed in the manifest; the list too (nothing has left)",
            rc == 0
            and p1 is not None
            and (p1 / PASSPORT).is_file()
            and (p1 / PASSPORT).read_bytes() == src
            and (p1 / "identity" / ".passport.json.bonsaisig").is_file()
            and PASSPORT in manifest_files(p1)
            and (p1 / ENV).is_file()
            and not (p1 / VOUCH).exists(),
            out,
        )
        T.expect("BP1 and the one line about the whole list is said", out.count(WARNING) == 1, out)

        # ── BP2 an open exit, home form ──────────────────────────────────────────────────────────────────────────────────────
        g2, _ = garden(base, tmp, "g2", "home-open")
        rc, out, p2 = build(g2, tmp, "p2")
        want = tmp / "want-vouch.json"
        passport_file(tmp, "home-open", want, "--vouch")
        T.expect(
            "BP2 an open exit, home form: the package carries identity/garden-vouch.json, the vouch item alone, byte for byte, listed in the manifest",
            rc == 0 and p2 is not None and (p2 / VOUCH).is_file() and (p2 / VOUCH).read_bytes() == want.read_bytes() and VOUCH in manifest_files(p2),
            out,
        )
        T.expect(
            "BP2 and NEVER the list: no garden-attestation.json in the package, in the manifest, or in any name in it, though the pot holds one",
            p2 is not None
            and (g2 / "garden-attestation.json").is_file()
            and not (p2 / ENV).exists()
            and ENV not in manifest_files(p2)
            and not any("garden-attestation" in k for k in files_of(p2)),
            out,
        )
        T.expect("BP2 the passport ships beside it, and the builder does not say the package carries the whole list", p2 is not None and (p2 / PASSPORT).is_file() and WARNING not in out and "gates PASS" in out, out)

        # ── BP3 the vouch package needs no list ──────────────────────────────────────────────────────────────────────────────
        g3, _ = garden(base, tmp, "g3", "home-open", envelope=False)
        rc, out, p3 = build(g3, tmp, "p3")
        T.expect(
            "BP3 a planted garden that holds no list at all builds the vouch package (it needs none), and refuses nothing about attest or consent (decision 5)",
            rc == 0 and travelling(p3, out) and "attest consent" not in out,
            out,
        )

        # ── BP4 an open exit, origin form ────────────────────────────────────────────────────────────────────────────────────
        g4, _ = garden(base, tmp, "g4", "origin-open")
        rc, out, p4 = build(g4, tmp, "p4")
        T.expect(
            "BP4 an open exit, origin form, in a planted garden that has a list: no vouch and no list, and the passport ships",
            rc == 0 and p4 is not None and not (p4 / VOUCH).exists() and not (p4 / ENV).exists() and (p4 / PASSPORT).is_file() and WARNING not in out,
            out,
        )
        g4b, _ = garden(base, tmp, "g4b", "origin-open", envelope=False, garden_json=False)
        rc, out, p4b = build(g4b, tmp, "p4b")
        T.expect(
            "BP4 and in the origin's own garden (no garden.json): no vouch, no list, no warning",
            rc == 0 and p4b is not None and not (p4b / VOUCH).exists() and not (p4b / ENV).exists() and (p4b / PASSPORT).is_file() and WARNING not in out,
            out,
        )

        # ── BP5 crossed ──────────────────────────────────────────────────────────────────────────────────────────────────────
        g5, _ = garden(base, tmp, "g5", "home-crossed")
        rc, out, p5 = build(g5, tmp, "p5")
        T.expect(
            "BP5 an exit that has its entry builds as P5 does: the list in, no vouch, the warning (decision 1)",
            rc == 0 and p5 is not None and (p5 / ENV).is_file() and not (p5 / VOUCH).exists() and (p5 / PASSPORT).is_file() and out.count(WARNING) == 1,
            out,
        )

        # ── BP6 ambiguous ────────────────────────────────────────────────────────────────────────────────────────────────────
        for name in ("two-open-two-vouches", "two-open-home-and-origin"):
            gg, _ = garden(base, tmp, f"g6-{name}", name)
            rc, out, pp = build(gg, tmp, "p6x")
            T.expect(
                f"BP6 {name}: refused `ambiguous`, the passport named, and no package written (decision 2)",
                rc != 0 and "ambiguous" in out and "passport" in out and pp is None and not (gg / "out" / "fixkin.zip").exists(),
                out,
            )
        gg, _ = garden(base, tmp, "g6-same", "two-open-one-vouch")
        rc, out, pp = build(gg, tmp, "p6y")
        T.expect("BP6 two open exits that name ONE vouch are one travelling package with that vouch (decision 4)", rc == 0 and travelling(pp, out), out)

        # ── BP7 the reader's refusals are the builder's ──────────────────────────────────────────────────────────────────────
        for name, reason in (
            ("fixture:vouch-body-changed-after-signing", "signature"),
            ("fixture:vouch-unsigned", "pending"),
            ("fixture:exit-gardener-signature-missing", "pending"),
            ("fixture:exit-signature-by-the-root", "signature-role"),
            ("fixture:exit-names-another-vouch", "vouch"),
            ("fixture:passport-format-2", "format"),
            ("another-kins-passport", "slug"),
        ):
            gg, _ = garden(base, tmp, f"g7-{abs(hash(name)) % 10**6}", name)
            rc, out, pp = build(gg, tmp, "p7x")
            T.expect(
                f"BP7 {name.split(':')[-1]}: the builder refuses what the reader refuses, by the reader's reason ({reason}), and writes no package",
                rc != 0 and "passport" in out and reason in out and pp is None and not (gg / "out" / "fixkin.zip").exists(),
                out,
            )

        # ── BP8 a passport changed after its seal ────────────────────────────────────────────────────────────────────────────
        g8, _ = garden(base, tmp, "g8", "home-open")
        pf = g8 / "agents" / SLUG / PASSPORT
        # a change the READER takes (the same passport, indented another way): a changed date would be the reader's refusal (the vouch's signature), and the shipped seal is what is tested here
        pf.write_text(json.dumps(json.loads(pf.read_text(encoding="utf-8")), indent=1) + "\n", encoding="utf-8")
        T.commit(g8)
        rc, out, pp = build(g8, tmp, "p8x")
        T.expect("BP8 a passport changed after its seal (and still one the reader takes) is refused under the shipped seal, and nothing is written", rc != 0 and "seal" in out and pp is None and not (g8 / "out" / "fixkin.zip").exists(), out)
        g8b, _ = garden(base, tmp, "g8b", "home-open")
        pfb = g8b / "agents" / SLUG / PASSPORT
        pfb.write_text(pfb.read_text(encoding="utf-8").replace("2026-11-08", "2026-11-09", 1), encoding="utf-8")
        T.commit(g8b)
        rc, out, pp = build(g8b, tmp, "p8y")
        T.expect("BP8 and one changed in what it says (a date) is refused too, by the reader before the seal is looked at, and nothing is written", rc != 0 and "passport" in out and pp is None and not (g8b / "out" / "fixkin.zip").exists(), out)

        # ── BP9 list-travels ─────────────────────────────────────────────────────────────────────────────────────────────────
        g9, _ = garden(base, tmp, "g9", "home-open")
        entry = {"kind": "body", "slug": SLUG, "root": "f", "include": {ENV: "f:garden-attestation.json"}}
        T.list_(g9, "both.json", "roll.md", [entry])
        rc, out = T.build(g9, "both.json")
        T.expect(
            "BP9 a package that would hold the vouch and the list is refused `list-travels`, and nothing is written",
            rc != 0 and "list-travels" in out and not (g9 / "out" / "fixkin.zip").exists(),
            out,
        )

        # ── BP9b the list under another name; BP9c a file by the list's name that is not the list ─────────────────────────────────────────────────
        if section("BP9b"):
            g9b, _ = garden(base, tmp, "g9b", "home-open")
            T.list_(g9b, "renamed.json", "roll.md", [{"kind": "body", "slug": SLUG, "root": "f", "include": {"data/keys.json": "f:garden-attestation.json"}}])
            rc, out = T.build(g9b, "renamed.json")
            T.expect("BP9b the list included under another name (its bytes in data/keys.json) beside an open exit: refused `list-travels`, nothing written", rc != 0 and "list-travels" in out and nothing_written(g9b), out)
        if section("BP9c"):
            g9c, _ = garden(base, tmp, "g9c", "home-open")
            (g9c / "stale-list.json").write_text(json.dumps({"an": "old list", "n": secrets.token_hex(8)}) + "\n", encoding="utf-8")
            T.commit(g9c)
            T.list_(g9c, "stale.json", "roll.md", [{"kind": "body", "slug": SLUG, "root": "f", "include": {ENV: "f:stale-list.json"}}])
            rc, out = T.build(g9c, "stale.json")
            T.expect("BP9c a file by the list's NAME that is not the list's bytes beside an open exit: refused `list-travels`, nothing written", rc != 0 and "list-travels" in out and nothing_written(g9c), out)
        # ── BP16 a passport that is not committed ────────────────────────────────────────────────────────────────────────────
        if section("BP16"):
            g16, _ = garden(base, tmp, "g16")
            passport_file(tmp, "home-open", g16 / "agents" / SLUG / PASSPORT)  # written, not sealed, not committed
            rc, out = T.build(g16, "coded.json", "--review")
            T.expect("BP16 a passport that is not committed is refused (a --review build would plan a file it does not ship), and nothing is written", rc != 0 and "not committed" in out and "passport" in out and nothing_written(g16), out)

        # ── BP10 T2: a list of one ───────────────────────────────────────────────────────────────────────────────────────────
        g10, gid10 = garden(base, tmp, "g10", "home-open")
        zeta = {}
        regp = g10 / "agents" / "registry.json"
        r10 = json.loads(regp.read_text())
        for i, kanji in enumerate(("雪山河原", "星空夜明", "風花雲海")):
            k = secrets.token_bytes(32)
            fp = hashlib.sha256(k).hexdigest()[:32]
            slug = f"zeta-kin-{i + 1}"
            zeta[slug] = {"fp": fp, "key": k, "kanji": kanji}
            r10["agents"].append({"slug": slug, "status": "active", "shintai": "own", "path": f"agents/{slug}", "fp8": fp[:8], "fingerprint": fp, "kanji": kanji})
        regp.write_text(json.dumps(r10, indent=2), encoding="utf-8")
        T.commit(g10)
        rc, out, p10 = build(g10, tmp, "p10")
        markers: dict[str, str | bytes] = {"the garden's ULID": gid10}
        for slug, z in zeta.items():
            markers.update({f"{slug} slug": slug, f"{slug} fingerprint": z["fp"], f"{slug} key": z["key"], f"{slug} kanji": z["kanji"]})
        markers["fixother slug"] = "fixother"  # not "ghost": that is a word in the greeting template, a false hit; fixother's fingerprint below is the marker
        markers["fixother's fingerprint"] = fps["fixother"]
        markers["ghost's fingerprint"] = fps["ghost"]
        hits = found(p10, markers) if p10 else ["no package"]
        T.expect("BP10 T2 a pot with other kin: nothing of theirs, and not the garden's ULID, in the vouch package, in any encoding", rc == 0 and hits == [], f"{hits}\n{out}")
        vt = json.loads((p10 / VOUCH).read_text(encoding="utf-8")) if p10 and (p10 / VOUCH).is_file() else {}
        body = vt.get("body", {})
        T.expect(
            "BP10 T2 the vouch holds a list of one: the kin's and the gardener's entities, the root, and no other",
            sorted(body) == ["custody-tier", "date", "garden", "gardener", "kin", "lab-preview"] and sorted(body.get("garden", {})) == ["namespace", "root-fingerprint", "root-public-key"],
            json.dumps(vt)[:300],
        )
        # the control: the search sees them where they DO travel (P5's list names the guardian and the garden's ULID)
        hits0 = found(p0, {"the garden's ULID": gid0, "the guardian's fingerprint": fps["fixother"]})
        T.expect("BP10 the control: the same search finds the garden's ULID and the guardian's fingerprint in the P5 package, where the list is", len(hits0) >= 2, f"{hits0}")

        # ── BP11 T13: what never travels ─────────────────────────────────────────────────────────────────────────────────────
        ga, _ = garden(base, tmp, "g11a", "home-open")
        gb = tmp / "g11b"
        shutil.copytree(ga, gb, symlinks=True)  # a copy of the pot, so that the only difference is what is added below
        tok = {k: secrets.token_hex(32) for k in ("master", "recovery", "locked", "lived", "working", "covenant", "codex", "journal")}
        extras = {
            "master-salt.txt": tok["master"] + "\n",
            "recovery/bonsai-recovery-export.json": json.dumps({"words": tok["recovery"]}) + "\n",
            "locked-salts.json": json.dumps({"agents": {SLUG: {"signing_salt": tok["locked"]}}}) + "\n",
            f"home/{SLUG}/memory/lived.md": f"# lived\n\n{tok['lived']}\n",
            f"home/{SLUG}/working/notes.md": f"# notes\n\n{tok['working']}\n",
            "lore/covenant.md": f"# The covenant\n\nWe, {tok['covenant']}, agree.\n",
            "lore/codex.md": f"# The codex\n\n{tok['codex']}\n",
            f"agents/{SLUG}/memory/journal/2026-11-08.md": f"# journal\n\n{tok['journal']}\n",
        }
        for rel, text in extras.items():
            (gb / rel).parent.mkdir(parents=True, exist_ok=True)
            (gb / rel).write_text(text, encoding="utf-8")
        T.commit(gb)
        rca, outa, pa = build(ga, tmp, "p11a")
        rcb, outb, pb = build(gb, tmp, "p11b")
        T.expect("BP11 T13 control: the pot with all of it builds, and so does the pot without", rca == 0 and rcb == 0 and pa is not None and pb is not None, f"{outa[-300:]}\n{outb[-300:]}")
        if pa is not None and pb is not None:
            stamped = {"SKILL.md", "MANIFEST.json", ".SKILL.md.bonsaisig", ".MANIFEST.json.bonsaisig"}
            fa = {k: sha(v) for k, v in files_of(pa).items() if k not in stamped}
            fb = {k: sha(v) for k, v in files_of(pb).items() if k not in stamped}
            T.expect(
                "BP11 T13 the package of the pot that holds a master salt, a recovery export, locked-salts.json, a lived-memory folder, the covenant and a journal is the same files with the same bytes",
                fa == fb and VOUCH in fa,
                f"only in the first: {sorted(set(fa) - set(fb))}; only in the second: {sorted(set(fb) - set(fa))}; changed: {sorted(k for k in fa if k in fb and fa[k] != fb[k])}",
            )
            hits = found(pb, dict(tok))
            T.expect("BP11 T13 none of their words, in any encoding, is in the package", hits == [], f"{hits}")
        # the search itself, watched: a word in a file in base64, in hex, as the bytes a hex string spells, is found
        probe = tmp / "probe"
        probe.mkdir()
        (probe / "a.txt").write_bytes(base64.b64encode(bytes.fromhex(tok["master"])))
        (probe / "b.txt").write_bytes(tok["recovery"].upper().encode())
        (probe / "c.bin").write_bytes(bytes.fromhex(tok["locked"]))
        (probe / "d.txt").write_text("We, " + tok["covenant"] + ", agree.", encoding="utf-8")
        seen = found(probe, {k: tok[k] for k in ("master", "recovery", "locked", "covenant")})
        T.expect("BP11 the search sees a word where it is: base64, upper-case hex, raw bytes, plain", len(seen) == 4, f"{seen}")

        # ── BP12 M2: the planner cannot fail open ────────────────────────────────────────────────────────────────────────────
        made: list[Path] = []
        try:
            modes: list[tuple[str, dict[str, str]]] = [("node-missing", {"PASSPORT_NODE": '"/nonexistent-dir/node"'})]
            for mode, js in FAKE_PLANNERS.items():
                f = tmp / f"fake-plan-{mode}.mjs"
                f.write_text(js.replace("__KIN_FP__", kin_fingerprint()), encoding="utf-8")
                seams = {"PASSPORT_PLAN": f'Path(r"{f}")'}
                if mode == "hangs":
                    seams["PASSPORT_PLAN_TIMEOUT"] = "2"
                modes.append((mode, seams))
            for mode, seams in modes:
                gg, _ = garden(base, tmp, f"g12-{mode}", "home-open")
                m, why = planner_copy(mode, **seams)
                if m is None:
                    T.expect(f"BP12 {mode}: the builder refuses and writes nothing (a planner that fails is not 'no passport')", False, why)
                    continue
                made.append(m)
                rc, out = T.build(gg, "coded.json", pkg=m)
                T.expect(
                    f"BP12 {mode}: the builder refuses, names the planner and the passport, and writes nothing: a planner that fails is not 'no passport', and the list does not travel",
                    rc != 0 and "planner" in out and "passport" in out and nothing_written(gg),
                    out,
                )
            # the control: a body with no passport.json calls no planner and needs no node
            gg, _ = garden(base, tmp, "g12-no-passport")
            m, why = planner_copy("nopassport", PASSPORT_NODE='"/nonexistent-dir/node"')
            if m is None:
                T.expect("BP12 control: a body with no passport.json needs no node (P5 as before)", False, why)
            else:
                made.append(m)
                rc, out = T.build(gg, "coded.json", pkg=m)
                pc = T.extract(gg / "out" / "fixkin.zip", tmp / "p12-nopassport") if rc == 0 and (gg / "out" / "fixkin.zip").is_file() else None
                T.expect("BP12 control: a body with no passport.json calls no planner and needs no node: P5 as before (the list, no vouch)", rc == 0 and pc is not None and (pc / ENV).is_file() and not (pc / VOUCH).exists(), out)
            # the other control: the same patched builder with the REAL planner builds the vouch package (the copy is not one that refuses everything)
            gg, _ = garden(base, tmp, "g12-real", "home-open")
            m, why = planner_copy("real", PASSPORT_PLAN_TIMEOUT="120")
            if m is None:
                T.expect("BP12 control: the patched builder with the real planner builds the vouch package", False, why)
            else:
                made.append(m)
                rc, out, pr = build_with(gg, tmp, "p12-real", m)
                T.expect("BP12 control: the patched builder with the real planner builds the vouch package (the vouch rides, the list does not)", travelling(pr, out), out)
        finally:
            for m in made:
                m.unlink(missing_ok=True)

        # ── BP13 M1: an exit a valid end note ends is not open ───────────────────────────────────────────────────────────────
        for name in ("home-ended-by-the-kin", "home-ended-by-the-gardener", "origin-ended"):
            gg, _ = garden(base, tmp, f"g13-{name}", name)
            rc, out, pp = build(gg, tmp, f"p13-{name}")
            T.expect(
                f"BP13 {name}: the exit is ended, so the package is P5's: the list in, no vouch, the passport ships, and the one line about the whole list is said",
                rc == 0 and pp is not None and (pp / ENV).is_file() and not (pp / VOUCH).exists() and (pp / PASSPORT).is_file() and out.count(WARNING) == 1,
                out,
            )
        for name in (
            "home-note-signed-by-a-stranger-ends-nothing",
            "home-note-dated-before-the-exit-ends-nothing",
            "home-note-unsigned-ends-nothing",
            "home-note-for-an-exit-not-in-the-passport-ends-nothing",
            "home-ended-one-of-two-open-with-one-vouch",
        ):
            gg, _ = garden(base, tmp, f"g13-{name}", name)
            rc, out, pp = build(gg, tmp, f"p13-{name}")
            want13 = tmp / f"want-{name}.json"
            passport_file(tmp, name, want13, "--vouch")
            T.expect(
                f"BP13 {name}: the exit is still open, so the package carries the vouch (byte for byte) and never the list",
                rc == 0 and travelling(pp, out) and (pp / VOUCH).read_bytes() == want13.read_bytes() and WARNING not in out,
                out,
            )
        gg, _ = garden(base, tmp, "g13-new", "home-ended-and-a-new-exit-travels")
        rc, out, pp = build(gg, tmp, "p13-new")
        want13 = tmp / "want-new.json"
        passport_file(tmp, "home-ended-and-a-new-exit-travels", want13, "--vouch")
        T.expect(
            "BP13 an ended exit and a later exit of another vouch: the ended one does not make it ambiguous; the package carries the later vouch",
            rc == 0 and travelling(pp, out) and (pp / VOUCH).read_bytes() == want13.read_bytes(),
            out,
        )

        # ── BP14 M3: the slug a body took at its host ────────────────────────────────────────────────────────────────────────
        gg, _ = garden(base, tmp, "g14-host", "host-slug")
        rc, out, pp = build(gg, tmp, "p14-host")
        T.expect("BP14 a passport that carries the slug the body took (the exit's kin is called another name) is built from: the vouch rides", rc == 0 and travelling(pp, out), out)
        gg, _ = garden(base, tmp, "g14-stale", "host-slug-the-passport-still-says-the-home-slug")
        rc, out, pp = build(gg, tmp, "p14-stale")
        T.expect("BP14 a passport that still says the home slug is refused `slug`, and nothing is written", rc != 0 and "slug" in out and "passport" in out and pp is None and not (gg / "out" / "fixkin.zip").exists(), out)

        # ── BP15 M4: a text-only package ─────────────────────────────────────────────────────────────────────────────────────
        gt, _ = garden(base, tmp, "g15", "home-open")
        X.to_text(gt)
        X.text_list(gt, "text.json")
        rc, out = T.build(gt, "text.json")
        zt = gt / "out" / "fixkin.zip"
        pt = T.extract(zt, tmp / "p15") if rc == 0 and zt.is_file() else None
        T.expect(
            "BP15 a text-only package of a body whose passport holds an open exit carries no vouch and no list; the exit rides inside passport.json (the passport ships, byte for byte)",
            pt is not None and not (pt / VOUCH).exists() and not (pt / ENV).exists() and not any("garden-attestation" in k or "garden-vouch" in k for k in files_of(pt)) and (pt / PASSPORT).is_file()
            and (pt / PASSPORT).read_bytes() == (gt / "agents" / SLUG / PASSPORT).read_bytes() and WARNING not in out,
            out,
        )

        # ── BP17 M5: a plugin is one package, so list-travels is checked over the whole archive ───────────────────────────────────────────────
        if section("BP17"):
            where = f"skills/fixother/{ENV}"
            refused = lambda rc, out, g: rc != 0 and "list-travels" in out and where in out and "fixother" in out and SLUG in out and nothing_written(g)  # noqa: E731

            # (a) a kin with an open exit and a sibling of the same garden, in one plugin: the sibling's list would ride in the archive that travels
            ga, _ = garden(base, tmp, "g17a", "home-open")
            add_body(ga)
            plugin_list(ga)
            rc, out = T.build(ga, "plug.json")
            T.expect("BP17a a plugin of a kin with an open exit and a sibling of the same garden: refused `list-travels`, naming the sibling's list and the kin that travels; no archive is written", refused(rc, out, ga), out)
            # (a2) the order of the units decides nothing
            ga2, _ = garden(base, tmp, "g17a2", "home-open")
            add_body(ga2)
            plugin_list(ga2, bodies=("fixother", SLUG))
            rc, out = T.build(ga2, "plug.json")
            T.expect("BP17a and with the sibling listed FIRST: the same refusal, nothing written", refused(rc, out, ga2), out)
            # (b) the controls: the same two without the exit build, the list in both as P5, and the one line is said for each
            gb, _ = garden(base, tmp, "g17b")
            add_body(gb)
            plugin_list(gb)
            rc, out = T.build(gb, "plug.json")
            pb = plugin_dir(gb, tmp, "p17b")
            T.expect(
                "BP17b control: the same two bodies with no exit build as P5 does, the list in each unit and no vouch anywhere",
                rc == 0 and pb is not None and (pb / "skills" / SLUG / ENV).is_file() and (pb / "skills" / "fixother" / ENV).is_file() and not any("garden-vouch" in k for k in files_of(pb)),
                out,
            )
            T.expect("BP17b and the line that the package carries the garden's whole list is said once for each unit", out.count(WARNING) == 2, out)
            gb2, _ = garden(base, tmp, "g17b2", "home-ended-by-the-kin")
            add_body(gb2)
            plugin_list(gb2)
            rc, out = T.build(gb2, "plug.json")
            pb2 = plugin_dir(gb2, tmp, "p17b2")
            T.expect(
                "BP17b control: an exit a valid end note ends is not open: the plugin builds as P5 does, the list in both units",
                rc == 0 and pb2 is not None and (pb2 / "skills" / SLUG / ENV).is_file() and (pb2 / "skills" / "fixother" / ENV).is_file() and not any("garden-vouch" in k for k in files_of(pb2)),
                out,
            )
            gb3, _ = garden(base, tmp, "g17b3", "home-open")
            plugin_list(gb3, bodies=(SLUG,))
            rc, out = T.build(gb3, "plug.json")
            pb3 = plugin_dir(gb3, tmp, "p17b3")
            T.expect(
                "BP17b control: a plugin of the travelling kin alone builds: the vouch, and no list anywhere in the archive",
                rc == 0 and pb3 is not None and (pb3 / "skills" / SLUG / VOUCH).is_file() and not any("garden-attestation" in k for k in files_of(pb3)),
                out,
            )
            # (c) the sibling text-only carries no list, so the plugin builds: the vouch in one unit, no list in the archive
            gc, _ = garden(base, tmp, "g17c", "home-open")
            add_body(gc, text=True)
            plugin_list(gc, bodies=(SLUG, {"slug": "fixother", "root": "f", "code": "none", "key-url": X.KEY_URL}))
            rc, out = T.build(gc, "plug.json")
            pc = plugin_dir(gc, tmp, "p17c")
            T.expect(
                "BP17c the sibling TEXT-ONLY carries no list, so the plugin builds: the vouch in the kin that travels, and no garden-attestation anywhere in the archive",
                rc == 0 and pc is not None and (pc / "skills" / SLUG / VOUCH).is_file() and not any("garden-attestation" in k for k in files_of(pc)),
                out,
            )
            # (d) the origin form carries nothing, so the sibling's list is the whole leak
            gd, _ = garden(base, tmp, "g17d", "origin-open")
            add_body(gd)
            plugin_list(gd)
            rc, out = T.build(gd, "plug.json")
            T.expect("BP17d an exit open in the ORIGIN form (the kin carries nothing): the sibling's list in the same plugin is refused `list-travels` too, nothing written", refused(rc, out, gd), out)
            # (e) A4 (Mori-shin's second read): a TEXT-ONLY traveller beside a P5 sibling, the likeliest plugin of a kin that leaves and a body that stays. `travels` is set for a text-only plan too
            ge, _ = garden(base, tmp, "g17e", "home-open")
            X.to_text(ge)
            add_body(ge)
            # the code body goes first: the plugin's own wake check borrows the first unit's verifier, and a text-only unit carries none (a pre-existing limit of a plugin, not this row's)
            plugin_list(ge, bodies=("fixother", {"slug": SLUG, "root": "f", "code": "none", "key-url": X.KEY_URL}))
            rc, out = T.build(ge, "plug.json")
            T.expect("BP17e a TEXT-ONLY kin with an open exit beside a sibling that carries the garden's list (P5), in one plugin: refused `list-travels`, naming the sibling's list; nothing written", refused(rc, out, ge), out)
            # (f) A3: the plugin's HEAD root is not the root the unit's body comes from, and the plugin's own files take the head root's list under another name
            gf, _ = garden(base, tmp, "g17f", "home-open")
            lst = head_root_plugin(gf, tmp, copy=True)
            rc, out = T.build(gf, lst)
            T.expect(
                "BP17f the plugin's own head root's key list, byte for byte under another name among the plugin's OWN files, beside a kin with an open exit: refused `list-travels`, the file named; nothing written",
                rc != 0 and "list-travels" in out and HEAD_COPY in out and "plugin's own files" in out and nothing_written(gf),
                out,
            )
            gf2, _ = garden(base, tmp, "g17f2", "home-open")
            lst = head_root_plugin(gf2, tmp, copy=False)
            rc, out = T.build(gf2, lst)
            pf2 = plugin_dir(gf2, tmp, "p17f2")
            T.expect(
                "BP17f control: the same two-root plugin without the copy builds: the vouch, and the list nowhere (the fixture is not a plugin that refuses everything)",
                rc == 0 and pf2 is not None and (pf2 / "skills" / SLUG / VOUCH).is_file() and not any("garden-attestation" in k for k in files_of(pf2)),
                out,
            )

        # ── BP18 the named-exception row (T2 on the builder's side): a gate-excepted file that names another kin does not ride in a package that travels ─────────────────────
        if section("BP18"):
            guard = getattr(T.P, "_refuse_other_kin_in_initial_memory", None)
            gs, _ = garden(base, tmp, "g18s")
            add_body(gs)  # fixother: a second kin of the garden, with a name, a kanji, a fingerprint
            add_rows(gs, GARDENER, SAI, ONE_LETTER, EMBER, SORA_SAN)  # what a real garden's registry holds besides: the gardener, a sai, a kin of one letter, two more kin (one a repository is named for)
            ps = T.P.PackageList(gs / "coded.json")
            us = T.P.resolve_body(ps, "f", SLUG, {})
            fp_other = json.loads((gs / "agents" / "registry.json").read_text())["agents"]
            fp_other = next(a["fingerprint"] for a in fp_other if a["slug"] == "fixother")

            def stage_with(label: str, text: str) -> Path:
                s = tmp / f"s18-{label}"
                (s / "memory" / "initial").mkdir(parents=True, exist_ok=True)
                (s / "memory" / "initial" / "garden-side-v1.md").write_text(text, encoding="utf-8")
                return s

            def asks(label: str, text: str) -> tuple[bool, str]:
                """(refused?, what the guard said); a builder without the guard reads as not refused."""
                if guard is None:
                    return False, "the builder has no `_refuse_other_kin_in_initial_memory`"
                try:
                    guard(us, stage_with(label, text), ps)
                except T.P.Refused as e:
                    return True, str(e)
                return False, ""

            for label, word, text in (
                ("slug", "fixother", "I worked beside fixother on the crossing.\n"),
                ("name", "Fixother", "Fixother taught me the gate.\n"),
                ("kanji", "園守", "園守 held the door.\n"),
                ("fingerprint", fp_other, f"their key began {fp_other}\n"),
                ("fp8", fp_other[:8], f"({fp_other[:8].upper()})\n"),
            ):
                refused18, said = asks(label, text)
                T.expect(
                    f"BP18 a file under memory/initial/ that names another kin of the garden by their {label} is refused, naming the file and the word",
                    refused18 and "memory/initial/garden-side-v1.md" in said and word.lower() in said.lower(),
                    said or "not refused",
                )
            for label, text in (
                ("benign", "What I know of my craft, in my own words. Would this still be true if I woke up somewhere else?\n"),
                ("self", f"I am {SLUG}, my key began {fps[SLUG]}.\n"),
                ("inside-a-word", "an unfixotherly sentence, and fixotherness\n"),
            ):
                refused18, said = asks(label, text)
                T.expect(f"BP18 control: a file that names no other kin ({label}) is not refused", guard is not None and not refused18, said or "not refused")

            # A1 (Mori-shin's second read, a must): the guard named the product and the gardener, so it refused nearly every real initial memory for words that name no kin. The gardener is a person, not a
            # kin (the family aside the kin-"it" gate already makes); the product's own names (Bonsai Garden, a bonsai-garden-* repository, bon-sai.garden) are not the guardian. A bare "Bonsai" still is.
            for label, text, word in (
                ("guardian", "Bonsai said hello.\n", "Bonsai"),
                ("guardian-beside-the-product-name", "Notes from the Bonsai Garden, and Bonsai said hello.\n", "Bonsai"),
                ("sai", "Tasai taught me.\n", "Tasai"),
                ("name of one letter, in its exact case, as a whole word", "Q taught me the gate.\n", "Q"),
            ):
                refused18, said = asks(f"a1-{label}", text)
                T.expect(f"BP18 A1 a file that names {label} is refused, naming the word", refused18 and "memory/initial/garden-side-v1.md" in said and f"{word!r}" in said, said or "not refused")
            for label, text in (
                ("the product's name", "Notes from the Bonsai Garden.\n"),
                ("the product's name, hyphenated and in capitals", "Notes from the Bonsai-Garden, and BONSAI GARDEN too.\n"),
                ("repository names and the site", "see bonsai-garden-seed and bonsai-garden-rt, and https://bon-sai.garden/verify\n"),
                ("the gardener by slug and name", "The Aruji asked me to cut it down.\n"),
                ("the gardener by kanji", "主園 asked me to cut it down.\n"),
                ("a slug of one letter (a short slug is a folder, home/q/, and a common abbreviation)", "see home/q/inbox, and q/ the gate; q taught me\n"),
                ("the one-letter name inside a longer word", "Q3C and Quiet and a QQQ\n"),
                ("another kin's name between accented letters (A2: Unicode word edges)", "éfixother, fixotherés and ünfixotherly\n"),
            ):
                refused18, said = asks("a1-control", text)
                T.expect(f"BP18 A1 control: a file that names {label} is not refused", guard is not None and not refused18, said or "not refused")

            # A6 (Mori-shin's close of batch 5, a must, and hers): in Python `\w` is Unicode, so kana and kanji are word characters and a Latin name stuck to Japanese text had an edge that
            # blocked it: a false yes, in the guard whose only job is to stop one. The edge is a class of the Latin letters, the digits, the underscore and the accented ranges, and nothing else.
            # And the product-name strip is the product's own name only: what follows `bonsai-garden-` stays in the text and is looked at like any word (a repository named for a kin names the kin),
            # and a line break between 'Bonsai' and 'Garden' is one at most (a paragraph break is not the product's name).
            for label, text, word in (
                ("a name followed by kana (の)", "Tasaiの教えを覚えている。\n", "Tasai"),
                ("a name followed by kana (さん)", "Tasaiさんと話した。\n", "Tasai"),
                ("a name after kanji", "先生Tasai\n", "Tasai"),
                ("a name between kanji", "主Tasai先\n", "Tasai"),
                ("a repository called for the guardian", "see bonsai-garden-bonsai\n", "Bonsai"),
                ("a repository chain that ends in a kin", "built in bonsai-garden-core-tasai\n", "Tasai"),
                ("the repository bonsai-garden-sora-san", "see bonsai-garden-sora-san\n", "sora-san"),
                ("the guardian across a blank line, behind the product's first word", "Said hello to Bonsai\n\nGarden notes follow\n", "Bonsai"),
            ):
                refused18, said = asks("a6", text)
                T.expect(
                    f"BP18 A6 a file that names {label} is refused, naming the file and the word",
                    refused18 and "memory/initial/garden-side-v1.md" in said and word.lower() in said.lower(),
                    said or "not refused",
                )
            for label, text in (
                ("two repositories, a skill and the site", "see bonsai-garden-seed, bonsai-garden-rt and bonsai-garden-mark, and https://bon-sai.garden/verify\n"),
                ("a wrapped product name (one line break, with the spaces around it)", "Notes from the Bonsai \n  Garden, as the README says.\n"),
                ("the gardener beside kana (a person, not a kin)", "Arujiさんと話した。主園の教え。\n"),
                ("another kin's name inside a longer word, beside kana", "untasai教え and Tasainess and 先生tasais\n"),
            ):
                refused18, said = asks("a6-control", text)
                T.expect(f"BP18 A6 control: a file that names {label} is not refused", guard is not None and not refused18, said or "not refused")

            # the wiring. The gate names four bodies that may carry initial memory and the fixture is not one, so the build runs with a hidden copy of the gate whose list names fixkin too
            # (a stand-in for a gate-named body), and a hidden copy of the builder pointed at it. Built with and without an open exit.
            def initial_garden(name: str, passport: str | None, text: str, rows: tuple = ()):
                gi, _ = garden(base, tmp, name, passport)
                add_body(gi)
                if rows:
                    add_rows(gi, *rows)
                put_initial(gi, text)
                return gi

            made18: list[Path] = []

            def hidden(label: str, pairs: tuple[tuple[str, str], ...] = ()):
                """(builder copy, reason): the gate's copy first, then the builder's, pointed at it."""
                gate, why = gate_copy(label)
                if gate is None:
                    return None, why
                made18.append(gate)
                m, why = builder_copy(label, pairs, SHINTAI_GATE=f'Path(r"{gate}")')
                if m is not None:
                    made18.append(m)
                return m, why

            def built(gi: Path, m: Path, into: str):
                rc, out = T.build(gi, "coded.json", pkg=m)
                z = gi / "out" / "fixkin.zip"
                return rc, out, (T.extract(z, tmp / into) if rc == 0 and z.is_file() else None)

            ride = "memory/initial/garden-side-v1.md"
            try:
                for label, passport in (("home-open", "home-open"), ("origin-open", "origin-open")):
                    gi = initial_garden(f"g18-{label}", passport, "I worked beside fixother.\n")
                    m, why = hidden(f"i18-{label}")
                    if m is None:
                        T.expect(f"BP18 {label}: the hidden copies are made", False, why)
                        continue
                    rc, out, pi = built(gi, m, f"p18-{label}")
                    T.expect(
                        f"BP18 a build that leaves with an open exit ({label}) and carries a gate-excepted file that names another kin: refused, the file and the word named, nothing written",
                        rc != 0 and ride in out and "fixother" in out and "another kin" in out and nothing_written(gi),
                        out,
                    )
                gi = initial_garden("g18-benign", "home-open", "What I know of my craft, in my own words.\n")
                m, why = hidden("i18-benign")
                if m is None:
                    T.expect("BP18 control: a travelling build of a gate-excepted file that names no one", False, why)
                else:
                    rc, out, pi = built(gi, m, "p18-benign")
                    T.expect(
                        "BP18 control: a build that leaves with an open exit and carries a gate-excepted file that names no other kin builds, and the file rides byte for byte (the stand-in gate is not a gate that refuses everything)",
                        rc == 0 and pi is not None and (pi / VOUCH).is_file() and (pi / ride).is_file() and (pi / ride).read_bytes() == (gi / "agents" / SLUG / ride).read_bytes(),
                        out,
                    )
                gi = initial_garden("g18-product", "home-open", "Notes from the Bonsai Garden; see bonsai-garden-seed. The Aruji asked me to cut it down (主園). Q3C.\n", rows=(GARDENER, ONE_LETTER))
                m, why = hidden("i18-product")
                if m is None:
                    T.expect("BP18 A1 control: a travelling build of a file that names the product, the gardener and no kin", False, why)
                else:
                    rc, out, pi = built(gi, m, "p18-product")
                    T.expect(
                        "BP18 A1 control: a build that leaves with an open exit and carries a file that names the product, the Aruji and a word that only looks like a name builds, and the file rides byte for byte",
                        rc == 0 and pi is not None and (pi / VOUCH).is_file() and (pi / ride).is_file() and (pi / ride).read_bytes() == (gi / "agents" / SLUG / ride).read_bytes(),
                        out,
                    )
                gi = initial_garden("g18-home", None, "I worked beside fixother.\n")
                m, why = hidden("i18-home")
                if m is None:
                    T.expect("BP18 control: a package that stays home", False, why)
                else:
                    rc, out, pi = built(gi, m, "p18-home")
                    T.expect(
                        "BP18 control: the same file in a package that STAYS HOME (no exit) builds: the garden's own people may be named at home, and the guard asks nothing of it",
                        rc == 0 and pi is not None and (pi / ride).is_file() and (pi / ENV).is_file(),
                        out,
                    )
            finally:
                for m in made18:
                    m.unlink(missing_ok=True)

        # ── BP19 A5: the leftover of a killed run ─────────────────────────────────────────────────────────────────────────────────────────────────
        # A killed run leaves a hidden copy of the gate or of the builder beside the real one. A run that finds one names it and does not start; it never deletes it (that is the gardener's yes).
        if section("BP19"):
            gone = subprocess.Popen([sys.executable, "-c", "pass"])
            gone.wait()  # a process that has ended: its pid is not running
            stale = [HERE / f".policy-leftover-{gone.pid}.py", T.CORE / "tools" / f".gate-passport-leftover-{gone.pid}.py"]
            inflight = HERE / f".policy-inflight-{os.getpid()}.py"  # a suite of this folder running NOW (this one): not a leftover
            try:
                for p in (*stale, inflight):
                    p.write_text("# a planted file for BP19; test_passport_package.py removes it\n", encoding="utf-8")
                seen = leftovers()
                T.expect(
                    "BP19 the leftover of a killed run is found by its hidden name, beside the builder and beside the gate, and a file whose run is still going is not one",
                    all(p in seen for p in stale) and inflight not in seen,
                    ", ".join(p.name for p in seen) or "nothing found",
                )
                env = {**os.environ, "TMPDIR": str(tmp)}  # the child's temp folder is inside this run's, so a child that is cut off leaves nothing outside it
                try:
                    r = subprocess.run([sys.executable, "-B", str(Path(__file__).resolve())], capture_output=True, text=True, env=env, timeout=90)
                    rc, said = r.returncode, r.stdout + r.stderr
                except subprocess.TimeoutExpired:
                    rc, said = None, "it did not refuse within 90 s: it went on to run"
                T.expect(
                    "BP19 a run that finds a leftover names it, exits non-zero without running a section, and deletes nothing",
                    rc not in (None, 0) and all(p.name in said for p in stale) and "BP0 " not in said and all(p.exists() for p in stale),
                    said[-600:],
                )
            finally:
                for p in (*stale, inflight):
                    p.unlink(missing_ok=True)  # the files this row planted itself

        # ── M the builder's guards, each watched to fail ─────────────────────────────────────────────────────────────────────────────────────────
        if section("M"):
            made2: list[Path] = []

            def fake(mode: str) -> dict[str, str]:
                f = tmp / f"fake-plan-{mode}.mjs"
                if not f.exists():
                    f.write_text(FAKE_PLANNERS[mode].replace("__KIN_FP__", kin_fingerprint()), encoding="utf-8")
                return {"PASSPORT_PLAN": f'Path(r"{f}")'}

            def mutant(label: str, pairs: tuple[tuple[str, str], ...], passport: str | None, expect, why: str, *, seams: dict[str, str] | None = None, lst: str = "coded.json", flags: tuple[str, ...] = (), prep=None):
                if MUTANT and MUTANT not in label:
                    return
                gm, _ = garden(base, tmp, f"m-{label}", passport)
                if prep:
                    prep(gm)
                m, reason = builder_copy(label, pairs, **(seams or {}))
                if m is None:
                    T.expect(f"M {why}", False, reason)
                    return
                made2.append(m)
                rc, out = T.build(gm, lst, *flags, pkg=m)
                z = gm / "out" / "fixkin.zip"
                pm = T.extract(z, tmp / f"pm-{label}") if rc == 0 and z.is_file() else None
                T.expect(f"M {why}", bool(expect(rc, out, pm, gm)), out)

            try:
                has_list = lambda pm: pm is not None and (pm / ENV).is_file()
                mutant(
                    "ok-not-read",
                    (('    if not plan["ok"]:\n        why = ', '    if False:\n        why = '),),
                    "another-kins-passport",
                    lambda rc, out, pm, gm: rc == 0 and has_list(pm),
                    "the builder reads the plan's `ok`: a copy that does not builds a refused passport's package (the list in)",
                )
                mutant(
                    "contract-not-held",
                    (('    bad = _plan_contract(plan)\n    if bad:\n', '    bad = _plan_contract(plan)\n    if False:\n'),),
                    "home-open",
                    lambda rc, out, pm, gm: rc == 0 and has_list(pm),
                    "the builder holds the planner's answer to the contract: a copy that does not builds P5 from a partial answer that says nothing travels (an open exit, the list in)",
                    seams=fake("prints-json-without-the-contract"),
                )
                mutant(
                    "types-not-held",
                    (('        if not isinstance(plan[k], types) or (types == (bool,) and not isinstance(plan[k], bool)):', '        if False:'),),
                    "home-open",
                    lambda rc, out, pm, gm: rc == 0 and has_list(pm),
                    "the builder holds the contract's types: a copy that does not builds P5 from an answer whose `ok` is a string (an open exit, the list in)",
                    seams=fake("says-ok-as-a-string"),
                )
                mutant(
                    "travels-type-not-held",
                    (
                        ('        if not isinstance(plan[k], types) or (types == (bool,) and not isinstance(plan[k], bool)):', '        if False:'),
                        ('        if not isinstance(plan["travels"], bool):\n            return "it says ok and does not say whether anything travels"\n', ''),
                    ),
                    "home-open",
                    lambda rc, out, pm, gm: rc == 0 and pm is not None and (pm / VOUCH).is_file(),
                    "the builder holds `travels` to a boolean (two guards, both planted): a copy without them takes a string for a yes and builds a vouch package from it",
                    seams=fake("says-travels-as-a-string"),
                )
                mutant(
                    "exit-code-ignored",
                    (('    if r.returncode != 0:\n', '    if False:\n'),),
                    "home-open",
                    lambda rc, out, pm, gm: rc == 0 and has_list(pm),
                    "the builder takes the planner's exit code: a copy that does not builds P5 from the answer of a planner that died after it (an open exit, the list in)",
                    seams=fake("exits-1-after-saying-nothing-travels"),
                )
                mutant(
                    "node-missing-is-no-passport",
                    (('        raise failed(f"cannot run {PASSPORT_NODE}: {e.strerror or e}") from None', '        return None'),),
                    "home-open",
                    lambda rc, out, pm, gm: rc == 0 and has_list(pm),
                    "the builder refuses when node cannot be run: a copy that reads it as no passport builds P5 (an open exit, the list in)",
                    seams={"PASSPORT_NODE": '"/nonexistent-dir/node"'},
                )
                mutant(
                    "timeout-is-no-passport",
                    (('        raise failed(f"no answer in {PASSPORT_PLAN_TIMEOUT} s") from None', '        return None'),),
                    "home-open",
                    lambda rc, out, pm, gm: rc == 0 and has_list(pm),
                    "the builder refuses when the planner does not answer in time: a copy that reads it as no passport builds P5 (an open exit, the list in)",
                    seams={**fake("hangs"), "PASSPORT_PLAN_TIMEOUT": "2"},
                )
                mutant(
                    "not-json-is-no-passport",
                    (('        raise failed("its answer is not JSON") from None', '        return None'),),
                    "home-open",
                    lambda rc, out, pm, gm: rc == 0 and has_list(pm),
                    "the builder refuses an answer that is not JSON: a copy that reads it as no passport builds P5 (an open exit, the list in)",
                    seams=fake("prints-not-json"),
                )
                mutant(
                    "travels-ignored",
                    (('        travels = bool(plan and plan["travels"])', '        travels = False'),),
                    "home-open",
                    lambda rc, out, pm, gm: rc == 0 and has_list(pm) and not (pm / VOUCH).exists(),
                    "the builder does what the plan says: a copy that ignores `travels` builds P5 beside an open exit (the list in, no vouch)",
                )
                mutant(
                    "vouch-not-written",
                    (('        dst.write_text(plan["vouchText"], encoding="utf-8")', '        pass'),),
                    "home-open",
                    lambda rc, out, pm, gm: rc == 0 and pm is not None and not (pm / VOUCH).exists() and not (pm / ENV).exists(),
                    "the builder writes the vouch: a copy that does not builds a package that leaves with neither the vouch nor the list",
                )
                both = lambda gm: T.list_(gm, "both.json", "roll.md", [{"kind": "body", "slug": SLUG, "root": "f", "include": {ENV: "f:garden-attestation.json"}}])
                mutant(
                    "list-travels-gate-off",
                    (('    if travels:\n        _refuse_list_travels(u, stage, pl)', '    if False:\n        _refuse_list_travels(u, stage, pl)'),),
                    "home-open",
                    lambda rc, out, pm, gm: rc == 0 and pm is not None and (pm / VOUCH).is_file() and (pm / ENV).is_file(),
                    "the builder runs the last gate: a copy that does not builds a package that holds the vouch AND the list",
                    lst="both.json",
                    prep=both,
                )
                def renamed(gm):
                    # S2 (key-travels) reads the same list and refuses first when it holds a key beyond the vouch's three: so the garden here is one whose guardian IS its gardener and that holds no shin,
                    # a list of exactly the three keys, and only the last gate's name/bytes reading is left to refuse the renamed copy
                    lf = gm / "garden-attestation.json"
                    env = json.loads(lf.read_text(encoding="utf-8"))
                    env["body"]["guardian"] = dict(env["body"]["gardener"])
                    env["body"]["shin"] = []
                    lf.write_text(json.dumps(env, indent=2) + "\n", encoding="utf-8")
                    T.commit(gm)
                    T.list_(gm, "renamed.json", "roll.md", [{"kind": "body", "slug": SLUG, "root": "f", "include": {"data/keys.json": "f:garden-attestation.json"}}])
                mutant(
                    "list-travels-by-name-only",
                    (('        if "garden-attestation" in f.name or any(f.stat().st_size == len(d) and f.read_bytes() == d for d in lists):', '        if "garden-attestation" in f.name:'),),
                    "home-open",
                    lambda rc, out, pm, gm: rc == 0 and pm is not None and (pm / "data" / "keys.json").is_file(),
                    "the last gate reads bytes: a copy that reads names only builds a package that holds the list under another name",
                    lst="renamed.json",
                    prep=renamed,
                )

                def stale(gm):
                    (gm / "stale-list.json").write_text(json.dumps({"an": "old list", "n": secrets.token_hex(8)}) + "\n", encoding="utf-8")
                    T.commit(gm)
                    T.list_(gm, "stale.json", "roll.md", [{"kind": "body", "slug": SLUG, "root": "f", "include": {ENV: "f:stale-list.json"}}])

                mutant(
                    "list-travels-by-bytes-only",
                    (('        if "garden-attestation" in f.name or any(f.stat().st_size == len(d) and f.read_bytes() == d for d in lists):', '        if any(f.stat().st_size == len(d) and f.read_bytes() == d for d in lists):'),),
                    "home-open",
                    lambda rc, out, pm, gm: rc == 0 and pm is not None and (pm / ENV).is_file(),
                    "the last gate reads names: a copy that reads bytes only builds a package that holds a file by the list's name that is not its bytes",
                    lst="stale.json",
                    prep=stale,
                )
                def plugin_of_two(gm):
                    add_body(gm)
                    plugin_list(gm)

                def leaks_in_one_archive(rc, out, pm, gm):
                    d = plugin_dir(gm, tmp, "pm-plugin-gate-unit-only")
                    return rc == 0 and d is not None and (d / "skills" / SLUG / VOUCH).is_file() and (d / "skills" / "fixother" / ENV).is_file()

                mutant(
                    "plugin-gate-unit-only",
                    (('    if travellers:\n        _refuse_list_travels_plugin(name, travellers, units, stage, pl, head_name)', '    if False:\n        _refuse_list_travels_plugin(name, travellers, units, stage, pl, head_name)'),),
                    "home-open",
                    leaks_in_one_archive,
                    "the builder runs the last gate over the WHOLE plugin: a copy that checks each unit alone (the behaviour before M5) builds one archive that holds the vouch of the kin that travels AND the list of that kin's sibling",
                    lst="plug.json",
                    prep=plugin_of_two,
                )

                def text_traveller_beside_p5(gm):
                    X.to_text(gm)
                    add_body(gm)
                    plugin_list(gm, bodies=("fixother", {"slug": SLUG, "root": "f", "code": "none", "key-url": X.KEY_URL}))

                def text_traveller_leaks(rc, out, pm, gm):
                    d = plugin_dir(gm, tmp, "pm-text-only-travels")
                    return rc == 0 and d is not None and (d / "skills" / "fixother" / ENV).is_file()

                mutant(
                    "text-only-travels-ignored",
                    (('        "travels": travels,  # an open exit', '        "travels": travels and not text,  # an open exit'),),
                    "home-open",
                    text_traveller_leaks,
                    "A4 the plugin builder hears a TEXT-ONLY kin that leaves: a copy whose summary says a text-only unit never travels builds the archive with the sibling's list beside the travelling unit",
                    lst="plug.json",
                    prep=text_traveller_beside_p5,
                )

                def head_root_has_a_copy(gm):
                    head_root_plugin(gm, tmp, copy=True)

                def head_list_leaks(rc, out, pm, gm):
                    d = plugin_dir(gm, tmp, "pm-head-root")
                    return rc == 0 and d is not None and (d / HEAD_COPY).is_file()

                mutant(
                    "plugin-gate-without-the-head-root",
                    (("rel = _list_in(stage, pl, [head_name, *(x.root_name for x in units)])", "rel = _list_in(stage, pl, [x.root_name for x in units])"),),
                    "home-open",
                    head_list_leaks,
                    "A3 the plugin gate reads the plugin's own head root too: a copy that reads only the units' roots builds an archive that holds the head root's list under another name",
                    lst="head.json",
                    prep=head_root_has_a_copy,
                )
                def initial_naming_another(gm):
                    add_body(gm)
                    put_initial(gm, "I worked beside fixother.\n")

                gate_m, why_m = gate_copy("m-initial")
                if gate_m is None:
                    T.expect("M the builder refuses a gate-excepted file that names another kin: the hidden gate copy is made", False, why_m)
                else:
                    made2.append(gate_m)
                    mutant(
                        "initial-memory-guard-off",
                        (('    if travels:\n        _refuse_other_kin_in_initial_memory(u, stage, pl)', '    if False:\n        _refuse_other_kin_in_initial_memory(u, stage, pl)'),),
                        "home-open",
                        lambda rc, out, pm, gm: rc == 0 and pm is not None and (pm / VOUCH).is_file() and (pm / "memory" / "initial" / "garden-side-v1.md").is_file()
                        and b"fixother" in (pm / "memory" / "initial" / "garden-side-v1.md").read_bytes(),
                        "the builder refuses a gate-excepted file that names another kin when the package leaves with an open exit: a copy without that guard builds the package, the file naming them in it",
                        seams={"SHINTAI_GATE": f'Path(r"{gate_m}")'},
                        prep=initial_naming_another,
                    )

                    # Mori-shin's second read: each carve-out and edge of the guard, watched to fail. These copies OVER-refuse (the fault is a file the real guard lets through), except the one that stops
                    # matching a one-letter name, which under-refuses.
                    def naming(text: str, *rows: dict):
                        def prep(gm):
                            add_body(gm)
                            if rows:
                                add_rows(gm, *rows)
                            put_initial(gm, text)
                        return prep

                    ginitial = {"SHINTAI_GATE": f'Path(r"{gate_m}")'}
                    refuses = lambda word: (lambda rc, out, pm, gm: rc != 0 and "another kin" in out and word in out.lower())  # noqa: E731
                    rides = lambda rc, out, pm, gm: rc == 0 and pm is not None and (pm / "memory" / "initial" / "garden-side-v1.md").is_file()  # noqa: E731
                    mutant(
                        "gardener-taken-for-a-kin",
                        (('        if a.get("type") == "gardener":', "        if False:"),),
                        "home-open",
                        refuses("aruji"),
                        "A1 the builder does not take the gardener for a kin: a copy that does refuses a file that says only that the Aruji asked, in a package that leaves with an open exit",
                        seams=ginitial,
                        prep=naming("The Aruji asked me to cut it down.\n", GARDENER),
                    )
                    mutant(
                        "product-name-taken-for-the-guardian",
                        (('        text = _PRODUCT_NAMES.sub(" ", f.read_text(encoding="utf-8", errors="replace"))', '        text = f.read_text(encoding="utf-8", errors="replace")'),),
                        "home-open",
                        refuses("bonsai"),
                        "A1 the builder takes the product's own names out before it looks for the guardian: a copy that does not refuses a file that says only 'Bonsai Garden'",
                        seams=ginitial,
                        prep=naming("Notes from the Bonsai Garden.\n"),
                    )
                    mutant(
                        "ascii-word-edges",
                        ((r'_WORD_EDGE = "[0-9A-Za-z_À-ÖØ-öø-ɏḀ-ỿ]"', '_WORD_EDGE = "[A-Za-z0-9]"'),),
                        "home-open",
                        refuses("fixother"),
                        "A2 the builder's word edges are Unicode: a copy with ASCII edges takes an accented letter for a gap and refuses another kin's name between two of them",
                        seams=ginitial,
                        prep=naming("éfixother, fixotherés and ünfixotherly\n"),
                    )
                    mutant(
                        "one-letter-name-skipped",
                        (('            if short and label == "slug":', "            if short:"),),
                        "home-open",
                        rides,
                        "the builder matches a one-letter NAME in its exact case: a copy that skips every name under three letters (the batch-5 guard) builds a file that says 'Q taught me'",
                        seams=ginitial,
                        prep=naming("Q taught me the gate.\n", ONE_LETTER),
                    )
                    mutant(
                        "one-letter-slug-matched",
                        (('            if short and label == "slug":', "            if False:"),),
                        "home-open",
                        refuses("'q'"),
                        "the builder never matches a slug under three letters: a copy that does refuses 'q/ the gate' and the folder home/q/",
                        seams=ginitial,
                        prep=naming("see home/q/inbox, and q/ the gate\n", ONE_LETTER),
                    )

                    # Mori-shin's close of batch 5 (A6 and the name strip): each is a copy that UNDER-refuses, builds a file that names a kin and carries it.
                    mutant(
                        "word-edges-are-w",
                        ((r'_WORD_EDGE = "[0-9A-Za-z_À-ÖØ-öø-ɏḀ-ỿ]"', '_WORD_EDGE = r"\\w"'),),
                        "home-open",
                        rides,
                        "A6 the builder's word edge is a class of Latin letters, digits, underscore and the accented ranges: a copy whose edge is `\\w` (Unicode in Python, so kana and kanji count) builds a file that says 'Tasaiの教え' and '先生Tasai'",
                        seams=ginitial,
                        prep=naming("Tasaiの教えを覚えている。\n先生Tasai\n", SAI),
                    )
                    mutant(
                        "strip-reads-the-repository-suffix",
                        (('-)garden|bon-sai', '-)garden(?:-[a-z0-9]+)*|bon-sai'),),
                        "home-open",
                        rides,
                        "A6 the product-name strip is the product's own name only: a copy that also takes whatever follows `bonsai-garden-` as the repository's name builds a file that says bonsai-garden-bonsai and bonsai-garden-core-tasai",
                        seams=ginitial,
                        prep=naming("see bonsai-garden-bonsai, and built in bonsai-garden-core-tasai\n", SAI),
                    )
                    mutant(
                        "strip-crosses-a-blank-line",
                        (('(?:[ \\t]+|[ \\t]*\\n[ \\t]*|-)', '(?:\\s+|-)'),),
                        "home-open",
                        rides,
                        "A6 the product's name is split by one line break at most: a copy whose gap is any whitespace builds a file that says 'Bonsai', a blank line, and 'Garden'",
                        seams=ginitial,
                        prep=naming("Said hello to Bonsai\n\nGarden notes follow\n"),
                    )
                mutant(
                    "passport-not-shipped",
                    (('            _cp_sealed(src / PASSPORT_FILE, stage / PASSPORT_FILE)', '            pass'),),
                    "certificate-only",
                    lambda rc, out, pm, gm: rc == 0 and pm is not None and not (pm / PASSPORT).exists(),
                    "the builder ships the passport: a copy that does not builds the body without it",
                )
                mutant(
                    "the-line-is-not-said",
                    (('    print(f"  ! {u.name}: {WHOLE_LIST_LINE}")', '    pass'),),
                    None,
                    lambda rc, out, pm, gm: rc == 0 and has_list(pm) and WARNING not in out,
                    "the builder says, when it writes the list, that the package carries the whole list: a copy that does not builds it silently",
                )

                def to_text_list(gm):
                    X.to_text(gm)
                    X.text_list(gm, "text.json")

                mutant(
                    "text-only-writes-a-vouch",
                    (('    if plan["form"] == "home" and not text:', '    if plan["form"] == "home":'),),
                    "home-open",
                    lambda rc, out, pm, gm: rc == 0 and pm is not None and (pm / VOUCH).is_file(),
                    "a text-only package carries no vouch: a copy that writes it builds one, with a vouch no verifier travels to read",
                    lst="text.json",
                    prep=to_text_list,
                )

                def untracked(gm):
                    passport_file(tmp, "home-open", gm / "agents" / SLUG / PASSPORT)

                mutant(
                    "untracked-passport-planned",
                    (('    if not _tracked(f):\n        raise Refused(f"{u.name}: {PASSPORT_FILE} is not committed; a passport ships only as committed")', '    if False:\n        pass'),),
                    None,
                    lambda rc, out, pm, gm: rc == 0 and pm is not None and not (pm / PASSPORT).exists(),
                    "the builder refuses a passport that is not committed: a copy that does not plans a file it does not ship",
                    flags=("--review",),
                    prep=untracked,
                )
            finally:
                for m in made2:
                    m.unlink(missing_ok=True)

    failed = [r for r in T.RESULTS if not r[1]]
    print(f"\n{len(T.RESULTS) - len(failed)} of {len(T.RESULTS)} expectations hold")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
