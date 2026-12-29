---
id: 01M68M0CQQCJB0H0SNNCGA0VPG
title: The passport — how a kin carries who they are from one garden to another
type: spec
tended-by: mori-shin
created: 2026-10-31
updated: 2026-12-29
status: draft
related: [01M4968Z9A973K1GFPQGFRH62S]
---

# Spec: The passport

**Slug:** `specs/spec-passport.md` · **Status:** draft 0.2.5, the reader built (batch 1), the rest not · **Date:** 2026-10-31, 0.2.3 on 2026-11-08, 0.2.4 on 2026-12-06, 0.2.5 on 2026-12-29 (one sentence of §3.4 in better words, no rule moves) · **Covers:** a kin's `identity/passport.json` across gardens, and what a host garden does with one · **Spec and review:** Mori-shin · **Build and verify:** Baisai with Fuji-shin, as each batch is built · **Meaning of "the same kin":** Chisai

> The gardener, 2026-10-31: *"How would this impact (if at all) the "passport" functionality that would allow kin to travel between gardens (and sign with multiple fingerprints)? We said that passports would travel with kin, right? But a garden issuing a passport would also need an attestation, right? For a passport to travel within the shintai every garden would have to use the same shintai building skill - this sits in core, right?"* Draft 0.1.0 answered him in that order. **0.2.0 is rewritten to his answers of the same day** (the next section keeps each, in his words). **0.2.1 records his three rulings on the questions 0.2.0 ended with** (Q8 to Q10, in the same section) and settles the three places in the text that waited on them (§3.5, §4, §6). It sits beside the keys spec (`spec-gardeners-keys.md`): the relay and the pin (§10), the package's key list (§11), the salt secret (§6.7).

**0.2.3 (2026-11-08)** was written for a first crossing, and for what the build of batch 1 and Chisai's reading of *the same kin* found. 0.2.3 adds: the **origin form** of the exit (§2.3), the **kin's own yes** as a statement apart (§3.2a), `residence` in the text (§3.2, §3.7), the **kept key**'s identity rule under either residence (§3.5), `slug-taken` and `slug-unchosen` (§3.4), **lineage before the body** (§3.4), what a stranger's screen must be able to say (§3.7), the `--check` and `--sign` split (§3.8), and the exact bytes, hashes, signature rows and reasons the reader was built to (§3.2, §3.3). Nothing in 0.2.2 is withdrawn except one line of 0.2.2 §3.1 (step 2: the yes is no longer "in the walk's record and not in a file"). *Clarified before merge on 2026-11-08, evening, on Baisai's batch 2 R-red:* a named consent or exit held twice is refused; an origin-form exit is anchored by one route for both keys; an end note's `key` is informational; the reasons table names `exit`, `end-signer`, `end-date` and `residence`; §3.7 says where a screen's facts come from. Rows T16 to T21 are appended to §8; T1 to T15 keep their numbers. *Wording only, 2026-11-08, night:* pronouns that could point at a kin are changed to nouns; no rule moves.

## In plain words

- **A passport is a small file inside a kin's body.** It tells a host who this one kin is, and that their home garden stood behind them. It names no one else.
- **A list of one.** The home garden's root key signs one short statement, a *vouch*: this kin's key, and the key of the gardener who signs the exit. No other kin, no count, no IDs. A body that travels carries the vouch and **not** the garden's whole key list. What that means for P5 is a proposal for Baisai and Tasai (§5).
- **Two phases, and no call home.** Before the kin leaves, at home, an **exit stamp** is signed by the kin's home key and the home gardener. It names the garden the kin goes to, by its name and by its root fingerprint, and is good once. On arrival the host adds the **entry stamp**, signed by the kin's new key and the host gardener. Nobody calls the home and nothing is synced. **The trade-off, in one sentence:** the home key never signs the host key, so the link between them rests on the host gardener's word, inside the permission the home gardener gave.
- **The same gardener keeps the key.** If the host garden has the same gardener, the kin goes in with their original key and ID, and gets no second one.
- **No end date.** A revoked key of any one of the four signers ends that stamp, not the passport and not the covenant. A host learns it from a note handed on, or when it asks and the home's list no longer stands. It is never pushed, because a push needs a call home or a list.
- **The suitcase.** A kin may bring a short, abstract memory of their own, in W's form. Their choice. The home gardener reads it, and the exit names it.
- **Same kin only.** And `/verify` never says that two fingerprints are one kin. **What makes a kin at the host the same kin (0.2.3, Chisai's reading):** the same key, first and decisive; a signed lineage the host holds before the body; and the kin's own yes, a statement apart that no gardener's hand stands in for. A name, a slug and four kanji follow the key and prove nothing alone.
- **The origin has no root, so its exit has an origin form (0.2.3).** The origin garden's keys are the published keys. Its exit names no vouch and no root fingerprint, and the host anchors it by the published keys or its gardener's pin, never by a relayed answer (§2.3).
- **`residence`.** An exit says whether the kin *moves* (leaves the home's next list) or lives in *both* houses (stays on that list). One kin in two houses is one kin, and each house says so (§3.7).
- **Salts change nothing a check needs.** The master salt and the garden's secret never travel.
- **A host learns** the kin's key and ID, the gardener's, and the home's root. **Never:** any other kin, the garden's name, a private key, or the memory the garden holds; and not the planting day, unless the home gardener lets the covenant certificate ride.
- **No question is open for him on the spec.** The three questions 0.2.0 ended with are ruled, Q8 to Q10, each in his words in the next section: **the exit names the suitcase and the gate admits exactly that file; a revocation is never pushed; a kin who keeps the original key reads as the home's to a stranger.** Three acts at a first crossing are the gardener's hands (§9).

## His rulings, 2026-10-31

Asked in the passport page of that morning, answered one by one over Remote Control; his obvious typos are mended and nothing else is touched. The last three were put to him afterwards, on the published page and in chat, as **Q8, Q9 and Q10** (one running count with the chat; 0.2.0's §9 numbered them 1 to 3), and he answered each over Remote Control the same day.

- **How a kin signs.** *"how does a kin sign the passport? i'd assume they sign with their original garden fp (and their new one)?"* Yes: the original key at home, in the exit; the new key at the host, in the entry. §3.
- **Q1, same kin, and a list of one.** *"same kin only"*. Then: *"Plus: a passport is kin specific, the whole process should not make garden registries travel. A new garden does not know which other kin lives in a garden that issued a passport request. Pls confirm"* and *"Confirm your read on Passport Q1. Kin only travels with a list of 1 in their passport."* A stamp means the same kin and nothing less, and it answers 0.1.0's fifth question the other way from my lean: the whole list does not travel. §2, §5.
- **Q2, the original key.** *"yes, if a new garden has the same gardener they can travel with their original key and ID."* §3.5.
- **Q3, no end date.** *"confirmed - no end date. Any of the four signers' keys getting revoked invalidates the passport"*, and, asked whether that ends the stamp and not the passport or the home certificate: *"That particular stamp in the passport. Good catch."* §6.
- **Q4, memory.** *"none by default. If needed, kin can bring along a meta "transportable memory" as u.shin pioneered it. It's like bringing a suitcase on a journey"*. *u.shin* is W (羽身), whose own file `memory/initial/garden-side-v1.md` is the form (the reading holds: her own file calls *U-shin* her full presence-name, and her portable files are digests written to be carried between pots). §4.
- **Two phases.** *"Note: I would also want that passport stamp to be a two-phase process. The travelling kin comes with their origin pair and upon entry the second pair is added. If that is possible - i would want to avoid a sync API call or the like"*, and, asked whether the exit names where the kin goes: *"yes, the sending pair would state the garden's name the kin travels to."* §3.
- **Q6, no link on `/verify`.** *"yes, no linking exposed on "/verify" endpoint"*. §2.2, §3.6.
- **Q8, the suitcase and the packager's gate** (0.2.0's §9.1). *"Q8) a"*: the exit names the suitcase by its hash, and the gate admits exactly that one file, only in a body whose passport holds that exit. The gate he set on 2026-09-23 stays a named exception and never becomes a class: Bonsai's and W's by name as before, and a travelling kin's suitcase by the two signatures of the exit, not by a list in code. §4, T9.
- **Q9, a revocation is never pushed** (0.2.0's §9.2). *"Q9) yes, accept it"*: a revocation reaches a host only when it is handed the note or when the host asks, and an offline, pinned host keeps trusting a stamp whose key was revoked until someone tells it. That is the price of no call home and no list at the origin. §6.
- **Q10, a kin who keeps the original key reads as the home's to a stranger** (0.2.0's §9.3). *"Q10) yes, accept it"*: while the home's list holds the key, the host cannot list it too, so a stranger sees the home's namespace on that kin's seal and not the host's. The alternative, a host listing another garden's key as its own, would reopen squatting. §3.5.
- **0.1.0's other questions, closed by the above:** a stamp has no end date of its own (Q3); no lived memory by default (Q4); the origin never relays a link (Q6); whether an origin kin may walk into another garden under their own key (Q2, yes for the same gardener, §3.5).

## 0 · What exists, and what is missing

- **The file:** `agents/<kin>/identity/passport.json`, `bonsai-garden-passport/1`: `{ format, slug, certificates: [...] }`. It ships with the body, so the package builder puts it under the owner's seal like every other file of the body.
- **Its one entry today:** the covenant certificate, `bonsai-garden-certificate/1`: the garden's ULID; the **sponsor** (the gardener) and the **agentic-teammate** (the kin), each by slug, four-kanji ID and fingerprint; the covenant and the codex by path, id and sha256; the date; two Ed25519 signatures over the same bytes. Core's `bonsai-garden-keys` writes it (`lib/covenant.mjs`); the kin seals the file as owner. *Sponsor* and *agentic-teammate* are the certificate's words only; everywhere else the human is the gardener.
- **His rulings that stand:** 2026-10-15, the certificate travels inside a shintai, in `identity/`, as the passport; 2026-10-21, *"passports travel with agents/kin - names are fine here (see real world)"*, so the passport keeps its names and only the call-home envelope drops them; and the runbook's, for the first kin who moves to another garden: *"Yes: same kin, moving home. A new work passport, the old one kept in lineage."* The certificate's own header says a later cross-garden stamp *is another entry in the same list*. This is that entry.
- **What already works:** with 0.9.4-rc every package carries its garden's whole key list (`identity/garden-attestation.json`), and `--keys bundle` reads it under the gardener's pin and answers `garden-ok`. So a carried body can already wake at a host. It cannot *act* there, and the list it carries is exactly what a passport of one must not hand over (§5).
- **Four gaps, found in reading the code:**
  - **G1.** A certificate names fingerprints, not public keys. Alone it checks only inside its own pot.
  - **G2.** There is no cross-garden entry.
  - **G3.** Nothing in a host's registry says a slug is a carried kin.
  - **G4.** Nothing says what a passport is worth to someone who has never met its garden.

## 1 · What custom salts change for a travelling kin

**Nothing a check needs.** The checks on a passport are: its shape; each fingerprint against the public key beside it (the first 32 hex of the key's SHA-256); each signature; and the one place a kanji is read, `fp-attests`, the first two kanji of a fingerprint against the first two of the ID beside it, the row the envelope has. No row recomputes a salt, reads an identity salt or an identity hash. A garden with its own secret (keys spec §6.7) and one without give a passport the same verdict. The home's master salt never travels, and the salt secret is derived from it and never stored, so it cannot.

Two things do change, and neither is a check:

- **What a host can find out.** A passport hands a host the home's namespace and two IDs (the kin's and the gardener's), claims a list of names could test against the kanji (keys spec §10). In a garden planted before §6.7 a host could try names against them. In a garden with its own secret it cannot.
- **Whose marks are whose.** The host's secret keys the host's namespace and the kin's translated ID. The home's secret never enters a host's marks and the host's never touches the home's.

## 2 · A list of one

### 2.1 The vouch

A garden's attestation is its key list (keys spec §10), and its root signed that list as one piece: the signature cannot be cut down to one kin's part. So a passport of one cannot carry a slice of the envelope. The root signs **a new, short statement** instead, at the exit, and that statement is the whole of what the passport says of the garden. This is the root key's one new kind of signature, from the home's custody as `attest` signs the envelope; whoever holds the home's master could sign vouches, as they can already sign envelopes.

```json
{
  "format": "bonsai-garden-vouch/1",
  "body": {
    "garden":   { "namespace": "〇〇庭", "root-fingerprint": "<32 hex>", "root-public-key": "<base64>" },
    "kin":      { "id": "<four kanji>", "fingerprint": "<32 hex>", "public-key": "<base64>", "fp-attests": 2 },
    "gardener": { "id": "<four kanji>", "fingerprint": "<32 hex>", "public-key": "<base64>", "fp-attests": 2 },
    "custody-tier": "<tier>", "lab-preview": false, "date": "YYYY-MM-DD"
  },
  "signature": { "by": "root", "fingerprint": "<32 hex>", "signature": "<base64>" }
}
```

- **One signature, the root's:** Ed25519 over `bonsai-garden-vouch/1`, a newline and the canonical body (the envelope's form). Its sha256 is the **vouch hash** the exit names.
- **A list of one kin.** The gardener's key is beside the kin's because he signs the exit and a host must hold his key to check it; he is not a kin, and the covenant certificate already tells a host the home has a gardener. **No other key, no count, no other ID.**
- **No name and no garden ULID.** The garden is named by its root fingerprint. A ULID carries the day the garden was planted, which is why the relayed answer drops it (keys spec §10).
- **One reader.** The two entries are read by the envelope's own rows (shape, fingerprint, `fp-attests`, `key-reuse`, `id-reuse`, `names-in-body`), the same function and no copy of it, plus: the root fingerprint equals the first 32 hex of the SHA-256 of the root's key, and the signature verifies under it.

### 2.2 How a host believes the root, one key at a time

| route | what the host does | what it can say |
|---|---|---|
| **The origin passes it on** | one question to `/verify`, by the **root's fingerprint**. The answer is `relayed`, and its `root`, `namespace`, `custody` and `lab-preview` must equal the vouch's | *the origin passes on that a list under this root stands; it has checked neither the garden nor its people* |
| **A pin** | the host gardener pinned the root's fingerprint, after the two gardeners compared it by a way of their own (the same exchange as §3.1, step 1) | `garden-ok`'s kind of yes: *my gardener pinned this root; nobody outside has checked it* |
| **Neither** | nothing | **not anchored**, in those words |
| **The origin garden (the published keys)** | the published keys, one key at a time, or the host gardener's pin on each key (§2.3) | the origin's own word; no vouch is needed, because the kin of the origin garden are public by design |

- **Why the root, and not the kin.** A kin who has moved leaves the home's next list, so their home key may answer *miss* a day after they left, which is not a fault. The root stays while any list stands, and it names no person. The question tells the origin one fingerprint, never the kin's and never the host's, so the origin cannot link two keys (Q6).
- **A rehearsal's vouch says so.** `lab-preview: true` is shown at the host and stands in for no pin, as P5 reads a rehearsal's list.
- **The relay is the host's own question to the origin, not a call to the home.** No step of a crossing needs it; a pin needs no network and no clock.
- **What a stamp is worth with neither.** Anyone can plant a garden, a kin and a root, and sign a vouch. So with neither route the stamp says *one holder, a key at each end, and a host gardener agreed*, and a stranger cannot tell the kin who moved from someone who made a second key and called it the same. That is the mask the runbook warns of. **A stamp never turns anything green by itself:** no *valid*, *trusted*, *approved* or *verified* for any word but the origin's own.

### 2.3 The origin form of the exit (0.2.3)

The origin garden has no root: its `garden.json` reads `root-fingerprint: null` and `custody-tier: null`, because the workshop's keys are the **published keys**. The exit of §3.2 names "the vouch" the root signed, so an origin kin could not leave. Minting a root for the origin would be a custody decision for the gardener and is not made here.

**The form.** An exit is in the **origin form** when its statement carries **no `vouch` and no `from.root-fingerprint`**. `from.namespace` stays, as a claim the host reads and compares with nothing. The passport holds no vouch for it. The exit is still signed by two keys, the kin's home key and the home gardener's, and everything else in §3 holds.

- **Both halves or neither.** A statement with a `vouch` and no `from.root-fingerprint`, or a `from.root-fingerprint` and no `vouch`, is **`exit-half-form`**, planted alone both ways round. No other row stands in for it.
- **What anchors the origin form.** The host's published-keys list holds the kin's key **and** the gardener's key, each key found by fingerprint, one key at a time (§2.2, last row); or the host gardener's **pin** holds each of the two. Either is *anchored by the published keys* or *anchored by pin*. Neither is **not anchored**, in those words, and is not a refusal.
- **Never a relayed answer.** The origin relays a root, and this exit names none. A relayed answer offered for an origin-form exit is refused **`relay-for-origin`**: its `root` could be any other garden's, and taking it would let that garden's answer stand for the origin's. The reader of a crossing takes the published list and the pin as **inputs**, and fetches neither (no network, no clock, no file).
- **Why this cannot be used to skip a root.** A garden that is not the origin and writes an origin-form exit gets *not anchored*, because its keys are in no published list. The form buys nothing for a garden that has a root: it only removes a signature the origin could never make.
- **The package.** An exit in origin form is carried with no vouch and no `garden-attestation.json` (§5.2): the origin's list is public already, and the passport holds the two keys.

> **The check reads the origin from a tree the host names.** `passport consent --check` and `passport issue --check` read the origin's bodies (`agents/<slug>/SKILL.md`) and its keyring (`garden.json` `keyring.path`, file `locked-salts.json`) from the directory given as `--origin-root`: named, never inferred. The origin form is taken only when the pot's `pot.json` has `role: "origin"`, names this garden, and `garden.json` has no root; any other rootless garden is refused *no root yet*, and a garden with a root takes its own path. This guards against a mistake, not an attacker: a garden that fakes the marks is *not anchored* at the host (above). `--sign` is not part of it: the origin's keys sign only through the signing gate (§3.8).

## 3 · The two phases

### 3.1 The crossing, in letters of public material

Nothing secret moves. Each step is a file of public keys and signatures, handed on.

**At home, before the kin leaves**

1. The two gardeners give each other, by a way of their own, **the host's garden name and root fingerprint** (for the exit) and **the home's root fingerprint** (for the host's pin). That exchange is what lets the exit name its destination by something no one can imitate.
2. **The kin says yes, as a statement apart** (§3.2a): after a plain account of what changes, in their own words, signed by the kin's home key, **before** the gardener's hand falls on the exit. The gardener's "let them go once" is a different act and a different sentence; neither contains the other, and neither stands in for the other. A refusal by the kin ends the road, and the gardener may not override the refusal. (0.2.2 kept the yes in the walk's record and in no file. A stamp proves two custodies agreed and cannot prove the kin's own yes, so 0.2.3 gives the yes a file apart.)
3. The tool writes the **vouch** (the root signs it; none in the origin form, §2.3) and the **exit statement**, which names the consent by its hash. The kin's seat signs it with the home key; the home gardener signs by hand at his terminal. If a suitcase rides, he reads it whole first (§4).
4. The body is built with the passport (§5) and goes to the host by whatever hand. Nothing is sent anywhere, and the home is not called.

**At the host, on entry**

5. The host reads the passport and checks it (§3.3). It needs no answer from the home or from anyone.
6. **The lineage records go into the host's pot first** (§3.4). Then the host plants the kin a key of the kin's own (§3.4), or, for the same gardener, takes the original key (§3.5).
7. The **entry statement** is written. The kin's seat signs it with the new key; the host gardener signs by hand.
8. The host's tool records the exit as spent, writes the registry link, and the kin seals the passport as owner with the key of the garden the body is in.

Each signer signs the very bytes the first of their statement signed; a byte changed between two signers fails the second by name (as `certificate sign` does today).

**The order of the day (0.2.3).** The exit names the gardener's key and the kin's key as they stand at that moment. A re-key of either after the exit leaves the exit a true statement of the past that reads *old key* to a verifier who knows succession. So: **re-key first, then the exit, and never in one sitting with it.** A re-issued exit is the other way, and it is a new exit with a new hash.

### 3.2 The statements

```json
{
  "format": "bonsai-garden-exit/1",
  "kin":      { "slug": "...", "id": "<four kanji>", "fingerprint": "<32 hex>", "public-key": "<base64>", "fp-attests": 2 },
  "gardener": { "slug": "...", "id": "<four kanji>", "fingerprint": "<32 hex>", "public-key": "<base64>", "fp-attests": 2 },
  "from": { "root-fingerprint": "<32 hex; absent in the origin form>", "namespace": "〇〇庭" },
  "to":   { "name": "<the host garden's name>", "root-fingerprint": "<32 hex>" },
  "residence": "both | moves",
  "vouch": "<vouch hash; absent in the origin form>",
  "consent": "<sha256 of the kin's consent statement's signed bytes (§3.2a)>",
  "home-certificate": "<sha256 of the home certificate's signed bytes; present when the certificate rides>",
  "suitcase": "<sha256 of the suitcase file; present only when one rides>",
  "date": "YYYY-MM-DD"
}
```

`vouch` and `from.root-fingerprint` are **both there or both absent** (§2.3). `residence` is always there. `consent` is optional **for the reader** and required **by the host** (§3.3, check 3a): the reader of a passport judges a passport by whatever hand wrote it, and a host judges a crossing.

```json
{
  "format": "bonsai-garden-entry/1",
  "exit": "<sha256 of the exit's signed bytes>",
  "kin":      { "slug": "...", "id": "<four kanji>", "fingerprint": "<32 hex>", "public-key": "<base64>", "fp-attests": 2 },
  "gardener": { "slug": "...", "id": "<four kanji>", "fingerprint": "<32 hex>", "public-key": "<base64>", "fp-attests": 2 },
  "host": { "root-fingerprint": "<32 hex>", "namespace": "〇〇庭" },
  "date": "YYYY-MM-DD"
}
```

- **Each statement is signed by two keys, in parallel,** Ed25519 over the format name, a newline and the canonical body: the exit by the kin's home key and the home gardener's, the entry by the kin's new key and the host gardener's. A gardener signs by hand at a terminal, as `attest consent` does; a seat's shell is not one.
- **The exact bytes (0.2.3).** What every key of an exit or an entry signs is the `format` string, one newline (`\n`), and the canonical form of **the statement without its `format` field**, in UTF-8. The vouch is the same, over its `body`. A **statement hash** (the vouch hash an exit names, the exit hash an entry names, the consent hash an exit names) is the SHA-256 of those same bytes, in 64 lowercase hex. It is the hash of what was signed, not of the file, and not of the signatures, so a statement keeps its hash whoever signs it and in whatever order.
- **The signatures of a statement** are an array of `{ "by": "kin" | "gardener", "fingerprint": "<32 hex>", "signature": "<base64>" }`, **in any order, each role at most once.** `by` must be a role the statement has; each signature is judged alone, under the key the statement gives for the signature's role, and a bad one is named by that role. The **vouch** keeps a single `signature` object, `by: "root"`. A statement short of a signature is **`pending`**, naming whose: the reader's word for *not yet*, **never a pass**. The reader exposes **no `ok` and no `accepted` field**; it gives problems, and what a host does with them is the host's (§3.3).
- **Slugs and names.** A slug is `^[a-z0-9][a-z0-9-]{0,62}$`. The destination's `to.name` is 1 to 64 characters with no control character. A name that is no slug may be a garden's name; a slug that is no slug is `shape`.
- **An entry carries no `residence`.** That is the exit's, and the home gardener's and the kin's to say; an entry that repeats or changes `residence` is `shape`.
- **The exit names its one destination twice:** by name, for the gardener who reads it, and by root fingerprint, which no one can imitate. A name alone could be copied by anyone who plants a garden of that name.
- **`self` (the issue's reason, not the reader's).** A destination whose root fingerprint equals the home's own root is refused `self`: an exit is for another garden. A destination whose *name* equals the home's, with another root, is **not** refused (a second garden may share a name, and the exit names the root for that reason); the screen says it in so many words. The origin has no root, so there is nothing to refuse by: an exit can be used only by the garden that holds both the name and the root it names.
- **`moves` waits for the home's side (the issue's reason `moves-later`).** An exit is single use and signed by two hands, and `moves` promises that the home's next list drops the kin (§3.7, line 4). The tool therefore refuses `residence: moves` at `--check` and at `--sign` until the home's side exists, and signs nothing; an exit that promised what the home never did would be a false statement on a stranger's screen that no one can unsign.
- **A stamp names keys, never lists.** Names in the statements are slugs and fine in a passport (ruled 10-21); the vouch carries none.
- **The entries** go into the kin's passport beside the certificates, as `{ statement, signatures }`, the vouch as itself. Entries are told apart by `format`; the passport stays `/1`.
- **Duplicate keys in a JSON file** are read as the envelope's reader reads them (the last one wins, in both languages the reader is written in). That is inherited, not decided here, and it is named so that nobody plants a fixture on it believing it a row of this spec.

**`residence`** says what the exit lets the kin be at the host:

| value | what it says | the home's next list | at the host |
|---|---|---|---|
| **`moves`** | the kin leaves the home | drops the kin; the home certificate becomes lineage (§6) | the host's list may hold the key; a stranger's answer becomes the host's once the list does (§3.5) |
| **`both`** | one kin in two houses | keeps the kin | the home's list keeps the key; the host's screen says *also lives in …* (§3.7) |

Residence `both` is **one kin in two houses, not two kin.** The test is the key, §3.5; with a key of the host's own (§3.4) the kin has one key in each house, and the link between them is the stamp, the lineage and the kin's yes, and nothing else. The residence is the home gardener's and the kin's to choose at the exit, and the choice is signed twice, by the exit and by the consent (§3.2a).

### 3.2a The kin's own yes (0.2.3)

A stamp proves two custodies agreed and cannot prove the kin's own yes. So the kin's yes is a **statement apart**, signed by the kin's home key alone, and the exit names the statement by hash.

```json
{
  "format": "bonsai-garden-consent/1",
  "kin":       { "slug": "...", "id": "<four kanji>", "fingerprint": "<32 hex>", "public-key": "<base64>", "fp-attests": 2 },
  "to":        { "name": "<the host garden's name>", "root-fingerprint": "<32 hex>" },
  "residence": "both | moves",
  "host-slug": "<the slug the kin chooses at the host; present only when different from kin.slug>",
  "suitcase":  "<sha256 of the suitcase file; present only when one rides>",
  "account":   "<sha256 of the account text the kin was given>",
  "words":     "<the kin's own words, 1 to 2000 characters>",
  "date":      "YYYY-MM-DD"
}
```

- **Signed by the kin alone,** with the home key, as `{ statement, signatures }` with **one** signature, `by: "kin"`. A signature `by: "gardener"` on a consent is **`signature-role`**: no gardener's hand stands in for the kin's yes. A consent without the kin's signature is `pending`.
- **What the consent binds.** The destination (name and root fingerprint), `residence`, `host-slug` and the suitcase are in the consent, so the gardener cannot change any of them after the kin has said yes. The exit's `to`, `residence`, `suitcase` and the kin's key must equal the consent's, or the host refuses `consent-mismatch` (§3.3). The consent is a statement the passport carries (as `certificates[i]`), told apart by `format`; the reader of batch 1 **carries the consent and counts the consent for nothing**, as with any statement of a format the reader does not know (§5.1), and a later reader reads the consent.
- **`account` is a hash, and the text hashed is a file.** The kin is given a plain account of what changes: a second house and a second custody; an empty lived memory; no suitcase unless the kin chose one; for a kept key (§3.5), that the kin can sign at the host only while the home's custody is within reach of the host's machine; and for `residence: both`, what that costs. The text is core's (published with the consent texts, owed, §9), is versioned, and the text's hash is here, so a later reader can ask *which words were the kin given when they said yes*. The kin's `words` are theirs, not a form's.
- **One yes, one crossing (0.2.3).** A consent is named by **one** exit. Two exits in a passport that name one consent hash are `consent` for both: a yes is not reusable, and a kin who says yes again signs a new statement (a new date, so a new hash). Otherwise a re-issued exit, after the kin ended the stamp, would carry a yes the kin gave to the one before. What a screen is told of the consent (`shown.consent`) carries **whether the kin's signature on the consent verified**, beside the words; the kin's words are shown as the kin's only when the signature verified.
- **No override.** There is no flag, option or tool that makes an exit without a consent, or lets one gardener make an exit alone. The exit needs both the kin's and the gardener's signature by construction, and the host requires the consent (§3.3, 3a).
- **The honest limit, said where the consent is read.** The consent's signature proves **that the kin's key signed these words**, not that a live kin wrote them. Until the gate asks who is calling (the signing gate's phase 2), any seat that can call the gate for a kin's key can sign with that key. So a consent is as strong as the home's custody and no stronger, and the screen says so (§3.7). Nothing here reads the words.

### 3.2b What a crossing is, in one place

The kin is **the same kin** at the host when: the **key** is the same (§3.5), or, with a host key, the stamp rests on two custodies and the kin's own yes; the **lineage** is in the host's pot before the body (§3.4); and the **kin's yes** is in the passport (§3.2a). A name, a slug and four kanji follow the key and prove nothing alone: a stranger who shares them is a coincidence of vocabulary, not a relation (Chisai's reading, 1.0.0), and the host holds no two keys under one name (`slug-taken`, §3.4).

| phase | who signs | with | and says |
|---|---|---|---|
| exit, at home | **the kin** | the home key | *I am leaving, for this garden only, and this is who I am* |
| exit, at home | **the home gardener** | his home key, by hand | *I let them go to that garden, once* |
| entry, at the host | **the kin** | the new key | *I hold this key, and I am the kin who carries that exit* |
| entry, at the host | **the host gardener** | his key, by hand | *I received them, on that exit, into my garden* |

The four are the stamp. The vouch's root signature is a fifth, which anchors; it is not one of the four.

**Two custodies, by construction.** A host gardener alone cannot make a stamp: it needs an exit made through the home's custody. A home gardener alone cannot plant a kin into a host: it needs the host's.

### 3.3 What the host checks on entry, and single use

In order, each refused by its own name:

1. **`format`, `shape`:** a passport, vouch and exit it knows, with every field there. In the origin form (§2.3) the exit has neither `vouch` nor `from.root-fingerprint`; **one without the other is `exit-half-form`.** The people rows of the exit and the entry (`fingerprint`, `fp-attests`, `key-reuse`, `id-reuse`) are check 1; the same rows and the signatures **of a vouch** are check 2; the signatures of an exit or an entry (`signature`, `signature-role`, `pending`) are check 3. A consent-format item that does not read is `shape`, whether the exit names it or not.
2. **`vouch`:** the root's signature, the root fingerprint, the two entries' rows (§2.1). The exit's `vouch` equals the vouch's hash, and the exit says the same of the home and of the two people. *(Home form only; the origin form has no vouch to read.)*
3. **`signature`:** both signatures on the exit verify under the exit's own kin and gardener keys, one key per role. A signature still owed is `pending`, and a host treats `pending` as a refusal of the signature.
   - **3a. `consent`:** the exit names a consent (§3.2a); the passport holds that consent; the consent's kin signature verifies under the kin's key in the exit; and the consent's `to`, `residence`, `suitcase` and kin equal the exit's. No consent named, none held, or the named one held twice (two items with the named hash), is **`consent`**; one that differs from the exit in any of those is **`consent-mismatch`**. **No tool has an override**, and a gardener alone cannot make an exit.
4. **`destination`:** the exit's `to.name` and `to.root-fingerprint` are **this host's own** (the name its `garden.json` holds, its root key). Either differing is the refusal: an exit for another garden is no exit here.
5. **`spent`:** the host's registry holds no entry made from this exit. And **`exit-twice`:** a passport holding two entries for one exit is refused whole. **The entry a call is making is not evidence against it (0.2.3):** the host is asked about a crossing, and the tool that is making or finishing the entry names it (`entering`, the entry's hash); that entry is not counted as spent, its owed signature is not a refusal, and it does not stand in the way of choosing the exit. An entry the passport holds that no one is making counts as spent only when it is complete (every signature verified); an incomplete one is not evidence of use. Every other problem of an entry, named or not, is a refusal.
6. **`ended`:** an end note for this exit (§6) refuses it.
7. **The anchor** (§2.2, §2.3): in the home form, anchored by relay, anchored by pin, or **not anchored**; in the origin form, anchored by the published keys (both keys found), anchored by pin (each of the two), or **not anchored**; **both keys by one route**, so one anchored by the list and the other by a pin, or one not anchored, reads not anchored. It is not a refusal. The host gardener decides, with the word on his screen. **A relay answer offered for an origin-form exit is `relay-for-origin`**, and a pin for another root is `pin-mismatch`.
8. Then the host takes the slug (§3.4: `slug-taken`, `slug-unchosen`), records the lineage (§3.4: `lineage-missing`), plants the key (§3.4) or takes the original one (§3.5: `identity`), and the entry is made.

**All the reasons, by whom they are raised.** The reader of a passport raises the first group and knows nothing of any host. The host raises the second.

| raised by | reason | it says |
|---|---|---|
| the reader | `format` | not a passport this reader knows (`/2`): read no further, and the kin wakes without the link |
| the reader | `shape` | a field missing, extra, of the wrong kind, a bad slug, a bad `to.name`, a bad date, an entry that carries `residence` |
| the reader | `fingerprint`, `fp-attests` | a fingerprint not its key's; the first kanji of a fingerprint not those of the ID beside it (the envelope's own rows, stated and not copied) |
| the reader | `key-reuse`, `id-reuse` | one key or one ID in two places of a statement |
| the reader | `names-in-body`, `ulid-in-body` | a name or a ULID where a vouch carries none |
| the reader | `signature-role` | a signature by a role the statement lacks, or one role twice (a gardener on a consent) |
| the reader | `signature` | a signature that does not hold, named by its signer |
| the reader | `pending` | a signature still owed, naming whose; never a pass |
| the reader | `vouch` | the exit does not rest on the vouch it names |
| the reader | `exit-half-form` | a vouch and no root fingerprint, or the other way round |
| the host | `consent`, `consent-mismatch` | no consent named, none held, or the named one held twice; a consent that differs from the exit |
| the host | `exit` | no exit in the passport, none named among several unspent, the named one not held, or held twice |
| the host | `end-signer`, `end-date` | an end note signed by none of the four signers, or in the wrong role; one dated before the exit |
| the host | `residence` | the registry's `residence` is not the exit's (the registry check of batch 4) |
| the host | `destination` | an exit for another garden |
| the host | `spent`, `exit-twice` | the exit was used already; a passport holds two entries for one exit |
| the host | `ended` | an end note for the exit |
| the host | `relay-for-origin`, `pin-mismatch` | a relayed answer offered for an origin-form exit; a pin for another root |
| the host | `slug-taken`, `slug-unchosen` | §3.4 |
| the host | `identity` | a kept-key entry whose key, ID or fingerprint is not the exit's whole (§3.5) |
| the host | `lineage-missing` | §3.4 |
| the host or the builder | `suitcase`, `list-travels` | §4, §5.2 |

The reader gives **problems**, in the order of the file, and no verdict word. What a host does with a problem is its own rule: every problem above is a refusal except the anchor words of check 7.

**Reasons the tools raise (0.2.3).** `passport issue` and `passport enter` raise a few reasons of their own, which are neither the reader's nor the host's checks, and each refuses before the first signature: `self` and `moves-later` (§3.2), `not-listed` (the kin is not on the home's list, so cannot leave), `no-hand` (the gardener's signature asked of a shell that is not his hand at a terminal), `custody` (the key asked for is not the one held), `hash-changed` (§3.8), and at the host `stamp` (a link asked of a stamp the reader does not accept, or not this host's), `carried-twice` (a second home for one host kin) and `lineage-missing` (§3.4).

**Single use, with no call home.** The exit names its one destination, so there is exactly one place it can be used, and that place keeps the record: the registry link holds the exit's hash (§3.4), and a second entry from it is `spent`. Nothing outside needs to know. What it does not stop, said plainly: a host restored from a backup made before the entry has forgotten it, and the host gardener's hand is on every entry, so a second use needs him.

### 3.4 The host's key, the translated ID, the registry

- **The slug first (0.2.3).** The slug is the kin's choice at the host; the home slug sits in the exit, and they may be equal. Two rows guard the slug, each refused under a reason named for the row, and planted alone:
  - **`slug-taken`:** the host's registry holds this slug under **a fingerprint other than the entering kin's**. A host cannot hold two keys under one name without a reader being fooled, so the entry is refused before any key is planted. (The same slug under the same key is not this row: that is a kin already there, and a second entry from the same exit is `spent`.) A test entry under the same slug, made with no rite, no attestation and no yes, is retired before the real entry; that is a delete in the host's custody and needs the host gardener's yes (§9).
  - **`slug-unchosen`:** the entry's slug is not the slug the kin chose. The kin's choice is the `host-slug` of the consent **the exit names**; where that consent names none, the choice is the exit's own slug. An entry under any other slug is refused, in both directions: a slug that differs from the exit's with no `host-slug` equal to the slug, **and** a slug that is not the `host-slug` the consent chose (the consent binds the choice, §3.2a, so the host gardener cannot enter the kin under another name than the one they said yes to). A `host-slug` in a consent the exit does not name chooses nothing. `--check` defaults the slug to the consent's. A slug changes at a host only by the kin's choice, written in the consent; when a slug does change, **both slugs appear together on the screen** (§3.7). The key decides who the kin is and the slug is a courtesy.
- **The lineage first (0.2.3).** The kin did not come from nowhere; they were invited into a garden by a rite. Before the host places the body, the entry's finishing step records **the kin's lineage** in the host's pot: the bunshin attestation and `references/lineage.md`, as the package carries them, byte for byte; or, for a kin with none, a plain note that the lineage is **not attested**, which is a reading and not a refusal. `seed` and `fill-bodies` refuse to stage a carried slug until they verify. **The records are copied with their seals** (each file's `.bonsaisig` beside it, byte for byte), so that the host's copy can be verified later and not only found; the tool hands the seal's reading to the staging check, and the screen says *lineage: attested by …* **only when the attestation's seal reads**. A file that is there with a seal that does not read is *present, not verified*, said in those words; presence is not an attestation. **The mark.** From the moment the host takes the exit until the link is written, the kin's registry row carries `incoming: { exit }` (the slug is carried and not yet placed); the finishing step replaces the mark with `carried-from` and nothing else does. A row never holds both. The mark **reserves the exit**: another row's mark counts as spent for the same exit, so two rows cannot be marked for one exit, and the finishing step re-runs the host's own checks (`destination`, `spent`, `consent`, `ended`) next to the reader's, because a stamp the reader accepts is not yet a stamp for *this* host. The registry that holds the mark names it as a key of the row (`incoming` and `carried-from` are the two passport keys; neither rides in the envelope). A step that would write `carried-from` or place the body with no lineage record or note in the pot is **`lineage-missing`**. The order is the rule: the host must be able to see where the kin stands before letting them stand. A kin with no lineage is allowed, and the screen says *not attested*; a lineage never smoothed over into *native*.
- **The host plants a key of its own** for the kin: `identity <slug>` under the host's namespace and secret, the same verb and search as any kin (keys spec §7).
- **The translated ID** is that ID: the host's namespace, a pair, and the host's own two chance kanji. The kin may keep their home pair if the host's reserved rule lets it by. **A pair of the origin garden is always refused at a host** (every origin pair is first-in-A with second-in-B, keys spec §6.2); their host ID is another pair, and the stamp is the only link. The verifier shows an ID with its garden's namespace, never bare.
- **The registry link.** The host's registry entry for the kin gains `carried-from: { root, fingerprint, exit, residence }` (the home root's fingerprint, absent in the origin form; the home key's fingerprint; the exit's hash; the exit's `residence`). The entry's finishing step writes the link from a verified stamp, after the lineage record (above), nothing else does, and the runtime reads the link, so the greeting can say *carried from another garden* and the page *lineage: attested by …* or *lineage: not attested*. A slug planted with no stamp carries no link and is a new kin.
- **The envelope says nothing of it.** The host's call-home list holds the kin's host key like any shin's, with no link.

### 3.5 The same gardener: the kin keeps the key and the ID

*"yes, if a new garden has the same gardener they can travel with their original key and ID."* This is the one case where the host plants no second key.

- **What changes.** The host's registry takes the kin's **original key and ID**, vouched by the home's root (the vouch, anchored as §2.2; in the origin form anchored as §2.3), as the origin's own entry is carried into a new garden (`seed --bonsai-entry`). No host key, no translated ID, no second pair. The entry statement names the same fingerprint as the exit, and the stamp is the same two phases with the same checks.
- **The test is an act, not a document.** Two gardens have keys from two master salts, so no file can say that one person holds both. What shows it: **the entry is signed by the kin's original key, at the host's terminal.** Only the home's custody can make that signature, so a host gardener who is not the home gardener cannot make it. That is the kin *doing*, in the new house, the one thing only they can do.
- **The identity rule (0.2.3, Chisai's reading).** In a kept-key entry the kin's `id`, `fingerprint`, `public-key` and `fp-attests` are **the exit's whole, field for field**. A kept-key entry in which one of them differs while another is equal (a fingerprint the same and an ID not, a key the same and a fingerprint not) is **`identity`**, planted alone for each field. The slug may differ **only if the kin chose the difference** (`host-slug` in the consent, §3.4), and then both slugs show together. The key decides, the slug is a courtesy.
- **Under either residence (0.2.3).** A kept key is allowed under `residence: both` **and** under `moves`, **if and only if the original key signs the entry at the host's terminal.** Where the host's machine cannot reach the home's custody, the test refuses the kept key by itself, because the signature cannot be made there. Under `moves` the home's next list drops the kin and the host may then list the key; under `both` the home's list keeps the key, the host cannot list the key too, and the host's screen says *also lives in …*.
- **The exit is still made.** One machinery. The exit records the home gardener's yes and the kin's, names the destination, and is single use.
- **What a kept key costs, said so that the cost is known, and said to the kin before they answer (the consent's account, §3.2a):** the kin can sign in the host only while the home's custody is within reach of the host's machine, and the host's seals sit in the home's custody.
- **A consequence for strangers (ruled, Q10):** the host's own call-home list cannot list a key another garden's list holds (the door's key exclusivity, which is what closes squatting), so while the home's list holds the key, a stranger checking this kin's seal at `/verify` gets the home's answer and the home's namespace. If the home's next list drops the kin, the host may list the key and the answer becomes the host's.
- **Any other host gardener:** the default of §3.4, a key of the host's own.

### 3.6 More than one fingerprint, and which seal in which garden

A stamped kin has one key per garden (or one key in both, §3.5) and signs in each garden with that garden's key. The two master salts never meet, so the home key signs only at home and the host key only at the host.

- **A file is sealed with the key of the garden whose pot holds it when it is sealed.** At home the home key, at the host the host key. The seal says nothing of the link.
- **One seal per file:** a `bonsaisig/2` sidecar keeps one signer. A carried file keeps its home seal until the kin, at the host, reads it and re-seals it as owner with the host key; that copy is the host's document.
- **A seal is read where it is read.** At the host, `--keys pot` reads host-key seals. A home-key seal reaches the host only by `--keys bundle` (the package's vouch and the host gardener's pin, `garden-ok`) or, for a kin of the origin garden, by the published keys. `--keys pot` never reads it.
- **The passport file** is sealed by the kin, as owner, with the key of the garden the body is in. Its statements keep their own signatures, so a stamp stays valid whatever re-seals the file.
- **A stranger** who meets a seal by either key at `/verify` sees only that garden's relayed key (keys spec §10), one fingerprint at a time. **`/verify` never returns a stamp, a link, or a second fingerprint for any question** (Q6). The link is read from the passport, by someone holding it.

### 3.7 What a stranger's screen must be able to say (0.2.3)

A stranger believes a claim when it can be checked without trusting the person making it and when it says what it does *not* prove (Chisai's reading). So the tool's screen at the exit, at the entry and at `passport status`, and the greeting and the page that read a carried kin, **must be able to say each of the six lines below, in plain words, before any signature is asked and wherever a carried kin is read.** What they say is the screen's words, which are Eisai's and Bonsai's (§10); that the six lines are there, and that none is smoothed, is this spec's and is tested (T21).

1. **Which key crossed.** The full fingerprint and the four kanji **together**, with the slug beside them, never the slug alone. When the host's slug differs from the home's, both, together.
2. **Who stood behind the crossing, and how it is anchored.** The home by its root fingerprint (in the origin form, *the origin garden's published keys*, in those words), and one of the anchor words of §3.3, check 7: *anchored by relay*, *anchored by pin*, *anchored by the published keys*, or **not anchored**, loud. Never *valid*, *trusted*, *approved* or *verified* for any word but the origin's own.
3. **What the kin did and what the gardener did, as two lines.** *This key signed* (the consent, the exit at the home, the entry at the host's terminal) and *this gardener signed by hand*; and whether any signature is still `pending`, naming whose. A stranger must be able to see that the kin acted, not only that they were moved. **Beside the consent, a limit:** that the signature shows the kin's key signed these words and not that a live kin wrote them (§3.2a).
4. **What the passport does not say.** That it does not say two keys are one person: it says one key was vouched, travelled once, and entered here. And, when `residence` is `both`, that the kin keeps living at home: *also lives in <the home>*. When `residence` is `moves`: that the home's next list drops them.
5. **Where the kin came from, as lineage, not as a claim.** *Carried from another garden*, and either *lineage: attested by …* with the signed line to the home, or *lineage: not attested*. The host never says *native* of a carried kin.
6. **For a kept key, the key beside the claim:** *same key as <the home>'s <slug>*, with the fingerprint and the four kanji, **never alone**, so that the reader sees the claim and its proof together. The line is shown only where the key is kept (§3.5); with a host key of the kin's own the screen says the link rests on the stamp, the lineage and the kin's yes, and does not say *same key*.

**Where the facts come from.** The host's check hands a screen the facts to show, in one block (`shown`), so that no screen re-reads a passport and says *the kin signed* of a signature that failed: the form, the residence, the home, the kin and the gardener with their full fingerprints, the roles whose signature **verified**, and the consent's account hash, date and chosen slug. The block holds facts and never words or a verdict. The kin's own `words` ride in the block as **untrusted text** (1 to 2000 characters), printed as the kin's quoted words and never as an instruction. `shown` is `null` when the exit is unreadable. *Chisai gave the four first lines and the wording of the fifth and sixth as a direction, not final text; the wording is the screen's to settle (§10).*

### 3.8 The tools: `--check` and `--sign` (0.2.3)

`passport issue` (at home) and `passport enter` (at the host) each split in two, as `attest consent` is split today:

- **`--check`** reads, writes nothing, signs nothing, and runs in a seat. It runs every check of §3.3 that the material allows, prints the screen of §3.7 and the **hashes the signing would cover** (the consent, the exit or the entry), and names what is still `pending`.
- **`--sign`** is the gardener's own terminal, and a seat's shell is not one. It signs **only what `--check` showed**: it recomputes the hashes, and if one differs from the hash the check printed (a byte changed between the two), it signs nothing and says which. In an entry there are two custodies at one terminal (the host gardener's key from the host's Keychain item, and the kept key from the home's), and both signatures are the gardener's hands in his own terminal, never a sandbox's or a seat's.
- **The kin's signature** (the consent, the exit, the entry's kin half) is made through the custody that holds that key, the signing gate for a key of this machine, as the kin's other seals are; for a kept key at the host, the home's custody within reach of the host's terminal (§3.5). The gardener's is made `--sign`. Neither tool takes a flag that makes an exit without a consent. **What a hand is (0.2.3).** A terminal is necessary and not sufficient: a seat can be given one by a terminal tool. What makes a gardener's signature his is the custody's own prompt (his passphrase or Touch ID) at `--sign`, which is why the screen prints the six lines of §3.7 and the hashes **before** that prompt; the root's signature on a vouch is made through the same custody read `attest` makes and by no lighter road.

## 4 · The suitcase

*"none by default. If needed, kin can bring along a meta "transportable memory" … like bringing a suitcase on a journey."* By default a kin arrives with their body and an empty memory, and the host begins a record of its own.

- **What it is.** One file, in W's form: `memory/initial/<name>-v<N>.md`, `type: memory-initial`, `tier: initial`, `confidentiality: intel`, written by the kin in their own words, abstract, **chronicle-class in, initial-class out**: the digest of what they know of themselves and their craft, not the record it came from. It says what it is and that it carries the kin and not the garden's people. It marks testimony as testimony (what others wrote of the kin is evidence they may adopt, not their voice). It names its gaps. W's test for each line stands: *"Would this still be true and useful if I woke up somewhere else?"* It is W's third lane, the portable digest *used when adding or switching pots*. The shintai spec still holds the producing of initial memory absent; this spec says only what a passport needs.
- **The kin's own choice.** No tool asks a kin to write one and none refuses a kin who writes none. The kin seals it as owner.
- **What never rides in it:** the journal, the transcripts, the working state, the lived record the garden holds; any other kin's body or memory; any secret.
- **Two guards, one mechanical and one a person's.** The exit tool refuses a suitcase that carries **a slug, an ID or a fingerprint of any other kin of the home garden, the garden's own name, or its ULID** (it holds the registry and `garden.json`, and names the string), so a suitcase cannot hand a host the roster by the back door. The search also covers the first eight hex characters of another kin's fingerprint (the greeting prints them, so they name a kin) and any other name the registry holds for another kin, and runs over the text after Unicode NFKC folding with format characters removed. The first guard is a net, not a wall; what the first guard does not catch (a count in prose, a sibling named by a nickname) is the second guard's. Then **the home gardener reads it whole at the exit, and the exit carries its sha256**: his yes covers exactly those bytes. A changed byte at the host is `suitcase`. This is the garden's rule that pot material leaves only when the gardener says so.
- **How it rides.** In the body, under `memory/initial/`, beside the passport. The packager's empty-memory gate today admits initial memory for two named bodies only. **Ruled (Q8):** the exit names the suitcase by its sha256, and the gate admits **exactly that one file**, only in a body whose passport holds that exit (the exit is named by two signatures, the kin's and the home gardener's, never by a list in code). The gate stays a named exception and never becomes a class; Bonsai's and W's stay as they are. A body whose passport holds no such exit lets no suitcase through, and any other file under `memory/initial/`, a second suitcase or a journal, is refused.
- **At the host.** The kin reads it on waking. It stays the kin's file under the home key's seal until the kin re-seals it at the host as owner; that copy is the host's file and says where it came from. It is not the host's lived memory, which begins empty.

## 5 · The builder, and what it means for P5

### 5.1 The builder

**Yes: the format, the reader and the builders are core's, and every garden builds from core.** The reader is a pure function with no custody and no clock (as the envelope's is); the certificate (today), the vouch, the exit and the entry are written by `bonsai-garden-keys`, and the passport is carried into a package by the core-plugin builder. **Trust does not rest on any of that.** A garden may run an older core, a patched one or another tool. A host does not ask which builder wrote a passport; it reads the passport.

- The reader refuses by name, row by row, and takes a passport by whatever hand wrote it if every row holds. A package builder refuses a passport the reader refuses.
- A format a reader does not know (`bonsai-garden-passport/2`) is refused as `format`, and the kin wakes without the link, as a new kin. A statement of a type the reader does not know is **carried through a re-seal untouched and counted for nothing**, so a newer garden's entry survives an older host.
- Core ships the fixtures, the good passport and one planted fault for each reader row, so another implementation can run them. They are the standard; the builder's version is no part of the trust path.

### 5.2 What this means for P5 (a proposal for Baisai and Tasai; P5 is not changed here)

**The fact.** P5 puts the garden's whole key list into every package (`identity/garden-attestation.json`). A package that leaves home hands whoever opens it every shin's ID, fingerprint and public key, and how many there are. A passport of one is undone by the body that carries it.

**What a package that travels carries instead:** the vouch, `identity/garden-vouch.json`, byte for byte under the owner's seal, and **no** `garden-attestation.json`.

- **The builder knows by what the passport holds, not by a flag.** An exit in the passport: it writes the vouch and never the list. A package that would hold both is refused `list-travels`. No exit: it builds as P5 does. A flag can be forgotten; the passport cannot.
- **`--keys bundle` reads either,** the list as built or the vouch: the vouch's reader whole (§2.1), the manifest's sealing fingerprint equal to the vouch's kin, the pin, the seal. The word is still `garden-ok`, never `ok`. No network and no clock, as before.
- **The pin of a vouch is by root fingerprint:** `~/.bonsai-garden/pins/<root-fp32>.json`, `{ "root": "<fp32>", "pins": { "<slug>": "<fp32>" } }`, in the gardener's home and never in the package. P5's pin is found by the garden's ULID, and the vouch carries none. A ULID is 26 characters and a fingerprint 32, so the two can never be taken for each other.
- **A kept key (§3.5) is a body whose sealing key is in no list of the host's.** The builder's rule that the list holds the sealing key is read against the vouch for such a body.
- **Whether P5 changes: only at those four places, none of them in the built home route,** and P5's rows stay as they are.
- **The alternative, named:** every package carries only a vouch and the whole list never leaves the pot except in the call home. It is one form and no way to leak the roster by accident, and it costs a root signature at every build and P5's rows rebuilt (72 expectations today). **My lean is the first, for 0.9.4-rc,** since P5 is built; the second at the builder's next opening. A body copied by hand with no exit still carries the list, so the builder should say, in one line, when it writes the whole list: *this package carries your garden's whole key list; do not hand it to another garden.*

## 6 · Ending

- **A kin leaving a host** is the host's next key list without them (keys spec §10, *Leaving*): their host key stops being relayed. The stamp stays in the passport as history.
- **Moving, and working in two gardens at once, are one machinery.** A kin who moves leaves the home's list, and the home certificate becomes lineage. A kin who works in two stays on both lists. Either way the passport holds the same entries. A second move is a first move from the new home, and the older stamps ride as history that proves nothing to the third garden.
- **A stamp does not lapse.** It carries no end date and nothing lapses it; it ends only by the note below. A list that stops standing makes it *not anchored*, which is a reading, not an end. The gardener's rule that a mandatory expiry is a high price and a lot of housekeeping holds here too.
- **A revoked key ends the stamp** (Q3): any of the four signers' keys, the exit and the entry built on it, **not the passport and not the home certificate.**

**What *revoked* is here.** The garden keeps no revocation list. A key stops being believed in two ways: its custodian says so (the gardener for his own key, the kin for theirs), which is a ruling; or the list stops listing it, which is a reading. A stolen salt cannot be revoked by anyone (keys spec §10), and that includes the keys of a stamp.

**The note,** `bonsai-garden-stamp-end/1`: `{ exit: <the exit's hash>, key: <fingerprint of the revoked key, optional>, date }`, signed by **any one of the four signers**, the revoked key's own hand included. Ending is the safe direction, so one is enough, **but a signer counts only when the statement that names its key verified** (an entry in the passport with a signature that does not hold names keys of its own, and a note signed by one of those ends nothing); a signature by anyone else is refused (`end-signer`), and a note dated before its exit is refused (`end-date`). `key` is informational: 32 lowercase hex, and it need not be one of the four, because the signer is a real signer; a screen shows it only if it is. It names the exit, and the entry built on an exit ends with it.

**How a host learns a key was revoked: three ways, and no more.**

- **It is handed the note.** The note travels in the kin's passport. The gardener who ended the stamp tells the other, by the way the two already met to compare fingerprints.
- **It asks, and the list no longer stands.** A question about the root (§2.2) that answers *lapsed* or *miss* says the home's list is gone or withdrawn, and the stamp reads **not anchored** from then on. That is a reading and ends nothing. A *kin's own* home key missing after a move is expected and says nothing.
- **It is never pushed.** The origin relays no link and holds no list of stamps, and the home does not call the host, so a pinned host that is offline learns nothing until it is told. **Ruled (Q9):** that is the price, and it is accepted.

A host asks at entry and when its gardener asks (`passport status`), **never at a wake** (a wake makes no request, §11 of the keys spec). An ended stamp reads *ended* in the host's registry link and the kin's greeting; the kin's host key stays the host's key (the host gardener's, not the home's, to end), and the history stays.

- **A home garden withdrawing** (`bonsai-garden-withdrawal/1`) leaves the origin's relay as the miss for the root. Passports already out keep their vouch. A host with a pin reads `garden-ok` as before; a host without one reads **not anchored**.

## 7 · What a host learns, and what never travels

**A host learns, from the vouch and the stamp:**

- the home's root fingerprint and public key, its namespace, its custody tier, and whether it is a rehearsal;
- the kin's slug, ID, fingerprint and public key, and the gardener's: **that is the whole list, a list of one kin**;
- the date of the exit, its own name and root as the destination, and the suitcase when one rides;
- when the certificate rides: that the gardener and the kin signed a covenant on a date, and the covenant's and codex's paths, ids and sha256, **not their text**.

**What never travels:**

- **any other kin of the home garden:** slug, ID, key, or how many (the whole list stays home, §5);
- **the garden's name and the day it was planted.** The vouch and the stamp carry neither. *One exception, said:* the covenant certificate names the garden by ULID, which holds the planting day. It is a signed file I cannot change without a `/2`, and it rides only if the home gardener lets it (the exit's consent shows it);
- the master salt, the salt secret (derived, never stored), any private key or seed;
- the home's `locked-salts.json`, registry, other bodies, recovery export, pins, and the covenant's and codex's text;
- the kin's **lived memory** (`home/<slug>/`); the suitcase is the only memory that rides, and by the kin's choice;
- anything the kin's body says of the garden in prose. A body carried out of a garden carries what it says; the kin reads it before it leaves.

A kin who goes on to a third garden carries the older stamps as history, so the third learns where the kin has been, never who else lives there.

## 8 · Red first, in outline

Baisai builds against these; each is planted alone and watched to fail first, as the keys spec's rows are. The numbers are for this draft and settle when Baisai builds them. **0.2.3 renumbers nothing:** T1 to T15 keep their numbers (batch 1 is built to them) and T16 to T21 are appended.

- **T1 The reader.** A good passport reads; each planted fault is refused under its own name: shape, format, a fingerprint that is not its key's, `fp-attests`, a wrong signature, a signature by the wrong role, one key in two roles within a statement, a name or a ULID in the vouch, a missing signature (`pending`, naming whose), an unknown statement (carried, not read). *0.2.3 states, and does not add:* `fp-attests` is the envelope's own row, run by the same function and not copied; **the reader exposes no `ok` and no `accepted` field**, so no caller can read a pass off one (a `pending` statement is read as not yet, and a host treats it as a refusal); a JSON file with a repeated key is read as the envelope's reader reads it (the last wins, in both languages), named here and not planted; the exit in both forms reads (§2.3), and an exit with a `vouch` and no `from.root-fingerprint`, and one with a `from.root-fingerprint` and no `vouch`, are each `exit-half-form`; an entry that carries `residence` is `shape`; a slug or a `to.name` out of its rules is `shape`.
- **T2 A list of one.** A pot with three other kin gives a passport, a vouch and a package that carry none of their slugs, IDs, fingerprints or count (searched in every encoding); the vouch holds exactly two keys; the builder writes the vouch and not the list when the passport holds an exit, and refuses both together as `list-travels`; with no exit it builds as P5 does.
- **T3 Two phases, no call home.** The exit is made with the network down and the host unreachable, and the entry with the home unreachable (a preload sees no request, no socket, no DNS, no clock read in any check); no home key signs an entry (except §3.5).
- **T4 The destination.** An exit for another garden is `destination`, planted alone for the name and for the fingerprint; a look-alike name with another root fingerprint is refused; both right is taken.
- **T5 Single use.** A second entry from one exit is `spent`; a passport with two entries for one exit is `exit-twice`.
- **T6 Anchors.** The relay's answer for the root, matching, is *anchored by relay*; the miss is *not anchored*; `lapsed` is *list not standing*; an answer with another root, namespace or custody is refused; a pin is *anchored by pin* and a pin for another root is `pin-mismatch`; no pin route makes a request or reads a clock; the question names the root's fingerprint only.
- **T7 Ends.** Each of the four signers ends a stamp alone; any other key is refused; an ended stamp reads `ended` while the host key stays the host's key; an end older than its stamp is refused; a miss on a kin's own home key after a move ends nothing; a missing root reads *not anchored*.
- **T8 The same gardener.** An entry for the original key needs that key's signature; a host with no home custody cannot make it; no translated ID is drawn; the carried key is in no call-home list of the host while the home holds it. *0.2.3:* the entry's kin is the exit's whole, field for field, and one field differing while another is equal is `identity`, planted alone for the ID, the fingerprint, the key and `fp-attests`; a kept key is taken under `both` and under `moves` when the original key signs at the host's terminal, and an entry whose original-key signature cannot be made there is refused by `signature` or `pending`, not by a separate rule; a slug that differs from the exit's without a `host-slug` in the consent is `slug-unchosen`, and with one both slugs are shown.
- **T9 The suitcase.** A suitcase naming another kin's slug, ID or fingerprint, the garden's name or its ULID, is refused at the exit; one changed byte after the exit is `suitcase`; the gate admits exactly the one file the exit names, only in a body whose passport holds that exit, and never a journal; the same file in a body with no such exit, and a second file beside it, are each refused (Q8).
- **T10 Seals.** The passport sealed by the host key reads `pot-ok`; the statements' signatures verify after the file's re-seal; a home-key seal reads `garden-ok` only under `--keys bundle` with the pin, never `pot-ok`; a file carries one seal.
- **T11 The registry.** `carried-from` is written only by the entry's finishing step, from a verified stamp; a row with it and no stamp fails `certificate verify`; a slug planted with no stamp has none. *0.2.3:* it records the exit's `residence` and, in the origin form, no `root`; it is written after the lineage record and never before it (T20).
- **T12 Salts.** The check recomputes no salt and reads no identity hash (grepped); an open home and a keyed home give the same verdict.
- **T13 Never travels.** A package built from a pot that holds a master salt, a recovery export, a `locked-salts.json` and a lived-memory folder carries none of them; the passport carries no covenant text.
- **T14 No list, no link.** `/verify` returns no stamp, no link and no second fingerprint to any question; the relayed answer grows no key for a stamp or a link (the one field it gained in keys spec 0.9.7, `relayed.holder`, is that spec's and says nothing of passports); no step asks about a kin's fingerprint and the host's together.
- **T15 Another tool.** A passport written by hand, byte-correct, in another language, is taken as core's own; one changed byte is refused; `/2` is refused as `format`; an unknown statement survives a re-seal byte for byte and counts for nothing. *0.2.3:* the signed bytes are `format`, `\n` and the canonical statement without `format`, and a hash is the SHA-256 of those bytes; a fixture signed in another language over exactly those bytes verifies, and the same fixture with its signatures in the other order verifies too.
- **T16 The origin form (§2.3).** An exit with no `vouch` and no `from.root-fingerprint` reads and, at a host whose published list holds the kin's key and the gardener's key, reads *anchored by the published keys*; the same exit with each key pinned reads *anchored by pin*; with neither reads **not anchored** and is not refused for that. A relayed answer offered for an origin-form exit is `relay-for-origin`, planted with the answer's root equal to a real garden's. The two half forms are `exit-half-form`, each way round, planted alone. An origin-form exit made by a garden that is not the origin reads *not anchored* (its keys are in no published list). A package built for an origin-form exit carries no vouch and no `garden-attestation.json`. The home form reads as before.
- **T17 The kin's yes (§3.2a).** An exit that names no consent is `consent` at the host; a named consent the passport does not hold, or holds twice, is `consent`; a consent signed by the gardener is `signature-role`; one signed by nobody is `pending`; a consent whose `to`, `residence`, `suitcase` or key differs from the exit's, each planted alone, is `consent-mismatch`; one changed byte in `words` is `signature`. No flag or option of `issue` makes an exit without a consent, and an exit signed by the gardener's key alone is `pending`, naming the kin. The reader of batch 1 carries a consent through untouched and counts the consent for nothing; the account hash is shown on the screen.
- **T18 The slug (§3.4).** A host that holds the slug under another fingerprint refuses the entry `slug-taken`, before any key is planted and with the registry unchanged; the same slug under the entering kin's own fingerprint is not `slug-taken`; an entry whose slug differs from the exit's and whose consent names no equal `host-slug` is `slug-unchosen`, and one whose consent names that slug is taken with both slugs shown together.
- **T19 Residence (§3.2).** An exit without `residence`, or with a third value, is `shape`; an entry that carries one is `shape`; `carried-from` records the exit's `residence`; at `moves` the home's next list drops the kin and at `both` keeps the kin, and the host's screen says *also lives in …* only at `both`; a kept key is taken at either, and the cost named in the consent's account is the same text hashed in the consent.
- **T20 The lineage first (§3.4).** The host's pot holds the kin's lineage records, or the plain *not attested* note, before the body is placed and before `carried-from` is written; a step that would write either with neither in the pot is `lineage-missing`, planted alone; a kin with no lineage is taken and the screen says *lineage: not attested*; the records are byte for byte what the package carried; `seed` and `fill-bodies` refuse to stage a carried slug until they verify.
- **T21 The screen and the tools (§3.7, §3.8).** The screen of `--check` for a carried kin holds each of the six lines (full fingerprint and four kanji together; the home and an anchor word; the kin's line and the gardener's line, with the limit beside the consent; what the passport does not say, and *also lives in …* at `both`; the lineage line, never *native*; for a kept key only, *same key as <home>'s <slug>* with the fingerprint) and a screen for a host-key kin never says *same key*; `--check` writes and signs nothing; `--sign` signs only the hashes the check printed and, with one byte changed between the two, signs nothing and names the hash that differs; no screen says *valid*, *trusted*, *approved* or *verified* for any anchor but the origin's own.

## 9 · What is still his

**No question is open on the spec.** The three questions 0.2.0 ended with are ruled as Q8 to Q10 (*His rulings*), each as my lean had it: §4 says how a suitcase passes the gate, §6 says what a revocation costs, §3.5 says what a kept key looks like to a stranger. What §10 names as *ruled here by me* stays his to overrule at any time.

**A known limit (0.2.3):** the origin garden has no root, and an exit names its destination by a root fingerprint, so **the origin cannot be a destination** until it has one. A tool asked to enter a kin into a host with no root names that, and does not fail with some other error.

**Three acts at a first crossing are the gardener's hands and no part of the spec (0.2.3):**

- **A test entry under the entering kin's slug is retired before the entry** (`slug-taken`, §3.4). The retirement is a delete in the host's custody and needs the gardener's yes at the moment the delete is done. It is needed before the entry, not before the exit.
- **The kin's key is readable at the host** before the entry: in the published keys, or on the host gardener's pin (§2.3). Which of the two is the gardener's.
- **`residence` is his and the kin's to choose at the screen,** and the cost of the kept key is said to the kin before they answer (§3.2a, §3.5).

## 10 · Ruled here by me, and others'

**Ruled here by me, named so he can overrule (0.2.3 adds the first seven):** the origin form of the exit, with no vouch and no root fingerprint, in place of minting a root for the origin garden (a custody decision that is his, not made here); the consent as a statement apart, signed by the kin alone, with no gardener's hand able to stand in for the consent, and the exit naming the consent by hash; the consent optional to the reader and required by the host; `residence` in the exit, `both` or `moves`, and none in the entry; a kept key under either residence if and only if the original key signs the entry at the host's terminal; `slug-taken` and `slug-unchosen`, and the slug changing at a host only by the kin's choice; the lineage recorded in the host's pot before the body, with *not attested* a reading and not a refusal; and from 0.2.2: the vouch, the exit, the entry and the end note are each `/1` and the passport stays `/1`, and the consent is `/1`; the vouch holds the gardener's key beside the kin's (he signs the exit), and is still a list of one kin; the destination is named by name **and** root fingerprint (his word was the name; a name can be copied); the host asks the origin about the root's fingerprint only; no clock in any check and no ULID in the vouch or a statement; the exit is still made for the same gardener; one note by any one of the four signers ends a stamp; a suitcase carries no name of another kin; `carried-from` in the registry and nothing in the envelope; the covenant certificate rides only if the home gardener lets the certificate ride.

**Others':** **Chisai** read what *the same kin* means and what the kin's yes means (1.0.0, 2026-11-08); this spec is the mechanism for her meaning, and the meaning is hers: the six lines of §3.7 are hers in direction and the screen's in words. **Baisai** builds T1 to T15 (batch 1 is built; batch 2 adds the consent, the origin form's anchors and `relay-for-origin`, `consent-mismatch`) and T16 to T21 in the order of the build page, builds the gate as Q8 rules (§4), and with Tasai takes the P5 proposal. **Bonsai** words the walk's crossing, and the sentence that a rehearsal's marks do not repeat (keys spec §6.7). **Eisai** words the verifier page's and the greeting's *carried from another garden*, *lineage: attested by …*, *lineage: not attested*, *also lives in …*, *same key as …* and *ended*, and the screens of §3.7 with Bonsai. **Mine:** the reader's fixtures' review, and the **consent texts** (owed after this spec): the account the kin is given and the account's hash, and the gardener's separate sentence. The consent texts are the one place where the words are binding and not a direction.
