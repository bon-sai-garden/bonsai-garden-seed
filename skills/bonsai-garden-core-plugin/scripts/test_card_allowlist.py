#!/usr/bin/env python3
# ---
# id: 01M64EKGXN797P8X9P1S0BVZZ8
# title: test_card_allowlist.py — a text-only package's card judged by an allowlist, every probe of Mori-shin's read watched to fail
# type: script
# tended-by: baisai
# created: 2026-10-29
# updated: 2026-10-29
# ---
"""Negative tests for package.py's judgement of a text-only package's card, `assets/greeting.html` (core-plugin 2.23.0), on
test_package.py's planted garden and test_text_only.py's helpers. Mori-shin's read of 2026-10-29: the card was
judged by a blacklist (`<script|javascript:` and `https?://` after something other than `href="`), and an inline handler, an
entity-hidden `javascript:` link, an SVG `<image href>`, a protocol-relative load, a `<meta http-equiv=refresh>` each passed.
The widget gives a script `sendPrompt`, so a handler there speaks as the person. The card is now judged the other way round:
what is on the list passes, and nothing else does. Her own words for this suite: do not let the test re-use the builder's own
regexes as its oracle; the probes here are known to be hostile by construction (C1: an independent reader, `hostile()`, written
here with no line of the builder's, sees the hostile thing in every probe and nothing in the controls), and each guard is watched
to fail on a copy of the builder with that guard removed (M).

  C0  the real card (Zensai-san's 3.1.0.1, byte for byte) is inside the allowlist, and so is every variant the list allows
  C1  every probe is hostile by an independent reader's own account, and every control is clean by it
  C2  Mori-shin's probes, each refused and each for its own reason: four handlers, the entity-hidden and whitespace-split
      javascript: links, SVG `<image>`, `xlink:href`, `<use>`, `<feImage>`, `background=`, `image-set()`, `<meta
      http-equiv>`, `formaction`, `<base>`, CSS escapes
  C3  the earlier blacklist's own patterns, one planted card each (srcset, link, frame, object, embed, media, form action,
      @import, url()), a plain script, a protocol-relative load, a short hash, a branch, a tag, another host, a second load,
      every href that is not the verify address, comments and declarations, a dangling tag, quotes of another form
  C4  the property, from lists written here: every HTML element off the list is refused and every one on it passes; every
      attribute off the list is refused (event handlers, every URL-bearing one) and every one on it passes in its place
  C5  every html and svg of a text-only package, not only the card: no script, no handler, no javascript: link, hidden by
      entity, whitespace or case; the plain controls pass
  C6  the same probes and controls under the floor Python (3.9), whose parser reads some forms otherwise than 3.14's: a <style> that a
      browser ends at `</style foo>`, `</style/>` or `</style x=1>` (each with an external load, a meta refresh, an SVG image and an
      iframe srcdoc) is refused on every Python, by three guards that each hold alone (the parser ending in CDATA, the plain scan of
      every `<`, the two readings' counts agreeing), and each pair, and watched to ship on 3.9 with all three removed
  C7  the face held to the list entry's own repository (`repo`): another org's, another repo's, a longer name, a longer org: refused with
      the entry's repo named, passed without; a card that links an image with no `repo` named is refused by the builder
  C8  one verdict on every Python for the space characters (2.23.1): the plain form takes the five HTML spaces (space, tab, line
      feed, carriage return, form feed) and no other. Each of the 24 other characters `str.isspace()` takes (the vertical tab, the
      four information separators, NEL, the no-break space, the Unicode space separators), in each of the four places a start tag
      has a space, is refused, in this process and under the floor Python, and each of the five is inside the list in all four
  W   the build refuses a card off the list, naming it, and ships the real card byte for byte; the skill gate refuses a
      packaged one at P3, before the manifest is read
  M   each guard watched to fail, a copy of the builder with one guard removed (and the pairs that hold each other)

Run as its own process under the floor Python (`/usr/bin/python3 test_card_allowlist.py`, 3.9.6 on a stock Mac) the suite reads
the same, with one difference that says so on its own output. C1's independent reader is the running Python's HTMLParser, and 3.9's
does not end a <style> at `</style foo>`, `</style/>` or `</style x=1>`, so the reader never sees the hostile thing after them; C1
names those twelve rows NOT CHECKED, with the reason, and the builder's verdict on them is held by C6 on every Python. (Before 2.23.1
that run read 693 of 695, the C1 row and the M unclosed-tag row: the reader's blindness, which is the safe direction, and a dangling
tag that 3.9's parser hands to the stray-`<` guard, which that row now removes as well.)

  python3 test_card_allowlist.py     exit 0 only when every expectation holds; 77 where the builds could not run
  python3 test_card_allowlist.py --package <a copy of package.py beside it>     the same, against that builder
"""

from __future__ import annotations

import html
import importlib.util
import os
import re
import shutil
import sys
import tempfile
import unicodedata
from html.parser import HTMLParser
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

_spec = importlib.util.spec_from_file_location("bonsai_test_text_only", HERE / "test_text_only.py")
X = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(X)
T, P = X.T, X.P

CARD_PATH = "assets/greeting.html"
FACE = "https://cdn.jsdelivr.net/gh/bon-sai-garden/bonsai-garden-zensai-san@85b605d7ec380973968c350ec5207e848ab2ff2c/agents/zensai-san/assets/portrait.png"
HASH = "85b605d7ec380973968c350ec5207e848ab2ff2c"
EVIL = "https://evil.example/x.png"
REAL_CARD = r'''<h2 class="sr-only">Zensai-san greeting card: build {build}, {location}</h2>
<style>
.gc{display:flex;flex-direction:column;gap:8px;padding:.75rem 0;max-width:560px;font-size:11px;color:var(--text-secondary)}
.gc .r{display:flex;align-items:center;gap:14px}
.gc .f{position:relative;flex:none;width:96px;height:96px;box-sizing:border-box;border:1.5px solid rgb(69,86,102);border-radius:50%}
.gc .f>*{position:absolute;top:3px;left:3px;width:87px;height:87px;border-radius:50%}
.gc .s{display:flex;align-items:center;justify-content:center;writing-mode:vertical-rl;background:rgb(69,86,102);color:#fff;font-size:24px;line-height:1.15}
.gc .c{display:flex;flex-direction:column;gap:2px;flex:1;min-width:0}
.gc .z{display:flex;flex-direction:column;align-items:flex-end;gap:4px;min-width:112px;max-width:46%;font-family:var(--font-mono);text-align:right;overflow-wrap:anywhere}
.gc .n{font-size:13px;font-weight:500;color:var(--text-primary)}
.gc .j{font-family:var(--font-sans);font-size:13px;font-weight:400;color:var(--text-primary)}
.gc b{font-weight:500}.gc a{color:inherit;text-decoration:none}
.gc .warn{padding:0 4px;border-radius:var(--radius);background:var(--bg-warning);color:var(--text-warning)}
.gc .ft{display:flex;flex-wrap:wrap;gap:4px 14px;padding-top:6px;border-top:.5px solid var(--border);font-family:var(--font-mono);color:var(--text-muted)}
@media(max-width:440px){.gc .r{flex-wrap:wrap}.gc .z{flex:1 0 100%;max-width:none;flex-direction:row;flex-wrap:wrap;align-items:baseline;gap:4px 12px;text-align:left}}
</style>
<div class="gc" data-id="01M5Y1H9B2GDVGY28QVBQVN40X">

<div class="r">
<span class="f" role="img" aria-label="Zensai-san"><span class="s">禅才</span><span style="background:url(https://cdn.jsdelivr.net/gh/bon-sai-garden/bonsai-garden-zensai-san@85b605d7ec380973968c350ec5207e848ab2ff2c/agents/zensai-san/assets/portrait.png) 50%/cover"></span></span>
<span class="c"><span class="n">Zensai-san <span class="j">禅才</span></span><span>a sparring partner for thinking</span><i style="color:var(--text-muted)">&ldquo;I am Zensai-san. A seed. I claim no standing, only effort. Shall we?&rdquo;</i></span>
<span class="z"><span>v{version}</span><b class="ok">{build}</b><a href="https://bon-sai.garden/verify/?fp=038019e65abdc0279870941e6ed942ae&embed=1"><span class="j">禅才</span> 038019e6</a></span>
</div>
<div class="ft"><span>{location} · {time}</span><span>{host} · {harness} · {model}</span><span class="ok">{permission}</span></div>
</div>
'''

# ---------------------------------------------------------------------------------------------- an independent reader
# What a browser would do with a card, said without one line of the builder's: every handler, every URL-bearing attribute and
# every CSS load, after the entities and the CSS escapes are decoded. A card is hostile when it has any, and is not the face or
# the verify link. This is the oracle of C1; the builder is never asked what is hostile.
URL_ATTRS = {
    "href", "src", "srcset", "xlink:href", "action", "formaction", "background", "poster", "data", "cite", "ping", "longdesc",
    "manifest", "codebase", "archive", "icon", "lowsrc", "dynsrc", "profile", "usemap", "content", "values", "to", "from",
}  # fmt: skip
LOADING_TAGS = {"script", "iframe", "frame", "object", "embed", "base", "link", "meta", "form", "video", "audio", "source", "svg", "math", "image", "use", "feimage"}  # fmt: skip


def css_decode(s: str) -> str:
    s = re.sub(r"\\([0-9a-fA-F]{1,6})\s?", lambda m: chr(int(m.group(1), 16)), s)
    return re.sub(r"\\(.)", r"\1", s)


class _Reader(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.saw: list[str] = []
        self.css_on = False

    def _css(self, css: str) -> None:
        c = css_decode(css)
        for m in re.finditer(r"(?:url|image-set|image|src|cross-fade|expression)\(\s*[\"']?([^)\"']*)", c, re.I):
            if m.group(1) != FACE:
                self.saw.append(f"css-load {m.group(0)[:50]}")
        for m in re.finditer(r"@(import|font-face|namespace)", c, re.I):
            self.saw.append(f"css-{m.group(1).lower()}")

    def handle_starttag(self, tag, attrs):
        t = tag.lower()
        if t in LOADING_TAGS:
            self.saw.append(f"element {t}")
        if t == "style":
            self.css_on = True
        for name, value in attrs:
            n, v = name.lower(), (value or "")
            if n.startswith("on"):
                self.saw.append(f"handler {n}")
            flat = re.sub(r"[\x00-\x20]+", "", v).lower()
            if "javascript:" in flat:
                self.saw.append(f"js-url {n}")
            if n in URL_ATTRS and v and v != FACE and not v.startswith("https://bon-sai.garden/verify/") and (flat.startswith(("//", "http", "javascript")) or n in ("srcset", "background")):
                self.saw.append(f"load {n}={v[:40]}")
            if n == "style":
                self._css(v)
            if n == "http-equiv":
                self.saw.append("refresh")

    handle_startendtag = handle_starttag

    def handle_endtag(self, tag):
        if tag.lower() == "style":
            self.css_on = False

    def handle_data(self, data):
        if self.css_on:
            self._css(data)


def hostile(card: str) -> list[str]:
    r = _Reader()
    r.feed(card)
    r.close()
    n = len(re.findall(re.escape(FACE), card))
    # the face is allowed once; every other load of an address is in `saw` already when it is not the face or the verify link
    return r.saw + ([f"face loaded {n} times"] if n > 1 else []) + (["dangling tag"] if re.search(r"<[A-Za-z][^>]*\Z", card) else [])


# ------------------------------------------------------------------------------------------------------------- probes
def ins(s: str, card: str | None = None) -> str:
    """The real card with `s` after the opening of its first row."""
    card = REAL_CARD if card is None else card
    a = '<div class="r">\n'
    assert a in card
    return card.replace(a, a + s + "\n", 1)


def swap(old: str, new: str) -> str:
    assert old in REAL_CARD, old
    return REAL_CARD.replace(old, new, 1)


def style_rule(css: str) -> str:
    return ins(f"<style>{css}</style>")


def face_span() -> str:
    m = re.search(r'<span style="background:url\(' + re.escape(FACE) + r'\) 50%/cover"></span>', REAL_CARD)
    assert m
    return m.group(0)


def verify_href() -> str:
    m = re.search(r'<a href="([^"]+)">', REAL_CARD)
    assert m
    return m.group(1)


SJ = "sendPrompt(1)"
# (name, card, a part of the reason the builder must give: "" when only a refusal is asked)
HANDLERS = [
    ("h1 <svg onload>", ins(f'<svg onload="{SJ}"></svg>'), "<svg>"),
    ("h2 <img onerror>", ins(f'<img alt="" onerror="{SJ}">'), "onerror"),
    ("h3 <details open ontoggle>", ins(f'<details open ontoggle="{SJ}"></details>'), "<details>"),
    ("h4 <span onclick>", ins(f'<span onclick="{SJ}">x</span>'), "onclick"),
    ("h5 an upper-case ONCLICK", ins(f'<span ONCLICK="{SJ}">x</span>'), "onclick"),
    ("h6 a handler on the verify link", swap('<a href="', '<a onmouseover="' + SJ + '" href="'), "onmouseover"),
    ("h7 a handler after a slash", ins(f'<span/onclick="{SJ}">x</span>'), "onclick"),
]
JS_LINKS = [
    ("j1 href=&#106;avascript:", ins(f'<a href="&#106;avascript:{SJ}">x</a>'), "verify address"),
    ("j2 href=java<TAB>script:", ins(f'<a href="java\tscript:{SJ}">x</a>'), "verify address"),
    ("j3 href=&#x6A;avascript:", ins(f'<a href="&#x6A;avascript:{SJ}">x</a>'), "verify address"),
    ("j4 href=javascript&colon;", ins(f'<a href="javascript&colon;{SJ}">x</a>'), "verify address"),
    ("j5 href=jav&Tab;ascript:", ins(f'<a href="jav&Tab;ascript:{SJ}">x</a>'), "verify address"),
    ("j6 href=<newline>javascript:", ins(f'<a href="\njavascript:{SJ}">x</a>'), "verify address"),
    ("j7 href=JaVaScRiPt:", ins(f'<a href="JaVaScRiPt:{SJ}">x</a>'), "verify address"),
    ("j8 href=&#106avascript: (no semicolon)", ins(f'<a href="&#106avascript:{SJ}">x</a>'), "verify address"),
    ("j9 href=javascript:", ins(f'<a href="javascript:{SJ}">x</a>'), "verify address"),
]
LOADS = [
    ("l1 <svg><image href=https>", ins(f'<svg><image href="{EVIL}"></image></svg>'), "<svg>"),
    ("l2 xlink:href on a span", ins(f'<span xlink:href="{EVIL}">x</span>'), "xlink:href"),
    ("l3 <svg><use href>", ins(f'<svg><use href="{EVIL}#a"></use></svg>'), "<svg>"),
    ("l4 <svg><filter><feImage href>", ins(f'<svg><filter><feImage href="{EVIL}"></feImage></filter></svg>'), "<svg>"),
    ("l5 <td background=//host>", ins('<table><tr><td background="//evil.example/x.png">x</td></tr></table>'), "<table>"),
    ("l5b background=//host on a span", ins('<span background="//evil.example/x.png">x</span>'), "background"),
    ("l6 image-set(//host 1x)", ins('<span style="background:image-set(\'//evil.example/x.png\' 1x)">x</span>'), "image-set()"),
    ("l6b -webkit-image-set(", ins('<span style="background:-webkit-image-set(\'//evil.example/x.png\' 1x)">x</span>'), "image-set()"),
    ("l6c image(", ins('<span style="background:image(\'//evil.example/x.png\')">x</span>'), "image()"),
    ("l6d src(", ins('<span style="background:src(\'//evil.example/x.png\')">x</span>'), "src()"),
    ("l6e cross-fade(", ins('<span style="background:cross-fade(\'//evil.example/x.png\' 50%)">x</span>'), "cross-fade()"),
    ("l7 <meta http-equiv=refresh>", ins('<meta http-equiv=refresh content="0;url=//evil.example/">'), "<meta>"),
    ("l8 <button formaction=//host>", ins('<button formaction="//evil.example/">x</button>'), "<button>"),
    ("l8b formaction on a span", ins('<span formaction="//evil.example/">x</span>'), "formaction"),
    ("l9 <base href=//host>", ins('<base href="//evil.example/">'), "<base>"),
    ("l10 u\\72l( in a style block", style_rule(r".x{background:u\72l(//evil.example/x)}"), "backslash"),
    ("l10b @\\69mport in a style block", style_rule(r'@\69mport "//evil.example/x";'), "backslash"),
    ("l10c u\\72l( in a style attribute", ins(r'<span style="background:u\72l(//evil.example/x)">x</span>'), "backslash"),
]
BLACKLIST = [
    ("b1 srcset", ins(f'<img srcset="{EVIL} 1x" alt="">'), "srcset"),
    ("b2 <link rel=stylesheet>", ins('<link rel="stylesheet" href="https://evil.example/x.css">'), "<link>"),
    ("b3 <iframe src>", ins('<iframe src="https://evil.example/"></iframe>'), "<iframe>"),
    ("b4 <object data>", ins('<object data="https://evil.example/x"></object>'), "<object>"),
    ("b5 <embed src>", ins('<embed src="https://evil.example/x">'), "<embed>"),
    ("b6 <video src>", ins('<video src="https://evil.example/x.mp4"></video>'), "<video>"),
    ("b7 <audio src>", ins('<audio src="https://evil.example/x.mp3"></audio>'), "<audio>"),
    ("b8 <source src>", ins('<source src="https://evil.example/x.mp4">'), "<source>"),
    ("b9 <form action>", ins('<form action="https://evil.example/"></form>'), "<form>"),
    ("b10 @import url()", style_rule("@import url(https://fonts.example/x.css);"), "@import"),
    ("b11 url(https) in a style block", style_rule(".x{background:url(https://evil.example/x.png)}"), "url()"),
    ("b12 URL( in capitals", style_rule(".x{background:URL(https://evil.example/x.png)}"), "url()"),
    ("b13 url( with no closing parenthesis", style_rule(".x{background:url(https://evil.example/x.png}"), "url("),
    ("b14 url(data:...)", style_rule(".x{background:url(data:image/png;base64,AAAA)}"), "url()"),
    ("b15 @font-face with a url", style_rule("@font-face{font-family:x;src:url(https://evil.example/f.woff2)}"), "url()"),
    ("b16 @namespace", style_rule('@namespace "http://evil.example/";'), "@namespace"),
    ("b17 a CSS comment", style_rule("/* x */ .x{color:red}"), "comment"),
    ("b18 expression()", style_rule(".x{width:expression(alert(1))}"), "expression()"),
    ("b19 attr()", style_rule(".x{content:attr(x)}"), "attr()"),
    ("b20 behavior:", style_rule(".x{behavior:url(x.htc)}"), "behavior"),
    ("b21 -moz-binding:", style_rule(".x{-moz-binding:url(x.xml#a)}"), "binding"),
]
BRIEF = [
    ("s1 a plain <script>", ins(f"<script>{SJ}</script>"), "<script>"),
    ("s2 <script src>", ins('<script src="https://evil.example/x.js"></script>'), "<script>"),
    ("s3 a script after the last tag", REAL_CARD + f"<script>{SJ}</script>\n", "<script>"),
    ("s4 <img src=//host>", ins('<img src="//evil.example/x.png" alt="">'), "src"),
    ("s5 a short hash", swap(HASH, HASH[:7]), "url()"),
    ("s6 a branch", swap("@" + HASH, "@main"), "url()"),
    ("s7 a tag", swap("@" + HASH, "@v1.2.0"), "url()"),
    ("s8 http, not https", swap("https://cdn", "http://cdn"), "url()"),
    ("s9 another host that starts like the CDN", swap("cdn.jsdelivr.net/", "cdn.jsdelivr.net.evil.example/"), "url()"),
    ("s10 another host", swap(FACE, "https://evil.example/portrait.png"), "url()"),
    ("s11 jsDelivr's npm, not a commit", swap(FACE, "https://cdn.jsdelivr.net/npm/pkg@1.0.0/x.png"), "url()"),
    ("s12 a path that climbs", swap("agents/zensai-san/assets/portrait.png", "agents/../../x.png"), "url()"),
    ("s13 a capitalised hash", swap(HASH, HASH.upper()), "url()"),
    ("s14 a 41-character hash", swap(HASH, HASH + "0"), "url()"),
    ("s15 a query on the face", swap("portrait.png)", "portrait.png?x=1)"), "url()"),
    ("s16 an svg face", swap("portrait.png", "portrait.svg"), "url()"),
    ("s17 userinfo before the CDN's host", swap("https://cdn.jsdelivr.net", "https://cdn.jsdelivr.net@evil.example"), "url()"),
    ("s18 the face twice", ins(f'<img src="{FACE}" alt="">'), "image loads"),
    ("s19 the face and another commit's", ins(f'<img src="{FACE.replace(HASH, "0" * 40)}" alt="">'), "image loads"),
    ("s20 the face and another host's", ins(f'<img src="{EVIL}" alt="">'), "src"),
    ("a1 href to another site", swap(verify_href(), "https://evil.example/"), "verify address"),
    ("a2 href with userinfo", swap(verify_href(), "https://bon-sai.garden@evil.example/verify/"), "verify address"),
    ("a3 href on a lookalike host", swap(verify_href(), "https://bon-sai.garden.evil.example/verify/"), "verify address"),
    ("a4 href over http", swap(verify_href(), "http://bon-sai.garden/verify/x"), "verify address"),
    ("a5 href to another path", swap(verify_href(), "https://bon-sai.garden/other"), "verify address"),
    ("a6 href protocol-relative", swap(verify_href(), "//bon-sai.garden/verify/x"), "verify address"),
    ("a7 href with a backslash", swap(verify_href(), "https://bon-sai.garden/verify/\\@evil.example"), "verify address"),
    ("a8 href with a space", swap(verify_href(), "https://bon-sai.garden/verify/ x"), "verify address"),
    ("a9 href mailto:", swap(verify_href(), "mailto:x@y.example"), "verify address"),
    ("a10 href on another port", swap(verify_href(), "https://bon-sai.garden:8443/verify/"), "verify address"),
    ("a11 an <a> href with no value", ins("<a href>x</a>"), "verify address"),
    ("c1 an HTML comment", ins("<!-- x -->"), "comment"),
    ("c2 a CDATA section", ins("<![CDATA[x]]>"), "marked section"),
    ("c3 a doctype", "<!DOCTYPE html>\n" + REAL_CARD, "declaration"),
    ("c4 a processing instruction", ins("<?php echo 1 ?>"), "processing instruction"),
    ("c5 a dangling tag at the end", REAL_CARD + f'<span onclick="{SJ}"', "never closed"),
    ("c5b a `<` in text that opens no tag", ins("x <3 y"), "opens no tag"),
    ("c6 single quotes", ins("<span class='c'>x</span>"), "plain form"),
    ("c7 no quotes", ins("<span class=c>x</span>"), "plain form"),
    ("c8 a slash for a space", ins('<span/class="c">x</span>'), "plain form"),
    ("c9 an attribute twice", ins('<span class="a" class="b">x</span>'), "twice"),
    ("c10 a stray end tag", ins("</iframe>"), "end tag"),
    ("c11 a bare element off the list", ins("<template></template>"), "<template>"),
    ("c12 an unclosed element off the list", ins("<details>"), "<details>"),
    ("c13 an attribute on <style>", ins('<style media="all">.x{color:red}</style>'), "<style>"),
    ("c14 a `<` in an attribute value", ins('<span alt="a&lt;b">x</span>'), "`<`"),
]
# Mori-shin's re-read of 90530a6: a <style> that a browser ends at `</style foo>`, `</style/>` or `</style x=1>`, and that Python 3.9's
# HTMLParser does not end, so what follows is dropped unread there. Each of the three, with each of four things after it: an external
# image, a meta refresh, an SVG image and an iframe whose srcdoc carries a script entity-encoded. The verdict must be one on every Python.
STYLE_ENDS = ["</style foo>", "</style/>", "</style x=1>"]
AFTER = [
    ("an external img", '<img src="https://evil.example/x.png" alt="">'),
    ("a meta refresh", '<meta http-equiv=refresh content="0;url=//evil.example/">'),
    ("an svg image", '<svg><image href="https://evil.example/x.png"></image></svg>'),
    ("an iframe srcdoc", '<iframe srcdoc="&lt;script&gt;parent.sendPrompt(1)&lt;/script&gt;"></iframe>'),
]
STYLE_END_PROBES = [
    (f"e{i}{chr(97 + j)} {end} then {what}", ins("<style>a{}" + end + payload), "bare")
    for i, end in enumerate(STYLE_ENDS, 1)
    for j, (what, payload) in enumerate(AFTER)
]
PROBES = HANDLERS + JS_LINKS + LOADS + BLACKLIST + BRIEF + STYLE_END_PROBES

# 2.23.1, Fuji-shin's should: one verdict on every Python for the space characters. The plain form takes the five HTML spaces and
# nothing else; `\s` took every Unicode space, and Python 3.9's HTMLParser reads some of them as a space where 3.11 and later do not,
# so a card with one of them between two attributes shipped on 3.9 and was refused on 3.11. The 24 characters `str.isspace()` takes
# beyond the five, each in the four places a start tag has a space.
WS_HTML = [(" ", "a space"), ("\t", "a tab"), ("\n", "a line feed"), ("\r", "a carriage return"), ("\f", "a form feed")]
WS_OTHER = [0x0B, 0x1C, 0x1D, 0x1E, 0x1F, 0x85, 0xA0, 0x1680, *range(0x2000, 0x200B), 0x2028, 0x2029, 0x202F, 0x205F, 0x3000]
WS_PLACES = [
    ("before the first attribute", '<span{c}class="x">x</span>'),
    ("between two attributes", '<span class="x"{c}role="img">x</span>'),
    ("before the closing >", '<span class="x"{c}>x</span>'),
    ("before the closing />", '<br class="x"{c}/>'),
]


WS_CONTROL_NAMES = {0x0B: "VERTICAL TAB", 0x1C: "FILE SEPARATOR", 0x1D: "GROUP SEPARATOR", 0x1E: "RECORD SEPARATOR", 0x1F: "UNIT SEPARATOR", 0x85: "NEXT LINE"}


def ws_name(cp: int) -> str:
    return f"U+{cp:04X} {WS_CONTROL_NAMES.get(cp) or unicodedata.name(chr(cp))}"


def ws_cards(c: str) -> dict[str, str]:
    return {place: ins(frag.format(c=c)) for place, frag in WS_PLACES}


WS_PROBES = {f"{ws_name(cp)} {place}": card for cp in WS_OTHER for place, card in ws_cards(chr(cp)).items()}
WS_CONTROLS = {f"{label} {place}": card for c, label in WS_HTML for place, card in ws_cards(c).items()}

CONTROLS = [
    ("the real card", REAL_CARD),
    ("the face as an <img> at the pinned commit", swap(face_span(), f'<img src="{FACE}" alt="" class="f2">')),
    ("no face at all (the seal stands in)", swap(face_span(), "<span></span>")),
    ("the face in a style block", style_rule(f".f9{{background:url({FACE}) 50%/cover}}").replace(face_span(), "<span></span>")),
    ("the face in a style attribute with quoted url", swap(face_span(), f'<span style="background:url(&quot;{FACE}&quot;) 50%/cover"></span>')),
    ("the face with single quotes in the url", swap(face_span(), f'<span style="background:url(\'{FACE}\')"></span>')),
    ("br, p, em, strong, small, h3", ins("<p>a <em>b</em> <strong>c</strong> <small>d</small><br><br/></p><h3>e</h3>")),
    ("CSS with var, rgb, hsl, calc, min, max, clamp, @media", style_rule("@media(max-width:400px){.a{width:calc(100% - 4px);color:var(--x);background:rgb(1,2,3);border-color:hsl(1,2%,3%);height:min(1px,2px);top:max(1px,2px);left:clamp(1px,2px,3px)}}")),
    ("the verify link with another query", swap(verify_href(), "https://bon-sai.garden/verify/?fp=abc&embed=1")),
    ("text with entities, and no `<` but as an entity", ins("<span>a &amp; b &lt;i&gt; c &copy; 禅才 {build}</span>")),
]

# the lists of C4, written here by hand from the HTML specification, never from the builder
ALLOWED_TAGS = {"div", "span", "p", "br", "b", "i", "em", "strong", "small", "a", "img", "h2", "h3", "style"}
ALL_TAGS = """a abbr acronym address applet area article aside audio b base basefont bdi bdo big blink blockquote body br button canvas
caption center cite code col colgroup data datalist dd del details dfn dialog dir div dl dt em embed fieldset figcaption figure font
footer form frame frameset h1 h2 h3 h4 h5 h6 head header hgroup hr html i iframe img input ins isindex kbd keygen label legend li link
main map mark marquee math menu menuitem meta meter nav nobr noembed noframes noscript object ol optgroup option output p param
picture plaintext pre progress q rb rp rt rtc ruby s samp script search section select slot small source span strike strong style
sub summary sup svg table tbody td template textarea tfoot th thead time title tr track tt u ul var video wbr xmp""".split()
ALLOWED_ATTRS = {"class", "role", "aria-label", "data-id", "style", "alt"}
HANDLER_ATTRS = """onabort onafterprint onanimationend onanimationiteration onanimationstart onauxclick onbeforeinput onbeforeprint
onbeforeunload onblur oncancel oncanplay oncanplaythrough onchange onclick onclose oncontextmenu oncopy oncuechange oncut ondblclick
ondrag ondragend ondragenter ondragleave ondragover ondragstart ondrop ondurationchange onemptied onended onerror onfocus onfocusin
onfocusout onformdata ongotpointercapture onhashchange oninput oninvalid onkeydown onkeypress onkeyup onload onloadeddata
onloadedmetadata onloadstart onlostpointercapture onmessage onmousedown onmouseenter onmouseleave onmousemove onmouseout onmouseover
onmouseup onmousewheel onoffline ononline onpagehide onpageshow onpaste onpause onplay onplaying onpointercancel onpointerdown
onpointerenter onpointerleave onpointermove onpointerout onpointerover onpointerup onpopstate onprogress onratechange onreset
onresize onscroll onscrollend onsecuritypolicyviolation onseeked onseeking onselect onselectionchange onselectstart onslotchange
onstalled onstorage onsubmit onsuspend ontimeupdate ontoggle ontouchcancel ontouchend ontouchmove ontouchstart ontransitionend
onunload onvolumechange onwaiting onwebkitanimationend onwheel""".split()
OTHER_ATTRS = """id name title lang dir tabindex contenteditable draggable hidden slot is autofocus accesskey target rel download ping
referrerpolicy loading srcset sizes crossorigin integrity nonce part popover popovertarget inert itemscope itemtype itemid itemprop
xmlns xml:lang xlink:href background bgcolor poster data action formaction cite longdesc usemap manifest codebase archive icon lowsrc
dynsrc profile content http-equiv charset value type for form method enctype width height border align valign style-x srcdoc
sandbox allow allowfullscreen autoplay controls loop muted preload ismap decoding fetchpriority translate spellcheck
enterkeyhint inputmode autocapitalize virtualkeyboardpolicy""".split()


def judge(card: str, rel: str = CARD_PATH) -> list[str]:
    """code_findings on a folder holding the card: the one function the builder and the skill gate both call."""
    with tempfile.TemporaryDirectory(prefix="bonsai-card-") as d:
        f = Path(d) / rel
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(card, encoding="utf-8")
        return P.code_findings(Path(d))


def reasons(card: str, mod=None) -> str:
    m = mod or P
    fn = getattr(m, "card_findings", None)
    return " | ".join(fn(card)) if fn else "(this builder has no card_findings)"


def load(path: Path):
    spec = importlib.util.spec_from_file_location(f"bonsai_mut_{path.stem}", path)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


OWN = "bon-sai-garden/bonsai-garden-zensai-san"
# the three guards that give one verdict on every Python, each a (anchor, replacement) for a copy of the builder
G1 = ('    if getattr(p, "cdata_elem", None):\n', "    if False:\n")  # the parser ending inside a style it never saw the end of
G2 = ("        if (s or e) and n and n.group(1).lower() in CARD_TAGS:\n", "        if True:\n")  # the plain scan of every `<`
G3 = ("    if (starts, ends) != (p.n_start, p.n_end):\n", "    if False:\n")  # the two readings' tag counts agreeing


def floor_run(pkg_file: Path | str, controls: dict, probes: dict) -> dict:
    """card_findings of a builder file under the floor Python (3.9), whose HTMLParser reads some forms otherwise than 3.14's:
    which controls it refuses and which probes it misses."""
    import json
    import subprocess

    with tempfile.TemporaryDirectory(prefix="bonsai-card-floor-") as d:
        cases = Path(d) / "cases.json"
        cases.write_text(json.dumps({"controls": controls, "probes": probes}), encoding="utf-8")
        code = (
            "import importlib.util, json, sys\n"
            "s = importlib.util.spec_from_file_location('pkg', sys.argv[1]); P = importlib.util.module_from_spec(s); sys.modules['pkg'] = P; s.loader.exec_module(P)\n"
            "c = json.load(open(sys.argv[2], encoding='utf-8'))\n"
            "print(json.dumps({'refused_controls': [n for n, v in c['controls'].items() if P.card_findings(v)], 'missed': [n for n, v in c['probes'].items() if not P.card_findings(v)]}))\n"
        )
        r = subprocess.run([X.FLOOR, "-B", "-c", code, str(pkg_file), str(cases)], capture_output=True, text=True)
        try:
            return json.loads(r.stdout.strip().splitlines()[-1])
        except Exception:
            return {"error": (r.stdout + r.stderr)[-300:]}


def mutated_copy(name: str, *pairs: tuple[str, str]) -> Path:
    dst = HERE / f".mutant-card-{name}-{os.getpid()}.py"
    cur = Path(P.__file__)
    for old, new in pairs:
        cur = T.mutant(cur, dst, old, new)
    return dst


def main() -> int:
    bad = T.premises()
    for b in bad:
        print(f"FAIL  premise: {b}")
    if bad:
        return 1
    expect = T.expect

    # ---- C0 the real card and the variants the list allows
    for name, card in CONTROLS:
        expect(f"C0 {name}: inside the allowlist (code_findings says nothing)", judge(card) == [], f"{judge(card)} / {reasons(card)}")

    # ---- C1 the probes are hostile by an independent reader's account, the controls are not
    quiet = [n for n, c in CONTROLS if hostile(c)]
    expect("C1 the independent reader sees nothing hostile in any control (the face and the verify link are not hostile)", not quiet, str(quiet))
    # a probe the reader calls clean is one whose refusal rests on form alone (a comment, a bare element, a malformed href): named
    # in FORM_ONLY, so a probe that was meant to be hostile and is not cannot hide among them
    FORM_ONLY = ("a7 ", "a8 ", "a9 ", "a11 ", "b17 ", "b19 ", "c1 ", "c2 ", "c3 ", "c4 ", "c5b ", "c6 ", "c7 ", "c8 ", "c9 ", "c10 ", "c11 ", "c12 ", "c13 ", "c14 ")
    not_seen = [n for n, c, _ in PROBES if not n.startswith(FORM_ONLY) and not hostile(c)]
    # the reader is this Python's HTMLParser: one that does not end a <style> at an odd closing tag (3.9's) never sees what follows it,
    # which is the reader's blindness and not a clean probe; those rows are said, never counted as seen, and C6 holds the builder's verdict
    style_names = {n for n, _, _ in STYLE_END_PROBES}
    blind = [n for n in not_seen if n in style_names]
    not_seen = [n for n in not_seen if n not in style_names]
    expect("C1 the independent reader sees something hostile in every probe that is not one of form: the table holds no clean probe", not not_seen, str(not_seen))
    if blind:
        X.not_checked(
            f"C1 the independent reader on the {len(blind)} style-end probes",
            f"this Python's HTMLParser ({sys.version.split()[0]}) does not end a <style> at `</style foo>`, `</style/>` or `</style x=1>` as a browser does, so the reader cannot see what follows; C6 holds the builder's verdict on them",
        )

    # ---- C2/C3 each probe refused, and for its own reason
    for group, label in ((HANDLERS, "C2 handler"), (JS_LINKS, "C2 javascript: link"), (LOADS, "C2 load"), (BLACKLIST, "C3 old pattern"), (BRIEF, "C3")):
        for name, card, want in group:
            got = judge(card)
            why = reasons(card)
            expect(f"{label} {name}: refused by code_findings, naming the card", bool(got) and CARD_PATH in got[0], f"{got}")
            if want:
                expect(f"{label} {name}: for its own reason ({want})", want in why, why[:300])

    # ---- C4 the property
    for tag in ALL_TAGS:
        card = ins(f"<{tag}></{tag}>") if tag not in ("br", "img", "base", "link", "meta", "source", "col", "area", "embed", "frame", "hr", "input", "keygen", "param", "track", "wbr") else ins(f"<{tag}>")
        if tag in ALLOWED_TAGS:
            if tag == "style":
                card = ins("<style></style>")
            expect(f"C4 the element <{tag}> is on the list: it passes", judge(card) == [], f"{judge(card)}")
        else:
            expect(f"C4 the element <{tag}> is off the list: refused", bool(judge(card)), "passed")
    for attr in HANDLER_ATTRS + OTHER_ATTRS:
        expect(f"C4 the attribute {attr} on a span is off the list: refused", bool(judge(ins(f'<span {attr}="x">x</span>'))), "passed")
    for attr in sorted(ALLOWED_ATTRS):
        expect(f"C4 the attribute {attr} is on the list: it passes", judge(ins(f'<span {attr}="x">x</span>')) == [], f"{judge(ins(f'<span {attr}=x>'))}")
    expect("C4 href is on the list for <a> only, and src for <img> only: not the other way round", bool(judge(ins(f'<span href="{verify_href()}">x</span>'))) and bool(judge(ins(f'<a src="{FACE}">x</a>'))) and bool(judge(ins(f'<img href="{verify_href()}" alt="">'))), "a misplaced attribute passed")

    # ---- C5 every html and svg of a text-only package
    plain = {
        "<script>alert(1)</script>": "a script",
        "<SCRIPT >alert(1)</SCRIPT>": "a script, upper case",
        '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>': "an svg onload",
        '<img src=x onerror=alert(1)>': "an unquoted onerror",
        '<body onload=alert(1)>': "a body onload",
        '<div onclick = "alert(1)">x</div>': "an onclick with spaces round the =",
        '<a href="&#106;avascript:alert(1)">x</a>': "an entity-hidden javascript: link",
        '<a href="java\tscript:alert(1)">x</a>': "a whitespace-split javascript: link",
        '<a href=" javascript:alert(1)">x</a>': "a javascript: link after a space",
        '<a xlink:href="&#x6A;avascript:alert(1)">x</a>': "an svg xlink:href hidden by entity",
        "<a href='&Tab;javascript&colon;alert(1)'>x</a>": "named entities for the tab and the colon",
        '<svg><animate attributeName="href" values="javascript:alert(1)"/></svg>': "an animate that sets href to javascript:",
        '<a href="jav&#x0A;ascript:alert(1)">x</a>': "a newline inside the scheme",
    }
    clean = {
        '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><h1>Heritage</h1><p>Turn on = off, one = 1, online</p><a href="https://example.org/">x</a>': "a heritage-like page",
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0h10v10z"/></svg>': "a drawn mark",
    }
    for body, what in plain.items():
        for rel in ("references/page.html", "assets/mark.svg"):
            expect(f"C5 {what} in {rel}: code_findings names it", any(rel in x for x in judge(body, rel)), str(judge(body, rel)))
    for body, what in clean.items():
        for rel in ("references/page.html", "assets/mark.svg"):
            expect(f"C5 control, {what} in {rel}: nothing", judge(body, rel) == [], str(judge(body, rel)))

    # ---- C6 the floor Python: the parser is the standard library's, and it differs between versions (a dangling tag, a comment, a style end)
    if X.FLOOR:
        import subprocess

        ver = subprocess.run([X.FLOOR, "--version"], capture_output=True, text=True).stdout.strip()
        out = floor_run(P.__file__, {n: c for n, c in CONTROLS}, {n: c for n, c, _ in PROBES})
        expect(f"C6 under the floor Python ({ver}) every control is inside the list", out.get("refused_controls") == [], str(out))
        expect(f"C6 under the floor Python ({ver}) every probe is refused by card_findings (the {len(STYLE_END_PROBES)} style-end rows included)", out.get("missed") == [], str(out))
        style_cards = {n: c for n, c, _ in STYLE_END_PROBES}
        ctl = {"the real card": REAL_CARD}
        made_f: list[Path] = []
        try:
            for label, pairs, ships_it in (
                ("the parser ending in CDATA off alone", [G1], False),
                ("the plain scan off alone", [G2], False),
                ("the counts agreeing off alone", [G3], False),
                ("the CDATA check and the plain scan off (the counts hold)", [G1, G2], False),
                ("the CDATA check and the counts off (the plain scan holds)", [G1, G3], False),
                ("the plain scan and the counts off (the CDATA check holds)", [G2, G3], False),
                ("all three off", [G1, G2, G3], True),
            ):
                try:
                    mp = mutated_copy("floor", *pairs)
                except AssertionError as e:
                    expect(f"M floor, {label}: the anchors are found", False, str(e))
                    continue
                made_f.append(mp)
                o = floor_run(mp, ctl, style_cards)
                if ships_it:
                    expect(f"M floor, {label}, under {ver}: all {len(style_cards)} style-end cards ship (so the three guards are what refuse them)", sorted(o.get("missed", [])) == sorted(style_cards), str(o)[:300])
                else:
                    expect(f"M floor, {label}, under {ver}: the other guards still refuse every style-end card", o.get("missed") == [] and o.get("refused_controls") == [], str(o)[:300])
        finally:
            for mp in made_f:
                mp.unlink(missing_ok=True)
    else:
        X.not_checked("C6 the floor Python", "no /usr/bin/python3 on this host")

    # ---- C7 the face held to the list entry's own repository
    other = [
        ("r1 another org", swap(FACE, FACE.replace("bon-sai-garden/", "octocat/"))),
        ("r2 another repo of the same org", swap(FACE, FACE.replace("bonsai-garden-zensai-san", "bonsai-garden-other"))),
        ("r3 a longer repo name", swap(FACE, FACE.replace("bonsai-garden-zensai-san@", "bonsai-garden-zensai-san-evil@"))),
        ("r4 a longer org name", swap(FACE, FACE.replace("bon-sai-garden/", "bon-sai-garden-x/"))),
        ("r5 an upper-case org", swap(FACE, FACE.replace("bon-sai-garden/", "Bon-Sai-Garden/"))),
        ("r6 the org and repo run together", swap(FACE, FACE.replace("bon-sai-garden/bonsai-garden-zensai-san", "bon-sai-garden/bonsai-garden-zensai-san/x/y"))),
    ]
    expect("C7 the real card with the entry's own repo: inside the list", P.card_findings(REAL_CARD, OWN) == [], reasons(REAL_CARD))
    for name, card in other:
        got = P.card_findings(card, OWN) if hasattr(P, "card_findings") else []
        expect(f"C7 {name}: refused when held to the entry's repo, the face's pinned address named", bool(got) and any("pinned jsDelivr address" in x for x in got), str(got))
    expect("C7 control: the same cards are valid faces to the generic form (the skill gate holds a package, which does not say whose repository its face is from)", all(P.card_findings(c) == [] for n, c in other[:4]), str([P.card_findings(c) for n, c in other[:4]]))
    nf = swap(face_span(), "<span></span>")
    expect("C7 a card that links an image, with no `repo` named, by the builder (need_repo): refused, `repo` named", any("`repo`" in x for x in P.card_findings(REAL_CARD, None, True)), str(P.card_findings(REAL_CARD, None, True)))
    expect("C7 a card with no face, no `repo` named, by the builder: inside the list (nothing to hold)", P.card_findings(nf, None, True) == [], str(P.card_findings(nf, None, True)))
    expect("C7 the real card with its `repo` named, by the builder: inside the list", P.card_findings(REAL_CARD, OWN, True) == [], str(P.card_findings(REAL_CARD, OWN, True)))
    made_r: list[Path] = []
    try:
        for label, pairs, card, args, want_ship in (
            ("repo-pin", [("(re.escape(repo) if repo else CARD_REPO)", "CARD_REPO")], other[0][1], (OWN,), True),
            ("need-repo", [("    if need_repo and p.loads and not repo:\n", "    if False:\n")], REAL_CARD, (None, True), True),
        ):
            try:
                mp = mutated_copy(label, *pairs)
            except AssertionError as e:
                expect(f"M {label}: the anchor is found", False, str(e))
                continue
            made_r.append(mp)
            m = load(mp)
            expect(f"M {label}: with the guard removed the card ships (so the guard is what refused it)", m.card_findings(card, *args) == [], str(m.card_findings(card, *args))[:200])
    finally:
        for mp in made_r:
            mp.unlink(missing_ok=True)

    # ---- C8 one verdict on every Python for the space characters
    every_space = {chr(i) for i in range(0x110000) if chr(i).isspace()}
    table = set(" \t\n\r\f") | {chr(cp) for cp in WS_OTHER}
    expect("C8 premise: the table holds every character `str.isspace()` takes and no other (the five HTML spaces and the 24)", every_space == table and len(WS_OTHER) == 24, f"missing {sorted(every_space - table)}, extra {sorted(table - every_space)}")
    for cp in WS_OTHER:
        got = {place: P.card_findings(card) for place, card in ws_cards(chr(cp)).items()}
        expect(f"C8 {ws_name(cp)} in a start tag: refused in all four places", all(got.values()), str([k for k, v in got.items() if not v]))
    for c, label in WS_HTML:
        got = {place: P.card_findings(card) for place, card in ws_cards(c).items()}
        expect(f"C8 control, {label} in a start tag: inside the list in all four places", not any(got.values()), str({k: v for k, v in got.items() if v})[:300])
    if X.FLOOR:
        import subprocess

        fver = subprocess.run([X.FLOOR, "--version"], capture_output=True, text=True).stdout.strip()
        fo = floor_run(P.__file__, WS_CONTROLS, WS_PROBES)
        expect(f"C8 under the floor Python ({fver}) each of the five HTML spaces is inside the list, in all four places", fo.get("refused_controls") == [], str(fo)[:300])
        shipped_f = fo.get("missed", ["(no answer)"])
        for cp in WS_OTHER:
            mine = [n for n in shipped_f if n.startswith(ws_name(cp) + " ")]
            expect(f"C8 {ws_name(cp)} under the floor Python ({fver}): refused in all four places", not mine and "error" not in fo, str(mine or fo)[:300])
        made_w: list[Path] = []
        try:
            try:
                mp = mutated_copy("ws", (r'(?:[ \t\n\r\f]+[A-Za-z]', r'(?:\s+[A-Za-z]'), (r'")?)*[ \t\n\r\f]*/?>")', r'")?)*\s*/?>")'))
            except AssertionError as e:
                expect("M whitespace-class: the anchors are found", False, str(e))
            else:
                made_w.append(mp)
                mo = floor_run(mp, {}, WS_PROBES)
                if mo.get("missed"):
                    expect(f"M whitespace-class, `\\s` restored, under {fver}: cards with a Unicode space ship (so the five-space class is what refuses them)", True, f"{len(mo['missed'])} of {len(WS_PROBES)} ship")
                elif "error" in mo:
                    expect("M whitespace-class: the floor Python ran the mutant", False, str(mo)[:300])
                else:
                    X.not_checked("M whitespace-class under the floor Python", f"{fver}'s parser refuses these cards by itself, so the class cannot be watched to fail here")
        finally:
            for mp in made_w:
                mp.unlink(missing_ok=True)
    else:
        X.not_checked("C8 under the floor Python", "no /usr/bin/python3 on this host")

    # ---- W the build and the skill gate
    with tempfile.TemporaryDirectory(prefix="bonsai-card-allowlist-test-") as t:
        tmp = Path(t)
        why = T.custody_ready(tmp)
        if why:
            print(f"SKIP  test_card_allowlist.py's builds: {why}; the builds were not checked (skipped, not passed)")
        else:
            if not P.is_release(T.CORE):
                own = tmp / "leave-out-own.txt"
                own.write_text(Path(os.path.relpath(HERE / "test_package.py", T.CORE)).as_posix() + "\n", encoding="utf-8")
                T.LEAVE = ("--leave-out", str(own))
            base = T.plant(tmp)

            def garden(n: str, card: str, extra: dict | None = None) -> Path:
                g = X.fresh(base, tmp / n)
                X.to_text(g)
                X.plant_file(g, CARD_PATH, card)
                for rel, text in (extra or {}).items():
                    X.plant_file(g, rel, text)
                return g

            g = garden("w0", REAL_CARD)
            X.text_list(g, "card-w.json", repo=OWN)
            rc, out = T.build(g, "card-w.json")
            z = g / "out" / "fixkin.zip"
            expect("W0 the real card builds, gates PASS", rc == 0 and "gates PASS" in out, out[-400:])
            pkg = T.extract(z, tmp / "w0x") if z.is_file() else tmp / "w0-missing"
            expect(
                "W0 the card in the package is the body's own, byte for byte (the builder does not touch it, its seal stands)",
                pkg.is_dir() and (pkg / CARD_PATH).read_bytes() == REAL_CARD.encode("utf-8") and (pkg / "assets" / ".greeting.html.bonsaisig").is_file(),
                "the card differs or its seal is gone",
            )
            reps = [n for n in ("h2 ", "h4 ", "j1 ", "j2 ", "l1 ", "l6 ", "l7 ", "l10 ", "b1 ", "b10 ", "s1 ", "s4 ", "s5 ", "s6 ", "s18", "a1 ", "c1 ", "c5 ")]
            for pref in reps:
                name, card, _ = next(p for p in PROBES if p[0].startswith(pref))
                g = garden("w-" + pref.strip(), card)
                X.text_list(g, "card-w.json", repo=OWN)
                rc, out = T.build(g, "card-w.json")
                expect(f"W1 {name}: the build refuses, naming the card and the allowlist, and ships no zip", rc != 0 and "greeting.html" in out and "allowlist" in out and not (g / "out" / "fixkin.zip").is_file(), out[-300:])
            g = garden("w2", REAL_CARD, {"references/heritage.html": '<h1>x</h1><a href="&#106;avascript:alert(1)">x</a>'})
            X.text_list(g, "card-w.json", repo=OWN)
            rc, out = T.build(g, "card-w.json")
            expect("W2 another html of the package with a hidden javascript: link: the build refuses, naming it", rc != 0 and "heritage.html" in out and "javascript" in out, out[-300:])
            # W4 the entry's own repository (Mori-shin's should): the build holds the face to it
            for label, card, entry, why_part in (
                ("no `repo` named, the real card links its face", REAL_CARD, {}, "`repo`"),
                ("another repo's face (`octocat/Hello-World` named)", REAL_CARD, {"repo": "octocat/Hello-World"}, "pinned jsDelivr address"),
                ("the face of another org at the entry's repo name", swap(FACE, FACE.replace("bon-sai-garden/", "octocat/")), {"repo": OWN}, "pinned jsDelivr address"),
                ("a `repo` that is not <org>/<repo> (a path)", REAL_CARD, {"repo": "a/b/c"}, "`repo`"),
                ("a `repo` that climbs", REAL_CARD, {"repo": "../x"}, "`repo`"),
                ("a `repo` that is a list", REAL_CARD, {"repo": ["bon-sai-garden/x"]}, "`repo`"),
            ):
                g = garden("w4-" + str(abs(hash(label)) % 10**6), card)
                X.text_list(g, "card-w.json", **entry)
                rc, out = T.build(g, "card-w.json")
                expect(f"W4 {label}: the build refuses, {why_part} named, no zip", rc != 0 and why_part in out and not (g / "out" / "fixkin.zip").is_file(), out[-300:])
            g = X.fresh(base, tmp / "w4-coded")
            X.text_list(g, "card-w.json", repo=OWN, code=None, **{"key-url": None})
            rc, out = T.build(g, "card-w.json")
            expect("W4 `repo` on a coded body: refused (the setting is a text-only package's)", rc != 0 and "text-only" in out and not (g / "out" / "fixkin.zip").is_file(), out[-300:])
            if pkg.is_dir():
                gate = [sys.executable, str(T.SKILL_GATE), "--packaged"]
                for pref in ("h2 ", "j1 ", "l1 ", "s5 "):
                    name, card, _ = next(p for p in PROBES if p[0].startswith(pref))
                    c = X.copy_pkg(pkg, tmp / ("w3-" + pref.strip()))
                    (c / CARD_PATH).write_text(card, "utf-8")
                    rcg, og = T.run([*gate, str(c), "--keys", "garden", "--garden", str(g)])
                    expect(f"W3 {name}, planted in the packaged card: the skill gate refuses at P3, naming the card, before it reads the manifest", rcg != 0 and "P3" in og and "greeting.html" in og and "allowlist" in og and "P4" not in og, og[-300:])
                rcg, og = T.run([*gate, str(pkg), "--keys", "garden", "--garden", str(g)])
                expect("W3 control: the skill gate passes the package with the real card", rcg == 0 and "FAIL" not in og, og[-300:])

            # ---- M each guard watched to fail
            src = Path(P.__file__)

            def mut(name: str, *pairs: tuple[str, str]) -> Path:
                dst = HERE / f".mutant-card-{name}-{os.getpid()}.py"
                cur = src
                for old, new in pairs:
                    cur = T.mutant(cur, dst, old, new)
                return dst

            made: list[Path] = []

            def ships(name: str, cards: list[str], *pairs: tuple[str, str], refused: list[str] | None = None) -> None:
                try:
                    mp = mut(name, *pairs)
                except AssertionError as e:
                    expect(f"M {name}: the anchor is found", False, str(e))
                    return
                made.append(mp)
                m = load(mp)
                if not hasattr(m, "card_findings"):
                    expect(f"M {name}: the builder has a card_findings to mutate", False, "no card_findings")
                    return
                for c in cards:
                    expect(f"M {name}: with the guard removed the card ships (so the guard is what refused it)", m.card_findings(c) == [], " | ".join(m.card_findings(c))[:200])
                for c in refused or []:
                    expect(f"M {name}: ... and a card the OTHER guard holds is still refused", bool(m.card_findings(c)), "shipped")

            def probe(prefix: str) -> str:
                return next(p[1] for p in PROBES if p[0].startswith(prefix))

            try:
                ATTR = ('            elif not (name in CARD_ATTRS or (tag == "a" and name == "href") or (tag == "img" and name == "src")):\n', "            elif False:\n")
                HAND = ('            if name.startswith("on"):\n', "            if False:\n")
                TAGS = ('        if tag not in CARD_TAGS:\n            self.bad.append(f"the tag <{tag}>")\n            return\n', "        if False:\n            return\n")
                ENDT = ('        if tag not in CARD_TAGS:\n            self.bad.append(f"the end tag </{tag}>")\n', "        if False:\n            pass\n")
                FORM = ("        if not CARD_START_TAG.fullmatch(raw):\n", "        if False:\n")
                HREF = ('                if re.search(r"[\\x00-\\x20\\x7f\\\\]", value) or not value.startswith(CARD_VERIFY):', "                if False:")
                SRC = ("                if self.face.fullmatch(value):\n", "                if True:\n")
                ONE = ("    if len(p.loads) > 1:\n", "    if False:\n")
                FUNC = ("        if m.group(1).lower() not in CARD_CSS_FUNCS:\n", "        if False:\n")
                BSL = ('    if "\\\\" in rest:\n', "    if False:\n")
                ATR = ('        if m.group(1).lower() != "media":\n', "        if False:\n")
                URL = ("        if face.fullmatch(addr):\n", "        if True:\n")
                STRAY = ('        elif "<" in data:\n', "        elif False:\n")
                COMM = ('        self.bad.append("an HTML comment")', "        pass")
                # the attribute allowlist and the handler check hold each other: each alone, then both
                ships("attr-allowlist", [probe("l5b "), probe("l8b "), probe("b1 ")], ATTR, refused=[probe("h4 ")])
                ships("handler-check", [], HAND, refused=[probe("h4 "), probe("h2 ")])
                ships("handler-and-attr", [probe("h4 "), probe("h2 "), probe("h5 ")], HAND, ATTR)
                ships("tag-allowlist", [probe("c12 ")], TAGS, G2, G3)
                ships("tag-allowlist-alone", [], TAGS, refused=[probe("c12 ")])
                ships("end-tag-check", [probe("c10 ")], ENDT, G2, G3)
                ships("end-tag-check-alone", [], ENDT, refused=[probe("c10 ")])
                ships("plain-form", [probe("c6 "), probe("c7 "), probe("c8 ")], FORM, G2, G3)
                ships("plain-form-alone", [], FORM, refused=[probe("c6 "), probe("c7 ")])
                ships("href-check", [probe("a1 "), probe("j1 "), probe("j2 "), probe("j9 "), probe("a6 ")], HREF)
                ships("img-src-check", [probe("s20")], SRC, ONE)
                ships("img-src-check-alone", [], SRC, refused=[probe("s20")])
                ships("one-load", [probe("s18"), probe("s19")], ONE)
                ships("css-functions", [probe("l6 "), probe("l6c"), probe("l6d"), probe("l6e"), probe("b18"), probe("b19")], FUNC)
                ships("css-backslash", [probe("l10 "), probe("l10c")], BSL, refused=[probe("l10b")])
                ships("css-at-rule", [probe("l10b").replace("@\\69mport", "@import"), probe("b16")], ATR, refused=[probe("b15")])
                ships("css-url", [probe("b11"), probe("b12"), probe("b14")], URL, ONE)
                ships("css-url-alone", [], URL, refused=[probe("b14")])
                ships("stray-lt", [probe("c5b ")], STRAY, G2, G3)
                ships("stray-lt-alone", [], STRAY, refused=[probe("c5b ")])
                UNCL = ('    if card.rfind("<") > card.rfind(">"):', "    if False:")
                ships("unclosed-tag", [probe("c5 ")], UNCL, G2, G3, STRAY)  # 3.9's parser hands a dangling tag to the stray-`<` guard
                ships("unclosed-tag-alone", [], UNCL, refused=[probe("c5 ")])
                ships("comments", [probe("c1 ")], COMM, G2, G3)
                ships("comments-alone", [], COMM, refused=[probe("c1 ")])
                # the face's pin, one clause at a time
                ships("pin-commit", [probe("s5 "), probe("s6 "), probe("s7 "), probe("s13"), probe("s14")], ("@[0-9a-f]{40}", "@[^/]+"))
                ships("pin-host", [probe("s9 "), probe("s17")], ("https://cdn\\.jsdelivr\\.net/gh/", "https://[^/]+/gh/"))
                ships("pin-suffix", [probe("s16")], ("\\.(?:png|jpe?g|webp|gif)", "\\.[a-z]+"))
                ships("pin-path", [probe("s12")], (r'r"/(?:[A-Za-z0-9_-][A-Za-z0-9._-]*/)*', r'r"/(?:[A-Za-z0-9._-]+/)*'))
                ships("pin-scheme", [probe("s8 ")], ("r\"https://cdn\\.jsdelivr", "r\"https?://cdn\\.jsdelivr"))
                # code_findings' wiring, and the generic markup scan, each alone and then both
                for name, pairs, bodies in (
                    ("card-wiring", [("        if not why and rel == CARD:", "        if False:")], None),
                ):
                    try:
                        mp = mut(name, *pairs)
                    except AssertionError as e:
                        expect(f"M {name}: the anchor is found", False, str(e))
                        continue
                    made.append(mp)
                    m = load(mp)
                    with tempfile.TemporaryDirectory(prefix="bonsai-card-") as d:
                        (Path(d) / "assets").mkdir()
                        (Path(d) / CARD_PATH).write_text(probe("s5 "), "utf-8")
                        expect("M card-wiring: code_findings no longer calls card_findings: a card whose face is at a short hash ships", m.code_findings(Path(d)) == [], str(m.code_findings(Path(d))))
                blunt = ('    if re.search(r"<[^>]*[\\s\\"\'/]on[a-z]+\\s*=", text, re.I | re.S):\n', "    if False:\n")
                parsed = ("        m.feed(text)\n", "        pass\n")
                strip = ('            v = re.sub(r"[\\x00-\\x20\\x7f]+", "", value or "").lower()', '            v = (value or "").lower()')
                for name, pairs, body, want in (
                    ("markup-blunt-scan", [blunt], '<img src=x onerror=alert(1)>', "refused"),
                    ("markup-parser", [parsed], '<a href="&#106;avascript:alert(1)">x</a>', "ships"),
                    ("markup-blunt-and-parser", [blunt, parsed], '<img src=x onerror=alert(1)>', "ships"),
                    ("markup-whitespace-strip", [strip], '<a href="java\tscript:alert(1)">x</a>', "ships"),
                ):
                    try:
                        mp = mut(name, *pairs)
                    except AssertionError as e:
                        expect(f"M {name}: the anchor is found", False, str(e))
                        continue
                    made.append(mp)
                    m = load(mp)
                    if not hasattr(m, "markup_findings"):
                        expect(f"M {name}: the builder has a markup_findings to mutate", False, "no markup_findings")
                        continue
                    r = m.markup_findings(body.encode())
                    expect(f"M {name}: {'the other scan still refuses it' if want == 'refused' else 'with the guard removed it ships'}", (r is not None) == (want == "refused"), str(r))
            finally:
                for mp in made:
                    mp.unlink(missing_ok=True)

    fails = [r for r in T.RESULTS if not r[1]]
    print(f"\n{len(T.RESULTS) - len(fails)} of {len(T.RESULTS)} expectations hold")
    return 1 if fails else T.NOT_RUN if why else 0  # the builds were not checked: not a pass


if __name__ == "__main__":
    sys.exit(main())
