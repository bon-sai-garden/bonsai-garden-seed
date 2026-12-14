#!/usr/bin/env python3
# ---
# id: 01M843XTPVBVY3GWR90RXNYDBM
# title: The default gesture — which names may travel, which icon a name gathers into, the swarm's colour
# type: script
# tended-by: baisai
# created: 2026-11-23
# updated: 2026-11-23
# copyright: © 2026 Bonsai Garden · bon-sai.garden
# ---
"""resolve.py — the default gesture, in Python. Its twin is resolve.mjs; both answer to
resolve-cases.json, so the publisher and a renderer in a browser never disagree.

Three questions, each a pure function over ../default/vocabulary.json:

  allowed(name, own)        may this name be emitted? Bounded (the gardener, 2026-11-23): a name
                            from the kin's own list, or a word of the default vocabulary. A variant
                            suffix (-a, -b, -r2, -v3) is read past. Anything else: no.
  icon_for(name, kin_map)   which icon does the swarm gather into? The kin's pack first, then the
                            whole name, then each word of it (a leading 'the-' dropped), else the
                            fallback. Returns {"icon", "via"}, via one of kin, name, word, fallback.
  swarm_colour(colour)      the swarm's one tone: the kin's colour with its hue kept, saturation
                            raised by the gain, lightness lifted to the minimum where it sits lower
                            (so a near-black kin still reads); no colour, the default.

Names only. The icons themselves (a set named in the vocabulary) are each renderer's to bring.
No kin, host or garden is named here. Prose is never read: a name is a name or it is nothing.

    python3 resolve.py <name> [--own a,b,c] [--colour '#rrggbb'|'rgba(r,g,b,a)'] [--kin-map FILE]
                              [--vocabulary FILE]
    prints {"name","normal","allowed","icon","via","colour"}; exit 0 if allowed, 1 if not, 2 on misuse.
"""

from __future__ import annotations

import argparse
import colorsys
import json
import math
import re
import sys
from functools import lru_cache
from pathlib import Path

NAME = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
MAX_LEN = 40
VARIANT = re.compile(r"-(?:a|b|r[0-9]*|v[0-9]+)\Z")
HEX = re.compile(r"#([0-9a-fA-F]{6})")
RGB = re.compile(r"rgba?\( *([0-9]{1,3}) *, *([0-9]{1,3}) *, *([0-9]{1,3}) *(?:, *[0-9.]+ *)?\)")
MARKER = Path("default") / "vocabulary.json"


def find_vocabulary(start: Path | None = None) -> Path:
    """The vocabulary beside this skill, found by its marker (default/vocabulary.json), never by
    counting directory levels or by the caller's working directory."""
    here = (start or Path(__file__)).resolve()
    for d in [here, *here.parents]:
        if (d / MARKER).is_file():
            return d / MARKER
    raise FileNotFoundError(f"no {MARKER} above {here}")


@lru_cache(maxsize=8)
def _load(path: str) -> dict:
    doc = json.loads(Path(path).read_text(encoding="utf-8"))
    if not _valid(doc):
        raise ValueError(f"{path}: not a whole bonsai-gesture-vocabulary/1 file")
    return doc


def _valid(doc) -> bool:
    """The format tag, and every part the three questions read: a map of name to name, a fallback
    name, a default #rrggbb and two finite numbers. A file missing any of them is broken, not empty."""
    if not isinstance(doc, dict) or doc.get("format") != "bonsai-gesture-vocabulary/1":
        return False
    m, c = doc.get("map"), doc.get("colour")
    if not isinstance(m, dict) or not all(isinstance(k, str) and isinstance(v, str) for k, v in m.items()):
        return False
    if not well_formed(doc.get("fallback")) or not isinstance(c, dict):
        return False
    if not isinstance(c.get("default"), str) or not HEX.fullmatch(c["default"]):
        return False
    nums = [c.get("min-lightness"), c.get("saturation-gain")]
    return all(isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v) for v in nums)


_path: str | None = None


def use_vocabulary(path: str | Path | None) -> None:
    """Point the module at another vocabulary file (runtime's absorbed copy, a test's)."""
    global _path
    _path = str(Path(path).resolve()) if path else None


def vocabulary() -> dict:
    return _load(_path or str(find_vocabulary()))


def well_formed(name) -> bool:
    return isinstance(name, str) and 0 < len(name) <= MAX_LEN and NAME.fullmatch(name) is not None


def normalise(name) -> str | None:
    """The name with one variant suffix read past; None when it is not a well-formed name."""
    if not well_formed(name):
        return None
    return VARIANT.sub("", name)


def _own(own) -> set[str]:
    if not isinstance(own, (list, tuple, set, frozenset)):
        return set()
    return {n for n in (normalise(o) for o in own) if n}


def allowed(name, own=None) -> bool:
    n = normalise(name)
    if n is None:
        return False
    return n in _own(own) or n in vocabulary()["map"]


def _clean_map(kin_map) -> dict[str, str]:
    """A kin's pack map, its malformed entries dropped (a key or an icon that is not a name)."""
    if not isinstance(kin_map, dict):
        return {}
    # A pack's keys are base names (no variant suffix); any other entry is dropped, not guessed at.
    return {k: v for k, v in kin_map.items() if well_formed(k) and normalise(k) == k and well_formed(v)}


def icon_for(name, kin_map=None) -> dict:
    voc = vocabulary()
    core, kin = voc["map"], _clean_map(kin_map)
    n = normalise(name)
    if n is not None:
        if n in kin:
            return {"icon": kin[n], "via": "kin"}
        if n in core:
            return {"icon": core[n], "via": "name"}
        for w in n.removeprefix("the-").split("-"):
            if w in kin:
                return {"icon": kin[w], "via": "kin"}
            if w in core:
                return {"icon": core[w], "via": "word"}
    return {"icon": voc["fallback"], "via": "fallback"}


def _rgb(colour) -> tuple[int, int, int] | None:
    if not isinstance(colour, str):
        return None
    s = colour  # never stripped: the twins would strip different characters
    m = HEX.fullmatch(s)
    if m:
        h = m.group(1)
        return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)
    m = RGB.fullmatch(s)
    if m:
        c = tuple(int(x) for x in m.groups())
        if all(0 <= v <= 255 for v in c):
            return c  # type: ignore[return-value]
    return None


def swarm_colour(colour=None) -> str:
    rule = vocabulary()["colour"]
    c = _rgb(colour)
    if c is None:
        return rule["default"]
    hue, light, sat = colorsys.rgb_to_hls(*(v / 255 for v in c))
    light2 = max(light, float(rule["min-lightness"]))
    sat2 = min(1.0, sat * float(rule["saturation-gain"]))
    out = colorsys.hls_to_rgb(hue, light2, sat2)
    return "#" + "".join(f"{math.floor(v * 255 + 0.5):02x}" for v in out)


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(prog="resolve.py", description="the default gesture", allow_abbrev=False)
    ap.add_argument("name")
    ap.add_argument("--own", default="", help="the kin's own names, comma-separated")
    ap.add_argument("--colour", default=None, help="the kin's colour, #rrggbb or rgba(r,g,b,a)")
    ap.add_argument("--kin-map", default=None, help="a JSON file: the kin pack's {name: icon}")
    ap.add_argument("--vocabulary", default=None, help="another vocabulary file")
    a = ap.parse_args(argv)
    try:
        if a.vocabulary:
            use_vocabulary(a.vocabulary)
        vocabulary()
        kin_map = json.loads(Path(a.kin_map).read_text(encoding="utf-8")) if a.kin_map else None
        if kin_map is not None and not isinstance(kin_map, dict):
            raise ValueError(f"{a.kin_map}: a pack map is a JSON object of name to icon")
    except (OSError, ValueError) as e:  # a missing or broken file is misuse, never a plain "no"
        print(f"resolve.py: {e}", file=sys.stderr)
        return 2
    own = [o.strip(" ") for o in a.own.split(",") if o.strip(" ")]
    ok = allowed(a.name, own)
    print(
        json.dumps(
            {
                "name": a.name,
                "normal": normalise(a.name),
                "allowed": ok,
                **icon_for(a.name, kin_map),
                "colour": swarm_colour(a.colour),
            }
        )
    )
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
