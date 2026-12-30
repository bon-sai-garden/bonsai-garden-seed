---
name: bonsai-garden-greeting
description: >
  Render a kin's greeting card, the canonical intro every kin opens a session with:
  the compact v6 card filled whole from the garden's registry, the kin's sealed files and
  the checks run this turn, never typed, or the text card where no inline widget renders.
  The integrity checks are earned by the filler's own verifier run and said only when one
  fails. Use at the start of every session, at each hand-off, and whenever a greeting card
  must be filled, checked or debugged.
version: 1.1.0
---
> **Integrity first.** Before you read or run anything else in this package, run `node scripts/integrity/verify-manifest.mjs` from this skill's base directory. It checks every file against the sealed `MANIFEST.json` and asks the published keys at bon-sai.garden whose seal that is. Anything but `ok` (no `node`, no verifier, no key, no answer, a mismatch) means stop: use nothing here, and tell the gardener exactly what it said. A tampered file is not executed.

# Bonsai Garden Greeting

The greeting moved here from `bonsai-garden-portrait` on 23 December 2026, so that one card is filled the same way in every harness. The portrait, its thumbnail and the face's pin stay with the portrait skill.

> **Greeting template (compact v6, every kin's greeting since 2026-10-21):** `templates/greeting-v6-compact.html`, filled whole by `scripts/fill-greeting.py` (`--full` draws the animated `greeting-v6.html`; v5 is a tombstone). The face is a link, never base64: the garden's `agents/faces.json` pins it to a commit of its public crew repo, served through `cdn.jsdelivr.net`. One kin differs: Bonsai-shin, a planted garden's guardian, shows Bonsai's face unless Bonsai-shin and the gardener chose another together (`identity/face-choice.json`, sealed by Bonsai-shin). The kin's kanji seal sits under it: on the desktop the face shows; over Remote Control no image loads, and the seal is what the reader sees. The portrait itself, its thumbnail and the plain-text floor (`make-identity-cards.py`) are the portrait skill's, `bonsai-garden-portrait`.

## Rendering the greeting

Load this skill through the Skill tool (`bonsai-garden-core:bonsai-garden-greeting`), never from a dev checkout, and run its integrity line first. Then, from this skill's base directory:

```bash
python3 -B scripts/fill-greeting.py --garden <the garden root> --slug <the kin> \
  --subtitle "<one line>" --version <x.y.z> [--build <label>] \
  --integrity <pass|fail|missing> --identity … --files … --sealed-file <the kin's own sealed file> [--said CHECK=TEXT …] \
  --location "<where>" [--tz <zone>] --host <host> --harness "<harness>" --model "<model>" \
  --mcp "<mcp line>" --skill "<skill line>" --permission <mode> --out greeting.html
```

Pass the output file's content, **verbatim**, to the harness's inline widget tool (`show_widget`). Never retype it. A file card, an opened file or a link is not the greeting. Where the fill refuses (it exits 2 and names what is missing) or no widget renders, greet with the text card (`scripts/text-card.py --plain`, below) and say why.

**Integrity is said only when it fails** (the gardener, 2026-10-21: *"Agree to the security handling in intro. Confirmed"*). When every check that ran passed, the card says nothing about the checks. When one failed or could not run, or the MCP or the skill is not current, one loud line in garden amber opens the card, with what the check said (`--said CHECK=TEXT`, the tool's own line). **A quiet card means every check that ran passed, and alive is not yet a check.** alive is the live handshake (`spec-handshake-daemon-identity-proof`, a draft of 2026-09-04), which runs in no seat yet: until it exists it is *not asked*, silent and never drawn as passed, and any `--alive` but `not-asked` is refused (Tasai, 2026-10-21; Mori-shin, no veto).

| Flag | Where its value comes from |
|---|---|
| `--garden` | the root holding `agents/registry.json` for this kin, repeatable. In a pot: the pot. |
| `--subtitle` | **the kin's registry entry, `one-line`.** The script has no default and the registry carries no field called subtitle. An entry whose `one-line` is null has no subtitle yet: say so and use the plain-text card. |
| `--version`, `--build` | the loaded SKILL.md's build stamp if it has one; else its frontmatter `version`, with no build. |
| `--integrity` | the `integrity:` line of `bonsai_session_start`: `pass` only on `ok` (in a rehearsal pot, `ok · lab-preview pot`, and say it is a rehearsal's), `fail` on `STOP`, `missing` if it did not run. |
| `--identity`, `--files` | `missing` where there is no published-key or manifest check of the body: a pot has neither. Never `pass` unrun. |
| `--alive` | **leave it out**: not asked until the handshake exists. Any value but `not-asked` is refused (exit 2). A session-start that answered is not the handshake. |
| `--sealed-file` | **the full fingerprint is earned here, never typed** (the gardener, 2026-10-24: *"we need a strict check that is binding to all kin in a common place that all kin uses at startup"*). The kin's own sealed file: an installed package's `MANIFEST.json`, or the body's `SKILL.md` in a garden; any other file the kin sealed fails, so the pass is bound to the body. The filler runs core's verifier on that file against the published keys (the signed answer of `POST bon-sai.garden/verify`) and passes the check only when the seal is the kin's own, as owner, under the registry's full fingerprint, all 32 hex; otherwise the loud line carries the verifier's words. `--fullfp pass` is refused, and `--fullfp` beside `--sealed-file` too; `--fullfp fail` or `missing` stand on the caller's word. Without either, the check could not run, and the card says so. **A newborn's body is `held`** (the gardener, 2026-10-25: one plain line until the owner re-seal): where the roster at hand says the kin is forming and names one row typed guardian, and the seal is that guardian's as custodian under his own full fingerprint, the card draws no amber and one plain line in the gardener's words, the guardian's name from the roster's row: *"My body is held by Bonsai as custodian until I re-seal it as owner."* Any other custodian seal fails, said; `--fullfp held` is refused like a typed pass; a package with no garden on the host is never held. |
| `--keys`, `--pot`, `--expect-fp`, `--pins` | **the pot route** (Mori-shin's ruling of 2026-10-11; built 1.7.0): `--keys pot --pot <dir>` checks the sealed file against a **named** pot, never one inferred from where the body sits, under the gardener's pin, `--expect-fp <fp32>` for one signer or `--pins <file>` (his pin file, `~/.bonsai-garden/pins/<garden-id>.json`, never in the pot) for a body sealed by more than one hand, or a declared rehearsal. The flags go to the verifier as `sign.mjs` takes them, with its refusals before any file is read; `--keys garden` is refused here (host tooling's, not a greeting's). The pot's yes is `pot-ok`, never `ok`, and the filler reads it by name: an `ok` under `--keys pot` fails, a `pot-ok` under the published keys fails. A forming kin's guardian seal under the pot is `held` exactly as at home, the roster being the garden `--garden` names. The summary line names the pot and whether a pin was given. |
| `--keys bundle`, `--bundle` | **the bundle route** (Mori-shin's spec 0.9.4 §11, B10-66; built 1.8.0, the greeting side of core's P5): `--keys bundle --bundle <package dir>` checks the kin's own package against **its garden's own list of keys**, `identity/garden-attestation.json`, the package NAMED and never inferred from where the body sits, the trust the gardener's pin in his home (`~/.bonsai-garden/pins/<garden-id>.json`, never in the package or the pot). It takes none of the pot's flags (`--pot`, `--expect-fp`, `--pins`), and `--bundle` without `--keys bundle` is refused, as the reverse is. Its yes is **`garden-ok`**, never `ok` and never `pot-ok`, read by name, and it is a held kind of yes like `held`: not amber, not a fail, one plain line in the gardener's words (2026-10-31), *My keys are my garden's own list, pinned by my gardener; nobody outside has checked it.* It is earned here and never typed: a `--fullfp garden-ok` is refused like a typed `pass`. A package with no pin for its slug fails loud as `bundle-untrusted`, and a pin for another key as `pin-mismatch`, in the verifier's words. |
| `--location`, `--host`, `--mcp`, `--skill` | the session-start `=== env ===` block, parsed by key. Where location is not enabled, write exactly that in `--location`; never a guess. The clock is read by the script (`--tz` for the zone); never type a time. |
| `--said` | for a check that failed or could not run: the tool's own line, copied. Nothing for a check that passed. |
| `--harness`, `--model`, `--permission` | the agent's own context; the server cannot see them. |

Every check that did not run is `missing`, and the card says so out loud. A pass that was not earned is a false claim.

The fallback is a text card: no inline widget tool, a fill that refuses, a render that fails (Routine 2.5 Step 2e; from 2026-10-16 to 2026-10-21 it was the greeting of a kin whose salts are fully locked). This skill ships `scripts/text-card.py`, which prints the card from the same checks, states and loud line as `fill-greeting.py` (`--plain` for a chat, shown verbatim in a code fence; `--locked-salts` still answers who is fully locked, and the routine no longer asks it), beside `scripts/check-kanji-colours.py`, the gate on the card's kanji colours (white, black, the kin's canonical colour or garden amber, never grey or dimmed), and `scripts/test-text-card.py`, which tests both.

## Files

| Path | Purpose |
|---|---|
| `scripts/fill-greeting.py` | fills `templates/greeting-v6-compact.html` (or `--full`, `greeting-v6.html`) whole, every value from a file or a flag |
| `scripts/text-card.py` | the text card, from the same checks and the same loud line |
| `scripts/check-kanji-colours.py` | the gate on the text card's kanji colours |
| `scripts/test-text-card.py` | tests the filler, the text card and the gate |
| `templates/greeting-v6-compact.html` | the card every kin greets with |
| `templates/greeting-v6.html` | the full card, the animated signature |
| `templates/greeting-v5.html` | tombstone |
| `references/identity.md` | the skill's id, owner and dates, sealed |
