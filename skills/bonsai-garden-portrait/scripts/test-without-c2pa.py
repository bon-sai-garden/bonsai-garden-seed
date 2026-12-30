#!/usr/bin/env python3
# ---
# id: 01MB33S5GH52DFDB9N15PNXE8A
# title: test-without-c2pa.py — a portrait on a host that cannot sign its certificate: made, said plainly, never a traceback
# type: script
# tended-by: baisai
# created: 2026-12-30
# updated: 2026-12-30
# ---
"""test-without-c2pa.py: the canonical portrait where a package its signed certificate (C2PA) needs is missing. On an
Intel Mac `cryptography` has no build past its advisories (2026-12-30), so the portrait is made without the certificate
and the tool says so in one sentence.

Packages are hidden by shims on PYTHONPATH that raise ImportError, never uninstalled; an Intel Mac is stood for by a
sitecustomize that answers for it (on a real one, or under Rosetta, the plain case is already the real thing).
Needs Pillow.   python3 skills/bonsai-garden-portrait/scripts/test-without-c2pa.py
"""

import os
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
TOOL = HERE / "make-canonical-portrait.py"
ok_all = True

try:
    from PIL import Image
except ImportError:
    sys.exit("test-without-c2pa: Pillow is needed (a case here makes a real portrait)")


def check(name, ok, detail=""):
    global ok_all
    ok_all &= bool(ok)
    print(f"  [{'PASS' if ok else 'FAIL'}] {name}" + ("" if ok else f" — {detail[-900:]}"))


def case(tmp, label, hide=(), machine=None, args=()):
    d = Path(tmp) / label
    shim = d / "shim"
    shim.mkdir(parents=True)
    for name in hide:
        (shim / name).mkdir()
        (shim / name / "__init__.py").write_text(f"raise ImportError('{name} is hidden by the test')\n")
    if machine:
        (shim / "sitecustomize.py").write_text(
            f"import platform, sys\nsys.platform = 'darwin'\nplatform.machine = lambda: {machine!r}\n"
        )
    src, out = d / "src.png", d / "portrait.png"
    Image.new("RGB", (700, 600), (20, 40, 200)).save(src)
    r = subprocess.run(
        [sys.executable, "-B", str(TOOL), "--slug", "kobun", "--source", str(src), "--out", str(out), "--name", "Kobun"]
        + ["--org", "Test Garden", "--skill-root", str(d), *args],
        capture_output=True,
        text=True,
        env={**os.environ, "PYTHONPATH": str(shim)},
    )
    return r.returncode, r.stdout + r.stderr, out, d


with tempfile.TemporaryDirectory(prefix="without-c2pa-") as tmp:
    signed = "manifest signed"
    for label, hide, machine, want, never in (
        ("intel-mac", ("cryptography", "c2pa"), "x86_64", "no safe build", "pip install"),
        ("intel-mac-with-c2pa", ("cryptography",), "x86_64", "no safe build", "pip install"),
        ("no-cryptography", ("cryptography",), "arm64", "cryptography", "Intel"),
        ("no-c2pa", ("c2pa",), "arm64", "c2pa-python", "Intel"),
    ):
        code, out, png, d = case(tmp, label, hide, machine)
        check(
            f"{label}: the portrait is made, one line says it has no signed certificate and why, no traceback",
            code == 0 and png.is_file() and out.count("no signed certificate (C2PA)") == 1 and want in out
            and never not in out and "Traceback" not in out and signed not in out,
            f"exit {code}: {out}",
        )
        check("  and the file carries no manifest, and no key was made for it",
              b"c2pa" not in png.read_bytes() and not (d / "identity").exists(), str(list(d.iterdir())))
    code, out, png, d = case(tmp, "dry", ("cryptography",), "x86_64", ("--dry-run",))
    check("--dry-run there promises no C2PA layer and writes nothing",
          code == 0 and "+ C2PA layer" not in out and "no signed certificate" in out and not png.exists(), out)

    code, out, png, d = case(tmp, "whole")
    try:
        import c2pa  # noqa: F401
        from cryptography import x509  # noqa: F401

        check("with both packages here, the portrait is signed as before",
              code == 0 and signed in out and b"c2pa" in png.read_bytes(), f"exit {code}: {out}")
    except ImportError:
        check("this Python lacks one of the packages: made, said, not signed",
              code == 0 and "no signed certificate (C2PA)" in out and signed not in out, f"exit {code}: {out}")

print("test-without-c2pa: " + ("all held" if ok_all else "FAILED"))
sys.exit(0 if ok_all else 1)
