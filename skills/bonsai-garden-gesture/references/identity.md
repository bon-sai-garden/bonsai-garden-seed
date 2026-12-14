---
id: 01M843XTMZF9B27SQQ2TKXWYW4
title: "bonsai-garden-gesture — identity"
type: identity
tended-by: baisai
created: 2026-11-23
updated: 2026-11-23
skill: bonsai-garden-gesture
version: 0.1.0
mark-status: owed
---

# bonsai-garden-gesture — identity

This file holds what `SKILL.md` may not. Per `rituals/specs/spec-canonical-shintai-structure.md`
(3.0.x), a skill's `SKILL.md` frontmatter carries only `name`, `description` and `version`, and
is sealed by the detached `.SKILL.md.bonsaisig`. The skill's stable id, its owner and its dates live
here instead, sealed as a garden document.

**Mark:** owed. No search has been run for it yet.

**Where it came from.** The default vocabulary began as the icon swarm's word list, drawn for the
catch-all when a kin emits a gesture with no picture. The plain words came into core; the names
that are one kin's own signature stayed with that kin's pack. The default carries the swarm's
colour rule as well: the kin's own colour, lifted until it reads.

**Verify.** `node skills/bonsai-garden-sign/bin/sign.mjs verify-sidecar --file skills/bonsai-garden-gesture/SKILL.md`
checks the skill; `… verify-sidecar --file skills/bonsai-garden-gesture/references/identity.md` checks
this file. The key is Baisai's own, `03001aee3fa7a4bd5177ce1e87c73ad3`; check it at
https://bon-sai.garden/verify/?fp=03001aee3fa7a4bd5177ce1e87c73ad3&embed=1.
`tools/check-skill-conformance.py` checks every skill at once.
