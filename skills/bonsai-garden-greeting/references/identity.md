---
id: 01MAJHSVJW0PMV6CW5YETY38JR
title: "bonsai-garden-greeting — identity"
type: identity
tended-by: baisai
created: 2026-12-23
updated: 2026-12-30
skill: bonsai-garden-greeting
version: 1.1.0
---

# bonsai-garden-greeting — identity

This file holds what `SKILL.md` may not. Per `rituals/specs/spec-canonical-shintai-structure.md`
(3.0.x), a skill's `SKILL.md` frontmatter carries only `name`, `description` and `version`, and
is sealed by the detached `.SKILL.md.bonsaisig`. The skill's stable id, its owner and its dates
live here instead, sealed as a garden document.

**Born** 23 December 2026, when the greeting left `bonsai-garden-portrait` to become one capability
every harness fills the same way (the gardener's word, relayed by Tasai: the greeting becomes its own
core skill, as the first step of Ito-shin's proposal for one greeting across harnesses). Its scripts keep
the seals of the hands that tend them: `fill-greeting.py`, `text-card.py` and `test-text-card.py` are
Tasai's, the templates Eisai's.

**Contributors.** Ito-shin, whose proposal and preview began it (the gardener, 24 December 2026: *"And Ito-shin as contributor pls!"*); Baisai, who moved it; Tasai and Eisai, whose scripts and templates it carries.

**Mark:** none yet.

**Verify.** `node skills/bonsai-garden-sign/bin/sign.mjs verify-sidecar --file skills/bonsai-garden-greeting/SKILL.md`
checks the skill; `… verify --file skills/bonsai-garden-greeting/references/identity.md` checks this file.
`tools/check-skill-conformance.py` checks every skill at once.
