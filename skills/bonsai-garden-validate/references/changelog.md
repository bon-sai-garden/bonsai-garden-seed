---
id: 01MB0BB4CTVB3WBZQZ3364YAY8
title: bonsai-garden-validate — changelog
type: changelog
tended-by: fuji-shin
created: 2026-12-29
updated: 2026-12-29
---

# bonsai-garden-validate — changelog

SKILL.md carries no history (AGENTS.md, *A SKILL.md's shape*); the history is kept here. Versions before 2.0.4 are told in `references/identity.md`, under *Lineage*, and in git history.

- **2.0.4** (2026-12-29, Fuji-shin; the changes are Baisai's) — PATCH. `check-frontmatter-order.py` looked past three kinds of staged `.md` file: a renamed one, a link that became a file, and one whose name is not ASCII. All three are checked now, and the new `test-check-frontmatter-order.py` holds a row for each. `validate-metadata.py` counts `SECURITY.md` among the names that carry no id, beside `README.md` and `SKILL.md`, and the line for such a file now names the file.
