# build/

The library's sealed packages, ready to install. Built by the library's one builder, release 1.1.0-rc, sealed by each owner's key, every package checked from a clean folder before it was committed here.

**A package is not a copy of its source, by design.** The builder adds an *Installed build* line to each `SKILL.md`, writes its `version` single-quoted (as the Claude app writes it back on install) with any `-label` moved off the version into that line (`3.1.6-rc` becomes `'3.1.6'`, and `-rc` sits in the stamp), and folds a multi-line `description:` onto one quoted line; every other file is byte for byte. What vouches for a package is its own `MANIFEST.json`, sealed by its owner: check that, as below. A file's own seal inside a package holds wherever the package is unpacked: since `bonsai-garden-sign` 1.1.0 the address a seal was made at is provenance, not a verdict, and the verdict rests on the file's bytes, its signer and its id.

| File | What it is |
|---|---|
| `bonsai.skill` | **Bonsai alone**, the guardian spirit who walks a new gardener in |
| `bonsai-garden-core.plugin` | Bonsai **and** every skill of the library, as one plugin (version 1.1.0.1-rc) |
| `bonsai-garden-*.skill` | each skill the plugin bundles, as its own package (the plugin's own unit of that skill, byte for byte) |

Each file has its `.sha256` beside it.

Some skills need another one beside them: keys needs sign and mark, greeting needs mark, a few tools in mark need sign, and a few in portrait need greeting. Unpack them into the same folder, or take the plugin, which holds them all.

## Check before you install

The check runs on Node.js. Bonsai also needs Python, uv, Git and the `claude` command. If any of the five is not on your computer yet, the guide for your computer shows how to install them, step by step: [Mac](../install/mac/README.md), [Windows](../install/windows/README.md) or [Linux](../install/linux/README.md).

**Every grey box is something to type,** one command on each line. Use **Terminal** on a Mac or on Linux, and **Command Prompt** on Windows. Where there are two boxes, use the one for your computer.

### 1 · Go into this folder

You have this folder once you have cloned the seed, as the seed's [README](../README.md#start-here) says in step 1. If you have just done that, you are in `bonsai-garden-seed`, and this is all you type, on any computer:

```bash
cd build
```

If you are in the folder that holds `bonsai-garden-seed`, type this instead.

Mac and Linux:

```bash
cd bonsai-garden-seed/build
```

Windows:

```bat
cd bonsai-garden-seed\build
```

### 2 · See that the file arrived whole

The boxes below are for `bonsai.skill`, which is Bonsai alone. For the plugin or any other package, put the name of its file there instead.

Mac and Linux. It must answer `OK`:

```bash
shasum -a 256 -c bonsai.skill.sha256
```

Windows. Each line shows a long number, and the two numbers must be the same:

```bat
certutil -hashfile bonsai.skill SHA256
type bonsai.skill.sha256
```

### 3 · Unpack it and let it check itself

It must answer `ok`, name who sealed it, and say `keys published`. **Anything else: stop, and use nothing in it.**

**A `.skill`** unpacks into a folder of its own name. For `bonsai.skill`, on a Mac or Linux:

```bash
unzip bonsai.skill
cd bonsai
node scripts/integrity/verify-manifest.mjs
```

On Windows:

```bat
tar -xf bonsai.skill
cd bonsai
node scripts\integrity\verify-manifest.mjs
```

**The plugin** needs a new folder first. On a Mac or Linux:

```bash
mkdir core-plugin
cd core-plugin
unzip ../bonsai-garden-core.plugin
node skills/bonsai/scripts/integrity/verify-manifest.mjs --dir .
```

On Windows:

```bat
mkdir core-plugin
cd core-plugin
tar -xf ..\bonsai-garden-core.plugin
node skills\bonsai\scripts\integrity\verify-manifest.mjs --dir .
```

When the check has answered, go back to the `build` folder, on any computer:

```bash
cd ..
```

**If a step later says a file is not executable.** Some unpackers drop the executable bit. The check above does not need it. The runtime's own check, which the planting runs, does: it refuses, names the file, and shows the line that repairs it. Type that line in the folder the runtime was unpacked into, then do the same step again. Windows has no such bit, and nothing there asks for it.

## Install

### In the Claude app

Upload the `.zip`. The app's upload takes a `.zip`, not a `.plugin` or `.skill`. Each `.zip` here is the same file, byte for byte, as its `.plugin` or `.skill` twin (same sha256).

- **The plugin** (Bonsai and every skill it bundles): upload `bonsai-garden-core.zip` where the app adds a plugin.
- **Bonsai alone**: upload `bonsai.zip` where the app adds a skill.

### In Claude Code, from a terminal

**The plugin:** in the `build` folder, start Claude Code with the plugin folder you checked. It holds for that session:

```bash
claude --plugin-dir core-plugin
```

**A `.skill`** unpacks into your skills folder (`~/.claude/skills/`); check it there, as above.

Bonsai checks himself again before anything else when he wakes.

## Why these, and not a build of your own

Only the garden's owners can seal these packages. A build from source without their keys is **unsealed**: its own check answers `UNSEALED`, and it never wakes. These files are the ones that do.

## Versions

The plugin carries the release's MAJOR.MINOR.PATCH, then its own build: 1.1.0.1-rc is the first build of release 1.1.0-rc. Each skill keeps its own version; a release never renumbers a skill or a kin.
