#!/usr/bin/env python3
# ---
# id: 01MAP8D8X2D7WHP2ZQ9R60X8Z4
# title: test-check-no-key-material — every plant refused, every quoted word let through, and the gate mutated to fail on each
# type: script
# tended-by: baisai
# created: 2026-12-25
# updated: 2026-12-30
# ---
"""test-check-no-key-material.py — tools/check-no-key-material.py held to spec-key-architecture-v2 §5.2: "a gate on the build
tree ... is mutated first and must fail on each plant."

    python3 tools/test-check-no-key-material.py

Each plant goes into a fresh temp tree (a clean file beside it) and must be refused with its rule's code; each clean case
must pass. Then the gate itself is broken in a copy, one guard at a time, and the plants that guard holds must get through
(the mutant SURVIVES the plant, so the plant's row goes red): a guard that no plant can tell from its mutant is not tested.

Every planted value is made up and built at run time from pieces, so this file holds none of what it plants (the gate run
on core's own tree reads this file too). HOME is pointed at a temp dir for every run, so K6 sees a planted gate there and
never this host's.
"""

from __future__ import annotations

import os
import re
import hashlib
import json
import subprocess
import sys
import tempfile
import time
from pathlib import Path

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
GATE = HERE / "check-no-key-material.py"

HEX = "ab" * 32
PREFIX = "302e0201" + "00300506032b6570" + "04220420"
PEM_HEAD = "-----BEGIN " + "PRIVATE KEY-----"
PEM_TAIL = "-----" + "END " + "PRIVATE KEY-----"
B64_PREFIX = "MC4CAQAwBQYDK2Vw" + "BCIEI"
BODY = "Q" * 64

TEXT = b"a released file\n"
TRUE = hashlib.sha256(TEXT).hexdigest()


def manifest(sha=None, path="a.txt", fmt="bonsai-garden-release-manifest/1", **more) -> bytes:
    return json.dumps({"format": fmt, "files": [{"path": path, "sha256": sha or TRUE}], **more}, indent=1).encode()


# (name, files {path: bytes}, env additions, plant a gate under HOME, expected rule code or None for clean)
CASES = [
    ("P1 PEM key with a body", {"k.pem": f"{PEM_HEAD}\n{BODY}\n{PEM_TAIL}\n".encode()}, {}, False, "K1"),
    ("P2 OpenSSH key, escaped newlines in JSON", {"c.json": ('{"k": "-----BEGIN OPENSSH ' + 'PRIVATE KEY-----\\n' + BODY + '"}').encode()}, {}, False, "K1"),
    ("P3 PKCS8 Ed25519 key as hex", {"a.txt": (PREFIX + HEX).encode()}, {}, False, "K2"),
    ("P4 PKCS8 Ed25519 key as base64", {"a.txt": (B64_PREFIX + "A" * 43).encode()}, {}, False, "K2"),
    ("P5 a 64-hex string in an unlisted file", {"seed.js": f"const s = '{HEX}';\n".encode()}, {}, False, "K3"),
    ("P6 an allowance that matches no file", {"tools/no-key-material-allow.json": b'{"allow":[{"path":"gone.txt","why":"a hash"}]}'}, {}, False, "K3"),
    ("P13 an allowance in a folder of tools/ that matches no file", {"tools/x/no-key-material-allow.json": b'{"allow":[{"path":"gone.txt","why":"a hash"}]}'}, {}, False, "K3"),
    ("P14 an allow list outside tools/ allows nothing", {"h.txt": f"sha256 {HEX}\n".encode(), "docs/no-key-material-allow.json": b'{"allow":[{"path":"h.txt","why":"a hash"}]}'}, {}, False, "K3"),
    ("P15 nor does one two folders down", {"h.txt": f"sha256 {HEX}\n".encode(), "tools/x/y/no-key-material-allow.json": b'{"allow":[{"path":"h.txt","why":"a hash"}]}'}, {}, False, "K3"),
    ("P16 a manifest's string that is not the file's hash", {"a.txt": TEXT, "SEED-MANIFEST.json": manifest(HEX)}, {}, False, "K3"),
    ("P17 a 64-hex string beside the files of a manifest", {"a.txt": TEXT, "SEED-MANIFEST.json": manifest(note=HEX)}, {}, False, "K3"),
    ("P21 the true hash written as an escape, and another string beside it", {"a.txt": TEXT, "SEED-MANIFEST.json": manifest(note=HEX).replace(TRUE.encode(), b"\\u%04x" % ord(TRUE[0]) + TRUE[1:].encode())}, {}, False, "K3"),
    ("P18 a manifest that is not at the root", {"a.txt": TEXT, "x/SEED-MANIFEST.json": manifest()}, {}, False, "K3"),
    ("P19 a manifest of another format", {"a.txt": TEXT, "SEED-MANIFEST.json": manifest(fmt="x/1")}, {}, False, "K3"),
    ("P20 a manifest that names a file which is not here", {"SEED-MANIFEST.json": manifest()}, {}, False, "K3"),
    ("P7 a 48-byte PKCS8 DER file", {"k.der": bytes.fromhex(PREFIX) + bytes(32)}, {}, False, "K4"),
    ("P8 a 32-byte binary, unlisted", {"k.bin": bytes(range(32))}, {}, False, "K4"),
    ("P9 a master in the environment", {}, {"BONSAI_GATE_TEST_MASTER_SALT": "x"}, False, "K5"),
    ("P10 a gate binary named in the environment", {}, {"BONSAI_GATE_BIN": "/nowhere"}, False, "K5"),
    ("P11 the gate turned off", {}, {"BONSAI_SIGN_VIA_GATE": "0"}, False, "K5"),
    ("P12 a signing gate in reach", {}, {}, True, "K6"),
    ("P22 PEM key with header lines and real line breaks", {"k.pem": f"{PEM_HEAD}\nProc-Type: 4,ENCRYPTED\nDEK-Info: AES-256-CBC,AB\n\n{BODY}\n".encode()}, {}, False, "K1"),
    ("P23 PKCS8 PEM with header lines and written line breaks", {"c.json": f'{{"k": "{PEM_HEAD}\\nProc-Type: 4,ENCRYPTED\\nDEK-Info: AES\\n\\n{BODY}"}}'.encode()}, {}, False, "K1"),
    ("P24 PEM key with header lines ended by CR LF", {"k.pem": f"{PEM_HEAD}\r\nComment: a: b c\r\n\r\nVersion: 1\r\n{BODY}\r\n".encode()}, {}, False, "K1"),
    ("C1 the PEM header quoted alone", {"q.md": f"Worked call: `{PEM_HEAD}` -> TRUE.\n".encode()}, {}, False, None),
    ("C2 the PKCS8 prefix alone, a constant", {"d.mjs": f"const P = Buffer.from('{PREFIX}', 'hex');\n".encode()}, {}, False, None),
    ("C3 a 64-hex string in a listed file", {"h.txt": f"sha256 {HEX}\n".encode(), "tools/no-key-material-allow.json": b'{"allow":[{"path":"h.txt","why":"a hash"}]}'}, {}, False, None),
    ("C6 a 64-hex string in a file that a folder's own list names", {"h.txt": f"sha256 {HEX}\n".encode(), "tools/x/no-key-material-allow.json": b'{"allow":[{"path":"h.txt","why":"a hash"}]}'}, {}, False, None),
    ("C7 a release manifest with the true hash of each file", {"a.txt": TEXT, "SEED-MANIFEST.json": manifest()}, {}, False, None),
    ("C4 a 63-hex and a 65-hex string", {"n.txt": f"{HEX[:63]}\n{HEX}c\n".encode()}, {}, False, None),
    ("C5 an empty master variable, the gate left on", {}, {"BONSAI_MASTER_SALT": "", "BONSAI_SIGN_VIA_GATE": "1"}, False, None),
]

# (name, find, replace, the plants that must get through)
MUTANTS = [
    ("PEM needs no body", r"""PRIVATE KEY-----(?:\s|\\n)+"
                 rb"(?:[A-Za-z-]+:(?:[^\n]*\n(?:\s|\\n)*[A-Za-z-]+:)*"
                 rb"(?:[^\n]*?(?:[^\S\n]|\\n)|[^\n]*\n(?:\s|\\n)*))?[A-Za-z0-9+/=]{40}")""", 'PRIVATE KEY-----")', ["C1"]),
    ("PEM reads real newlines only", r'PRIVATE KEY-----(?:\s|\\n)+', r'PRIVATE KEY-----\s+', ["P2"]),
    ("PKCS8 hex not looked for", "for rx in (PKCS8_HEX, PKCS8_B64):", "for rx in (PKCS8_B64,):", ["P3"]),
    ("PKCS8 base64 not looked for", "for rx in (PKCS8_HEX, PKCS8_B64):", "for rx in (PKCS8_HEX,):", ["P4"]),
    ("64-hex unbounded", 'HEX64 = re.compile(rb"(?<![0-9a-fA-F])[0-9a-fA-F]{64}(?![0-9a-fA-F])")', 'HEX64 = re.compile(rb"[0-9a-fA-F]{64}")', ["C4"]),
    ("64-hex allowed everywhere", "if hexes and not allowed(path):", "if False:", ["P5"]),
    ("a manifest's hashes are not compared", 'hashlib.sha256(files[r["path"]]).hexdigest() == r["sha256"]', 'r["path"] in files', ["P16"]),
    ("a manifest passes whole", "if m.group() not in known]", "if not known]", ["P17", "P21"]),
    ("a manifest anywhere", "if not MANIFEST.fullmatch(path):", "if not MANIFEST.search(path):", ["P18"]),
    ("a manifest of any format", 'doc["files"] if doc["format"] == "bonsai-garden-release-manifest/1" else []', 'doc["files"]', ["P19"]),
    ("a manifest is not known", "if not MANIFEST.fullmatch(path):", "if True:", ["C7"]),
    ("unused allowances forgiven", "        if n == 0:\n", "        if n < 0:\n", ["P6"]),
    ("an allow list anywhere counts", "if LIST.fullmatch(p)", "if p.endswith('no-key-material-allow.json')", ["P14", "P15"]),
    ("a folder's own list is not read", "if LIST.fullmatch(p)", 'if p == "tools/no-key-material-allow.json"', ["P13", "C6"]),
    ("DER key not looked for", "(len(b) == 48 and b.startswith(PKCS8_DER)) or ", "", ["P7"]),
    ("32-byte binaries passed", " or (len(b) == 32 and not allowed(path))", "", ["P8"]),
    ("master names not looked for", "        elif ENV_NAME.search(k):", "        elif False:", ["P9"]),
    ("gate binary not looked for", '        if k == "BONSAI_GATE_BIN":', '        if k == "BONSAI_GATE_BIN_":', ["P10"]),
    ("gate-off not looked for", '        elif k == "BONSAI_SIGN_VIA_GATE" and v == "0":', '        elif k == "BONSAI_SIGN_VIA_GATE" and v == "off":', ["P11"]),
    ("gate on the host not looked for", "    if GATE.exists():", "    if False:", ["P12"]),
    ("empty values counted", "        if not v:\n            continue\n", "", ["C5"]),
]

BASE_ENV = {k: v for k, v in os.environ.items() if not re.search(r"MASTER|SEED|SALT|PRIVATE_?KEY|SECRET_?KEY|SIGNING_?KEY|GATE", k, re.I)}


def run_case(gate: Path, files: dict, env_add: dict, plant_gate: bool, timeout: float | None = None):
    with tempfile.TemporaryDirectory() as tmp:
        tree, home = Path(tmp, "tree"), Path(tmp, "home")
        tree.mkdir()
        home.mkdir()
        (tree / "clean.txt").write_text("nothing here\n")
        for p, b in files.items():
            (tree / p).parent.mkdir(parents=True, exist_ok=True)
            (tree / p).write_bytes(b)
        if plant_gate:
            (home / ".bonsai-garden" / "bin").mkdir(parents=True)
            (home / ".bonsai-garden" / "bin" / "bonsai-gate").write_text("stand-in\n")
        env = {**BASE_ENV, "HOME": str(home), **env_add}
        r = subprocess.run([sys.executable, "-I", str(gate), "--tree", str(tree)], capture_output=True, text=True, env=env, timeout=timeout)
        return r.returncode, r.stdout + r.stderr


def judge(gate: Path) -> dict[str, tuple[bool, str]]:
    out = {}
    for name, files, env_add, plant_gate, want in CASES:
        rc, text = run_case(gate, files, env_add, plant_gate)
        cid = name.split()[0]
        if want:
            ok = rc == 1 and re.search(rf"^\s+- {want} ", text, re.M) is not None
        else:
            ok = rc == 0 and "REFUSED" not in text
        out[cid] = (ok, f"{name}: rc={rc}" + ("" if ok else f" | {text.strip().splitlines()[-1] if text.strip() else ''}"))
    return out


def main() -> int:
    failed = 0
    for cid, (ok, text) in judge(GATE).items():
        failed += not ok
        print(f"{'PASS' if ok else 'FAIL'}  {text}")
    # 5,000 header-shaped pieces after a PEM header and no body: the gate must answer, not backtrack
    crafted = {f"c{i}.txt": (PEM_HEAD + lead + unit * 5000).encode() for i, (lead, unit) in enumerate(
        ((" -:", " -:"), ("\n", "a:\n"), (" a:", " "), ("\\n", "\\n"), ("\n", "a: b c \n\n")))}
    t = time.time()
    try:
        rc, text = run_case(GATE, crafted, {}, False, timeout=20)
    except subprocess.TimeoutExpired:
        rc, text = None, "still running after 20 s"
    dt = time.time() - t
    ok = rc == 0 and dt < 1
    failed += not ok
    print(f"{'PASS' if ok else 'FAIL'}  T1 crafted header lines, 5,000 repeats: rc={rc} in {dt:.2f}s")
    src = GATE.read_text()
    with tempfile.TemporaryDirectory() as tmp:
        for name, find, repl, through in MUTANTS:
            n = src.count(find)
            if n != 1:
                failed += 1
                print(f"FAIL  M {name}: anchor found {n} times, not once")
                continue
            copy = Path(tmp, "gate.py")
            copy.write_text(src.replace(find, repl))
            res = judge(copy)
            red = [c for c in through if not res[c][0]]
            ok = red == through
            failed += not ok
            print(f"{'PASS' if ok else 'FAIL'}  M {name}: {', '.join(through)} red{'' if ok else ' (SURVIVED: the row stayed green)'} (watched to fail)")
    print(f"\n{failed} FAILED" if failed else "\nALL PASS")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
