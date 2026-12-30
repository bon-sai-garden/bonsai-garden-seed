---
id: 01MAW4N5NHANCPVT8DGM7Z1FWZ
title: Where a verifier finds the ledger, the frozen set and a proof, and which source wins — key architecture v2
type: reference
tended-by: baisai
created: 2026-12-27
updated: 2026-12-28
status: draft
related: [01MAP8XV5HTR7SRE65G38XP23R]
---

# Where a verifier finds the ledger, the frozen set and a proof

**Status: draft 0.11.0, 28 Dec 2026.** The rules follow the trust machinist's rulings W1 to W37 of 27 and 28 December, who has also accepted the file names and the
layout. The site's addresses stay proposed until the site's keeper confirms them. Nothing here is served or built yet. The format is
`key-ledger-format.md`, and this page changes no verdict in it.

**The rule in one line:** where a document came from gives it no trust. Every document passes the format's own checks, and the source only
decides the order of asking.

## The certificate and the ledger

They travel as one **pair**, always from the same source. The verifier takes the sources in this order and **holds** one pair at a time:

| # | Source | Notes |
|---|---|---|
| 1 | **Kept:** the pair this verifier accepted last | one file per garden, outside every package |
| 2 | **Bundled:** the pair in its release or package | |
| 3 | **The garden's own copy** | only for a tool that runs in a garden, and only in a root whose `garden.json` opens as a file (W13, below) |
| 4 | **The site** | only for a tool that asks the site today; once per run, and every 24 hours at the latest in a program that keeps running |

**The kept pair** is held if its shape and its own signatures hold. Today's pins and dates are not asked for that, so it still counts
after it has run out and after a new root.

**Every other pair** is first judged alone, with today's pins and clock. If it fails, that source has said nothing: the tool reports it beside
the verdict and goes on. If it passes, it is compared with the pair held:

| The new pair is | When | What happens |
|---|---|---|
| **newer** | the format accepts it with the held pair as `seen` | it is held from now on |
| **the same** | same hashes | nothing |
| **older** | the format would accept the held pair after it, the held pair's own pin and dates left aside | passed over; no fault |
| **in contradiction** | neither may follow the other, for example two ledgers with one number | **stop:** `ledger-refused` with the format's reason, naming both sources, both numbers and both hashes |

**Whole pairs are compared with each other first,** the kept one included. Only then is a certificate that lies somewhere alone held against the
pair that is left (ruling W20). So a contradiction between two pairs is what the person hears about.

At the end the pair held is judged in full, with today's pins and clock, and the verdict rests on it. If it has run out and nothing newer was
found, that is `lapsed`.

- **"Newer" is never a date, a file time or the number alone.** After a stolen person key, the honest repaired ledger can have a lower
  number than the thief's (S113).
- **A source with a certificate and no ledger:** the certificate is judged with the held ledger, and a newer one is never ignored (S145).
  A ledger without its certificate says nothing. Named by hand, it is `no-certificate` (S148).
  - **An older certificate alone can contradict the pair held** (ruling W25): the held certificate may name another one before it. So it is tested in
    both directions, as whole pairs are.
- **A pair named by hand** (a flag) takes the place of sources 3 and 4. If it is refused, that is the verdict, also when it is only older.
  The vectors describe this case. The order (rulings W20 and W25):
  1. It is judged alone and with the held pair as `seen`. One that is bad in itself keeps its own reason.
  2. **A good certificate that lies alone and contradicts the whole pair held stops the check,** also beside a good pair named by hand: the
     contradiction's reason, with both sources named. Which of the two is right, a third pair does not settle. One that is only older is no
     contradiction.
  3. It is judged against each certificate that lies alone.
  - **A certificate alone named by hand** has no pair to be bad in itself. So step 2 comes first, also when that certificate is older.
- **No pair from any source:** what counts is a fact built into the program: **this release ships a pair.**
  - With that fact: the check stops with `no-ledger`. A program that lost its ledger does not go back to the old keys.
  - Without it: today's path, with or without a root pin, also with a `root` in the gardener's pin file. A root pin alone closes nothing: it ships
    weeks before the first ledger exists.
  - The fact is there and the shipped pair is missing, but another source has a good one: reported, and the run goes on.
  - The builder refuses a release in which the fact and the package disagree, either way.
  - Once a pair is held, a site that has none changes nothing.
- **A bad pair, no good one from any source, and none held: refused,** with that pair's reason. Today's path is open only when no source has any pair.
  Otherwise whoever damages the ledger brings the old keys back.
  - With several bad pairs, the first in the order of sources gives the reason, and the others are reported.
  - A damaged kept file with nothing good behind it is refused too: it shows that a ledger was once accepted here.
  - A ledger alone counts as a pair that is there, and is bad: `no-certificate` (ruling R21).
  - **A certificate alone is there too, and is no bad pair** (ruling W21). Beside bad pairs the first of them gives the word. `ledger-missing` is said
    only when no source has a ledger at all.
  - Two certificates alone that contradict each other stop the check, with both sources named.
  - The site has a pair only when it sends both documents and both have their shape. An error page or no answer is still "said nothing".
  - What this cannot see: whoever deletes the pair, instead of damaging it, still gets today's path in a program whose release ships none.
- **Once a pair is held, a seal in the old v1 form is refused,** whatever the seal policy says.
- **`root-pin-conflict` stops everything,** as in the format.
- **The pair shipped with a release for its counter-sign** is used for that alone and is never held.

### A root without its `garden.json`

**A root whose `garden.json` does not open as a file has no own copy** (rulings W13 and W24): it is missing, a folder, or a link to itself or to
nothing. That holds wherever a program decides whether a root has one. The answer never changes by it, and the tool says a note:

| What is there | The note |
|---|---|
| a pair was found elsewhere | is said |
| nothing was found elsewhere, and a certificate or a ledger lies in that root's `key-ledger/` | is said. The tool looks whether a file is there, and does not read it |
| neither | none |

### The kept file

`~/.bonsai-garden/accepted/<garden-id>.json` holds `{ certificate, ledger }`, both whole.

- **Only a pair that passed every check, with the real clock and the real pins, is kept.** Never one named by hand, from a test, of the fixture
  garden, or shipped for a counter-sign.
- **The name is built only from a garden id that is a ULID.** The format allows any text there. With any other id nothing is kept.
- **It is written whole, under a lock.** The program reads the file again before it writes, and replaces it only with a newer pair.
- **A missing file is normal. A damaged one is reported,** and the verifier goes on from the bundle. With nothing
  good behind it, that is a refusal, as above.
- **A verifier never writes over a damaged file.** It may have held a newer pair than the package has, and it is the evidence. Every run reports it,
  with its full path, and says that nothing is kept here, so this check cannot tell an older ledger from the newest. The note says to **move the
  file aside, not to delete it,** once the number of the package's ledger was compared with the published one. The next run then writes a good pair.
- **A kept pair in a later format version stops the check,** with a named error that every caller treats as a refusal. That is so only when
  the format line of the certificate or the ledger is one of our two names with a higher whole number. Anything else that cannot be read is a
  damaged file. The older program never writes over that file. What the tool says is under *What a stop may say*, below.
- **From the release or the garden's own copy** a pair in a later version is a bad pair, not a missing one. While there is a good pair elsewhere, or
  one is held, it is reported and the verifier goes on. With none it is **refused:** the tool stops with the same named error and names the file.
  Otherwise raising the number in a format line would bring the old keys back.
- **From the site** a pair in a later version is no pair, because it does not have our shape.
- **What it cannot do:** any program of the same user can delete it or put an older genuine one back. The verifier then starts from the bundle,
  as on a first run.
- **Programs of different ages share it.** What that means after a new root is the next section.

### A kept pair under another root

Two questions, one after the other, and a root is asked about only in the second:

1. **What is compared?** The kept pair is always `seen`, whatever root it is under. No pin is asked.
2. **What may the verdict rest on?** Only a pair whose root this program pins today. That is asked of the pair held at the end.

| This program pins | Kept pair is under | What happens |
|---|---|---|
| the new root | the old root | The old pair is `seen`. The new pair, once found and accepted after it, is newer and is held: **goes on**. If no source has it, the old pair is still held at the end: **stops**, `root-not-pinned` |
| the new root | the new root | The usual case. A bundled pair under the old root says nothing: **goes on** |
| the old root | the old root | A pair under the new root, met in another source, says nothing and is reported: **goes on**, until its own pair runs out |
| the old root | the new root | The bundled old pair is older and is passed over. The kept one is held at the end: **stops**, `root-not-pinned` |
| one root in one pin, another root in another: release, pin file or site | either | `root-pin-conflict` **stops** everything |

- **So an older program stops only when a newer one on the same machine has already accepted the new root.** Its own old pair could otherwise
  vouch for a root that has been replaced, perhaps because it was stolen.
- **Why the last source is treated otherwise in the third row:** a pair under a root this program does not pin could be anyone's. The kept one
  was accepted by a program that did pin its root.
- **If the kept pair is a thief's, with a higher number,** the new root does not always pass over it. All other ways stop:
  - its **certificate** has the higher number: a release that pins the new root passes over it. A new root known only from the site does not
    (G13), and the program stops with `root-not-pinned`;
  - its **ledger** has the higher number: only a new person key passes over it (*The repair*, in the format). Without one it is a contradiction, also
    under a release that pins the new root. So after a stolen person key, the new root's certificate brings a new person key too.
- **An older program never writes over a newer kept pair.** It keeps only what it has accepted as newer.

### What a stop may say

When a kept pair stops the check, by its root or by a later format version, the program cannot know why. Any program of the same user could have
put a pair there that is consistent with itself, under a root of its own. So the tool names the file and both possibilities:

- this program is older than the garden's keys and must be updated; or
- the kept file is not genuine.

### The words for a stop

Where a source stops the check, every verifier says the same word. This is the whole list. None of them is a verdict of the format, and every caller
refuses on each.

| Word | When |
|---|---|
| `ledger-too-new` | a pair in a later format version: the kept one and one named by hand always, any other when no good pair is found |
| `ledger-damaged` | a file is there and gives no document to judge, and no good pair is found: a certificate or ledger that cannot be opened, or a kept file damaged in any way |
| `ledger-missing` | a good certificate, and no ledger from any source, not even a bad one (rulings R17 and W21) |
| `no-ledger` | this release ships a pair, and no source has any |
| `pin-file` | the gardener's pin file cannot be read, or its `root` cannot be used |
| `no-outside-pin` | a package checks itself, and only its own pin names the root |
| `no-ledger-reader` | a ledger or a root pin is here, and the program part that reads them is not |

What the format can judge keeps the format's word: `ledger-refused` with its reason. `root-pin-conflict` is such a reason, also when the pin file and the
built-in pin differ. The kept file is the exception: it is the program's own, and no document of the format.

**When there are several,** the first of these counts:

1. No pair from any source and none named by hand: `no-ledger` if this release ships one, otherwise today's path. The pin file is not asked for a root then.
2. `pin-file`, then `root-pin-conflict`. The pins are compared before any pair is judged.
3. A pair named by hand in a later format version: `ledger-too-new`. No older pair from another source stands in for it.
4. A kept pair in a later format version.
5. Two good pairs in contradiction, then a certificate alone that contradicts the pair held.
6. Only bad pairs: the first in the order of sources, the kept one before all others.

The sentence beside the word may differ between two programs. The word and the reason may not.

### The gardener's pin file

`~/.bonsai-garden/pins/<garden-id>.json` holds `{ garden, pins: { <slug>: <fingerprint> } }` today. It gets one more field, `root`: the garden
root's fingerprint, 32 lower-case hex digits. Today's reader ignores a field it does not know.

- **It counts as a release pin,** because it comes from the gardener's own hand. So it also carries a later epoch. The verdict says
  `pin: "release"`, and the tool says beside it that the root came from the pin file.
- **Every pin that is there takes part:** the release's, the pin file's and the site's. If any two name different roots, it is
  `root-pin-conflict`.
- **The reader checks that `garden` in the file is this garden.** Today's reader does not.
- **A file without `root`** gives no pin for the root, and its other pins go on working. **A `root` in a wrong form stops the check:** it is not
  treated as missing.
- **No program writes `root` from something it was sent.** It is set in the gardener's own step, and changed on the day of a new root.

### A package that checks itself

Its own pin is not enough. Without a pin from outside that names the same root, there is no `ok`.

- The outside pin is the gardener's pin file or the site's pin.
- The package's pin still takes part. If the two name different roots, it is `root-pin-conflict`. If they agree, the format gets both.
- **What this check is worth:** it finds damage and a clumsy exchange. Whoever can change the whole package can change the verifier in
  it too. Only a verifier from somewhere else finds that.

## Another garden, a named pot and a package's own list

**A ledger speaks only for its own garden, unless it lists the seal's key.** This holds for a pot named by hand, for a package's own list of keys, and on a
garden's own path. On that last one there is no second check: for its own garden the ledger alone gives the key.

| The garden named there | What is asked |
|---|---|
| is the ledger's | the ledger first, then today's check with the gardener's pin. **Both must say yes** |
| is not said, or not clearly | the same |
| is another one, and the ledger lists the seal's key, in any status | the ledger. A garden's name is only a claim, and nobody gets round our ledger with one of our old keys by claiming another |
| is another one, and the ledger does not list the key | nothing of ours. **A pair of that garden, kept or its own,** is asked under the root pinned for that garden. With no such pin it is refused, `no-root-pin`; if the pin names another root, `root-not-pinned`. It never falls back to today's check. **No pair of that garden, neither kept nor its own, nor in the garden that runs here (below):** today's check, unchanged |

- **How a garden is named:** a pot, or a garden's root, by `garden` in its `garden.json`, or by the pair beside it (below); a key list by its `garden.id`; a vouch, which has no id, by its root's
  fingerprint, compared with the root in the certificate.
- **With `$BONSAI_KEY_HOME` set,** it is the garden in the `garden.json` of `$BONSAI_GARDEN`, the root whose roster is used. Without a `garden.json` there, our
  ledger is asked. The key home itself names no garden. This is in before a release ships a pair.
- **The listing is read before the ledger's signatures are checked.** That is safe, because being listed only makes the check stricter. A ledger that
  cannot be read at all is refused.
- **When the ledger says yes and the pot or the list holds another key for that kin,** the word stays `bad-signature`, and the reason says that the two
  disagree. Otherwise a good old seal reads like a forgery.
- **`retired` is refused in a pot.**
- **The table takes it that our own ledger is in order.** What it can say when it is not is the next section.

**Which programs follow which part:** all of this holds for Node and Python, but for the two parts on a vouch and on a package's own list, which hold for
Node alone. Python reads neither. Swift looks for no files.

### What our own ledger can say about another garden's key

A seal belongs to another garden's folder, and what we hold of our own is not in order (ruling W31). **A ledger of ours that has run out still says whose
keys it lists. Every other stop of ours says nothing, and stops:**

| Ours | A key that ours lists | A key that ours does not list |
|---|---|---|
| has run out, kept or bundled | `lapsed` | as with a valid one: the last two rows of the table above |
| contradicts itself: two documents, each truly signed | the contradiction | the contradiction as well |
| is refused, damaged or in a later format, and no good one is held | its word | its word |

- **Why one that has run out is different:** its signatures hold, and it can be read. Otherwise no kin of a planted garden could wake once an old
  release's ledger has run out.
- **Why a contradiction stops every key:** nobody can say then which of the two is ours, or what a third one lists. It never happens by itself.
- **With our release pin, a folder whose `garden.json` names another garden cannot stop the check for us,** also not for a pot that names our garden or
  none. Without that pin the stop stays.
- **But a good pair of ours counts wherever it lies.** With our release pin, a pair in the running garden's folder or in a root that is good under it is
  compared with what we hold, whatever `garden.json` says there. Only its stop is lifted. Otherwise a newer ledger that revokes a key would be passed over.
- **What counts as ours** is under *Whose a folder is*, below, and unchanged by this.
- **The first sentence is meant to the letter** (ruling W32): whatever stops our own ledger, except that it has run out, stops the check for every key. Also
  our certificate alone, bundled or in our own folder: `ledger-missing`. A pair of ours that no pin stands behind: `no-root-pin`. And a truly signed document
  of ours that contradicts ours, whatever garden the folder names in which it lies.
- **A certificate alone in the running garden's folder,** without a release pin and with nothing of ours bundled, stops the check like a ledger alone there:
  `ledger-missing` (ruling W35). Whoever takes `ledger.json` out of the folder must not turn a no into a yes. A damaged ledger beside the certificate is not a
  missing one: that is a bad pair.
- **What the folder asked about says of itself takes nothing away from ours** (ruling W33). For a pot whose `garden.json` has no id, or an odd one, the running
  garden's documents are asked as for a pot that names another garden, with our release pin and without. Whoever makes the pot writes its `garden.json`.
- **Which keys are ours, the newest good pair says** (ruling W34). A key that only an older ledger or certificate of ours lists is not ours by that: in another
  garden's folder it gets today's check, also where that older one is kept and the newest is this program's own. Where no good pair is held and the stop is one that has run out, a key that any readable pair of ours lists is ours.
- **A pair that cannot be read at all, in a pot that names no garden,** does not outweigh a good pair of ours: the good one is used, and the damaged one gets
  its note (ruling W36). With no good pair of ours it refuses.
- **A kept pair that no pin stands behind lifts no stop** of the running garden's folder: half a pair there, a damaged one, or a whole one that lists the key
  (ruling W37). A whole pair there that lists other keys and a kept one, neither with a pin, stop nothing for another garden's key.

### A copy of the garden that runs here

The **running garden** is the one the tool finds without being told, with a `garden.json` that opens as a file. A named pot or a root may be a copy of
it, without its ledger or with an older one. **Then the running garden's own folder is asked too, and the newest pair counts** (ruling W26). Taking a
folder away must not turn a no into a yes.

| The copy holds | What counts |
|---|---|
| no pair | the running garden's pair |
| an older pair | the running garden's pair |
| the same pair, or a newer one | that pair |
| another pair with the same number | nothing: `ledger-refused`, both folders named |

- **The order:** kept under that garden's id, bundled where the garden is ours, the copy's own pair, the running garden's own pair. All are compared as
  any sources are.
- **The pin** is the one for that garden. Without one: `no-root-pin`. It never falls back.
- **It holds for our own garden too,** for a named pot, for a root, and for the root whose roster is used. If both are one folder, it is asked once.
- **A copy of another garden,** beside a running garden that is not it: as in the table above. The running garden's pair says nothing there, unless it lists
  the key.
- **What this cannot see:** a machine that never had that garden's ledger, a copy that changes the garden's name, and a tool that runs from a root without a
  `garden.json`. There only a kept or a bundled pair helps.

### Whose a folder is

| The folder | Is of the garden |
|---|---|
| the running garden's | in its `garden.json`, **or** in the pair beside it: either is enough (ruling W27) |
| the copy | in its `garden.json`. Where that names none, in the pair beside it (ruling W28) |
| a vouch's | whose pair lists the vouch's root as a `garden-root` (ruling W19). One document is enough to say so (ruling W22) |

- **A `garden.json` names a garden only with a well-formed id.** A word, a number, an empty text or an id in small letters names none.
- **A pair answers for its own garden only** (ruling W29). Where the garden is named, every pair is asked as that garden's, under its pin. A pair of another
  garden is refused there and never believed.
- **A running folder that contradicts itself,** with one garden in `garden.json` and a pair of another, answers under no name but the pair's own.
- **Under our release pin a running folder whose `garden.json` names our garden is ours,** whatever pair lies there. A bad pair, or another garden's, stops the
  check as our own copy's would. A good pair of ours, bundled or kept, still goes before it, and then the folder's pair gets a note. Without a release pin
  it gets the note as well, where a good pair of the named garden answers.
- **For a vouch the root decides,** also where the folder's `garden.json` names our garden: with our pair held, the folder's pair is asked under her pin.
  With our pin alone the check is refused.

### A program that does not know its own garden

Without a release pin, and with nothing of ours held, a program cannot tell whether the running folder is ours (ruling W19). Its pair is then treated as
one that may be:

| The folder's pair | The answer for another garden |
|---|---|
| lists the seal's key, in any status | refused, `no-root-pin` |
| is the named garden's own | refused, `no-root-pin` |
| neither, and both documents can be read | today's check: it would not be asked if it were ours, and it is not theirs |
| cannot be read, or is in a later format | refused, with its own word |

**A damaged kept file of the folder's garden,** or one in a later format, stops the check then as well, with its own word (ruling W23). A good kept pair that
does not list the key changes nothing. All this ends when a release carries our pin.

### A vouch

A vouch names its garden by a root, here R. **If this machine has kept a pair of that garden, the pair is asked, and then today's check. Both must say yes**
(ruling W19).

- **A kept pair is that garden's when it lists R as a `garden-root`,** in the certificate or in the ledger, in any status. The listing is read before the
  signatures.
- **A kept file that cannot be read, or is in a later format, stops the check** with its word and its path: it cannot say which roots it lists.
- **If two kept pairs list R, each is asked,** and one no is enough.
- **Under which root:** `root` in the pin file named by the garden's id. If there is none, `root` in the vouch's own pin file, named by R. Neither:
  `no-root-pin`. Two files that name different roots are no conflict: one says which root the garden has now, the other which one signed the vouch.
- **Nothing is fetched for this.**

| The kin's key in that ledger | The answer |
|---|---|
| active | today's check goes on, with the gardener's pin for the kin |
| revoked | refused, `revoked` |
| retired | refused, as in a pot, also when a proof holds |
| not listed | refused, `unknown-signer` |
| the pair has run out | refused, `lapsed` |

- **That the kin has left that garden changes nothing here.** While they use its key, that garden leaves the key active.
- **The garden's own folder is asked as well, whether or not we hold a pair of ours:** for a vouch when its pair lists R, for a key list when it is the named
  garden's. An answer must not hang on a pair that has nothing to do with the question.
- **A pair in that folder that cannot be read,** or is in a later format, stops the check with its word and path. In three cases it is only named in a note: a
  kept pair lists R, and answers; a kept pair is there for the garden that the folder's `garden.json` names, and speaks for it; that `garden.json` names our
  own garden, and the search for our pair deals with it.
- **No kept pair and no folder of that garden, and ours does not list the key:** today's check, unchanged.

## A kin's startup, when the seal of the body reads `retired`

| The verdict | At startup |
|---|---|
| `retired`, `window` false, no `revoked-since` | goes on, with the sentence shown as an open debt |
| `retired`, `window` true | **stops**, for now |
| `retired`, and the seal is a custodian's, not the kin's own | stops |
| `retired` with `revoked-since`, and every other word but `ok` | stops |

- **`retired` is a word of its own, never `ok`.** Nothing that asks for `ok` may take it.
- **This waits for the gardener's yes.** Which answers let a kin go on is the gardener's list (`AGENTS.md`, *Integrity first*), and this adds one. It may be
  built on a branch, and lands only with that yes.
- **Why a marked body stops:** a body tells the kin what to do, and in the marked period somebody else could have signed one. "Read with care" is
  enough for a document, not for instructions that are followed.
- **Before the cutover** someone counts the marked bodies, because a kin with one cannot wake, and the files that still have only a v1 seal, because they
  all stop being accepted that day.

## The frozen set, a proof and a re-attestation

These are never newer or older. The ledger names the set by its hash, and a proof or a re-attestation belongs to one seal or statement. So the first
**good** one wins, in this order: beside the file, bundled, the garden's own copy, the site.

| Document | Good means |
|---|---|
| **set** | its hash is the one the ledger names, **and** its signatures hold: the hash does not cover them |
| **proof** | it is for this very leaf, and it walks to the set's root |
| **re-attestation** | it counts by the format's rules for this leaf |

- **One with another hash or for another leaf was not found,** and the next source is asked. With none left, the format's answer for a missing
  one applies.
- **One that cannot be read, or whose shape is wrong, was not found either:** the next source is asked, with none left the answer is
  `no-frozen-set`, `no-proof` or `needs-re-attestation`, and the tool names the file in a note.
- **One that is for the right thing and fails** counts only when no source has a good one.
- **One named by hand is judged as it is,** as in the vectors (S13, S14, S60), and there `frozen-set-malformed` and `proof-malformed` stay.

## Offline

No answer, a wrong page and an unsigned page are the same: the site has said nothing. The verifier goes on with the pair it holds, until that
pair's `expires`, at most 200 days. The tool reports the site as *not asked* or *no answer*.

**What this cannot see:** someone who blocks the site can hide a new revocation until then. So a tool that asked the site and got no good
pair shows the number and the `issued` date of the ledger it used, beside the verdict and outside the verdict object. The words are the
trust-keeper's.

## Names

One layout in every place. Each file is the document's canonical JSON:

| Document | Name |
|---|---|
| certificate | `certificate.json` |
| ledger | `ledger.json` |
| frozen set | `frozen/<set hash>.json` |
| proof | `proofs/<leaf name>.json` |
| re-attestation | `re-attestations/<leaf name>.json` |

**The leaf name** is the seal hash for a seal. For a statement it is `<statement hash>-<signer fingerprint>`, because two signers make two
leaves. All hashes are lower-case hex. One re-attestation can cover many leaves and is then stored under each name. A name is only for finding: the
document is judged by its content.

| Place | Where the layout begins |
|---|---|
| **inside a package** | `scripts/integrity/key-ledger/` |
| **the site** (proposed) | `https://bon-sai.garden/key-ledger/` |
| **a checkout of core** | `skills/bonsai-garden-sign/key-ledger/`, beside `seal-policy.json`: its bundled pair |
| **the garden's own copy** | `key-ledger/` beside the garden's `garden.json`. A root without that file has no own copy, and the tool says so |

**Beside a single file** `<name>`, next to its `.<name>.bonsaisig`: `.<name>.bonsaiproof`, `.<name>.bonsaiset` and
`.<name>.bonsaireattest`.

### Inside a package

- Every one of these files is listed in `MANIFEST.json`. One that is listed and missing stops the check, as any file does today.
- **The proof for the manifest's own seal cannot be in the package.** The manifest would have to list it, and it does not exist before the
  manifest is sealed. It comes from beside the package or from the site. The same goes for a re-attestation of that seal.
- **The root pin is not a file here.** The release's pin stays inside the verifier, as the format says.
- **A release that ships a pair ships that garden's pin too** (ruling W30): it names the pair's garden and a root that its certificate lists. The builder refuses
  a pair without it. A pin without a pair is allowed. Without the pin the program does not know which garden is ours, and could drop a newer pair of it.

### On the site

| Address, under `/key-ledger/` | Answers |
|---|---|
| `certificate.json`, `ledger.json` | the pair in force, of this site's own garden |
| `root-pin.json` | the site's signed root pin |
| `frozen/<set hash>.json` | that set |
| `proofs/<leaf name>.json` | that proof |
| `re-attestations/<leaf name>.json` | that re-attestation |

- **Sets, proofs and re-attestations are asked for by hash only,** never by a file's name or path. The site lists nothing. Every other address under
  `/key-ledger/` gets one and the same 404, whether the hash is unknown or badly written.
- **GET and HEAD only,** `application/json`, readable from any origin, cached for five minutes at most, as `/keys/` is today.
- **The pair is two requests,** so a verifier can meet the moment of a change. If the ledger names another certificate, it asks for both once
  more, past the cache. What it then gets is judged.
- **The site learns which hash was asked for.** So the site is the last source, and it is not asked when a nearer one had a good document.
- **No clash with today's routes** (the site's code, read on 27 Dec 2026): `/keys` and everything under `/keys/` belong to the public-key
  route, so the ledger does not go there. Nothing uses `/key-ledger/`.
- **Each verifier keeps the address in one constant,** until the site's keeper has confirmed it.

**No real pair goes into anything public** until the gardener has answered whether a public ledger may name every key holder. That
covers a public package as well as the site.

## What each verifier tests, watched to fail

The vectors hand over one pair at a time and cannot catch a wrong order. So each verifier has tests of its own for:

- a contradiction, with both sources named;
- a self-check with only the package's pin, with an agreeing outside pin, and with another one;
- a badly signed set beside the file and a good one in the package: the good one wins; the same for a re-attestation;
- a set, a proof and a re-attestation that cannot be read: beside a good one further on, the good one wins; alone, the answer for a missing one, with
  the file named;
- a kept pair under the old root, after a release with a new one, and an older program that meets a kept pair under a new root;
- a bad pair and no other: refused, not today's path; the same with a damaged kept file;
- a v1 seal once a pair is held: refused;
- a body whose seal reads `retired`, at startup: each row of that table;
- a kept pair in a later format version: a stop, and the file is left as it is; the same pair in the bundle beside a good one: reported, and passed
  over; in the bundle and nothing else anywhere: refused;
- no pair anywhere: with a pin and without the fact that this release ships one, today's path; with the fact, `no-ledger`; the fact and a good kept
  pair, goes on; and the builder's two refusals;
- a damaged kept file and a good package, two runs: both report it, and the file's bytes stay the same;
- another garden's pot, list and root, each with a good seal, beside our ledger; the same with a seal by one of our ended keys; one that names no garden;
- a pin file with `root`: agreeing, against the release's pin, against the site's, for another garden, without `root`, and with a badly written one;
- a kept pair that has run out, with an older bundled one that has not: `lapsed`;
- a pair named by hand is not kept, and a garden id such as `../x` writes nothing;
- two runs at once: the newer pair stays;
- a damaged source is reported, and the next one is used;
- each word for a stop, once; a damaged kept file beside a damaged bundled one: `ledger-damaged`, with the kept file's path; a damaged pin file and no pair: today's
  path; two pins that differ, beside a bad pair; a pair named by hand in a later version, beside a good kept one;
- a planted garden with `$BONSAI_KEY_HOME` and a good seal, beside our ledger; the same with one of our ended keys; a roster root without `garden.json`;
- **W12:** a release with our pin and no pair of ours, and a planted garden with its own ledger, as root and as pot: pinned, its own pair answers; not pinned,
  `no-root-pin`;
- **W13 and W24:** no `garden.json`, a link to itself, a link to nothing and a folder, each with a pair in `key-ledger/` and nothing else: today's answer and one
  note; the same without a pair: no note;
- **W20:** a kept pair under an old root, a certificate alone in the package, and a pair in the garden's folder that contradicts the kept one: the contradiction,
  both sources named;
- **W21:** a certificate alone in the package and a truncated ledger in the garden's folder: `ledger-refused`, `not-canonical`;
- **W25:** a kept pair under certificate 2, another certificate 2 alone in the package, and by hand a good pair under certificate 3, then 4: `seq-fork` both times;
  an unsigned pair by hand under certificate 3: its own reason; a certificate alone by hand, also an older one: `seq-fork`;
- **W25, in both directions:** a pair held whose certificate names another one before it, and that older certificate alone in another source: the contradiction,
  both sources named; the true older one alone: passed over;
- **W31,** for a pot and a root: every line of the table, for a key that ours lists and one that it does not; our number 1 bundled and number 2 in another
  garden's folder, the key revoked there: `revoked`; the same with our newer certificate alone: `certificate-mismatch`; a damaged pair there: our number 1
  counts; one that contradicts ours there, without a release pin: the stop stays;
- **W32,** for a listed key and another: our certificate alone, bundled and in our own folder; a contradiction in another garden's folder; a newer certificate
  alone there; a pair with no pin behind it: its word each time. A kept pair alone, with no pin and nothing bundled: it does not stop;
- **W33,** for a pot without an id and one with an odd one, the running folder naming ours, none and a third garden: number 2 there revokes the key: `revoked`;
  our newer certificate alone: `certificate-mismatch`; a contradiction: the contradiction; a damaged pair: number 1 counts. Without our release pin: number 2
  counts where the folder names ours or none, also over a damaged bundled pair, and in a third garden's folder it has no say;
- **W34,** both ledgers good, and only number 1 lists the key: today's check, on the first run too, with number 1 kept and number 2 bundled. Number 1 alone: ours. Number 2 lists it as revoked: `revoked`. Both run out: `lapsed`;
- **W35,** our root pinned by the gardener, nothing bundled, our certificate alone in a running folder that names ours, none and a third garden: a pot of
  another garden with a good pair, one without, and one that names a garden nobody knows: `ledger-missing`. The same with a newer certificate;
- **W26,** for a pot and a root, her root pinned and not, with a release pin of ours and without: a copy without a pair, with an older one, with another of the same
  number; the running garden a third one: today's check; our own garden and a copy with an older pair;
- **W27:** a running folder whose `garden.json` names no garden, or another, beside a pair of the named one: that pair is asked. One that names ours, beside a
  stranger's pair: our pin alone stops; with our pair held, and without a release pin, her pair's word and a note;
- **W28:** a copy whose `garden.json` has no id, a word, a number, an empty text, or an id in small letters, with an older pair, nothing kept and nothing being
  kept: `revoked`, from the running garden's pair;
- **W29,** no release pin, her root and a third garden's pinned: a copy that names her and holds the third pair, the running garden's own revokes the key:
  `revoked`; a running folder that names her and holds the third pair, the copy without one: refused; the third garden named: its own pair answers;
  a folder that names the third garden and holds her pair, a pot that names none and holds none: today's check, and with a bad pair of ours bundled, its word;
- a proof's **file** with `2.0` in it: it is read strictly (ruling R32), and no vector can show that.

**For Node alone, on a vouch or a package's own list:**

- **W19,** with and without a pair of ours: a vouch and a kept pair with the key active, revoked, retired and not listed; the root replaced since, with both pin
  files and with the vouch's alone (`root-not-pinned`); a damaged kept file of some garden; a kept pair of a third garden: today's check; a key list whose
  garden's folder holds a pair without a pin; each line of the table for a program that does not know its garden, and the three cases that are only a note;
- **W22,** with nothing of ours, our pin, and our pair: the folder holds that garden's newer certificate alone: `certificate-mismatch`; the kept one's own: `ok`;
- **W23:** a damaged kept file of the folder's garden: its word;
- **W27:** the folder's `garden.json` names our garden and its pair lists the vouch's root, our pair held: `revoked`, `ok`, or `no-root-pin`.

**For the builder of a release, W30:** a pair without its garden's pin, with another garden's, and with a root the certificate does not list: refused.

## What was tried

The rule for pairs, in a scratch copy of the test's verifier, over every pair in the vectors under three pins (the release's, the site's, the new
root's):

- No two pairs are each newer than the other.
- In 35,816 groups of three, the order of asking changed the result only where two of the three contradict each other. That is why the order
  is fixed.
- Every row of the table for a kept pair under another root, with one old and one new pair, and a thief's kept pair under both kinds of pin.

**Not tried:** the rules for the set, the proof and the re-attestation, the kept file, the pin file, a package's self-check, and anything against a real site.

## Open

1. **The site's addresses,** until the site's keeper has confirmed them.

## Version

- **0.11.0** (2026-12-28) — a kept older pair says nothing beside a whole newer one (W34); a stray pair and a pot that names no garden (W29). Baisai, key
  rotation repairs.
- **0.10.0** (2026-12-28) — a pair that cannot be read, in a pot that names no garden (W36); a kept pair with no pin beside the running folder's (W37). Baisai, key
  rotation repairs.
- **0.9.0** (2026-12-28) — rulings W32 to W35: every other stop of ours to the letter, a pot that names no garden, a key that only an older ledger lists, and a
  certificate alone in the running folder, with their rows. Baisai, key rotation seat rot-repairs-11.
- **0.8.0** (2026-12-28) — ruling W31: what our own ledger can say about another garden's key when it is not in order, with its rows; W25 added to: an older
  certificate alone is tested in both directions. Baisai, key rotation repairs.
- **0.7.0** (2026-12-28) — rulings W19 to W30: a vouch and a kept pair; whole pairs before a certificate alone; a certificate alone is no bad pair; a contradiction
  beside a pair by hand; a copy of the running garden, whose a folder is, and that a pair answers only for its own garden; a pair and its pin travel together. W13
  with its note. Baisai, key rotation repairs.
- **0.6.0** (2026-12-27) — corrected: a pair of another garden without a pin for its root is refused, and never falls back (W12). New: the words for a stop and
  their order (W16), and the garden under `$BONSAI_KEY_HOME` (W15). Baisai, key rotation lane L1.
- **0.5.0** (2026-12-27) — a set, a proof or a re-attestation that cannot be read was not found (W18). Baisai, key rotation lane L1.
- **0.4.0** (2026-12-27) — the trust machinist's rulings on the wiring, W5 to W14: a later format version does not open today's path; what ends that path; a
  damaged kept file is never written over; a ledger speaks for its own garden; a custodian's retired seal; where the copies lie. Baisai, key
  rotation lane L1.
- **0.3.1** (2026-12-27) — a kin's startup with a retired seal (W3). Baisai, key rotation lane L1.
- **0.3.0** (2026-12-27) — the trust machinist's three answers: `root` in the gardener's pin file, a kept pair in a later format version, an older
  program under a new root; and the rulings on the wiring (W1, W2, W4): a bad pair does not open today's path. Corrected: a stop names both possibilities, because the program cannot know which it is. Baisai, key rotation lane L1.
- **0.2.1** (2026-12-27) — says when a kept pair under another root counts, and when an older program stops. Baisai, key rotation lane L1.
- **0.2.0** (2026-12-27) — into core beside the format, with the ruling's four changes, ruling R20, the file names and the proposed addresses.
  Baisai, key rotation lane L1.
- **0.1.0** (2026-12-27) — the proposal, in the garden's own repo.
