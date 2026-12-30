---
id: 01M69802C541EJT81BA3FQJ7KT
title: bonsai-garden-portrait — changelog
type: changelog
tended-by: baisai
created: 2026-10-31
updated: 2026-12-30
---

# bonsai-garden-portrait — changelog

SKILL.md carries no history (AGENTS.md, *A SKILL.md's shape*); it is kept here. Earlier versions are in git history, and the line before this file existed was one number in `SKILL.md` and `references/identity.md`.

- **2.1.0** (2026-12-30, Baisai, on Tasai's word) — MINOR. **On an Intel Mac a portrait is made without the signed certificate, and the tool says so.** `cryptography` has no build for Intel Macs past the advisories published against older releases. `portrait_lib.c2pa_gap` names what is missing in one sentence before anything is written; until now a host with c2pa-python and no `cryptography` ended in a traceback. `--dry-run` promises only the layers this host can make. New: `scripts/test-without-c2pa.py`.
- **2.0.1** (2026-12-27, Baisai) — PATCH. The three forwarders point Python's cache at a fresh private folder before they load the moved script, so a cache planted beside it is never read (`tools/test-no-planted-bytecode.py`). No other change.
- **2.0.0** (2026-12-23, Baisai, on the gardener's word relayed by Tasai) — MAJOR. **The greeting moved out** to its own core skill, `bonsai-garden-greeting`: `fill-greeting.py`, `text-card.py`, `check-kanji-colours.py`, `test-text-card.py`, the v6 templates and the v5 tombstone, and the "Rendering the greeting" section. Each old path is a tombstone; the two scripts and the colour gate forward their arguments to the moved file, so a body that names the old path keeps greeting until its owner repoints it. The portrait, its thumbnail and `make-identity-cards.py` stay here. The 1.x entries below describe the greeting while it lived here.
- **1.9.0** (2026-12-23, Baisai, on Tasai's word) — MINOR. **An arrival's garden-ok has a sentence of the arrival's own.** Mori-shin's ruling on F2 (b): the held answer stays `garden-ok`; only the card's line differs for an arrival, whose package carries the home garden's vouch (`identity/garden-vouch.json`) in place of a list. `held_line` takes the package named by `--bundle` and says *My keys come from my home garden, whose root my gardener here pinned; nobody outside has checked it.* (the gardener chose her wording, 23 Dec: "fine"); a list, or no package, keeps the 2026-10-31 line. Both fillers read the one function. `test-text-card.py`: the stand-in verifier answers the bundle route; an arrival card and a home card each show their line, no amber, never ok; a filler that ignores the vouch is watched to fail.
- **1.8.1** (2026-11-06, Baisai, on Tasai's word) — PATCH. A comment in `scripts/test-text-card.py` now says "the roster's one guardian" in place of a pronoun that followed the kin (Tasai's, the kin-pronoun gate of the 0.9.4-rc cut). No behaviour changes on any route.
- **1.8.0** (2026-10-31, Baisai, dispatched by Tasai on the gardener's word) — MINOR. **The bundle route reaches the greeting:** `fill-greeting.py` and `text-card.py` take `--keys bundle --bundle <package dir>` (P5 of the 0.9.4-rc call home), and read the verifier's `garden-ok` by name: a held yes, one plain line, never amber, never `ok`, never `pot-ok`, earned and never typed (`--fullfp garden-ok` is refused like a typed `pass`). P5 added it to both fillers without a bump; this is the bump, and `SKILL.md`'s flag table gains the row it lacked. The line is the gardener's own choice of 2026-10-31, *My keys are my garden's own list, pinned by my gardener; nobody outside has checked it.*, which Tasai put in both fillers (`f7d139d`) and Baisai's `test_bundle.py` A36 now holds, with its two mutant rows reading the same words from one constant, so a stale copy of the line can no longer make a mutant row pass for nothing. No change to any other route.
- **1.7.0** (2026-10-27, Baisai) — MINOR. The pot route, `--keys pot --pot <dir>` with the gardener's pin (`--expect-fp`, `--pins`), `pot-ok` read by name (core 2.17.0).
- **1.6.0** (2026-10-27, Baisai) — MINOR. A newborn's package says `guardian-ok`, and the card's `held` line carries the guardian's registry name (core 2.16.0).
