---
id: 01MB36TW6ER6R0XHZ23069DJY9
title: "bonsai-garden-upgrade — identity"
type: identity
tended-by: baisai
created: 2026-12-30
updated: 2026-12-30
skill: bonsai-garden-upgrade
version: 0.1.0
---

# bonsai-garden-upgrade — identity

This file holds what `SKILL.md` may not: a skill's `SKILL.md` frontmatter carries only `name`, `description` and `version`, and
is sealed by the detached `.SKILL.md.bonsaisig`. The skill's stable id, its owner, its dates and its mark live here.

**New in core, 2026-12-30.** Every garden needs a safe way to a newer version, and a way back. Nothing in the skill is
particular to one garden.

**Mark: not yet searched.** Until one is proposed and locked, this skill carries no `mark:` line rather than an invented one.

**Verify.** `node skills/bonsai-garden-sign/bin/sign.mjs verify-sidecar --file skills/bonsai-garden-upgrade/SKILL.md` checks the
skill. `tools/check-skill-conformance.py` checks every skill at once.
