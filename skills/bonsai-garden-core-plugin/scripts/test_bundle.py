#!/usr/bin/env python3
# ---
# id: 01M67K9YYK3CYHAFY49C833TNT
# title: test_bundle.py — a package wakes from its own garden's key list under the gardener's pin, garden-ok, watched red first (A32 to A37)
# type: script
# tended-by: baisai
# created: 2026-10-31
# updated: 2026-12-19
# ---
"""test_bundle.py: the package and the pin (B10-66; spec-gardeners-keys §11 and §13, A32 to A37; Mori-shin's build order P5).

The rule: a package of a planted garden carries its garden's latest key list as `identity/garden-attestation.json`, listed in
MANIFEST.json and so under the owner's seal. The builder writes it and REFUSES a body the reader refuses or one that does not
list the key the package is sealed with. `verify-manifest.mjs --keys bundle` takes THE KEY from that envelope and THE TRUST from
the gardener's pin, the one runbook step 7k writes (`~/.bonsai-garden/pins/<garden-id>.json`, in his home, never in the package or
the pot), and the word is `garden-ok`, never `ok`, never `pot-ok`. No wake makes a network request or reads a clock.

On test_package.py's planted garden (fixture keys through the gate's test mode; nothing real is sealed, nothing in the live tree is
read for keys). The envelope is made by a small node program (below) from the emission of core's own reader: fixkin's key is the
shin the envelope lists, fixother's the guardian's, root and gardener are throwaway.

  B0  control: the owner package of a planted garden builds, carries the envelope byte for byte, lists it in the manifest; under
      the pin it reads `garden-ok … keys bundle <garden id> (pinned)`, exit 0, and never satisfies `^ok`
  A32 the builder refuses, each named: an envelope that fails a reader row (sequence), one with a signature missing (the
      gardener's: no `consent`), one that does not list the package's own sealing key, one whose guardian's `parent` is not the
      registry's Bonsai, a planted garden (garden.json) with no envelope at all; the origin's own garden (no garden.json) builds
      and carries none; a list past its end date is written and said (`lapsed`), never refused
  A32o the origin's own garden WITH garden.json (pot.json role origin, its id; core's isOriginPot, asked through origin-of.mjs) builds
      and carries no envelope; an origin that holds a list is refused; unclear is planted (another garden's id, another role, a
      pot.json that does not parse, a root fingerprint in garden.json): each refused for want of its list (Mori-shin, 2026-12-19)
  A33 `--keys bundle` on a package whose envelope fails a reader row, or whose shin signature is made under another key: refused
      by the row's name, before any seal is asked (the manifest is made consistent so only the order shows it)
  A34 a custodian manifest (a newborn's first package) under `--keys bundle`: refused, naming the pot route, before any key or pin
  A35 no pin for the garden, no pin for the slug, a pin for another fingerprint, a pin that sits in the package, a body that says
      `lab-preview: true` with no pin, a seal whose key the list does not hold: each its own word and never `garden-ok`
  A36 the word by name: it never satisfies `^ok`; the builder's own wake check refuses it for an owner build
  A37 no wake makes a network request, and none reads a clock (a preload records fetch, sockets, DNS and every Date call made
      from the verifier's own code; the control proves the preload sees them)
  S   sign.mjs verify-sidecar --keys bundle --bundle <package>: garden-ok on the manifest, the same refusals by the same words
  M   each guard watched to fail: the word, the custodian refusal, the pin check, the untrusted word, the reader, the key-in-body
      check, the builder's refusals (reader with the registry's Bonsai, the sealing key), the network and the clock in a wake

  BONSAI_GATE_TEST_MASTER_SALT=<throwaway, 64 hex> BONSAI_GATE_BIN=<the gate> python3 -B test_bundle.py
"""

from __future__ import annotations

import hashlib
import importlib.util
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("bonsai_test_newborn", HERE / "test_newborn.py")
N = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(N)
X, T, P = N.X, N.T, N.P

# The one plain line a garden-ok wake carries, in the gardener's own words (2026-10-31). Held here once, so the A36 row and the
# mutant rows that say "no plain line" read the same words as the fillers print; a stale copy would make a mutant row pass for nothing.
GARDEN_OK_LINE = "My keys are my garden's own list, pinned by my gardener; nobody outside has checked it."
ARRIVAL_LINE = "My keys come from my home garden, whose root my gardener here pinned; nobody outside has checked it."  # an arrival's garden-ok line (23 Dec)
VM = N.VM
first_line, word = N.first_line, N.word
ENV = "identity/garden-attestation.json"

# The envelope's maker: core's emitted reader for the bytes it signs, fixkin's and fixother's keys from the gate's test master
# (a provider signs; nothing reads custody), throwaway keys for the rest. `mutate` plants one fault, then signs, so only that
# row of the reader (or that signature) is the fault.
ENVELOPE_JS = r"""
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const core = process.argv[2];
const spec = JSON.parse(process.argv[3]);
const imp = (rel) => import(pathToFileURL(path.join(core, rel)).href);
const R = await imp('skills/bonsai-garden-sign/lib/attestation-reader.mjs');
const { mintKeyProvider } = await imp('skills/bonsai-garden-sign/lib/key-provider.mjs');
const { fpIndices } = await imp('skills/bonsai-garden-keys/lib/garden.mjs');
const { chars } = await imp('skills/bonsai-garden-mark/namespace.mjs');
const master = process.env.BONSAI_GATE_TEST_MASTER_SALT;
const fp32 = (raw) => crypto.createHash('sha256').update(raw).digest('hex').slice(0, 32);
// the two kanji after a pair are drawn from the 1,024 like every other: core's reader checks that (0.10.3), and 山, 川 and 空 are not in the set
const TAIL = ['木石', '水火', '花月', '海木', '石水'];
let tails = 0;
function provided(salt) {
  const p = mintKeyProvider(master, salt);
  const raw = Buffer.from(p.publicKeyHex(), 'hex');
  return { raw, fingerprint: fp32(raw), sign: (bytes) => p.sign(bytes).toString('base64') };
}
function throwaway() {
  const k = crypto.generateKeyPairSync('ed25519');
  const raw = k.publicKey.export({ format: 'der', type: 'spki' }).subarray(-32);
  return { raw, fingerprint: fp32(raw), sign: (bytes) => crypto.sign(null, bytes, k.privateKey).toString('base64') };
}
const entity = (k) => ({ id: chars(fpIndices(k.fingerprint, 2)) + TAIL[tails++ % TAIL.length], fingerprint: k.fingerprint, 'public-key': k.raw.toString('base64'), 'fp-attests': 2 });
const root = throwaway();
const guardian = provided(spec.guardianSalt);
const gardener = throwaway();
const shin = spec.mutate === 'no-fixkin' ? [throwaway()] : [provided(spec.shinSalt)];
const body = {
  garden: { id: spec.garden, namespace: '木水庭', 'root-fingerprint': root.fingerprint, 'root-public-key': root.raw.toString('base64') },
  guardian: { ...entity(guardian), parent: spec.mutate === 'bad-parent' ? 'f'.repeat(32) : spec.parent, picked: 'default' },
  gardener: entity(gardener),
  shin: R.shinOrder(shin.map(entity)),
  'custody-tier': 'software-fallback',
  'lab-preview': !!spec.lab,
  rite: 'bunshin',
  created: spec.created || '2026-10-30',
  sequence: spec.mutate === 'sequence-0' ? 0 : 1,
  release: '0.9.4-rc',
};
if (spec.expires) body.expires = spec.expires;
const bytes = R.signedBytes(body);
const byFp = new Map([root, guardian, gardener, ...shin].map((k) => [k.fingerprint, k]));
const sigs = [
  { by: 'root', fingerprint: root.fingerprint, signature: root.sign(bytes) },
  { by: 'guardian', fingerprint: guardian.fingerprint, signature: guardian.sign(bytes) },
  ...(spec.mutate === 'no-gardener' ? [] : [{ by: 'gardener', fingerprint: gardener.fingerprint, signature: gardener.sign(bytes) }]),
  ...body.shin.map((e, i) => ({
    by: 'shin',
    fingerprint: e.fingerprint,
    signature: (spec.mutate === 'shin-sig-other' && i === 0 ? throwaway() : byFp.get(e.fingerprint)).sign(bytes),
  })),
];
fs.writeFileSync(spec.out, `${JSON.stringify({ format: R.FORMAT, body, signatures: sigs }, null, 2)}\n`);
"""

# What a wake is watched by: every network door a verifier could open and every reading of a clock made from its own code
PRELOAD_JS = r"""
import fs from 'node:fs';
import net from 'node:net';
import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
const log = (x) => fs.appendFileSync(process.env.WAKE_LOG, `${x}\n`);
// the immediate caller of Date: the code that judges a LIST (the reader, bundle-keys, verify-manifest's own body), never the seal
// machinery's own reads (a ULID's time, an open seal's expiry), which every route has
const mine = (stack) => /attestation-reader|bundle-keys|verify-manifest\.mjs/.test(stack.split('\n')[2] || '');
globalThis.fetch = async () => { log('network: fetch'); throw new Error('no network in a wake'); };
const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...a) { log('network: connect'); return connect.apply(this, a); };
const lookup = dns.lookup;
dns.lookup = function (...a) { log('network: dns'); return lookup.apply(this, a); };
http.request = https.request = http.get = https.get = () => { log('network: http'); throw new Error('no network in a wake'); };
const D = Date;
const shift = Number(process.env.WAKE_CLOCK_SHIFT_MS || 0); // a clock planted that many milliseconds on, for everyone
class WatchedDate extends D {
  constructor(...a) { if (a.length === 0 && mine(new Error().stack)) log('clock: new Date()'); super(...(a.length === 0 ? [D.now() + shift] : a)); }
  static now() { if (mine(new Error().stack)) log('clock: Date.now()'); return D.now() + shift; }
}
globalThis.Date = WatchedDate;
if (process.env.WAKE_CONTROL === 'network') await fetch('https://example.invalid/').catch(() => {});
if (process.env.WAKE_CONTROL) {
  const c = process.env.WAKE_CONTROL;
  if (c.startsWith('clock:')) await import(c.slice('clock:'.length)); // a file a row wrote, named for the code it stands for
}
"""


PORTRAIT = T.CORE / "skills" / "bonsai-garden-greeting" / "scripts"
FILL, CARD = PORTRAIT / "fill-greeting.py", PORTRAIT / "text-card.py"


def greet(script: Path, g: Path, sealed: Path, out: Path, home: Path, *extra: str) -> tuple[int, str]:
    """The greeting's two fillers on a package, from the gardener's seat (HOME holds his pins): the full fingerprint is EARNED
    there, by the verifier's own answer. A throwaway garden's roster is the one the filler reads for the kin."""
    facts = ["--slug", "fixkin", "--subtitle", "a fixture", "--location", "-", "--host", "-",
             "--harness", "-", "--model", "-", "--mcp", "-", "--skill", "-", "--permission", "default",
             "--integrity", "pass", "--identity", "pass", "--files", "pass", "--sealed-file", str(sealed)]
    if script.name == "text-card.py":
        args = ["--registry", str(g / "agents" / "registry.json"), *facts, "--plain"]
    else:
        args = ["--garden", str(g), *facts, "--version", "3.0.0", "--out", str(out)]
    return T.run([sys.executable, "-B", str(script), *args, *extra], g, home=home)


def sha(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()


def make_envelope(tmp: Path, out: Path, garden: str, parent: str, **spec) -> None:
    js = tmp / "make-envelope.mjs"
    js.write_text(ENVELOPE_JS, encoding="utf-8")
    cfg = {"out": str(out), "garden": garden, "parent": parent, "guardianSalt": T.KIN["fixother"], "shinSalt": T.KIN["fixkin"], **spec}
    rc, o = T.run(["node", str(js), str(T.CORE), json.dumps(cfg)])
    assert rc == 0, o


def planted(
    base: Path, tmp: Path, name: str, *, envelope: bool = True, garden_json: bool = True, newborn: bool = False,
    pot_json: str | dict | None = None, garden_extra: dict | None = None, **spec,
):
    """A copy of the planted garden that is a PLANTED garden (garden.json, and the pot's garden-attestation.json), its package
    list naming fixkin; returns (garden, garden id). `pot_json`: a pot.json beside garden.json, as a dict (`"garden": "@"` is
    this garden's id) or as raw text; "origin" is the origin's own (role origin, this garden's id). `garden_extra`: fields
    added to garden.json (a root fingerprint, say)."""
    g = X.fresh(base, tmp / name)
    if newborn:
        rc, o = N.write_line(g, "--newborn")
        assert rc == 0, o
        X.newborn(g)
    gid = T.ULID.new_ulid()
    reg = json.loads((g / "agents" / "registry.json").read_text())
    bonsai = next(a["fingerprint"] for a in reg["agents"] if a["slug"] == "bonsai")
    if garden_json:
        (g / "garden.json").write_text(json.dumps({"garden": gid, "lab-preview": bool(spec.get("lab")), **(garden_extra or {})}), encoding="utf-8")
    if pot_json is not None:
        pj = {"role": "origin", "garden": "@"} if pot_json == "origin" else pot_json
        if isinstance(pj, dict):
            pj = json.dumps({k: (gid if v == "@" else v) for k, v in pj.items()})
        (g / "pot.json").write_text(pj, encoding="utf-8")
    if envelope:
        make_envelope(tmp, g / "garden-attestation.json", gid, bonsai, **spec)
    T.commit(g)
    entry = {"kind": "body", "slug": "fixkin", "root": "f"}
    if newborn:
        entry["newborn"] = "fixother"
    T.list_(g, "coded.json", "roll.md", [entry])
    return g, gid


def pins(home: Path, garden: str, **slugs: str) -> None:
    """The gardener's pin file, as 7k writes it: in his home, named by the garden's id."""
    p = home / ".bonsai-garden" / "pins" / f"{garden}.json"
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps({"garden": garden, "pins": slugs}), encoding="utf-8")


def wake(pkg: Path, home: Path, *flags: str, script: Path | None = None, extra_env: dict | None = None) -> tuple[int, str]:
    """verify-manifest.mjs --keys bundle from a stranger's seat: an empty HOME that holds only what a row puts there."""
    s = script or pkg / "scripts" / "integrity" / "verify-manifest.mjs"
    cmd = ["node", str(s), "--dir", str(pkg), "--keys", "bundle", *flags]
    if not extra_env:
        return T.run(cmd, home=home)
    env = {k: v for k, v in os.environ.items() if not k.startswith("BONSAI_")}
    env["HOME"] = str(home)
    env.update(extra_env)
    r = subprocess.run(cmd, capture_output=True, text=True, env=env, timeout=120)
    return r.returncode, r.stdout + r.stderr


def build_pkg(g: Path, tmp: Path, into: str) -> tuple[int, str, Path | None]:
    rc, out = T.build(g, "coded.json")
    z = g / "out" / "fixkin.zip"
    return rc, out, (T.extract(z, tmp / into) if rc == 0 and z.is_file() else None)


def rehash(pkg: Path, rel: str) -> None:
    """Make MANIFEST.json agree with a file a row changed, so that only the ORDER of the checks can show the fault (the seal over
    the manifest is then stale: a verifier that reached it would say so instead)."""
    m = json.loads((pkg / "MANIFEST.json").read_text())
    m["files"][f"fixkin/{rel}"] = sha((pkg / rel).read_bytes())
    (pkg / "MANIFEST.json").write_text(json.dumps(m, indent=2, sort_keys=True) + "\n")


def staged_mutant(tmp: Path, name: str, rel: str, old: str, new: str, in_vm: bool = False) -> Path:
    """Core's verifier beside a COPY of core's signer with one text changed (a guard watched to fail; the live tree untouched).
    `in_vm`: the change is to verify-manifest.mjs itself. Returns the staged verify-manifest.mjs."""
    d = tmp / "verifiers" / name
    d.mkdir(parents=True)
    shutil.copy2(VM, d / "verify-manifest.mjs")
    shutil.copytree(T.SIGN.parent.parent, d / "bonsai-garden-sign", symlinks=False, ignore=shutil.ignore_patterns("fixtures", "test-*", "custody"))
    target = d / "verify-manifest.mjs" if in_vm else d / "bonsai-garden-sign" / rel
    T.mutant(target, target, old, new)
    return d / "verify-manifest.mjs"


def main() -> int:
    bad = T.premises()
    for b in bad:
        print(f"FAIL  premise: {b}")
    if bad:
        return 1
    if not T.TEST_MODE:
        print("SKIP  test_bundle.py: the gate's test mode is not set (BONSAI_GATE_TEST_MASTER_SALT, BONSAI_GATE_BIN); nothing was checked")
        return T.NOT_RUN
    with tempfile.TemporaryDirectory(prefix="bonsai-bundle-test-") as t:
        tmp = Path(t)
        why = T.custody_ready(tmp)
        if why:
            print(f"SKIP  test_bundle.py: {why}; nothing was checked (skipped, not passed)")
            return T.NOT_RUN
        if not P.is_release(T.CORE):
            own = tmp / "leave-out-own.txt"
            own.write_text(Path(os.path.relpath(HERE / "test_package.py", T.CORE)).as_posix() + "\n", encoding="utf-8")
            T.LEAVE = ("--leave-out", str(own))
        if not (T.SIGN.parent.parent / "lib" / "attestation-reader.mjs").is_file() or not (T.SIGN.parent.parent / "lib" / "bundle-keys.mjs").is_file():
            T.expect("B0 core ships the emitted reader and bundle-keys.mjs (the packaged verifier's lib)", False, "bonsai-garden-sign/lib/attestation-reader.mjs or bundle-keys.mjs is absent")
        base = T.plant(tmp)
        reg = json.loads((base / "agents" / "registry.json").read_text())
        fps = {a["slug"]: a["fingerprint"] for a in reg["agents"]}
        home = tmp / "home"
        home.mkdir()

        # ── B0 control ───────────────────────────────────────────────────────────────────────────────────────────────────────
        g, gid = planted(base, tmp, "g0")
        rc, out, pkg = build_pkg(g, tmp, "p0")
        T.expect(
            "B0 control: a planted garden's owner package builds, gates PASS, and the builder says the list it carries",
            rc == 0 and "gates PASS" in out and f"{ENV} sequence 1, no end date" in out,
            out,
        )
        if pkg is None:
            T.expect("B0 the package is there (the rows below need it)", False, out)
            return 1
        man = json.loads((pkg / "MANIFEST.json").read_text())
        T.expect(
            "B0 the package carries the pot's envelope byte for byte, and the manifest lists it (so the owner's seal covers it)",
            (pkg / ENV).is_file() and (pkg / ENV).read_bytes() == (g / "garden-attestation.json").read_bytes() and f"fixkin/{ENV}" in man["files"],
            f"{ENV} present {(pkg / ENV).is_file()}",
        )
        pins(home, gid, fixkin=fps["fixkin"])
        rc, out = wake(pkg, home)
        line = first_line(out)
        T.expect(
            "B0 --keys bundle under the pin: the first word is garden-ok, exit 0, and the line names the garden, the signer's full fingerprint and the key source",
            rc == 0 and word(out) == "garden-ok" and f"keys bundle {gid} (pinned)" in line and f"sealed by fixkin {fps['fixkin']}" in line and "files match" in line,
            out,
        )
        T.expect("B0 garden-ok never satisfies a matcher that wants ok (^ok), and is not pot-ok", not re.match(r"^ok\b", line) and word(out) not in ("ok", "pot-ok"), line)

        # ── A32 the builder refuses ──────────────────────────────────────────────────────────────────────────────────────────
        for tag, spec, needles in (
            ("an envelope that fails a reader row (sequence 0)", {"mutate": "sequence-0"}, ("sequence", ENV.split("/")[1])),
            ("an envelope without the gardener's signature (attest, no consent)", {"mutate": "no-gardener"}, ("signature",)),
            ("an envelope that does not list the package's own sealing key", {"mutate": "no-fixkin"}, ("bundle-key-absent", "sealing key")),
            ("an envelope whose guardian's parent is not the registry's Bonsai", {"mutate": "bad-parent"}, ("parent",)),
        ):
            gg, _ = planted(base, tmp, f"a32-{abs(hash(tag)) % 10**6}", **spec)
            rc, out, p2 = build_pkg(gg, tmp, "a32x")
            T.expect(f"A32 the builder refuses {tag}, naming it, and writes no package", rc != 0 and all(n in out for n in needles) and p2 is None, out)
        gg, _ = planted(base, tmp, "a32-none", envelope=False)
        rc, out, p2 = build_pkg(gg, tmp, "a32y")
        T.expect(
            "A32 the builder refuses a planted garden (garden.json) that holds no garden-attestation.json, naming attest and consent",
            rc != 0 and "garden-attestation.json" in out and "attest consent" in out and p2 is None,
            out,
        )
        gg, _ = planted(base, tmp, "a32-origin", envelope=False, garden_json=False)
        rc, out, p2 = build_pkg(gg, tmp, "a32z")
        rc2, out2 = wake(p2, home) if p2 else (0, "")
        T.expect(
            "A32 the origin's own garden (no garden.json) builds and carries no envelope; --keys bundle on it is [no-bundle]",
            rc == 0 and p2 is not None and not (p2 / ENV).exists() and rc2 == 1 and "[no-bundle]" in out2,
            f"build rc={rc}, package={p2 is not None}, envelope present={bool(p2 and (p2 / ENV).exists())}, {out[-300:]} || wake rc={rc2}: {out2}",
        )
        # ── A32o the origin that carries garden.json (Mori-shin's ruling 01MA6TKC0X5N4WG8QX88TWN6CV, 2026-12-19) ───────────────
        # core's one predicate (isOriginPot): pot.json role origin, its garden the garden.json's, no root field. Unclear is planted.
        gg, _ = planted(base, tmp, "a32o-origin", envelope=False, pot_json="origin")
        rc, out, p2 = build_pkg(gg, tmp, "a32o-x0")
        T.expect(
            "A32o the origin's own garden WITH garden.json (pot.json role origin, its id) builds and carries no envelope",
            rc == 0 and p2 is not None and not (p2 / ENV).exists(),
            f"build rc={rc}, package={p2 is not None}, {out[-400:]}",
        )
        gg, _ = planted(base, tmp, "a32o-list", pot_json="origin")
        rc, out, p2 = build_pkg(gg, tmp, "a32o-list-x")
        T.expect(
            "A32o an origin that holds a garden-attestation.json is refused, naming the origin and the list, and no package is written",
            rc != 0 and "origin" in out and "garden-attestation.json" in out and p2 is None,
            out[-400:],
        )
        for tag, kw in (
            ("pot.json names another garden", {"pot_json": {"role": "origin", "garden": "01AAAAAAAAAAAAAAAAAAAAAAAA"}}),
            ("pot.json's role is not origin", {"pot_json": {"role": "planted", "garden": "@"}}),
            ("pot.json does not parse", {"pot_json": "{ not json"}),
            ("garden.json carries a root fingerprint", {"pot_json": "origin", "garden_extra": {"root-fingerprint": "00" * 16}}),
        ):
            gg, _ = planted(base, tmp, f"a32o-{abs(hash(tag)) % 10**6}", envelope=False, **kw)
            rc, out, p2 = build_pkg(gg, tmp, f"a32o-x-{abs(hash(tag)) % 10**6}")
            T.expect(
                f"A32o unclear is planted: {tag}, no list: refused, naming attest consent",
                rc != 0 and "attest consent" in out and p2 is None,
                out[-400:],
            )
        # a planted garden that CLAIMS origin (pot.json role origin, its own id) builds with no list: the claim opens nothing,
        # because the package then has no list to wake from (the ruling's fail-safe, Fuji-shin's row)
        gg, _ = planted(base, tmp, "a32o-claim", envelope=False, pot_json="origin")
        rc, out, p2 = build_pkg(gg, tmp, "a32o-claim-x")
        rc2, out2 = wake(p2, home) if p2 else (0, "no package")
        T.expect(
            "A32o a planted garden that claims origin builds with no list, and its package under --keys bundle is [no-bundle], never garden-ok",
            rc == 0 and p2 is not None and rc2 == 1 and "[no-bundle]" in out2 and word(out2) != "garden-ok",
            f"build rc={rc}; wake rc={rc2}: {out2[-300:]}",
        )
        gg, gid_l = planted(base, tmp, "a32-lapsed", created="2020-01-01", expires="2020-06-01")
        rc, out, p3 = build_pkg(gg, tmp, "a32l")
        T.expect(
            "A32 a list past its end date is written and said (lapsed <day>), never refused",
            rc == 0 and p3 is not None and "ends 2020-06-01 (lapsed 2020-06-01)" in out,
            out,
        )
        pins(home, gid_l, fixkin=fps["fixkin"])
        rc, out = wake(p3, home) if p3 else (1, "no package")
        T.expect("A37 (the clock) a lapsed list wakes as it did: garden-ok, never amber, never a refusal", rc == 0 and word(out) == "garden-ok", out)

        # ── A33 the reader, at home, before any seal ─────────────────────────────────────────────────────────────────────────
        for tag, mut, needle in (("a reader row fails (sequence)", "sequence-0", "sequence"), ("a shin signature is made under another key", "shin-sig-other", "signature")):
            c = X.copy_pkg(pkg, tmp / f"a33-{mut}")
            make_envelope(tmp, c / ENV, gid, fps["bonsai"], mutate=mut)
            rehash(c, ENV)
            rc, out = wake(c, home)
            T.expect(
                f"A33 --keys bundle, {tag}: refused by the row's name, before the seal is asked",
                rc == 1 and "[envelope-refused]" in first_line(out) and needle in first_line(out) and "manifest seal" not in out and "differ" not in out,
                out,
            )
        c = X.copy_pkg(pkg, tmp / "a33-notjson")
        (c / ENV).write_text("not json", encoding="utf-8")
        rehash(c, ENV)
        rc, out = wake(c, home)
        T.expect("A33 an envelope that is not JSON is [no-bundle], before the seal is asked", rc == 1 and "[no-bundle]" in first_line(out) and "manifest seal" not in out, out)

        # ── A34 a custodian manifest ─────────────────────────────────────────────────────────────────────────────────────────
        gn, gid_n = planted(base, tmp, "g-newborn", newborn=True)
        rc, out, pn = build_pkg(gn, tmp, "pn")
        T.expect("A34 control: the newborn's package of a planted garden builds, sealed by its guardian as custodian", rc == 0 and pn is not None and "sealed by fixother as custodian" in out, out)
        if pn is not None:
            pins(home, gid_n, fixkin=fps["fixkin"], fixother=fps["fixother"])
            rc, out = wake(pn, home)
            T.expect(
                "A34 a custodian manifest under --keys bundle is refused, naming the pot route, even under a pin that names the custodian",
                rc == 1 and "custodian" in first_line(out) and "--keys pot" in first_line(out) and word(out) == "FAIL",
                out,
            )

        # ── A35 the pin ──────────────────────────────────────────────────────────────────────────────────────────────────────
        empty = tmp / "home-empty"
        empty.mkdir()
        rc, out = wake(pkg, empty)
        T.expect("A35 no pin file for the garden: [bundle-untrusted], never garden-ok", rc == 1 and "[bundle-untrusted]" in first_line(out) and word(out) == "FAIL", out)
        other = tmp / "home-other-slug"
        other.mkdir()
        pins(other, gid, fixother=fps["fixother"])
        rc, out = wake(pkg, other)
        T.expect("A35 a pin file that names another slug only: [bundle-untrusted], naming the slug the seal claims", rc == 1 and "[bundle-untrusted]" in first_line(out) and "fixkin" in first_line(out), out)
        wrong = tmp / "home-wrong-pin"
        wrong.mkdir()
        pins(wrong, gid, fixkin=fps["fixother"])
        rc, out = wake(pkg, wrong)
        T.expect("A35 a pin for another fingerprint: [pin-mismatch], never garden-ok", rc == 1 and "[pin-mismatch]" in first_line(out) and word(out) == "FAIL", out)
        elsewhere = tmp / "home-other-garden"
        elsewhere.mkdir()
        pins(elsewhere, T.ULID.new_ulid(), fixkin=fps["fixkin"])
        rc, out = wake(pkg, elsewhere)
        T.expect("A35 a pin for another garden's id is no pin for this one: [bundle-untrusted]", rc == 1 and "[bundle-untrusted]" in first_line(out), out)
        c = X.copy_pkg(pkg, tmp / "a35-inside")
        pins(c, gid, fixkin=fps["fixkin"])  # a pin that SITS IN the package: a package vouching for itself
        rc, out = wake(c, empty)
        T.expect("A35 a pin that sits in the package (or the pot) is read by no one: [bundle-untrusted]", rc == 1 and "[bundle-untrusted]" in first_line(out), out)
        gl, gid_lab = planted(base, tmp, "g-lab", lab=True)
        rc, out, plab = build_pkg(gl, tmp, "plab")
        rc2, out2 = wake(plab, empty) if plab else (0, "no package")
        T.expect(
            "A35 a body that says lab-preview: true and no pin is still [bundle-untrusted] (the declaration is the garden's own word)",
            rc == 0 and rc2 == 1 and "[bundle-untrusted]" in first_line(out2) and "lab-preview" in first_line(out2),
            f"{out[-120:]} || {out2}",
        )
        if plab:
            pins(home, gid_lab, fixkin=fps["fixkin"])
            rc, out = wake(plab, home)
            T.expect("A35 … and under the pin it wakes garden-ok, with no softening line for a seal whose custody needs none", rc == 0 and word(out) == "garden-ok" and "software-fallback accepted" not in out, out)
            # a software-fallback seal on the manifest, in a seal root ABOVE the package (as test_pot_route.py's R11 does), under a body that
            # says lab-preview: true (softened, and said) and under one that does not (custody-refused: the policy is core's)
            soft_root = tmp / "soft-root"
            (soft_root / "agents").mkdir(parents=True)
            (soft_root / "agents" / "registry.json").write_text('{"agents": []}\n')
            for tag, src_pkg, h in (("lab", plab, home), ("real", pkg, home)):
                soft = X.copy_pkg(src_pkg, soft_root / f"fixkin-{tag}")
                rc, o = T.run(["node", str(T.SIGN), "sign-sidecar", "--agent-salt", T.KIN["fixkin"], "--file", str(soft / "MANIFEST.json"), "--as", "fixkin", "--role", "owner", "--custody", "software-fallback"], g)
                T.expect(f"A35 a software-fallback seal on the {tag} package's manifest can be made for the row (the gate's test mode)", rc == 0, o)
                if rc == 0:
                    rc, out = wake(soft, h)
                    if tag == "lab":
                        T.expect("A35 … under a body that says lab-preview: true: garden-ok, and the softening line printed", rc == 0 and word(out) == "garden-ok" and "garden-ok (lab-preview: custody software-fallback accepted)" in out, out)
                    else:
                        T.expect("A35 … under a body that does not: custody-refused, never garden-ok (the policy is core's, not the garden's)", rc == 1 and "custody-refused" in out and word(out) == "FAIL", first_line(out))
        c = X.copy_pkg(pkg, tmp / "a35-absent")
        make_envelope(tmp, c / ENV, gid, fps["bonsai"], mutate="no-fixkin")
        rehash(c, ENV)
        rc, out = wake(c, home)
        T.expect("A35 a seal whose key the garden's own list does not hold: [bundle-key-absent]", rc == 1 and "[bundle-key-absent]" in first_line(out), out)
        for flag in (("--pot", str(tmp)), ("--expect-fp", fps["fixkin"]), ("--pins", str(tmp / "x.json"))):
            rc, out = wake(pkg, home, *flag)
            T.expect(f"A35 --keys bundle takes no {flag[0]}: the pin is the gardener's, from his home", rc == 1 and "takes no" in first_line(out), out)

        # ── A36 the word by name ─────────────────────────────────────────────────────────────────────────────────────────────
        stage_dir = tmp / "a36"
        stage_dir.mkdir()
        s_owner = N.stub_verifier(stage_dir, "garden-ok-owner", "garden-ok integrity: fixkin x · 1 files match", 0)
        got = P._wake_check(pkg, "garden", g, script=s_owner)
        T.expect("A36 the builder's own wake check refuses garden-ok for an owner build (the word is held, never ok)", got is not None, str(got))
        got_nb = P._wake_check(pkg, "garden", g, script=s_owner, newborn=True)
        T.expect("A36 … and for a newborn build (guardian-ok alone)", got_nb is not None, str(got_nb))

        # the greeting: both fillers earn garden-ok from the verifier's own answer, plainly, never typed
        for name, script in (("fill-greeting.py", FILL), ("text-card.py", CARD)):
            rc, out = greet(script, g, pkg / "MANIFEST.json", tmp / "g-bundle.html", home, "--keys", "bundle", "--bundle", str(pkg))
            T.expect(
                f"A36 {name} --keys bundle on the package under the pin: garden-ok, the one plain line in the gardener's words, no amber, no tick",
                rc == 0 and GARDEN_OK_LINE in out and "▲" not in out and "LOUD" not in out and "verified" not in out,
                out,
            )
            rc, out = greet(script, g, pkg / "MANIFEST.json", tmp / "g-typed.html", home, "--fullfp", "garden-ok")
            T.expect(f"A36 {name} --fullfp garden-ok typed: refused, a garden-ok is earned and never typed", rc != 0 and "garden-ok" in out and "earned" in out and not (tmp / "g-typed.html").exists(), out)
            rc, out = greet(script, g, pkg / "MANIFEST.json", tmp / "g-typed2.html", home, "--keys", "bundle", "--bundle", str(pkg), "--fullfp", "pass")
            T.expect(f"A36 {name} --fullfp beside --sealed-file is refused (one source for the card)", rc != 0 and "--fullfp" in out, out)
            rc, out = greet(script, g, pkg / "MANIFEST.json", tmp / "g-nopin.html", empty, "--keys", "bundle", "--bundle", str(pkg))
            T.expect(f"A36 {name} on a package with no pin: the full fingerprint failed, loud, in the verifier's words", rc == 0 and "bundle-untrusted" in out and ("LOUD" in out or "▲" in out), out)
            rc, out = greet(script, g, pkg / "MANIFEST.json", tmp / "g-refused.html", home, "--keys", "bundle")
            T.expect(f"A36 {name} --keys bundle without --bundle: refused before any file is read", rc != 0 and "--bundle" in out and not (tmp / "g-refused.html").exists(), out)
            rc, out = greet(script, g, pkg / "MANIFEST.json", tmp / "g-refused2.html", home, "--keys", "bundle", "--bundle", str(pkg), "--pot", str(g))
            T.expect(f"A36 {name} --keys bundle beside --pot: refused, the pin is the gardener's", rc != 0 and "takes no --pot" in out, out)
            rc, out = greet(script, g, pkg / "MANIFEST.json", tmp / "g-ok.html", home, "--keys", "published", "--bundle", str(pkg))
            T.expect(f"A36 {name} --bundle without --keys bundle: refused", rc != 0 and "--keys bundle" in out, out)

        # A36v a stray vouch (Mori-shin, 23 Dec): a home package, the garden's own list under the manifest, with identity/garden-vouch.json
        # dropped in after the build and under no manifest. The real verifier must refuse it, or, if it still earns garden-ok, no
        # card may say the arrival's sentence: a false line about where a key came from.
        stray = X.copy_pkg(pkg, tmp / "a36v-stray-vouch")
        (stray / "identity" / "garden-vouch.json").write_text('{"stray": true}\n')
        rc, out = wake(stray, home)
        T.expect("A36v a home package with an unmanifested garden-vouch.json added after the build: never garden-ok", word(out) != "garden-ok" and rc != 0, first_line(out))
        for name, script in (("fill-greeting.py", FILL), ("text-card.py", CARD)):
            rc, out = greet(script, g, stray / "MANIFEST.json", tmp / "g-stray.html", home, "--keys", "bundle", "--bundle", str(stray))
            T.expect(f"A36v {name} on that package: no arrival sentence, loud", ARRIVAL_LINE not in out and GARDEN_OK_LINE not in out and ("LOUD" in out or "▲" in out), out)

        # ── A37 no network, no clock ─────────────────────────────────────────────────────────────────────────────────────────
        pre = tmp / "preload.mjs"
        pre.write_text(PRELOAD_JS, encoding="utf-8")

        def watched(pkg_dir: Path, h: Path, control: str | None = None, script: Path | None = None, shift_ms: int = 0) -> tuple[int, str, str]:
            log = tmp / f"wake-{abs(hash((str(pkg_dir), str(script), control or '', shift_ms))) % 10**8}.log"
            log.unlink(missing_ok=True)
            env = {"NODE_OPTIONS": f"--import {pre}", "WAKE_LOG": str(log)}
            if control:
                env["WAKE_CONTROL"] = control
            if shift_ms:
                env["WAKE_CLOCK_SHIFT_MS"] = str(shift_ms)
            rc_, out_ = wake(pkg_dir, h, script=script, extra_env=env)
            return rc_, out_, (log.read_text() if log.exists() else "")

        rc, out, seen = watched(pkg, home)
        T.expect("A37 a wake under --keys bundle makes no network request and the code that judges the list reads no clock (the preload recorded nothing)", rc == 0 and word(out) == "garden-ok" and seen == "", f"{out} | recorded: {seen!r}")
        ten = 10 * 366 * 24 * 3600 * 1000
        rc, out, seen = watched(p3, home, shift_ms=ten) if p3 else (1, "no package", "")
        T.expect("A47 with a clock planted ten years on, a list past its end date wakes garden-ok as it did, and no clock was read to judge it", rc == 0 and word(out) == "garden-ok" and seen == "", f"{out} | recorded: {seen!r}")
        rc, out, seen = watched(pkg, home, control="network")
        T.expect("A37 control: the preload does see a network request when one is made", "network: fetch" in seen, f"recorded: {seen!r}")
        ctl = tmp / "bundle-keys-control.mjs"  # a file named for the code it stands for: the trap reads the immediate caller
        ctl.write_text("Date.now();\nnew Date();\n", encoding="utf-8")
        rc, out, seen = watched(pkg, home, control=f"clock:{ctl.as_uri()}")
        T.expect("A37 control: the preload does see a clock read made from the list-judging code", "clock: Date.now()" in seen and "clock: new Date()" in seen, f"recorded: {seen!r}")

        # ── S sign.mjs verify-sidecar --keys bundle ──────────────────────────────────────────────────────────────────────────
        sm = pkg / "MANIFEST.json"
        side = next(p for p in (pkg / ".MANIFEST.json.bonsaisig", pkg / "MANIFEST.json.bonsaisig") if p.is_file())
        cmd = ["node", str(pkg / "scripts" / "integrity" / "bonsai-garden-sign" / "bin" / "sign.mjs"), "verify-sidecar", "--file", str(sm), "--keys", "bundle", "--bundle", str(pkg)]
        rc, out = T.run(cmd, home=home)
        T.expect("S sign.mjs verify-sidecar --keys bundle on the manifest under the pin: garden-ok, exit 0, never ok", rc == 0 and word(out) == "garden-ok" and f"keys: bundle {gid} (pinned)" in first_line(out), out)
        rc, out = T.run(cmd, home=empty)
        T.expect("S … without the pin: [bundle-untrusted], exit 1", rc == 1 and "[bundle-untrusted]" in out, out)
        rc, out = T.run(cmd[:-2], home=home)
        T.expect("S … --keys bundle without --bundle is refused before any file is read (the package is named, never inferred)", rc == 2 and "--bundle" in out, out)
        rc, out = T.run([*cmd[:-4], "--keys", "published", "--bundle", str(pkg)], home=home)
        T.expect("S … --bundle without --keys bundle is refused", rc == 2 and "--keys bundle" in out, out)
        _ = side

        # ── M each guard watched to fail ─────────────────────────────────────────────────────────────────────────────────────
        def red(label: str, script: Path, h: Path, pkg_dir: Path, holds) -> None:
            rc_, out_ = wake(pkg_dir, h, script=script)
            T.expect(f"M {label}: a copy with the guard removed turns its row green", holds(rc_, out_), out_)

        # the verifier's guards: each row above must go red for the copy (its predicate is the row's, inverted: "the fault passes")
        s = staged_mutant(tmp, "word", "", "const word = custodian ? 'guardian-ok' : a.keys === 'pot' ? 'pot-ok  ' : a.keys === 'bundle' ? 'garden-ok' : 'ok      ';", "const word = custodian ? 'guardian-ok' : a.keys === 'pot' ? 'pot-ok  ' : 'ok      ';", in_vm=True)
        red("the word (a bundle that says ok)", s, home, pkg, lambda rc_, o: word(o) == "ok")
        s = staged_mutant(tmp, "custodian", "", "if (custodian && a.keys === 'bundle')", "if (false)", in_vm=True)
        if pn is not None:
            red("the custodian refusal (a newborn's package passing under a bundle)", s, home, pn, lambda rc_, o: rc_ == 0 or "[bundle-untrusted]" in o or "manifest sealed by" in o or "--keys pot" not in first_line(o))
        s = staged_mutant(tmp, "pin", "lib/bundle-keys.mjs", "  if (pin !== fp)\n    throw new BundleError('pin-mismatch'", "  if (false)\n    throw new BundleError('pin-mismatch'")
        red("the pin check (a wrong pin passing)", s, wrong, pkg, lambda rc_, o: rc_ == 0 and word(o) == "garden-ok")
        s = staged_mutant(tmp, "untrusted", "lib/bundle-keys.mjs", "  if (!pin)\n    throw new BundleError(\n      'bundle-untrusted'", "  if (false)\n    throw new BundleError(\n      'bundle-untrusted'")
        red("the no-pin refusal (no pin for the slug)", s, other, pkg, lambda rc_, o: "[bundle-untrusted]" not in first_line(o))
        s = staged_mutant(tmp, "reader", "lib/bundle-keys.mjs", "  const problems = readerProblems(env);\n  if (problems.length) {", "  const problems = [];\n  if (problems.length) {")
        c = X.copy_pkg(pkg, tmp / "m-reader")
        make_envelope(tmp, c / ENV, gid, fps["bonsai"], mutate="sequence-0")
        rehash(c, ENV)
        red("the reader (an envelope the reader refuses, read)", s, home, c, lambda rc_, o: "[envelope-refused]" not in first_line(o))
        s = staged_mutant(tmp, "key-in-body", "lib/bundle-keys.mjs", "  if (!hit)\n    throw new BundleError(\n      'bundle-key-absent'", "  if (false)\n    throw new BundleError(\n      'bundle-key-absent'")
        c = X.copy_pkg(pkg, tmp / "m-absent")
        make_envelope(tmp, c / ENV, gid, fps["bonsai"], mutate="no-fixkin")
        rehash(c, ENV)
        red("the key-in-the-body check", s, home, c, lambda rc_, o: "[bundle-key-absent]" not in first_line(o))
        s = staged_mutant(tmp, "network", "lib/bundle-keys.mjs", "  const pinsFile = pinsFileFor(bundle.garden, home);", "  fetch('https://example.invalid/').catch(() => {});\n  const pinsFile = pinsFileFor(bundle.garden, home);")
        rc, out, seen = watched(pkg, home, script=s)
        T.expect("M the network (a wake that makes a request): the preload records it, so A37 would be red", "network: fetch" in seen, f"recorded: {seen!r}")
        s = staged_mutant(tmp, "clock", "lib/bundle-keys.mjs", "  const pinsFile = pinsFileFor(bundle.garden, home);", "  Date.now();\n  const pinsFile = pinsFileFor(bundle.garden, home);")
        rc, out, seen = watched(pkg, home, script=s)
        T.expect("M the clock (a wake that reads one): the preload records it, so A37 would be red", "clock: Date.now()" in seen, f"recorded: {seen!r}")

        # the fillers' guards, on a copy of the three skills they sit among (they find the verifier and the kit by their own location)
        fd = tmp / "fillers"
        for s_ in ("bonsai-garden-greeting", "bonsai-garden-sign", "bonsai-garden-mark"):
            shutil.copytree(T.CORE / "skills" / s_, fd / "skills" / s_, ignore=shutil.ignore_patterns("fixtures", "test-*", "custody", "__pycache__"))
        fcopy = fd / "skills" / "bonsai-garden-greeting" / "scripts" / "fill-greeting.py"
        orig = fcopy.read_text(encoding="utf-8")

        def with_filler(old_: str, new_: str) -> Path:
            assert old_ in orig, f"filler mutation anchor not found: {old_[:60]!r}"
            fcopy.write_text(orig.replace(old_, new_, 1), encoding="utf-8")
            return fcopy

        m = with_filler('return (GARDEN_OK if keys == "bundle" else "pass"), ""', 'return "pass", ""')
        rc, out = greet(m, g, pkg / "MANIFEST.json", tmp / "m-pass.html", home, "--keys", "bundle", "--bundle", str(pkg))
        T.expect("M a filler that draws a package's own list as a pass: no plain line, a tick (the held kind of yes is the guard)", GARDEN_OK_LINE not in out, out)
        m = with_filler('v in ("pass", HELD, GARDEN_OK) and k not in earned', 'v in ("pass", HELD) and k not in earned')
        rc, out = greet(m, g, pkg / "MANIFEST.json", tmp / "m-typed.html", home, "--fullfp", "garden-ok")
        T.expect("M a filler that lets garden-ok be typed: the refusal is gone", rc == 0 or "earned" not in out, out)
        m = with_filler('want = {"pot": "pot-ok", "bundle": GARDEN_OK}.get(keys, "ok")', 'want = {"pot": "pot-ok", "bundle": "ok"}.get(keys, "ok")')
        rc, out = greet(m, g, pkg / "MANIFEST.json", tmp / "m-word.html", home, "--keys", "bundle", "--bundle", str(pkg))
        T.expect("M a filler that wants ok under a bundle: the verifier's garden-ok is no longer its yes, so the row would be red", GARDEN_OK_LINE not in out, out)
        fcopy.write_text(orig, encoding="utf-8")

        # the builder's guards: a hidden copy of the builder with one guard removed, run on the same planted gardens
        def builder_mutant(name: str, *pairs: tuple[str, str]) -> Path:
            dst = P.HERE / f".mutant-bundle-{name}-{os.getpid()}.py"
            txt = (HERE / "package.py").read_text(encoding="utf-8")
            for old, new in pairs:
                assert old in txt, f"builder mutation anchor not found: {old[:60]!r}"
                txt = txt.replace(old, new, 1)
            dst.write_text(txt, encoding="utf-8")
            return dst

        made: list[Path] = []
        try:
            m = builder_mutant("noparent", ('"--parent", bonsai]', ']'))
            made.append(m)
            gg, _ = planted(base, tmp, "m-bad-parent", mutate="bad-parent")
            rc, out = T.build(gg, "coded.json", pkg=m)
            T.expect("M the builder holds guardian.parent to the registry's Bonsai: a copy that does not builds a package it should refuse", rc == 0 and (gg / "out" / "fixkin.zip").is_file(), out)
            m = builder_mutant(
                "nokey",
                ('(["--seal-fp", seal_fp] if seal_fp and not pl.unsealed else [])', "[]"),
                ("if list_keys is not None and fp not in list_keys:", "if False:"),
            )
            made.append(m)
            gg, _ = planted(base, tmp, "m-no-fixkin", mutate="no-fixkin")
            rc, out = T.build(gg, "coded.json", pkg=m)
            T.expect("M the builder refuses a body that lacks the package's own sealing key: a copy that does not builds it", rc == 0 and (gg / "out" / "fixkin.zip").is_file(), out)
            m = builder_mutant("noreader", ('if rc != 0 or not said.get("ok"):', "if False:"), ("if list_keys is not None and fp not in list_keys:", "if False:"))
            made.append(m)
            gg, _ = planted(base, tmp, "m-seq0", mutate="sequence-0")
            rc, out = T.build(gg, "coded.json", pkg=m)
            T.expect("M the builder holds the envelope to the reader: a copy that does not builds a package it should refuse", rc == 0 and (gg / "out" / "fixkin.zip").is_file(), out)
            m = builder_mutant("nowrite", ("    dst.write_bytes(src.read_bytes())\n", "    pass\n"))
            made.append(m)
            gg, _ = planted(base, tmp, "m-nowrite")
            rc, out = T.build(gg, "coded.json", pkg=m)
            zz = gg / "out" / "fixkin.zip"
            pm = T.extract(zz, tmp / "m-nowrite-x") if zz.is_file() else None
            T.expect("M the builder writes the envelope: a copy that does not leaves the package without it", pm is not None and not (pm / ENV).exists(), out)
            m = builder_mutant("noenvelope", ("    if not src.is_file():\n        raise Refused(\n            f\"{u.name}: {u.root_name!r} is a planted garden", "    if False:\n        raise Refused(\n            f\"{u.name}: {u.root_name!r} is a planted garden"))
            made.append(m)
            gg, _ = planted(base, tmp, "m-noenv", envelope=False)
            rc, out = T.build(gg, "coded.json", pkg=m)
            T.expect("M the builder refuses a planted garden with no list, naming attest and consent: a copy without that refusal no longer names them", "attest consent" not in out, out)
            m = builder_mutant("origin-always", ("    origin = _is_origin(root)\n", "    origin = True\n"))
            made.append(m)
            gg, _ = planted(base, tmp, "m-origin-always", envelope=False, pot_json={"role": "origin", "garden": "01AAAAAAAAAAAAAAAAAAAAAAAA"})
            rc, out = T.build(gg, "coded.json", pkg=m)
            T.expect("M the builder asks core's predicate: a copy that calls every garden the origin builds a planted one with no list", rc == 0 and (gg / "out" / "fixkin.zip").is_file(), out)
            m = builder_mutant("origin-list", ("    if origin and src.is_file():\n", "    if False:\n"))
            made.append(m)
            gg, _ = planted(base, tmp, "m-origin-list", pot_json="origin")
            rc, out = T.build(gg, "coded.json", pkg=m)
            T.expect("M the builder refuses a list at the origin: a copy without that refusal builds it", rc == 0 and (gg / "out" / "fixkin.zip").is_file(), out)
        finally:
            for m in made:
                m.unlink(missing_ok=True)

    failed = [r for r in T.RESULTS if not r[1]]
    print(f"\n{len(T.RESULTS) - len(failed)} of {len(T.RESULTS)} expectations hold")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
