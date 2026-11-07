---
id: 01M69802C541EJT81BA3FQJ7KT
title: bonsai-garden-portrait — changelog
type: changelog
tended-by: baisai
created: 2026-10-31
updated: 2026-11-06
---

# bonsai-garden-portrait — changelog

SKILL.md carries no history (AGENTS.md, *A SKILL.md's shape*); it is kept here. Earlier versions are in git history, and the line before this file existed was one number in `SKILL.md` and `references/identity.md`.

- **1.8.1** (2026-11-06, Baisai, on Tasai's word) — PATCH. A comment in `scripts/test-text-card.py` now says "the roster's one guardian" in place of a pronoun that followed the kin (Tasai's, the kin-pronoun gate of the 0.9.4-rc cut). No behaviour changes on any route.
- **1.8.0** (2026-10-31, Baisai, dispatched by Tasai on the gardener's word) — MINOR. **The bundle route reaches the greeting:** `fill-greeting.py` and `text-card.py` take `--keys bundle --bundle <package dir>` (P5 of the 0.9.4-rc call home), and read the verifier's `garden-ok` by name: a held yes, one plain line, never amber, never `ok`, never `pot-ok`, earned and never typed (`--fullfp garden-ok` is refused like a typed `pass`). P5 added it to both fillers without a bump; this is the bump, and `SKILL.md`'s flag table gains the row it lacked. The line is the gardener's own choice of 2026-10-31, *My keys are my garden's own list, pinned by my gardener; nobody outside has checked it.*, which Tasai put in both fillers (`f7d139d`) and Baisai's `test_bundle.py` A36 now holds, with its two mutant rows reading the same words from one constant, so a stale copy of the line can no longer make a mutant row pass for nothing. No change to any other route.
- **1.7.0** (2026-10-27, Baisai) — MINOR. The pot route, `--keys pot --pot <dir>` with the gardener's pin (`--expect-fp`, `--pins`), `pot-ok` read by name (core 2.17.0).
- **1.6.0** (2026-10-27, Baisai) — MINOR. A newborn's package says `guardian-ok`, and the card's `held` line carries the guardian's registry name (core 2.16.0).
