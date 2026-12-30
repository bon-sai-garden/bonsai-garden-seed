---
id: 01M5VMSE9NGXY00JN7TCNN2X5K
title: "The integrity check of a package that carries no code: the template package.py fills"
type: template
tended-by: baisai
created: 2026-10-26
updated: 2026-10-30
---
# Integrity first, by hand

This package carries no executable file. Its check is code you can read below, before it runs. It needs only what the room already has: a shell, Python 3 (3.9 or later), and one download of the public key that sealed it. Nothing is installed. The check sends nothing about the person or this conversation; its only request out is that download, which, like any download, shows its server this room's address. Where this room's shell cannot download at all, the key reaches the check from the person instead: the same key, read as text from the same address and written to a file beside this package's folder; the block reads that file as bytes, runs nothing from it, and makes no request out. Block 2 says how.

Run the two blocks below in order, from this package's base directory: the folder that holds `SKILL.md` and `MANIFEST.json`, where the package is installed. If this room must copy the package first, copy it whole, hidden files included: `cp -a <dir>/. <dest>`. A `cp -R <dir>/*` drops every name that begins with a dot, and block 1 then stops on the missing seal. Do not look for the files with a listing tool first: some hide names that begin with a dot. The blocks open the files themselves. Copy each block exactly as it stands. Take every verdict from what a block prints, never from reading a file yourself.

**Anything but `1 ok` and `2 ok` means stop**, with one held answer: `given-ok`, which block 2 prints when its key was given by the person as block 2 says; it is a go, and it carries a debt, named there. Stop at the first block that does not print `ok`: never run block 2 after block 1 failed. Use nothing in this package, and tell the person which block failed or could not run, and exactly what it printed. No shell, no Python, no answer from the key's address and no key from the person: each is a check that could not run, and a stop, never a pass.

## 1. Every file is the one that was sealed

`MANIFEST.json` names every file with its sha256. Each must match, `SKILL.md` too, byte for byte, its frontmatter and description included. None may be missing, and nothing may be there that it does not name; a file the room itself dropped into the folder (`.DS_Store` after a Finder visit) is still not in the manifest: remove it and run the block again. A folder the block cannot list, or cannot enter, is named and stops it, since what is in it cannot be said; a folder with nothing in it holds nothing and passes. Every entry must be a plain file: a link, a folder in a file's place, a pipe or a device is named and never read. The manifest itself must be the file its seal, `.MANIFEST.json.bonsaisig`, was made over: its blake2b-512 equals the seal's `file-hash`. Every name is printed quoted, so nothing in the package can add a line to the verdict.

```bash
python3 -I - <<'EOF'
import hashlib, json, os, re, stat
slug = "@@SLUG@@"
for f in ("MANIFEST.json", ".MANIFEST.json.bonsaisig"):
    if not os.path.lexists(f):
        print(f"1 could not run: {f!r} is not in this folder. It is part of the package, and nothing here was checked. A copy or an install that drops names beginning with a dot (a `cp -R <dir>/*`) loses the seal; a listing tool may only hide such names. Run this check where the package is installed, in the folder that holds SKILL.md; if this room must copy the package, copy it whole, hidden files included: cp -a <dir>/. <dest>")
        raise SystemExit(1)
    if os.path.islink(f) or not stat.S_ISREG(os.lstat(f).st_mode):
        print(f"1 could not run: {f!r} is not a plain file here (a link, a folder, a pipe or a device): a finding; nothing was read from it")
        raise SystemExit(1)
DEEP = "a paper with more than 64 lists and objects inside one another is not read"
def deep(v):  # counted level by level, without a call to itself: some Pythons stop at the read, others only where a value is printed
    row = [v]
    for _ in range(64):
        row = [x for y in row if isinstance(y, (dict, list)) for x in (y.values() if isinstance(y, dict) else y)]
    return any(isinstance(x, (dict, list)) for x in row)
try:
    m = json.load(open("MANIFEST.json", encoding="utf-8"))
    s = json.load(open(".MANIFEST.json.bonsaisig", encoding="utf-8"))
    if deep(m) or deep(s):
        raise ValueError(DEEP)
    json.dumps(s, ensure_ascii=False).encode("utf-8")  # half a character is no text, and the signature is made over text
    if not isinstance(m, dict) or not isinstance(s, dict) or not isinstance(m.get("files") or {}, dict):
        raise ValueError("MANIFEST.json and its seal must each be a JSON object, and the manifest's files a JSON object")
except Exception as e:
    e = ValueError(DEEP) if isinstance(e, RecursionError) else e
    print(f"1 could not run: {type(e).__name__}: {str(e)!r}")
    raise SystemExit(1)
bad = []
if m.get("slug") != slug:
    bad.append(f"the manifest names {m.get('slug')!r}, not {slug!r}")
if m.get("algorithm") != "sha256":
    bad.append(f"the manifest's algorithm is {m.get('algorithm')!r}, not 'sha256'")
want = {}
for k, v in (m.get("files") or {}).items():
    if k.startswith(slug + "/"):
        want[k[len(slug) + 1 :]] = v
    else:
        bad.append(f"outside the package: {k!r}")
seen = set()
walk_errors = []  # a folder that cannot be listed is a finding: what is in it cannot be said
for d, dirs, files in os.walk(".", onerror=walk_errors.append):
    for n in sorted(dirs + files):
        f = os.path.relpath(os.path.join(d, n)).replace(os.sep, "/")
        if os.path.islink(f):
            bad.append(f"a link: {f!r}")
            continue
        if n not in files or f in ("MANIFEST.json", ".MANIFEST.json.bonsaisig"):
            continue
        seen.add(f)
        try:
            plain = stat.S_ISREG(os.lstat(f).st_mode)
        except OSError as e:
            bad.append(f"could not examine: {f!r} ({type(e).__name__})")
            continue
        if not plain:
            bad.append(f"not a plain file: {f!r}")
            continue
        if f not in want:
            bad.append(f"not in the manifest: {f!r}")
            continue
        try:
            digest = hashlib.sha256(open(f, "rb").read()).hexdigest()
        except OSError as e:
            bad.append(f"could not read: {f!r} ({type(e).__name__})")
            continue
        if digest != want[f]:
            bad.append(f"changed: {f!r}")
bad += [f"could not list: {e.filename!r} ({type(e).__name__})" for e in walk_errors]
bad += [f"missing: {f!r}" for f in sorted(set(want) - seen)]
try:
    skill = open("SKILL.md", "rb").read().decode("utf-8", "replace") if os.path.isfile("SKILL.md") else ""
except OSError:
    skill = ""
named = re.search(r"^name:\s*[\"']?([^\"'\n]+?)[\"']?\s*$", skill, re.M)
if not named or named.group(1) != slug:
    bad.append(f"SKILL.md does not name {slug!r}")
if hashlib.blake2b(open("MANIFEST.json", "rb").read(), digest_size=64).hexdigest() != s.get("file-hash"):
    bad.append("MANIFEST.json is not the file its seal was made over")
for k, v in (
    ("format", "bonsaisig/2"),
    ("target", "MANIFEST.json"),
    ("signer", "@@SIGNER@@"),
    ("role", "@@ROLE@@"),
    ("fingerprint", "@@FINGERPRINT@@"),
):
    if s.get(k) != v:
        bad.append(f"the seal's {k} is {s.get(k)!r}, not {v!r}")
if bad:
    print("1 FAILED: " + "; ".join(bad))
    raise SystemExit(1)
print(f"1 ok: {len(want)} files match the sealed manifest")
EOF
```

## 2. The sealing key vouches for the seal

The key is fetched from where it is published, never taken from this package: <@@KEY_URL@@>. Its fingerprint, the first 32 hex of its sha256, must be `@@FINGERPRINT@@`. The seal's signature must verify under it. The verifier is the code below: Ed25519 as RFC 8032 writes it, in Python's own integers, nothing imported beyond the standard library, no program started, nothing installed. It says no to a scalar at or above the group order, to a key or nonce that is not canonically encoded or not on the curve, and to a key or nonce of small order. A no is final. The signature covers `bonsai-seal-v2` and a newline, followed by every field of the seal but `signature` as canonical JSON: keys sorted, no whitespace, UTF-8 kept. The download takes at most 33 bytes of the answer and waits at most a minute for it; it follows a redirect as a browser does, and the fingerprint binds the key whatever carried it, so a redirect can change where the request lands and nothing in the verdict.

**Where this room's shell cannot reach that address, or the address answers with something that is not a 32-byte key** (a login page, a block page, an error page), the block prints `2 could not run` and says which. Then tell the person, and ask them for the key. The same key is published as text at <@@KEY_URL_HEX@@>: 64 hex characters, nothing else. They may open that address in their own browser and give you the 64 characters, or say in their own words that you may read it with a fetch tool you have. Write exactly those 64 characters to the file `@@SLUG@@-public-key.hex` beside this package's folder, in the folder that holds it, never inside it (block 1 would name a file the manifest does not); the stop line prints that file's full path. Then run the block again, unchanged. It takes the file before the address and reads it as bytes, running nothing from it: the only thing it takes is exactly 64 hex characters with nothing but whitespace around them, and anything else stops it, named by the file and never printed. The fingerprint check then binds the key whatever carried it: a key that is not the one with the fingerprint above fails; if the file was written from the key's address and the block says the fingerprint is wrong, read the address again and compare all 64 characters before calling it a finding. No request goes out. The verdict is `2 given-ok`, never `ok`, and it carries one debt: the block did not reach the key's published address, so it cannot say that the key still stands there. The second witness, at the end of this page, is then not a courtesy but the person's to do, and the line names its address. The file holds only a public key as text; it may stay or go, and while it stays the block takes it before the address. So a key file you did not write, or a `given-ok` in a room whose shell reaches the address, means someone else put it there: remove it and run the block again. At that path the block takes a plain file or nothing: a link, a folder, a pipe or a device there is a finding, and the block stops naming it, reads nothing from it and asks for nothing to be written there; a file larger than 4096 bytes is stopped by its size before it is read. Nothing on this page is yours to edit: a block that differs from this page is a finding.

```bash
python3 -I - <<'EOF'
import base64, hashlib, json, os, threading, urllib.request
KEY_FILE = os.path.join("..", "@@SLUG@@-public-key.hex")  # the key as text, written by hand beside this package's folder, never inside it
DEEP = "a paper with more than 64 lists and objects inside one another is not read"
def deep(v):  # counted level by level, without a call to itself: some Pythons stop at the read, others only where a value is printed
    row = [v]
    for _ in range(64):
        row = [x for y in row if isinstance(y, (dict, list)) for x in (y.values() if isinstance(y, dict) else y)]
    return any(isinstance(x, (dict, list)) for x in row)
try:
    s = json.load(open(".MANIFEST.json.bonsaisig", encoding="utf-8"))
    if deep(s):
        raise ValueError(DEEP)
    json.dumps(s, ensure_ascii=False).encode("utf-8")  # half a character is no text, and the signature is made over text
    sig = base64.b64decode(s["signature"], validate=True)
except FileNotFoundError as e:
    print(f"2 could not run: {e.filename!r} is not in this folder: this copy of the package is not whole, or this is not its base directory; block 1 says what to do")
    raise SystemExit(1)
except Exception as e:
    e = ValueError(DEEP) if isinstance(e, RecursionError) else e
    print(f"2 could not run: {type(e).__name__}: {str(e)!r}")
    raise SystemExit(1)
where = os.path.abspath(KEY_FILE)
ask = f"Tell the person, and ask them for the key: to open @@KEY_URL_HEX@@ in their own browser and give you its 64 characters, or to say in their own words that you may read that address with a fetch tool you have. Write exactly those 64 characters to the file {where!r} (beside this package's folder, never inside it), and run this block again, unchanged: it takes the file first and makes no request"
if os.path.lexists(KEY_FILE) and (os.path.islink(KEY_FILE) or not os.path.isfile(KEY_FILE)):
    print(f"2 could not run: something that is not a plain file is already at {where!r} (a link, a folder, a pipe or a device). This block read nothing from it, and the key does not go there: the page never asked for it, so it is a finding; look at what it is and who put it there, and once it is gone, run this block again, unchanged")
    raise SystemExit(1)
given = os.path.isfile(KEY_FILE)
if given:
    try:
        size = os.path.getsize(KEY_FILE)
        if size > 4096:
            print(f"2 could not run: the key file {where!r} is {size} bytes, not the key's 64 hex characters: nothing of it was read; write there exactly what @@KEY_URL_HEX@@ returns, and nothing else")
            raise SystemExit(1)
        text = open(KEY_FILE, "rb").read(4097).strip()
    except Exception as e:
        print(f"2 could not run: the key file {where!r} could not be read ({type(e).__name__}: {str(e)!r})")
        raise SystemExit(1)
    if len(text) != 64 or not all(c in b"0123456789abcdefABCDEF" for c in text):
        print(f"2 could not run: the key file {where!r} does not hold the key's 64 hex characters and nothing else ({len(text)} bytes once the whitespace around them is dropped): write there exactly what @@KEY_URL_HEX@@ returns")
        raise SystemExit(1)
    key = bytes.fromhex(text.decode("ascii"))
else:
    got = {}
    def fetch():
        try:
            req = urllib.request.Request("@@KEY_URL@@", headers={"User-Agent": "bonsai-garden-integrity"})
            with urllib.request.urlopen(req, timeout=30) as r:
                got["key"] = r.read(33)  # a key is 32 bytes; a 33rd says the answer is not the key, and nothing more is read
        except Exception as e:
            got["error"] = e
    DEADLINE = 60  # seconds for the whole download, headers and body; the 30 above is per socket operation
    t = threading.Thread(target=fetch, daemon=True)
    t.start()
    t.join(DEADLINE)
    if "key" not in got:
        e = got.get("error")
        code = getattr(e, "code", None)
        said = f"the key's address answered {code}, not the key" if isinstance(code, int) else f"the key's address was not reached from this room's shell ({type(e).__name__}: {str(e)!r})" if e is not None else f"the key's address did not answer within {DEADLINE} seconds"
        print(f"2 could not run: {said}. {ask}")
        raise SystemExit(1)
    key = got["key"]
    if len(key) != 32:
        print(f"2 could not run: the key's address answered with {'more than 32' if len(key) > 32 else len(key)} bytes, not a 32-byte key (a login page, a block page or an error page answers like that). {ask}")
        raise SystemExit(1)
fp = hashlib.sha256(key).hexdigest()[:32]
bad = []
if len(key) != 32:
    bad.append(f"the key is {len(key)} bytes, not 32")
if fp != "@@FINGERPRINT@@":
    bad.append(f"the key's fingerprint is {fp!r}, not '@@FINGERPRINT@@'" + (": if this file was written from the key's address, read the address again and compare all 64 characters; a key from anywhere else is a finding" if given else ""))
if bad:
    print("2 FAILED: " + "; ".join(bad))
    raise SystemExit(1)
payload = (
    "bonsai-seal-v2\n"
    + json.dumps({k: v for k, v in s.items() if k != "signature"}, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
).encode("utf-8")

# Ed25519, verify only, as RFC 8032 writes it (section 5.1), in Python's own integers. No secret is ever here.
p = 2**255 - 19  # the field
d = -121665 * pow(121666, p - 2, p) % p  # the curve: -x^2 + y^2 = 1 + d x^2 y^2
L = 2**252 + 27742317777372353535851937790883648493  # the order of the base point B
ONE = (0, 1, 1, 0)  # the identity, in extended coordinates (X, Y, Z, T)

def decode_point(b):
    """Section 5.1.3: 32 bytes to a point, or None wherever the RFC says decoding fails."""
    y = int.from_bytes(b, "little")
    sign, y = y >> 255, y & ((1 << 255) - 1)
    if y >= p:  # no: not canonically encoded (a y at or above p)
        return None
    x2 = (y * y - 1) * pow(d * y * y + 1, p - 2, p) % p
    x = pow(x2, (p + 3) // 8, p)
    if (x * x - x2) % p:
        x = x * pow(2, (p - 1) // 4, p) % p
    if (x * x - x2) % p:  # no: not on the curve (x^2 has no square root)
        return None
    if x == 0 and sign:  # no: x = 0 with the sign bit set
        return None
    if x & 1 != sign:
        x = p - x
    return (x, y, 1, x * y % p)

def point_add(P, Q):
    """Section 5.1.4: the addition law in extended coordinates."""
    A, B_ = (P[1] - P[0]) * (Q[1] - Q[0]) % p, (P[1] + P[0]) * (Q[1] + Q[0]) % p
    C, D = 2 * P[3] * Q[3] * d % p, 2 * P[2] * Q[2] % p
    E, F, G, H = B_ - A, D - C, D + C, B_ + A
    return (E * F % p, G * H % p, F * G % p, E * H % p)

def scalar_mul(k, P):
    """k times P, by doubling and adding, k read from its lowest bit up."""
    Q = ONE
    while k:
        if k & 1:
            Q = point_add(Q, P)
        P, k = point_add(P, P), k >> 1
    return Q

def same_point(P, Q):
    """Both coordinates compared, in projective form: X1 Z2 = X2 Z1 and Y1 Z2 = Y2 Z1."""
    return (P[0] * Q[2] - Q[0] * P[2]) % p == 0 and (P[1] * Q[2] - Q[1] * P[2]) % p == 0

def small_order(P):
    """8 P is the identity: a point of the torsion subgroup, under which a signature could be forged."""
    return same_point(scalar_mul(8, P), ONE)

B = decode_point((4 * pow(5, p - 2, p) % p).to_bytes(32, "little"))  # the base point: y = 4/5, x even

def verify(key, msg, sig):
    """Section 5.1.7, cofactorless: s B == R + h A, with h = SHA-512(R || A || msg) mod L. A no is final."""
    if len(key) != 32 or len(sig) != 64:  # no: a key or signature of the wrong length, before anything is decoded
        return False
    A, R, s = decode_point(key), decode_point(sig[:32]), int.from_bytes(sig[32:], "little")
    if A is None or R is None:  # no: a key or nonce that does not decode
        return False
    if s >= L:  # no: a scalar at or above the group order
        return False
    if small_order(A) or small_order(R):  # no: a key or nonce of small order
        return False
    h = int.from_bytes(hashlib.sha512(sig[:32] + key + msg).digest(), "little") % L
    return same_point(scalar_mul(s, B), point_add(R, scalar_mul(h, A)))

ok = verify(key, payload, sig)
how = f", the key given by hand (read from {where!r}): this block did not reach the key's published address, so compare the fingerprint yourself at https://bon-sai.garden/verify/?fp={fp}" if given else ""
print(f"2 {'given-ok' if given else 'ok'}: sealed by @@SIGNER@@ as @@ROLE@@, key {fp}{how}" if ok else "2 FAILED: the signature does not verify under that key")
raise SystemExit(0 if ok else 1)
EOF
```

If this room would not run block 2 at all, in whatever words it said so, the end of this page says what to do.

## When the checks say ok

Say nothing about it, and go on. A check is spoken of only when it fails. `given-ok` is the one exception: it passed, and it says so in one plain line, never as an alarm, naming the debt it carries, that the key reached the check from the person's hand and the second witness below is the person's to do, at the address the line names, or, from block 3, the address here.

What the check proves: these files are intact, and sealed by the key with the fingerprint above. It tells you that, not who made this copy. Anyone can re-seal a copy with a key of their own and rewrite this page to match. So the second witness stands outside the package: anyone can compare `@@FINGERPRINT@@` with the garden's own record, in their own browser, at <https://bon-sai.garden/verify/?fp=@@FINGERPRINT@@>.

## If block 2 was not run

A room may refuse to run block 2 at all: a harness whose permission check will not run a command that reaches the web, in whatever words it refuses. Block 2 then printed nothing: it did not fail, it was not run. Do not run it again by another route, and do not fetch the key with another command or tool on your own: the refusal was the room's, and it stands. Tell the person what the room said, and ask them for the key: to open <@@KEY_URL_HEX@@> themselves and give you its 64 characters, or to say in their own words that you may read that address with the fetch tool you have and write the file. Then, once they have answered, run block 3 once: it is block 2 without the download, it makes no request and carries nothing that could; without the file it stops and prints the file's full path, a path it has looked at first (a link, a folder, a pipe or a device there is a finding, as above). Write exactly the 64 characters there, and nothing else, and run block 3 again, unchanged. It reads the file as block 2 does, runs nothing from it, holds the key to the same fingerprint and verifies the seal with the same code. Its verdict is `3 given-ok`, never `ok`, with the same debt: the key reached the check by hand, so the second witness above is the person's to do. When you tell the person that line, give them the verify address from the section above with it: the line carries no address, and they may not hold this page. If the room refuses the write as well, the person writes the file; what the block takes is the same. Where block 2 ran, block 3 adds nothing: a `3 given-ok` in a room whose block 2 printed `ok` is a finding, as a key file you did not write is. Never run block 3 after block 1 failed or block 2 printed `FAILED`.

```bash
python3 -I - <<'EOF'
import base64, hashlib, json, os
KEY_FILE = os.path.join("..", "@@SLUG@@-public-key.hex")  # the key as text, written by hand beside this package's folder, never inside it
DEEP = "a paper with more than 64 lists and objects inside one another is not read"
def deep(v):  # counted level by level, without a call to itself: some Pythons stop at the read, others only where a value is printed
    row = [v]
    for _ in range(64):
        row = [x for y in row if isinstance(y, (dict, list)) for x in (y.values() if isinstance(y, dict) else y)]
    return any(isinstance(x, (dict, list)) for x in row)
try:
    s = json.load(open(".MANIFEST.json.bonsaisig", encoding="utf-8"))
    if deep(s):
        raise ValueError(DEEP)
    json.dumps(s, ensure_ascii=False).encode("utf-8")  # half a character is no text, and the signature is made over text
    sig = base64.b64decode(s["signature"], validate=True)
except FileNotFoundError as e:
    print(f"3 could not run: {e.filename!r} is not in this folder: this copy of the package is not whole, or this is not its base directory; block 1 says what to do")
    raise SystemExit(1)
except Exception as e:
    e = ValueError(DEEP) if isinstance(e, RecursionError) else e
    print(f"3 could not run: {type(e).__name__}: {str(e)!r}")
    raise SystemExit(1)
where = os.path.abspath(KEY_FILE)
if os.path.lexists(KEY_FILE) and (os.path.islink(KEY_FILE) or not os.path.isfile(KEY_FILE)):
    print(f"3 could not run: something that is not a plain file is already at {where!r} (a link, a folder, a pipe or a device). This block read nothing from it, and the key does not go there: the page never asked for it, so it is a finding; look at what it is and who put it there, and once it is gone, run this block again, unchanged")
    raise SystemExit(1)
if not os.path.isfile(KEY_FILE):
    print(f"3 could not run: no key file at {where!r}. This block makes no request: ask the person for the key's 64 hex characters, as text, from the address the page names in block 2, write exactly those to that file (beside this package's folder, never inside it), and run this block again, unchanged")
    raise SystemExit(1)
try:
    size = os.path.getsize(KEY_FILE)
    if size > 4096:
        print(f"3 could not run: the key file {where!r} is {size} bytes, not the key's 64 hex characters: nothing of it was read; write there exactly the 64 characters the key's text address returns, and nothing else")
        raise SystemExit(1)
    text = open(KEY_FILE, "rb").read(4097).strip()
except Exception as e:
    print(f"3 could not run: the key file {where!r} could not be read ({type(e).__name__}: {str(e)!r})")
    raise SystemExit(1)
if len(text) != 64 or not all(c in b"0123456789abcdefABCDEF" for c in text):
    print(f"3 could not run: the key file {where!r} does not hold the key's 64 hex characters and nothing else ({len(text)} bytes once the whitespace around them is dropped): write there exactly the 64 characters the key's text address returns")
    raise SystemExit(1)
key = bytes.fromhex(text.decode("ascii"))
fp = hashlib.sha256(key).hexdigest()[:32]
bad = []
if len(key) != 32:
    bad.append(f"the key is {len(key)} bytes, not 32")
if fp != "@@FINGERPRINT@@":
    bad.append(f"the key's fingerprint is {fp!r}, not '@@FINGERPRINT@@': if this file was written from the key's address, read the address again and compare all 64 characters; a key from anywhere else is a finding")
if bad:
    print("3 FAILED: " + "; ".join(bad))
    raise SystemExit(1)
payload = (
    "bonsai-seal-v2\n"
    + json.dumps({k: v for k, v in s.items() if k != "signature"}, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
).encode("utf-8")

@@VERIFIER@@
ok = verify(key, payload, sig)
print(f"3 given-ok: sealed by @@SIGNER@@ as @@ROLE@@, key {fp}, the key given by hand (read from {where!r}): this block made no request and did not reach the key's published address, so compare the fingerprint yourself at the verify address in the section above" if ok else "3 FAILED: the signature does not verify under that key")
raise SystemExit(0 if ok else 1)
EOF
```
