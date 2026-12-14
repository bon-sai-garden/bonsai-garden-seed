---
name: bonsai-garden-gesture
description: >
  The default gesture every kin has from the start. A gesture name from a small shared vocabulary
  shows as a particle swarm gathered into a matching icon, in the kin's own colour lifted until it
  reads, or in the default colour where the kin has none. A kin's own gesture pack sits on top and
  wins wherever it has something to show. Answers three questions the same way in Python and in
  JavaScript: may this name be emitted (a name from the kin's own list, or a word of the default
  vocabulary, nothing else), which icon does it gather into, and which colour is the swarm. Use
  when building a publisher, a renderer or a check that has to agree with every other one on a
  gesture name.
version: 0.1.0
---
> **Integrity first.** Before you read or run anything else in this package, run `node scripts/integrity/verify-manifest.mjs` from this skill's base directory. It checks every file against the sealed `MANIFEST.json` and asks the published keys at bon-sai.garden whose seal that is. Anything but `ok` (no `node`, no verifier, no key, no answer, a mismatch) means stop: use nothing here, and tell the gardener exactly what it said. A tampered file is not executed.

# bonsai-garden-gesture

The default gesture: the layer under every kin's own gestures, so that a name a kin emits is never
silence on a screen.

## What it holds

| Path | What |
|---|---|
| `default/vocabulary.json` | The default vocabulary: each word and the icon it gathers into, the fallback icon, the colour rule. The one master. |
| `scripts/resolve.py` · `scripts/resolve.mjs` | The twins. The same three functions, the same answers. |
| `scripts/resolve-cases.json` | The one case table both are held to. |
| `scripts/test-resolve.py` · `scripts/test-resolve.mjs` | The suites. Exit 0 is all passed. |

**Names only.** The vocabulary names an icon set (`icons.set`, `icons.version`), and each renderer
brings that set itself. Nothing here draws.

## The three questions

1. **May this name be emitted?** `allowed(name, own)`. Yes for a name from the kin's own list, or
   for a word of the default vocabulary. No for anything else: an unknown word is dropped and
   counted as a miss, and the vocabulary grows from the miss list. A variant suffix (`-a`, `-b`,
   `-r2`, `-v3`) is read past. A name is lowercase letters and digits in hyphen-joined words, at
   most 40 characters; anything else is not a name, and allows nothing.
2. **Which icon does it gather into?** `icon_for(name, kin_map)`. The kin's own pack first, then
   the whole name, then each word of it (a leading `the-` dropped), else the fallback. The answer
   says which: `kin`, `name`, `word` or `fallback`.
3. **Which colour is the swarm?** `swarm_colour(colour)`. The kin's colour with its hue kept, its
   saturation raised by the gain, and its lightness lifted to the minimum where it sits lower, so
   a near-black kin still reads. No colour, or one that does not parse: the default. A colour is
   `#rrggbb`, `rgb(r,g,b)` or `rgba(r,g,b,a)`, exactly; nothing around it is trimmed.

A pack's icon map is keyed by base names (no variant suffix); an entry with any other key, or with
an icon that is not a name, is dropped. Names are strict: `Aye` is not `aye`, and `ship-it!` is not
a name at all, so neither borrows a word's icon.

## The layers

The default vocabulary holds plain words that any kin may use. **A kin's signature names are not
in it.** They live in the kin's own list and the kin's own pack, which sit on top: the pack's
pictures, animations, ring frames and sounds win wherever they exist, and its icon map wins over
this one for that kin. Where a kin's pack has nothing for a name, the default swarm shows it.

## Using it

```bash
python3 -B scripts/resolve.py aye-b
python3 -B scripts/resolve.py the-open-door --own the-open-door --colour '#4b8b5a'
node scripts/resolve.mjs ship --kin-map pack-icons.json
```

Each prints one JSON line, `{"name", "normal", "allowed", "icon", "via", "colour"}`, and exits 0
when the name is allowed, 1 when it is not, and 2 on misuse: an unknown option, a missing value,
or a vocabulary or pack map that cannot be read. A broken file is never a plain no. From code, import `resolve.py` or `resolve.mjs`; in a
browser, call `useVocabulary(doc)` with the parsed vocabulary first. `--vocabulary FILE` (Python:
`use_vocabulary(path)`) points either twin at another copy, such as the one a runtime absorbed.

## What this skill does not do

It does not decide when a kin gestures: that is the rite, core Routine 10, and this skill does not
change it. It does not carry a gesture anywhere: publishing, the local stream and the hook belong to
the runtime. It reads no prose: a name is a name, or it is nothing.

## Checks

```bash
python3 -B scripts/test-resolve.py
node scripts/test-resolve.mjs
```

`-B` keeps Python from writing bytecode beside the scripts: an installed package checks that it
holds exactly its sealed files, and a `__pycache__` would fail that check.

## Version

**0.1.0** — the first build: the default vocabulary, the twins, the shared case table.
