---
id: 01MB36TW6ER6R0XHZ23069DJY8
title: "bonsai-garden-upgrade: how it works"
type: reference
tended-by: baisai
created: 2026-12-30
updated: 2026-12-30
---

# How an upgrade works

**The idea: new folders, and three pointers.** A garden finds its seed and its runtime through three settings in its own git
config: `bonsai.core`, `bonsai.rt` and `core.hooksPath`. Every version gets a folder of its own, with the version in its name.
An upgrade changes the pointers. Going back changes them again. No version is ever written over.

## Where things are

| Place | What it holds |
|---|---|
| `~/.bonsai-garden/versions/seed-<version>/` | one seed, as published |
| `~/.bonsai-garden/versions/runtime-<version>/` | one runtime, as published |
| `~/.bonsai-garden/upgrades/<garden id>/` | the record of each upgrade of this garden, and the old files it needs to go back |
| the garden's `runtime.json` | which runtime the commit check trusts; written new, then sealed by the gardener |

Nothing here is deleted by the skill. When no garden uses an old version any more, its folder can go. While you want the way
back, keep it.

## The steps

1. **Look.** An unfinished upgrade comes first. Then it reads what the garden has and what is published.
2. **Refuse early.** Changes that are not committed. An older version than the installed one. A runtime too old for the new
   seed. A seed or runtime edited by hand. Another commit check. No internet. A garden whose own check fails already: after
   the upgrade nobody could tell what caused it.
3. **Fetch and check.** The new package goes into a temporary folder. The checker of the **old** seed, which the garden
   already trusts, checks every file and asks the published keys who sealed it. Nothing of the new seed runs before that. The
   new runtime is checked in the same way.
4. **Ask once.** Until the yes, only the temporary folder was written, and it is removed.
5. **Write the way back down.** The new folders are put in place and checked again. Then the record goes to disk: the old
   folders, the three settings, the old `runtime.json`, the server's record.
6. **Switch.** First the pointers and `runtime.json`, then the garden server.
7. **Check.** The runtime's doctor and the server's probe. `runtime.json` is new and not yet sealed, so the doctor names it.
   That one finding is expected. Any other sends the garden back.
8. **Go back** if step 6 or 7 fails: pointers, files, server, and the old version's own check at the end.

The record says at each moment how far the upgrade is. That is why a cut-off upgrade can be taken back or finished. Going back
needs no internet: the old folders are compared with the fingerprints taken before the switch.

The record holds no key. It never holds a copy of the garden's `.mcp.json`, because that file may.

## Going back later

Going back after a good upgrade changes only what that upgrade changed. So the script first looks whether the garden still
stands where the upgrade left it. It refuses, changes nothing and names the difference when:

- one of the three settings, or `runtime.json`, is another one now
- the garden server is another one now: taken out, given another name or port, moved between Claude Code and Codex, or first
  installed after the upgrade. The script then prints the lines that put this right. After that, `back` works.

The garden server is always started anew, in both directions, even when its record says the right one already runs. At the end the script reads the file that starts the server. If that file does not name the old runtime, the run ends with
exit 3 and the lines to run.

A cut-off upgrade is taken up by one run only. When two start at the same time, one goes on and the others are refused. A
run that was killed blocks nobody.

## Where it runs

It has been run on a Mac. On Linux nobody has tried it yet. On Windows every command is refused at once, and nothing is
changed.

## The first upgrade

A seed from before this skill, such as 1.0.0, does not have it. The new seed brings it. Fetch the new package, let the seed you have check it, and run
the script from there. Nothing in the garden changes until the yes.

    mkdir new-seed
    curl -fL -o new-seed.plugin https://github.com/bon-sai-garden/bonsai-garden-seed/raw/<release tag>/build/bonsai-garden-core.plugin
    unzip -q new-seed.plugin -d new-seed

Find the seed you have with `git config bonsai.core`, in the garden's folder. Its checker is in one of two places:

- a plugin folder: `skills/bonsai-garden-keys/scripts/integrity/verify-manifest.mjs`
- a clone: `skills/bonsai-garden-core-plugin/scripts/verify-manifest.mjs`

Run it with `node` on the new folder. Go on only when its first word is `ok`:

    node <the checker> --dir "$PWD/new-seed"
    node new-seed/skills/bonsai-garden-upgrade/scripts/upgrade.mjs look --pot <garden>

The script fetches and checks the seed once more by itself and gives it its own folder. `new-seed` can go afterwards.

## Without a connection to the release pages

`look` and `upgrade` also take copies brought by hand: `--seed <bonsai-garden-core.plugin>` and `--runtime <folder or address>`.
They are checked in exactly the same way, so the published keys still have to answer.

## How a run ends

| Exit | Meaning |
|---|---|
| 0 | done, or nothing to do |
| 1 | the upgrade failed, and the garden is on the old version again, checked |
| 2 | refused; nothing was changed |
| 3 | stopped halfway; the lines to run are printed |
| 64 | a wrong command |
