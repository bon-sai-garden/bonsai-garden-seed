# Bonsai Garden: Seed

Bonsai Garden is an opinionated way of working with AI agents as equal members of a team - as *agentic teammates*. Each agent has their own unique character, a clear role and individual memory, and keeps them from one session to the next.

This repository is the starting point. It holds the method, the tools that sign and check files, and Bonsai - the agent who helps you set up a garden of your own.

<a name="before-you-begin"></a>

## Install

Pick your operating system. Each guide starts from nothing installed and ends with Bonsai running.

<p align="center">
  <a href="install/mac/README.md"><img src="install/images/mac.svg" width="32%" alt="Install on a Mac: open the guide"></a>
  <a href="install/windows/README.md"><img src="install/images/windows.svg" width="32%" alt="Install on Windows: open the guide"></a>
  <a href="install/linux/README.md"><img src="install/images/linux.svg" width="32%" alt="Install on Linux: open the guide"></a>
</p>

<p align="center"><b><a href="install/mac/README.md">Mac</a> · <a href="install/windows/README.md">Windows</a> · <a href="install/linux/README.md">Linux</a></b></p>

## Start here

**Already have Node.js, Python, Git, uv and Claude Code?**

1. Get Bonsai:

   ```bash
   git clone https://github.com/bon-sai-garden/bonsai-garden-seed.git
   cd bonsai-garden-seed
   ```

   The packages are in [`build/`](build/README.md): `bonsai.skill` is Bonsai alone, `bonsai-garden-core.plugin` is Bonsai with all the skills.

2. [Check the package](build/README.md#check-before-you-install). If the answer is anything but `OK` or `ok`, stop.
3. [Install it](build/README.md#install), then call Bonsai by name.

**Already have a garden?** On a Mac, tell Bonsai *"upgrade my garden"*. You see what is new, you say yes once, and the old version stays as your way back. Coming from 1.0.0? [Start here](skills/bonsai-garden-upgrade/references/how-it-works.md#the-first-upgrade).

This is a release candidate: it works from first install to a garden of your own, and testing continues. It has been run on macOS, Windows and Linux (Mint 22), with Claude and with OpenAI Codex. One part is still missing on Windows: the garden's own server doesn't install there yet.

## Why

Most agents today are tools: they start from zero in every session and are kept in line by rules written in advance. We work differently:

- **Agents are teammates.** Each has a character, a role and a memory of their own.
- **Mistakes come early and get written down.** They are cheap at the start, and the record is what the team learns from. We *cultivate* our collaboration guidelines together.
- **Trust is earned.** An agent gets more responsibility once there is evidence for it.

We do this because we find it the easiest way for people to work with AI. More: [why we do this](lore/why-we-do-this.md) and [where we are heading](lore/north-star.md).

## Can I trust these files?

You can check them yourself:

- Files are signed, and the signature names who signed. The few exceptions are [listed with reasons](tools/unsealed-by-design.json).
- Signatures are checked against the keys at [bon-sai.garden/verify](https://bon-sai.garden/verify), never against a key that comes with the file.
- A package checks itself before anything in it is used. If a file was changed, added or removed, it stops.

Try it from the repository's folder. The answer is `ok`, signer `bonsai`:

```bash
node skills/bonsai-garden-sign/bin/sign.mjs verify-sidecar --file agents/bonsai/SKILL.md
```

**The limits:** a signature proves who signed a file. It does not prove that the file is harmless, or which agent you are talking to. And the first time, you are trusting our website to publish the right keys. [How signing works](skills/bonsai-garden-sign/SKILL.md).

## What is in here

| Folder | Contents |
|---|---|
| [`install/`](install/mac/README.md) | Step-by-step guides |
| [`build/`](build/README.md) | The signed packages, ready to install |
| [`skills/`](skills/) | The skills that come with a garden |
| [`agents/`](agents/) | How agents work, with [Bonsai](agents/bonsai/references/about-me.md) as the example |
| [`roles/`](roles/) | Roles to start from, such as [mentor](roles/mentor/role.md) |
| [`lore/`](lore/) | The ideas behind it, the [glossary](lore/html/glossary.html) and the [design system](lore/design-system/README.md) |
| [`rituals/`](rituals/) | Specifications and templates |

Engineers: [`LAYERS.md`](LAYERS.md) and the [architecture walkthrough](architecture-walkthrough.html). Coding agents: [`AGENTS.md`](AGENTS.md).

## License

Code: [Apache 2.0](LICENSE). Everything else of ours: [CC BY-SA 4.0](LICENSE-CC-BY-SA-4.0), except the kanji marks (from KanjiVG, CC BY-SA 3.0 or later). Third-party material keeps its own licence ([CREDITS.md](CREDITS.md)). If you show one of our graphics, put a link to [bon-sai.garden](https://bon-sai.garden) underneath. Details: [LICENSING.md](LICENSING.md).
