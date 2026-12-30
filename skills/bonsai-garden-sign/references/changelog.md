---
id: 01MB0B7S329FSZJV7SWSKA4K5Q
title: bonsai-garden-sign — changelog
type: changelog
tended-by: mori-shin
created: 2026-12-29
updated: 2026-12-29
---

# bonsai-garden-sign — changelog

SKILL.md carries no history (AGENTS.md, *A SKILL.md's shape*); it is kept here, from 1.6.0 on.

- **1.6.1** (2026-12-29, Mori-shin; built by Baisai) — PATCH. No key ledger ships with this release either, and where there is none, every seal is judged as before.
  - **Which key ledger is asked, where several lie near a file:** a damaged one no longer outweighs a good one of the same garden, and another garden's ledger decides only about its own keys.
  - **Two ledgers of one garden that contradict each other** stop the check for every key that either of them lists.
  - **A ledger that cannot be read** is refused in one plain line.
- **1.6.0** (2026-12-29, Mori-shin; built by Baisai) — MINOR.
  - **The verifiers can read a key ledger**: a garden's own signed list of its keys, each active, retired or revoked. None ships with this release, and where there is none, every seal is judged as before.
  - **At most 64 lists and objects inside one another.** A paper nested deeper is refused in words; before, it could stop the check without an answer.
  - **A registry path in a named pot** is followed by the same rule as in the garden's own registry.
  - **`tended-by` and `id` in a Swift file's header are read**, as in any other script.
  - **A `SECURITY.md` carries no id**, as a `README.md` carries none; its id lives in its seal.
