#!/usr/bin/env python3
# ---
# id: 01M39MJ8PKW9QPQRPAXQE3F9PH
# title: package.py — the one builder, for every body, skill and plugin
# type: script
# tended-by: baisai
# created: 2026-09-24
# updated: 2026-12-28
# ---
"""package.py — one logical builder. Core holds the capability; the pot says what to package.

The gardener, 2026-09-24: "there should be only one builder. Or one logical builder if you
need a variation … the capabilities in core and the orchestration sits in the pot."

WHAT IT TAKES
  A package list (JSON), written by a garden and kept in its pot. The list names the roots it
  reads (repo checkouts, relative to the list), the file holding the owners' signing salts, any
  rolls (a document plus the pattern that picks a member out of it), and the packages: kin
  vessels ("body"), every vessel on a roll ("bodies"), standalone skills ("skill") and plugins
  ("plugin", a configuration of the other three). This script knows nothing about any garden;
  everything garden-specific arrives in that list.

WHAT EVERY PACKAGED SKILL FOLDER GETS — the same logic for all four kinds, written once
  SKILL.md    frontmatter translated to name / description / version (three parts, single-quoted
              as the Claude app writes it back on install), then the stamp as the first body line, one blank line, then the source body unchanged. The
              stamp is `> Installed build: M.m.p.N[-LABEL]-<UTC>Z · body <8>`, version first and no
              provenance (where it was built from is the release's commit message, never a shipped
              file: the gardener, 2026-10-21) — the contract the garden MCP's skill_install.py reads at every
              boot (split_skill / body_hash below keep to it; test_package.py holds them to it
              whenever that file is checked out).
  integrity   the source body's FIRST line must be INTEGRITY_LINE (below): verify the sealed
              manifest before anything else; anything but ok means stop. The builder refuses a
              source without it; `--write-integrity-line` writes it into a source for its owner
              to review and re-seal. The package carries what the check needs:
              scripts/integrity/verify-manifest.mjs, a copy of core's verifier
              (scripts/integrity/bonsai-garden-sign/), and the marker agents/registry.json — an
              empty roster, so a root search stops at the package and can never borrow keys from
              whatever garden sits above it. No signer key travels. The marker's `_meta.source-path`
              names where the files were sealed (`agents/w`), the packager's half of verifying a
              shipped seal in place (W, 2026-10-16, finding 4; the mapping is the verifier's).
  greeting    a kin vessel carries what *Every kin* points at for the greeting, so an installed kin
              can greet without a garden (W, 2026-10-16, finding 5): core's fill-greeting.py and its
              v6 templates, text-card.py with its colour gate, and fp-kanji.py with its set, copied
              byte for byte with their seals under scripts/greeting/ as core lays them out; and the
              kin's own registry row at identity/registry-entry.json, the greeting's input and never a
              key source. The generated references/agents.md names both. And the face's pin
              (2026-10-23): the agents/faces.json beside the registry that gave the row, the same root,
              byte for byte with the pin's own seal, at identity/faces.json, where fill-greeting.py
              looks in a package; proven by the shipped fill-greeting.py's own lookup on the stage. A
              root with no pin builds without one, said per package, and the seal stands in for the face.
  scripts     a kin vessel's scripts/ ships (the tracked tree), so what its SKILL.md tells an installed
              kin to run is there (W's link-memory.sh was listed and not shipped; finding 3). A nested
              SKILL.md inside it cannot travel (the uploader refuses a nested skill): left out with its
              sidecar, and named.
  lock        the version lock (check-shintai-conformance.py's version_lock_problems) runs on every
              staged unit, body or skill, so a package carrying two versions is refused, not shipped
              (finding 2). Since 2.21.0 (the gardener, 2026-10-28, on Zensai-san 3.0.11.1's "3.0.10"
              footer: "a gate that prevents drift") the lock is every version the package presents as
              its own: the stamp against the frontmatter, MANIFEST.json's version and build (checked
              again once the manifest is written), about-me's and SKILL.md's `## Version` entry, the
              changelog's newest entry, every `version:` in the body's MAJOR line; each refusal names
              file, line and value. A file versions on its own only under an exemption the gate names
              (memory/, skills/, scripts/, home/ by place; type attestation, patterns, spec; a shared
              document's `tended-by: workshop` directly under assets/; a number outside the body's
              MAJOR line), printed per unit, never skipped in silence; `version-locked-with:` naming
              the carrier beats every exemption. Since 2.24.4 a staged file that says `tended-by:
              workshop` and is not one of the body's bundle destinations is refused (a header is a
              claim, the list is the proof). Since 2.24.5 the plugin's own root is held too: a version in
              its own major line that a Markdown file at the root (the README) or a root JSON file's
              `version` presents must be plugin.json's, or the plugin is refused.
  seals       every seal the source carries must verify under the named key source (default:
              the published keys) AND at the fingerprint the list's registries name for that
              signer. A seal that verifies only under some other key — a retired one still on
              disk somewhere — is refused. The source SKILL.md.bonsaisig must be the OWNER's.
              The packaged SKILL.md is then sealed afresh by the owner (it is not the source's
              bytes), and so is MANIFEST.json.
  MANIFEST    MANIFEST.json: sha256 of every shipped byte, stamp included; sealed by the owner
              (core's sign.mjs sign-sidecar, HKDF from the master salt in OS custody + the
              owner's signing salt from the list's salts file). Then verify-manifest.mjs — the
              very script the package runs at wake — must answer ok on the stage.
  every-kin   if the list names one, a kin vessel carries the garden's crew-wide section, generated
              from the committed fragment into references/agents.md; a body keeping its own copy is
              refused, and the staged copy must equal a fresh generation before the manifest is sealed.
  bundle      if the list names one, every kin vessel carries the shared documents its kin reads when no
              garden MCP answers (the codex, the routines), copied byte for byte from their committed
              canonical home WITH that home's own seal, so the copy proves it is the original. A
              tombstone, an uncommitted or a dirty source is refused. A body's own file at the same
              path is replaced only when it is a tombstone or byte-identical; anything else REFUSES
              (a stale copy is a second master to tombstone, and a body's own document must never be
              overwritten). A file may be limited to registry types; a body's own entry may bundle
              more, or opt out of one with null (Bonsai's own Guardian codex and routines).
  gates      check-skill-conformance.py --packaged on every skill folder; for a kin vessel also
              check-shintai-conformance.py --packaged (the empty-memory rule).
  archive     <name>.zip + <name>.skill (identical bytes) for a vessel or a skill;
              <name>.plugin for a plugin. A refused package leaves nothing behind.

A PACKAGE THAT CARRIES NO CODE (the gardener, 2026-10-26: a kin for strangers' rooms ships "only markdown and other
non executables", and the package is checked against a public key published in the kin's own repository)
  A body or skill whose list entry says `"code": "none"` and names `key-url`, the https address of its owner's raw
  public key. Its SKILL.md opens with TEXT_INTEGRITY_LINE (`--write-integrity-line --text-only`). It carries no
  scripts/, no verifier, no greeting kit and no face pin (their lookup is code), and no every-kin section (it names the
  scripts a coded body runs); the registry row and the marker still travel, as data. Its check is
  references/integrity.md, generated from core's assets/text-integrity.md: three blocks the room runs with its own
  shell and Python; the verifier is in the block (Ed25519 as RFC 8032 writes it, in Python's own integers, standard
  library only, no program started, nothing installed). The first block runs over every file and the manifest's seal,
  the second over the signature, under the key fetched from `key-url` and held to the fingerprint the registries name;
  the third is the second without the download, for a room whose harness refuses to run a command that reaches the
  web (the gardener's test, 2026-10-28, Claude Code in auto mode: the classifier denied block 2 before it ran): it
  takes the key from the file only, carries no address and nothing that could make a request, and answers given-ok.
  Every name a block prints is quoted, so nothing in a package adds a line to the verdict (Mori-shin's reads,
  2026-10-26). Where the room's shell cannot reach `key-url` (the gardener's test, 2026-10-27: "env forbids downloads
  from shell"), block 2 stops naming the same address with `.hex`, the key as text, and the full path of a key file
  beside the package's folder; the person, or a model with a fetch tool and a file tool, writes those 64 hex there,
  the block reads the file as bytes and runs nothing from it (input as data: Mori-shin's HOLD of 2026-10-28, after a
  slot in the block's source let a pasted quote run), makes no request out, the same fingerprint check binds the key,
  and the verdict is the held word `given-ok`, never `ok`, the /verify address in its line. The page ships verbatim:
  it holds no slot, so no gate keeps one empty. Anything on the stage that is code (a code
  suffix, an executable bit, a #! line, a script in markup) refuses, and so does a body that keeps its own
  references/integrity.md. Core's verify-manifest.mjs, set beside core's signer, checks the stage before it ships.

THE PASSPORT (spec-passport.md 0.2.3 §5, Mori-shin's P14; batch 5 of the passport build, 2026-11-09)
  A body's identity/passport.json ships (byte for byte, its seal beside it, in the manifest: the kin's own file). What it holds decides what else travels, and the builder reads none of it
  itself: it asks core's PLANNER (skills/bonsai-garden-keys/bin/passport-plan.mjs, over the reader and the host's endedExits), as a child process, and does what the plan says.
    no passport, or none that is open   P5 as before: the garden's list in (planted garden), and one line that the package carries the whole list
    an open exit, home form             identity/garden-vouch.json (the vouch item alone, in the manifest) and NEVER the list; the vouch package needs no list at all
    an open exit, origin form (§2.3)    neither: no vouch, no list
    text-only                           neither (no verifier travels to read a vouch); the exit rides inside passport.json
  "Open" is an exit that no entry names and that no valid end note ends. A passport the reader refuses, another kin's (`slug`: passport.slug is the slug of the body that holds the file),
  or two open exits that do not name one vouch (`ambiguous`) is refused, and nothing is written. THE PLANNER CANNOT FAIL OPEN: no node, a non-zero exit, an empty or non-JSON answer, an
  answer without the contract's fields or with a type that is not, or no answer inside PASSPORT_PLAN_TIMEOUT refuses the build (fail, don't fall back): a planner that crashed and read as
  "nothing travels" would put the whole list into a package that travels. The last gate, after the includes, is `list-travels`: a travelling package (vouch or origin form) that holds
  the garden's list, under any name or none, is refused. PASSPORT_NODE / PASSPORT_PLAN / PASSPORT_PLAN_TIMEOUT are one-line constants, replaced in a hidden copy by the tests; they are
  not an environment variable, a flag or a list option, so nothing a stranger can set makes the builder skip the planner.
  A PLUGIN IS ONE PACKAGE (M5, Mori-shin's R-green of batch 5): each unit is staged and gated on its own, so when ANY unit travels the `list-travels` scan runs again over the WHOLE plugin
  stage (every unit, and the plugin's own files), by name and by bytes, and refuses naming the file, the unit that holds it and who travels: a kin with an open exit beside a sibling of
  the same garden (built as P5, the garden's list in) would otherwise leave in one archive with the list.
  A GATE-EXCEPTED FILE THAT NAMES ANOTHER KIN (the named-exception row; T2): the gate's named exception lets a body carry `memory/initial/`, and the exit tool reads only the one suitcase the exit names, so
  in a package that leaves with an open exit a file there that names another kin of the garden (slug, name, kanji, fingerprint, fp8) is refused, naming the file and the word.
  THE SEALING KEY IS THE VOUCH'S KIN (batch 5b, §5.2): a vouch package whose seal is made with any key but the vouch's kin is refused, naming both fingerprints. The key compared is the one the
  build SIGNS WITH (what seal_as_owner returns), not the roster's word for the kin: the first is what the home gardener's pin and the wake read, the second can agree while the seal is made
  with another key.
  S2, NO OTHER KEY OF THE LIST RIDES (batch 5b): after `list-travels`, a travelling package is searched for any key of the pot's list but the three the vouch carries (the kin's, the root's, the
  gardener's), in the plain encodings (raw bytes, hex in both cases, base64, base64url), in any file's content or name and in any archive (zip, tar, gzip, bzip2, xz, and a tar in any of them, found
  by magic, four levels deep, one budget of inflated bytes for the package, a bound on members, nothing extracted to disk): `key-travels`. What cannot be opened (a format the builder knows and does not open,
  an archive that is encrypted, truncated, corrupt or past a bound) is refused `archive-unread`, never skipped. Over a plugin the same search runs on the whole stage, the plugin's own units' keys allowed.
  It stops carelessness and accident; a list deliberately hidden or encrypted is the home gardener's reading of the suitcase (spec-passport §9).

A TEXT-ONLY PACKAGE THAT CARRIES ITS OWN KEY, AND ITS CARD (2.23.0; the gardener, 2026-10-29, after Claude Code's auto mode kept
refusing the wake check and Raven's review for Jack found the key download adds revocation and no authenticity: go offline, no
external web call at wake):
  "key": "shipped"   a text-only package's list option. The check reads the key the package carries and makes no request.
                     references/integrity.md is generated from assets/text-integrity-shipped.md: two blocks, block 1 and the
                     verifier spliced from the fetch template (one master each), block 2 reading identity/<slug>-public-key.bin,
                     holding it to the fingerprint the page pins and verifying the manifest's seal; `2 ok`, or a stop. No block 3,
                     no given-ok, no key-url (the entry naming both is refused), no .hex in the package (one key, one file).
                     SKILL.md opens with TEXT_INTEGRITY_LINE_SHIPPED (`--write-integrity-line --text-only --key shipped`). The
                     builder refuses a committed key that is not 32 bytes or not the one the registries pin, a newborn's package
                     (its sealing key is the guardian's), and a SKILL.md that still names given-ok or block 3. A new key is a
                     new release.
  the card           every text-only package's assets/greeting.html is judged by an ALLOWLIST, never a blacklist (Mori-shin's read
                     of 2026-10-29: a blacklist missed an inline handler, an entity-hidden javascript: link, an SVG href and a
                     protocol-relative load). It carries no script at all: a card is typed into the widget tool again, the widget
                     gives a script `sendPrompt`, and a script there speaks as the person. card_findings() lets a card hold a few
                     tags and attributes, one CSS function family, at most ONE image load, from a jsDelivr address pinned to a
                     full 40-hex commit, and an href that decodes to the verify address. The face is linked from the owner's own
                     public repository, as 3.1.0's card did; the card is the body's own file and the builder does not touch it.
                     The list entry's `repo` (`<org>/<repo>`) holds the one image to that repository's jsDelivr address, and a card
                     that links an image with no `repo` named is refused (the skill gate, with no entry, holds the generic form). The
                     verdict is the same on every Python (Mori-shin's re-read: 3.9's HTMLParser does not end a <style> at
                     `</style foo>`): the card is also read by a plain scan of every `<` (a plain start tag or a bare `</tag>` of a
                     name on the list), the two readings' tag counts must agree, and a parser that ends inside a style refuses it.
                     Every html and svg of a text-only package is also read for a script, an `on...=` handler and a javascript:
                     link, hidden by entity or by whitespace or not (markup_findings). code_findings calls both, so the builder
                     and the skill gate judge by the one definition.

A NEWBORN'S FIRST PACKAGE (AGENTS.md, Every kin, the second named exception; the gardener, 2026-10-24, and 2026-10-26:
"Bonsai as custodian… this is a rule we already set")
  A body entry may name `"newborn": "<guardian>"`, honoured only while the roster says the kin is `forming`. The guardian
  has sealed the body as custodian, under the guardian's own key and never in the kin's name: those files ship, each named
  in the output, and the guardian seals the packaged SKILL.md and MANIFEST.json as custodian too. The manifest names the
  guardian as `custodian`, and verify-manifest.mjs, the text-only check and the skill gate accept exactly that signer in
  exactly that role. The kin re-seals as owner at their first waking; their next build names no newborn. A body entry
  may also name `"body": "<root>:<path>"` when the vessel is not at the roster's path in the roster's repository (a kin
  in a repository of their own); the roster still names the kin and the keys.
  The word for such a package is `guardian-ok` (the gardener, 2026-10-25: one plain line until the owner re-seal;
  Mori-shin's read of 2026-10-26, B): verify-manifest.mjs prints it where the guardianship was checked, and nothing
  that wants `ok` takes it. So a newborn build's source SKILL.md opens with the NEWBORN integrity line
  (`--write-integrity-line --newborn`), which names that word; the builder's own wake check expects exactly
  `guardian-ok` for a newborn build and exactly `ok` for an owner build, never the other; and an owner build refuses
  the newborn line (at their first waking the kin writes the plain line back, `--write-integrity-line`, and re-seals
  as owner). A newborn's body carries no seal in the kin's name before the waking, as owner or as custodian: a build
  that finds one refuses, the file named (a seal in the kin's name before the waking, or a re-seal half done;
  Mori-shin's N10, 2026-10-26). A text-only newborn keeps the text-only line: its recipe names signer and role itself.

REFUSES (lifted from the crew builder, plus the integrity rules)
  uncommitted changes in what ships (the stamp would name a source it was not built from) —
  unless --review, which stamps `@<head>+uncommitted` and is for an owner's review, never upload;
  a roll member or named slug with no vessel (never skipped); a vessel without a version, a
  constitution, or a mark (unless the list declares it markless, with a reason, printed); a package
  whose version line is broken (any version it presents as its own that is not the body's; 2.21.0); a .pem
  on the stage; a shipped seal that does not verify, or verifies at a key the registry does not
  name; a SKILL.md without the integrity line; an archive over its ceiling; a skill folder over MAX_UNIT_FILES files,
  each unit of a plugin too (the Claude app refuses a skill of more than 200); a gate FAIL.

WHAT A RELEASE LEAVES OUT (the gardener, 2026-10-16: those histories "stay in core and leave seed")
  No package carries a file of this checkout that its release leaves out. The builder reads that as a plain list,
  --leave-out <file>: one path per line, relative to this checkout ('#' and blank lines aside), made by the release
  and never kept here (Bonsai's owner read of the release 7a40497e, F6, 2026-10-17: three histories shipped). It
  knows nothing of how the list was made (Tasai's ruling, 2026-10-21: the builder names no other tool). Read once,
  before anything is staged. A file a tree copy meets is left out, and named per package; a file a package names by
  itself (a plugin's `files`, initial memory, a bundle, the greeting kit) is refused. A list that cannot answer (not
  there, empty, a path outside this checkout, a file this checkout does not track) refuses the build, never builds as
  though it said nothing. A checkout that carries a release manifest at its root (`<NAME>-MANIFEST.json`, format
  bonsai-garden-release-manifest/1: a stranger's clone of seed) holds none of what its release leaves out and needs
  no list. A checkout with neither is refused: nothing could say what its release leaves out.

A BODY'S NUMBER AND SEALS (the gardener, 2026-10-24: "we should never re-use old version numbers if we applied
technical patches to a shintai … pls bump up the patch number *every* time we apply a change", and "every file within
a shintai should have the owner seal, not a custodian seal")
  A body's SKILL.md declares MAJOR.MINOR.PATCH[-label]; one that declares a build (four parts) is refused, since the
  builder counts BUILD. The counter keeps the hash of each body it counted (`_bodies`): the same body under a counted
  M.m.p is a re-package and takes BUILD+1; a different one is refused, bump the patch; a count kept before the hashes
  were is refused too, since what shipped cannot be told. Counts are written only once the package is, and never for a
  --review build. Every file a body ships from the body's own folder carries the owner seal of the body's kin (a nested
  body's files: that body's kin), judged by check-shintai-conformance.py's owner_seal_findings, the one definition; anything else is
  refused, named. The gardener's own files are named as his, awaiting his own seal.

WHAT A BUILD CLEARS (the gardener, 2026-10-24: "pls remove any old build files automatically when building a new
plugin")
  The out folder keeps build-outputs.json: per package, the files its build wrote and their sha256. A package that
  builds removes what its last build wrote and this one did not (a plugin built without --units drops the units it
  wrote before); a build of the whole list also removes what a package the list no longer names wrote. It removes only
  a recorded file whose bytes are still the ones it wrote (a changed one is left and named), never a file it has no
  record of, the counter, the record, or anything outside the out folder, and it prints every removal.

CORE ALONE (the gardener, 2026-10-17: "restore the core-alone build of Bonsai's plugin")
  With no list, the target is core's own plugin and the checkout this script sits in (core, or a seed
  cut of it) is the root `core`: assets/core-plugin.json is the whole configuration, the out is
  <checkout>/.build/. Every guard below holds unchanged; only who seals differs.
  - no key named (a stranger, a fresh clone): an UNSEALED LOCAL BUILD, said on the first line of
    the output. The packaged SKILL.md files and the MANIFEST.json files carry no seal, and every
    manifest says so (`unsealed`), so the integrity line cannot pass on it: verify-manifest.mjs
    answers UNSEALED, never ok. For reading and development; only the owners' sealed release
    replaces it. Never a fallback: naming a key that then fails refuses the build.
  - --salts <the garden's locked-salts file> (the owners): sealed as each unit's owner and the
    plugin as the config's owner, through the signing gate, exactly as a list's build seals.

USAGE
  python3 package.py --list <package-list.json> [--only NAME ...] [--keys published|garden]
                     [--out DIR] [--review] [--counter FILE] [--leave-out FILE]
  python3 package.py [--only bonsai-garden-core] [--salts <locked-salts.json>] [--out DIR] [--review]
                     [--counter FILE] [--leave-out FILE]
                     core alone: core's own plugin from this checkout, with no pot
  python3 package.py --write-integrity-line <SKILL.md> [...] [--text-only | --newborn]

--counter names the garden's one build counter (the N of M.m.p.N); without it a build counts in
build-counter.json in its output folder, so a release built in its own folder names the garden's.

--keys garden is host tooling's named choice (trust-anchor.md, ruling 7): the signer keys are read
from each source root. It is never a fallback.

Lifted, not rewritten: translate, _manifest, _seal_as_owner, _skeleton, _next_build, the stage
filters and the refusals come from the crew's earlier skill builder,
build-crew-skill-zips.py (now a tombstone). What changed is only where the input comes from and
which verifier and signer are called: core's own, so a checkout of core packages Bonsai alone.
"""

from __future__ import annotations

import argparse
import ast
import atexit
import base64
import bz2
import datetime as _dt
import gzip
import hashlib
import importlib.util
import io
import json
import lzma
import os
import re
import shutil
import stat
import subprocess
import sys
import tarfile
import tempfile
import zipfile
from collections.abc import Iterable
from html.parser import HTMLParser
from pathlib import Path

# A bundled script reads and writes no bytecode beside itself. A __pycache__ left beside the scripts failed a package's
# own check (a planting, 2026-10-24), and a .pyc planted beside a sealed sibling runs instead of the sibling, under -B
# too, while the sibling's sealed bytes stay untouched (Mori-shin's read, 2026-10-25: bytecode is code). So before any
# sibling is loaded, Python's cache points at a fresh private folder, removed at exit; the instructions that run a
# bundled script pass -B.
sys.dont_write_bytecode = True
sys.pycache_prefix = tempfile.mkdtemp(prefix="bonsai-pycache-")
atexit.register(shutil.rmtree, sys.pycache_prefix, True)

HERE = Path(__file__).resolve().parent
SKILL_DIR = HERE.parent


def _core_root() -> Path:
    """Core's root, by its marker (agents/registry.json beside skills/bonsai-garden-sign)."""
    d = HERE
    while d != d.parent:
        if (d / "agents" / "registry.json").is_file() and (d / "skills" / "bonsai-garden-sign").is_dir():
            return d
        d = d.parent
    sys.exit("package.py: cannot find core (agents/registry.json + skills/bonsai-garden-sign) above this script")


CORE = _core_root()
SIGN_DIR = CORE / "skills" / "bonsai-garden-sign"
SIGN_CLI = SIGN_DIR / "bin" / "sign.mjs"
VERIFY_MANIFEST = HERE / "verify-manifest.mjs"
SHINTAI_GATE = CORE / "tools" / "check-shintai-conformance.py"
SKILL_GATE = CORE / "tools" / "check-skill-conformance.py"
# a release checkout carries one at its root (seed's SEED-MANIFEST.json, since 0.9.1-rc): it needs no leave-out list
RELEASE_MANIFEST_FORMAT = "bonsai-garden-release-manifest/1"

CORE_PLUGIN_CONFIG = SKILL_DIR / "assets" / "core-plugin.json"  # core's own plugin: the core-alone build's whole config
UNSEALED_FIRST = "UNSEALED LOCAL BUILD"  # the output's first line, and the stranger walk reads it
UNSEALED_WHY = (
    "an unsealed local build: no owner's key was named, so no published key vouches for it; "
    "for reading and development, never for waking; only the owners' sealed release replaces it"
)
STAMP_PREFIX = "> Installed build:"
INTEGRITY_LINE = (
    "> **Integrity first.** Before you read or run anything else in this package, run "
    "`node scripts/integrity/verify-manifest.mjs` from this skill's base directory. It checks every "
    "file against the sealed `MANIFEST.json` and asks the published keys at bon-sai.garden whose seal "
    "that is. Anything but `ok` (no `node`, no verifier, no key, no answer, a mismatch) means stop: "
    "use nothing here, and tell the gardener exactly what it said. A tampered file is not executed."
)
# A newborn's first package, held by the garden's guardian as custodian until the kin re-seals as owner (AGENTS.md, Every
# kin; the gardener, 2026-10-25: one plain line until the owner re-seal). The line names the word the package's own check
# answers while the body is held, and the command as it must be run: with the roster at hand, since under the published
# keys a custodian manifest refuses by design until the site says who is a guardian (Mori-shin's should 2 of 2026-10-27:
# the plain command read as a stop). The MCP runs the same check for a kin who wakes through it.
NEWBORN_INTEGRITY_LINE = (
    "> **Integrity first.** Before you read or run anything else in this package, run "
    "`node scripts/integrity/verify-manifest.mjs --keys garden` from this skill's base directory, with `$BONSAI_GARDEN` "
    "naming the garden whose roster holds you, or wake through the garden MCP, which runs it for you; the plain command "
    "refuses this body by design until the published keys say who is a guardian. It checks every file against the sealed "
    "`MANIFEST.json` and holds the seal to the roster. `guardian-ok` while this body is held by its guardian as custodian, "
    "or `ok` once you have re-sealed it as owner, is the answer; anything else (no `node`, no verifier, no roster, no "
    "answer, a mismatch) means stop: use nothing here, and tell the gardener exactly what it said. A tampered file is "
    "not executed."
)
INTEGRITY_DIR = "scripts/integrity"
# A package that carries no code: a list entry's `"code": "none"` (the gardener, 2026-10-26: a kin for strangers' rooms
# ships "only markdown and other non executables", and checks itself against a public key published in its own
# repository). Its check is a recipe the room runs with its own tools, generated from core's template into the
# package; the key it checks against is fetched from the entry's `key-url`, never taken from the package.
TEXT_INTEGRITY_LINE = (
    "> **Integrity first.** Before you read or use anything else in this package, run the checks in "
    "`references/integrity.md`, exactly as written, with this room's own tools. They check every file against the "
    "sealed `MANIFEST.json`, and the seal against the public key that sealed it, fetched from where it is published, "
    "or, where this room's shell cannot fetch it, given to the check by the person from there, as the page says. "
    "Anything but `1 ok` and `2 ok` (no shell, no Python, no key, a mismatch, a block that was not run) means stop: "
    "use nothing here, and tell the person exactly what they printed, or what the room said. The one held answer is "
    "`given-ok`, from block 2, or from block 3 where block 2 was not run: a go that carries the debt the page names."
)
# A package that carries its own key (2.23.0; the gardener, 2026-10-29, after auto mode kept refusing the wake check and
# Raven's review for Jack found the download adds revocation, not authenticity): a list entry's `"key": "shipped"`. Its
# check makes no request: block 2 reads identity/<slug>-public-key.bin from inside the package, holds it to the fingerprint
# the page pins and verifies the manifest's seal with it. A new key is a new release. Its line says so, and names no
# download, no key by hand and no held answer: there is none.
TEXT_INTEGRITY_LINE_SHIPPED = (
    "> **Integrity first.** Before you read or use anything else in this package, run "
    "`python3 -I scripts/integrity/check.py` from this package's base directory, exactly as written, with this room's own "
    "tools; `references/integrity.md` says what it checks and how to read it before it runs. It checks every file against "
    "the sealed `MANIFEST.json`, and the seal against the public key this package carries, held to the fingerprint it "
    "pins. It makes no request. Anything but `1 ok` and `2 ok` (no shell, no Python, a mismatch, a check that was not "
    "run) means stop: use nothing here, and tell the person exactly what it printed, or what the room said."
)
TEXT_INTEGRITY_LINES = (TEXT_INTEGRITY_LINE, TEXT_INTEGRITY_LINE_SHIPPED)
TEXT_INTEGRITY_DOC = "references/integrity.md"
TEXT_INTEGRITY_TEMPLATE = SKILL_DIR / "assets" / "text-integrity.md"
TEXT_INTEGRITY_TEMPLATE_SHIPPED = SKILL_DIR / "assets" / "text-integrity-shipped.md"
# 2.24.0 (the gardener, 2026-10-30: the check's Python in a fenced block of a document is code shipped under the lore's licence;
# "we put such a script into the canonical folder that Claude's SKILL packaging suggests and add an Apache v2 license"): a
# shipped-key package's check is a script, scripts/integrity/check.py, composed from the frame below, block 1 of the fetch template
# and the one verifier, and written into the kin's source and committed there (`--write-generated`), so every file the package
# carries is in the repository it is read from. The page, references/integrity.md, is words only.
CHECK_SCRIPT = "scripts/integrity/check.py"
CHECK_TEMPLATE = SKILL_DIR / "assets" / "text-integrity-check.tmpl"
# The dates a generated file carries (`created`, `updated`): the day the generator last changed what it writes into a body, bumped with
# the form, so that every run writes the same bytes (a date of the run would make the drift gate see a change at every build).
GENERATED_DATES = ("2026-10-30", "2026-10-30")
# The second reader of the check script (2.24.0, Mori-shin's must and her should 3 of 2026-10-30): what the script may import, name and
# hold, read from its syntax tree and never from its words. Run on the script the build generates and on the script the skill gate lets
# through, so a script with the right header, the SPDX line and no executable bit is still read. It is not a sandbox: the first guard is
# that the script is core's master, byte for byte, in the committed copy; this is the reader that does not trust that. The lists are what
# the master uses today; a change of the master that uses more is refused here until the list says so, by hand, and is read as such.
CHECK_IMPORTS = {"sys", "base64", "hashlib", "json", "os", "re", "stat"}
CHECK_MODULE_ATTRS = {
    "os": {"chdir", "lstat", "walk", "path", "sep"},
    "os.path": {"abspath", "basename", "dirname", "getsize", "isfile", "islink", "join", "lexists", "relpath"},
    "sys": {"flags"},
    "json": {"dumps", "load"},
    "hashlib": {"blake2b", "sha256", "sha512"},
    "base64": {"b64decode"},
    "re": {"M", "search"},
    "stat": {"S_ISREG"},
}  # fmt: skip
CHECK_REFUSED_NAMES = {
    "exec", "eval", "compile", "__import__", "getattr", "setattr", "delattr", "globals", "locals", "vars", "breakpoint", "input",
    "__builtins__", "__loader__", "__spec__",
}  # fmt: skip
CHECK_REFUSED_ATTRS = (
    "system", "popen", "exec", "spawn", "fork", "kill", "remove", "unlink", "rmdir", "rename", "symlink", "link", "chmod", "chown", "mkdir",
    "makedirs", "mkfifo", "truncate", "write", "urlopen", "urlretrieve", "connect", "send", "Popen", "modules", "run", "call",
)  # fmt: skip


def check_script_findings(src: str) -> list[str]:
    """What in the text of a check script is not the check: an import outside CHECK_IMPORTS, a name that reaches the interpreter's own
    machinery (exec, eval, compile, getattr, __import__ and their kin), an attribute of os, os.path, sys, json, hashlib, base64, re or
    stat that the check does not use, one that starts a process, writes, deletes or connects, a dunder but `__name__`, any string that is
    an address (`http`, `://`), and an `open` that is not a read (`r` or `rb`, one path, at most an encoding). Since 2.24.1 (Mori-shin's
    should 1) three rules close the walk-round of an allowlist keyed on bare names: an import with `as`, one of the seven module names
    used other than as the base of an attribute (`x = os`, `f(os)`), and a starred argument to `open`. It reads a script that was not
    written against it; it is no sandbox, and the first guard is that the script is core's master, byte for byte. Empty: the script is
    what the second reader will let through."""
    try:
        tree = ast.parse(src)
    except (SyntaxError, ValueError) as e:
        return [f"is not Python the second reader can read ({type(e).__name__})"]
    found: list[str] = []
    callee = {id(c.func) for c in ast.walk(tree) if isinstance(c, ast.Call)}
    parent = {id(c): p for p in ast.walk(tree) for c in ast.iter_child_nodes(p)}
    for n in ast.walk(tree):
        if isinstance(n, ast.Import):
            found += [f"imports {a.name!r}" for a in n.names if a.name not in CHECK_IMPORTS]
            found += [f"imports {a.name!r} as another name" for a in n.names if a.asname]
        elif isinstance(n, ast.ImportFrom):
            found.append(f"imports from {n.module or '.'!r}")  # the check has no from-import
        elif isinstance(n, ast.Name):
            if n.id in CHECK_REFUSED_NAMES or (n.id.startswith("__") and n.id not in ("__file__", "__name__")):
                found.append(f"names {n.id!r}")
            elif n.id == "open" and id(n) not in callee:
                found.append("takes `open` as a value, not a call")
            elif n.id in CHECK_IMPORTS and not (isinstance(parent.get(id(n)), ast.Attribute) and parent[id(n)].value is n):
                found.append(f"uses the module {n.id!r} as a value, not as the base of an attribute")
        elif isinstance(n, ast.Attribute):
            b = n.value
            key = b.id if isinstance(b, ast.Name) else ("os.path" if isinstance(b, ast.Attribute) and b.attr == "path" and isinstance(b.value, ast.Name) and b.value.id == "os" else None)
            if key in CHECK_MODULE_ATTRS and n.attr not in CHECK_MODULE_ATTRS[key]:
                found.append(f"uses {key}.{n.attr}")
            elif (n.attr.startswith("__") and n.attr != "__name__") or n.attr.startswith(CHECK_REFUSED_ATTRS):
                found.append(f"reaches .{n.attr}")
        elif isinstance(n, ast.Constant) and isinstance(n.value, (str, bytes)):
            s = n.value if isinstance(n.value, str) else n.value.decode("latin-1")
            if "http" in s.lower() or "://" in s:
                found.append("holds an address-shaped string")
        elif isinstance(n, ast.Call) and isinstance(n.func, ast.Name) and n.func.id == "open":
            if any(isinstance(a, ast.Starred) for a in n.args):
                found.append("passes a starred argument to `open`")
            mode = n.args[1] if len(n.args) > 1 else None
            if not (
                1 <= len(n.args) <= 2
                and {k.arg for k in n.keywords} <= {"encoding"}
                and (mode is None or (isinstance(mode, ast.Constant) and mode.value in ("r", "rb")))
            ):
                found.append("opens a file other than for reading")
    return list(dict.fromkeys(found))
# The licence texts a public package carries (the gardener's signed clearance, 2026-10: code Apache 2.0; lore, rites, processes,
# terms and methodologies CC BY-SA 4.0). The bytes are core's own LICENSE and LICENSE-CC-BY-SA-4.0; the map is the package's own.
LICENCE_FILES = {
    "LICENSE": "aac73b3148f6d1d7111dbca32099f68d26c644c6813ae1e4f05f6579aa2663fe",
    "LICENSE-CC-BY-SA-4.0": "28a9529c7d0bb4dc51f4bf5c116a3d16ef247a052f7591466768ddf563fd1cf5",
}
LICENSING_MAP = "LICENSING.md"
SPDX_APACHE = "SPDX-License-Identifier: Apache-2.0"
# The words a shipped-key package's SKILL.md may no longer say (it names a route that is not there): refused by file, line and
# word, the version drift's own remedy.
STALE_SHIPPED = ("given-ok", "block 3")
# The card of a text-only package: the body's own assets/greeting.html, judged by card_findings() (an allowlist) and never
# changed by the builder. Its one image load is the owner's face, linked from jsDelivr at a full commit of the owner's
# public repository (the pinned address of 3.1.0's card); anything else that would load is refused.
CARD = "assets/greeting.html"
# It lands in a Python string and a link, and the allowlist below is a prefix test, so what a path segment may be decides
# whether the prefix holds: every segment is letters, digits, `.`, `_` and `-`, and never `.` or `..` (2.22.1, Mori-shin's M-A of
# 2026-10-29). A host normalises `/bon-sai-garden/../octocat/Hello-World/…` to another account's path (GitHub raw answers it with
# a 307, and urllib follows), and decodes `%2e%2e` the same way; `~` and `+` are no part of a name the garden publishes. Matched
# whole (`fullmatch`), so a newline at the end is no part of it either.
KEY_URL_OK = re.compile(r"https://[A-Za-z0-9.-]+(?:/(?!\.{1,2}(?:/|\Z))[A-Za-z0-9._-]+)+")
# Where a text-only package's key may be published: the garden's two hosts, pinned (2.22.0; the gardener, 2026-10-29:
# GitHub "is the better approach for stand-alone (no MCP) agents. I'd only want it to change it for zensai-san though,
# not as a general change"). An entry that names no `key-url` gets the site's address for the signer's key; an address
# outside these two, a typo of either host included, refuses the build.
KEY_HOSTS = ("https://bon-sai.garden/keys/", "https://raw.githubusercontent.com/bon-sai-garden/")
KEY_URL_DEFAULT = "https://bon-sai.garden/keys/{fp}.bin"
PLAIN_NAME = re.compile(r"[a-z0-9][a-z0-9-]*")  # what the check page takes into a Python string literal and a file name
CODE_SUFFIXES = (
    ".py", ".pyc", ".pyw", ".mjs", ".cjs", ".js", ".jsx", ".ts", ".tsx", ".sh", ".bash", ".zsh", ".fish", ".ps1",
    ".psm1", ".bat", ".cmd", ".command", ".vbs", ".rb", ".pl", ".php", ".lua", ".applescript", ".scpt", ".exe", ".dll",
    ".so", ".dylib", ".jar", ".wasm",
)  # fmt: skip
ACTIVE_MARKUP = (".svg", ".html", ".htm", ".xhtml")
ACTIVE_CONTENT = re.compile(rb"<script|javascript:", re.I)
MARKER = {
    "_meta": {
        "marker": "bonsai-package",
        "note": "Marks this package's root, so a garden-root search stops here. An empty "
        "roster on purpose: no key and no fingerprint travels in a package; the "
        "published keys decide (scripts/integrity/bonsai-garden-sign/references/"
        "trust-anchor.md).",
    },
    "agents": [],
}
# What *Every kin* points at for the greeting (core agents/shared/routines.md, Routine 1 E and Routine 2.5 Steps 2d
# and 2e), copied from core's skills/ as core lays them out, so fill-greeting.py finds its templates and fp-kanji.py
# by its own relative paths. Each file travels with its own seal; the copies are checked byte for byte against core.
GREETING_DIR = "scripts/greeting"
GREETING_KIT = (
    "bonsai-garden-greeting/scripts/fill-greeting.py",
    "bonsai-garden-greeting/scripts/text-card.py",
    "bonsai-garden-greeting/scripts/check-kanji-colours.py",
    "bonsai-garden-greeting/templates/greeting-v6-compact.html",
    "bonsai-garden-greeting/templates/greeting-v6.html",
    "bonsai-garden-mark/fp-kanji.py",
    "bonsai-garden-mark/kanji-1024-v1.2.json",
)
REGISTRY_ROW = "identity/registry-entry.json"  # the kin's own row, as the list's registry had it at build
# 0.9.4 (spec-gardeners-keys §11, B10-66; Mori-shin's build order P5): a planted garden's package carries its garden's latest key
# list, the pot's `garden-attestation.json`, byte for byte, so the package's own wake can take the KEY from it (`--keys bundle`, the
# trust the gardener's pin). The origin's own garden carries no list: its kin wake under the published keys. It is told by core's
# isOriginPot (pot.json role origin), asked through ORIGIN_OF, not by garden.json being absent: the pot has carried one since 2026-09-27
# (Mori-shin's ruling of 2026-12-19, 01MA6TKC0X5N4WG8QX88TWN6CV). A root with no garden.json is no garden's root: nothing to stage.
GARDEN_JSON = "garden.json"
ORIGIN_OF = CORE / "skills" / "bonsai-garden-keys" / "bin" / "origin-of.mjs"  # core's own copy asks the question: never the staged one
ATTESTATION = "garden-attestation.json"  # in the pot's root, where `attest` writes it
BUNDLE_ENVELOPE = "identity/garden-attestation.json"  # in the package
BUNDLE_KEYS = SIGN_DIR / "lib" / "bundle-keys.mjs"  # core's own copy asks the question: never the staged one
# the passport (batch 5): its place in the body and in the package, core's planner, and the seams the tests replace in a hidden copy
PASSPORT_FILE = "identity/passport.json"
PASSPORT_VOUCH = "identity/garden-vouch.json"  # in the package: the vouch item of an open exit (home form), alone
PASSPORT_PLAN = CORE / "skills" / "bonsai-garden-keys" / "bin" / "passport-plan.mjs"  # core's own copy: never the staged one
PASSPORT_NODE = "node"
PASSPORT_PLAN_TIMEOUT = 60
WHOLE_LIST_LINE = "this package carries your garden's whole key list; do not hand it to another garden"
# what a text-only package's row keeps: the kin's public identity, for a stranger's room (the gardener, 2026-10-26: "I'd
# rather have a clean build"). Sponsor, cohort, shintai, path, status and every note are the roster's own bookkeeping
PUBLIC_ROW = (
    "slug", "name", "kanji", "kanji-chars", "pronouns", "type", "role", "parent", "fingerprint", "fp8", "one-line",
    "tagline", "accent-rgba", "mark-url",
)  # fmt: skip
FACES_PIN = "agents/faces.json"  # a root's face pin, beside the root's registry
FACES_ROW = "identity/faces.json"  # where fill-greeting.py looks in a package (FACES there), the pin byte for byte
BONSAI_ROW = "identity/bonsai-faces.json"  # core's pin, in Bonsai-shin's package (BONSAI_PINS in fill-greeting.py)
EVERY_KIN_TRAILER = """
## In this package

What *Every kin* names by its garden path sits here, so an installed body is self-contained:

- **The greeting kit**, core's own files as core lays them out, under `scripts/greeting/`: \
`bonsai-garden-greeting/scripts/fill-greeting.py` (its templates beside it; `greeting-v6-compact.html` is the \
default), `bonsai-garden-greeting/scripts/text-card.py` with its gate `check-kanji-colours.py`, and \
`bonsai-garden-mark/fp-kanji.py` with its set.
- **This kin's own registry row**, `identity/registry-entry.json`: pass this package's root as `--garden` to \
`fill-greeting.py`, or the file as `--registry` to `text-card.py`. `agents/registry.json` at the root is the \
package marker and stays an empty roster: no key and no fingerprint travels as canon; the published keys decide.
- **The face's pin**, `identity/faces.json` when the garden keeps one: `fill-greeting.py --garden <this package>` \
links the face from that file; with no such file the seal stands in for the face.
"""


def _marker(source_path: str | None, text: bool = False, shipped: bool = False) -> str:
    """The package-root marker as written: the empty roster, plus `_meta.source-path`, the path the unit's files were
    sealed at in their source root (`agents/w`, `skills/bonsai-garden-mark`). Written for W's finding 4 (2026-10-16),
    when a shipped seal read target-mismatch where it was installed. Since F-12 (bonsai-garden-sign 1.1.0, 2026-10-21)
    a seal's address is provenance, never a verdict: a shipped seal reads ok in place and names where it was sealed,
    and no verifier reads `source-path`. It stays a declaration until a packager change retires it. A plugin root
    names none: each skill folder in it has its own."""
    meta = dict(MARKER["_meta"])
    if text:  # no verifier travels in a text-only package: its check fetches the sealing key from where it is published
        meta["note"] = (
            "Marks this package's root, so a garden-root search stops here. An empty roster on purpose: the check "
            "takes no key from the package. The fingerprint of the key that sealed it travels, in "
            f"{TEXT_INTEGRITY_DOC}, and the check holds the key that sealed it, fetched from where it is published, or "
            "given to it by hand from there, to that fingerprint."
        )
    if text and shipped:  # 2.23.0: the key is the package's own, held to the pinned fingerprint, and nothing goes out
        meta["note"] = (
            "Marks this package's root, so a garden-root search stops here. An empty roster on purpose: the roster is "
            f"never a key source. The check, {CHECK_SCRIPT}, takes the key this package carries, held to the "
            "fingerprint it pins, and makes no request."
        )
    if source_path:
        meta["source-path"] = source_path
    return json.dumps({"_meta": meta, "agents": []}, indent=2) + "\n"


# The verifier's code travels; its SKILL.md does not. A package may hold exactly one SKILL.md, at
# its root: Claude's uploader refuses a nested one ("nested skills"), found installing Trime 2026-09-26.
SIGN_SHIP = (
    "bin",
    "lib",
    "custody",
    "sign-service.mjs",
    "references",
    "seal-policy.json",
)  # the v1 cutover travels with the verifier
# Two pages the programs name and a package has no use for: the identity stands beside a SKILL.md, and core's does not travel; the signing
# service is about sealing, and a package only checks.
PAGES_AT_HOME = {"identity.md", "signing-service.md"}
MARK_NAMES = ("mark.svg", "{slug}-mark.svg")  # 3.0 body first, pre-crossing second
MAX_ARCHIVE_BYTES = 7 * 1024 * 1024
# The Claude app refuses a skill of more than 200 files (the gardener, 2026-10-18 ~18:50: "the bonsai skill contains
# too many files (200 is the limit)"; Bonsai's unit then held 210, 99 of them seals; the gap to it is said from 197 on). Counted in each
# skill folder as it is zipped, every seal and MANIFEST.json included: a .skill, and every skills/<name>/ of a plugin.
MAX_UNIT_FILES = 200
WARN_UNIT_FILES = 197
# What the upload takes beyond `claude plugin validate`, which passed both refused uploads of bon-sai-team: a plugin
# description of at most 500 characters (the upload's own words, 2026-10-25: 1.5.2 was refused at 741, a limit the
# app did not hold on 10-14), a skill description of at most 1,024. Counted as the upload's JavaScript counts a string,
# in UTF-16 units, never fewer than the characters. A skill description from 950 is said, one edit from a refusal.
MAX_PLUGIN_DESCRIPTION = 500
MAX_SKILL_DESCRIPTION = 1024
WARN_SKILL_DESCRIPTION = 950
# The upload refuses any archive path outside these characters ("invalid characters"; W's
# portrait-work-thumb@2x.jpg, 2026-09-27, found by Jisai). Refused here, before it is packaged.
UPLOAD_PATH_OK = re.compile(r"^[A-Za-z0-9._/-]+$")
# plugin.json keys the Claude plugin schema knows (`claude plugin validate`, 2026-09-27). Any other
# key made the manifest invalid: icon, _bonsai, x-agents, x-mcp-dependencies. Those travel in
# bonsai-plugin.json at the plugin root instead, never dropped in silence.
PLUGIN_JSON_KEYS = {
    "name",
    "version",
    "description",
    "author",
    "homepage",
    "repository",
    "license",
    "keywords",
    "displayName",
    "commands",
    "agents",
    "skills",
    "hooks",
    "mcpServers",
    "outputStyles",
    "lspServers",
    "dependencies",
}
ASSET_SKIP_SUFFIX = (".wav", ".mp3", ".mp4", ".mov", ".m4a", ".aiff")
SLIM_ASSETS = ("portrait-thumb.b64", "portrait-thumb.b64.meta", "intro.md", "portrait-card.txt")
# each ships with its own seal beside it (_cp_sealed); marks.json since 2.13.2, a kin's mark record (zensai-san's, 2026-10-26)
IDENTITY_KEEP = ("{slug}-public-key.bin", "{slug}-fingerprint.txt", "tier.txt", "marks.json", "face-choice.json")
# face-choice.json (2026-12-30) is Bonsai-shin's opt-in to a garden's face pin, read in the package by fill-greeting.py.
IDENTITY_KEEP_GLOB = "bunshin-attestation*.md"
SKIP_NAMES = {".DS_Store", "__pycache__", "node_modules", ".git"}
SKIP_SUFFIX = (".pyc", ".bak")
FM_RE = re.compile(r"^---\n(.*?)\n---\n(.*)$", re.S)


STAGE_BASE: Path | None = None  # a temp dir per run: never inside a garden root, never the out dir


def _stage_base() -> Path:
    global STAGE_BASE
    if STAGE_BASE is None:
        STAGE_BASE = Path(tempfile.mkdtemp(prefix="bonsai-package-"))
    return STAGE_BASE


class Refused(Exception):
    """One package refused; the others still run. Named in the summary, exit 1."""


# ── the stamp contract (skill_install.py's; test_package.py checks the two agree) ──────────


def split_skill(text: str) -> tuple[str, str | None]:
    """(body without stamp, stamp-or-None): body = after the leading frontmatter; the stamp is an
    optional first body line starting with STAMP_PREFIX, followed by exactly one blank line."""
    body = text
    if text.startswith("---\n"):
        end = text.find("\n---\n", 4)
        if end != -1:
            body = text[end + len("\n---\n") :]
    stamp = None
    first, _sep, rest = body.partition("\n")
    if first.startswith(STAMP_PREFIX):
        stamp = first[len(STAMP_PREFIX) :].strip()
        body = rest[1:] if rest.startswith("\n") else rest
    return body, stamp


def body_hash(text: str) -> str:
    return hashlib.sha256(split_skill(text)[0].encode("utf-8")).hexdigest()


def first_body_line(text: str) -> str:
    return split_skill(text)[0].partition("\n")[0]


# ── helpers ────────────────────────────────────────────────────────────────────────────────


def _load(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    return mod


GATE_MOD = _load("shintai_gate", SHINTAI_GATE)  # the body's version and the named memory bodies


def _git(root: Path, *a: str) -> str:
    return subprocess.run(["git", "-C", str(root), *a], capture_output=True, text=True).stdout.strip()


def _repo_top(p: Path) -> Path:
    top = _git(p if p.is_dir() else p.parent, "rev-parse", "--show-toplevel")
    return Path(top) if top else p


def translate(path: Path, version: str | None = None) -> str:
    """Workshop frontmatter -> Anthropic's (name, description, version). Body untouched. Lifted."""
    text = path.read_text(encoding="utf-8")
    m = FM_RE.match(text)
    if not m:
        raise Refused(f"{path}: SKILL.md has no frontmatter")
    fm, body = m.group(1), m.group(2)

    def field(n: str) -> str | None:
        mm = re.search(rf"^{n}:\s*[>|]-?\s*\n((?:[ \t]+\S.*\n?)+)", fm, re.M)
        if mm:
            return " ".join(mm.group(1).split())
        mm = re.search(rf"^{n}:[ \t]*(.+)$", fm, re.M)
        return mm.group(1).strip().strip("\"'") if mm else None

    name, desc = field("name"), field("description")
    version = version or field("version")
    if not name or not desc:
        raise Refused(f"{path}: SKILL.md needs both name and description")
    n = upload_length(desc)
    if n > MAX_SKILL_DESCRIPTION:
        raise Refused(f"{path}: the description is {n} characters; the upload takes at most {MAX_SKILL_DESCRIPTION}")
    if n >= WARN_SKILL_DESCRIPTION:
        print(f"  ! {path.parent.name}: the description is {n} characters, {MAX_SKILL_DESCRIPTION - n} from the upload's limit")
    q = '"' + desc.replace("\\", "\\\\").replace('"', '\\"') + '"'
    head = ["---", f"name: {name}", f"description: {q}"]
    if version:
        # single-quoted, as the Claude app writes it back on install (W's F-1, 2026-10-18: `version: 3.1.4` came back
        # `version: '3.1.4'` in all 12 skills, and the plugin's byte-exact manifest failed on a correct install). The
        # installed bytes are then the sealed ones. A quote inside is doubled, YAML's own escape.
        head.append("version: '" + version.replace("'", "''") + "'")
    return "\n".join([*head, "---", ""]) + body


def _skeleton(slug: str, kind: str, text: bool = False) -> str:
    """An empty memory file in a body. A text-only package goes to a stranger's room, where there is no pot: the kin's memory
    lives only in a folder the person gives them (Bonsai's gap 2 in zensai-san 3.0.0.1, 2026-10-26).
    Every skeleton carries a derived id and the dates, whatever the form (2.25.1): a full body's skeletons once carried none,
    and the first package committed into another garden (2026-12-22) met the garden's id gate with two
    files that had a header and no id. One id per kin and file, the same in both forms: the id names that kin's memory index."""
    title = {"working-state.md": "working state", "MEMORY.md": "memory index"}[kind]
    where = "only in a folder the person gives, never in this package" if text else "in pot"
    return (
        "---\n"
        f"id: {derived_id(slug, 'memory/' + kind)}\n"
        f"title: \"{slug} — {title} (empty in the shintai; the memory lives {where})\"\n"
        f"type: {'working-state' if kind == 'working-state.md' else 'memory-index'}\n"
        f"tended-by: {slug}\n"
        f"created: {GENERATED_DATES[0]}\nupdated: {GENERATED_DATES[1]}\n"
        "---\n"
    )


_TRACKED: dict[Path, set[str]] = {}
LEFT_OUT: list[str] = []
# This checkout's files that its release leaves out (relative to it), read once by main() from --leave-out before
# anything is staged (WHAT A RELEASE LEAVES OUT, above). Empty in a release checkout, and when main() has not run.
LEAVE_OUT: set[str] = set()
LEAVE_OUT_LIST: Path | None = None
LIST_LEFT_OUT: list[str] = []
# Tasai's hard requirement, 2026-09-24: anything key-shaped reaching an archive is refused outright,
# tracked or not — *.key, private*, *.pem, *.p12/*.pfx, and any file holding a PEM private-key block.
KEY_NAME = re.compile(r"\.key$|^private|private[-_.]?key|chain[-_]code|\.pem$|\.p12$|\.pfx$", re.I)
KEY_BLOCK = re.compile(rb"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----")


def _git_top(p: Path) -> Path:
    top = _repo_top(p)
    if not (top / ".git").exists():
        raise Refused(f"{p} is not in a git checkout — the stamp could not name its source")
    return top


def _head_bytes(p: Path) -> bytes | None:
    """The bytes git holds for `p` at HEAD, or None where HEAD holds none (a file not yet committed, or never). What a
    publisher serves is what was committed and pushed, not what the working copy says (2.22.1, Mori-shin's S2)."""
    p = p.resolve()
    near = p
    while not near.exists() and near != near.parent:  # a file in a folder the source does not have (2.24.0): ask from the nearest folder that is
        near = near.parent
    top = _git_top(near)
    r = subprocess.run(["git", "-C", str(top), "cat-file", "blob", f"HEAD:{os.path.relpath(p, top)}"], capture_output=True)
    return r.stdout if r.returncode == 0 else None


def _tracked(p: Path) -> bool:
    """Only what git tracks ships: the stamp names a commit, and an untracked or ignored file
    (a private key kept beside a skill, say) is not in it. Asked of `git ls-files`, never of the
    directory: nothing untracked is even listed, let alone opened."""
    p = p.resolve()
    top = _git_top(p)
    if top not in _TRACKED:
        out = subprocess.run(["git", "-C", str(top), "ls-files", "-z"], capture_output=True, text=True).stdout
        _TRACKED[top] = {x for x in out.split("\0") if x}
    return os.path.relpath(p, top) in _TRACKED[top]


_SHALLOW = None


def _shallow(text):
    """A paper this program did not write: its value, or a ValueError when it is no JSON or nested past 64 levels (key_ledger.py, `shallow`)."""
    global _SHALLOW
    if _SHALLOW is None:
        import importlib.util

        spec = importlib.util.spec_from_file_location("garden_key_ledger", Path(__file__).resolve().parents[2] / "bonsai-garden-keys" / "lib" / "key_ledger.py")
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        _SHALLOW = mod.shallow
    return _SHALLOW(text)


def is_release(root: Path) -> bool:
    """A release checkout: it carries a release manifest at its root (`<NAME>-MANIFEST.json`, RELEASE_MANIFEST_FORMAT)."""
    for m in root.glob("*-MANIFEST.json"):
        try:
            if _shallow(m.read_text(encoding="utf-8")).get("format") == RELEASE_MANIFEST_FORMAT:
                return True
        except (OSError, ValueError, AttributeError):
            continue
    return False


def load_leave_out(named: Path | None) -> str:
    """Read, once, the files of this checkout its release leaves out: the plain list --leave-out names. Returns the line
    the build prints. A release checkout needs none; any other checkout without one is refused, and a list that cannot
    answer refuses the build: a build never runs as though the list said nothing (fail, don't fall back)."""
    global LEAVE_OUT, LEAVE_OUT_LIST
    if named is None:
        if is_release(CORE):
            LEAVE_OUT = set()
            return "  leave-out: none (a release checkout: what its release leaves out is not in it)"
        raise SystemExit(
            f"package.py: this checkout ({CORE}) names no leave-out list and carries no release manifest at its root, "
            "so nothing can say what its release leaves out; refusing to build: name the list with --leave-out <file>"
        )
    try:
        lines = named.read_text(encoding="utf-8").splitlines()
    except (OSError, UnicodeDecodeError) as e:
        raise SystemExit(f"package.py: the leave-out list {named} cannot be read ({e}); refusing to build") from None
    entries = [x.strip() for x in lines if x.strip() and not x.strip().startswith("#")]
    if not entries:
        raise SystemExit(
            f"package.py: the leave-out list {named} names no file: an empty list is likelier a step that failed than "
            "a release that leaves nothing out; refusing to build"
        )
    tracked = subprocess.run(["git", "-C", str(CORE), "ls-files", "-z"], capture_output=True, text=True).stdout
    tracked_set = {x for x in tracked.split("\0") if x}
    for e in entries:
        pe = Path(e)
        if pe.is_absolute() or ".." in pe.parts or e.startswith("~"):
            raise SystemExit(f"package.py: the leave-out list {named}: {e!r} is not a path inside this checkout; refusing")
        if pe.as_posix() not in tracked_set:
            raise SystemExit(
                f"package.py: the leave-out list {named}: {e!r} is a file this checkout ({CORE}) does not track: a list "
                "made for another tree or another commit; refusing to build"
            )
    LEAVE_OUT = {Path(e).as_posix() for e in entries}
    LEAVE_OUT_LIST = named
    return f"  leave-out: {len(LEAVE_OUT)} file(s) of this checkout ({named})"


def _left_out(p: Path) -> bool:
    """A file of this checkout that the leave-out list names."""
    if not LEAVE_OUT:
        return False
    rel = os.path.relpath(p.resolve(), CORE)
    return not rel.startswith("..") and Path(rel).as_posix() in LEAVE_OUT


def _tracked_under(src: Path) -> list[Path]:
    """Every tracked file under `src`, from git's index — the only enumeration the builder uses. A file the leave-out
    list names is left out here, and named per package (WHAT A RELEASE LEAVES OUT)."""
    src = src.resolve()
    top = _git_top(src)
    rel = os.path.relpath(src, top)
    out = subprocess.run(["git", "-C", str(top), "ls-files", "-z", "--", rel], capture_output=True, text=True).stdout
    files = [top / x for x in out.split("\0") if x]
    other = subprocess.run(
        ["git", "-C", str(top), "ls-files", "-z", "--others", "--", rel], capture_output=True, text=True
    ).stdout
    LEFT_OUT.extend(str(top / x) for x in other.split("\0") if x)
    kept = []
    for f in sorted(f for f in files if f.is_file()):
        if _left_out(f):
            if str(f) not in LIST_LEFT_OUT:
                LIST_LEFT_OUT.append(str(f))
            continue
        kept.append(f)
    return kept


# staged path → the tracked file it was copied from. A v2 seal names its file's address
# (`target`, inside its signed payload), so a seal copied into a package does not hold at
# the package address — by design. The shipped-seal check verifies each copied seal at its
# SOURCE, where it was made, and that the staged bytes are the source's.
SOURCE_OF: dict[str, Path] = {}


def _cp(src: Path, dst: Path) -> bool:
    if not _tracked(src):
        if str(src) not in LEFT_OUT:
            LEFT_OUT.append(str(src))
        return False
    if _left_out(src):  # a tree copy never gets here (_tracked_under leaves it out): this source was named
        raise Refused(
            f"{os.path.relpath(src, CORE)}: the leave-out list leaves it out ({LEAVE_OUT_LIST}), so no package carries "
            "it; name it in no package, or take it off the release's list"
        )
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, dst)
    SOURCE_OF[str(dst.resolve())] = src
    return True


_SIG = ".bonsaisig"


def _cp_sealed(src: Path, dst: Path) -> bool:
    """_cp, and the file's own seal beside it when it has one: a file the builder names by itself (an identity file, an
    initial memory file) travels with its seal, as a tree copy's do (Bonsai's gap 3 in zensai-san 3.0.0.1, 2026-10-26:
    the attestation shipped without the parent's seal). The seal is checked with every other shipped seal."""
    if not _cp(src, dst):
        return False
    side = _sidecar_of(src)
    if side is not None:
        _cp(side, dst.parent / side.name)
    return True


# ── where a sidecar lives (the dot-prefixed sidecar change: phase 1a read both names; phase 3 names the old one) ───────
# `X.bonsaisig` (the name until 2026-10-05) or `.X.bonsaisig` (hidden; the Aruji, 2026-10-05). Both
# present is refused, never preferred. This is core's Python copy of the rule the garden's sign.py and
# sidecar-format.mjs (core, Node) hold: a checkout of core alone must build, so it cannot import
# a sign.py it does not carry, and the Node finder is not called once per file. Named in the spec as the third
# finder until the sign.py retirement retires sign.py.

# Phase 3 (the Aruji, 2026-10-05: "proceed with phase 3 after the site lands"): the old name is read
# and named `retired-sidecar-name`, never silently. Whether a package may carry it is core's
# skills/bonsai-garden-sign/seal-policy.json "sidecar-name", read the way "v1" is: warn ships it with
# a printed warning, refuse refuses the package. Missing or unreadable reads as refuse.
RETIRED_SIDECAR_NAME = "retired-sidecar-name"
SEAL_POLICY_OVERRIDE: Path | None = None  # tests point this at a copy, in process
_WARNED: set[str] = set()


class RetiredSidecarName(Refused):
    """An old-name sidecar under "sidecar-name": "refuse". `.sidecar` is the path found."""

    def __init__(self, msg: str, sidecar: Path):
        super().__init__(msg)
        self.sidecar = sidecar


def _sidecar_name_mode() -> tuple[str, str | None]:
    p = SEAL_POLICY_OVERRIDE or (SIGN_DIR / "seal-policy.json")
    try:
        data = json.loads(Path(p).read_text(encoding="utf-8"))
    except Exception as exc:
        return "refuse", f"seal policy unreadable at {p} ({type(exc).__name__}); sidecar-name refused"
    if isinstance(data, dict) and data.get("sidecar-name") in ("warn", "refuse"):
        return data["sidecar-name"], None
    return "refuse", f"seal policy at {p} names no sidecar-name mode (warn|refuse); sidecar-name refused"


def _retired_name(target: Path, old: Path) -> None:
    """The verdict on an old-name sidecar `old` of `target`: warn prints the fix (once per sidecar)
    and returns; refuse raises RetiredSidecarName with the same fix."""
    hid = target.parent / ("." + target.name + _SIG)
    fix = (
        f"[{RETIRED_SIDECAR_NAME}] the seal sits at the retired sidecar name {old.name}; a sidecar is now "
        f"{hid.name}, hidden, beside its file. Fix: git mv {old} {hid}, or re-seal (the "
        f"writers move it)"
    )  # core's words: seal-v2.mjs retiredSidecarNameReason
    mode, why = _sidecar_name_mode()
    if mode != "warn":
        raise RetiredSidecarName(fix + (f" ({why})" if why else ""), old)
    key = str(Path(old).resolve())
    if key not in _WARNED:
        _WARNED.add(key)
        print(f"  WARN  {fix}", file=sys.stderr)


def _sidecar_of(path: Path) -> Path | None:
    old, hid = path.parent / (path.name + _SIG), path.parent / ("." + path.name + _SIG)
    if old.is_file() and hid.is_file():
        raise Refused(f"{path}: two sidecars ({old.name} and {hid.name}) — keep one, remove the other")
    if hid.is_file():
        return hid
    if old.is_file():
        _retired_name(path, old)  # warn: carried, with the fix printed; refuse: raised
        return old
    return None


def _target_of(sidecar: Path) -> Path | None:
    """`X.bonsaisig` → X; `.X.bonsaisig` → X, exactly one dot off (`..gitignore.bonsaisig` →
    `.gitignore`). A dotted stem is ambiguous in the transition: the file that exists wins; both
    existing is refused."""
    name = sidecar.name
    if not name.endswith(_SIG) or name == _SIG:
        return None
    stem = name[: -len(_SIG)]
    if not stem.startswith(".") or stem == ".":
        return sidecar.parent / stem
    as_old, as_hid = sidecar.parent / stem, sidecar.parent / stem[1:]
    if as_old.is_file() and as_hid.is_file():
        raise Refused(
            f"{sidecar}: both {as_old.name} and {as_hid.name} exist beside it — which one it seals "
            f"cannot be told by name"
        )
    return as_old if as_old.is_file() else as_hid


def _sidecar_names(name: str) -> tuple[str, str]:
    return name + _SIG, "." + name + _SIG


def _names_of(name: str) -> set[str]:
    """The name, and for a sidecar the name(s) of the file it may seal: its stem, and a hidden
    sidecar's stem read both ways (`..DS_Store` → `.DS_Store`; `.x.mjs` → `x.mjs`). So a rule that
    leaves a file out leaves its seal out with it, under either name."""
    names = {name}
    if name.endswith(_SIG):
        stem = name[: -len(_SIG)]
        names |= {stem} | ({stem[1:]} if stem.startswith(".") and len(stem) > 1 else set())
    return names


def _excluded(top_name: str, exclude: list[str]) -> bool:
    """A list entry's `exclude` patterns leave a top-level file out, and its sidecar with it: until
    core's phase-2 rename `test-x.mjs.bonsaisig` matched `test-*` by its prefix, but
    `.test-x.mjs.bonsaisig` does not, and shipped as an orphaned seal (the core plugin, 2026-10-05)."""
    import fnmatch

    return any(fnmatch.fnmatch(n, x) for n in _names_of(top_name) for x in exclude)


def _skipped(rel: Path) -> bool:
    """A path the builder never ships. A skipped file's sidecar is skipped with it: x.json.bak stays
    home, so x.json.bak.bonsaisig must too, or it ships as an orphaned seal and the package is
    refused (bonsai-garden-mark, 2026-09-27; the same class as the assets fix for Trime, 09-26).
    A hidden sidecar's stem is read both ways (`..DS_Store` and `.DS_Store`)."""
    parts = list(rel.parts)
    names = _names_of(parts[-1])
    return any(part in SKIP_NAMES or part.endswith(SKIP_SUFFIX) for part in parts[:-1]) or any(
        n in SKIP_NAMES or n.endswith(SKIP_SUFFIX) for n in names
    )


def _copytree(src: Path, dst: Path) -> None:
    for f in _tracked_under(src):
        rel = f.relative_to(src.resolve())
        if _skipped(rel):
            continue
        _cp(f, dst / rel)


def _tracked_glob(d: Path, pattern: str = "*") -> list[Path]:
    """Tracked files directly in `d` matching `pattern` — from git's index, not the directory."""
    import fnmatch

    if not d.is_dir():
        return []
    d = d.resolve()
    return [f for f in _tracked_under(d) if f.parent == d and fnmatch.fnmatch(f.name, pattern)]


def _asset_files(adir: Path, slim: bool) -> list[Path]:
    if not adir.is_dir():
        return []
    # a skipped medium's sidecar is skipped with it: intro.wav stays home, so intro.wav.bonsaisig
    # must too, or it ships as an orphaned seal and the package is refused (Trime, 2026-09-26)
    out = sorted(
        f
        for f in _tracked_glob(adir)
        if Path(f.name.removesuffix(".bonsaisig")).suffix.lower() not in ASSET_SKIP_SUFFIX
        and not f.name.endswith(".bak")
        and f.name not in (".DS_Store", "mark.svg")
    )
    return [f for f in out if f.name in SLIM_ASSETS] if slim else out


# ── the list ───────────────────────────────────────────────────────────────────────────────


class PackageList:
    def __init__(self, path: Path):
        self.path = path.resolve()
        try:
            self.data = json.loads(self.path.read_text(encoding="utf-8"))
        except Exception as e:
            raise SystemExit(f"cannot read the package list {path}: {e}") from e
        base = self.path.parent
        self.roots = {k: (base / v).resolve() for k, v in (self.data.get("roots") or {}).items()}
        for k, v in self.roots.items():
            if not v.is_dir():
                raise SystemExit(f"package list: root {k!r} is {v}, which is not a directory")
        self._fps: dict[str, set[str]] | None = None
        self.salts_file: Path | None = None  # the core-alone build's --salts; a list names its own
        self.unsealed = False  # only the core-alone build with no key named; a list always seals

    @classmethod
    def core_alone(cls, salts: Path | None) -> PackageList:
        """No list: core's own plugin, from the checkout this script sits in. The checkout is the root `core` and its
        registry the only one; the config is assets/core-plugin.json. With no --salts the build is UNSEALED, said."""
        self = cls.__new__(cls)
        self.path = CORE_PLUGIN_CONFIG
        rel = CORE_PLUGIN_CONFIG.relative_to(CORE).as_posix()
        self.data = {
            "roots": {"core": str(CORE)},
            "registries": ["core"],
            "out": "core:.build",
            "packages": [{"kind": "plugin", "config": f"core:{rel}"}],
        }
        self.roots = {"core": CORE}
        self._fps = None
        self.salts_file = salts.resolve() if salts else None
        if self.salts_file is not None and not self.salts_file.is_file():
            raise SystemExit(f"--salts {salts}: not a file")
        self.unsealed = salts is None
        return self

    def ref(self, s: str) -> Path:
        """'<root>:<relpath>' → an absolute path."""
        if ":" not in s:
            raise SystemExit(f"package list: {s!r} names no root (write it as <root>:<path>)")
        r, rel = s.split(":", 1)
        if r not in self.roots:
            raise SystemExit(f"package list: unknown root {r!r} in {s!r}")
        return self.roots[r] / rel

    def registry(self, root: str) -> list[dict]:
        p = self.roots[root] / "agents" / "registry.json"
        if not p.is_file():
            raise Refused(f"root {root!r} has no agents/registry.json")
        reg = json.loads(p.read_text(encoding="utf-8"))["agents"]
        return list(reg.values()) if isinstance(reg, dict) else reg

    def fingerprints(self) -> dict[str, set[str]]:
        """signer → every fingerprint any named registry records for it. Two different ones for
        one signer are refused where they are used."""
        if self._fps is None:
            fps: dict[str, set[str]] = {}
            for r in self.data.get("registries") or list(self.roots):
                p = self.roots[r] / "agents" / "registry.json"
                if not p.is_file():
                    continue
                reg = json.loads(p.read_text(encoding="utf-8"))["agents"]
                for a in reg.values() if isinstance(reg, dict) else reg:
                    if a.get("slug") and a.get("fingerprint"):
                        fps.setdefault(a["slug"], set()).add(a["fingerprint"])
            self._fps = fps
        return self._fps

    def salt(self, slug: str) -> str:
        if self.unsealed:  # an unsealed build seals nothing; asking for a salt here is a builder bug, never a fallback
            raise Refused(f"an unsealed local build asked for {slug!r}'s salt: it seals nothing")
        spec = self.data.get("signing-salts")
        if self.salts_file is not None:
            spec, data = str(self.salts_file), json.loads(self.salts_file.read_text(encoding="utf-8"))
        elif not spec:
            raise Refused("the package list names no signing-salts file")
        else:
            data = json.loads(self.ref(spec).read_text(encoding="utf-8"))
        a = (data.get("agents") or {}).get(slug) or {}
        s = a.get("signing_salt")
        if not s:
            raise Refused(f"no locked signing salt for {slug!r} in {spec} — cannot seal as the owner")
        return s

    def lock_strings(self) -> list[bytes]:
        """The salt strings of this build's pot lock, when that lock is KEYED (`mark_digest` at the top, keys spec 6.7): there
        a string carries an entity's name in romaji and nothing hides it but the garden's secret, so none may reach a package
        (K15). An open lock's strings are published (they draw the marks everyone sees), so they are not searched. Never
        raises: a lock that cannot be read leaves only the shape scan, which needs no lock."""
        try:
            if self.salts_file is not None:
                data = json.loads(self.salts_file.read_text(encoding="utf-8"))
            elif self.data.get("signing-salts"):
                data = json.loads(self.ref(self.data["signing-salts"]).read_text(encoding="utf-8"))
            else:
                return []
        except Exception:
            return []
        if not (isinstance(data, dict) and isinstance(data.get("mark_digest"), str)):
            return []
        out: list[bytes] = []

        def walk(x: object) -> None:
            if isinstance(x, str):
                if "#" in x and len(x) >= 4:
                    out.append(x.encode("utf-8"))
            elif isinstance(x, dict):
                for v in x.values():
                    walk(v)
            elif isinstance(x, list):
                for v in x:
                    walk(v)

        walk(data)
        return sorted(set(out))

    def roll(self, name: str, root: str) -> list[str]:
        """The slugs a roll names: its pattern picks each member's key out of the document; the
        key is joined to the root's registry. Every member must resolve — never skipped."""
        spec = (self.data.get("rolls") or {}).get(name)
        if not spec:
            raise Refused(f"the list names no roll {name!r}")
        f = self.ref(spec["file"])
        if not f.is_file():
            raise Refused(f"roll {name!r}: {spec['file']} is not there ({f})")
        text = f.read_text(encoding="utf-8")
        keys = re.findall(spec["member"], text)
        if not keys:
            raise Refused(f"roll {name!r}: the pattern found no member in {spec['file']}")
        by = {a.get(spec.get("registry-key", "fp8")): a for a in self.registry(root)}
        out = []
        for k in keys:
            a = by.get(k)
            if a is None:
                raise Refused(f"roll {name!r}: member {k} has no entry in {root}'s registry")
            out.append(a["slug"])
        return out


# ── seals ──────────────────────────────────────────────────────────────────────────────────


# The signing gate's test mode reaches the sealer: a throwaway master salt and the gate named beside it, both or
# neither (2026-10-18, so the builder's own suite runs whole in a seat with no custody). The sealer honours the gate
# path only beside a test salt; without the pair, every seal goes to the gate the gardener trusted, as before.
GATE_TEST_MODE = ("BONSAI_GATE_TEST_MASTER_SALT", "BONSAI_GATE_BIN")


def _node(
    args: list[str], env_root: Path | None, cwd: Path | None = None, extra_env: dict[str, str] | None = None
) -> tuple[int, str]:
    env = {k: v for k, v in os.environ.items() if not k.startswith("BONSAI_")}
    if extra_env:
        env.update(extra_env)
    if all(os.environ.get(k) for k in GATE_TEST_MODE):
        env.update({k: os.environ[k] for k in GATE_TEST_MODE})
    if env_root is not None:
        env["BONSAI_GARDEN"] = str(env_root)
    if shutil.which("node") is None:
        return 127, "node not found"
    r = subprocess.run(
        ["node", *args], capture_output=True, text=True, env=env, timeout=120, cwd=str(cwd) if cwd else None
    )
    return r.returncode, (r.stdout + r.stderr).strip()


def identity_home(pl: PackageList | None, slug: str, prefer: Path) -> Path | None:
    """The root whose identity bundle holds `slug`'s public key (2.24.8). Signer and newborn can live in different
    repositories, and the Node verifier reads a signer's key from the one root given. So a seal is asked of the signer's
    own home: `prefer` (the unit's root) when the identity is there, else the first registry the list names whose row for
    `slug` places a `<path>/identity/<slug>-public-key.bin`. The registry decides where; no key is copied, linked or
    guessed. None when no named registry places a key: the verifier is then asked at `prefer` and refuses
    `unknown-signer`, which is the true answer. With no list (a gate asked by the garden alone) the one other root is the
    core checkout this builder sits in."""

    def holds(root: Path) -> bool:
        reg = root / "agents" / "registry.json"
        if not reg.is_file():
            return False
        try:
            data = json.loads(reg.read_text(encoding="utf-8"))["agents"]
        except Exception:
            return False
        row = next((a for a in (data.values() if isinstance(data, dict) else data) if a.get("slug") == slug), None)
        rel = row.get("path") if row else None
        if not isinstance(rel, str) or not rel or Path(rel).is_absolute() or ".." in Path(rel).parts:
            rel = f"agents/{slug}"
        return (root / rel / "identity" / f"{slug}-public-key.bin").is_file()

    if holds(prefer):
        return prefer
    others = [pl.roots[r] for r in (pl.data.get("registries") or list(pl.roots)) if r in pl.roots] if pl else [CORE]
    return next((o for o in others if holds(o)), None)


def key_home_env(stage: Path, keys: str, root: Path | None, pl: PackageList | None = None) -> dict[str, str]:
    """`BONSAI_KEY_HOME` for the package's own check (2.24.8): when the manifest's signer (the custodian of a newborn's,
    else the owner) keeps its identity in another root than the roster's `root`, the root that holds it; else nothing, and
    the check reads the key from $BONSAI_GARDEN as it always did."""
    if keys != "garden" or root is None:
        return {}
    try:
        m = json.loads((stage / "MANIFEST.json").read_text(encoding="utf-8"))
    except Exception:
        return {}
    signer = m.get("custodian") or m.get("owner")
    home = identity_home(pl, signer, root) if isinstance(signer, str) else None
    return {"BONSAI_KEY_HOME": str(home)} if home and home.resolve() != root.resolve() else {}


def verify_seal(
    path: Path, form: str, keys: str, root: Path, pl: PackageList, owner: str | None = None, who: str = "owner"
) -> str:
    """Core's verifier, then the registry: 'ok' or the reason. `form` is 'sidecar' or 'embedded'.
    In garden mode the signer's key comes from the signer's own home (`identity_home`: `root` when its identity is
    there, else the registry root that places it, 2.24.8); in published mode the site answers. `who` names what `owner`
    is to the file in the refusal: the owner, or a newborn's guardian (Mori-shin's nit of 2026-10-27)."""
    verb = "verify-sidecar" if form == "sidecar" else "verify"
    home = root
    if keys == "garden" and form == "sidecar":
        side = _sidecar_of(path)
        try:
            signer = json.loads(side.read_text(encoding="utf-8")).get("signer") if side else None
        except Exception:
            signer = None
        if isinstance(signer, str) and re.fullmatch(r"[a-z0-9][a-z0-9-]*", signer):
            home = identity_home(pl, signer, root) or root
    rc, out = _node([str(SIGN_CLI), verb, "--file", str(path), "--keys", keys], home if keys == "garden" else None)
    first = out.splitlines()[0] if out else "no output"
    if rc != 0 or not first.startswith("ok"):
        return " ".join(first.split())
    signer = re.search(r"^\s*signer:\s*(\S+)", out, re.M)
    fp = re.search(r"^\s*fingerprint:\s*([0-9a-f]+)", out, re.M)
    signer, fp = (signer.group(1) if signer else ""), (fp.group(1) if fp else "")
    if owner is not None and signer != owner:
        return f"sealed by {signer!r}, not the {who} {owner!r}"
    known = pl.fingerprints().get(signer)
    if known is not None:
        if len(known) > 1:
            return f"the list's registries disagree on {signer}'s key ({', '.join(sorted(known))})"
        if fp not in known:
            return (
                f"verifies only under {fp[:8]}, a key the registry does not name for {signer} "
                f"(it names {next(iter(known))[:8]}) — a retired key still on disk is not a pass"
            )
    elif keys == "garden":
        return f"{signer} is in no registry the list names; garden keys cannot vouch for that seal"
    return "ok"


def seal_as_owner(
    path: Path,
    owner: str,
    pl: PackageList,
    sign_root: Path,
    target: str,
    keys: str,
    verify_root: Path,
    role: str = "owner",
) -> str:
    """Seal v2 with the owner's own key, as owner (core's sign-sidecar, HKDF), then watch it
    verify as the owner. The seal's `target` is the path inside the package: the stage carries
    agents/registry.json at its root, and a seal root is found by that marker, so the target is
    right wherever the package is unpacked. It is signed, so it is never rewritten after sealing
    (the v1 builder rewrote it — possible only because v1 left it unsigned). `role` custodian: a newborn's first
    package, sealed by its guardian (`owner` is then the guardian), never in the kin's name."""
    rc, out = _node(
        [
            str(SIGN_CLI),
            "sign-sidecar",
            "--agent-salt",
            pl.salt(owner),
            "--file",
            str(path),
            "--as",
            owner,
            "--role",
            role,
        ],
        sign_root,
    )
    if rc != 0:
        raise Refused(f"sealing {path.name} as {owner} failed: {' '.join(out.split())[:300]}")
    side = _sidecar_of(path)
    if side is None:
        raise Refused(f"{target}: sealing as {owner} wrote no sidecar beside {path.name}")
    data = json.loads(side.read_text())
    want = target.split("/", 1)[1] if "/" in target else target
    if data.get("format") != "bonsaisig/2" or data.get("target") != want or data.get("role") != role:
        raise Refused(
            f"{target}: the seal is not a v2 {role} seal at {want!r} "
            f"({data.get('format')}, target {data.get('target')!r}, role {data.get('role')!r})"
        )
    v = verify_seal(path, "sidecar", keys, verify_root, pl, owner=owner)
    if v != "ok":
        raise Refused(f"{target}: the {role}'s seal does not verify ({v})")
    return data["fingerprint"]


# ── one skill folder: the logic every kind shares ──────────────────────────────────────────


class Unit:
    """One skill folder inside a package: a kin vessel or a standalone skill."""

    def __init__(self, name: str, owner: str, src: Path, root_name: str, root: Path, kind: str, spec: dict):
        self.name, self.owner, self.src = name, owner, src
        self.root_name, self.root, self.kind, self.spec = root_name, root, kind, spec


def _shared_bodies(pl: PackageList, root: str, slug: str) -> list[tuple[str, Path]]:
    """Nested bodies that share this vessel (registry `shintai: shared:<slug>`). Lifted."""
    out = []
    for a in pl.registry(root):
        if a.get("shintai") == f"shared:{slug}" and a.get("path", "").startswith(f"agents/{slug}/"):
            out.append((a["slug"], pl.roots[root] / a["path"]))
    return out


def _copy_body_part(src: Path, dst: Path, slug: str) -> None:
    """A nested body: top-level .md, references/, small assets, public identity. Lifted."""
    dst.mkdir(parents=True)
    for f in _tracked_glob(src, "*.md") + _tracked_glob(src, "*.md.bonsaisig"):
        _cp(f, dst / f.name)
    if (src / "references").is_dir():
        _copytree(src / "references", dst / "references")
    for f in _asset_files(src / "assets", False):
        _cp(f, dst / "assets" / f.name)
    ident = src / "identity"
    if ident.is_dir():
        keep = [ident / n.format(slug=slug) for n in IDENTITY_KEEP] + _tracked_glob(ident, IDENTITY_KEEP_GLOB)
        for f in keep:
            if f.is_file():
                _cp_sealed(f, dst / "identity" / f.name)


def resolve_body(pl: PackageList, root: str, slug: str, spec: dict) -> Unit:
    for a in pl.registry(root):
        if a.get("slug") == slug:
            break
    else:
        raise Refused(f"{slug}: not in {root}'s registry — the list names a kin whose vessel cannot be found")
    if str(a.get("shintai", "")).startswith("shared:"):
        raise Refused(f"{slug}: their vessel is shared ({a['shintai']}); it travels inside that archive")
    # `body` (<root>:<path>): where the vessel lives when it is not at the roster's path in the roster's repo (zensai-san's
    # body lives in his own repository, 2026-10-26); the roster still names the kin and the key. Never looked for elsewhere.
    src = pl.ref(spec["body"]) if spec.get("body") else pl.roots[root] / (a.get("path") or f"agents/{slug}")
    if not (src / "SKILL.md").is_file():
        raise Refused(f"{slug}: no vessel at {src} (no SKILL.md) — refused, never skipped")
    return Unit(slug, slug, src, root, pl.roots[root], "body", spec)


def resolve_skill(pl: PackageList, ref: str, spec: dict) -> Unit:
    src = pl.ref(ref)
    root_name = ref.split(":", 1)[0]
    if not (src / "SKILL.md").is_file():
        raise Refused(f"{ref}: no SKILL.md — refused, never skipped")
    ident = src / "references" / "identity.md"
    if not ident.is_file():
        raise Refused(f"{ref}: no references/identity.md — the skill names no owner")
    m = re.search(r"^tended-by:\s*\"?([\w-]+)", ident.read_text(encoding="utf-8"), re.M)
    if not m:
        raise Refused(f"{ref}: identity.md names no tended-by")
    fm = FM_RE.match((src / "SKILL.md").read_text(encoding="utf-8"))
    nm = re.search(r"^name:\s*\"?([\w.-]+)", fm.group(1) if fm else "", re.M)
    if not nm:
        raise Refused(f"{ref}: SKILL.md has no name")
    return Unit(nm.group(1), m.group(1), src, root_name, pl.roots[root_name], "skill", spec)


def _include_pairs(spec: dict) -> list:
    """(dest, ref) for every `include` entry. A destination may name several refs (a list), so one directory can be
    built from a few globs without shipping the sources and notes beside it."""
    out = []
    for dest, ref in (spec.get("include") or {}).items():
        for r in ref if isinstance(ref, list) else [ref]:
            out.append((dest, r))
    return out


def _shipped_paths(u: Unit, pl: PackageList) -> list[str]:
    inc = []
    for _dest, ref in _include_pairs(u.spec):
        p = pl.ref(ref)
        inc.append(str(p.parent if "*" in p.name else p))
    if u.kind == "skill":
        return [str(u.src), *inc]
    paths = [
        str(u.src / p)
        for p in (
            "SKILL.md",
            "SKILL.md.bonsaisig",
            ".SKILL.md.bonsaisig",
            "references",
            "patterns.md",
            "channel.yaml",
            "assets",
            "identity",
            "scripts",
            "memory/initial",
        )
    ]
    paths += [str(sub) for _s, sub in _shared_bodies(pl, u.root_name, u.name)]
    for m in u.spec.get("initial-memory", []):
        paths.append(str(u.src / m))
    return paths + inc


def _dirty(u: Unit, pl: PackageList) -> str:
    """Uncommitted changes in anything that ships, in whichever repo it sits."""
    out = []
    for p in _shipped_paths(u, pl):
        if Path(p).exists():
            top = _repo_top(Path(p))
            r = _git(top, "status", "--porcelain", "--", os.path.relpath(p, top))
            if r:
                out.append(r)
    return "\n".join(out)


def _hold_version_line(u: Unit, stage: Path, when: str) -> None:
    """The version lock, on the stage exactly as it is installed (stamped): a body carrying two versions is refused
    here, never shipped (W, 2026-10-16: three numbers in one shipped body). Since 2.21.0 (the gardener, 2026-10-28:
    Zensai-san 3.0.11.1 said 3.0.10 in about-me's `## Version` footer and 3.0.11 everywhere else, and he believed he
    had run 3.0.10.1: "This version mismatch is a no-go") the lock is every version the package presents as its own,
    the stamp, MANIFEST.json, the `## Version` entries, the changelog's newest entry and every `version:` in the body,
    on a kin body and a standalone skill alike; run before sealing, and again once the manifest is written. One
    implementation, check-shintai-conformance.py's version_lock_problems: the same check a seat runs at entry."""
    lock = GATE_MOD.version_lock_problems(stage)
    if lock:
        raise Refused(f"{u.name}: the version lock is broken {when} — " + "; ".join(lock))


def stage_unit(u: Unit, stage: Path, pl: PackageList, keys: str, review: bool, counter: Path) -> dict:
    """Stage one skill folder, stamp it, carry the check, seal it. Returns its summary."""
    if stage.exists():
        shutil.rmtree(stage)
    stage.mkdir(parents=True)
    src = u.src
    dirty = _dirty(u, pl)
    if dirty and not review:
        raise Refused(
            f"{u.name}: uncommitted changes in what ships — the stamp would name a source "
            f"it was not packaged from; commit first (or --review for the owner's look):\n{dirty}"
        )

    text = text_only(u)
    list_keys: list[str] | None = None  # the fingerprints of the garden's key list a body's package carries (0.9.4, B10-66)
    shipped = key_mode(u) == "shipped"
    refuse_withdrawn(u)
    repo = card_repo(u)
    if text and pl.unsealed:
        raise Refused(f"{u.name}: a text-only package is checked against its owner's key, and an unsealed build has none")
    nb = newborn_custodian(u, pl)  # the guardian who seals a newborn's first body and package, as custodian; else None
    sealer, seal_role = (nb, "custodian") if nb else (u.owner, "owner")

    # the source SKILL.md: sealed by its owner, with the integrity line first (a text-only package's own line; a newborn
    # build's own line, naming guardian-ok, and never the other way round: an owner build's line never names it)
    repo_skill = (src / "SKILL.md").read_text(encoding="utf-8")
    want_line = NEWBORN_INTEGRITY_LINE if (nb and not text) else TEXT_INTEGRITY_LINE if text else INTEGRITY_LINE
    if text and shipped:  # 2.23.0: a package that carries its own key opens with the line that names no download
        want_line = TEXT_INTEGRITY_LINE_SHIPPED
    first = first_body_line(repo_skill)
    if first != want_line:
        if first == NEWBORN_INTEGRITY_LINE and not nb:
            raise Refused(
                f"{u.name}: SKILL.md opens with the newborn's integrity line, and this is an owner build (the list names no "
                f"`newborn`): `package.py --write-integrity-line {src / 'SKILL.md'}` writes the plain line back, then the "
                f"owner ({u.owner}) re-seals as owner"
            )
        which = "newborn " if (nb and not text) else "text-only " if text else ""
        flag = " --newborn" if (nb and not text) else " --text-only --key shipped" if (text and shipped) else " --text-only" if text else ""
        who = f"the guardian ({nb}) re-seals as custodian" if nb else f"the owner ({u.owner}) reviews and re-seals"
        raise Refused(
            f"{u.name}: SKILL.md's first body line is not the {which}integrity line — "
            f"`package.py --write-integrity-line {src / 'SKILL.md'}{flag}`, then {who}"
        )
    side = _sidecar_of(src / "SKILL.md")
    if side is None:
        raise Refused(f"{u.name}: SKILL.md.bonsaisig missing — the source is not sealed by its {seal_role}")
    v = verify_seal(src / "SKILL.md", "sidecar", keys, u.root, pl, owner=sealer, who="guardian" if nb else "owner")
    if v == "ok" and json.loads(side.read_text(encoding="utf-8")).get("role") != seal_role:
        v = f"sealed by {sealer}, but not as {seal_role}"
    if v != "ok":
        raise Refused(f"{u.name}: the source SKILL.md seal is refused: {v}")

    if u.kind == "body" and not (src / "references" / "about-me.md").is_file():
        raise Refused(f"{u.name}: no references/about-me.md — the vessel has not crossed to 3.0")
    declared = GATE_MOD._declared_version(src / "SKILL.md") or ""
    vm = re.fullmatch(r"([0-9]+\.[0-9]+\.[0-9]+)(\.[0-9]+)?(-[0-9A-Za-z.-]+)?", declared)
    if not vm:
        raise Refused(
            f"{u.name}: SKILL.md declares no MAJOR.MINOR.PATCH version "
            f"(the gate reads {declared or 'none'!r}) — nothing to stamp"
        )
    version, repo_build, label = vm.group(1), vm.group(2), vm.group(3) or ""
    pending = None  # a body's (counter, name, version, build, body hash), recorded once its package is written
    if u.kind == "body":
        if repo_build:
            raise Refused(
                f"{u.name}: SKILL.md declares a build ({declared}): the owner declares MAJOR.MINOR.PATCH[-label] and the "
                f"builder counts the build, so a changed body can never ship under a used number (the gardener, "
                f"2026-10-24: \"bump up the patch number *every* time we apply a change\")"
            )
        body_sum = _body_source_hash(u, pl)
        n = _peek_body_build(counter, u.name, version, body_sum)
        pending = (counter, u.name, version, n, body_sum)
        build_num = str(n)
    else:
        build_num = repo_build.lstrip(".") if repo_build else str(_next_build(counter, u.name, version))
    top = _repo_top(src)
    head = _git(top, "rev-parse", "--short", "HEAD")
    source = f"{top.name}@{head}" + ("+uncommitted" if dirty else "")
    build_id = f"{version}.{build_num}{label}-{_dt.datetime.now(_dt.timezone.utc).strftime('%Y%m%dT%H%MZ')}"
    body8 = body_hash(repo_skill)[:8]
    tfm = re.match(r"^(---\n.*?\n---\n)(.*)$", translate(src / "SKILL.md", version), re.S)
    stamped = tfm.group(1) + f"{STAMP_PREFIX} {build_id} · body {body8}\n\n" + tfm.group(2)
    if body_hash(stamped) != body_hash(repo_skill):
        raise Refused(f"{u.name}: packaged SKILL.md body differs from the source's")
    if first_body_line(stamped) != want_line:
        raise Refused(f"{u.name}: the stamped SKILL.md lost its integrity line")
    (stage / "SKILL.md").write_text(stamped, encoding="utf-8")

    # the every-kin section names the scripts a coded body runs (the greeting kit, the verifier): a text-only one has none
    every = _every_kin(pl, review) if u.kind == "body" and not text else None
    if text and u.kind == "body" and pl.data.get("every-kin"):
        print(f"  · {u.name}: text-only, so the every-kin section is left out (it names the scripts a coded body runs)")
    bundle = _bundle(pl, u, review) if u.kind == "body" else []
    if text and (src / "scripts").is_dir():
        extra = [
            f.relative_to(src.resolve()).as_posix()
            for f in _tracked_under(src / "scripts")
            if not (shipped and f.relative_to(src.resolve()).as_posix() in (CHECK_SCRIPT, *_sidecar_paths(CHECK_SCRIPT)))
        ]
        if extra:  # 2.24.0: the one script a shipped-key package carries is its check; any other is code a stranger would run
            raise Refused(
                f"{u.name}: a text-only body carries code: {', '.join(extra[:8])} (what it tells a kin to run cannot travel in "
                f"a package that runs nothing but its own check, {CHECK_SCRIPT})"
            )
    travels = False
    if u.kind == "body":
        plan = _passport_plan(u)  # asked before anything is staged; a refusal writes nothing
        travels = bool(plan and plan["travels"])
        _stage_body(u, stage, pl)
        _stage_greeting_kit(u, stage, pl, text)
        if travels:
            _stage_passport_travel(u, stage, plan, text)  # the vouch (home form, coded) or nothing; NEVER the list
        elif not text:
            list_keys = _stage_attestation(u, stage, pl, sealer)
        if every:
            if (stage / every[0]).exists():
                raise Refused(
                    f"{u.name}: the body carries its own {every[0]}; the builder generates it "
                    f"from the garden's fragment — a hand-kept copy is a second master"
                )
            (stage / every[0]).parent.mkdir(parents=True, exist_ok=True)
            (stage / every[0]).write_text(every[1], encoding="utf-8")
        for dest, bsrc in bundle:
            d = stage / dest
            if d.exists():
                own = d.read_bytes()
                if own != bsrc.read_bytes() and not _is_tombstone(own):
                    raise Refused(
                        f"{u.name}: the body's own {dest} is neither the canonical {bsrc.name} nor a "
                        f"tombstone. A stale copy: tombstone it. The body's own document: opt out "
                        f'with "bundle": {{"files": {{"{dest}": null}}}} in its list entry'
                    )
                d.unlink()
            for n in _sidecar_names(d.name):
                (d.parent / n).unlink(missing_ok=True)
            _cp(bsrc, d)
            side = _sidecar_of(bsrc)
            if side is not None:  # the sidecar keeps the name form it has at home
                _cp(side, d.parent / (("." if side.name.startswith(".") else "") + d.name + _SIG))
    else:
        exclude = list(u.spec.get("exclude") or [])
        for f in _tracked_under(src):
            rel = f.relative_to(src.resolve())
            top_name = rel.parts[0]
            if (
                top_name in ("SKILL.md", "SKILL.md.bonsaisig", ".SKILL.md.bonsaisig")
                or _skipped(rel)
                or _excluded(top_name, exclude)
            ):
                continue
            _cp(f, stage / rel)
    for dest, ref in _include_pairs(u.spec):
        p = pl.ref(ref)
        if "*" in p.name:
            hits = sorted(_tracked_glob(p.parent, p.name))
            if not hits:
                raise Refused(f"{u.name}: include {ref} matches nothing")
            (stage / dest).mkdir(parents=True, exist_ok=True)
            for x in hits:
                _cp(x, stage / dest / x.name)
                side = _sidecar_of(x)
                if side is not None:
                    _cp(side, stage / dest / side.name)
        elif p.is_dir():
            _copytree(p, stage / dest)
        elif p.is_file():  # a single file lands at `dest`, its seal beside it, as a glob's hits do
            if not _cp(p, stage / dest):
                raise Refused(f"{u.name}: include {ref} is not committed")
            side = _sidecar_of(p)
            if side is not None:
                _cp(side, (stage / dest).parent / side.name)
        else:
            raise Refused(f"{u.name}: include {ref} is not there")
    if travels:
        _refuse_list_travels(u, stage, pl)  # the last gate: after the includes, nothing else can put the list in
        _refuse_key_travels(u, stage, pl)  # S2: nor one key of it alone, in any encoding, in any file or archive (list-travels keeps its word for the whole list, found first)
    if travels:
        _refuse_other_kin_in_initial_memory(u, stage, pl)  # the gate's named exception admits a folder the exit tool never reads whole: no other kin of the garden rides in it

    # what the package needs to check itself
    if ((stage / INTEGRITY_DIR).exists() and not (text and shipped)) or (stage / "agents" / "registry.json").exists():
        raise Refused(
            f"{u.name}: the source already has {INTEGRITY_DIR}/ or agents/registry.json; "
            f"the builder will not overwrite either"
        )
    idir = stage / INTEGRITY_DIR
    if text:  # the check is a recipe the room runs, generated here; no verifier travels
        doc = stage / TEXT_INTEGRITY_DOC
        if shipped:  # 2.24.0: the page and the script are generated, committed in the body, and the committed copy must be the fresh one
            fresh = generated_files(u, pl, sealer, seal_role)
            for rel in (TEXT_INTEGRITY_DOC, CHECK_SCRIPT):
                have = stage / rel
                if have.exists() and have.read_bytes() != fresh[rel]:
                    raise Refused(
                        f"{u.name}: the body's {rel} is not what core's master generates now: "
                        f"`package.py --list <list> --only {u.name} --write-generated`, then the owner reviews, re-seals and commits"
                    )
                if not have.exists():  # not in the body's source: written here so the page and the script can be run, and the provenance gate refuses it
                    have.parent.mkdir(parents=True, exist_ok=True)
                    have.write_bytes(fresh[rel])
        else:
            if doc.exists():
                raise Refused(
                    f"{u.name}: the body keeps its own {TEXT_INTEGRITY_DOC}; the builder generates it from core's template "
                    "— a hand-kept copy is a second master"
                )
            doc.parent.mkdir(parents=True, exist_ok=True)
            doc.write_text(_text_integrity(u, pl, sealer, seal_role, shipped), encoding="utf-8")
    else:
        (idir / "bonsai-garden-sign").mkdir(parents=True)
        if not _cp(VERIFY_MANIFEST, idir / VERIFY_MANIFEST.name):
            raise Refused(f"{VERIFY_MANIFEST} is not committed in core — the check cannot travel")
        for n in SIGN_SHIP:
            s = SIGN_DIR / n
            if n == "references":
                _verifier_pages(s, idir / "bonsai-garden-sign")
            elif s.is_dir():
                _copytree(s, idir / "bonsai-garden-sign" / n)
            elif not (s.is_file() and _cp(s, idir / "bonsai-garden-sign" / n)):
                raise Refused(f"core's verifier is incomplete: {s} missing or not committed")
    (stage / "agents").mkdir(exist_ok=True)
    # where the files were sealed, in the repo that holds them (a body the list names in its own repo is not under its root)
    (stage / "agents" / "registry.json").write_text(
        _marker(os.path.relpath(u.src.resolve(), _repo_top(u.src)), text, shipped)
    )
    nested = sorted(p.relative_to(stage).as_posix() for p in stage.rglob("SKILL.md") if p.parent != stage)
    if nested:
        raise Refused(f"{u.name}: a package holds exactly one SKILL.md, at its root; nested: {', '.join(nested)}")
    if shipped:
        carried = stage / "identity" / f"{u.owner}-public-key.bin"
        if not carried.is_file() or carried.read_bytes() != _head_bytes(u.src / "identity" / carried.name):
            raise Refused(f"{u.name}: the key the package carries is not the committed identity/{carried.name}")
    for problem in stale_words(u, repo_skill, shipped):
        raise Refused(problem)
    if text:
        found = code_findings(stage, repo, True)
        if found:
            raise Refused(f"{u.name}: a text-only body carries code: {', '.join(found[:8])}{' …' if len(found) > 8 else ''}")
    locked = lock_findings(stage, pl)
    if locked:
        raise Refused(
            f"{u.name}: a package never carries a garden's lock (keys spec K15), found by content and not by name: "
            + "; ".join(locked[:8])
            + (" …" if len(locked) > 8 else "")
        )
    salted = salt_findings(stage, u, pl, nb)
    if salted and text:
        raise Refused(
            f"{u.name}: a text-only package carries a signing salt, never shipped to a stranger: " + "; ".join(salted)
        )
    for s in salted:
        print(f"  ! {u.name}: carries a signing salt: {s}; strike it from the body (the owner re-seals)")

    # 2.24.0, the gardener, 2026-10-30: every file a package carries is in the source it is read from, and its code is Apache
    # held for the live flavour of a stranger's package, the one that carries its own key; the fetch flavour (no entry uses it)
    # writes its page at build and cannot be committed in a body that may not keep one: its gaps are said, not refused
    carries_key = text and key_mode(u) == "shipped"
    for problem in provenance_findings(u, stage, carries_key):
        raise Refused(problem)
    for problem in licence_findings(u, stage, carries_key):
        raise Refused(problem)
    for f in (idir / "bonsai-garden-sign").rglob("*") if not text else ():
        if f.is_file() and f.read_bytes() != (SIGN_DIR / f.relative_to(idir / "bonsai-garden-sign")).read_bytes():
            raise Refused(f"{u.name}: the verifier copy differs from core's own ({f.name})")
    for f in (stage / GREETING_DIR).rglob("*") if (stage / GREETING_DIR).is_dir() else ():
        if f.is_file() and f.read_bytes() != (CORE / "skills" / f.relative_to(stage / GREETING_DIR)).read_bytes():
            raise Refused(f"{u.name}: the greeting kit copy differs from core's own ({f.name})")
    # 2.24.4 (Fuji-shin's round, 2026-11-02): the lock believes a header that says `tended-by: workshop`, so the builder holds
    # the header to the list. Only the bundle's destinations (this body's, the types applied) may say it; a body's own file that
    # does is refused whoever sealed it, never passed at any version.
    strays = GATE_MOD.workshop_header_strays(stage, [d for d, _ in bundle])
    if strays:
        raise Refused(
            f"{u.name}: {', '.join(strays)} says `tended-by: workshop` and is not one of the bundle's destinations "
            f"({', '.join(sorted(d for d, _ in bundle)) or 'the list gives this body none'}): that header is the garden's "
            f"shared word, which only the bundle carries, and the version lock would take a stale number under it for no one's. "
            f"A body's own document is tended by its kin"
        )
    _hold_version_line(u, stage, "on the stage")
    for line in GATE_MOD.own_version_lines(stage):
        print(f"  ~ {u.name}: versions on its own: {line}")
    # (a .pem is key-shaped too: PEMs are generated at build time, never shipped — Mori-shin, 09-23)
    keyish = [
        p.relative_to(stage).as_posix()
        for p in stage.rglob("*")
        if p.is_file() and (KEY_NAME.search(p.name) or KEY_BLOCK.search(p.read_bytes()))
    ]
    if keyish:
        raise Refused(f"{u.name}: key material reached the stage — refused: {', '.join(keyish)}")

    if u.kind == "body":
        # every file the body ships from the body's own folder carries the owner seal of the body's kin (the gardener,
        # 2026-10-24: "every file within a shintai should have the owner seal, not a custodian seal. If we need a kin to
        # seal their own shintai files we need to invoke them and ask them to sign it."). The stamped SKILL.md is judged
        # by the source SKILL.md; what the builder adds (the bundle, the greeting kit, the verifier, the Every-kin
        # section) is not the body's.
        srcroot, stage_root = u.src.resolve(), str(stage.resolve()) + os.sep
        shipped = {(u.src / "SKILL.md").resolve()}
        for dst, from_ in SOURCE_OF.items():
            if dst.startswith(stage_root) and Path(dst).is_file():
                try:
                    from_.resolve().relative_to(srcroot)
                except ValueError:
                    continue
                shipped.add(from_.resolve())
        # the parents a bunshin's attestation may carry are the ones the list's roster names: a body in a repository of
        # its own has no roster above it to ask (zensai-san's first build, 2026-10-26)
        rows = {a.get("slug"): a for a in pl.registry(u.root_name) if isinstance(a, dict)}
        findings = GATE_MOD.owner_seal_findings(
            u.src, _sidecar_of, only=shipped, newborn=nb, parents_of=lambda k: GATE_MOD.parents_in(rows.get(k) or {})
        )
        born = [x["rel"] for x in findings if x.get("newborn")]
        # a newborn's body carries no seal in the kin's name before the waking, as owner or as custodian (AGENTS.md, Every
        # kin: the guardian seals it "never in the kin's name"); one found is a seal before the waking, or a re-seal half
        # done, and the build refuses, the file named (Mori-shin's N10, 2026-10-26: the builder shipped one, gates PASS)
        kin_sealed = [x for x in findings if x.get("in-kins-name")]
        mine, his = GATE_MOD.owner_seal_lines([x for x in findings if not x.get("newborn") and not x.get("in-kins-name")])
        if kin_sealed:
            raise Refused(
                f"{u.name}: a newborn's body carries no seal in the kin's name before the waking, as owner or as custodian "
                f"(AGENTS.md, Every kin: the guardian seals it, never in the kin's name); {len(kin_sealed)} file(s) sealed by "
                f"{u.name}, a seal in the kin's name before the waking or a re-seal half done: "
                + "; ".join(f"{x['rel']} [{x['seal']}]" for x in kin_sealed)
            )
        if born:
            print(
                f"  ! {u.name}: newborn, {len(born)} file(s) sealed by {nb} as custodian; {u.name} re-seals each as owner "
                f"at their first waking (AGENTS.md, Every kin): {', '.join(born)}"
            )
        if his:
            print(f"  ! {u.name}: {len(his)} file(s) the gardener owns ship awaiting his own seal: {', '.join(his)}")
        if mine:
            raise Refused(
                f"{u.name}: {len(mine)} shipped file(s) of the shintai without {u.name}'s owner seal; invoke {u.name} to "
                f"sign them (the gardener, 2026-10-24): " + "; ".join(mine)
            )

    # every seal that ships must still hold, at the registry's key
    broken = []
    for f in sorted(stage.rglob("*")):
        if not f.is_file():
            continue
        rel = f.relative_to(stage).as_posix()
        if rel.startswith((INTEGRITY_DIR + "/", GREETING_DIR + "/")) and not (text and shipped and rel.startswith(CHECK_SCRIPT[: CHECK_SCRIPT.rindex("/") + 1])):
            continue  # core's verifier and greeting kit, copied byte for byte (checked above); their seals are their owners'
        if f.name.endswith(_SIG):
            if rel in ("SKILL.md.bonsaisig", ".SKILL.md.bonsaisig"):
                continue
            try:
                target = _target_of(f)
            except Refused as ex:
                broken.append(str(ex))
                continue
            if target is None or not target.is_file():
                broken.append(f"{rel}: orphaned seal")
                continue
            other = target.parent / (_sidecar_names(target.name)[1 if f.name == target.name + _SIG else 0])
            if other.is_file():
                broken.append(
                    f"{rel}: two sidecars for {target.name} ({f.name} and {other.name}) — refused, never preferred"
                )
                continue
            # a seal copied into the package is verified where it was made (a v2 seal names
            # its address), and the staged bytes must be exactly the sealed source's
            src_file = SOURCE_OF.get(str(target.resolve()))
            src_side = SOURCE_OF.get(str(f.resolve()))
            if src_file is None or src_side is None:
                broken.append(f"{rel}: no source recorded for this seal — it was not copied from a tracked file")
                continue
            if f.name == target.name + _SIG:  # the old name: the policy's verdict (phase 3)
                try:
                    _retired_name(src_file, src_side)
                except RetiredSidecarName as ex:
                    broken.append(f"{rel}: {ex}")
                    continue
            if src_file.read_bytes() != target.read_bytes() or src_side.read_bytes() != f.read_bytes():
                broken.append(f"{rel}: the staged copy differs from its sealed source")
                continue
            v = verify_seal(src_file, "sidecar", keys, u.root, pl)
        elif (
            f.suffix == ".md"
            and rel != "SKILL.md"
            and re.search(
                r"^sign:\s*$", (FM_RE.match(f.read_text("utf-8", errors="replace")) or [None, ""])[1] or "", re.M
            )
        ):
            v = verify_seal(f, "embedded", keys, u.root, pl)
        else:
            continue
        if v != "ok":
            broken.append(f"{rel}: {v}")
    if broken:
        raise Refused(f"{u.name}: shipped seal(s) refused — re-seal by the owner first: " + "; ".join(broken))

    if every and (not (stage / every[0]).is_file() or (stage / every[0]).read_text(encoding="utf-8") != every[1]):
        raise Refused(f"{u.name}: {every[0]} is missing or differs from the garden's fragment")
    for dest, bsrc in bundle:
        if not (stage / dest).is_file() or (stage / dest).read_bytes() != bsrc.read_bytes():
            raise Refused(f"{u.name}: bundled {dest} is missing or differs from its canonical home")

    sign_root = u.root
    if pl.unsealed:  # the core-alone build with no key named: nothing sealed, and the manifest says so
        fp = "unsealed"
        manifest = _manifest(stage, u.name, u.owner, version, build_id, u.kind, unsealed=UNSEALED_WHY)
    else:
        fp = seal_as_owner(stage / "SKILL.md", sealer, pl, sign_root, f"{u.name}/SKILL.md", keys, u.root, seal_role)
        if list_keys is not None and fp not in list_keys:  # the key this package was actually sealed with, not the roster's word for it
            raise Refused(
                f"{u.name}: sealed with {fp[:8]}, and {BUNDLE_ENVELOPE} does not list that key: a package whose own garden's list "
                f"does not name the hand that sealed it could not wake from it"
            )
        if travels and plan["form"] == "home" and not text:  # spec-passport §5.2: the seal's key is the vouch's KIN, read from the call that signs, not from the roster
            kin_fp = ((plan["vouch"].get("body") or {}).get("kin") or {}).get("fingerprint")
            if fp != kin_fp:
                raise Refused(
                    f"{u.name}: the vouch's kin is {kin_fp}, and this package is sealed with {fp} (the sealing key): a vouch package is sealed with the vouch's kin, the key the home gardener's pin "
                    f"and the wake read (spec-passport §5.2), so this vouch would name a hand that did not seal the package, and it could not wake; nothing is written"
                )
        manifest = _manifest(stage, u.name, u.owner, version, build_id, u.kind, custodian=nb)
        seal_as_owner(manifest, sealer, pl, sign_root, f"{u.name}/MANIFEST.json", keys, u.root, seal_role)
    # the manifest is a version the package presents as its own: held to the stamp once it is written (2.21.0)
    _hold_version_line(u, stage, "once MANIFEST.json is written")

    # the package's own check, run on the stage exactly as it runs at wake: ok, or (unsealed) UNSEALED, every file matching,
    # or (a newborn's, held by its guardian) guardian-ok, each by name. A text-only package carries no verifier, so core's
    # own answers for it
    r = (
        core_wake_check(stage, keys, u.root, newborn=bool(nb))
        if text
        else _wake_check(stage, keys, u.root, unsealed=pl.unsealed, newborn=bool(nb), pl=pl)
    )
    if r is not None:
        raise Refused(f"{u.name}: the package's own integrity check says: {r}")
    if text and key_mode(u) == "shipped":  # 2.23.0, Mori-shin's should: the page that ships is run, whole, on the package that ships (not `shipped`: that name is a set of paths by here)
        r = run_page_blocks(stage, u.name)
        if r is not None:
            raise Refused(f"{u.name}: the page that ships, run on the package that ships, says: {r}")
        print(f"  check: {CHECK_SCRIPT}, run on the stage as a room runs it: 1 ok, 2 ok")
    return {
        "name": u.name,
        "owner": u.owner,
        "sealed_as": f"{nb} as custodian" if nb else u.owner,  # who the seal's key is: a newborn's guardian, else the owner
        "build": build_id,
        "source": source,
        "body": body8,
        "sealed_by": fp[:8],
        "manifest": hashlib.sha256(manifest.read_bytes()).hexdigest()[:8],
        "pending": [pending] if pending else [],
        "travels": travels,  # an open exit: the plugin builder reads it (M5), for a plugin is one package and the gate must see the whole archive
    }


def _every_kin(pl: PackageList, review: bool) -> tuple[str, str] | None:
    """(dest, text) for the crew-wide section a garden asks every body to carry, or None.

    A slim SKILL.md points at the garden's AGENTS.md for what every kin does alike; an installed
    package has no AGENTS.md beside it, so the rule that a package is self-contained breaks unless
    the section travels (Tasai, 2026-09-27). The list names the fragment:
        "every-kin": {"from": "<root>:<path to the fragment .md>", "to": "references/agents.md"}
    The copy is GENERATED here from the committed fragment, never kept by hand in a body."""
    spec = pl.data.get("every-kin")
    if not spec:
        return None
    src = pl.ref(spec["from"])
    dest = spec.get("to", "references/agents.md")
    if not src.is_file():
        raise Refused(f"every-kin: {spec['from']} is not there ({src})")
    if not _tracked(src):
        raise Refused(f"every-kin: {spec['from']} is not committed")
    top = _repo_top(src)
    if (
        not review
        and subprocess.run(
            ["git", "-C", str(top), "diff", "--quiet", "HEAD", "--", os.path.relpath(src, top)]
        ).returncode
    ):
        raise Refused(f"every-kin: {spec['from']} has uncommitted changes — commit first (or --review)")
    text = src.read_text(encoding="utf-8")
    m = FM_RE.match(text)
    body = (m.group(2) if m else text).lstrip("\n")
    return dest, (
        "<!-- GENERATED by package.py from the garden's every-kin fragment. Do not edit: edit the fragment. -->"
        f"\n\n{body.rstrip()}\n{EVERY_KIN_TRAILER}"
    )


def _is_tombstone(raw: bytes) -> bool:
    m = FM_RE.match(raw.decode("utf-8", "replace"))
    return bool(m and re.search(r"^status:\s*moved\s*$", m.group(1), re.M))


BUNDLE_FIELDS = {"role"}  # the registry fields a bundle source may name in braces
_PLACEHOLDER = re.compile(r"\{([a-z-]+)\}")


def _fill(ref: str, row: dict, name: str) -> str:
    """A bundle source naming `{field}`, filled from the kin's registry row. One list-wide line,
    "assets/role.md": "core:roles/{role}/role.md", bakes every body's role file from the role's master (Tasai's yes,
    2026-10-24: a stale role copy in a body is a second master). The registry says what binds, never a slug
    list here. A field outside BUNDLE_FIELDS, a kin without the field, or a value that is no plain name
    (one path segment, so "../x" cannot climb out) refuses."""

    def sub(m: re.Match) -> str:
        k = m.group(1)
        if k not in BUNDLE_FIELDS:
            raise Refused(f"bundle: {ref} names {{{k}}}, not a field a bundle may use ({', '.join(sorted(BUNDLE_FIELDS))})")
        v = row.get(k)
        if not isinstance(v, str) or not v:
            raise Refused(f"{name}: bundle {ref} needs the registry's {k}, and {name} has none")
        if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", v):
            raise Refused(f"{name}: the registry's {k} {v!r} is no plain name, so {ref} cannot be filled")
        return v

    return _PLACEHOLDER.sub(sub, ref)


def _bundle(pl: PackageList, u: Unit, review: bool) -> list[tuple[str, Path]]:
    """(dest, source) for the shared documents a body carries, verbatim.

    A body that runs without the garden MCP cannot reach the codex or the routines at their
    canonical home, so they travel inside the package (the Aruji, 2026-10-01: everybody's shintai
    has that bundled in for stand-alone scenarios). The list names them, for every body, and a
    body's own entry may name more:
        "bundle": {"files": {"assets/codex.md": "<root>:<path>",
                             "assets/x.md": {"from": "<root>:<path>", "types": ["sai", "shin"]}}}
    and a body's own entry opts out of a list-wide file with null ("assets/codex.md": null), for a
    body whose file at that path is its own document, not a copy (Bonsai, 2026-10-02).
    `types` limits a file to bodies whose registry `type` is listed — the registry says who a
    document binds, never a slug list kept here. Copied byte for byte with the source's own
    sidecar, so the canonical seal travels: the package proves its copy is the original."""
    files: dict = {}
    for spec in (pl.data.get("bundle"), u.spec.get("bundle")):
        files.update((spec or {}).get("files") or {})
    if not files:
        return []
    row = next((a for a in pl.registry(u.root_name) if a.get("slug") == u.name), {})
    kin_type = row.get("type")
    out = []
    for dest, ref in files.items():
        if ref is None:  # a body's own entry opts out of a list-wide file
            continue
        if isinstance(ref, dict):
            if "types" in ref and kin_type not in ref["types"]:
                continue
            ref = ref["from"]
        src = pl.ref(_fill(ref, row, u.name))
        if not src.is_file():
            raise Refused(f"bundle: {ref} is not there ({src})")
        m = FM_RE.match(src.read_text(encoding="utf-8"))
        if m and re.search(r"^status:\s*moved\s*$", m.group(1), re.M):
            raise Refused(f"bundle: {ref} is a tombstone (status: moved); name its new home in the list")
        side = _sidecar_of(src)
        top = _repo_top(src)
        for p in [src] + ([side] if side is not None else []):
            if not _tracked(p):
                raise Refused(f"bundle: {os.path.relpath(p, top)} is not committed")
            if (
                not review
                and subprocess.run(
                    ["git", "-C", str(top), "diff", "--quiet", "HEAD", "--", os.path.relpath(p, top)]
                ).returncode
            ):
                raise Refused(f"bundle: {os.path.relpath(p, top)} has uncommitted changes — commit first (or --review)")
        out.append((dest, src))
    return out


def _stage_body(u: Unit, stage: Path, pl: PackageList) -> None:
    """A kin vessel's files. Lifted from the crew builder."""
    src, slug = u.src, u.name
    slim = u.spec.get("assets") == "slim"
    (stage / "assets").mkdir()
    for f in _asset_files(src / "assets", slim):
        _cp(f, stage / "assets" / f.name)
    if (src / "references").is_dir():
        _copytree(src / "references", stage / "references")
    for f in ("patterns.md", "channel.yaml"):
        if (src / f).is_file():
            _cp(src / f, stage / f)
    ident = src / "identity"
    if ident.is_dir():
        keep = [ident / n.format(slug=slug) for n in IDENTITY_KEEP] + _tracked_glob(ident, IDENTITY_KEEP_GLOB)
        for f in keep:
            if f.is_file():
                _cp_sealed(f, stage / "identity" / f.name)
        if (src / PASSPORT_FILE).is_file():  # the kin's own file (a shared body's passport is not carried, and nothing plans it)
            _cp_sealed(src / PASSPORT_FILE, stage / PASSPORT_FILE)
    for sub_slug, sub_src in _shared_bodies(pl, u.root_name, slug):
        _copy_body_part(sub_src, stage / sub_src.relative_to(src), sub_slug)
    # agent-owned tooling (spec §scripts/): the tracked tree ships, so what SKILL.md tells an installed kin to run is
    # there (W's scripts/memory/link-memory.sh was listed, instructed, and not shipped; W, 2026-10-16). A nested
    # SKILL.md inside it (the spec's "semantic groups, each with its own SKILL.md") cannot travel: the uploader refuses
    # a nested skill (Trime, 2026-09-26), so it is left out WITH its sidecar, and named, never silently.
    sdir = src / "scripts"
    if sdir.is_dir():
        for f in _tracked_under(sdir):
            rel = f.relative_to(sdir.resolve())
            if _skipped(rel):
                continue
            if rel.name in ("SKILL.md", "SKILL.md.bonsaisig", ".SKILL.md.bonsaisig"):
                print(
                    f"  ! {slug}: scripts/{rel.as_posix()} left out: a package holds one SKILL.md, at its root (the "
                    f"uploader refuses a nested skill); the instruction belongs in the body's own SKILL.md"
                )
                continue
            _cp(f, stage / "scripts" / rel)
    (stage / "memory").mkdir()
    for kind in ("working-state.md", "MEMORY.md"):
        (stage / "memory" / kind).write_text(_skeleton(slug, kind, text_only(u)), encoding="utf-8")
    # A body the gate NAMES may carry initial memory; the list says which files. Never a journal.
    initial = list(u.spec.get("initial-memory") or [])
    if (src / "memory" / "initial").is_dir() and "memory/initial" not in initial:
        initial.append("memory/initial")
    if initial:
        if slug not in getattr(GATE_MOD, "INITIAL_MEMORY_BODIES", ()):
            raise Refused(
                f"{slug}: the list gives it initial memory, but the gate names only "
                f"{', '.join(GATE_MOD.INITIAL_MEMORY_BODIES)}"
            )
        for rel in initial:
            p = src / rel
            if "journal" in Path(rel).parts:
                raise Refused(f"{slug}: initial memory never includes a journal ({rel})")
            if p.is_dir():
                _copytree(p, stage / rel)
            elif p.is_file():
                if not _cp_sealed(p, stage / rel):
                    raise Refused(f"{slug}: initial memory {rel} is not committed")
            else:
                raise Refused(f"{slug}: initial memory {rel} is not there")
    mark = next(
        (
            src / "assets" / n.format(slug=slug)
            for n in MARK_NAMES
            if (src / "assets" / n.format(slug=slug)).exists() and _tracked(src / "assets" / n.format(slug=slug))
        ),
        None,
    )
    if mark is not None:
        _cp(mark, stage / "assets" / f"{slug}-mark.svg")  # published name, always
    elif u.spec.get("markless"):
        print(f"  ! {slug}: packaged WITHOUT a mark, as the list declares: {u.spec['markless']}")
    else:
        raise Refused(
            f"{slug}: no mark — neither assets/mark.svg nor assets/{slug}-mark.svg; "
            f"refusing to ship a markless vessel (a list may declare `markless` with a reason)"
        )
    if (stage / "assets").is_dir() and not any((stage / "assets").iterdir()):
        (stage / "assets").rmdir()


def _registry_entry_text(u: Unit, pl: PackageList, text: bool) -> str:
    """identity/registry-entry.json as the build writes it: the kin's own row from the list's roster (a text-only package keeps
    the public identity only). One function, so the stage and `--write-generated` write the same bytes."""
    row = next((a for a in pl.registry(u.root_name) if a.get("slug") == u.name), None)
    if row is None:
        raise Refused(f"{u.name}: not in {u.root_name}'s registry — no row for the greeting")
    # the roster's notes are the roster's: the greeting reads none of them, and one named where a salt was kept (Bonsai's
    # gap 4 in zensai-san 3.0.0.1, 2026-10-26)
    row = {k: v for k, v in row.items() if k != "notes"}
    if text:  # a stranger's room: the kin's public identity, none of the roster's bookkeeping, no empty field
        row = {k: row[k] for k in PUBLIC_ROW if row.get(k) is not None}
    return (
        json.dumps(
            {
                "_meta": {
                    "marker": "bonsai-registry-entry",
                    "note": (
                        f"{u.name}'s public identity, from the garden's roster at build: the input of a greeting "
                        "written by hand. Never a key source: the check in "
                        + (
                            f"{CHECK_SCRIPT} takes the key this package carries and holds it to the fingerprint "
                            "it pins; it makes no request."
                            if u.spec.get("key") == "shipped"
                            else f"{TEXT_INTEGRITY_DOC} fetches the key that sealed it from where it is published, or "
                            "takes it by hand from there, and holds it to the fingerprint it carries."
                        )
                    )
                    if text
                    else f"{u.name}'s own row from {u.root_name}'s agents/registry.json at build, the input of the "
                    "greeting kit under scripts/greeting/ (fill-greeting.py --garden <this package>, text-card.py "
                    "--registry <this file>). Never a key source: the verifier reads agents/registry.json at the "
                    "root, the empty package marker, and the published keys decide.",
                },
                "agents": [row],
            },
            indent=2,
            ensure_ascii=False,
        )
        + "\n"
    )


def _stage_greeting_kit(u: Unit, stage: Path, pl: PackageList, text: bool = False) -> None:
    """A kin vessel carries the greeting kit *Every kin* points at, and its own registry row, so fill-greeting.py and
    text-card.py run where the body is installed (W, 2026-10-16: neither template nor fill script was in the
    package, so a standalone W could only reach the plain-text floor). The kit is core's, copied byte for byte with
    each file's own seal, laid out as core lays it out under scripts/greeting/. The row is the greeting's input and
    never a key source: agents/registry.json at the root stays the empty marker, and the verifier reads only that.
    A text-only body (`text`) carries the row alone: the kit is code, and so is the face pin's lookup."""
    for rel in () if text else GREETING_KIT:
        src = CORE / "skills" / rel
        dst = stage / GREETING_DIR / rel
        if not _cp(src, dst):
            raise Refused(f"{u.name}: core's greeting kit is incomplete: {src} missing or not committed")
        side = _sidecar_of(src)
        if side is not None:
            _cp(side, dst.parent / side.name)
    if (stage / REGISTRY_ROW).exists():
        raise Refused(f"{u.name}: the source already has {REGISTRY_ROW}; the builder will not overwrite it")
    (stage / REGISTRY_ROW).parent.mkdir(parents=True, exist_ok=True)
    (stage / REGISTRY_ROW).parent.mkdir(parents=True, exist_ok=True)
    (stage / REGISTRY_ROW).write_text(_registry_entry_text(u, pl, text), encoding="utf-8")
    if not text:
        _stage_face_pin(u, stage)


def _today() -> str:
    """The builder's day, for the one courtesy it prints (a list past its end date). Nothing is decided by it: a lapsed list is
    written and said, never refused (spec §10, A47), and the check at home reads no clock at all."""
    return _dt.datetime.now(_dt.timezone.utc).strftime("%Y-%m-%d")


def _plan_contract(plan: object) -> str | None:
    """Why an answer is not the contract's (spec-passport batch 5): None when it is. Types are held, not only names: a null where a boolean is wanted is a refusal."""
    if not isinstance(plan, dict):
        return "its answer is not a JSON object"
    want = {
        "ok": (bool,),
        "problems": (list,),
        "travels": (bool, type(None)),
        "form": (str, type(None)),
        "vouch": (dict, type(None)),
        "vouchText": (str, type(None)),
        "vouchHash": (str, type(None)),
        "exit": (list,),
        "ended": (list,),
    }
    for k, types in want.items():
        if k not in plan:
            return f"its answer lacks `{k}`"
        if not isinstance(plan[k], types) or (types == (bool,) and not isinstance(plan[k], bool)):
            return f"its `{k}` is a {type(plan[k]).__name__}"
    if plan["ok"]:
        if not isinstance(plan["travels"], bool):
            return "it says ok and does not say whether anything travels"
        if plan["travels"] and plan["form"] not in ("home", "origin"):
            return f"it says something travels in the form {plan['form']!r}"
        if not plan["travels"] and (plan["form"] or plan["vouch"] or plan["exit"]):
            return "it says nothing travels, and names a form, a vouch or an exit"
        if plan["form"] == "home" and not (plan["vouch"] and plan["vouchText"] and plan["vouchHash"]):
            return "it says the home form and gives no vouch"
        if plan["form"] == "origin" and (plan["vouch"] or plan["vouchText"] or plan["vouchHash"]):
            return "it says the origin form and gives a vouch"
    else:
        if not plan["problems"] or not all(isinstance(x, dict) and isinstance(x.get("reason"), str) for x in plan["problems"]):
            return "it says not ok and names no reason"
    return None


def _passport_plan(u: Unit) -> dict | None:
    """What core's planner says of this body's passport: None when the body holds none (no planner is asked, no node is needed: the common case).

    The planner reads core's copy of the body's own file (the source, never the staged one). THE BUILDER CANNOT FAIL OPEN: the planner missing, crashed, silent, not JSON,
    answering outside the contract or not answering in time REFUSES the build, because a planner that failed and read as "no passport" would put the garden's whole list into a
    package that travels. A plan that is not ok (the reader's reasons, `slug`, `ambiguous`) refuses too, with its reasons, and writes nothing."""
    f = u.src / PASSPORT_FILE
    if not f.is_file():
        return None
    if not _tracked(f):
        raise Refused(f"{u.name}: {PASSPORT_FILE} is not committed; a passport ships only as committed")

    def failed(why: str) -> "Refused":
        return Refused(
            f"{u.name}: the passport planner failed ({why}); a planner that fails is not 'no passport', and the garden's list does not go "
            f"into a package on its word: nothing is written"
        )

    env = {k: v for k, v in os.environ.items() if not k.startswith("BONSAI_")}
    try:
        r = subprocess.run(
            [PASSPORT_NODE, str(PASSPORT_PLAN), "--passport", str(f), "--slug", u.name],
            capture_output=True,
            text=True,
            env=env,
            timeout=PASSPORT_PLAN_TIMEOUT,
        )
    except subprocess.TimeoutExpired:
        raise failed(f"no answer in {PASSPORT_PLAN_TIMEOUT} s") from None
    except OSError as e:
        raise failed(f"cannot run {PASSPORT_NODE}: {e.strerror or e}") from None
    if r.returncode != 0:
        first = next((x for x in (r.stderr or "").splitlines() if x.strip()), "")
        raise failed(f"exit {r.returncode}{': ' + first.strip()[:160] if first else ''}")
    try:
        plan = json.loads(r.stdout)
    except ValueError:
        raise failed("its answer is not JSON") from None
    bad = _plan_contract(plan)
    if bad:
        raise failed(bad)
    if not plan["ok"]:
        why = "; ".join(f"{x.get('reason')}: {x.get('detail')}" for x in plan["problems"][:4])
        raise Refused(f"{u.name}: {PASSPORT_FILE} is refused: {why}; a package builder refuses a passport the reader refuses (spec-passport §5.1), and nothing is written")
    return plan


def _stage_passport_travel(u: Unit, stage: Path, plan: dict, text: bool) -> None:
    """An exit is open: the package leaves with the kin, so the vouch rides (home form, a coded package) or nothing does (origin form; text-only, which carries no verifier to read a vouch).
    The garden's list is NEVER staged here. The vouch file is the item alone, in the manifest and so under the owner's seal; it has no sidecar of its own, as garden-attestation.json has none."""
    if plan["form"] == "home" and not text:
        dst = stage / PASSPORT_VOUCH
        if dst.exists():
            raise Refused(f"{u.name}: the source already has {PASSPORT_VOUCH}; the builder will not overwrite it")
        dst.parent.mkdir(parents=True, exist_ok=True)
        dst.write_text(plan["vouchText"], encoding="utf-8")
        print(f"  · {u.name}: {PASSPORT_VOUCH} (vouch {plan['vouchHash'][:12]}), and no key list: an exit is open")
    else:
        why = "the origin form" if plan["form"] == "origin" else "a text-only package carries no verifier to read a vouch"
        print(f"  · {u.name}: an exit is open ({why}): no vouch and no key list; the exit rides inside {PASSPORT_FILE}")


# ── S2 (spec-passport §5.2, batch 5b): no other key of the garden's list rides, in any encoding, in any file or archive of a package that travels ──────────────────────────────────────────────
# The vouch carries three keys: the kin's, the root's, the gardener's. The garden's list holds more (the guardian's, every other shin's), and a package that leaves with an open exit carries none of those: not the
# list (list-travels, by name and by bytes), and not one key of it alone, however it is written (key-travels). The search is for the PLAIN encodings: the 32 hex digits of a fingerprint and the 32 bytes of a public
# key, each as raw bytes, hex (both cases), base64 and base64url (padded or not). It stops carelessness and accident; a list deliberately hidden or encrypted, or in a format the builder does not open, is the home
# gardener's reading of the suitcase (Mori-shin, 5b: the limit is said where a stranger reads it, §9). An ARCHIVE in the package is opened and searched, and what cannot be opened is refused (archive-unread: its
# content is unknown), never skipped:
#   opened   zip, tar (plain), gzip, bzip2, xz (the standard library's), and a tar inside any of those; found by MAGIC, never by extension;
#   refused  zstd, 7z, rar, lz4 and the other formats the builder knows and does not open;
#   bounded  ARCHIVE_DEPTH levels (a tar.gz is one), ONE budget of inflated bytes for the whole package, counted as the bytes are read and never from a header's number, and ARCHIVE_MEMBERS members in all.
# Nothing is extracted to disk: a member is read as a stream and its name is only text to search, so a member called `../../x` writes nothing anywhere; a link member is read as a name, never followed.
# The numbers: the largest real package built so far is the bon-sai-team plugin, 32.1 MiB as the archive it ships; the budget is four times that, 128 MiB inflated for the whole package; a legitimate package
# carries a handful of archives at most, so 10,000 members is far above any real one.
ARCHIVE_DEPTH = 4
ARCHIVE_BUDGET = 128 * 1024 * 1024
ARCHIVE_MEMBERS = 10_000
_ARCHIVE_CHUNK = 1 << 20
_UNOPENED = (  # known, and not opened: unknown is unread
    (b"\x28\xb5\x2f\xfd", "zstd"),
    (b"7z\xbc\xaf\x27\x1c", "7z"),
    (b"Rar!\x1a\x07", "rar"),
    (b"\x04\x22\x4d\x18", "lz4"),
    (b"LZIP", "lzip"),
    (b"\x89LZO\x00\r\n\x1a\n", "lzop"),
    (b"!<arch>\n", "ar"),
    (b"070701", "cpio"),
    (b"070702", "cpio"),
    (b"MSCF\x00\x00\x00\x00", "cab"),
)
_BZIP2 = re.compile(rb"BZh[1-9](?:1AY&SY|\x17rE8P\x90)")


class _Unread(Exception):
    """An archive the search cannot open, or has no budget left to open: its content is unknown (archive-unread)."""


def _archive_kind(data: bytes) -> str | None:
    """What an archive is, by its MAGIC (never by its name): zip, gzip, bzip2, xz, tar, `unopened:<format>` for a format that is known and not opened, else None. Strong magics only: the kin's own
    32-byte public key sits in a package as a binary file, and a two-byte magic would take one in 65,536 of them for a gzip."""
    for magic, name in _UNOPENED:
        if data.startswith(magic):
            return f"unopened:{name}"
    if data.startswith((b"PK\x03\x04", b"PK\x05\x06")):
        return "zip"
    if data.startswith(b"\x1f\x8b\x08"):
        return "gzip"
    if _BZIP2.match(data):
        return "bzip2"
    if data.startswith(b"\xfd7zXZ\x00"):
        return "xz"
    if data[257:262] == b"ustar":
        return "tar"
    return None


class _KeySearch:
    """One search over one package: the needles, the budget and the member count are the package's, shared by every file and every archive in it."""

    def __init__(self, needles: list[tuple[str, str, bytes, bool]]):
        self.needles = needles  # (role, encoding, bytes, case-insensitive)
        self.budget = ARCHIVE_BUDGET
        self.members = 0

    def hit(self, data: bytes) -> tuple[str, str] | None:
        low = None
        for role, enc, needle, ci in self.needles:
            if ci:
                low = data.lower() if low is None else low
                if needle in low:
                    return role, enc
            elif needle in data:
                return role, enc
        return None

    def _count(self, n: int, where: str) -> None:
        self.members += n
        if self.members > ARCHIVE_MEMBERS:
            raise _Unread(f"{where} brings the archives of this package past {ARCHIVE_MEMBERS:,} members")

    def _read(self, fh, where: str) -> bytes:
        """A member or a stream, read whole in chunks, every byte counted against the package's budget as it is inflated."""
        out = bytearray()
        while True:
            chunk = fh.read(_ARCHIVE_CHUNK)
            if not chunk:
                return bytes(out)
            self.budget -= len(chunk)
            if self.budget < 0:
                raise _Unread(f"{where} inflates past the budget of {ARCHIVE_BUDGET:,} bytes for a whole package (counted as it is read, not as an archive's header says)")
            out += chunk

    def scan(self, data: bytes, where: str, level: int = 0) -> tuple[str, str, str] | None:
        """(role, encoding, where) of the first key found in `data` or in anything inside it, else None. `level` is how many archives deep `data` is (a file of the package is 0)."""
        found = self.hit(data)
        if found:
            return (*found, where)
        kind = _archive_kind(data)
        if kind is None:
            return None
        if kind.startswith("unopened:"):
            raise _Unread(f"{where} is {kind.split(':', 1)[1]}, a format the builder does not open")
        if level >= ARCHIVE_DEPTH:
            raise _Unread(f"{where} is an archive nested deeper than {ARCHIVE_DEPTH} levels")
        try:
            return self._open(kind, data, where, level + 1)
        except _Unread:
            raise
        except Exception as e:  # encrypted, truncated, a bad checksum, not what its magic says, a compression method the standard library lacks
            raise _Unread(f"{where} cannot be opened ({type(e).__name__}: {str(e)[:100]})") from None

    def _open(self, kind: str, data: bytes, where: str, level: int) -> tuple[str, str, str] | None:
        buf = io.BytesIO(data)
        if kind == "zip":
            with zipfile.ZipFile(buf) as z:
                infos = z.infolist()
                self._count(len(infos), where)
                for zi in infos:  # a zip's names sit in the archive's own bytes, uncompressed, and the search of those bytes has read them
                    at = f"{where}!{zi.filename}"
                    if zi.is_dir():
                        continue
                    with z.open(zi) as fh:
                        member = self._read(fh, at)
                    found = self.scan(member, at, level)
                    if found:
                        return found
            return None
        if kind == "tar":
            return self._tar(buf, where, level)
        with (gzip.GzipFile(fileobj=buf) if kind == "gzip" else bz2.BZ2File(buf) if kind == "bzip2" else lzma.LZMAFile(buf)) as fh:
            inner = self._read(fh, where)
        if _archive_kind(inner) == "tar":  # a tarball is one level, not two
            return self._tar(io.BytesIO(inner), where, level)
        return self.scan(inner, where, level)

    def _tar(self, buf: io.BytesIO, where: str, level: int) -> tuple[str, str, str] | None:
        with tarfile.open(fileobj=buf, mode="r:") as tf:
            for m in tf:
                self._count(1, where)
                at = f"{where}!{m.name}"
                for text in (m.name, m.linkname):  # a tarball's names are compressed with it, so they are read here; a link is read as a name and never followed
                    named = self.hit(text.encode("utf-8", "replace"))
                    if named:
                        return (*named, at)
                if m.isreg():
                    fh = tf.extractfile(m)
                    found = self.scan(self._read(fh, at), at, level) if fh is not None else None
                    if found:
                        return found
        return None


def _key_needles(entries: list[tuple[str, str, str]]) -> list[tuple[str, str, bytes, bool]]:
    """For each (role, fingerprint hex, public key base64): the fingerprint's 16 bytes and the public key's 32, each as raw bytes, hex (both cases: searched in lower case), base64 and base64url (unpadded:
    the padded form begins with it). The fp8 is not searched: 32 bits will match by chance in hex text, and the full fingerprint is enough."""
    out: list[tuple[str, str, bytes, bool]] = []

    def encodings(role: str, what: str, raw: bytes) -> None:
        out.append((role, f"the {what}, raw bytes", raw, False))
        out.append((role, f"the {what}, hex", raw.hex().encode(), True))
        out.append((role, f"the {what}, base64", base64.b64encode(raw).rstrip(b"="), False))
        out.append((role, f"the {what}, base64url", base64.urlsafe_b64encode(raw).rstrip(b"="), False))

    for role, fp, pk in entries:
        try:
            encodings(role, "fingerprint", bytes.fromhex(fp))
        except ValueError:
            out.append((role, "the fingerprint as written", fp.lower().encode(), True))
        try:
            encodings(role, "public key", base64.b64decode(pk, validate=True))
        except ValueError:
            out.append((role, "the public key as written", pk.encode(), False))
    return out


def _other_keys(pl: PackageList, root_name: str, keep: set[str], who: str) -> list[tuple[str, str, str]]:
    """Every key of the pot's list for `root_name` but the three a vouch carries (the kin's, with a shared body's, in `keep`; the root's and the gardener's, read from the list itself): (role, fingerprint, public key).
    No list in the root means nothing to protect (the origin's own garden has none, and a planted garden that holds none builds its vouch package without one, decision 5); a list that is there and cannot be
    read REFUSES: a search that cannot be made is not a pass."""
    root = pl.roots.get(root_name)
    lst = (root / ATTESTATION) if root is not None else None
    if lst is None or not lst.is_file():
        return []
    try:
        body = _shallow(lst.read_text(encoding="utf-8"))["body"]
        entries = [
            ("the root's key", body["garden"]["root-fingerprint"], body["garden"]["root-public-key"]),
            ("the guardian's key", body["guardian"]["fingerprint"], body["guardian"]["public-key"]),
            ("the gardener's key", body["gardener"]["fingerprint"], body["gardener"]["public-key"]),
            *((f"a shin's key (shin[{i}])", e["fingerprint"], e["public-key"]) for i, e in enumerate(body["shin"])),
        ]
        if not all(isinstance(x, str) for e in entries for x in e):
            raise TypeError("a key entry is not text")
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as e:
        raise Refused(f"{who}: {lst} cannot be read for its keys ({type(e).__name__}: {str(e)[:80]}): the search for them cannot be made, and a package that cannot be searched does not leave with an open exit; nothing is written") from None
    allowed = {entries[0][1].lower(), entries[2][1].lower()} | keep
    return [e for e in entries if e[1].lower() not in allowed]


def _search_for_keys(
    who: str, stage: Path, pl: PackageList, root_names: Iterable[str], slugs: Iterable[str], plugin: str | None = None, allow: dict[str, str] | None = None
) -> None:
    """The S2 gate, for a unit's stage and for a plugin's whole stage (one scan, so the two cannot read it differently): key-travels when a key of the list but the three is found, archive-unread when
    an archive cannot be read or is past a bound. Both refuse, naming the file (and the member inside an archive) and the key's role, never the key."""
    seen: dict[tuple[str, str], tuple[str, str, str]] = {}
    for rn in dict.fromkeys(root_names):
        keep = {a["fingerprint"].lower() for a in pl.registry(rn) if a.get("slug") in set(slugs) and isinstance(a.get("fingerprint"), str)}
        for e in _other_keys(pl, rn, keep, who):
            seen.setdefault((e[0], e[1].lower()), e)
    if not seen:
        return
    search = _KeySearch(_key_needles(list(seen.values())))
    # one key may ride in one named file, where _key_allowances grants it and nowhere else (the security rulings on F7 and F21 of the arrival rehearsal,
    # 22 Dec 2026): `allow` maps a path of the stage to the one fingerprint that file may carry; every other key of the list is searched for there as anywhere
    allow = {rel: fp.lower() for rel, fp in (allow or {}).items()}
    searches = {fp: _KeySearch(_key_needles([e for e in seen.values() if e[1].lower() != fp])) for fp in set(allow.values())}
    leave = "this plugin leaves" if plugin else "this package leaves"
    try:
        for f in sorted(stage.rglob("*")):
            if not f.is_file() or f.is_symlink():
                continue
            rel = f.relative_to(stage).as_posix()
            s = searches[allow[rel]] if rel in allow else search
            named = s.hit(rel.encode("utf-8", "replace"))
            found = (*named, rel) if named else s.scan(f.read_bytes(), rel)
            if found:
                role, enc, at = found
                raise Refused(
                    f"{who}: key-travels: {at} holds {role} ({enc}), and {leave} with an open exit: it carries the vouch's three keys (the kin's, the root's, the gardener's), "
                    f"never another of the garden's list, in any encoding (spec-passport §5.2); nothing is written"
                )
    except _Unread as e:
        raise Refused(
            f"{who}: archive-unread: {e}; the file is an archive the builder cannot open, so its content is unknown, and {leave} with an open exit: a package is the whole archive, "
            f"and the search for the garden's other keys cannot be made (spec-passport §5.2); nothing is written"
        ) from None


ATTESTATION_AT = "identity/bunshin-attestation.md"
ATTESTATION_SEAL_AT = "identity/.bunshin-attestation.md.bonsaisig"
LINEAGE_OF = CORE / "skills" / "bonsai-garden-keys" / "bin" / "lineage-of.mjs"  # core's one reader of the record: never a Python copy


def _lineage_exemption(u: Unit, stage: Path, pl: PackageList, keys: str = "published") -> tuple[str, set[str]] | None:
    """The one place a parent's key may ride in a package that leaves with an open exit (the security ruling on F7, 22 Dec 2026): a bunshin's
    attestation at exactly identity/bunshin-attestation.md, with its seal at exactly identity/.bunshin-attestation.md.bonsaisig. Granted only when
    every one of these holds, else None, and key-travels then refuses as it always has:
      - no other bunshin-attestation*.md rides in the package (two parents stay refused, N2), and both files are regular files;
      - core's reader (lineage-of.mjs) reads one parent, one parent fingerprint and the child's fingerprint, none twice, nothing malformed;
      - the child's fingerprint is this kin's, as the registry has it; a row that names a parent names the same one;
      - the parent's fingerprint is the one the registry names for that parent;
      - the seal is the parent's, as owner, under that fingerprint, for that file, and it verifies under the published keys;
      - both files are byte for byte the origin's own (the source body's), as the host's lineage check requires.
    Returns (the parent's fingerprint, the two paths)."""
    att, side = stage / ATTESTATION_AT, stage / ATTESTATION_SEAL_AT
    if not att.exists() and not att.is_symlink():
        return None
    def no(why: str) -> None:
        print(f"  · {u.name}: the attestation's parent key may not ride ({why}); key-travels decides as for any file")
        return None
    others = [f.relative_to(stage).as_posix() for f in stage.rglob("bunshin-attestation*.md") if f.relative_to(stage).as_posix() != ATTESTATION_AT]
    if others:
        return no(f"another attestation rides too: {', '.join(sorted(others))}")
    if att.is_symlink() or side.is_symlink() or not att.is_file() or not side.is_file():
        return no("the attestation and its seal are not both regular files at their places")
    rc, out = _node([str(LINEAGE_OF), str(att)], None)
    try:
        rec = json.loads(out.splitlines()[-1]) if out else {}
    except ValueError:
        rec = {}
    if rc != 0 or rec.get("two") or rec.get("malformed") or rec.get("twice") or not rec.get("parent"):
        return no(f"core's reader did not read one parent: {' '.join(out.split())[:200]}")
    parent, pfp, cfp = rec["parent"], str(rec.get("fingerprint") or "").lower(), str(rec.get("childFingerprint") or "").lower()
    if not re.fullmatch(r"[0-9a-f]{32}", pfp) or not re.fullmatch(r"[0-9a-f]{32}", cfp):
        return no("the record does not give both fingerprints in full")
    row = next((a for a in pl.registry(u.root_name) if a.get("slug") == u.name), {})
    if str(row.get("fingerprint") or "").lower() != cfp:
        return no(f"the record names child {cfp[:8]}, and {u.name}'s key is {str(row.get('fingerprint') or '')[:8]}")
    if row.get("parent") and row.get("parent") != parent:
        return no(f"the row names parent {row.get('parent')!r}, the record {parent!r}")
    known = pl.fingerprints().get(parent) or set()
    if known != {pfp}:
        return no(f"the registry does not name {pfp[:8]} as {parent}'s one key")
    try:
        sd = _shallow(side.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return no("its seal cannot be read")
    if sd.get("signer") != parent or sd.get("role") != "owner" or str(sd.get("fingerprint") or "").lower() != pfp or not str(sd.get("target") or "").endswith("bunshin-attestation.md"):
        return no(f"the seal is {sd.get('signer')!r} as {sd.get('role')!r}, not {parent} as owner under {pfp[:8]}")
    v = verify_seal(att, "sidecar", keys, u.root, pl, owner=parent)
    if v != "ok":
        return no(f"the seal does not verify under the {keys} keys: {v}")
    for rel in (ATTESTATION_AT, ATTESTATION_SEAL_AT):
        src = u.src / rel
        if not src.is_file() or src.read_bytes() != (stage / rel).read_bytes():
            return no(f"{rel} is not byte for byte the origin's")
    print(f"  · {u.name}: the attestation rides with its parent's seal ({parent}, {pfp[:8]}), in that file and its seal only")
    return pfp, {ATTESTATION_AT, ATTESTATION_SEAL_AT}


SHARED_DOCS = ("assets/codex.md", "assets/routines.md", "assets/codex-workshop.md")  # the garden's shared word a body may carry, and nothing else under assets/


def _shared_doc_allowances(u: Unit, stage: Path, pl: PackageList, keys: str = "published") -> dict[str, str]:
    """The bundled shared documents whose tender's key may ride (the security ruling on F21, 22 Dec 2026). AGENTS.md: a shared document keeps the seal
    of the hand that tends it where it lives, and the builder holds each bundled copy to its home byte for byte, which is what makes that seal safe in a
    body. A tender's fingerprint is public; the refusal stops key material leaving, not a seal's signer showing. A document rides with its tender's key
    only when every one of these holds, else key-travels decides as for any file:
      - its path is one of SHARED_DOCS and a destination of this body's bundle, and its seal sits at the matching hidden path;
      - its header says `tended-by: workshop` (the builder refuses that header anywhere off the bundle: the two stay coupled);
      - the document and its seal are byte for byte its home's (a stale tender seal after a re-seal at home is drift, refused);
      - the seal verifies under the keys the build checks against, its signer is the signer of the home copy's seal, in the role that seal names, under
        the one key the registry names for them.
    Returns {path: the tender's fingerprint} for the document and its seal."""
    out: dict[str, str] = {}
    try:
        dests = dict(_bundle(pl, u, True))
    except Refused:
        return out
    for rel in SHARED_DOCS:
        doc = stage / rel
        if rel not in dests or not (doc.exists() or doc.is_symlink()):
            continue
        side_rel = f"{Path(rel).parent.as_posix()}/.{Path(rel).name}.bonsaisig"
        side = stage / side_rel
        def no(why: str) -> None:
            print(f"  · {u.name}: {rel} may not ride with its tender's key ({why}); key-travels decides as for any file")
        src = dests[rel]
        home_side = _sidecar_of(src)
        if doc.is_symlink() or side.is_symlink() or not doc.is_file() or not side.is_file() or home_side is None or not home_side.is_file():
            no("the document and its seal are not both regular files at their places, beside a sealed home copy")
            continue
        fm = FM_RE.match(doc.read_text(encoding="utf-8", errors="replace"))
        if not fm or not re.search(r"^tended-by:[ \t]*[\"']?workshop[\"']?[ \t]*$", fm.group(1), re.M):
            no("its header does not say `tended-by: workshop`")
            continue
        if doc.read_bytes() != src.read_bytes() or side.read_bytes() != home_side.read_bytes():
            no("it is not byte for byte its home's, with its home's seal")
            continue
        try:
            sd = _shallow(side.read_text(encoding="utf-8"))
        except ValueError:
            no("its seal cannot be read")
            continue
        tender, role, fp = sd.get("signer"), sd.get("role"), str(sd.get("fingerprint") or "").lower()
        if not isinstance(tender, str) or role not in ("owner", "custodian") or pl.fingerprints().get(tender) != {fp}:
            no(f"its seal is {tender!r} as {role!r} under {fp[:8]}, not a tender the registry names under that one key")
            continue
        v = verify_seal(doc, "sidecar", keys, u.root, pl, owner=tender, who="tender")
        if v != "ok":
            no(f"its seal does not verify under the {keys} keys: {v}")
            continue
        print(f"  · {u.name}: {rel} rides with its tender's seal ({tender} as {role}, {fp[:8]}), in that file and its seal only")
        out[rel] = out[side_rel] = fp
    return out


def _key_allowances(u: Unit, stage: Path, pl: PackageList, keys: str = "published") -> dict[str, str]:
    """The one list of where a key of the garden's list other than the vouch's three may ride in a package that leaves with an open exit: each entry a path
    and the one fingerprint that file may carry. Two kinds today, each granted by its own checks: a bunshin's attestation and its seal, the parent's
    (_lineage_exemption, F7), and the bundled shared documents and their seals, their tender's (_shared_doc_allowances, F21). A path both would grant to
    different keys is granted to neither."""
    allow: dict[str, str] = {}
    lineage = _lineage_exemption(u, stage, pl, keys)
    grants = [({p: lineage[0] for p in lineage[1]} if lineage else {}), _shared_doc_allowances(u, stage, pl, keys)]
    for g in grants:
        for rel, fp in g.items():
            allow[rel] = fp if allow.get(rel, fp) == fp else ""
    return {rel: fp for rel, fp in allow.items() if fp}


def _refuse_key_travels(u: Unit, stage: Path, pl: PackageList, keys: str = "published") -> None:
    """S2 on a unit's stage (after the includes, beside list-travels): the kin's own keys are the kin's and their shared bodies'; any other key of the
    list only where _key_allowances grants it."""
    _search_for_keys(
        u.name, stage, pl, (u.root_name,), [u.name, *(s for s, _ in _shared_bodies(pl, u.root_name, u.name))], allow=_key_allowances(u, stage, pl, keys)
    )


def _refuse_key_travels_plugin(name: str, travellers: list[Unit], units: list[Unit], stage: Path, pl: PackageList, head_name: str) -> None:
    """S2 on a plugin's whole stage, run when any unit travels (a package is the whole archive). The keys allowed are the three of the vouch and those of the plugin's OWN units (and their shared bodies): a plugin is a team the
    gardener's list chose, and a sibling's identity and seals ride in it as they do (BP17c); the leak is a key of the list that is no unit of this archive, in a unit's file or in the plugin's own files."""
    slugs = [x for t in units for x in (t.name, *(s for s, _ in _shared_bodies(pl, t.root_name, t.name)))]
    _search_for_keys(name, stage, pl, [head_name, *(x.root_name for x in units)], slugs, plugin=name)


def _list_in(stage: Path, pl: PackageList, root_names: Iterable[str]) -> str | None:
    """The first file of `stage` (its path inside it) that is a garden's key list, or None. By its NAME anywhere (a file called garden-attestation…), and by its BYTES under any name
    (the pot's own file of any root named, byte for byte). One scan, for a unit's stage and for a plugin's whole stage (M5), so the two cannot read it differently."""
    lists = []
    for rn in dict.fromkeys(root_names):
        root = pl.roots.get(rn)
        mine = (root / ATTESTATION) if root is not None else None
        if mine is not None and mine.is_file():
            lists.append(mine.read_bytes())
    for f in sorted(stage.rglob("*")):
        if not f.is_file():
            continue
        if "garden-attestation" in f.name or any(f.stat().st_size == len(d) and f.read_bytes() == d for d in lists):
            return f.relative_to(stage).as_posix()
    return None


def _refuse_list_travels(u: Unit, stage: Path, pl: PackageList) -> None:
    """spec-passport §5.2: a package that would hold the vouch (or no key at all) AND the garden's list is refused `list-travels`. The last gate, after the includes: the list is
    found by its name anywhere in the package, and by its bytes under any name (the pot's own file, byte for byte)."""
    rel = _list_in(stage, pl, (u.root_name,))
    if rel is not None:
        raise Refused(
            f"{u.name}: list-travels: {rel} is the garden's key list, and this package leaves with an open exit: it carries the vouch (or, in the origin form, nothing), "
            f"never the list (spec-passport §5.2)"
        )


def _refuse_list_travels_plugin(name: str, travellers: list[Unit], units: list[Unit], stage: Path, pl: PackageList, head_name: str) -> None:
    """spec-passport §5.2, M5 (Mori-shin's R-green of batch 5): a package is the WHOLE ARCHIVE. A plugin is many units, each staged on its own, so the unit gate alone would build a kin with
    an open exit as a vouch package and that kin's sibling of the same garden as P5, the sibling's list in the same archive: the archive would travel with the list. When ANY unit travels, the
    same scan runs over the whole plugin stage (every unit, and the plugin's own files), and a list anywhere in it refuses the build, naming the file, the unit that holds it, and who travels.
    The lists it knows are those of every root a unit comes from AND the plugin's own head root (A3, her second read): the plugin's own files come from there, and its list, copied under another
    name among them, is a list that travels."""
    rel = _list_in(stage, pl, [head_name, *(x.root_name for x in units)])
    if rel is None:
        return
    parts = Path(rel).parts
    holder = parts[1] if len(parts) > 2 and parts[0] == "skills" else None
    who = ", ".join(t.name for t in travellers)
    where = f"held by the unit {holder}" if holder else "among the plugin's own files"
    raise Refused(
        f"{name}: list-travels: {rel} is the garden's key list ({where}), and this plugin leaves with an open exit "
        f"({who}): the traveller carries the vouch (or, in the origin form, nothing), never the list, and a package is the whole archive, so no unit beside it may hold the list either "
        f"(spec-passport §5.2). Build {who} on its own, not inside a plugin"
    )


# The product's own names (A1, Mori-shin's second read of batch 5): "Bonsai Garden", "Bonsai-Garden", the site bon-sai.garden. They name the whole, not the guardian, and a kin's initial memory says them
# as a matter of course. They are taken out (a space in their place) before the search; a bare "Bonsai" still names the guardian and is looked for.
# A6 (Mori-shin's close of batch 5): the name strip is the product's OWN name and nothing after it. What follows `bonsai-garden-` stays in the text and is searched like any word, so `-core`, `-pot`, `-site` and `-runtime`
# read as nothing, and a suffix that is a kin's word is read as that kin (`bonsai-garden-bonsai`, `bonsai-garden-core-tasai`; a repository may be named for a kin, `bonsai-garden-<slug>`:
# a text that names it names the kin, and the kin cuts it in one edit). The gap between "Bonsai" and "Garden" is spaces or ONE line break at most, so a hard-wrapped product name is still the product's name and a
# paragraph break is not (`Bonsai`, a blank line, `Garden` hid the guardian). No list of the repositories: a list is a second master of the repository set (the layers file and the repo registry hold it).
_PRODUCT_NAMES = re.compile(r"bonsai(?:[ \t]+|[ \t]*\n[ \t]*|-)garden|bon-sai\.garden", re.I)
# A6: the edge of a name is a Latin letter, a digit, an underscore or an accented letter, and nothing else. In Python `\w` is Unicode, so kana and kanji are word characters: with `\w` for the edge a Latin name stuck to
# Japanese text (`Tasaiの教え`, `先生Tasai`) had an edge that blocked it, a false yes in the guard whose only job is to stop one. The ranges are À-Ö, Ø-ö, ø-ɏ (Latin-1 Supplement, Latin Extended-A and -B, IPA's first block) and Ḁ-ỿ (Latin Extended Additional).
_WORD_EDGE = "[0-9A-Za-z_À-ÖØ-öø-ɏḀ-ỿ]"


def _refuse_other_kin_in_initial_memory(u: Unit, stage: Path, pl: PackageList) -> None:
    """spec-passport §4 and T2, on the builder's side (the named-exception row). The gate's NAMED exception lets a body carry `memory/initial/`; the exit tool
    reads and hashes only the one suitcase the exit names (T9 refuses a suitcase that names another kin), so any other file of that folder rode as it was: the body's own gate exception
    admitted it in a build that is not the suitcase. In a package that LEAVES with an open exit, a file there that names another kin of the garden (their slug, name, kanji, fingerprint or
    fp8, as a word, not inside a longer one) is REFUSED, naming the file and the word. Refused rather than left out: what a kin carries across is the kin's to cut, not the builder's to edit
    behind them. A package that stays home asks nothing of the folder (the garden's own people may be named in it). Not 'another kin': the kin's own words, and their shared bodies'; the
    GARDENER (a registry row of `type: gardener`: a person, and the home gardener is named in the exit and reads the whole suitcase, §4); the product's own names (_PRODUCT_NAMES, the product's
    name only, A6). The word edge is the Latin letters, the digits, the underscore and the accented ranges (_WORD_EDGE, A6): an accented letter is part of a word, and a kana or a kanji is not, so a
    name stuck to Japanese text is found. A slug under three characters is never searched (a one-letter slug is a folder, `home/<slug>/`, and an abbreviation such as "w/" for "with"); a NAME under three characters
    is, as the registry spells it, in that case, as a whole word (Mori-shin: a one-letter name standing alone as a word names that kin); that kin's fingerprint, fp8 and kanji are searched as for any other."""
    mem = stage / "memory" / "initial"
    if not mem.is_dir():
        return
    mine = {u.name} | {s for s, _ in _shared_bodies(pl, u.root_name, u.name)}
    words: list[tuple[str, str, "re.Pattern[str]"]] = []
    for a in pl.registry(u.root_name):
        slug = a.get("slug")
        if not slug or slug in mine:
            continue
        if a.get("type") == "gardener":
            continue
        for label in ("slug", "name", "kanji", "fingerprint", "fp8"):
            val = a.get(label)
            if not isinstance(val, str) or not val:
                continue
            short = label in ("slug", "name") and len(val) < 3
            if short and label == "slug":
                continue
            edge = ("", "") if label == "kanji" else (f"(?<!{_WORD_EDGE})", f"(?!{_WORD_EDGE})")
            words.append((slug, label, re.compile(edge[0] + re.escape(val) + edge[1], 0 if short else re.I)))
    for f in sorted(mem.rglob("*")):
        if not f.is_file():
            continue
        text = _PRODUCT_NAMES.sub(" ", f.read_text(encoding="utf-8", errors="replace"))
        for slug, label, pat in words:
            hit = pat.search(text)
            if hit:
                raise Refused(
                    f"{u.name}: {f.relative_to(stage).as_posix()} names another kin of the garden ({slug}: their {label}, {hit.group(0)!r}), and this package leaves with an open exit: nothing of any "
                    f"other kin travels (spec-passport T2; §4). Cut the file to what is the kin's own, or take it out of memory/initial/"
                )


def _is_origin(root: Path) -> bool:
    """Is this garden root the origin's own garden? Core's one predicate (isOriginPot), asked through bin/origin-of.mjs, never a
    Python copy of it. Any answer but exit 0 with a boolean is NOT the origin: unclear is planted (Mori-shin, 2026-12-19)."""
    rc, out = _node([str(ORIGIN_OF), "--root", str(root)], None)
    try:
        said = json.loads(out.splitlines()[-1]) if rc == 0 and out else {}
    except ValueError:
        said = {}
    return isinstance(said, dict) and said.get("origin") is True


def _stage_attestation(u: Unit, stage: Path, pl: PackageList, sealer: str) -> list[str] | None:
    """identity/garden-attestation.json: a planted garden's latest key list, the pot's file byte for byte (B10-66, spec §11).

    A root with no garden.json is the origin's own garden, whose kin wake under the published keys: None, nothing written. A
    planted garden (garden.json at its root) must hold an envelope the reader takes, with Bonsai's fingerprint as the root's
    registry holds it (the equality a package at home cannot make, bundle-keys.mjs), and that lists the key the package is sealed
    with: the reader's refusals and a body that lacks the package's own sealing key each REFUSE, naming the row. A list past its
    end date is written and said (*lapsed <day>*), never refused: the check at home reads no clock. Returns the envelope's
    keys (fingerprints) so the seal that is made can be held to them."""
    root = pl.roots[u.root_name]
    if not (root / GARDEN_JSON).is_file():
        return None
    src = root / ATTESTATION
    # the origin's own garden may carry garden.json too (the pot has since 2026-09-27); its keys have one master, the published
    # list, so it carries none of its own (Mori-shin, 2026-12-19, 01MA6TKC0X5N4WG8QX88TWN6CV). Core's one predicate decides; unclear is planted.
    origin = _is_origin(root)
    if origin and src.is_file():
        raise Refused(
            f"{u.name}: {u.root_name!r} is the origin's own garden (pot.json role origin) and holds a {ATTESTATION}: the origin's "
            f"keys have one master, the published list, and a list of its own would be a second; the builder will not choose (take it out)"
        )
    if origin:
        print(f"  · {u.name}: {u.root_name!r} is the origin's own garden: no {ATTESTATION}, its kin wake under the published keys")
        return None
    if not src.is_file():
        raise Refused(
            f"{u.name}: {u.root_name!r} is a planted garden (it has {GARDEN_JSON}) and holds no {ATTESTATION}, the list of its keys "
            f"a package carries to wake from: `attest`, then the gardener's own `attest consent` (the keys skill) first"
        )
    dst = stage / BUNDLE_ENVELOPE
    if dst.exists():
        raise Refused(f"{u.name}: the source already has {BUNDLE_ENVELOPE}; the builder will not overwrite it")
    bonsai = next((a.get("fingerprint") for a in pl.registry(u.root_name) if a.get("slug") == "bonsai"), None)
    if not bonsai:
        raise Refused(
            f"{u.name}: {u.root_name!r}'s registry holds no fingerprint for Bonsai, the guardian's parent: the reader cannot "
            f"hold {ATTESTATION} to it (the seed writes it)"
        )
    known = pl.fingerprints().get(sealer) or set()
    seal_fp = next(iter(known)) if len(known) == 1 else None
    args = [str(BUNDLE_KEYS), "check", str(src), "--parent", bonsai] + (["--seal-fp", seal_fp] if seal_fp and not pl.unsealed else [])
    rc, out = _node(args, None)
    try:
        said = json.loads(out.splitlines()[-1]) if out else {}
    except ValueError:
        said = {}
    if rc != 0 or not said.get("ok"):
        why = "; ".join(f"{x.get('reason')}: {x.get('detail')}" for x in (said.get("problems") or [])[:4]) or " ".join(out.split())[:300]
        raise Refused(f"{u.name}: {src} is refused: {why}; a package that carries it could not wake from it")
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_bytes(src.read_bytes())
    seq, ends = said.get("sequence"), said.get("expires")
    end = "no end date" if not ends else f"ends {ends}" + (f" (lapsed {ends})" if ends < _today() else "")
    print(f"  · {u.name}: {BUNDLE_ENVELOPE} sequence {seq}, {end}")
    print(f"  ! {u.name}: {WHOLE_LIST_LINE}")
    return list(said.get("keys") or [])


def _stage_face_pin(u: Unit, stage: Path) -> None:
    """2026-10-23: the face travels. fill-greeting.py links a face from a faces pin, and in a package the
    script looks at identity/faces.json; with no file there, a standalone install greets with the seal, not the face
    (the gardener's "nice intro with thumbnail"). The pin is the one beside the registry that gave the row, in the
    same root, copied byte for byte with the pin's own seal (the address is provenance, never a verdict, as the
    kit's). The shipped fill-greeting.py's own lookup then runs on the stage and must find the face there, so a pin
    the script would refuse or skip refuses the package here. A root with no pin builds without one, and says so."""
    pin = u.root / FACES_PIN
    if (stage / FACES_ROW).exists():
        raise Refused(f"{u.name}: the source already has {FACES_ROW}; the builder will not overwrite that file")
    fill = stage / GREETING_DIR / "bonsai-garden-greeting" / "scripts" / "fill-greeting.py"
    if u.name == "bonsai-shin":  # Bonsai-shin inherits Bonsai's face (the gardener, 2026-12-30): core's pin travels for them
        heir = CORE / FACES_PIN
        if not _cp(heir, stage / BONSAI_ROW):
            raise Refused(f"{u.name}: {heir} is not committed; a face pin ships only as committed")
        side = _sidecar_of(heir)
        if side is not None:
            _cp(side, stage / Path(BONSAI_ROW).parent / f".{Path(BONSAI_ROW).name}.bonsaisig")
    if not pin.is_file() and u.name == "bonsai-shin":
        return
    if not pin.is_file():
        print(f"  ! {u.name}: no {FACES_PIN} in root {u.root_name!r}: the greeting shows the seal, not the face")
        return
    if not _cp(pin, stage / FACES_ROW):
        raise Refused(f"{u.name}: {pin} is not committed; a face pin ships only as committed")
    side = _sidecar_of(pin)
    if side is not None:
        _cp(side, (stage / FACES_ROW).parent / side.name)  # both are named faces.json, so the sidecar's name holds
    mod = _load(f"_fill_greeting_{u.name}", fill)
    try:
        # Bonsai-shin's own lookup passes a garden's pin over without their opt-in, so their pin is read as any kin's
        url, found = mod.find_face([stage], "any-kin" if u.name == "bonsai-shin" else u.name)
    except mod.Refused as e:
        raise Refused(f"{u.name}: the face pin {pin} would not be read in the package: {e}") from e
    if not url or Path(found).resolve() != (stage / FACES_ROW).resolve():
        raise Refused(f"{u.name}: fill-greeting.py does not find the face in the package ({found})")


COUNTER: Path | None = None  # --counter: the garden's one build counter, when the build names it


def counter_file(out: Path) -> Path:
    """Where this build counts: the counter the build names (one per garden), else build-counter.json in its out."""
    return COUNTER or out / "build-counter.json"


def _next_build(counter: Path, name: str, version: str) -> int:
    try:
        data = json.loads(counter.read_text())
    except Exception:
        data = {}
    n = int(data.get(name, {}).get(version, 0)) + 1
    data[name] = {version: n}  # a new M.m.p resets the count (codex §9)
    counter.parent.mkdir(parents=True, exist_ok=True)
    counter.write_text(json.dumps(data, indent=2, sort_keys=True) + "\n")
    return n


# A body's version moves with its content (the gardener, 2026-10-24: "we should never re-use old version numbers if we
# applied technical patches to a shintai. Otherwise the version number is useless. So, pls bump up the patch number
# *every* time we apply a change."). The owner declares MAJOR.MINOR.PATCH[-label]; the builder counts BUILD, which only
# re-packages one body (a re-seal, a re-pack). The counter keeps, beside each count, the hash of the body it counted
# (`_bodies`, a key no name can take), so a different body under a counted M.m.p is refused: bump the patch.
BODIES_KEY = "_bodies"


def _body_source_hash(u: "Unit", pl: "PackageList") -> str:
    """sha256 over what a body ships from its own folder: every tracked file under the shipped paths inside u.src, by
    path and bytes. Seals are left out (a re-seal is a BUILD, not a change of content); what the builder adds (the stamp,
    the bundle, the greeting kit, the verifier) is not the body's, so it is not in it either."""
    src = u.src.resolve()
    files: set[Path] = set()
    for p in _shipped_paths(u, pl):
        p = Path(p)
        try:
            p.resolve().relative_to(src)
        except ValueError:
            continue  # an include from elsewhere: not this body's own
        if p.is_dir():
            files.update(f.resolve() for f in _tracked_under(p))
        elif p.is_file() and _tracked(p):
            files.add(p.resolve())
    h = hashlib.sha256()
    for f in sorted(files):
        if f.name.endswith(_SIG) or not f.is_file():
            continue
        h.update(f.relative_to(src).as_posix().encode() + b"\0" + hashlib.sha256(f.read_bytes()).digest())
    return h.hexdigest()


def _peek_body_build(counter: Path, name: str, version: str, body: str) -> int:
    """The BUILD this body would take, or Refused: never a used number for a changed body. Writes nothing; the count and
    the hash are recorded only once the package is written (_record_body_build), so a refused run spends no number."""
    try:
        data = json.loads(counter.read_text())
    except Exception:
        data = {}
    n = int((data.get(name) or {}).get(version, 0))
    if n == 0:
        return 1
    seen = ((data.get(BODIES_KEY) or {}).get(name) or {}).get(version)
    if seen is None:
        raise Refused(
            f"{name}: {version} was built {n} time(s) before the builder kept body hashes, so this body cannot be told "
            f"from what shipped as {version}.{n}: bump the patch (the gardener, 2026-10-24: never re-use a version number)"
        )
    if seen != body:
        raise Refused(
            f"{name}: {version} already shipped (build {n}) with a different body: bump the patch, never re-use a version "
            f"number (the gardener, 2026-10-24)"
        )
    return n + 1


def _record_body_build(counter: Path, name: str, version: str, n: int, body: str) -> None:
    try:
        data = json.loads(counter.read_text())
    except Exception:
        data = {}
    data[name] = {version: n}
    data.setdefault(BODIES_KEY, {})[name] = {version: body}
    counter.parent.mkdir(parents=True, exist_ok=True)
    counter.write_text(json.dumps(data, indent=2, sort_keys=True) + "\n")


# What the builder wrote, so it can clear what it wrote last time (the gardener, 2026-10-24: "pls remove any old build
# files automatically when building a new plugin"). Narrow by design: it deletes only files it recorded writing, in the
# out folder, whose bytes are still the ones it wrote; never a file it has no record of, the counter, or this record.
OUTPUTS_RECORD = "build-outputs.json"
OUTPUTS_FORMAT = "bonsai-garden-build-outputs/1"


def _outputs_read(out: Path) -> dict:
    p = out / OUTPUTS_RECORD
    try:
        d = json.loads(p.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {"format": OUTPUTS_FORMAT, "packages": {}}
    except Exception as e:
        raise Refused(f"{p}: the build-outputs record does not read ({e}); refusing to guess what was written") from None
    if d.get("format") != OUTPUTS_FORMAT or not isinstance(d.get("packages"), dict):
        raise Refused(f"{p}: not a {OUTPUTS_FORMAT} record; refusing to guess what was written")
    return d


def _outputs_write(out: Path, d: dict) -> None:
    (out / OUTPUTS_RECORD).write_text(json.dumps(d, indent=2, sort_keys=True) + "\n", encoding="utf-8")


def _remove_recorded(out: Path, name: str, files: dict, why: str) -> None:
    """Remove each recorded file still holding the bytes this builder wrote; name the rest. Every removal is printed."""
    keep = {OUTPUTS_RECORD, counter_file(out).name}
    for fname, sha in sorted(files.items()):
        p = out / fname
        if "/" in fname or "\\" in fname or fname in ("", ".", "..") or fname in keep:
            print(f"  ! {name}: {fname!r} in the build-outputs record is not a file this builder writes; left alone")
            continue
        if not p.is_file():
            continue
        if hashlib.sha256(p.read_bytes()).hexdigest() != sha:
            print(f"  ! {name}: {fname} left in place: its bytes changed since {name}'s build wrote it")
            continue
        p.unlink()
        print(f"  - {name}: removed {fname} ({why})")


def record_outputs(out: Path, name: str, written: list[str]) -> None:
    """After `name` built: drop what its last build wrote and this one did not, and record what this one wrote. A file
    another package recorded and this one now writes changes hands, so it is never removed under the old name."""
    d = _outputs_read(out)
    pk = d["packages"]
    now = {f: hashlib.sha256((out / f).read_bytes()).hexdigest() for f in written if (out / f).is_file()}
    for other, rec in pk.items():
        if other != name:
            for f in now:
                rec.get("files", {}).pop(f, None)
    before = (pk.get(name) or {}).get("files") or {}
    _remove_recorded(out, name, {f: s for f, s in before.items() if f not in now}, "its last build wrote it, this one did not")
    pk[name] = {"files": now}
    _outputs_write(out, d)


def drop_unlisted_outputs(out: Path, names: set[str]) -> None:
    """A build of the whole list: what a package the list no longer names wrote is removed, and its record with it."""
    d = _outputs_read(out)
    for name in sorted(set(d["packages"]) - names):
        _remove_recorded(out, name, (d["packages"][name] or {}).get("files") or {}, "the list no longer names it")
        del d["packages"][name]
    _outputs_write(out, d)


def _manifest(
    stage: Path,
    slug: str,
    owner: str,
    version: str,
    build_id: str,
    kind: str,
    unsealed: str | None = None,
    custodian: str | None = None,
) -> Path:
    """sha256 of every shipped byte. Lifted; `owner` and `kind` added so a standalone skill and a
    plugin can name whose seal the manifest carries. `unsealed` (the core-alone build with no key): the
    reason, written into the manifest, so its own check answers UNSEALED and never ok. It names no source:
    where a package was built from is the release's commit message, never a shipped file (2026-10-21).
    A bytecode cache in the stage refuses: the copy skips one, so any here came by another hand, and sealed in it
    would ship a byproduct of running a script (B10-65, the Kizuna dry run, 2026-10-24)."""
    caches = sorted(
        f.relative_to(stage).as_posix()
        for f in stage.rglob("*")
        if f.is_file() and ("__pycache__" in f.relative_to(stage).parts or f.suffix == ".pyc")
    )
    if caches:
        raise Refused(
            f"{slug}: a bytecode cache in what would be sealed: {', '.join(caches[:4])}{' …' if len(caches) > 4 else ''}"
        )
    files = {}
    for f in sorted(stage.rglob("*")):
        if f.is_file() and f.relative_to(stage).as_posix() not in (
            "MANIFEST.json",
            "MANIFEST.json.bonsaisig",
            ".MANIFEST.json.bonsaisig",
        ):
            files[f"{slug}/{f.relative_to(stage).as_posix()}"] = hashlib.sha256(f.read_bytes()).hexdigest()
    m = stage / "MANIFEST.json"
    data = {
        "slug": slug,
        "owner": owner,
        "kind": kind,
        "version": version,
        "build": build_id,
        "algorithm": "sha256",
        "files": files,
    }
    # No `skill_body` any more (the gardener, 2026-10-26: "remove the fallback. We no longer require it"): the version is
    # written as the app writes it back (2026-10-18), so SKILL.md is held byte for byte like every file, its frontmatter
    # too. An older verifier reads a manifest without the field as exact.
    if unsealed:
        data["unsealed"] = unsealed
    if custodian:  # a newborn's first package: sealed by this guardian as custodian, until the owner's first waking
        data["custodian"] = custodian
    m.write_text(json.dumps(data, indent=2, sort_keys=True) + "\n")
    return m


def _wake_check(
    stage: Path,
    keys: str,
    root: Path,
    script: Path | None = None,
    unsealed: bool = False,
    newborn: bool = False,
    pl: PackageList | None = None,
) -> str | None:
    """None when the package's own check answers as it must, else what it said. Sealed, an owner's: ok. A newborn's,
    held by its guardian: guardian-ok, and nothing else (the gardener, 2026-10-25; an owner build never takes it, and a
    newborn build never takes ok: each word by name, never a prefix). Unsealed: UNSEALED with every file matching, exit
    1 (the integrity line stops on it); an ok there would mean an unsealed package passes."""
    script = script or stage / INTEGRITY_DIR / VERIFY_MANIFEST.name
    rc, out = _node(
        [str(script), "--dir", str(stage), "--keys", keys],
        root if keys == "garden" else None,
        extra_env=key_home_env(stage, keys, root, pl),
    )
    first = (out.splitlines() or ["no output"])[0]
    word = (first.split() or [""])[0]
    if unsealed:
        good = rc == 1 and word == "UNSEALED" and "files match" in first
    elif newborn:
        good = rc == 0 and word == "guardian-ok"
    else:
        good = rc == 0 and word == "ok"
    return None if good else " ".join(out.split())


# ── a package that carries no code ─────────────────────────────────────────────────────────


def newborn_custodian(u: Unit, pl: PackageList) -> str | None:
    """The list entry's `newborn`: the guardian who seals a newborn's first body and package as custodian, under the
    guardian's own key and never in the kin's name, until the kin re-seals as owner at their first waking (AGENTS.md,
    Every kin, the second named exception; the gardener, 2026-10-24). Honoured only for a body the roster says is
    `forming`, and only for the roster's guardian: a kin who has woken seals their own body. None when the entry names
    none."""
    c = u.spec.get("newborn")
    if c is None:
        return None
    if u.kind != "body" or not isinstance(c, str) or not re.fullmatch(r"[a-z0-9][a-z0-9-]*", c) or c == u.owner:
        raise Refused(f"{u.name}: `newborn` names the guardian who seals a newborn body as custodian, not {c!r}")
    row = next((a for a in pl.registry(u.root_name) if a.get("slug") == u.name), {})
    if row.get("status") != "forming":
        raise Refused(
            f"{u.name}: the list names {c} as newborn custodian, but the roster says {u.name} is {row.get('status')!r}, "
            "not forming: a kin who has woken seals their own body"
        )
    kind = next((a for a in pl.registry(u.root_name) if a.get("slug") == c), {}).get("type")
    if kind != "guardian":  # the rule names the guardian, not any keyed kin (Mori-shin's 4, 2026-10-26)
        raise Refused(
            f"{u.name}: the list names {c} as newborn custodian, but only the roster's guardian (the row typed "
            f"`guardian`) seals a newborn's first body, and {c} is {kind!r}"
        )
    if len(pl.fingerprints().get(c) or ()) != 1:
        raise Refused(f"{u.name}: the newborn custodian {c} has no one fingerprint in the list's registries")
    return c


def text_only(u: Unit) -> bool:
    """The list entry's `code`: absent, the package carries its check as code; "none", it carries none. Any other value
    refuses: a mode the builder does not know is never guessed."""
    code = u.spec.get("code")
    if code is None:
        return False
    if code != "none":
        raise Refused(f'{u.name}: the list says `code` is {code!r}; the builder knows only "none" (or no `code` at all)')
    return True


def key_mode(u: Unit) -> str:
    """The list entry's `key`: absent, the check fetches the signer's key from `key-url`; "shipped" (2.23.0), it takes the
    key the package carries and makes no request. A text-only package's option, never beside a `key-url` (two sources of
    one key), and never a value the builder does not know."""
    k = u.spec.get("key")
    if k is None:
        return "fetch"
    if k != "shipped":
        raise Refused(f'{u.name}: the list says `key` is {k!r}; the builder knows only "shipped" (or no `key` at all)')
    if not text_only(u):
        raise Refused(f'{u.name}: `key: shipped` is an option of a text-only package ("code": "none"); a coded one carries its verifier')
    if u.spec.get("key-url") is not None:
        raise Refused(f"{u.name}: `key: shipped` takes the key from the package, and `key-url` names an address: one source of the key; drop `key-url`")
    return "shipped"


def refuse_withdrawn(u: Unit) -> None:
    """2.23.0 briefly had a `face` setting (the card carrying its face as base64); it was withdrawn before release, because a card
    is typed into the widget tool again and 3,560 re-typed characters slipped. A list entry that still names it is refused by
    name, never ignored: the card is the body's own file, its face linked at a pinned commit."""
    if u.spec.get("face") is not None:
        raise Refused(
            f"{u.name}: the list names `face`, and the builder has no such setting (withdrawn in 2.23.0: base64 in a card does "
            f"not survive being typed again); the card is the body's own, its face linked from a jsDelivr address at a full commit"
        )


def card_repo(u: Unit) -> str | None:
    """The list entry's `repo`, `<org>/<repo>` (2.23.0; Mori-shin's should of 2026-10-29): the public repository the card's face is
    linked from. A text-only package's setting; the one image a card may load is then that repository's, at a full commit.
    A card that links an image with no `repo` named is refused by card_findings; a value that is not `<org>/<repo>` is refused here."""
    r = u.spec.get("repo")
    if r is None:
        return None
    if not text_only(u):
        raise Refused(f'{u.name}: `repo` is an option of a text-only package ("code": "none"), whose card links its face; a coded one greets with its kit')
    if not isinstance(r, str) or not re.fullmatch(CARD_REPO, r):
        raise Refused(f"{u.name}: the list says `repo` is {r!r}; it is the public repository the face is linked from, `<org>/<repo>`")
    return r


def stale_words(u: Unit, skill_text: str, shipped: bool) -> list[str]:
    """A SKILL.md that still names a route the package no longer has: with a shipped key, the key by hand and block 3
    (`given-ok`). Each by line and word."""
    words = STALE_SHIPPED if shipped else ()
    out = []
    for i, line in enumerate(skill_text.splitlines(), 1):
        for w in words:
            if w in line.lower():
                out.append(f"{u.name}: SKILL.md line {i} still says {w!r}, a route this package no longer has; the owner rewrites the line and re-seals")
    return out[:6]


# The card's allowlist (2.23.0; Mori-shin's read of 2026-10-29): what a text-only package's assets/greeting.html may hold, and
# nothing else. A blacklist of `<script`, `javascript:` and `https?://` let an inline handler, an entity-hidden javascript: link,
# an SVG <image href>, a protocol-relative load and a <meta http-equiv=refresh> through. The card is small and fixed, so it is
# judged the other way round: the tags below, the attributes below, no script at all, at most one image load, an href that is the
# verify address. Whatever is not on the list is refused by name, and no probe has to be thought of first.
CARD_TAGS = frozenset({"div", "span", "p", "br", "b", "i", "em", "strong", "small", "a", "img", "h2", "h3", "style"})
CARD_ATTRS = frozenset({"class", "role", "aria-label", "data-id", "style", "alt"})  # and href on <a>, src on <img>
CARD_VERIFY = "https://bon-sai.garden/verify/"
# The one image a card may load: the owner's face, from jsDelivr, pinned to a FULL commit of a public repository (a short hash or a
# branch moves under the card); every path segment is letters, digits, `.`, `_` and `-` and never starts with `.`.
CARD_REPO = r"[A-Za-z0-9][A-Za-z0-9-]*/[A-Za-z0-9_-][A-Za-z0-9._-]*"  # <org>/<repo>, as a list entry's `repo` and as a jsDelivr path says it


def _card_face(repo: str | None = None) -> re.Pattern:
    """The pattern of the one image a card may load. With the list entry's own `repo` (`<org>/<repo>`, 2.23.0, Mori-shin's should of
    2026-10-29) it is that repository's and no other's; without, any public repository's (the skill gate holds a package, and a
    package does not say whose repository its face is from)."""
    return re.compile(
        r"https://cdn\.jsdelivr\.net/gh/" + (re.escape(repo) if repo else CARD_REPO) + r"@[0-9a-f]{40}"
        r"/(?:[A-Za-z0-9_-][A-Za-z0-9._-]*/)*[A-Za-z0-9_-][A-Za-z0-9._-]*\.(?:png|jpe?g|webp|gif)"
    )


CARD_FACE = _card_face()
CARD_END_TAG = re.compile(r"</([A-Za-z][A-Za-z0-9]*)>")  # the only end tag a card may hold: bare, with no space, slash or attribute
CARD_CSS_FUNCS = frozenset({"var", "rgb", "rgba", "hsl", "hsla", "calc", "min", "max", "clamp"})
# plain form: double quotes only, and the five HTML space characters (` \t\n\r\f`) between the parts, never `\s`: that is every Unicode space
# on every Python, and a card with one of them (U+2028, a no-break space, a vertical tab) was one the 3.9 parser read as a tag of the
# list and 3.11 and later did not, so the same card shipped on one Python and was refused on another (2.23.1, Fuji-shin's should)
CARD_START_TAG = re.compile(r"<[A-Za-z][A-Za-z0-9]*(?:[ \t\n\r\f]+[A-Za-z][A-Za-z0-9-]*(?:=\"[^\"<>]*\")?)*[ \t\n\r\f]*/?>")


def _card_css(css: str, loads: list[str], face: re.Pattern = CARD_FACE) -> list[str]:
    """What a card's CSS (a `style` attribute, once decoded, or the text of its <style>) may hold: no escape, no comment, no
    at-rule but @media, no function but the list's, and `url()` only as the one face. Every image or file a stylesheet can load
    is named by `url(`, `image-set(`, `image(`, `src(`, `cross-fade(` or `@import`/`@font-face`: none of them is on the list."""
    bad = []

    def one_url(m: re.Match) -> str:  # every url( is judged whole, then taken out, so its `@commit` is not read as an at-rule
        addr = next((g for g in m.groups() if g), "")
        if face.fullmatch(addr):
            loads.append(addr)
        else:
            bad.append(f"a CSS url() that is not the face's pinned jsDelivr address ({addr[:60] or 'unreadable'})")
        return " "

    rest = re.sub(r"(?<![A-Za-z0-9_-])url\(\s*(?:\"([^\"]*)\"|'([^']*)'|([^\s\"')(]*))\s*\)", one_url, css, flags=re.I)
    if re.search(r"(?<![A-Za-z0-9_-])url\(", rest, re.I):
        bad.append("a CSS url( that is not a plain address in parentheses")
        rest = re.sub(r"(?<![A-Za-z0-9_-])url\(", " ", rest, flags=re.I)
    if "\\" in rest:
        bad.append("a backslash in CSS (an escape can spell any name)")
    if "/*" in rest or "<" in rest:
        bad.append("a comment or a `<` in CSS")
    for m in re.finditer(r"@([A-Za-z-]*)", rest):
        if m.group(1).lower() != "media":
            bad.append(f"the CSS at-rule @{m.group(1)}")
    if re.search(r"(?<![A-Za-z0-9_-])(?:behavior|-moz-binding)\s*:", rest, re.I):
        bad.append("a CSS binding or behavior")
    rest = re.sub(r"@media(?![A-Za-z0-9_-])", " ", rest, flags=re.I)
    for m in re.finditer(r"(?<![A-Za-z0-9_-])([A-Za-z_-][A-Za-z0-9_-]*)\(", rest):
        if m.group(1).lower() not in CARD_CSS_FUNCS:
            bad.append(f"the CSS function {m.group(1).lower()}()")
    return bad


class _CardParser(HTMLParser):
    """Reads a card once and says what it holds that is not on the allowlist. Standard library only, and no regex of the old
    scan: a tag is a tag by the parser's own reading, and every `<` in the file must be accounted for by a tag it read."""

    def __init__(self, face: re.Pattern = CARD_FACE) -> None:
        super().__init__(convert_charrefs=False)
        self.face = face
        self.bad: list[str] = []
        self.loads: list[str] = []
        self.css: list[str] = []
        self.in_style = False
        self.n_start = 0  # the tags this parser read, to be held to the plain scan's own count (card_findings)
        self.n_end = 0

    def handle_starttag(self, tag, attrs):
        self.n_start += 1
        raw = self.get_starttag_text() or ""
        if tag not in CARD_TAGS:
            self.bad.append(f"the tag <{tag}>")
            return
        if not CARD_START_TAG.fullmatch(raw):
            self.bad.append(f"a <{tag}> tag not in the card's plain form (double-quoted attributes, no stray character): {raw[:50]!r}")
        if tag == "style":
            self.in_style = True
            if attrs:
                self.bad.append("an attribute on <style>")
        seen = set()
        for name, value in attrs:
            value = value or ""
            if name in seen:
                self.bad.append(f"the attribute {name} twice on <{tag}>")
            seen.add(name)
            if name.startswith("on"):
                self.bad.append(f"the event handler {name} on <{tag}>")
            elif not (name in CARD_ATTRS or (tag == "a" and name == "href") or (tag == "img" and name == "src")):
                self.bad.append(f"the attribute {name} on <{tag}>")
            elif "<" in value or ">" in value:
                self.bad.append(f"a `<` or `>` in {name} on <{tag}>")
            elif name == "href":
                if re.search(r"[\x00-\x20\x7f\\]", value) or not value.startswith(CARD_VERIFY):  # the host ends at the `/` after it
                    self.bad.append(f"an href that is not the verify address ({value[:60]!r})")
            elif name == "src":
                if self.face.fullmatch(value):
                    self.loads.append(value)
                else:
                    self.bad.append(f"an <img> src that is not the face's pinned jsDelivr address ({value[:60]!r})")
            elif name == "style":
                self.bad.extend(_card_css(value, self.loads, self.face))

    handle_startendtag = handle_starttag  # <br/>: the same judgement; the parser then closes it itself

    def handle_endtag(self, tag):
        self.n_end += 1
        if tag not in CARD_TAGS:
            self.bad.append(f"the end tag </{tag}>")
        if tag == "style":
            self.in_style = False

    def handle_data(self, data):
        if self.in_style:
            self.css.append(data)
        elif "<" in data:
            self.bad.append("a `<` that opens no tag the parser read")

    def handle_comment(self, data):
        self.bad.append("an HTML comment")

    def handle_decl(self, decl):
        self.bad.append("a declaration")

    def handle_pi(self, data):
        self.bad.append("a processing instruction")

    def unknown_decl(self, data):
        self.bad.append("a marked section (CDATA)")


def card_findings(card: str, repo: str | None = None, need_repo: bool = False) -> list[str]:
    """Why a card is outside its allowlist, each said: [] when it is inside. Judged for every text-only package, by the builder on
    the stage and by the skill gate on the package (code_findings calls this one definition). `repo` is the list entry's own
    `<org>/<repo>`: the one image is then that repository's, and `need_repo` (the builder's: it has the entry) refuses a card that
    links an image when the entry names none; the skill gate has no entry and holds the generic form.

    One verdict on every Python (Mori-shin's re-read of 2026-10-29: Python 3.9's HTMLParser does not end a <style> at `</style foo>`,
    `</style/>` or `</style x=1>`, as every browser does, and drops what follows unread). The parser's reading is therefore never
    the only one: the card is also read by a plain scan of its own text, and every `<` in it must open a start tag in the plain form
    (double-quoted attributes, a name on the list) or a bare `</tag>` of a name on the list, nothing else (no `</style foo>`, no
    `<!`, no `<?`, no stray `<`); the parser must have read as many start and end tags as the scan did; and it must not end inside
    a style it never saw the end of."""
    face = _card_face(repo)
    p = _CardParser(face)
    try:
        p.feed(card)
        p.close()
    except Exception as e:  # a parser that gives up on a card has not cleared it
        return [f"the card could not be read as the plain form it is held to ({type(e).__name__})"]
    bad = list(p.bad)
    if getattr(p, "cdata_elem", None):
        bad.append(f"a <{p.cdata_elem}> that no plain </{p.cdata_elem}> ends: the rest of the card is style text to this parser and unread")
    starts = ends = 0
    name = re.compile(r"</?([A-Za-z][A-Za-z0-9]*)")
    for m in re.finditer("<", card):
        s, e, n = CARD_START_TAG.match(card, m.start()), CARD_END_TAG.match(card, m.start()), name.match(card, m.start())
        if (s or e) and n and n.group(1).lower() in CARD_TAGS:
            if s:
                starts += 1
            else:
                ends += 1
        else:
            bad.append(f"a `<` that opens no plain start tag or bare </tag> of a tag on the list: {card[m.start() : m.start() + 24]!r}")
    if (starts, ends) != (p.n_start, p.n_end):
        bad.append(f"the parser read {p.n_start} start and {p.n_end} end tags, the plain scan {starts} and {ends}: the card is not read the same way twice")
    if card.rfind("<") > card.rfind(">"):  # a tag left open at the end: some parsers drop it unread, and nothing in the card goes unread
        bad.append("a tag that is never closed, at the end of the card")
    bad.extend(_card_css("".join(p.css), p.loads, face))
    if len(p.loads) > 1:
        bad.append(f"{len(p.loads)} image loads: a card loads its one face and nothing else")
    if need_repo and p.loads and not repo:
        bad.append("the card links an image, and the list entry names no `repo` (<org>/<repo>) to hold it to")
    return list(dict.fromkeys(bad))


class _MarkupParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.why: str | None = None

    def handle_starttag(self, tag, attrs):
        if tag == "script":
            self.why = self.why or "a script in markup"
        for name, value in attrs:
            if re.fullmatch(r"on[a-z0-9_.:-]*", name or ""):
                self.why = self.why or "an event handler in markup"
            v = re.sub(r"[\x00-\x20\x7f]+", "", value or "").lower()  # the parser has decoded the entities; a URL drops these too
            if "javascript:" in v or "vbscript:" in v:
                self.why = self.why or "a javascript: link in markup"

    handle_startendtag = handle_starttag


def markup_findings(raw: bytes) -> str | None:
    """Why an html or svg file is code, or None: a `<script`, an `on...=` handler, a javascript: link, each in the plain form and
    hidden by an entity (`&#106;avascript:`), by whitespace (`java<TAB>script:`) or by case. The blunt scans read the bytes; the
    parser reads what a browser would see, so a form the scans miss is still named."""
    if ACTIVE_CONTENT.search(raw):
        return "a script in markup"
    text = raw.decode("utf-8", "replace")
    if re.search(r"<[^>]*[\s\"'/]on[a-z]+\s*=", text, re.I | re.S):
        return "an event handler in markup"
    m = _MarkupParser()
    try:
        m.feed(text)
        m.close()
    except Exception:
        return "markup the parser could not read"
    return m.why


def code_findings(folder: Path, repo: str | None = None, need_repo: bool = False) -> list[str]:
    """What in a folder is code, each with why: a code suffix, an executable bit, a #! first line, or a script, handler or
    javascript: link in markup (markup_findings), and, for the card, anything outside its allowlist (card_findings). A text-only
    package holds none of it: the builder refuses it on the stage, the skill gate on the package. The card holds no script at all
    (2.23.0): it reaches the widget tool by being typed again, and a script there can speak for the person."""
    found = []
    shipped_check = False
    try:  # 2.24.0: a package whose own line is the shipped one declares exactly one script, its check
        shipped_check = first_body_line((folder / "SKILL.md").read_text(encoding="utf-8")) == TEXT_INTEGRITY_LINE_SHIPPED
    except (OSError, UnicodeDecodeError):
        pass
    for f in sorted(folder.rglob("*")):
        if f.is_symlink() or not f.is_file():
            continue
        raw = f.read_bytes()
        rel = f.relative_to(folder).as_posix()
        if (
            shipped_check
            and rel == CHECK_SCRIPT
            and not f.stat().st_mode & 0o111
            and not raw.startswith(b"#!")
            and SPDX_APACHE in "\n".join(raw.decode("utf-8", "replace").splitlines()[:30])
        ):
            # the one script a package may carry is let through only after it is read (2.24.0, Mori-shin's should 3: a hostile script with
            # the right header passed on the package's own say-so)
            bad = check_script_findings(raw.decode("utf-8", "replace"))
            if bad:
                found.append(f"{rel} (the declared check script, but it {'; '.join(bad[:4])}{f'; and {len(bad) - 4} more' if len(bad) > 4 else ''})")
            continue
        why = (
            "a code suffix"
            if f.suffix.lower() in CODE_SUFFIXES
            else "an executable bit"
            if f.stat().st_mode & 0o111
            else "a #! line"
            if raw.startswith(b"#!")
            else None
        )
        if not why and rel == CARD:  # the card first, by its allowlist: it names what is wrong, and the scan below is its second reader
            bad = card_findings(raw.decode("utf-8", "replace"), repo, need_repo)
            if bad:
                why = "a card outside its allowlist: " + "; ".join(bad[:4]) + (f"; and {len(bad) - 4} more" if len(bad) > 4 else "")
        if not why and f.suffix.lower() in ACTIVE_MARKUP:
            why = markup_findings(raw)
        if why:
            found.append(f"{rel} ({why})")
    return found


SALT_FORM = re.compile(rb"(?<![A-Za-z0-9-])[a-z0-9][a-z0-9-]*-sign#[0-9A-Za-z][0-9A-Za-z-]*")


def _lock_shape(d: object) -> bool:
    """A garden's lock by what it IS (spec-gardeners-keys 6.7, K15): a JSON object that says how its marks are made
    (`mark_digest`, a keyed lock's one top-level field), or one whose `agents` are entities that carry a salt of their own.
    Never by file name: a renamed copy is the same file."""
    if not isinstance(d, dict):
        return False
    if isinstance(d.get("mark_digest"), str):
        return True
    agents = d.get("agents")
    return (
        isinstance(agents, dict)
        and bool(agents)
        and any(isinstance(v, dict) and ("signing_salt" in v or "identity_salt" in v) for v in agents.values())
    )


def _lock_hits(raw: bytes, strings: list[bytes], where: str, depth: int = 0) -> list[str]:
    """Where in `raw` a lock is, named by path (`archive!member` inside an archive, as deep as five): its shape, or one of the
    keyed pot's salt strings, bytewise. A zip and a tar (any compression) are opened and each member read the same way."""
    hits: list[str] = []
    if raw.lstrip()[:1] == b"{" and len(raw) <= 8 * 1024 * 1024:
        try:
            if _lock_shape(json.loads(raw)):
                hits.append(f"{where} (a lock's shape)")
        except Exception:
            pass
    for s in strings:
        if s in raw:
            hits.append(f"{where} (a salt string of the pot's lock)")
            break
    members: list[tuple[str, bytes]] = []
    try:
        if depth < 5 and zipfile.is_zipfile(io.BytesIO(raw)):
            with zipfile.ZipFile(io.BytesIO(raw)) as z:
                members = [(i.filename, z.read(i)) for i in z.infolist() if not i.is_dir() and i.file_size <= 64 * 1024 * 1024]
        elif depth < 5 and len(raw) > 262 and tarfile.is_tarfile(io.BytesIO(raw)):
            with tarfile.open(fileobj=io.BytesIO(raw), mode="r:*") as tf:
                members = [(m.name, tf.extractfile(m).read()) for m in tf.getmembers() if m.isfile() and m.size <= 64 * 1024 * 1024]
    except Exception:
        members = []  # a member that cannot be opened is read as the bytes it is, above
    for name, data in members:
        hits.extend(_lock_hits(data, strings, f"{where}!{name}", depth + 1))
    return hits


def lock_findings(stage: Path, pl: PackageList) -> list[str]:
    """Every file on the stage that carries a garden's lock, by content (keys spec K15, 0.9.7): a lock's shape under any name,
    and a keyed pot's salt strings in any file, inside archives as well. Core's own copies (the verifier, the greeting kit)
    are not the body's and are left to core, as for salts. A package never carries a lock; a refusal names each file."""
    strings = pl.lock_strings()
    found: list[str] = []
    for f in sorted(stage.rglob("*")):
        rel = f.relative_to(stage).as_posix()
        if f.is_symlink() or not f.is_file() or rel.startswith((INTEGRITY_DIR + "/", GREETING_DIR + "/")):
            continue
        found.extend(_lock_hits(f.read_bytes(), strings, rel))
    return found


def salt_findings(stage: Path, u: Unit, pl: PackageList, custodian: str | None = None) -> list[str]:
    """What on the stage carries a signing salt, each with whose: the owner's or a newborn's custodian's exact salt from
    the list's salts file, or any text in a salt's own form (`<slug>-sign#…`). The salt is never printed. Core's own
    copies (the verifier, the greeting kit) are not the body's and are left to core. A text-only package with any of it
    is refused; any other is built and each is named (2.13.2: eleven bodies carry their own salt today)."""
    exact = []
    for who, whose in ((u.owner, "the owner's"), (custodian, "the custodian's")):
        if not who:
            continue
        try:
            exact.append((pl.salt(who).encode(), f"{whose} ({who})"))
        except Refused:  # no salts file, an unsealed build, or a kin whose salt is not locked: the form still answers
            pass
    found = []
    for f in sorted(stage.rglob("*")):
        rel = f.relative_to(stage).as_posix()
        if f.is_symlink() or not f.is_file() or rel.startswith((INTEGRITY_DIR + "/", GREETING_DIR + "/")):
            continue
        raw = f.read_bytes()
        hit = next((whose for salt, whose in exact if salt in raw), None)
        if hit is None and SALT_FORM.search(raw):
            hit = "a salt's form"
        if hit:
            found.append(f"{rel} ({hit})")
    return found


def _text_integrity(u: Unit, pl: PackageList, signer: str | None = None, role: str = "owner", shipped: bool = False) -> str:
    """references/integrity.md for a text-only package: core's template, its frontmatter dropped, filled with the slug,
    who seals the package and in which role (the owner as owner; a newborn's guardian as custodian), that signer's
    fingerprint as the list's registries name it, and the entry's `key-url`, the https address where the signer's raw
    public key is published. The key is fetched from there at wake, never taken from the package; where the room cannot
    fetch, the page names the same address with `.hex`, the key as text, for the person's hand: written to a file
    beside the package's folder and read as bytes, never into the block's source (Mori-shin's HOLD of 2026-10-28), so
    the page ships verbatim and holds no slot for a gate to keep empty. Block 3 is block 2 without the download, for
    a room that refuses block 2 itself; its verifier is block 2's, copied in at `@@VERIFIER@@` (2.20.0)."""
    signer = signer or u.owner
    for what, v in (("slug", u.name), ("signer", signer)):  # 2.22.0: both land in a Python string literal and a file name
        if not isinstance(v, str) or not PLAIN_NAME.fullmatch(v):
            raise Refused(f"{u.name}: the {what} {v!r} is no plain name, and the check page takes it into a Python string")

    def one_fp(slug: str) -> str:
        known = pl.fingerprints().get(slug) or set()
        if len(known) != 1 or not re.fullmatch(r"[0-9a-f]{32}", next(iter(known))):
            raise Refused(f"{u.name}: the list's registries name {len(known)} fingerprint(s) for {slug}, not one")
        return next(iter(known))

    fp, owner_fp = one_fp(signer), one_fp(u.owner)
    if shipped:
        return _text_integrity_shipped(u, pl, signer, role, fp, owner_fp)
    url = u.spec.get("key-url")
    if url is None:  # the default, every package but one: the site's address for the signer's key (2.22.0)
        url = KEY_URL_DEFAULT.format(fp=fp)
    if not isinstance(url, str) or not KEY_URL_OK.fullmatch(url):
        raise Refused(
            f"{u.name}: `key-url` names where the signer's public key is published: an https address of plain path "
            f"characters, each segment of letters, digits, `.`, `_` and `-`, never `.` or `..` (no `%`, `~` or `+`) "
            f"({url!r})"
        )
    if not url.startswith(KEY_HOSTS):
        raise Refused(
            f"{u.name}: `key-url` sits under one of the garden's pinned key addresses, {' or '.join(KEY_HOSTS)}, "
            f"not {url!r}"
        )
    if not url.endswith(".bin"):
        raise Refused(
            f"{u.name}: `key-url` names the raw key and ends in .bin; the check names the same address with .hex for "
            f"the key as text ({url!r})"
        )
    url_hex = url[: -len(".bin")] + ".hex"
    shipped = u.src / "identity" / f"{u.owner}-public-key.bin"
    if shipped.is_file() and hashlib.sha256(shipped.read_bytes()).hexdigest()[:32] != owner_fp:
        raise Refused(f"{u.name}: identity/{shipped.name} is not the key the registry names for {u.owner} ({owner_fp[:8]})")
    if signer == u.owner and url.endswith(f"/identity/{u.owner}-public-key.bin"):
        # the key served from the body's own identity folder (zensai-san, 2026-10-29): the .hex the page names for the
        # person's hand must then sit beside the .bin in the body, holding that key's 64 hex, or the by-hand address 404s
        hexfile = shipped.with_suffix(".hex")
        if not shipped.is_file():
            raise Refused(f"{u.name}: `key-url` names this body's identity/{shipped.name}, and the body holds no such key")
        head = _head_bytes(hexfile)  # 2.22.1: the committed bytes, as the template is held to HEAD; the working copy decides nothing
        if head is None or head.decode("utf-8", "replace").strip() != shipped.read_bytes().hex():
            raise Refused(
                f"{u.name}: `key-url` names this body's identity folder, so the key as text, identity/{hexfile.name} "
                f"(64 hex, committed: the bytes at HEAD), must sit beside identity/{shipped.name} and hold that key: "
                f"the page sends the person there"
            )
    if not _tracked(TEXT_INTEGRITY_TEMPLATE):
        raise Refused(f"{TEXT_INTEGRITY_TEMPLATE} is not committed in core — the check cannot travel")
    if subprocess.run(
        ["git", "-C", str(_repo_top(TEXT_INTEGRITY_TEMPLATE)), "diff", "--quiet", "HEAD", "--", str(TEXT_INTEGRITY_TEMPLATE)],
        capture_output=True,
    ).returncode:  # 2.22.0: a dirty template would ship under a commit the page does not come from
        raise Refused(f"{TEXT_INTEGRITY_TEMPLATE.name} has uncommitted edits in core: the page that ships is the committed one")
    t = TEXT_INTEGRITY_TEMPLATE.read_text(encoding="utf-8")
    m = FM_RE.match(t)
    body = (m.group(2) if m else t).lstrip("\n")
    for k, v in (
        ("@@SLUG@@", u.name),
        ("@@SIGNER@@", signer),
        ("@@ROLE@@", role),
        ("@@KEY_URL_HEX@@", url_hex),
        ("@@KEY_URL@@", url),
        ("@@FINGERPRINT@@", fp),
        ("@@VERIFIER@@", text_verifier(body)),
    ):
        body = body.replace(k, v)
    if "@@" in body:
        raise Refused(f"{TEXT_INTEGRITY_TEMPLATE.name}: a placeholder the builder does not fill is left in it")
    return body  # no comment: a stranger's review flags one, and the manifest says where the page came from


def _committed_template(path: Path) -> str:
    """A template of core's as committed: tracked, and not changed since HEAD (a dirty one would ship under a commit the
    page does not come from), its frontmatter dropped."""
    if not _tracked(path):
        raise Refused(f"{path} is not committed in core — the check cannot travel")
    if subprocess.run(
        ["git", "-C", str(_repo_top(path)), "diff", "--quiet", "HEAD", "--", str(path)], capture_output=True
    ).returncode:
        raise Refused(f"{path.name} has uncommitted edits in core: the page that ships is the committed one")
    t = path.read_text(encoding="utf-8")
    m = FM_RE.match(t)
    return (m.group(2) if m else t).lstrip("\n")


def _shipped_pin(u: Unit, pl: PackageList, signer: str, fp: str, owner_fp: str) -> None:
    """The refusals of `key: shipped` (2.23.0), shared by the page and the script: the key is the one the body carries,
    committed, and it must be the pinned one: its fingerprint is the check's, and a key for another is refused here, never
    discovered at wake."""
    if signer != u.owner:
        raise Refused(
            f"{u.name}: `key: shipped` on a newborn's package: the key that seals it is the guardian's ({signer}), "
            f"not a key the body carries; the kin's own key is shipped once the kin has re-sealed as owner"
        )
    if u.owner != u.name:
        raise Refused(f"{u.name}: `key: shipped` ships identity/{u.name}-public-key.bin, the body's own key; its owner is {u.owner}")
    keyname = f"{u.owner}-public-key.bin"
    head = _head_bytes(u.src / "identity" / keyname)
    if head is None:
        raise Refused(f"{u.name}: `key: shipped`, and identity/{keyname} is not committed in the body: there is no key to carry")
    got = hashlib.sha256(head).hexdigest()[:32]
    if len(head) != 32 or got != owner_fp:
        raise Refused(
            f"{u.name}: identity/{keyname} is not the key the registry pins for {u.owner}: it has fingerprint {got[:8]} "
            f"and is {len(head)} bytes, the pin is {owner_fp[:8]} ({owner_fp}); the page pins one key and ships one file"
        )


def _text_integrity_shipped(u: Unit, pl: PackageList, signer: str, role: str, fp: str, owner_fp: str) -> str:
    """references/integrity.md for `key: shipped`: the words of the check, from core's shipped template, filled with the signer
    and the fingerprint the registries pin. Since 2.24.0 it holds no code: the check is scripts/integrity/check.py
    (`_check_script`), so the Python a stranger runs is a file under its own licence and not a fenced block of a document."""
    _shipped_pin(u, pl, signer, fp, owner_fp)
    body = _committed_template(TEXT_INTEGRITY_TEMPLATE_SHIPPED)
    for k, v in (("@@SIGNER@@", signer), ("@@FINGERPRINT@@", fp)):
        body = body.replace(k, v)
    if "@@" in body:
        raise Refused(f"{TEXT_INTEGRITY_TEMPLATE_SHIPPED.name}: a placeholder the builder does not fill is left in it")
    return (
        f'---\nid: {derived_id(u.name, TEXT_INTEGRITY_DOC)}\ntitle: "{u.name}: the integrity check, in words (generated by core\'s package.py; the check is {CHECK_SCRIPT})"\n'
        f"type: meta\ntended-by: {u.owner}\ncreated: {GENERATED_DATES[0]}\nupdated: {GENERATED_DATES[1]}\n---\n" + body
    )


def _check_script(u: Unit, pl: PackageList, signer: str, role: str, fp: str) -> str:
    """scripts/integrity/check.py for `key: shipped` (2.24.0): core's frame (CHECK_TEMPLATE), block 1 of the fetch template and
    the one verifier, both spliced from assets/text-integrity.md (one master each: written once, never hand-copied), filled
    with the slug, the signer, the role and the fingerprint the registries pin. A frame's leading comment block (its own id) is
    dropped, so the generated file carries no id of the template's."""
    if not _tracked(CHECK_TEMPLATE):
        raise Refused(f"{CHECK_TEMPLATE} is not committed in core — the check cannot travel")
    if subprocess.run(
        ["git", "-C", str(_repo_top(CHECK_TEMPLATE)), "diff", "--quiet", "HEAD", "--", str(CHECK_TEMPLATE)], capture_output=True
    ).returncode:
        raise Refused(f"{CHECK_TEMPLATE.name} has uncommitted edits in core: the script that ships is the committed one")
    main = _committed_template(TEXT_INTEGRITY_TEMPLATE)
    frame = re.sub(r"\A# ---\n(?:#.*\n)*?# ---\n", "", CHECK_TEMPLATE.read_text(encoding="utf-8"), count=1)
    m1 = re.search(r"^## 1\..*?^```bash\npython3 -I - <<'EOF'\n(.*?)^EOF\n```", main, re.S | re.M)
    if not m1 or "@@BLOCK1@@" not in frame:
        raise Refused(f"{TEXT_INTEGRITY_TEMPLATE.name} holds no block 1 to share, or {CHECK_TEMPLATE.name} no slot for it")
    for k, v in (
        ("@@BLOCK1@@", m1.group(1).rstrip("\n")),
        ("@@VERIFIER@@", text_verifier(main)),
        ("@@SLUG@@", u.name),
        ("@@SIGNER@@", signer),
        ("@@ROLE@@", role),
        ("@@FINGERPRINT@@", fp),
    ):
        frame = frame.replace(k, v)
    if "@@" in frame:
        raise Refused(f"{CHECK_TEMPLATE.name}: a placeholder the builder does not fill is left in it")
    if SPDX_APACHE not in "\n".join(frame.splitlines()[:30]):
        raise Refused(f"{CHECK_TEMPLATE.name}: the generated script carries no `{SPDX_APACHE}` line in its first 30")
    bad = check_script_findings(frame)  # the second reader, on the script this build writes: a master that does more than the check is refused
    if bad:
        raise Refused(f"{CHECK_TEMPLATE.name}: the script it generates is not the check: it " + "; ".join(bad[:6]) + (f"; and {len(bad) - 6} more" if len(bad) > 6 else ""))
    return (
        f"# ---\n# id: {derived_id(u.name, CHECK_SCRIPT)}\n# title: {u.name} integrity check (generated by core's package.py)\n"
        f"# type: script\n# tended-by: {u.owner}\n# created: {GENERATED_DATES[0]}\n# updated: {GENERATED_DATES[1]}\n# ---\n" + frame
    )


def derived_id(slug: str, what: str) -> str:
    """The `id:` a generated document or script carries (2.24.0). A file the build writes into a kin's source must be sealable
    there, and a seal needs an id of the file's own (the template's id is the template's: two documents sharing an id is worse
    than a stale path). The id is generated, never typed: 16 characters of the sha256 of (what, slug) after core's 2026-10-30
    timestamp, so it is the same on every run, differs per kin and per file, and `ulid.py check` accepts it."""
    h = int.from_bytes(hashlib.sha256(f"bonsai-generated:{what}:{slug}".encode()).digest()[:10], "big")
    alpha = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
    return "01M65XW25Z" + "".join(alpha[(h >> (5 * i)) & 31] for i in range(16))


def _sidecar_paths(rel: str) -> tuple[str, ...]:
    d, _, n = rel.rpartition("/")
    return tuple((d + "/" if d else "") + s for s in _sidecar_names(n))


def generated_files(u: Unit, pl: PackageList, signer: str | None = None, role: str = "owner") -> dict[str, bytes]:
    """Every file the build writes into a shipped-key text-only package that is not a copy of a source file, as bytes, by path in
    the body. 2.24.0, the gardener, 2026-10-30: *every file we bundle is in the source of the repo as well*. Core is the one master
    of each (the templates, the marker, the row, the skeleton); `--write-generated` writes them into the body, the owner reviews,
    re-seals and commits, and the build holds the committed bytes to these, so a copy cannot drift and nothing ships that the
    repository does not show. Not here, on purpose: MANIFEST.json and its seal (the hash of the stamped package and the time of
    the seal cannot exist before the build) and the packaged SKILL.md (the stamp and the translated frontmatter: its body is held
    to the source's by hash)."""
    signer = signer or u.owner
    fp_of = lambda slug: next(iter(pl.fingerprints().get(slug) or {""}))  # noqa: E731
    fp, owner_fp = fp_of(signer), fp_of(u.owner)
    for what, v in (("slug", u.name), ("signer", signer)):
        if not isinstance(v, str) or not PLAIN_NAME.fullmatch(v):
            raise Refused(f"{u.name}: the {what} {v!r} is no plain name, and the check takes it into a Python string")
    if not re.fullmatch(r"[0-9a-f]{32}", fp) or not re.fullmatch(r"[0-9a-f]{32}", owner_fp):
        raise Refused(f"{u.name}: the list's registries do not name one fingerprint for {signer}")
    _shipped_pin(u, pl, signer, fp, owner_fp)
    shipped_marker = _marker(os.path.relpath(u.src.resolve(), _repo_top(u.src)), True, True)
    files = {
        TEXT_INTEGRITY_DOC: _text_integrity_shipped(u, pl, signer, role, fp, owner_fp).encode("utf-8"),
        CHECK_SCRIPT: _check_script(u, pl, signer, role, fp).encode("utf-8"),
        "agents/registry.json": shipped_marker.encode("utf-8"),
        REGISTRY_ROW: _registry_entry_text(u, pl, True).encode("utf-8"),
        "memory/MEMORY.md": _skeleton(u.name, "MEMORY.md", True).encode("utf-8"),
    }
    if "memory/working-state.md" not in (u.spec.get("initial-memory") or []):  # else it is a copy of the body's own, listed
        files["memory/working-state.md"] = _skeleton(u.name, "working-state.md", True).encode("utf-8")
    return files


# What a package may hold that is not a byte-for-byte copy of a file the source tracks: named, each with its reason, and said in
# the build's output, never silent (2.24.0).
PROVENANCE_EXCEPTIONS = {
    "MANIFEST.json": "the hash of every shipped byte, the stamp and the build number among them: it cannot exist before the build",
    ".MANIFEST.json.bonsaisig": "the manifest's seal: made at the build, over the manifest",
    "SKILL.md": "the build's stamp line and the translated frontmatter are of the build; its body is held to the source's by hash",
    ".SKILL.md.bonsaisig": "the packaged SKILL.md is sealed afresh, since it is not the source's bytes",
}


def provenance_findings(u: Unit, stage: Path, strict: bool | None = None) -> list[str]:
    """2.24.0 (the gardener, 2026-10-30: *"make sure we check that we do have all files we bundle in the build are in the source
    code of the repo as well"*): every file on the stage is (a) a copy the builder recorded from a tracked file of the unit's own
    source or of core (byte for byte, SOURCE_OF), or (b) written by the build and committed in the unit's source at HEAD with
    the very same bytes (`--write-generated` writes them), or (c) one of the named PROVENANCE_EXCEPTIONS. `strict` (a text-only
    package; any other whose list entry says `"provenance": "strict"`) refuses the rest, file by file, with the reason; otherwise
    the files that are in none of the three are said in the build's output and the build goes on, so a package not yet held to it
    is never silent about what it ships that its source does not hold. Returns the refusals."""
    strict = bool(strict) or u.spec.get("provenance") == "strict"
    srcroot, coreroot = u.src.resolve(), CORE.resolve()
    recorded = {k: v for k, v in SOURCE_OF.items()}
    problems, said = [], []
    for f in sorted(stage.rglob("*")):
        if not f.is_file():
            continue
        rel = f.relative_to(stage).as_posix()
        if rel in PROVENANCE_EXCEPTIONS:
            continue
        frm = recorded.get(str(f.resolve()))
        if frm is not None:
            try:
                ok_root = any(frm.resolve().is_relative_to(r) for r in (srcroot, coreroot)) if hasattr(Path, "is_relative_to") else True
            except OSError:
                ok_root = False
            if frm.read_bytes() != f.read_bytes():
                problems.append(f"{u.name}: {rel} differs from {frm} (the staged copy is not its source's bytes)")
            elif strict and not ok_root and not _tracked(frm):
                problems.append(f"{u.name}: {rel} is copied from {frm}, which is not tracked in a repository")
            continue
        head = _head_bytes(u.src / rel)
        if head is None:
            (problems if strict else said).append(
                f"{rel} is not in {u.name}'s source tree at HEAD: the build wrote it, and a reader of the repository cannot see it "
                f"(`package.py --write-generated`, then the owner reviews, re-seals and commits)"
            )
        elif head != f.read_bytes():
            (problems if strict else said).append(
                f"{rel} differs from the copy committed in {u.name}'s source: the committed copy is stale or edited "
                f"(`package.py --write-generated` writes the fresh one)"
            )
    for rel, why in PROVENANCE_EXCEPTIONS.items():
        if (stage / rel).is_file() and strict:
            print(f"  ~ {u.name}: {rel} is not in the source, by name: {why}")
    if said:
        print(f"  ! {u.name}: {len(said)} file(s) ship that the source does not hold as shipped: " + "; ".join(said[:6]) + (" …" if len(said) > 6 else ""))
    return [f"{u.name}: " + p if not p.startswith(u.name) else p for p in problems]


def code_files(folder: Path) -> list[str]:
    """The files of a folder that are code by name or by form: a code suffix, a #! line or an executable bit."""
    out = []
    if (folder / ".git").exists():  # a checkout: what the repository tracks, not its hooks, caches or installed modules
        r = subprocess.run(["git", "-C", str(folder), "ls-files", "-z"], capture_output=True)
        names = [folder / n for n in r.stdout.decode("utf-8", "replace").split("\0") if n] if r.returncode == 0 else []
    else:
        names = sorted(folder.rglob("*"))
    for f in names:
        if f.is_symlink() or not f.is_file():
            continue
        if f.suffix.lower() in CODE_SUFFIXES or f.stat().st_mode & 0o111 or f.read_bytes()[:2] == b"#!":
            out.append(f.relative_to(folder).as_posix())
    return out


def licence_problems(folder: Path, code: list[str] | None = None, need_texts: bool = True) -> list[str]:
    """2.24.0, the gardener's signed clearance (code Apache 2.0; lore, rites, processes, terms and methodologies CC BY-SA 4.0):
    a folder that carries code carries LICENSE (core's Apache 2.0 text, byte for byte), every script an
    `SPDX-License-Identifier: Apache-2.0` line before its first 30 lines are over, and, since its lore is CC BY-SA, the
    LICENSE-CC-BY-SA-4.0 text and LICENSING.md, the map of which path is which. One definition, called by the build (the stage),
    by the skill gate (the package) and by `--audit-licence` (any folder)."""
    code = code_files(folder) if code is None else code
    out = []
    if not code and not need_texts:
        return out
    for name, sha in LICENCE_FILES.items():
        p = folder / name
        if not p.is_file():
            out.append(f"{name} is missing: the licence text must travel with the code it covers")
        elif hashlib.sha256(p.read_bytes()).hexdigest() != sha:
            out.append(f"{name} is not the licence text (its bytes are not core's {name})")
    if not (folder / LICENSING_MAP).is_file():
        out.append(f"{LICENSING_MAP} is missing: the map of which path is under which licence")
    for rel in code:
        raw = (folder / rel).read_bytes()
        if (folder / rel).suffix.lower() in (".pyc", ".dll", ".so", ".dylib", ".exe", ".jar", ".wasm"):
            continue  # compiled: its source carries the line
        head = "\n".join(raw.decode("utf-8", "replace").splitlines()[:30])
        if SPDX_APACHE not in head:
            out.append(f"{rel} carries no `{SPDX_APACHE}` line in its first 30")
    return out


def licence_text_problems(folder: Path) -> list[str]:
    """2.24.1, Fuji-shin's should of 2026-10-30: a file at a package's root named like one of the two licence texts that is there
    with other bytes than core's own. Refused in every build, held or not: the byte pin was a refusal only for a held package, so a
    package that was not held and included a LICENSE with other bytes shipped it with one `!` line."""
    return [
        f"{name} is not the licence text (its bytes are not core's {name})"
        for name, sha in LICENCE_FILES.items()
        if (folder / name).is_file() and hashlib.sha256((folder / name).read_bytes()).hexdigest() != sha
    ]


def licence_held(name: str, spec: dict, text: bool = False) -> bool:
    """Whether a package's licence is held: always for a text-only package (`text`, since it goes to a stranger) and for an entry that
    says `"licence": "split"`. A `licence` the builder does not know (2.24.1) is refused by name, never read as not held: a typo of
    `split` would otherwise switch the guard off in silence."""
    v = spec.get("licence")
    if v is not None and v != "split":
        raise Refused(f'{name}: the list says `licence` is {v!r}; the builder knows only "split" (or no `licence` at all)')
    return text or v == "split"


def licence_findings(u: Unit, stage: Path, text: bool) -> list[str]:
    """The licence rule on a stage. Held (refused) for every text-only package, since it goes to a stranger, and for any entry that
    says `"licence": "split"`; for the rest the gaps are said in the output (a package not yet held is never silent). A licence text
    with other bytes is refused in every build (2.24.1)."""
    held = licence_held(u.name, u.spec, text)  # `text` here: the caller passes whether the package is held
    wrong = licence_text_problems(stage)
    if wrong and not held:  # a held package names it among its gaps, below
        return [f"{u.name}: {'; '.join(wrong)}: a file that carries a licence text's name carries that text, whatever the package declares"]
    found = licence_problems(stage, need_texts=held)
    if not found:
        return []
    if held:
        return [f"{u.name}: the licence split is not held (the gardener's signed clearance: code Apache 2.0, lore CC BY-SA 4.0): " + "; ".join(found[:8]) + (" …" if len(found) > 8 else "")]
    print(f"  ! {u.name}: ships code with no declared licence: {len(found)} gap(s), e.g. " + "; ".join(found[:3]))
    return []


def licence_plugin_findings(name: str, cfg: dict, stage: Path) -> list[str]:
    """2.24.1: a plugin is a package, and its root is where the licence texts travel for every skill inside it. The same rule as
    licence_findings, read on the plugin's stage: the texts at its root exactly, the split held where the config declares it,
    the gaps said where it does not."""
    held = licence_held(name, cfg)
    wrong = licence_text_problems(stage)
    if wrong and not held:  # a held plugin names it among its gaps, below
        return [f"{name}: {'; '.join(wrong)}: a file that carries a licence text's name carries that text, whatever the package declares"]
    found = licence_problems(stage, need_texts=held)
    if not found:
        return []
    if held:
        return [f"{name}: the licence split is not held (the gardener's signed clearance: code Apache 2.0, lore CC BY-SA 4.0): " + "; ".join(found[:8]) + (" …" if len(found) > 8 else "")]
    print(f"  ! {name}: ships code with no declared licence: {len(found)} gap(s), e.g. " + "; ".join(found[:3]))
    return []


TEXT_VERIFIER_FROM, TEXT_VERIFIER_TO = "# Ed25519, verify only", "\nok = verify("


def text_verifier(page: str) -> str:
    """The verifier as the template writes it once, in block 2: from its first comment to the line that calls it. Block 3,
    the same check where the room refuses block 2 (2.20.0), takes it at `@@VERIFIER@@`, so the page carries one verifier
    twice and the template keeps one master; two copies that could drift would be the house failure."""
    a, b = page.find(TEXT_VERIFIER_FROM), page.find(TEXT_VERIFIER_TO)
    if a < 0 or b < a:
        raise Refused(f"{TEXT_INTEGRITY_TEMPLATE.name}: block 2 carries no verifier to copy into block 3")
    return page[a:b]


def core_wake_check(stage: Path, keys: str, root: Path | None, newborn: bool = False) -> str | None:
    """A text-only package's check by CORE's verifier: it carries no verifier of its own to run, so core's
    verify-manifest.mjs is set beside core's signer in a temp folder, as check-shintai-conformance.py sets it, and asked
    about the package. None when it says ok (guardian-ok for a newborn's, `newborn`), else what it said."""
    with tempfile.TemporaryDirectory(prefix="bonsai-core-wake-") as tmp:
        shutil.copy2(VERIFY_MANIFEST, Path(tmp) / VERIFY_MANIFEST.name)
        (Path(tmp) / "bonsai-garden-sign").symlink_to(SIGN_DIR, target_is_directory=True)
        return _wake_check(stage, keys, root, script=Path(tmp) / VERIFY_MANIFEST.name, newborn=newborn)


def run_page_blocks(stage: Path, name: str) -> str | None:
    """A shipped-key package's check, run on the package that ships (Mori-shin's read, 2026-10-29: the build's own check is core's
    verifier, never the package's own, so a check that failed at every wake could ship). Offline, so it is free to do here. Since
    2.24.0 the check is the script, scripts/integrity/check.py: the stage is copied under the slug, as the archive unpacks, and
    the script is run in it as a room runs it (`python3 -I scripts/integrity/check.py` from the base directory): the room's own
    shell and python3 (this one, by a shim), a plain PATH, no PYTHON or BONSAI variable. None when it prints `1 ok` and then
    `2 ok` and exits 0, else what was said."""
    page = (stage / TEXT_INTEGRITY_DOC).read_text(encoding="utf-8")
    if "python3 -I scripts/integrity/check.py" not in page or re.search(r"^```bash\n(?!python3 -I scripts/integrity/check.py\n```)", page, re.M):
        return "the page does not say to run `python3 -I scripts/integrity/check.py` and nothing else, or still carries a code block"
    with tempfile.TemporaryDirectory(prefix="bonsai-page-run-") as tmp:
        pkg = Path(tmp) / name
        shutil.copytree(stage, pkg, symlinks=True)
        shim, home = Path(tmp) / "bin", Path(tmp) / "home"
        shim.mkdir()
        home.mkdir()
        (shim / "python3").write_text(f'#!/bin/sh\nexec "{sys.executable}" "$@"\n', encoding="utf-8")
        (shim / "python3").chmod(0o755)
        env = {k: v for k, v in os.environ.items() if not k.startswith(("PYTHON", "BONSAI_"))}
        env.update(PATH=f"{shim}:/usr/bin:/bin", HOME=str(home), TMPDIR=tmp)
        try:
            r = subprocess.run(["bash", "-c", "python3 -I scripts/integrity/check.py"], cwd=str(pkg), env=env, capture_output=True, text=True, timeout=120)
        except subprocess.TimeoutExpired:
            return "the check did not finish in 120 seconds"
        said = (r.stdout + r.stderr).strip()
        lines = said.splitlines()
        if r.returncode != 0 or len(lines) != 2 or not lines[0].startswith("1 ok") or not lines[1].startswith("2 ok"):
            return f"the check printed {said[:300]!r} (exit {r.returncode}), not `1 ok` and `2 ok`"
    return None


def _gate(args: list[str], extra_env: dict[str, str] | None = None) -> tuple[bool, str]:
    r = subprocess.run([sys.executable, *args], capture_output=True, text=True, env={**os.environ, **(extra_env or {})})
    return r.returncode == 0, (r.stdout + r.stderr).rstrip()


def _zip(stage: Path, archive: Path, wrapper: str | None) -> None:
    bad = sorted(
        f.relative_to(stage).as_posix()
        for f in stage.rglob("*")
        if f.is_file()
        and not UPLOAD_PATH_OK.match(
            f"{wrapper}/{f.relative_to(stage).as_posix()}" if wrapper else f.relative_to(stage).as_posix()
        )
    )
    if bad:
        raise Refused(
            f"{archive.stem}: the upload refuses these paths (only A-Z a-z 0-9 . - _ /): "
            + ", ".join(bad[:8])
            + (" …" if len(bad) > 8 else "")
        )
    if archive.exists():
        archive.unlink()
    # Every entry is 0644, or 0755 where the file is executable: never the stage's own mode. A mode git does not track
    # reached the archive (a rewrite had left 79 body files owner-only, 0600), and the bon-sai-team 1.5.1 upload was
    # refused (400, 2026-10-25) while every plugin the app had taken carried none.
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as z:
        for f in sorted(stage.rglob("*")):
            if f.is_file():
                rel = f.relative_to(stage).as_posix()
                info = zipfile.ZipInfo.from_file(f, f"{wrapper}/{rel}" if wrapper else rel)
                info.external_attr = (stat.S_IFREG | (0o755 if f.stat().st_mode & 0o111 else 0o644)) << 16
                info.compress_type = zipfile.ZIP_DEFLATED
                z.writestr(info, f.read_bytes())


def upload_length(s: str) -> int:
    """A string's length as the upload counts it: UTF-16 units, so a character outside the BMP counts twice."""
    return len(s.encode("utf-16-le")) // 2


def _verifier_pages(src: Path, home: Path) -> None:
    """Of the verifier's reference pages, the ones a program that travels sends its reader to (`references/<page>`), each with its seal. The
    others (and PAGES_AT_HOME) belong to core's own signing skill: in a kin's package nobody is ever sent
    to them, and each is two of the 200 files a skill may hold (28 Dec 2026, Bonsai's unit at 201). Called after the programs are staged."""
    said = "\n".join(f.read_text(encoding="utf-8") for f in [*home.rglob("*.mjs"), home.parent / VERIFY_MANIFEST.name])
    named = set(re.findall(r"references/([A-Za-z0-9._-]+\.md)", said)) - PAGES_AT_HOME
    for page in sorted(named):
        if (src / page).is_file() and not _cp_sealed(src / page, home / "references" / page):
            raise Refused(f"core's verifier is incomplete: {src / page} is not committed")
    if not (home / "references").is_dir():
        raise Refused("core's verifier names none of its reference pages: the rule that picks them has gone blind")


def _within_file_ceiling(where: str, folder: Path) -> None:
    """Refuse a skill folder of more files than the app takes, before anything is zipped."""
    n = sum(1 for f in folder.rglob("*") if f.is_file())
    if WARN_UNIT_FILES <= n <= MAX_UNIT_FILES:
        print(f"  ! {where}: {n} files, and a skill may hold {MAX_UNIT_FILES}: a new file and its seal are two")
    if n > MAX_UNIT_FILES:
        seals = sum(1 for f in folder.rglob("*.bonsaisig") if f.is_file())
        raise Refused(
            f"{where}: {n} files ({seals} of them seals), over the {MAX_UNIT_FILES} a skill may hold: the Claude app "
            "refuses it"
        )


# ── the four kinds ─────────────────────────────────────────────────────────────────────────


def package_unit(u: Unit, out: Path, pl: PackageList, keys: str, review: bool) -> dict:
    stage = _stage_base() / u.name
    s = stage_unit(u, stage, pl, keys, review, counter_file(out))
    ok, msg = _gate(
        [str(SKILL_GATE), "--packaged", str(stage), "--keys", keys]
        + (["--garden", str(u.root)] if keys == "garden" else [])
        + (["--unsealed"] if pl.unsealed else []),
        key_home_env(stage, keys, u.root, pl),  # the gate is told where the signer's key lives (2.24.8)
    )
    if not ok:
        raise Refused(f"{u.name}: skill gate FAIL\n{msg}")
    _within_file_ceiling(u.name, stage)
    archive = out / f"{u.name}.zip"
    _zip(stage, archive, u.name)
    if u.kind == "body":
        ok, msg = _gate([str(SHINTAI_GATE), "--packaged", str(archive)])
        if not ok:
            archive.unlink(missing_ok=True)
            raise Refused(f"{u.name}: shintai gate FAIL\n{msg}")
    ceiling = int(u.spec.get("max-bytes", MAX_ARCHIVE_BYTES))
    if archive.stat().st_size > ceiling:
        size = archive.stat().st_size
        archive.unlink(missing_ok=True)
        raise Refused(f"{u.name}: archive is {size:,} B, over the {ceiling:,} B ceiling")
    shutil.copy2(archive, out / f"{u.name}.skill")
    s.update(
        archive=str(archive),
        bytes=archive.stat().st_size,
        files=len(zipfile.ZipFile(archive).namelist()),
        outputs=[archive.name, f"{u.name}.skill"],
    )
    return s


def plugin_version_findings(version: str | None, stage: Path) -> list[str]:
    """2.24.5 (Tasai, 2026-11-03, on Fuji-shin's hold on bon-sai-team 1.5.4): the plugin's README said `v1.5.0` twice from 1.5.0 on and
    nothing read it, because the version lock holds every kin body and never the plugin's own root. A plugin's version is plugin.json's,
    one number. A version that a file at the plugin root presents in the plugin's own major line must be that number, by the lock's own
    rule (check-shintai-conformance.py's token and its MAJOR line: a minor bump would launder every stale mention into another
    document's). Read: every Markdown file directly under the root (the README), as the lock reads prose, and the top-level `version` of
    every JSON file at the root and in `.claude-plugin/` (the manifest the builder writes is checked where it is written). A version of
    another MAJOR line (core 2.24, a body's 3.0) is that document's own and passes; skills/, agents/ and shared/ are held by their
    own gates. The rule is the lock's, the major number only: in a 1.x plugin a root README that names another 1.y.z (a sign 1.5.5, say) is
    refused; name the document without a number. One finding per mention, naming file, line and value; none when the plugin names no
    version."""
    m = re.match(r"^(\d+)\.(\d+)\.(\d+)", version or "")
    if m is None:
        return []
    want, major = ".".join(m.groups()), m.group(1)
    found: list[str] = []
    for f in sorted(stage.iterdir()):
        if not (f.is_file() and f.suffix == ".md" and not f.name.startswith(".")):
            continue
        for n, line in enumerate(f.read_text(encoding="utf-8", errors="replace").splitlines(), 1):
            for tok in GATE_MOD._VERSION_TOKEN_RE.finditer(line):
                t3 = re.match(r"^(\d+)\.(\d+)\.(\d+)", tok.group(1))
                if t3 and t3.group(1) == major and ".".join(t3.groups()) != want:
                    found.append(f"{f.name}:{n} says v{tok.group(1)}")
    for f in sorted([*stage.glob("*.json"), *(stage / ".claude-plugin").glob("*.json")]):
        if f.name == "MANIFEST.json":
            continue
        try:
            data = json.loads(f.read_text(encoding="utf-8"))
        except ValueError:
            continue
        v = data.get("version") if isinstance(data, dict) else None
        if isinstance(v, str) and v != version:
            found.append(f"{f.relative_to(stage).as_posix()} says version {v}")
    return found


def package_plugin(spec: dict, out: Path, pl: PackageList, keys: str, review: bool, write_units: bool = False) -> dict:
    """A plugin is configuration over the same units: skills/<name>/ each staged by stage_unit,
    plus plugin.json and named files, plus a root MANIFEST.json sealed by the plugin's owner."""
    cfg = spec
    if "config" in spec:
        cfg = {**json.loads(pl.ref(spec["config"]).read_text(encoding="utf-8")), **spec}
    name, owner = cfg["name"], cfg["owner"]
    stage = _stage_base() / f"{name}.plugin"
    if stage.exists():
        shutil.rmtree(stage)
    (stage / ".claude-plugin").mkdir(parents=True)
    src_pj = json.loads(pl.ref(cfg["plugin-json"]).read_text(encoding="utf-8"))
    pj = {k: v for k, v in src_pj.items() if k in PLUGIN_JSON_KEYS}
    extra = {k: v for k, v in src_pj.items() if k not in PLUGIN_JSON_KEYS}
    if isinstance(pj.get("repository"), dict):  # the schema wants a string
        extra["repository"] = pj["repository"]
        pj["repository"] = pj["repository"].get("url") or ""
        if not pj["repository"]:
            del pj["repository"]
    # Branding the schema accepts (19 Dec 2026, `claude plugin validate` 2.1.144): author takes name, email and url. A plugin that
    # names its author without a url gets the plugin's homepage, so the publisher line carries an address. `icon`, `logo` and
    # `publisher` are not in the schema (refused by the validator) and stay out; see the plugin's bonsai-plugin.json.
    if isinstance(pj.get("author"), dict) and not pj["author"].get("url"):
        pj["author"]["url"] = pj.get("homepage") or "https://bon-sai.garden"
    desc = pj.get("description") or ""
    if upload_length(desc) > MAX_PLUGIN_DESCRIPTION:
        raise Refused(
            f"{name}: plugin.json's description is {upload_length(desc)} characters; the upload takes at most "
            f"{MAX_PLUGIN_DESCRIPTION} (shorten it at its source, {cfg['plugin-json']})"
        )
    (stage / ".claude-plugin" / "plugin.json").write_text(json.dumps(pj, indent=2, ensure_ascii=False) + "\n")
    if extra:
        (stage / "bonsai-plugin.json").write_text(json.dumps(extra, indent=2, ensure_ascii=False) + "\n")
        print(
            f"  ! {name}: plugin.json keys outside the schema moved to bonsai-plugin.json: {', '.join(sorted(extra))}"
        )
    for dest, ref in (cfg.get("files") or {}).items():
        p = pl.ref(ref)
        if p.is_dir():
            # a whole tracked tree (the MCP server, 2026-10-05): only what git tracks, nothing
            # skipped by name, and a tombstone anywhere in it is refused like a named one
            srcs = [f for f in _tracked_under(p) if not _skipped(f.relative_to(p.resolve()))]
            if not srcs:
                raise Refused(f"{name}: {ref} is a directory with no tracked file — nothing to ship")
            for f in srcs:
                if f.suffix == ".md" and re.search(r"^status:\s*moved", f.read_text("utf-8", errors="replace"), re.M):
                    raise Refused(
                        f"{name}: {ref}/{f.relative_to(p.resolve())} is a tombstone (status: moved) "
                        f"— refusing to ship a redirect stub"
                    )
                _cp(f, stage / dest / f.relative_to(p.resolve()))
            continue
        if not p.is_file():
            raise Refused(f"{name}: {ref} is not there")
        if re.search(r"^status:\s*moved", p.read_text("utf-8", errors="replace"), re.M):
            raise Refused(f"{name}: {ref} is a tombstone (status: moved) — refusing to ship a redirect stub")
        if not _cp(p, stage / dest):
            raise Refused(f"{name}: {ref} is not committed — a plugin ships only tracked files")
    # the same refusal every body stage gets (Tasai's hard requirement, 2026-09-24), over the plugin's
    # own files too: a tree copied in whole could carry a key a named file never would
    keyish = [
        q.relative_to(stage).as_posix()
        for q in stage.rglob("*")
        if q.is_file() and (KEY_NAME.search(q.name) or KEY_BLOCK.search(q.read_bytes()))
    ]
    if keyish:
        raise Refused(f"{name}: key material reached the plugin stage — refused: {', '.join(keyish)}")
    units: list[Unit] = []
    for b in cfg.get("bodies") or []:
        root = b.get("root") or cfg.get("root")
        slugs = pl.roll(b["roll"], root) if "roll" in b else [b["slug"]]
        skip = b.get("skip") or {}  # {slug: reason}: a roll member carried elsewhere
        for slug in slugs:
            if slug in skip:
                print(f"  · {name}: {slug} left out of the {b.get('roll', 'list')} roll: {skip[slug]}")
                continue
            a = next((x for x in pl.registry(root) if x.get("slug") == slug), {})
            if str(a.get("shintai", "")).startswith("shared:"):
                continue  # travels inside their parent's vessel (registry shintai: shared:<parent>)
            units.append(resolve_body(pl, root, slug, {**cfg.get("body-defaults", {}), **b}))
    for sref in cfg.get("skills") or []:
        sspec = sref if isinstance(sref, dict) else {"skill": sref}
        units.append(resolve_skill(pl, sspec["skill"], sspec))
    summaries = []
    for u in units:
        s = stage_unit(u, stage / "skills" / u.name, pl, keys, review, counter_file(out))
        ok, msg = _gate(
            [str(SKILL_GATE), "--packaged", str(stage / "skills" / u.name), "--keys", keys]
            + (["--garden", str(u.root)] if keys == "garden" else [])
            + (["--unsealed"] if pl.unsealed else [])
        )
        if not ok:
            raise Refused(f"{name}: skills/{u.name}: skill gate FAIL\n{msg}")
        if u.kind == "body":
            ok, msg = _gate([str(SHINTAI_GATE), "--packaged", str(stage / "skills" / u.name)])
            if not ok:
                raise Refused(f"{name}: skills/{u.name}: shintai gate FAIL\n{msg}")
        _within_file_ceiling(f"{name}: skills/{u.name}", stage / "skills" / u.name)
        summaries.append(s)
    # M5: a plugin is ONE package. Each unit passed the last gate on its own stage; when any unit travels (an open exit), the gate runs again over the WHOLE plugin stage, so a sibling's list
    # (a body of the same garden, built as P5 beside it) cannot ride in the archive that leaves with the vouch
    head_name = cfg.get("root") or next(iter(pl.roots))  # where the plugin's own files and its owner come from
    travellers = [x for x, sm in zip(units, summaries) if sm.get("travels")]
    if travellers:
        _refuse_list_travels_plugin(name, travellers, units, stage, pl, head_name)
        _refuse_key_travels_plugin(name, travellers, units, stage, pl, head_name)  # S2 over the whole archive: a sibling's key is a key of the list that travels
    for problem in licence_plugin_findings(name, cfg, stage):
        raise Refused(problem)
    # 2.24.5: the plugin's own root names no other version of its line (a README that said v1.5.0 for four releases)
    plugin_findings = plugin_version_findings(pj.get("version"), stage)
    if plugin_findings:
        raise Refused(
            f"{name}: the plugin is {pj.get('version')}, and its root says another version of its line: "
            + "; ".join(plugin_findings)
            + f" (the version is plugin.json's, one number: name none in a README, or the plugin's own; {cfg['plugin-json']})"
        )
    head_root = pl.roots[head_name]
    top = _repo_top(head_root)
    build_id = f"{pj.get('version', '0.0.0')}-{_dt.datetime.now(_dt.timezone.utc).strftime('%Y%m%dT%H%MZ')}"
    source = f"{top.name}@{_git(top, 'rev-parse', '--short', 'HEAD')}" + (
        "+uncommitted" if any(s["source"].endswith("+uncommitted") for s in summaries) else ""
    )
    # the root marker, as every skill folder gets: a v2 seal names its file's address from the
    # nearest agents/registry.json, and a plugin staged in a temp dir had none, so its MANIFEST
    # could not be sealed at all (NO_SEAL_ROOT, masked by the signing gate as "not a seal v2
    # payload"; found 2026-09-27 by the Bonsai discussion seat). It also stops a root search at
    # the plugin, so the wake check can never borrow keys from a garden above it.
    if (stage / "agents").exists():
        raise Refused(f"{name}: the plugin stage already has agents/; the builder will not overwrite it")
    (stage / "agents").mkdir()
    (stage / "agents" / "registry.json").write_text(_marker(None))
    if pl.unsealed:
        manifest = _manifest(stage, name, owner, pj.get("version", "0.0.0"), build_id, "plugin", unsealed=UNSEALED_WHY)
        fp = "unsealed"
    else:
        manifest = _manifest(stage, name, owner, pj.get("version", "0.0.0"), build_id, "plugin")
        fp = seal_as_owner(manifest, owner, pl, head_root, f"{name}/MANIFEST.json", keys, head_root)
    probe = next((stage / "skills" / s["name"] / INTEGRITY_DIR / VERIFY_MANIFEST.name for s in summaries), None)
    if probe is None:
        raise Refused(f"{name}: a plugin with no skill has nothing to check itself with")
    r = _wake_check(stage, keys, head_root, probe, unsealed=pl.unsealed)
    if r is not None:
        raise Refused(f"{name}: the plugin's own integrity check says: {r}")
    claude = shutil.which("claude")
    if claude:
        r = subprocess.run([claude, "plugin", "validate", str(stage)], capture_output=True, text=True)
        if r.returncode != 0 or "Validation passed" not in r.stdout + r.stderr:
            raise Refused(
                f"{name}: `claude plugin validate` fails the staged plugin: "
                + " ".join((r.stdout + r.stderr).split())[-400:]
            )
    else:
        print(f"  ! {name}: NOT validated — no `claude` CLI on PATH to run `claude plugin validate`")
    archive = out / f"{name}.plugin"
    _zip(stage, archive, None)
    ceiling = int(cfg.get("max-bytes", 40 * 1024 * 1024))
    if archive.stat().st_size > ceiling:
        size = archive.stat().st_size
        archive.unlink(missing_ok=True)
        raise Refused(f"{name}: plugin is {size:,} B, over the {ceiling:,} B ceiling")
    shutil.copy2(archive, out / f"{name}.zip")  # the upload takes .zip only; same bytes
    # --units (W's A4, 2026-10-18: a sealed bonsai.skill ships as the plugin carries it): each skill the plugin bundles,
    # written as its own <name>.skill from the plugin's own stage, after the plugin passed every gate. The same bytes,
    # the same seals: no second stamp, no second build of one unit to drift from the first.
    unit_archives = []
    if write_units:
        for u in units:
            ua = out / f"{u.name}.skill"
            _zip(stage / "skills" / u.name, ua, u.name)
            unit_archives.append(ua.name)
    return {
        "name": name,
        "owner": owner,
        "build": build_id,
        "source": source,
        "sealed_by": fp[:8],
        "archive": str(archive),
        "bytes": archive.stat().st_size,
        "files": len(zipfile.ZipFile(archive).namelist()),
        "skills": [s["name"] for s in summaries],
        "units": unit_archives,
        "outputs": [archive.name, f"{name}.zip", *unit_archives],
        "pending": [p for s in summaries for p in s.get("pending", [])],
    }


PASSPORT_RULE = (
    "every kin whose body holds a passport is also packaged by name, as a single body, for travel "
    "(the gardener, 2026-12-21: \"All kin with passports also require individual skill/zip packaged shintai's for travel. "
    "that is the new rule\")"
)


def passport_holders_unnamed(pl: PackageList) -> list[tuple[str, str]]:
    """→ [(slug, root)] for every kin, in ANY root of the list that holds a registry (not only the roots the list names in
    `registries`), whose body holds identity/passport.json and who is not packaged by name as a single body from that
    same root: a `kind: body` entry for that slug and root, or a `kind: bodies` roll of that root, which the builder
    expands into single body jobs. A plugin or a team plugin's roll does not count: the rule asks for a single package
    beside it. Read from the tree at run time, never from a list kept by hand, so a new passport cannot be forgotten.
    A shared body (`shintai: shared:<parent>`) has no body of its own to package and is not asked for; its parent is.
    A registered arrival (a row with `carried-from`) is not asked for either: it is installed here as the owner-sealed
    package it arrived as, and this host neither builds it nor may seal it (the security read, 21 Dec)."""
    named: set[tuple[str, str]] = set()
    for p in pl.data.get("packages") or []:
        if p.get("kind") == "body" and p.get("slug") and p.get("root"):
            named.add((p["slug"], p["root"]))
        elif p.get("kind") == "bodies" and p.get("roll") and p.get("root"):
            # a roll member who also has a body entry is built from that entry only (expand skips them on the roll,
            # by slug), so the roll names them nowhere: only that entry's (slug, root) counts
            explicit = {q.get("slug") for q in pl.data.get("packages") or [] if q.get("kind") == "body"}
            try:
                named.update((s, p["root"]) for s in pl.roll(p["roll"], p["root"]) if s not in explicit)
            except Refused:
                pass  # the roll's own refusal is expand's to report; its members are then not named
    out: list[tuple[str, str]] = []
    order = list(pl.data.get("registries") or []) + [r for r in pl.roots if r not in (pl.data.get("registries") or [])]
    for r in order:
        if r not in pl.roots or not (pl.roots[r] / "agents" / "registry.json").is_file():
            continue
        for a in pl.registry(r):
            slug = a.get("slug")
            if not slug or str(a.get("shintai", "")).startswith("shared:"):
                continue
            if a.get("carried-from"):  # a registered arrival: installed as the package it came as, sealed by its owner; not built here
                continue
            if (pl.roots[r] / (a.get("path") or f"agents/{slug}") / "identity" / "passport.json").is_file() and (slug, r) not in named:
                out.append((slug, r))
    return out


def expand(pl: PackageList, only: set[str] | None) -> list[tuple[str, dict]]:
    """→ [(kind, spec)] with every roll expanded; refusal of a missing vessel happens at resolve."""
    jobs = []
    # a roll member the list ALSO names as their own body is packaged once, from that explicit entry
    # (Bonsai, on the crew roll, lives in core; the roll resolved him in another root and refused;
    # Jisai, 2026-09-27)
    explicit = {p.get("slug") for p in pl.data.get("packages") or [] if p.get("kind") == "body"}
    for p in pl.data.get("packages") or []:
        kind = p.get("kind")
        if kind == "bodies":
            try:
                slugs = pl.roll(p["roll"], p["root"])
            except Refused as e:
                jobs.append(("refused", {"name": p.get("name", p["roll"]), "why": str(e)}))
                continue
            shared = {a["slug"] for a in pl.registry(p["root"]) if str(a.get("shintai", "")).startswith("shared:")}
            for s in slugs:
                if s in shared:
                    continue  # travels inside their parent's vessel
                if s in explicit:
                    print(f"  · {s}: on the {p['roll']} roll and named as their own body; packaged once, from that entry")
                    continue
                # a roll-wide spec, with the list's per-slug overrides on top (e.g. one body's max-bytes)
                over = (p.get("overrides") or {}).get(s) or {}
                jobs.append(
                    ("body", {**{k: v for k, v in p.items() if k != "overrides"}, **over, "slug": s, "name": s})
                )
        elif kind in ("body", "skill", "plugin"):
            if kind == "body" and "spec-from" in p:
                # one spec for a vessel that is packaged both alone and inside a plugin
                cfg = json.loads(pl.ref(p["spec-from"]).read_text(encoding="utf-8"))
                found = [b for b in cfg.get("bodies") or [] if b.get("slug") == p.get("slug")]
                if len(found) != 1:
                    jobs.append(
                        (
                            "refused",
                            {
                                "name": p.get("slug"),
                                "why": f"{p.get('slug')}: spec-from {p['spec-from']} holds {len(found)} spec(s) for it, not one",
                            },
                        )
                    )
                    continue
                p = {**found[0], **p}
            if kind == "plugin" and "config" in p and not p.get("name"):
                p = {**p, "name": json.loads(pl.ref(p["config"]).read_text(encoding="utf-8")).get("name")}
            jobs.append((kind, {**p, "name": p.get("name") or p.get("slug") or p.get("skill")}))
        else:
            jobs.append(("refused", {"name": str(p), "why": f"unknown package kind {kind!r}"}))
    if only:
        jobs = [j for j in jobs if j[1]["name"] in only]
        missing = only - {j[1]["name"] for j in jobs}
        for m in sorted(missing):
            jobs.append(("refused", {"name": m, "why": f"{m}: the list does not name it"}))
    # the passport rule is checked on every run, whatever --only asks for. An unnamed holder refuses the WHOLE run before
    # anything is built: the build jobs are dropped, so nothing is written and no build number is spent
    unnamed = passport_holders_unnamed(pl)
    if unnamed:
        jobs = []
    for slug, r in unnamed:
        jobs.append(
            (
                "refused",
                {
                    "name": f"{slug} (passport)",
                    "why": f"{slug} holds a passport ({r}:{slug}'s identity/passport.json) and the list does not name them "
                    f'as their own body: add {{"kind": "body", "slug": "{slug}", "root": "{r}"}}; {PASSPORT_RULE}',
                },
            )
        )
    return jobs


INTEGRITY_OPENING = "> **Integrity first.**"  # how every integrity line opens, the canonical two and a kin's own wording


def write_integrity_line(path: Path, text_only: bool = False, newborn: bool = False, shipped: bool = False) -> str:
    """Insert (or keep) INTEGRITY_LINE, or with `text_only` TEXT_INTEGRITY_LINE, or with `newborn` NEWBORN_INTEGRITY_LINE,
    as the first body line of a SOURCE SKILL.md. Any other line standing first that opens like one (another canonical
    line, or a kin's own wording) is replaced, never left under a second (zensai-san's SKILL.md, 2026-10-26: a
    near-canonical line was stacked); a line that was not canonical is printed whole, for the owner to read what went.
    The plain line written over the newborn's is the kin's first waking (AGENTS.md, Every kin). The owner reviews and
    re-seals; this never seals."""
    lines = {
        "text": TEXT_INTEGRITY_LINE,
        "shipped": TEXT_INTEGRITY_LINE_SHIPPED,
        "newborn": NEWBORN_INTEGRITY_LINE,
        "plain": INTEGRITY_LINE,
    }
    kind = ("shipped" if shipped else "text") if text_only else "newborn" if newborn else "plain"
    line, others = lines[kind], [v for k, v in lines.items() if k != kind]
    text = path.read_text(encoding="utf-8")
    m = FM_RE.match(text)
    if not m:
        raise SystemExit(f"{path}: no frontmatter")
    body = m.group(2)
    first, _, rest = body.partition("\n")
    if first == line:
        return "already first"
    if first in others:
        body, said = rest, "replaced"
    elif first.startswith(INTEGRITY_OPENING):
        body, said = rest, f"replaced, and it was not the canonical line; the owner reads what went: {first}"
    else:
        said = "written"
    new = text[: len(text) - len(m.group(2))] + line + "\n\n" + body.lstrip("\n")
    path.write_text(new, encoding="utf-8")
    return said


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--list", type=Path, help="the package list (the pot's); none: core's own plugin, core alone")
    ap.add_argument(
        "--salts",
        type=Path,
        help="core alone: the garden's locked-salts file, to seal as each owner through the signing gate; "
        "none: an UNSEALED LOCAL BUILD, said",
    )
    ap.add_argument("--only", nargs="+", help="package only these names from the list")
    ap.add_argument(
        "--keys",
        choices=("published", "garden"),
        default="published",
        help="who vouches for seals: the published keys (default) or each source root, named",
    )
    ap.add_argument("--out", type=Path, help="output directory (default: the list's `out`)")
    ap.add_argument(
        "--review",
        action="store_true",
        help="allow uncommitted sources; stamps +uncommitted; for an owner's review, never upload",
    )
    ap.add_argument(
        "--counter",
        type=Path,
        help="the garden's one build counter (default: build-counter.json in the output directory); name it so every "
        "build of one garden, a release in its own folder too, counts on one file",
    )
    ap.add_argument(
        "--leave-out",
        type=Path,
        help="a plain list of this checkout's files its release leaves out, one path per line; required unless the "
        "checkout carries a release manifest at its root",
    )
    ap.add_argument(
        "--units",
        action="store_true",
        help="with a plugin: also write each skill it bundles as its own <name>.skill, from the plugin's own stage "
        "(the plugin's unit to the byte, no second stamp)",
    )
    ap.add_argument("--write-integrity-line", nargs="+", type=Path, metavar="SKILL.md")
    ap.add_argument(
        "--write-generated",
        action="store_true",
        help='with --list and --only: write into the body\'s source every file the build generates for a shipped-key text-only '
        "package (the check script, its page, the marker, the registry row, the memory index), so the repository shows what "
        "ships; the owner reviews, re-seals and commits (2.24.0)",
    )
    ap.add_argument(
        "--audit-licence",
        nargs="+",
        type=Path,
        metavar="DIR",
        help="read-only: hold each folder (an unpacked package, a checkout) to the licence rule and say every gap: the Apache text, "
        "an SPDX line on every script, the CC BY-SA text and the map (2.24.0)",
    )
    ap.add_argument(
        "--text-only",
        action="store_true",
        help='with --write-integrity-line: the line of a package that carries no code (a list entry\'s "code": "none")',
    )
    ap.add_argument(
        "--key",
        choices=("shipped",),
        help='with --write-integrity-line --text-only: the line of a package that carries its own key (a list entry\'s '
        '"key": "shipped"); without it, the line of a package that fetches its key',
    )
    ap.add_argument(
        "--newborn",
        action="store_true",
        help="with --write-integrity-line: the line of a newborn's first body, held by the garden's guardian as custodian "
        "(a list entry's \"newborn\"); the plain line written back is the kin's first waking",
    )
    a = ap.parse_args()
    global COUNTER
    COUNTER = a.counter.resolve() if a.counter else None

    if a.text_only and not a.write_integrity_line:
        ap.error('--text-only goes with --write-integrity-line; a build reads "code": "none" from the list entry')
    if a.key and not (a.write_integrity_line and a.text_only):
        ap.error('--key goes with --write-integrity-line --text-only; a build reads "key" from the list entry')
    if a.newborn and not a.write_integrity_line:
        ap.error('--newborn goes with --write-integrity-line; a build reads "newborn" from the list entry')
    if a.newborn and a.text_only:
        ap.error("--newborn and --text-only name two lines; a text-only recipe names the sealing role itself")
    if a.write_integrity_line:
        who = "the guardian re-seals as custodian" if a.newborn else "the owner re-seals"
        for p in a.write_integrity_line:
            print(f"  {write_integrity_line(p, a.text_only, a.newborn, a.key == 'shipped'):<14} {p}   ({who}: SKILL.md.bonsaisig)")
        return 0
    if a.audit_licence:
        bad = 0
        for d in a.audit_licence:
            code = code_files(d)
            gaps = licence_problems(d, code)
            nospdx = [r for r in code if f"no `{SPDX_APACHE}`" in "".join(g for g in gaps if g.startswith(r + " "))]
            print(f"{d}: {len(code)} code file(s), {len(nospdx)} without an SPDX line, {len(gaps)} gap(s)")
            for g in gaps[:12]:
                print(f"    {g}")
            if len(gaps) > 12:
                print(f"    … and {len(gaps) - 12} more")
            bad += bool(gaps)
        return 1 if bad else 0
    if a.write_generated:
        if not (a.list and a.only):
            ap.error("--write-generated needs --list and --only <name>: the generated files are the list entry's")
        pl = PackageList(a.list)
        wrote = []
        for kind, spec in expand(pl, set(a.only)):
            if kind != "body":
                ap.error(f"--write-generated is for a body (a text-only kin); {spec.get('name')} is a {kind}")
            u = resolve_body(pl, spec["root"], spec["slug"], spec)
            if not (text_only(u) and key_mode(u) == "shipped"):
                ap.error(f'{u.name}: --write-generated is for a list entry that says "code": "none" and "key": "shipped"')
            for rel, data in generated_files(u, pl, u.owner, "owner").items():
                dst = u.src / rel
                state = "unchanged" if dst.is_file() and dst.read_bytes() == data else "written" if not dst.exists() else "rewritten"
                if state == "rewritten" and rel == "memory/working-state.md":  # a body's own working state is never overwritten
                    state = "kept"
                    print(f"  ! {u.name}: {rel} is the body's own and differs from the empty skeleton the package ships: list it as initial-memory, or replace it by hand")
                if state not in ("unchanged", "kept"):
                    dst.parent.mkdir(parents=True, exist_ok=True)
                    dst.write_bytes(data)
                wrote.append((u.name, rel, state, dst))
        for n, rel, state, dst in wrote:
            print(f"  {state:<10} {n}: {rel}   ({dst})")
        print(f"{sum(s not in ('unchanged', 'kept') for _, _, s, _ in wrote)} file(s) changed in the source: the owner reviews each, re-seals it (sign-sidecar), and commits")
        return 0
    if a.list:
        if a.salts:
            ap.error("--salts is for the core-alone build; a package list names its own signing-salts")
        pl = PackageList(a.list)
    else:
        # core alone: core's own plugin from this checkout; anything else is a garden's, and its list says so
        core_name = json.loads(CORE_PLUGIN_CONFIG.read_text(encoding="utf-8"))["name"]
        if a.only and set(a.only) != {core_name}:
            ap.error(
                f"--list is required to package anything but core's own plugin ({core_name}): "
                f"{', '.join(sorted(set(a.only) - {core_name}))} belongs to a garden's package list"
            )
        pl = PackageList.core_alone(a.salts)
    out = (a.out or pl.ref(pl.data.get("out") or "")).resolve()
    out.mkdir(parents=True, exist_ok=True)
    if pl.unsealed:  # the first line, so neither a reader nor the stranger walk can miss it
        print(
            f"{UNSEALED_FIRST}: no owner's key named (core alone, no --salts), so no packaged SKILL.md and no "
            "MANIFEST.json is sealed. The integrity line in each SKILL.md stops on it, by design; only the owners' "
            "sealed release replaces it (README, Start here)."
        )
    leave_line = load_leave_out(a.leave_out)  # before anything is staged; exits if no list can answer
    print(
        f"Packages -> {out}\n  list: {pl.path}{'  (core alone: no package list)' if not a.list else ''}\n"
        f"  keys: {a.keys}{'  · REVIEW (uncommitted allowed)' if a.review else ''}"
        f"{'  · UNSEALED' if pl.unsealed else ''}\n  counter: {counter_file(out)}\n{leave_line}\n"
    )
    refused, done, named = [], [], set()
    for kind, spec in expand(pl, set(a.only) if a.only else None):
        name = spec["name"]
        named.add(name)
        try:
            if kind == "refused":
                raise Refused(spec["why"])
            if kind == "body":
                s = package_unit(resolve_body(pl, spec["root"], spec["slug"], spec), out, pl, a.keys, a.review)
            elif kind == "skill":
                s = package_unit(resolve_skill(pl, spec["skill"], spec), out, pl, a.keys, a.review)
            else:
                s = package_plugin(spec, out, pl, a.keys, a.review, write_units=a.units)
        except Refused as e:
            refused.append(str(e))
            for ext in (".zip", ".skill", ".plugin"):
                (out / f"{name}{ext}").unlink(missing_ok=True)
            print(f"  {name:<26} REFUSED (nothing left for it)")
            LIST_LEFT_OUT.clear()
            continue
        done.append(s)
        # the package is written: its bodies' builds count now (a refused run spends no number, and a review build,
        # which never ships, none either), and what it wrote replaces what its last build wrote
        if not a.review:
            for rec in s.get("pending", []):
                _record_body_build(*rec)
        record_outputs(out, name, s.get("outputs", []))
        if LIST_LEFT_OUT:
            print(
                f"  · {name}: {len(LIST_LEFT_OUT)} file(s) left out, as the leave-out list says: "
                + ", ".join(os.path.relpath(x, CORE) for x in LIST_LEFT_OUT)
            )
            LIST_LEFT_OUT.clear()
        if LEFT_OUT:
            print(
                f"  ! {name}: {len(LEFT_OUT)} untracked file(s) left out (only committed files ship): "
                + ", ".join(os.path.relpath(x) for x in LEFT_OUT[:6])
                + (" …" if len(LEFT_OUT) > 6 else "")
            )
            LEFT_OUT.clear()
        seal = "UNSEALED (a local build)" if pl.unsealed else f"sealed by {s.get('sealed_as', s['owner'])} {s['sealed_by']}"
        print(
            f"  {s['name']:<26} {s['build']:<30} {s['bytes']:>10,} B {s['files']:>4} files  "
            f"{seal}  from {s['source']}  gates PASS"
        )
    # Not when the passport rule refused the run: then no build ran, and the earlier archives stay exactly as they were
    if not a.only:  # the whole list: what a package it no longer names wrote goes too
        if not any(PASSPORT_RULE in r for r in refused):  # the run's own answer, not a second read
            drop_unlisted_outputs(out, named)
    if STAGE_BASE is not None:
        shutil.rmtree(STAGE_BASE, ignore_errors=True)
    print(
        f"\n  {len(done)} package(s){f' · {len(refused)} REFUSED' if refused else ''}"
        f"{' · UNSEALED: for reading, never for waking' if pl.unsealed and done else ''}"
    )
    for msg in refused:
        print(f"\n  ✗ {msg}", file=sys.stderr)
    return 1 if refused else 0


if __name__ == "__main__":
    sys.exit(main())
