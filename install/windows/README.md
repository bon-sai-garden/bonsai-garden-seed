# Install on Windows

**Another computer?** [Mac](../mac/README.md) · [Linux](../linux/README.md) · [Back to the README](../../README.md)

This guide starts from nothing installed and ends with Bonsai awake. Do the six steps in order.

> [!IMPORTANT]
> **Every grey box is a command you have to run.** Copy it with the button in its top right corner, paste it into **Command Prompt**, and press Enter. Let it finish before you go on to the next box. Where the text gives you a choice, run only the box that fits.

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

Open **Command Prompt**: open Start, type *cmd*, press Enter. Then fetch the installers:

```bat
cd %USERPROFILE%\Downloads
curl -O https://nodejs.org/dist/v26.15.1/node-v26.15.1-x64.msi
curl -O https://www.python.org/ftp/python/3.15.3/python-3.15.3-amd64.exe
curl -LO https://github.com/git-for-windows/git/releases/download/v2.56.1.windows.2/Git-2.56.1.2-64-bit.exe
curl -LsSf https://astral.sh/uv/0.14.0/install.ps1 -o uv-install.ps1
curl -fsSL https://claude.ai/install.cmd -o claude-install.cmd
```

---

## Step 2 · Install, one at a time

Stay in the same window. If Windows asks whether an installer may make changes, that is the installer asking for permission.

### Node.js

```bat
start node-v26.15.1-x64.msi
```

Click through the installer and keep every default.

### Python

```bat
start python-3.15.3-amd64.exe
```

> [!IMPORTANT]
> On the installer's first screen, **tick "Add python.exe to PATH"**. Then click **Install Now**.

### Git

```bat
start Git-2.56.1.2-64-bit.exe
```

Click through the installer and keep every default.

### uv

```bat
powershell -ExecutionPolicy ByPass -File uv-install.ps1
```

It prints a few lines and ends.

### Claude Code

```bat
claude-install.cmd
```

It prints a few lines and ends.

---

## Step 3 · Check the tools

Open a **new** Command Prompt window. The old one does not know the new programs yet.

```bat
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

If `python3` is not found, type this instead:

```bat
python --version
```

If a command is not found, restart the computer once and check again.

---

## Step 4 · Get Bonsai

This copies the garden's seed into your user folder and goes to the packages in it:

```bat
cd %USERPROFILE%
git clone https://github.com/bon-sai-garden/bonsai-garden-seed.git
cd bonsai-garden-seed\build
```

---

## Step 5 · Check the package

First, that the file arrived whole. These two commands each show a long number, and the two numbers must be the same:

```bat
certutil -hashfile bonsai-garden-core.zip SHA256
type bonsai-garden-core.zip.sha256
```

Then unpack it and let it check itself:

```bat
mkdir core-plugin
tar -xf bonsai-garden-core.zip -C core-plugin
node core-plugin\skills\bonsai\scripts\integrity\verify-manifest.mjs --dir core-plugin
```

It must answer `ok`, name who sealed it, and say `keys published`.

> [!WARNING]
> **Any other answer: stop, and use nothing in the package.**

---

## Step 6 · Install and wake him

Choose one.

**In the Claude desktop app:** upload `bonsai-garden-core.zip` where the app adds a plugin. The file is in your user folder, under `bonsai-garden-seed\build`.

**In Command Prompt:** start Claude Code with the folder you just checked. This holds for that session.

```bat
claude --plugin-dir core-plugin
```

Then call him by name: type **Bonsai** and press Enter. He checks himself once more before he wakes, and walks you in from there.

> [!TIP]
> Want Bonsai alone, without the garden's other skills? [`build/README.md`](../../build/README.md) lists every package, with the check for each.
