---
id: 01MAEDZZ9SCXQWC63E4N056R4K
title: "The advisory accept rule: an advisory with no fix, accepted only through a sealed, expiring entry"
type: spec
tended-by: mori-shin
created: 2026-12-22
updated: 2026-12-22
version: 1.0.0
---

# The advisory accept rule

`tools/check-advisories.py` asks the public advisory database (osv.dev) about every pinned version, at every release, and refuses any version with a published advisory. This rule is the one way past that refusal. It exists because some advisories have no fix: every version of a package is affected, the newest included, and refusing means waiting on someone else's release. The gardener, 2026-12-22: *"I certainly would not want to wait for a 3rd party provider's fix […]. By that rationale we would have to pause our garden as well?!?"*

## The rule

1. **An advisory that has a fix is never accepted.** The answer is to move to the fixed version. Acceptance is only for an advisory that names no fixed version for the package.
2. **High and critical are never accepted.** Only an advisory whose severity is low or moderate can be.
3. **Only through the accept file.** `tools/advisory-accept.json`, beside the gate, sealed by the file's owner, Mori-shin, with an owner seal. Nothing else silences the gate.
4. **Every entry is exact.** Ecosystem, package name, exact version and exact advisory id. Another version, another id, or a new advisory at the same version is not covered.
5. **Every entry carries its reason as a check.** `unreached` lists patterns that must be found nowhere in the tree the gate checks: every file git can search (`git grep -i -F`), and every member of every package in the build output (`.zip`, `.skill`, `.plugin`, `.whl`, `.jar`, opened member by member, nested ones to four levels). The accept list itself is left out: at `tools/advisory-accept.json` in the tree, and inside a package at any path ending in `/tools/advisory-accept.json`; a file of that name anywhere else is searched. The pattern names the affected part of the package. The day the code reaches it, the entry stops counting. A search that could not look (a file git could not read, an archive that will not open, one nested deeper) refuses, never passes.
6. **Every entry expires.** At most 14 days after it was accepted. Renewing it is a new entry, with a new yes.
7. **Every entry rests on the gardener's yes.** His date and words are in the entry, and the owner seals only with that yes in her own chat.
8. **The gate still asks, every time.** The list does not stop a single question to the service. It only answers that one advisory at that one version.
9. **Nothing is silent.** An accepted advisory is printed on every run, success included. An entry that answers nothing is printed as *remove it*.

## What refuses

The whole gate refuses (exit 2), before any answer, when:

- the file is there without its seal, or the seal without the file;
- the seal does not verify under the published keys, is not Mori-shin's, is not an owner seal, or names another path;
- the file is not this format, an entry lacks a field or has one this rule does not know, the version is not one exact version, a pattern is shorter than four characters, has a space at either end or a character that does not print, two entries name the same advisory at the same version, the dates are not dates, an entry is accepted in the future or before the yes, or expires more than 14 days after acceptance.

The search refuses the gate the same way (exit 2) when a file of the tree cannot be read, or an archive cannot be opened or nests past four levels.

An advisory is not answered (exit 1, the entry and why said) when the entry has expired, the advisory names a fix, its severity is not low or moderate or not given, its detail cannot be read, or a pattern is found.

## The file

```json
{
  "format": "bonsai-garden-advisory-accept/1",
  "accept": [
    {
      "ecosystem": "PyPI",
      "name": "<package>",
      "version": "<exact version>",
      "id": "<GHSA-… or another OSV id>",
      "reason": "<why it is safe: what core uses of the package, and what it does not>",
      "unreached": ["<the affected part's name, as code would write it>"],
      "yes": { "date": "YYYY-MM-DD", "words": "<the gardener's words>" },
      "accepted": "YYYY-MM-DD",
      "expires": "YYYY-MM-DD"
    }
  ]
}
```

The tests are `tools/test-check-advisories.py`, section 13: each refusal above is planted and watched to fail.

## History

- **1.0.0** (2026-12-22). The rule, on the gardener's two rulings of the day: do not wait for a third party's fix, and make the accept path the gate's general rule. Shape by Mori-shin; written by Baisai. The first entry is Pillow 13.0.0.
