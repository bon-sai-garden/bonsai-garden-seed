# build/

The library's sealed packages, ready to install. Built by the library's one builder, release 0.9.16-rc, sealed by each owner's key, every package checked from a clean folder before it was committed here.

**A package is not a copy of its source, by design.** The builder adds an *Installed build* line to each `SKILL.md`, writes its `version` single-quoted (as the Claude app writes it back on install) with any `-label` moved off the version into that line (`3.1.6-rc` becomes `'3.1.6'`, and `-rc` sits in the stamp), and folds a multi-line `description:` onto one quoted line; every other file is byte for byte. What vouches for a package is its own `MANIFEST.json`, sealed by its owner: check that, as below. A file's own seal inside a package holds wherever the package is unpacked: since `bonsai-garden-sign` 1.1.0 the address a seal was made at is provenance, not a verdict, and the verdict rests on the file's bytes, its signer and its id.

| File | What it is |
|---|---|
| `bonsai.skill` | **Bonsai alone**, the guardian spirit who walks a new gardener in |
| `bonsai-garden-core.plugin` | Bonsai **and** every skill of the library, as one plugin (version 0.9.16.1-rc) |
| `bonsai-garden-*.skill` | each skill the plugin bundles, as its own package (the plugin's own unit of that skill, byte for byte) |

Each file has its `.sha256` beside it.

## Check before you install

The check runs on Node.js. Bonsai also needs Python, uv, Git and the `claude` command. If any of the five is not on your computer yet, the guide for your computer shows how to install them, step by step: [Mac](../install/mac/README.md), [Windows](../install/windows/README.md) or [Linux](../install/linux/README.md). On Windows, `shasum` and `unzip` are not commands: compare what `certutil -hashfile <file> SHA256` shows with `type <file>.sha256`, and unpack with `tar -xf <file>` (for the plugin, `tar -xf ..\bonsai-garden-core.plugin`). The [Windows guide](../install/windows/README.md#step-5--check-the-package) shows it line by line for the plugin's `.zip`.

You have this folder once you have cloned the seed, as the seed's [README](../README.md#start-here) says in step 1. In Terminal (on Windows, Command Prompt), go into the seed's folder and then into this one, and stay here for the commands below: `cd bonsai-garden-seed/build` (if you are already in `bonsai-garden-seed`, just `cd build`).

1. `shasum -a 256 -c bonsai.skill.sha256` (the same for any other file) must answer `OK`.
2. Unzip it and run its own check. It must answer `ok`, name who sealed it, and say `keys published`. Anything else: stop, and use nothing in it.
   - **A `.skill`** unzips into a folder of its name: `unzip bonsai.skill && cd bonsai && node scripts/integrity/verify-manifest.mjs`
   - **The plugin** unzips into its root: `mkdir core-plugin && cd core-plugin && unzip ../bonsai-garden-core.plugin && node skills/bonsai/scripts/integrity/verify-manifest.mjs --dir .`

**If a step later says a file is not executable.** Some unpackers drop the executable bit. The check above does not need it. The runtime's own check, which the planting runs, does: it refuses and names the file, with `run chmod +x <file>`. Run that line in the folder the runtime was unpacked into, then the same step again. Windows has no such bit, and nothing there asks for it.

## Install

**In the Claude app, upload the `.zip`.** The app's upload takes a `.zip`, not a `.plugin` or `.skill`. Each `.zip` here is the same file, byte for byte, as its `.plugin` or `.skill` twin (same sha256).

- **The plugin** (Bonsai and every skill it bundles): upload `bonsai-garden-core.zip` where the app adds a plugin.
- **Bonsai alone**: upload `bonsai.zip` where the app adds a skill.

In Claude Code from a terminal, start Claude Code with the plugin folder you checked: `claude --plugin-dir core-plugin` (for that session). A `.skill` unzips into your skills folder (`~/.claude/skills/`); check it there, as above.

Bonsai checks himself again before anything else when he wakes.

## Why these, and not a build of your own

Only the garden's owners can seal these packages. A build from source without their keys is **unsealed**: its own check answers `UNSEALED`, and it never wakes. These files are the ones that do.

## Versions

The plugin carries the release's MAJOR.MINOR.PATCH, then its own build: 0.9.16.1-rc is the first build of release 0.9.16-rc. Each skill keeps its own version; a release never renumbers a skill or a kin.
