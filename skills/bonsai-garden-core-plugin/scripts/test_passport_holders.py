#!/usr/bin/env python3
# ---
# id: 01MABSPAYZXDGNNHJ7YREM42C5
# title: test_passport_holders.py — every kin holding a passport is named as a single body, watched red first
# type: script
# tended-by: baisai
# created: 2026-12-21
# updated: 2026-12-21
# ---
"""test_passport_holders.py: the builder refuses a run while a passport holder is not named as their own body.

The rule (the gardener, 2026-12-21): "All kin with passports also require individual skill/zip packaged shintai's for
travel. that is the new rule." The builder reads it from the tree (any registry kin whose body holds
identity/passport.json), never from a list kept by hand, so a new passport cannot be forgotten.

On a planted garden in a temp directory (a registry, bodies, a list; no key, no seal, nothing real read):

  PH1  control: no kin holds a passport → expand adds no refusal
  PH2  a holder named as their own body (kind body, that root) → no refusal
  PH3  a holder on a `kind: bodies` roll of that root (expanded into single body jobs) → no refusal
  PH3b a holder named only inside a plugin → refused, by name, the rule quoted, the entry to add spelled out
  PH4  a holder named nowhere → refused, even when --only asks for something else (the gate runs on every run)
  PH5  a shared body (shintai shared:<parent>) holding a passport is not asked for (the row has no body of its own)
  PH6  a holder in a root the list does not name in `registries` is asked too; the registry's own path field is honoured
  PH7  end to end through package.py's main: --only an unrelated name, a holder unnamed → exit 1, REFUSED line names the rule
  PH8  named by slug AND root: a body entry for kin-a from one root does not name kin-a holding a passport in another
  PH9  an unnamed holder refuses the whole run: no build job is left, so nothing is written and no build number spent
  PH10 the refused whole-list run leaves earlier archives and their record alone (no clean-up of "unlisted" outputs)
  PH11 a roll member who also has a body entry from ANOTHER root is not named by the roll (expand skips them there)
  PH12 a registered arrival (carried-from) holding a passport is not asked for: installed here, never built here

  python3 test_passport_holders.py            # the rows
  python3 test_passport_holders.py --mutants  # each guard broken in a copy of package.py; every one must turn a row red
"""
from __future__ import annotations

import importlib.util
import json
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
PKG = HERE / "package.py"


def load(path: Path):
    spec = importlib.util.spec_from_file_location(f"pkg_{abs(hash(str(path)))}", path)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def plant(tmp: Path, kin: list[dict], passports: list[str], packages: list[dict], registries=("pot",), roll=None) -> Path:
    pot = tmp / "pot"
    (pot / "agents").mkdir(parents=True)
    (pot / "agents" / "registry.json").write_text(json.dumps({"agents": kin}), encoding="utf-8")
    for a in kin:
        d = pot / (a.get("path") or f"agents/{a['slug']}")
        (d / "identity").mkdir(parents=True, exist_ok=True)
        (d / "SKILL.md").write_text("---\nname: x\n---\n", encoding="utf-8")
    for slug in passports:
        a = next(a for a in kin if a["slug"] == slug)
        (pot / (a.get("path") or f"agents/{slug}") / "identity" / "passport.json").write_text("{}", encoding="utf-8")
    data = {"roots": {"pot": "."}, "registries": list(registries), "packages": packages, "out": "pot:.out"}
    if roll:
        (pot / "crew.md").write_text("".join(f"- ✅ `{a['fp8']}`\n" for a in kin if a["slug"] in roll), encoding="utf-8")
        data["rolls"] = {"crew": {"file": "pot:crew.md", "member": "✅\\s*`([0-9a-f]{8})`", "registry-key": "fp8"}}
    lst = pot / "package-list.json"
    lst.write_text(json.dumps(data), encoding="utf-8")
    return lst


KIN = [
    {"slug": "kin-a", "fp8": "aaaaaaaa"},
    {"slug": "kin-b", "fp8": "bbbbbbbb"},
    {"slug": "kin-c", "fp8": "cccccccc", "shintai": "shared:kin-a"},
    {"slug": "kin-d", "fp8": "dddddddd", "path": "elsewhere/kin-d"},
]


def refusals(m, lst: Path, only=None) -> list[dict]:
    return [s for k, s in m.expand(m.PackageList(lst), only) if k == "refused"]


def rows(m, pkg: Path) -> list[tuple[str, bool, str]]:
    out = []
    with tempfile.TemporaryDirectory() as t:
        r = refusals(m, plant(Path(t), KIN, [], [{"kind": "body", "slug": "kin-b", "root": "pot"}]))
        out.append(("PH1", r == [], str(r)))
    with tempfile.TemporaryDirectory() as t:
        r = refusals(m, plant(Path(t), KIN, ["kin-a"], [{"kind": "body", "slug": "kin-a", "root": "pot"}]))
        out.append(("PH2", r == [], str(r)))
    with tempfile.TemporaryDirectory() as t:
        lst = plant(Path(t), KIN, ["kin-a"], [{"kind": "bodies", "roll": "crew", "root": "pot", "name": "crew"}], roll=["kin-a", "kin-b"])
        r = refusals(m, lst)
        out.append(("PH3", r == [], str(r)))
    with tempfile.TemporaryDirectory() as t:
        lst = plant(Path(t), KIN, ["kin-a"], [{"kind": "plugin", "name": "team", "owner": "kin-b", "root": "pot", "bodies": [{"slug": "kin-a", "root": "pot"}]}])
        r = refusals(m, lst, {"team"})
        ok = len(r) == 1 and "kin-a" in r[0]["name"] and "holds a passport" in r[0]["why"] and "that is the new rule" in r[0]["why"] and '"slug": "kin-a"' in r[0]["why"]
        out.append(("PH3b", ok, str(r)))
    with tempfile.TemporaryDirectory() as t:
        lst = plant(Path(t), KIN, ["kin-a", "kin-b"], [{"kind": "body", "slug": "kin-b", "root": "pot"}])
        r = refusals(m, lst, {"kin-b"})
        ok = [x["name"] for x in r] == ["kin-a (passport)"]
        out.append(("PH4", ok, str(r)))
    with tempfile.TemporaryDirectory() as t:
        lst = plant(Path(t), KIN, ["kin-c"], [])
        r = refusals(m, lst)
        out.append(("PH5", r == [], str(r)))
    with tempfile.TemporaryDirectory() as t:
        lst = plant(Path(t), KIN, ["kin-d"], [])
        r1 = refusals(m, lst)
        d = json.loads(lst.read_text()); d["registries"] = []
        d["roots"] = {"pot": "."}; lst.write_text(json.dumps(d))
        # an empty registries list falls back to every root, as fingerprints() does: still asked
        r2 = refusals(m, lst)
        (Path(t) / "bare").mkdir()
        d["roots"]["other"] = str(Path(t) / "bare"); d["registries"] = ["other"]; lst.write_text(json.dumps(d))
        # the list names only a root with no registry: the pot's registry is asked all the same
        r3 = refusals(m, lst)
        ok = [x["name"] for x in r1] == ["kin-d (passport)"] and [x["name"] for x in r2] == ["kin-d (passport)"] and [x["name"] for x in r3] == ["kin-d (passport)"]
        out.append(("PH6", ok, f"{r1} | {r2} | {r3}"))
    with tempfile.TemporaryDirectory() as t:
        lst = plant(Path(t), KIN, ["kin-a"], [{"kind": "body", "slug": "kin-a", "root": "pot"}])
        two = Path(t) / "two"
        (two / "agents" / "kin-a" / "identity").mkdir(parents=True)
        (two / "agents" / "registry.json").write_text(json.dumps({"agents": [{"slug": "kin-a", "fp8": "aaaaaaaa"}]}), encoding="utf-8")
        (two / "agents" / "kin-a" / "identity" / "passport.json").write_text("{}", encoding="utf-8")
        d = json.loads(lst.read_text()); d["roots"]["two"] = str(two); d["registries"] = ["pot", "two"]; lst.write_text(json.dumps(d))
        r = refusals(m, lst)
        out.append(("PH8", [x["name"] for x in r] == ["kin-a (passport)"] and '"root": "two"' in r[0]["why"], str(r)))
    with tempfile.TemporaryDirectory() as t:
        lst = plant(Path(t), KIN, ["kin-a"], [{"kind": "body", "slug": "kin-b", "root": "pot"}])
        jobs = m.expand(m.PackageList(lst), None)
        out.append(("PH9", [k for k, _ in jobs] == ["refused"], str(jobs)))
    with tempfile.TemporaryDirectory() as t:
        lst = plant(Path(t), KIN, ["kin-a"], [{"kind": "body", "slug": "kin-b", "root": "pot"}])
        out_dir = Path(t) / "out"; out_dir.mkdir()
        old = out_dir / "kin-b.zip"; old.write_bytes(b"an earlier good build")
        rec = {"format": m.OUTPUTS_FORMAT, "packages": {"kin-b": {"files": {"kin-b.zip": __import__("hashlib").sha256(old.read_bytes()).hexdigest()}}}}
        (out_dir / m.OUTPUTS_RECORD).write_text(json.dumps(rec), encoding="utf-8")
        lo = Path(t) / "leave-out.txt"; lo.write_text(subprocess.run(["git", "-C", str(HERE), "ls-files", "--full-name", "--", "test_passport_holders.py", "package.py"], capture_output=True, text=True).stdout.splitlines()[-1] + "\n")
        p = subprocess.run([sys.executable, str(pkg), "--list", str(lst), "--review", "--out", str(out_dir), "--leave-out", str(lo)],
                           capture_output=True, text=True, timeout=120)
        after = json.loads((out_dir / m.OUTPUTS_RECORD).read_text(encoding="utf-8"))
        out.append(("PH10", p.returncode != 0 and old.is_file() and "kin-b" in after["packages"], f"exit {p.returncode}: {(p.stdout + p.stderr)[-300:]}"))
    with tempfile.TemporaryDirectory() as t:
        lst = plant(Path(t), KIN, [], [{"kind": "bodies", "roll": "crew", "root": "pot", "name": "crew"}], roll=["kin-a", "kin-b"])
        two = Path(t) / "two"
        (two / "agents" / "kin-a" / "identity").mkdir(parents=True)
        (two / "agents" / "registry.json").write_text(json.dumps({"agents": [{"slug": "kin-a", "fp8": "aaaaaaaa"}]}), encoding="utf-8")
        (two / "agents" / "kin-a" / "SKILL.md").write_text("---\nname: x\n---\n", encoding="utf-8")
        (Path(t) / "pot" / "agents" / "kin-a" / "identity" / "passport.json").write_text("{}", encoding="utf-8")
        d = json.loads(lst.read_text()); d["roots"]["two"] = str(two); d["registries"] = ["pot", "two"]
        d["packages"].append({"kind": "body", "slug": "kin-a", "root": "two"}); lst.write_text(json.dumps(d))
        r = refusals(m, lst)
        out.append(("PH11", [x["name"] for x in r] == ["kin-a (passport)"] and '"root": "pot"' in r[0]["why"], str(r)))
    with tempfile.TemporaryDirectory() as t:
        lst = plant(Path(t), KIN, ["kin-a"], [{"kind": "body", "slug": "kin-b", "root": "pot"}])
        lo = Path(t) / "leave-out.txt"; lo.write_text(subprocess.run(["git", "-C", str(HERE), "ls-files", "--full-name", "--", "test_passport_holders.py", "package.py"], capture_output=True, text=True).stdout.splitlines()[-1] + "\n")  # one file this checkout tracks
        p = subprocess.run(
            [sys.executable, str(pkg), "--list", str(lst), "--only", "nothing-here", "--review", "--out", str(Path(t) / "out"), "--leave-out", str(lo)],
            capture_output=True, text=True, timeout=120,
        )
        txt = p.stdout + p.stderr
        ok = p.returncode != 0 and "kin-a (passport)" in txt and "holds a passport" in txt
        out.append(("PH7", ok, f"exit {p.returncode}: {txt[-400:]}"))
    with tempfile.TemporaryDirectory() as t:
        kin = [{**k, "carried-from": {"fingerprint": "0123456789abcdef0123456789abcdef", "garden": "elsewhere"}} if k["slug"] == "kin-b" else k for k in KIN]
        r = refusals(m, plant(Path(t), kin, ["kin-a", "kin-b"], [{"kind": "body", "slug": "kin-a", "root": "pot"}]))
        out.append(("PH12", r == [], str(r)))
    return out


MUTANTS = [
    ("the-gate-is-never-asked", "    unnamed = passport_holders_unnamed(pl)\n", "    unnamed = []\n", ["PH3b", "PH4", "PH6", "PH7", "PH8"]),
    ("a-plugin-counts-as-named", '        if p.get("kind") == "body" and p.get("slug") and p.get("root"):',
     '        if p.get("kind") == "plugin":\n            named.update((b.get("slug"), b.get("root")) for b in p.get("bodies") or [])\n        if p.get("kind") == "body" and p.get("slug") and p.get("root"):', ["PH3b"]),
    ("a-bodies-roll-is-not-counted", '        elif p.get("kind") == "bodies" and p.get("roll") and p.get("root"):', '        elif False:', ["PH3"]),
    ("the-gate-runs-only-without-only", "    unnamed = passport_holders_unnamed(pl)\n", "    unnamed = passport_holders_unnamed(pl) if not only else []\n", ["PH4", "PH7"]),
    ("the-path-field-is-ignored", '(pl.roots[r] / (a.get("path") or f"agents/{slug}") / "identity" / "passport.json")', '(pl.roots[r] / f"agents/{slug}" / "identity" / "passport.json")', ["PH6"]),
    ("a-shared-body-is-asked-for", '            if not slug or str(a.get("shintai", "")).startswith("shared:"):', '            if not slug:', ["PH5"]),
    ("a-named-holder-is-refused-too", ' and (slug, r) not in named:', ':', ["PH2"]),
    ("only-the-listed-registries-are-asked", '    order = list(pl.data.get("registries") or []) + [r for r in pl.roots if r not in (pl.data.get("registries") or [])]', '    order = list(pl.data.get("registries") or pl.roots)', ["PH6"]),
    ("named-by-slug-alone", ' and (slug, r) not in named:', ' and slug not in {n for n, _ in named}:', ["PH8"]),
    ("the-earlier-archives-are-cleaned-up", "        if not any(PASSPORT_RULE in r for r in refused):", "        if True:", ["PH10"]),
    ("a-roll-names-a-member-built-elsewhere", " for s in pl.roll(p[\"roll\"], p[\"root\"]) if s not in explicit)", " for s in pl.roll(p[\"roll\"], p[\"root\"]))", ["PH11"]),
    ("an-arrival-is-asked-to-be-built", '            if a.get("carried-from"):', '            if False:', ["PH12"]),
    ("the-other-builds-still-run", "    if unnamed:\n        jobs = []\n", "", ["PH9"]),
]


def main() -> int:
    if "--mutants" in sys.argv[1:]:
        src = PKG.read_text(encoding="utf-8")
        bad = 0
        control = rows(load(PKG), PKG)
        if not all(ok for _, ok, _ in control):
            print("FAIL  control: the unbroken builder is not green"); return 1
        print("PASS  control: green on all rows")
        for name, old, new, want in MUTANTS:
            if src.count(old) != 1:
                print(f"FAIL  {name}: anchor found {src.count(old)} times"); bad += 1; continue
            # beside package.py, so it finds core by its marker as package.py does; removed whatever happens
            dst = HERE / f".mutant-{name}.py"
            try:
                dst.write_text(src.replace(old, new), encoding="utf-8")
                try:
                    res = {n: ok for n, ok, _ in rows(load(dst), dst)}
                except Exception as e:  # a mutant that crashes the rows is caught by that crash
                    print(f"PASS  {name}: crashed the rows ({type(e).__name__})"); continue
            finally:
                dst.unlink(missing_ok=True)
            red = [r for r in want if not res.get(r, True)]
            if red:
                print(f"PASS  {name}: {', '.join(red)} red")
            else:
                print(f"FAIL  {name}: {', '.join(want)} stayed green"); bad += 1
        print(f"\n{'all' if not bad else 'NOT all'} {len(MUTANTS)} planted faults caught" if not bad else f"\n{bad} fault(s) NOT caught")
        return 1 if bad else 0
    res = rows(load(PKG), PKG)
    for n, ok, ev in res:
        print(f"{'PASS' if ok else 'FAIL'}  {n}{'' if ok else ': ' + ev}")
    bad = sum(1 for _, ok, _ in res if not ok)
    print(f"\n{len(res) - bad} of {len(res)} rows pass")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
