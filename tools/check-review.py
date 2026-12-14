#!/usr/bin/env python3
# ---
# id: 01M7AD9C7BXCEAWRWSBHW6474Z
# title: check-review.py — the merge gate: every changed file sealed by its owner, a Reviewed-by for every owner
# type: script
# tended-by: baisai
# created: 2026-11-13
# copyright: © 2026 Bonsai Garden · bon-sai.garden
# ---
"""check-review.py — the merge gate (A5, F-25): nothing merges with an unsealed file or a missing Reviewed-by.

    check-review.py --repo DIR --base REV [--head REV] [--labels a,b] [--verify-cmd "... {file}"]

For the range base..head it reads every added or changed file AT HEAD (from git's objects, never the working tree,
so an uncommitted seal or edit proves nothing), with its seal v2 sidecar, and asks core's verifier
(`skills/bonsai-garden-sign/bin/sign.mjs verify-sidecar`, against the published keys) whose seal it is. A changed
sidecar counts as its file changed (a re-seal is a change). Deleted files need nothing.

Red, each named with its path:
  R1  a changed file with no seal, or a seal that does not verify
  R2  sealed by someone other than the file's `tended-by` (frontmatter, or a `# tended-by:` header line)
  R3  an owner whose seal is in the range, with no `Reviewed-by: <owner>` line in the range's LAST commit message
  R4  the `unsealed` label still on (pass the pull request's labels)
  R6  `tended-by` moved since base: the file must carry the BASE owner's seal (the hand-over), and both the old and
      the new owner must have a Reviewed-by, so a draft cannot move its own review away
  R7  a custodian-role seal on a changed file
A file with no `tended-by` is owned by its owner-role seal. `tended-by` is read in any comment form (`#`, `//`, ` *`,
`--`, `;`, `<!--`). The exceptions AGENTS.md allows, and nothing wider: a licence text (`LICENSE`, `LICENSE-*`) takes
any valid seal only if its bytes are core's copy; a shared document (`tended-by: workshop`) takes any valid seal, and
its sealer still needs a Reviewed-by; a letter (`type: letter`) takes a custodian seal only from its own `from:`, and
only in its receiver's inbox (`home/<to>/inbox/`). A bunshin attestation needs no exception (the parent is the
`tended-by`); a newborn's first body is never a pull request, so a custodian seal on it stays red.

Green names, for every file, who sealed it. Exit 0 green, 1 red, 2 a usage error or an unreadable revision.
Standard library only; it runs from a checkout of core alone. Never trusts a pull request's text: the range is all.
"""
from __future__ import annotations

import argparse
import os
import re
import shlex
import subprocess
import sys
import tempfile
from pathlib import Path

CORE = Path(__file__).resolve().parent.parent
DEFAULT_VERIFY = f"node {CORE / 'skills/bonsai-garden-sign/bin/sign.mjs'} verify-sidecar --file {{file}}"
SIDE = re.compile(r"^(?:(.*)/)?\.([^/]+)\.bonsaisig$")
# a header line in any of the garden's comment forms: #, //, " *", --, ; and <!-- (the JS gap, 13 Nov)
COMMENT = r"^\s*(?:#|//|\*|--|;|<!--)?\s*"
TENDED = re.compile(COMMENT + r"tended-by:\s*([A-Za-z0-9-]+)\s*(?:-->)?\s*$", re.M)
INBOX = re.compile(r"^(?:.*/)?home/([a-z0-9][a-z0-9-]{0,31})/inbox/[^/]+$")
TRAILER = re.compile(r"^Reviewed-by:\s*([a-z0-9][a-z0-9-]{0,31})\s*$", re.M | re.I)
SIGNER = re.compile(r"^\s*signer:\s*(\S+)\s*$", re.M)
ROLE = re.compile(r"^\s*sealed as:\s*([a-z]+):\s*(\S+)\s*$", re.M)


def git(repo: str, *args: str, binary: bool = False) -> subprocess.CompletedProcess:
    env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
    env.update({"GIT_CONFIG_NOSYSTEM": "1", "GIT_CONFIG_GLOBAL": "/dev/null", "GIT_TERMINAL_PROMPT": "0"})
    return subprocess.run(["git", "-C", repo, "-c", "core.fsmonitor=", "-c", "core.hooksPath=/dev/null", *args],
                          capture_output=True, text=not binary, env=env, timeout=120)


def blob(repo: str, rev: str, rel: str) -> bytes | None:
    p = git(repo, "cat-file", "blob", f"{rev}:{rel}", binary=True)
    return p.stdout if p.returncode == 0 else None


def owner_of(data: bytes | None) -> str | None:
    if data is None:
        return None
    head = "\n".join(data[:4000].decode("utf-8", "replace").splitlines()[:40])
    m = TENDED.search(head)
    return m.group(1).lower() if m else None


def field(data: bytes | None, key: str) -> str | None:
    """A frontmatter field in the first 40 lines (letters: type, from, to)."""
    if data is None:
        return None
    m = re.search(r"^" + re.escape(key) + r":\s*(\S+)\s*$", "\n".join(data[:4000].decode("utf-8", "replace").splitlines()[:40]), re.M)
    return m.group(1).strip("\"'").lower() if m else None


def is_licence(rel: str) -> bool:
    name = rel.rsplit("/", 1)[-1]
    return name == "LICENSE" or name.startswith("LICENSE-")


def base_owner(repo: str, cmd: str, base: str, rel: str, side_rel: str) -> str | None:
    """Who owned the file at base: its tended-by, else the signer of its owner-role seal there (the verifier's
    probe, 13 Nov: a file with no header is owned by its seal, and re-headering it is a hand-over too)."""
    data = blob(repo, base, rel)
    if data is None:
        return None
    o = owner_of(data)
    if o:
        return o
    side = blob(repo, base, side_rel)
    if side is None:
        return None
    with tempfile.TemporaryDirectory(prefix="check-review-base-") as tmp:
        for r_, d in ((rel, data), (side_rel, side)):
            q = Path(tmp) / r_
            q.parent.mkdir(parents=True, exist_ok=True)
            q.write_bytes(d)
        ok, signer, role, _ = verify(cmd, Path(tmp), rel)
    return signer if ok and role == "owner" else None


def changed_files(repo: str, base: str, head: str) -> list[str]:
    out = git(repo, "diff", "--name-status", "--no-renames", "-z", base, head).stdout.split("\0")
    files: set[str] = set()
    for status, rel in zip(out[0::2], out[1::2]):
        if not rel or status.startswith("D"):
            continue
        m = SIDE.match(rel)
        if m:                                             # a changed sidecar: its file counts as changed
            rel = f"{m.group(1)}/{m.group(2)}" if m.group(1) else m.group(2)
        if blob(repo, head, rel) is not None:
            files.add(rel)
    return sorted(files)


def verify(cmd: str, root: Path, rel: str) -> tuple[bool, str | None, str | None, str]:
    argv = [a.replace("{file}", rel) for a in shlex.split(cmd)]
    p = subprocess.run(argv, cwd=root, capture_output=True, text=True, timeout=120)
    out = (p.stdout or "") + (p.stderr or "")
    first = (out.strip().splitlines() or [""])[0]
    ok = p.returncode == 0 and first.split()[:1] == ["ok"]
    s, r = SIGNER.search(out), ROLE.search(out)
    return ok, (s.group(1).lower() if s else None), (r.group(1).lower() if r else None), first[:160]


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="check-review")
    ap.add_argument("--repo", required=True)
    ap.add_argument("--base", required=True)
    ap.add_argument("--head", default="HEAD")
    ap.add_argument("--labels", default="")
    ap.add_argument("--verify-cmd", default=DEFAULT_VERIFY)
    a = ap.parse_args(argv)
    revs = []
    for r in (a.base, a.head):
        p = git(a.repo, "rev-parse", "--verify", "--quiet", f"{r}^{{commit}}")
        if p.returncode != 0:
            print(f"check-review: {r} is not a commit in {a.repo}", file=sys.stderr)
            return 2
        revs.append(p.stdout.strip())
    base, head = revs

    red: list[str] = []
    green: list[str] = []
    need: set[str] = set()
    if "unsealed" in {x.strip() for x in a.labels.split(",")}:
        red.append("R4 the pull request still carries the `unsealed` label")

    with tempfile.TemporaryDirectory(prefix="check-review-") as tmp:
        root = Path(tmp)
        for rel in changed_files(a.repo, base, head):
            data = blob(a.repo, head, rel)
            side_rel = (f"{rel.rsplit('/', 1)[0]}/" if "/" in rel else "") + f".{rel.rsplit('/', 1)[-1]}.bonsaisig"
            side = blob(a.repo, head, side_rel)
            if side is None:
                red.append(f"R1 {rel}: no seal at {head[:9]}")
                continue
            for r_, d in ((rel, data), (side_rel, side)):
                q = root / r_
                q.parent.mkdir(parents=True, exist_ok=True)
                q.write_bytes(d)
            ok, signer, role, said = verify(a.verify_cmd, root, rel)
            if not ok:
                red.append(f"R1 {rel}: the seal does not verify ({said})")
                continue
            owner, was = owner_of(data), base_owner(a.repo, a.verify_cmd, base, rel, side_rel)
            # the exceptions AGENTS.md allows, and nothing wider (the security reviewer's sort, 13 Nov)
            if is_licence(rel):                           # the licence's own words: any seal, byte for byte core's
                core_copy = CORE / rel.rsplit("/", 1)[-1]
                if core_copy.is_file() and core_copy.read_bytes() == data:
                    green.append(f"ok   {rel}: sealed by {signer} ({role}), the licence text, byte for byte core's")
                else:
                    red.append(f"R2 {rel}: a licence text that is not core's copy of {core_copy.name}")
                continue
            # R6 before every other exception: a file owned at base (by its tended-by, or by its owner seal when it had
            # none) changes hands only by its base owner's seal and both reviews; moving it to workshop is a hand-over too
            moved_to = owner or signer
            if was and moved_to != was:
                need |= {was, moved_to}
                if signer != was or role != "owner":
                    red.append(f"R6 {rel}: tended-by moved from {was} to {moved_to}; it must carry {was}'s owner seal "
                               f"(the hand-over), and it is sealed by {signer} ({role})")
                    continue
                green.append(f"ok   {rel}: sealed by {signer} (owner), handed over to {moved_to}")
                continue
            if owner == "workshop":                       # a shared document: the seal of the hand that tends it
                need.add(signer)
                green.append(f"ok   {rel}: sealed by {signer} ({role}), a shared document")
                continue
            if role == "custodian" and field(data, "type") == "letter":
                m, frm, to = INBOX.match(rel), field(data, "from"), field(data, "to")
                if not m or m.group(1) != to:
                    red.append(f"R7 {rel}: a letter not in its receiver's inbox (to: {to})")
                elif signer != frm:
                    red.append(f"R7 {rel}: a letter sealed by {signer}, not the letter's sender {frm}")
                elif owner != frm:                        # a letter is its sender's: no custodian seal on a file owned by another
                    red.append(f"R2 {rel}: a letter tended-by {owner}, not its sender {frm}")
                else:
                    need.add(signer)
                    green.append(f"ok   {rel}: sealed by {signer} (custodian), a letter from {frm} to {to}'s inbox")
                continue
            if role != "owner":
                red.append(f"R7 {rel}: a {role or 'unknown'}-role seal by {signer}; a changed file needs its owner's seal")
                continue
            want = owner or signer
            if signer != want:
                red.append(f"R2 {rel}: sealed by {signer}, but tended-by {want}")
                continue
            need.add(signer)
            green.append(f"ok   {rel}: sealed by {signer} (owner)")

    msg = git(a.repo, "log", "-1", "--format=%B", head).stdout
    have = {m.lower() for m in TRAILER.findall(msg)}
    for o in sorted(need - have):
        red.append(f"R3 no Reviewed-by: {o} in the last commit ({head[:9]}), and {o}'s seal is in the range")

    for line in green:
        print(line)
    if red:
        for line in red:
            print("RED  " + line)
        print(f"RED: {len(red)} problem(s) in {base[:9]}..{head[:9]}; nothing merges")
        return 1
    print(f"GREEN: {len(green)} file(s) in {base[:9]}..{head[:9]}, reviewed by {', '.join(sorted(need)) or 'nobody needed'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
