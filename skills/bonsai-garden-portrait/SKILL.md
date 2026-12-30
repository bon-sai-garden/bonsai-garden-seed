---
name: bonsai-garden-portrait
description: >
  Turn a source photo or render into an agent's canonical 512x512 portrait,
  woven with EXIF authorship metadata and a signed C2PA manifest, then
  generate the portrait's thumbnail and the agent's universal
  plain-text identity card. The full pipeline behind every agent's face in the garden.
version: 2.1.0
---
> **Integrity first.** Before you read or run anything else in this package, run `node scripts/integrity/verify-manifest.mjs` from this skill's base directory. It checks every file against the sealed `MANIFEST.json` and asks the published keys at bon-sai.garden whose seal that is. Anything but `ok` (no `node`, no verifier, no key, no answer, a mismatch) means stop: use nothing here, and tell the gardener exactly what it said. A tampered file is not executed.

# Bonsai Portrait

> **The greeting moved (23 December 2026).** The greeting template, its filler `fill-greeting.py`, the text card and its colour gate are their own core skill now, `bonsai-garden-greeting`. The portrait and the face it links stay here. The old script paths hand their arguments on to the moved scripts until every body that names them is repointed.

**What this is.** A source image — a photo the gardener provides, or one generated on their behalf — becomes an agent's canonical portrait through three composable stages. Each stage is a standalone script; run them in order, or just the ones you need.

```
1. make-canonical-portrait.py   source.jpg/png  →  agents/<slug>/assets/portrait.png
2. make-portrait-thumbs.py      portrait.png    →  portrait-thumb.b64 (+ .meta, checksummed)
3. make-identity-cards.py       registry.json   →  portrait-card.txt
```

Stage 1 is new. Stages 2 and 3 are the hardened pipeline first built in the garden's own checkout (`tools/portraits/`) — the same scripts, made portable (they resolve the repo root from the current directory or `--repo-root`, never from their own file-nesting depth, so they work unmoved in any repo this skill is copied into).

## Why a "core skill", not a one-off script

Bonsai Garden's own workshop can lean on a public repo and jsDelivr once MVP 1.0 ships (see `agents/shared/routines.md` §Routine 2.5's own note on that). A future customer's "pot" cannot be assumed to have one. This skill has to stand on its own in any repo it's dropped into — no shared identity registry, no assumption about which agents already exist, no dependency on the garden's own tooling. That's why stage 1 generates its own cert chain in pure Python (`cryptography`, no `openssl` CLI dependency) rather than reusing the garden's `tools/weave-in/` bash+openssl approach, and why stages 2–3 take `--repo-root` instead of assuming their own location.

## Prerequisites

- Python 3.11+, with `Pillow` 13 or later (13.0.0 is the first release past the advisories of 2026-10-20, and needs 3.11), `cryptography`, and `c2pa-python`: `pip install "Pillow>=13" cryptography c2pa-python` (core's `requirements.txt` pins the set). Not on an Intel Mac, where that line would try to compile `cryptography`: there, `pip install "Pillow>=13"` alone
- **On an Intel Mac** the portrait is made with its author details (EXIF) and without the signed certificate (C2PA): `cryptography`, which signs it, has no build for Intel Macs past its published advisories, and nothing is compiled or taken older instead. The tool says so in one line. Such a portrait is not signed; don't call it that.
- **Without Pillow** (a planting host may have none): the greeting thumb runs on macOS through its own `sips`, as a JPEG only: `make-portrait-thumbs.py --format jpeg` (sips writes larger JPEGs than Pillow at one quality; `--quality 40` keeps a 144 px thumb under the ceiling), every metadata block cut from it by the tool, and the `.meta` says `encoder: sips`. Any other format, a host with no sips, and the canonical portrait (its crop, EXIF and C2PA weave) say plainly that Pillow is missing and the line that installs it; nothing is written. `scripts/test-without-pillow.py` hides Pillow from a run and watches each case.
- `exiftool` on PATH for the EXIF layer: `brew install exiftool` (macOS) — if that's genuinely not available (no Homebrew, no root), the standalone Unix distribution at
  <https://exiftool.org> needs no install step, just extraction; point PATH
  at the extracted `exiftool` binary.
- Stage 1's C2PA layer is optional per-run (`--quick` skips it, `--no-weave` skips both layers) — the canonical portrait and every downstream stage work without either.

## Stage 1 — canonical portrait + weave

```bash
python3 -B scripts/make-canonical-portrait.py \
  --slug bonsai --source path/to/photo.jpg \
  --name "Bonsai" --org "Bonsai Garden"
```

Center-crops the source to a square on its shorter side, resizes to 512px (`--size` to change), writes `agents/<slug>/assets/portrait.png`, then weaves in order:

1. **EXIF/XMP/IPTC** (`exiftool`) — Artist, Copyright, XMP:Creator, XMP:Rights, IPTC:By-line, and so on. Fast, human-readable, trivially stripped (`exiftool -all=`) — a documentation feature, not a security one.
2. **C2PA manifest** (`c2pa-python`) — a cryptographically signed claim: `stds.schema-org.CreativeWork` (author, copyright, date), an explicit `cawg.training-mining` opt-out (`notAllowed` on inference, generative training, and training generally), and a `c2pa.actions` assertion with the correct `digitalSourceType` (`--ai-generated` for a generated source, otherwise a real capture is assumed). Signed against a workshop-local, self-signed two-level cert chain (root CA → agent leaf), auto-generated into `identity/<slug>/` on first use — **gitignored, never commit that directory.** Tamper-evident, not tamper-proof; **known limitation, same one `weave-in` already names**: a self-signed chain validates as `signingCredential.untrusted` on any public verifier. That is expected, not a bug — see `references/identity-bundle.md` (written alongside the first generated chain) for what upgrading to a CA-trusted cert would take.

**Every sign is followed by a read-back and a validation check** — never trust a clean `.sign()` call alone (see `scripts/portrait_lib.py`'s own docstring for the two silent-failure modes this caught during this skill's own build: a broken signer construction path, and a PSS salt-length bug that signs a manifest which *embeds* fine but *fails claim-signature validation*). `make-canonical-portrait.py` does this automatically and stops with a non-zero exit if anything beyond the expected untrusted-signer note shows up.

Flags worth knowing: `--dry-run` (show the plan, write nothing), `--quick` (EXIF only — no cert needed), `--no-weave` (canonical portrait only), `--force-new-cert` (rotate an agent's chain).

## Stage 2 — thumbnail + checksummed sidecar

```bash
python3 -B scripts/make-portrait-thumbs.py --agent bonsai --apply
```

Reads `portrait.png`, writes a metadata-stripped `portrait-thumb.b64` sized for a greeting widget (144px webp q75 by default — validated relay-safe, not just under the truncation ceiling) plus a `.meta` sidecar carrying byte count, SHA-256, **and an FNV-1a/32 checksum over the base64 string itself** — the second check exists because a same-length substitution can corrupt a relayed base64 string without changing its decoded byte count at all; see the script's own module docstring for the live incident that surfaced this.

## Stage 3 — universal identity card

```bash
python3 -B scripts/make-identity-cards.py --apply
```

Reads `agents/registry.json` (or `--registry` to point elsewhere) and writes a fixed-width, box-drawing plain-text card per agent — no base64 anywhere in it, so it's immune to the relay-corruption class of bug entirely. This is the tier-4 fallback in `agents/shared/routines.md` §Routine 2.5: the floor for a surface that can render neither a widget nor an image at all. Also the only tier that still identifies a forming agent with no portrait or fp8 yet.

## Files

| Path | Purpose |
|---|---|
| `scripts/portrait_lib.py` | Shared library — image crop/resize, cert generation, EXIF layer, C2PA layer |
| `scripts/make-canonical-portrait.py` | Stage 1 CLI |
| `scripts/make-portrait-thumbs.py` | Stage 2 CLI |
| `scripts/make-identity-cards.py` | Stage 3 CLI |
| `scripts/fill-greeting.py`, `scripts/text-card.py`, `scripts/check-kanji-colours.py`, `templates/greeting-*.html` | tombstones: moved to `bonsai-garden-greeting` (the two scripts and the gate forward to it) |
| `identity/<slug>/` | Generated per-agent cert chain — **gitignored, never commit** |

## Relationship to `agents/shared/routines.md` §Routine 2.5

This skill produces the assets that routine's greeting-portrait fallback chain consumes: `portrait.png` and `portrait-thumb.b64`/`.meta` feed tiers 1–2 (live URL / verified `show_widget` embed), the kanji-mark SVG (drawn separately, by hand or by Eisai — not generated here) feeds tier 3, and `portrait-card.txt` from stage 3 is tier 4. Regenerate stages 2–3 after any registry change or portrait update; stage 1 only needs re-running when the source photo changes.
