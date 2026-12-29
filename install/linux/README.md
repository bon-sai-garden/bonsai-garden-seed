# Install on Linux

**Another computer?** [Mac](../mac/README.md) · [Windows](../windows/README.md) · [Back to the README](../../README.md)

This guide starts from nothing installed and ends with Bonsai awake. Do the six steps in order.

> [!IMPORTANT]
> **Every grey box is a command you have to run.** Copy it with the button in its top right corner, paste it into a **terminal**, and press Enter. Let it finish before you go on to the next box. Where the text gives you a choice, run only the box that fits.

**The steps:** [1 · Download](#step-1--download) · [2 · Install](#step-2--install-one-at-a-time) · [3 · Check the tools](#step-3--check-the-tools) · [4 · Get Bonsai](#step-4--get-bonsai) · [5 · Check the package](#step-5--check-the-package) · [6 · Install and wake him](#step-6--install-and-wake-him)

You need five programs. Node.js, Python, uv and Git are free. Claude Code needs a Claude plan.

| Program | What the garden uses it for |
|---|---|
| **Node.js** | Checks that a package is genuine, before you install and each time Bonsai wakes |
| **Python** | Draws Bonsai's introduction card |
| **Git** | Fetches the garden and keeps the history |
| **uv** | Installs and runs the garden's runtime |
| **Claude Code** | Where Bonsai wakes. The garden needs the `claude` command even if you use the desktop app |

---

## Step 1 · Download

Open a terminal and go to a folder for the downloads:

```bash
mkdir -p ~/Downloads
cd ~/Downloads
```

The downloads use `curl`, and some systems (Ubuntu's desktop among them) come without it. Check:

```bash
curl --version
```

If it answers `command not found` on Debian, Ubuntu or Mint, install it. On another system, install the package named `curl` the usual way. Run the first box, wait until it has finished, then the second:

```bash
sudo apt update
```

```bash
sudo apt install -y curl
```

**Node.js** comes in two builds. Ask your computer which one it needs:

```bash
uname -m
```

If it answers `x86_64`:

```bash
curl -O https://nodejs.org/dist/v26.15.1/node-v26.15.1-linux-x64.tar.gz
```

If it answers `aarch64`:

```bash
curl -O https://nodejs.org/dist/v26.15.1/node-v26.15.1-linux-arm64.tar.gz
```

**uv and Claude Code** are the same for both:

```bash
curl -LsSf https://astral.sh/uv/0.14.0/install.sh -o uv-install.sh
curl -fsSL https://claude.ai/install.sh -o claude-install.sh
```

---

## Step 2 · Install, one at a time

Stay in the same terminal window. `sudo` asks for your password.

### Python and Git

They come from your distribution. Run only what fits yours.

Debian, Ubuntu, Mint and Raspberry Pi OS, one box after the other:

```bash
sudo apt update
```

```bash
sudo apt install -y python3 git unzip
```

Fedora:

```bash
sudo dnf install -y python3 git unzip
```

Arch:

```bash
sudo pacman -Syu --needed python git unzip
```

### Node.js

This unpacks it into `~/.local`, in your home folder. Most distributions package an older Node.js than the garden needs.

```bash
mkdir -p ~/.local
tar -xzf node-v26.15.1-linux-*.tar.gz -C ~/.local --strip-components=1
```

### uv

```bash
sh uv-install.sh
```

It prints a few lines and ends. It also adds `~/.local/bin` to the places your terminal looks for programs, which Node.js and Claude Code need too.

### Claude Code

```bash
bash claude-install.sh
```

It prints a few lines and ends.

---

## Step 3 · Check the tools

Open a **new** terminal window. The old one does not know the new programs yet.

```bash
node --version
python3 --version
git --version
uv --version
claude --version
```

| Program | You are ready when it answers |
|---|---|
| Node.js | `v26` or higher |
| Python | `Python 3.9` or higher |
| Git | `git version 2` and a number |
| uv | a version number |
| Claude Code | a version number |

If a command is not found, restart the computer once and check again.

---

## Step 4 · Get Bonsai

This copies the garden's seed into your home folder and goes to the packages in it:

```bash
cd ~
git clone https://github.com/bon-sai-garden/bonsai-garden-seed.git
cd bonsai-garden-seed/build
```

---

## Step 5 · Check the package

First, that the file arrived whole. It must answer `OK`:

```bash
sha256sum -c bonsai-garden-core.zip.sha256
```

Then unpack it and let it check itself:

```bash
mkdir core-plugin
unzip -q bonsai-garden-core.zip -d core-plugin
node core-plugin/skills/bonsai/scripts/integrity/verify-manifest.mjs --dir core-plugin
```

It must answer `ok`, name who sealed it, and say `keys published`.

> [!WARNING]
> **Any other answer: stop, and use nothing in the package.**

---

## Step 6 · Install and wake him

Start Claude Code with the folder you just checked. This holds for that session.

```bash
claude --plugin-dir core-plugin
```

Then call him by name: type **Bonsai** and press Enter. He checks himself once more before he wakes, and walks you in from there.

> [!TIP]
> Want Bonsai alone, without the garden's other skills? [`build/README.md`](../../build/README.md) lists every package, with the check for each.
