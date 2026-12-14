#!/usr/bin/env python3
# ---
# id: 01M7AD9C7BXCEAWRWSBHW64750
# title: test-check-review.py — the merge gate's red rows, R1 to R7
# type: script
# tended-by: baisai
# created: 2026-11-13
# copyright: © 2026 Bonsai Garden · bon-sai.garden
# ---
"""python3 tools/test-check-review.py  (stdlib only; a throwaway git repo and a fake verifier, no network).

The fake verifier reads a sidecar written as `SEAL <sha256 of the file> <role> <signer>` and answers in the shape of
core's verify-sidecar (`ok <file>`, `signer:`, `sealed as: <role>: <signer>`), so the gate's parsing is exercised.
"""
import hashlib
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
GATE = HERE / "check-review.py"

FAKE_VERIFY = r'''
import hashlib, sys
from pathlib import Path
f = Path(sys.argv[sys.argv.index("--file") + 1])
side = f.with_name("." + f.name + ".bonsaisig")
if not side.exists():
    print("no-sidecar " + str(f)); sys.exit(1)
_, sha, role, signer = side.read_text().split()
if hashlib.sha256(f.read_bytes()).hexdigest() != sha:
    print("mismatch " + str(f)); sys.exit(1)
print("ok       " + str(f)); print("  signer:      " + signer); print("  sealed as:   " + role + ": " + signer)
'''


def sh(*a, cwd):
    return subprocess.run(a, cwd=cwd, check=True, capture_output=True, text=True).stdout


class Repo:
    def __init__(self, root: Path):
        self.root = root
        root.mkdir(parents=True)
        sh("git", "init", "-q", "-b", "main", cwd=root)
        for k, v in (("user.name", "T"), ("user.email", "t@example.invalid"), ("commit.gpgsign", "false")):
            sh("git", "config", k, v, cwd=root)

    def write(self, rel, owner=None, body="text\n"):
        p = self.root / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        head = f"---\nid: x\ntended-by: {owner}\n---\n" if owner else ""
        p.write_text(head + body)
        return p

    def seal(self, rel, signer, role="owner"):
        p = self.root / rel
        sha = hashlib.sha256(p.read_bytes()).hexdigest()
        p.with_name("." + p.name + ".bonsaisig").write_text(f"SEAL {sha} {role} {signer}\n")

    def commit(self, msg="c"):
        sh("git", "add", "-A", cwd=self.root)
        sh("git", "commit", "-q", "--allow-empty", "-m", msg, cwd=self.root)
        return sh("git", "rev-parse", "HEAD", cwd=self.root).strip()


class T(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.fake = self.tmp / "fake_verify.py"
        self.fake.write_text(FAKE_VERIFY)
        self.r = Repo(self.tmp / "repo")
        self.r.write("README.md", "alice")
        self.r.seal("README.md", "alice")
        self.base = self.r.commit("base")

    def gate(self, *extra, head="HEAD"):
        p = subprocess.run([sys.executable, str(GATE), "--repo", str(self.r.root), "--base", self.base, "--head", head,
                            "--verify-cmd", f"{sys.executable} {self.fake} verify-sidecar --file {{file}}", *extra],
                           capture_output=True, text=True, timeout=60)
        return p.returncode, p.stdout + p.stderr

    def test_R1_an_unsealed_changed_file_is_red(self):
        self.r.write("tools/a.md", "alice")
        self.r.commit("a\n\nReviewed-by: alice")
        rc, out = self.gate()
        self.assertEqual(rc, 1, out)
        self.assertIn("tools/a.md", out)
        self.assertIn("no seal", out)

    def test_R1b_a_seal_that_no_longer_matches_is_red(self):
        self.r.write("tools/a.md", "alice")
        self.r.seal("tools/a.md", "alice")
        self.r.write("tools/a.md", "alice", body="changed after sealing\n")
        self.r.commit("a\n\nReviewed-by: alice")
        rc, out = self.gate()
        self.assertEqual(rc, 1, out)
        self.assertIn("does not verify", out)

    def test_R2_a_seal_by_someone_other_than_tended_by_is_red(self):
        self.r.write("tools/a.md", "alice")
        self.r.seal("tools/a.md", "mallory")
        self.r.commit("a\n\nReviewed-by: alice\nReviewed-by: mallory")
        rc, out = self.gate()
        self.assertEqual(rc, 1, out)
        self.assertIn("sealed by mallory, but tended-by alice", out)

    def test_R3_a_missing_reviewed_by_for_an_owner_is_red(self):
        self.r.write("tools/a.md", "alice")
        self.r.seal("tools/a.md", "alice")
        self.r.write("tools/b.md", "bob")
        self.r.seal("tools/b.md", "bob")
        self.r.commit("two owners\n\nReviewed-by: alice")
        rc, out = self.gate()
        self.assertEqual(rc, 1, out)
        self.assertIn("no Reviewed-by: bob", out)

    def test_R3b_reviewed_by_in_an_earlier_commit_does_not_count(self):
        self.r.write("tools/a.md", "alice")
        self.r.seal("tools/a.md", "alice")
        self.r.commit("a\n\nReviewed-by: alice")
        self.r.write("tools/c.md", "alice")
        self.r.seal("tools/c.md", "alice")
        self.r.commit("c, no trailer")
        rc, out = self.gate()
        self.assertEqual(rc, 1, out)
        self.assertIn("no Reviewed-by: alice", out)

    def test_R4_the_unsealed_label_is_red(self):
        self.r.write("tools/a.md", "alice")
        self.r.seal("tools/a.md", "alice")
        self.r.commit("a\n\nReviewed-by: alice")
        rc, out = self.gate("--labels", "lane,unsealed")
        self.assertEqual(rc, 1, out)
        self.assertIn("unsealed", out)

    def test_R5_everything_right_is_green_and_names_the_sealers(self):
        self.r.write("tools/a.md", "alice")
        self.r.seal("tools/a.md", "alice")
        self.r.write("tools/b.py", "bob")
        self.r.seal("tools/b.py", "bob")
        self.r.commit("two owners\n\nReviewed-by: alice\nReviewed-by: bob")
        rc, out = self.gate("--labels", "lane")
        self.assertEqual(rc, 0, out)
        self.assertIn("GREEN", out)
        self.assertIn("tools/a.md: sealed by alice (owner)", out)
        self.assertIn("tools/b.py: sealed by bob (owner)", out)

    def test_R5b_a_deleted_file_needs_no_seal_and_a_resealed_file_counts(self):
        self.r.write("tools/gone.md", "alice")
        self.r.seal("tools/gone.md", "alice")
        self.base = self.r.commit("with gone\n\nReviewed-by: alice")
        (self.r.root / "tools/gone.md").unlink()
        (self.r.root / "tools/.gone.md.bonsaisig").unlink()
        self.r.seal("README.md", "alice")                              # only the sidecar changes (a re-seal)
        (self.r.root / ".README.md.bonsaisig").write_text((self.r.root / ".README.md.bonsaisig").read_text() + "\n")
        self.r.commit("gone, README re-sealed\n\nReviewed-by: alice")
        rc, out = self.gate()
        self.assertEqual(rc, 0, out)
        self.assertIn("README.md: sealed by alice (owner)", out)

    def test_R6_moving_tended_by_needs_the_base_owner(self):
        self.r.write("README.md", "mallory")                          # a draft moves the file to itself
        self.r.seal("README.md", "mallory")
        self.r.commit("mine now\n\nReviewed-by: mallory")
        rc, out = self.gate()
        self.assertEqual(rc, 1, out)
        self.assertIn("tended-by moved from alice to mallory", out)
        self.r.seal("README.md", "alice")                             # the base owner hands it over
        self.r.commit("handed over\n\nReviewed-by: alice\nReviewed-by: mallory")
        rc, out = self.gate()
        self.assertEqual(rc, 0, out)

    def test_R7_a_custodian_seal_on_a_changed_file_is_red(self):
        self.r.write("tools/a.md", "alice")
        self.r.seal("tools/a.md", "alice", role="custodian")
        self.r.commit("a\n\nReviewed-by: alice")
        rc, out = self.gate()
        self.assertEqual(rc, 1, out)
        self.assertIn("custodian", out)

    def test_a_file_with_no_tended_by_is_owned_by_its_owner_seal(self):
        p = self.r.root / "data.json"
        p.write_text("{}\n")
        self.r.seal("data.json", "carol")
        self.r.commit("data\n\nReviewed-by: carol")
        rc, out = self.gate()
        self.assertEqual(rc, 0, out)
        self.assertIn("data.json: sealed by carol (owner)", out)

    def test_the_checked_bytes_are_heads_not_the_working_tree(self):
        self.r.write("tools/a.md", "alice")
        self.r.seal("tools/a.md", "alice")
        head = self.r.commit("a\n\nReviewed-by: alice")
        (self.r.root / "tools/a.md").write_text("an uncommitted forgery\n")   # the working tree lies
        rc, out = self.gate(head=head)
        self.assertEqual(rc, 0, out)
        self.r.write("tools/a.md", "alice", body="committed, unsealed\n")
        head2 = self.r.commit("changed\n\nReviewed-by: alice")
        self.r.seal("tools/a.md", "alice")                                   # sealed in the tree, never committed
        rc, out = self.gate(head=head2)
        self.assertEqual(rc, 1, out)

    # ---- the comment-marker gap and the exceptions AGENTS.md allows (the security reviewer's sort, 13 Nov) ----------

    def raw(self, rel, text):
        p = self.r.root / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text)

    def test_X1_tended_by_in_a_block_comment_is_read(self):
        for rel, head in (("tools/a.mjs", "/**\n * tended-by: alice\n */\n"), ("tools/b.js", "// tended-by: alice\n"),
                          ("tools/c.sql", "-- tended-by: alice\n"), ("tools/d.ini", "; tended-by: alice\n"),
                          ("tools/e.html", "<!-- tended-by: alice -->\n")):
            with self.subTest(rel):
                self.raw(rel, head + "code\n")
                self.r.seal(rel, "mallory")
                self.r.commit(f"{rel}\n\nReviewed-by: mallory")
                rc, out = self.gate()
                self.assertEqual(rc, 1, out)
                self.assertIn(f"R2 {rel}: sealed by mallory, but tended-by alice", out)
                self.base = sh("git", "rev-parse", "HEAD", cwd=self.r.root).strip()

    def test_X2_a_licence_identical_to_cores_takes_any_seal_and_one_byte_off_is_red(self):
        core_licence = (HERE.parent / "LICENSE").read_bytes()
        (self.r.root / "LICENSE").write_bytes(core_licence)
        self.r.seal("LICENSE", "bob", role="custodian")
        self.r.commit("licence")
        rc, out = self.gate()
        self.assertEqual(rc, 0, out)
        self.assertIn("LICENSE: sealed by bob (custodian), the licence text, byte for byte core's", out)
        (self.r.root / "LICENSE").write_bytes(core_licence + b" ")
        self.r.seal("LICENSE", "bob", role="custodian")
        self.r.commit("licence, altered")
        rc, out = self.gate()
        self.assertEqual(rc, 1, out)
        self.assertIn("LICENSE: a licence text that is not core's copy", out)

    def test_X3_a_shared_document_takes_any_seal_and_still_needs_the_review(self):
        self.r.write("rituals/routines.md", "workshop")
        self.r.seal("rituals/routines.md", "carol", role="custodian")
        self.r.commit("shared, no review")
        rc, out = self.gate()
        self.assertEqual(rc, 1, out)
        self.assertIn("no Reviewed-by: carol", out)
        self.r.seal("rituals/routines.md", "carol", role="custodian")
        self.r.commit("shared\n\nReviewed-by: carol")
        rc, out = self.gate()
        self.assertEqual(rc, 0, out)
        self.r.write("rituals/other.md", "workshops")                 # one letter off is no exception
        self.r.seal("rituals/other.md", "carol")
        self.r.commit("not workshop\n\nReviewed-by: carol")
        rc, out = self.gate()
        self.assertEqual(rc, 1, out)
        self.assertIn("R2 rituals/other.md: sealed by carol, but tended-by workshops", out)

    def letter(self, rel, frm="alice", to="bob", typ="letter", owner=None):
        self.raw(rel, f"---\nid: x\ntype: {typ}\nfrom: {frm}\nto: {to}\ntended-by: {owner or frm}\n---\nhello\n")

    def test_X4_a_letter_in_its_receivers_inbox_sealed_by_its_sender_as_custodian_is_green(self):
        self.letter("home/bob/inbox/2026-11-13-hello.md")
        self.r.seal("home/bob/inbox/2026-11-13-hello.md", "alice", role="custodian")
        self.r.commit("a letter\n\nReviewed-by: alice")
        rc, out = self.gate()
        self.assertEqual(rc, 0, out)
        self.assertIn("a letter from alice to bob's inbox", out)

    def test_X4b_a_letter_laundered_elsewhere_is_red(self):
        cases = (("home/bob/inbox/a.md", dict(frm="alice"), "carol", "sealed by carol, not the letter's sender alice"),
                 ("home/bob/inbox/e.md", dict(owner="bob"), "alice", "tended-by bob, not its sender alice"),   # the verifier's HOLD
                 ("home/carol/inbox/b.md", dict(to="bob"), "alice", "not in its receiver's inbox"),
                 ("tools/c.md", {}, "alice", "not in its receiver's inbox"),
                 ("home/bob/inbox/d.md", dict(typ="note"), "alice", "custodian-role seal"))
        for rel, kw, signer, why in cases:
            with self.subTest(rel):
                self.letter(rel, **kw)
                self.r.seal(rel, signer, role="custodian")
                self.r.commit(f"{rel}\n\nReviewed-by: {signer}")
                rc, out = self.gate()
                self.assertEqual(rc, 1, out)
                self.assertIn(why, out)
                self.base = sh("git", "rev-parse", "HEAD", cwd=self.r.root).strip()

    def test_X5_an_attestation_is_its_parents_and_needs_no_exception(self):
        rel = "agents/kid/identity/bunshin-attestation.md"
        self.r.write(rel, "parent")
        self.r.seal(rel, "parent")
        self.r.commit("attestation\n\nReviewed-by: parent")
        rc, out = self.gate()
        self.assertEqual(rc, 0, out)
        self.r.seal(rel, "kid")                                          # the bunshin sealing the bunshin's own attestation
        self.r.commit("self-attested\n\nReviewed-by: kid")
        rc, out = self.gate()
        self.assertEqual(rc, 1, out)
        self.assertIn(f"R2 {rel}: sealed by kid, but tended-by parent", out)

    def test_R6b_a_base_owned_by_its_seal_cannot_be_reheadered_away(self):      # the verifier's probe, 13 Nov
        p = self.r.root / "data.md"
        p.write_text("no header\n")
        self.r.seal("data.md", "carol")
        self.base = self.r.commit("carol's, by seal\n\nReviewed-by: carol")
        self.r.write("data.md", "mallory")
        self.r.seal("data.md", "mallory")
        self.r.commit("mine now\n\nReviewed-by: mallory")
        rc, out = self.gate()
        self.assertEqual(rc, 1, out)
        self.assertIn("tended-by moved from carol to mallory", out)
        p.write_text("still no header, resealed\n")                  # no header either side: the seal is the owner
        self.r.seal("data.md", "mallory")
        self.r.commit("resealed by another\n\nReviewed-by: mallory")
        rc, out = self.gate()
        self.assertEqual(rc, 1, out)
        self.assertIn("moved from carol to mallory", out)

    def test_R6c_moving_a_file_to_workshop_is_still_a_hand_over(self):        # the verifier's probe, 13 Nov
        self.r.write("README.md", "workshop")
        self.r.seal("README.md", "mallory", role="custodian")
        self.r.commit("shared now")
        rc, out = self.gate()
        self.assertEqual(rc, 1, out)
        self.assertIn("tended-by moved from alice to workshop", out)

    def test_R6d_a_hand_over_needs_the_base_owners_owner_seal_not_a_custodian_one(self):
        self.r.write("README.md", "bob")
        self.r.seal("README.md", "alice", role="custodian")
        self.r.commit("to bob\n\nReviewed-by: alice\nReviewed-by: bob")
        rc, out = self.gate()
        self.assertEqual(rc, 1, out)
        self.assertIn("sealed by alice (custodian)", out)
        self.r.seal("README.md", "alice")
        self.r.commit("to bob, sealed as owner\n\nReviewed-by: alice\nReviewed-by: bob")
        rc, out = self.gate()
        self.assertEqual(rc, 0, out)

    def test_X6_a_newborns_first_body_is_never_a_pull_request(self):
        self.r.write("agents/newborn/SKILL.md", "newborn")
        self.r.seal("agents/newborn/SKILL.md", "guardian", role="custodian")
        self.r.commit("a first body\n\nReviewed-by: guardian")
        rc, out = self.gate()
        self.assertEqual(rc, 1, out)
        self.assertIn("R7 agents/newborn/SKILL.md", out)

    def test_bad_revisions_are_a_usage_error(self):
        rc, out = self.gate(head="no-such-rev")
        self.assertEqual(rc, 2, out)


if __name__ == "__main__":
    unittest.main(verbosity=1)
