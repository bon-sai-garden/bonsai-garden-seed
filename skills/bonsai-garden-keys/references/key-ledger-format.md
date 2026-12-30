---
id: 01MAP8XV5HTR7SRE65G38XP23R
title: The root certificate, the key ledger, the frozen set and the counter-sign, as bytes — key architecture v2, C1 (draft for the trust machinist's reading)
type: reference
tended-by: baisai
created: 2026-12-25
updated: 2026-12-28
status: draft
related: [01MABMC0P2Y219MFFNF1F0E334]
---

# The root certificate, the key ledger, the frozen set and the counter-sign, as bytes

**Status: draft 0.20.0, 28 Dec 2026. The gardener agreed to the root certificate (H13) on 27 December 2026. That covers the form:
it creates no key and starts no build or cutover. The format is frozen since 0.10.3, except for the bond, which
is not written yet, and S55. A rule, field, verdict or existing vector changes only on the trust machinist's written ruling. This
version carries their rulings after the freeze: R1 to R42, A1 to A12 and B1 to B14 (*Ruled by the trust machinist*). Do not build
from an earlier head.** It turns
`rituals/specs/spec-key-architecture-v2.md` §4.2 to §4.7 into bytes and rules. The vectors are `fixtures/key-v2-vectors.json`,
made by `key-v2-vectors.mjs` from the fixture keys alone; `test-key-v2-vectors.mjs` holds them. A case that carries `open`
waits for a ruling: do not build against it yet.

**The ids in the vectors' seals are made by a formula, on purpose.** A seal tool refuses them, as it refuses every typed id, and gets no
exception for them. No verdict here depends on an id.

Case numbers in brackets, such as (S24), name the vector that holds a rule. A ruling is always called one ("ruling R17"): cases have
the same letters, and case R17 is something else.

## Bytes

**Canonical JSON** is RFC 8785 for the values used here: keys sorted by UTF-16 code units, no whitespace, strings as
ECMAScript writes them, **integers only**. A float, -0, an integer outside −(2^53 − 1) to 2^53 − 1, or a lone surrogate is refused
(J1 to J7).

**At most 64 objects and arrays stand inside one another** (ruling R36). The outermost one counts, a value inside does not. Anything
deeper has no canonical form (J8, J9). So a document is `not-canonical` (D76, D77), any other paper gets its word from the table below,
and an answer is `answer-refused`, `verifier-key` (A26, A27). None of the papers here comes near the limit. Without one, each reader
would stop at its own depth, and some with no verdict at all.

**A signed document is its canonical form, byte for byte, with nothing before or after it.** A reader parses the bytes,
writes the result back in canonical form, and refuses the document when the two differ: `not-canonical`. That one rule
refuses duplicate keys, a byte order mark, trailing bytes, whitespace, other escapes, other number forms and bad UTF-8 (D02
to D09, D41). It covers every document below. Most vectors show them parsed. The `document` cases and the table `papersAsBytes` give
a file's own bytes, in base64. A case names such a file as it names a parsed paper.

**Every paper that is read from a file is read so** (ruling R37). One that is not canonical gets the paper's own word for a wrong form:

| Paper | Word | Cases |
|---|---|---|
| certificate, ledger | `ledger-refused`, `not-canonical` | D02 to D09, D41, D77 |
| frozen set | `frozen-set-malformed`; beside an anchor `other-set` | S151, K14 |
| proof | `proof-malformed` | S153 |
| counter-sign | `countersign-missing`, `malformed` | C27, C28 |
| succession | `succession-refused`, `malformed` | N28 |
| re-attestation | `re-attestation-refused` | R18 |
| anchor record | `anchor-refused`, `malformed` | K16 |
| the site's pin | no pin | S155 |

**A file that is there is there,** also when it holds only `null`. The words for a missing paper are for no file at all. Such a file gets
the same words (S152, S154, S156, C29, N29, R19, K15, K17), but for a certificate or a ledger: `null` is its own canonical form and only
the shape is wrong, so that is `ledger-refused`, `malformed` (D78, D79).

**Two texts are equal only when their code points are the same, one by one** (ruling R40). No verifier normalizes a text, neither before it
compares nor before it writes the canonical form. An accented letter can be one character (U+00E9), or a letter and an accent after it (U+0065
U+0301). They look alike and are two texts, each good form. This holds for every comparison here: a holder with a seal's `signer` (S157,
S158), with a statement's holder and with a later ledger's (S159), a garden, a role, a format line, and the keys of an object (A28).

**A `\u` escape has exactly four of the characters `0` to `9`, `a` to `f` and `A` to `F`, and a number has only the digits `0` to `9`**
(ruling R41). Full-width digits, any other script's digits, an underscore and a sign are none of them. A text that has one is no JSON: a
document is `not-canonical` (D80), another paper gets its word from the table above, an answer is `answer-refused`, `verifier-key` (A29, A30).

**Every field has one spelling.** Any other is `malformed` (D10 to D47, D50 to D65, D71, D73, D75):

| Field | Form |
|---|---|
| fingerprint | 32 lower-case hex: the first half of `sha256(public key)` |
| public key, sha256 | 64 lower-case hex |
| `holder`, `garden`, `release` | any text that is not empty (D39) |
| `file` | 128 lower-case hex (blake2b-512) |
| signature | 64 bytes in padded standard base64, 88 characters, that re-encode to themselves |
| time | `YYYY-MM-DDTHH:MM:SSZ`, a day and an hour that exist, from `0001-01-01T00:00:00Z` to `9999-12-31T23:59:59Z`: there is no year 0000 (D75) |

A fingerprint that is not its public key's is `malformed` (D17). Objects carry exactly their listed fields, null where one does not
apply. A signature whose S is out of range is refused
(RFC 8032 §5.1.7; D12).

**Every sorted list is strictly ascending, and strings compare by UTF-16 code units,** as canonical JSON sorts its keys. A
list in another order, or with two equal items, is `malformed`. Swift and Python sort by code point unless told otherwise, and
the two orders part once a name holds a character past U+FFFF (C14, C15).

**A public key is one point on the curve, spelled one way, and not of small order.** Under a key of small order one signature
holds over many messages, and nobody needs a private key to make it. Signature libraries do not agree on which such keys they
refuse, so the document is refused before any signature is read. With `y` the little-endian integer of the 32 bytes, the top
bit cleared:

1. `y` is below 2^255 − 19 (D60 to D64);
2. `y` is not that of one of the eight points of small order, whatever the top bit says (D50 to D59, D46):
   0, 1, −1, or the `y` of one of these two:
   `26e8958fc2b227b045c3f489f2ef98f0d5dfac05d3c63339b13802886d53fc05`,
   `c7176a703d4dd84fba3c0b760d10670f2a2053fa2c39ccc64ec7fd7792ac037a`;
3. (y² − 1) · (d·y² + 1) is a square, so that the point exists (D65).

**What a signature covers** is `<format>\n<canonical JSON of the body>`, in UTF-8. The format line is the domain: no signature
passes as another format's.

**A seal keeps seal v2's own form.** Its fields are `format`, `id`, `signer`, `role`, `fingerprint`, `timestamp`, `algorithm`, `target`,
`file-hash`, `signature`, and `open` where a seal has one. Its signed bytes are `bonsai-seal-v2`, a newline, then the canonical JSON of
every field but `signature`. The master is seal v2's own document, `skills/bonsai-garden-sign/references/seal-v2.md`. A seal reaches
this format only after its shape has passed seal v2's check.

**An open seal** beside the changed file is `rejected`, `file-hash`: the bytes are not the sealed ones (S136). The seal tool keeps its own
state on top. When seal v2's check says `open`, the tool asks what the key's word is worth, giving the seal's own `file-hash`. Only
`ok` lets it say `open`. An ended key's open document is refused, and its owner re-seals it. `open` never counts in anything that
leaves the garden.

**A document's hash** is the sha256 of the bytes its signatures cover. Documents name each other by it.

## Who signs what

| Document | Signed by | Lasts | Holds |
|---|---|---|---|
| Root certificate | garden root | about 5 years | the keys in office |
| Ledger, ordinary | person key | about 180 days | every other key |
| Ledger that opens an epoch, or first names a frozen set for a key | garden root **and** person key | the same | the same |
| Frozen set | garden root **and** person key | no end | what existed under the ended keys |
| Counter-sign | person key | no end | one release |

The root stays offline between certificates. The person key alone can retire or revoke a kin key the same hour. A stolen person
key could sign a false ordinary ledger until the root replaces it (S110), and then the garden recovers (*The repair*). It could not rewrite the past: that needs the root (S67).

## The root certificate (`bonsai-garden-root-certificate/1`)

```
{ certificate: { format, garden, seq, issued, expires, previous, keys: [entry, …] }, signatures: [{ role, fp, sig }] }
entry = { fp, pk, holder, role, status, from, until, since, successor }
```

It lists exactly one `garden-root` and exactly one `person` key, both active (D42, D44), any number of `verifier` keys in any
status, and any `recovery` key. A root or person key that has ended is listed by the ledger instead.

It carries the garden root's signature **and no other:** a signature of any other role, or a second one, is `malformed`, even when
it holds (D47). With none at all it is `garden-root-signature` (S20).

## The ledger (`bonsai-garden-key-ledger/1`)

```
{ ledger: { format, garden, epoch, seq, issued, expires, previous, certificate, keys: [entry, …] },
  signatures: [{ role, fp, sig }, …] }
entry = the certificate's nine fields, and { epoch, frozen, bond }
```

- **`certificate`** is the hash of the root certificate the ledger stands under. Another one is `certificate-mismatch` (S72),
  and so is a ledger that names another garden than the certificate does (S131).
  A new certificate therefore needs a new ledger the same day.
- **`epoch`** is 2 or more. The derived era is epoch 1 and has no ledger (D33); the first ledger opens epoch 2. A key of epoch
  1 is never active (D34). An entry's `epoch` is never above the ledger's: above is `malformed` (D32).
- **`frozen`** is the hash of the one frozen set that covers this key, or null. An active key has none (D35).
- **`bond`** is true on a companion's key that speaks only with a bond (§4.7). On any role but `kin` that is `malformed` (D31).
- **`signatures`** are in the order garden root, person, each at most once (D15).

### Both documents

- **`holder`** is the name a seal gives as its `signer`. A key speaks only under its own holder's name (S52).
- **`role`** is one of:

| Role | Listed by | May seal or sign a statement |
|---|---|---|
| `garden-root` | certificate; once ended, ledger | yes |
| `person` | certificate; once ended, ledger | yes (S05) |
| `verifier` | certificate | no (S53): the site's answers and receipts only |
| `recovery` | certificate | no (S57): reserved |
| `kin` | ledger | yes; a kin may have several active keys, one for each host |
| `principal` | ledger | no (S54): companion bonds only; there may be several |

  A role in the wrong document is `malformed`: a ledger never lists a `verifier` or a `recovery` key (D22, D38), nor a `garden-root` or
  `person` key in office (D36).

- **`status`** is `active` (no `until`, `since` or `successor`), `retired` (`until` set) or `revoked` (`until` and `since` set;
  `since` is the moment trust failed). At a cutover, `until` of the old key and `from` of the new one are the instant the
  signing hold began.
- **`successor`** names another key of the same holder and role in either document, or null (D30); never itself (D74). No key stands in both (D37).
- `keys` is sorted by `fp`.
- **`seq`** counts up from 1 and a number is never used twice. A document that was signed and never published has spent its
  number. **`previous`** is the hash of the last *published* one, and null only on the first one published, whatever its
  number (S97). A document with `seq` 1 has `previous` null; anything else is `malformed` (D26).

- **How long.** `expires` is later than `issued`; equal is `malformed` (D25). From `issued` to `expires` is at most **200 days** for
  a ledger and **1,900 days** for a certificate (D70 to D73).

### Where the root pin comes from

A stranger's certificate and ledger are consistent with themselves (S24). So the root is pinned from outside, and never taken
on the certificate's word (S31). There are two sources:

1. **The release's own pin**, `{ garden, root }`, inside the verifier.
2. **The site's pin**, for a verifier whose release has none:

```
{ pin: { format: "bonsai-garden-root-pin/1", garden, root, issued, expires }, signature: { fp, sig } }
```

It is signed by an answer key the verifier was **built with**. A pin with any other signature, for another garden, or at or
past its `expires` is no pin (S32 to S34, S36, S133). Nor is one whose `expires` is not later
than its `issued` (S139), or that runs for more than 200 days (S123, S124)
or is dated more than 24 hours after the verifier's clock (S125, S126). And a key known only from the certificate being judged does not count (S33).

- **A pin for another garden is no pin, whichever source it comes from** (S36).
- **A pin is always judged by the verifier's own clock,** also when a shipped certificate is judged as of an earlier day (C17). It
  says which root this verifier trusts today, and is no part of a release's past.
- When both name a root and the roots differ, everything is refused: `root-pin-conflict` (S30).
- When only the site names one, it is used, and the verdict says so: `pin: "site"` (S35).
- **A pin from the site carries no ledger past epoch 2:** for that ledger the site's word is no pin, so it is `no-root-pin` (S94). A
  later era's root comes in a release. Otherwise whoever holds
  the site's answer key could start a new era.

### Freshness, and what may not change

A verifier keeps the last certificate and the last ledger it accepted, **whole**: the rules below need every entry's `status`
and `frozen`. One with no memory starts from the pair bundled in its release. These are refused, for either document:

| Case | Reason |
|---|---|
| a lower `seq` than the accepted one | `seq-behind` (S41, S46) |
| the same `seq`, another hash | `seq-fork` (S43, S47) |
| the next `seq`, whose `previous` is not the accepted hash | `chain-broken` (S45, S49) |
| a higher `seq` with `previous` null | `chain-broken` (S99) |

**Two exceptions:** a certificate under a new root that a release pins (*Replacing the garden root*), and a ledger under a new
person key (*The repair*).

And for a ledger, **across any gap in `seq`** (S92, S93):

| Case | Reason |
|---|---|
| an earlier epoch | `epoch-behind` (S85) |
| a listed key is gone (neither document lists it), or has another holder or role | `key-dropped` (S90) |
| a retired key active again, or a revoked one less than revoked | `key-returned` (S88, S89) |
| a named set changed, or taken back to null | `frozen-changed` (S86, S87) |
| `from` or `epoch` changed (S104, S105); `until` or `successor` changed once set (S103, S108); `since` moved later (S106) | `key-changed` |

**When several keys break different rules, the first row that any key breaks gives the reason,** whatever the order of the keys (S134).

`frozen` may go from null to a hash once, and `successor` from null to a key once (S109). `since` may move earlier, when more was
learned (S107). A gap is otherwise accepted (S82).

**At or past `expires`, nothing is confirmed either way:** the verdict is `lapsed`, with the document that ran out as its reason
(S40, S48). The remedy is a newer one.

**A document dated more than 24 hours after the verifier's clock is refused:** `not-yet-valid` (S100, S102). The day allows for a
clock that is wrong (S101). **No legal time stops a verifier:** that day may reach past `9999-12-31T23:59:59Z`, and it
compares there without failing and gives its verdict (C25).

### The repair, after a stolen person key

A thief with the person key can sign one false ledger, with any number, any new key and any false retirement, and a verifier may
accept it. The honest ledger after it would fail the comparisons above. So the root names a new person key in a new certificate,
and signs the first ledger under it together with that key. A verifier then follows one rule:

**A ledger signed by another person key than the last accepted ledger is not compared with it.** The root has already spoken: it
signed the certificate that names the new key, and an older certificate is refused by its number.

- **The comparison is with the signer of the ledger,** not with the person key the accepted certificate names: a verifier may have
  accepted the new certificate before the repaired ledger arrives (S120).
- **Without a held ledger nothing is compared** (ruling R34, S150). Only the held ledger's signer shows a repair. A verifier that holds a
  certificate alone cannot tell a repair from a fault, and would refuse the honest ledger.
- **The ledger need not be the repair itself.** A verifier that was off while the repair was published sees only an ordinary
  ledger after it, signed by the new key alone, and accepts it (S127, S128).
- **One exception:** when `previous` is the accepted ledger's hash, this verifier can see that the ledger is the new key's first,
  and the root must have signed it too (S129, S130). One that holds a false ledger cannot see that (S117, S121).

Every other check stays. The repaired ledger's `previous` names the last honest ledger published. It passes after each kind of
false ledger (S111 to S114), and the thief's key is then in no list (S115). The false ledger shown again is refused by its older
certificate (S116). A new certificate with the same person key frees nothing (S118). A frozen set the stolen key had signed still
counts, because the root signed it too (S119).

What this gives up: a verifier that missed the repair takes the first ledger it sees under the new key much as one with no memory
does. If the new key were stolen as well, its thief could use that once, against such a verifier. A frozen set would still need
the root.

**The repaired ledger must list the stolen person key as `revoked`.** Left out, every frozen set it signed stops counting (S122).

### Replacing the garden root (part B)

1. A release brings a pin for the new root. A verifier without it refuses the new certificate (G05), and one with it refuses every
   certificate of the old root (G06, G07).
2. The new root signs a certificate that names it. The old root's signature on that certificate counts for nothing (G08).
3. The next ledger lists the old root as ended, with the new one as its successor (G01). A set the old root signed then still
   counts (G02), also when the old root was revoked, because the person key signed the set too (G03). Left out of the ledger, every
   set it signed stops counting (G04).
4. While the site still names the old root, a verifier with the new release says `root-pin-conflict` (G09). So the site changes its
   pin on the day of the release.

**After a stolen root key.** A thief with the root's key can sign a certificate with any number and any keys,
and a verifier may accept it (G10). The honest certificate would then fail `seq-behind` for good, even with the new release. So:

- **a certificate under another root than the last accepted one's is not compared with it, when the new root comes from a release
  pin** (G11), whether or not the site names it too (G14). A ledger under it is not compared with that certificate's keys either (G12). It is still compared with the last
  accepted ledger, by the rules above.
- **The site's word for a new root frees nothing** (G13). A verifier that has only the site's pin and accepted the thief's documents
  stays locked out until it gets the release.
- **No release ever goes back to a root that has ended.** An older release installed again trusts the old root again.
- **If the person key may be lost too, both are replaced together.** A new root alone does not stop a stolen person key.

What this gives up: a verifier no longer sees by itself that the old root was left out of the ledger. Leaving it out only makes the
sets it signed stop counting (G04). This is the one place where part B changes a rule of part A; no case of part A changes.

### When the root must sign a ledger too


1. `previous` is null: it is the first (S91, S98).
2. `previous` is the accepted ledger's hash, and the epoch is higher (S84) or a key has a set that had none (S81, S96).
3. `previous` is the accepted ledger's hash, and another person key signs than signed that one (S129).

After a gap the last two cannot be checked, because the ledger just before was not seen. Such a ledger is accepted on the
person key alone. That gives a thief nothing about the past: the set itself still needs the root's signature.

### The site's answers

An answer key is marked retired only when its private half was destroyed in good order. Lost, copied or in doubt, it is
revoked: a retired key's receipts are believed whatever date they carry (A06).

Two kinds of thing are signed by a `verifier` key: a live **answer**, and a **receipt**, which is an answer someone kept.

| The verifier holds | Live answer | Receipt |
|---|---|---|
| a certificate under a **release** pin that lists answer keys | the **active** ones (A03 to A05) | the active and the **retired** ones, never a revoked one (A06, A07) |
| anything else | the keys it was built with (A01, A02, A09, A10) | the same |

**An answer's signed bytes** are the canonical JSON of the answer without its `response_sig`, with no format line. They begin with `{`, so
they never pass for one of the signed documents. **The keys of an object inside are sorted too** (A15). An answer that has no
canonical form, such as one with 1.5 in it, is `answer-refused`, `verifier-key` (A18): no signature can hold over bytes that do not exist.
A18's answer stands in the vector file as text, under `answersAsText`.

**An answer is read strictly, from its bytes to its value.** Otherwise one answer has two readings, and two verifiers give two verdicts.
It is `answer-refused`, `verifier-key`, when

- its bytes are not valid UTF-8 (A23), or begin with a byte order mark (A24). Both stand in the vector file in hex, under `answersAsBytes`;
- a number is not written as a plain whole number below 2^53: `1.0`, `1e0`, `-0` or 9007199254740993 (A19, A21, A22);
- the same key stands twice in one object, at any depth (A20);
- a `\u` escape or a number has a digit that is not one of the plain ones (A29, A30);
- it holds a lone surrogate, or is no JSON object at all;
- more than 64 objects and arrays stand inside one another, the answer itself the first (A27).

Spaces, the order of keys and escapes that are not needed stay free. **Whoever judges an answer under a certificate starts from the bytes:** a value that an ordinary JSON
reader has taken in no longer shows the difference. A program that stops on such bytes, with no verdict, does not meet this rule.
**The certificate comes first:** under one that is refused or has lapsed the answer is not even opened (A25). Then come the bytes and the text,
the shape, and the signature. With neither a certificate nor a ledger, today's path stays as it is. That is for a program that has such a
path: a verifier of this format alone may read the bytes strictly there too, with the built-in keys (ruling R38).

**Only the certificate counts for an answer, never the ledger.** With none handed over, the verifier uses the certificate it holds, and a
ledger that has run out blocks no answer, held (A16) or handed over (A17). A ledger beside an answer is not looked at, not even for its
garden (P7). Under a certificate that is refused or has lapsed, the answer gets that verdict, `ledger-refused` or `lapsed`: the built-in
keys do not step in (A13, A14). Otherwise a broken certificate, handed over on purpose, could bring back a built-in key that has since
been revoked. Nobody is locked out: a new certificate stands on its own signature.

Under a pin learned from the site a certificate adds no answer key, because the site could then announce its own (A09). The
answers keep today's form.

## The frozen set (`bonsai-garden-frozen-set/1`)

```
{ set: { format, garden, size, root, signers: [fp, …], window: { from, until } | null, built }, signatures: [{ role, fp, sig }, …] }
proof = { leaf, index, size, path: [sha256, …] }
leaf  = { kind: "seal", file, signer, seal, window }
      | { kind: "statement", format, signer, statement, window }
```

- **`signers`** is the sorted list of the keys the set covers, at least one (S138). There is one set for each retirement: the cutover's covers every
  derived key, and one lost key later gets a set of its own (S69).
- **A seal's leaf.** `file` is the seal's `file-hash`, `signer` its fingerprint, `seal` the sha256 of the canonical JSON of
  every field of the seal, its signature with them. The seal holds its `target`, so a seal re-made at another path is another
  leaf (S14).
- **A statement's leaf** is for anything signed that is not a seal: a consent, an exit, an entry, a certificate, a vouch.
  `format` is the first line of the signed bytes, without its newline: lower-case letters, digits and hyphens, then
  optionally `/` and one or more digits 0 to 9. It is a text, compared byte by byte and never read as a number: `x/1` and `x/01` are two
  formats (ruling R39, T12). With a byte order mark or a carriage return in it, it is no such line (T13). `statement` is the sha256 of the exact signed bytes. A statement with two signers has two
  leaves, and one does not stand for the other (T02 to T04). Signed bytes without such a line are no statement (T08).
- **A seal is not a statement.** `bonsai-seal-v2` is refused as a statement's format, so one signature never has two kinds of
  leaf with two window marks (T10).
- **`window`** in a leaf is the mark of the gardener's sweep. It never comes from the seal's own timestamp, which a holder of
  the key can backdate. It is inside the leaf, so it cannot be turned off without breaking the proof (S51). The set's own
  `window` holds the dates, and may be null while its leaves keep their marks. It does not end before it
  begins (S137).
- **Order.** Seals first, by `(file, signer, seal)`; then statements, by `(format, signer, statement)`. Two leaves alike in all
  but `window` are refused, so a builder merges duplicates first.
- **The tree** is RFC 6962's, split at the largest power of two below the count. A seal's leaf is `sha256(0x00 ‖ canonical
  leaf)`, a statement's `sha256(0x02 ‖ canonical leaf)`, a node `sha256(0x01 ‖ left ‖ right)`. The proof is walked as RFC 9162
  §2.1.3.2 does, and its `size` must be the set's: a proof that claims a larger tree can walk to the same root (S23).
- **A proof has one spelling too.** Its file is its canonical form, byte for byte, as for the signed documents, though nobody signs it.
  `index` and `size` are whole numbers below 2^53 (S149). Anything else is `proof-malformed`. It is the file that is read strictly: a proof
  that has been parsed no longer shows the difference.

### Which set is the set

**The ledger names the set; the set does not name the ledger.** A proof counts for a key only when all of these hold:

1. the set names the garden of the certificate (S132), and hashes to that key's `frozen` (S60). Either one wrong is
   `frozen-set-not-named`;
2. it is signed by a garden root and by a person key that the certificate or the ledger lists, neither of epoch 1 (S15, S62, S67);
3. the key is in its `signers` (S61);
4. the leaf is this very seal or statement, and its `signer` is this key (S14);
5. the proof walks to the set's `root` (S13).

The order of making is: sign the set, anchor it, then sign the ledger that names it. The anchor (§4.4) is a record of its own,
found by the set's hash (*The anchor record*, below).

## The counter-sign (`bonsai-garden-countersign/1`)

```
{ statement: { format, garden, release, issued, ledger, artifacts: [{ name, sha256 }, …] }, signature: { fp, sig } | null }
```

One statement for each release. `artifacts` is sorted by `name`. `ledger` is the hash of the ledger in force when it was
signed. It counts when all of these hold:

1. It is well formed (C15), lists at least one artifact, none with an empty name (C20, C21), and names the garden of the
   certificate: another one is `other-ledger`, and is checked before `ledger`
   (C16).
2. `ledger` is the hash of the ledger in force, or of the ledger shipped with the release. A shipped ledger comes with its
   certificate, and is no newer than the one in force (C7 to C10, C24). Both must pass every check as of the statement's `issued` (C22),
   **but the pins are judged now** (C17): a site pin lasts 200 days at most, so every older release would lose its counter-sign
   for a verifier that has only the site's. A shipped pair is not asked for its garden: one of the fixture garden, shipped in production, fails at the
   pins, and the answer is `other-ledger`.
3. The signer is the **active person key** of the certificate in force, never of the shipped one. The old derived gardener key, a
   kin's key and an answer key are not (C2, C3, C13).
4. The signature holds (C12), and the artifact is listed by name and hash (C5, C11).

The reasons come in this order: `no-signature`, `malformed`, `other-ledger`, `not-the-person-key`, `bad-signature` (C18). `no-signature` comes
first only when the file can be read (C28) and holds an object in which `signature` is missing or `null` (C30, C31), whatever else is wrong
(ruling R42). A file that holds something else, or a `signature` of any other wrong kind, is `malformed` (C32, C33). Last comes the
verdict `not-in-release`.

**With neither document there is no counter-sign to ask for:** `not-required` (C6). **That is only for a verifier that has never held
either.** One that has a ledger, bundled or accepted earlier, uses it when none is handed to it (C19). Otherwise anyone could avoid the
counter-sign by leaving the ledger out.

**With a certificate and no ledger, and none held,** the certificate is judged first: refused or lapsed, that is the verdict (C23). If it is good,
the verifier stops with a named error and gives no verdict (E4). The certificate shows that this garden has the new keys, so the ledger is
missing, not unneeded. The same holds for a certificate that is only held, with no ledger held or handed over (E5, and C26 once it has run out),
and for every kind of question that asks a ledger.

## The succession statement (`bonsai-garden-succession/1`), part B

```
{ succession: { format, garden, holder, role, form, from, to, issued }, signatures: [{ role, fp, sig }, …] }
```

The ledger already says which key follows which. This statement shows who said so, to someone outside: a garden that holds a
passport of one of our kin, or a reader of the verify page. `from` and `to` are fingerprints, `role` is `kin`, `principal` or
`person`.

| `form` | Signatures, in this order | The ledger must say of `from` |
|---|---|---|
| `planned` | `old` by the old key, then `certifier` | ended, and not revoked at `issued` or before (N04, N21) |
| `after-revoke` | `certifier` alone (N02, N23) | `revoked` (N20) |

- **The certifier** is a person key for a kin or a principal, and the garden root for the person key (N03, N11, N12). A key in
  office counts. One that has ended counts only with its proof in the set its own entry names (N05, N06), and only when the sweep
  has not marked that leaf (N24).
- **A key of epoch 1 never certifies,** with or without a proof (N14, N26). Whoever holds the leaked master could have made its
  signature before the set was built. The `old` signature may be from epoch 1.
- **After a revoke of the person key,** the garden root certifies the new one alone (N25).
- **The root's own succession is no statement** (N22): a new root comes with a release's pin.
- **The ledger decides.** The statement counts only when the ledger lists `from` with this holder, role and successor (N16 to
  N19).
- **The old key's signature is asked for, and its proof is not.** The certifier's signature covers the whole statement, `form`
  with it, so it vouches that the old key signed in time. **After the leak, an old key's signature alone proves nothing:** anyone
  with the old master could make it. The certifier says that they saw the real one.
- **The new key does not sign it.** Whether anybody holds that key is settled in the garden: before a ledger that lists it is
  signed, the new key makes one signature that verifies.
- **The kin's own act** (§4.6) is no part of it: the kin wakes under the new key, says so, and re-seals their shintai.

The checks, in order: the shape, the garden, the ledger's entry, the old key's signature, the certifier's, the certifier's standing.

## The owner's re-attestation (`bonsai-garden-re-attestation/1`), part B

```
{ attestation: { format, garden, holder, issued, leaves: [sha256, …] }, signature: { fp, sig } }
```

It answers one verdict only: `revoked` with `needs-re-attestation` (S17), a revoked key's seal or statement that is proved to be
in the set and marked by the sweep. `leaves` is the sorted list of the leaf hashes the owner confirms, so one statement can cover
many. A statement is confirmed as a seal is (R14). It counts when all of these hold:

1. it is well formed, of this garden (R11) and for this holder (R07);
2. `leaves` holds the hash of the very leaf that was proved, its window mark with it (R08 to R10);
3. it is signed (R12) by a key that the ledger or the certificate lists for the same holder (R06, R14), in a role that may seal;
4. that key is active; or it has ended, and the re-attestation is proved in its set and is not itself marked (R02 to R05);
5. that key is not of epoch 1, with or without a proof (R15);
6. that key's `bond` is not true, whether it is active (R17) or has ended (R16); both **open** with S55.

The verdict is then `retired` with `window` true **and** `revoked-since` (R01). No other path gives both, so no new field is
needed. A re-attestation that does not count gives `revoked` with `re-attestation-refused`. It never stands in for a missing proof
(R13).

**A companion's key** therefore confirms nothing until S55 is answered, not even with a good proof.

## The anchor record (`bonsai-garden-anchor/1`), part B

```
{ format, set, opentimestamps, rfc3161: [{ authority, token, chain: [certificate, …] }, …] }
```

One record for each frozen set, found by `set`, the set's hash. Bytes are padded standard base64.

- **What is stamped is the set's hash itself.** The file to stamp is the set's signed bytes: its sha256 is that hash.
- **`opentimestamps`** is the whole `.ots` file. Its header names the digest it stamps, which must be `set` (K03, K08). The file
  begins with `004f70656e54696d657374616d7073000050726f6f6600bf89e2e884e8929401`, then `08`, then the 32 bytes of the digest. At least
  one byte must follow, or nothing has stamped it: `malformed` (K09).
- **`rfc3161`** holds tokens from two authorities or more, sorted by `authority`, which is not empty (K04, K05, K11), each with
  the certificates needed to
  check it (K06). The checker trusts its own copy of the authority's root, never one from the record.
- **The record is signed by nobody, and nothing names it by hash.** The Bitcoin proof is only pending on the day and is replaced
  when it is complete, so the record changes once. Someone who alters it can only break it.
- **`anchor-names-set` says that the record belongs to this set (K01, K02). It does not say when, and must not be shown as a proof
  of time.** It reads the digest in the Bitcoin proof's header and **does not read what the tokens stamp:** tokens for another file
  pass here. A verifier of seals needs none of this.
- **A fixture garden's set** is refused in production, as everything of that garden is (K10).
- **Beside a set that is malformed, or that is not there, the answer is `other-set`** (K12): a set that cannot be read has no hash, so no
  record can name it. `malformed` speaks of the record alone, and is asked first (K13). The order: the fixture garden, the record's form, the
  set's form, the two hashes.

**The check on a clean machine,** once, before the old secret is retired (§4.4):

1. each token's message imprint is sha256, and is the set's hash;
2. each token verifies with `openssl ts`, against a root certificate the checker got elsewhere;
3. the two authorities are really two: different roots, not only two names;
4. the Bitcoin proof is complete, not pending, and stamps the same hash;
5. every time in them lies before the old secret is retired.

The tokens and what follows the header in the vectors are placeholders, and say so.

## The verdict

Every verifier returns one object with these nine fields, null where a field does not apply:

```
{ verdict, until, since, revoked-since, successor, window, reason, note, pin }
```

| Verdict | Says | Fields set |
|---|---|---|
| `ok` | said now, by this holder | |
| `retired` | said then: this existed when the set was signed | `until`, `successor`, `window`; `revoked-since` when the key was revoked later |
| `retired-unproven` | refused: the proof was checked and failed, or the key has no set | `until`, `successor`, `reason` |
| `proof-unavailable` | not accepted, and not called refused: a retired key, and the set or the proof is not to hand | `until`, `successor`, `reason` |
| `revoked` | refused | `until`, `since`, `successor`, `reason`; `window` when a leaf was proved |
| `bond-unproven` | reserved: a companion's key, and no bond was shown (S55, **open**; until it is answered, see *Waiting for a ruling*) | |
| `unknown-signer` | the key is in neither document | |
| `rejected` | this is not that signer's word | `reason` |
| `ledger-refused` | nothing in the ledger or the certificate vouches | `reason` |
| `lapsed` | nothing was confirmed either way | `reason` |
| `fixture-refused` | the test garden, in production | |
| `answer-believed`, `answer-refused` | the site's answer | `reason` when refused |
| `certificate-accepted`, `ledger-accepted` | a document check alone | |
| `countersigned`, `countersign-missing`, `not-in-release`, `not-required` | the counter-sign | `reason` when missing |
| `succession-confirmed`, `succession-refused` (part B) | a succession statement | `successor` when confirmed, `reason` when refused |
| `anchor-names-set`, `anchor-refused` (part B) | an anchor record | `reason` when refused |

- **`pin`** is `release` or `site`: where the root came from. It is set once the certificate, and the ledger where there is one, have
  been accepted. It is null on `ledger-refused`, `lapsed`, `fixture-refused`, `not-required` and the anchor verdicts, and on a
  site's answer judged without a certificate.
- **`note`** is reserved and always null here. Whether a missing bond is a note beside `ok` or a verdict is the gardener's.
- **`since` is only on `revoked`, `revoked-since` only on `retired`.** A bare `since` on a retired verdict would read as the
  day it retired.
- **A missing proof never hides a revocation.** A revoked key's seal with nothing to hand stays `revoked` (S16, S58).
- **`window` is null, not false, when no leaf was proved:** then nobody has said whether it was inside.

| Verdict | Reasons |
|---|---|
| `rejected` | `file-hash` · `format-line` · `bad-signature` · `role` · `holder` |
| `ledger-refused` | `not-canonical` · `malformed` · `no-certificate` · `certificate-mismatch` · `root-pin-conflict` · `no-root-pin` · `root-not-pinned` · `garden-root-signature` · `person-signature` · `bad-signature` · `seq-behind` · `seq-fork` · `chain-broken` · `epoch-behind` · `key-dropped` · `key-returned` · `frozen-changed` · `key-changed` · `not-yet-valid` |
| `lapsed` | `certificate` · `ledger` |
| `retired-unproven`, `revoked` | `no-set-named` · `frozen-set-malformed` · `frozen-set-not-named` · `frozen-set-unsigned` · `signer-not-covered` · `proof-malformed` · `proof-other-leaf` · `proof-size` · `proof-root` |
| `proof-unavailable`, `revoked` | `no-frozen-set` · `no-proof` |
| `revoked` only | `needs-re-attestation` · `re-attestation-refused` (part B) |
| `answer-refused` | `verifier-key` |
| `countersign-missing` | `no-signature` · `malformed` · `other-ledger` · `not-the-person-key` · `bad-signature` |
| `succession-refused` | `malformed` · `other-garden` · `not-listed` · `ledger-disagrees` · `old-key-signature` · `certifier-signature` · `certifier-standing` · `bad-signature` |
| `anchor-refused` | `malformed` · `other-set` · `other-digest` |

**A reason named after a signer** (`garden-root-signature`, `person-signature`, `old-key-signature`, `certifier-signature`) means that the
signature is absent, or is by a key that may not sign there. **`bad-signature`** means that the right key is named and its signature
does not verify.

- **`certifier-signature`** also covers a certifier that is not listed or has the wrong role (N11, N12).
- **`certifier-standing`** is for a key of the right role that may not certify now: it is of epoch 1 (N14, N26), has ended without a
  proof (N06), or the sweep marked its leaf (N24).

**A statement names no signer,** so the holder rule does not apply to it. The verdict says what the key's word is worth. Whether this
statement needed that key's word is for the caller to check.

### The words shown

The trust-keeper's sentences, 27 Dec 2026. She read part B's on the same day.

| When | Text |
|---|---|
| `retired` | retired: this existed then, under a key that ended on `<until>`. |
| `retired` with `revoked-since`, `window` false | retired; the key was revoked later (since `<revoked-since>`); this seal predates that, by the gardener's review. |
| `retired` without `revoked-since`, `window` true, added | The gardener has marked the period it comes from as one to read with care. |
| `retired-unproven` | refused: made with a retired key, and not in the record kept at the change. |
| `retired-unproven`, `frozen-set-malformed` or `frozen-set-not-named` | Nothing could be confirmed: the record given from the change cannot be relied on. |
| `retired-unproven`, `frozen-set-unsigned` | Nothing could be confirmed: the record made at the change does not carry the signatures it needs. |
| `proof-unavailable` | not confirmed: the proof that this was recorded at the change is not to hand; fetch it and check again. |
| `revoked`, any other reason | refused: the key was revoked (since `<since>`), and this is not in the record kept at the change. |
| `revoked`, `no-proof` or `no-frozen-set` | refused: the key was revoked (since `<since>`), and the record or the proof from the change is not to hand, so this could not be checked against it. |
| `revoked`, `frozen-set-malformed` or `frozen-set-not-named` | refused: the key was revoked (since `<since>`), and the record given from the change cannot be relied on. |
| `revoked`, `frozen-set-unsigned` | refused: the key was revoked (since `<since>`), and the record made at the change does not carry the signatures it needs. |
| `revoked`, `needs-re-attestation` | refused: the key was revoked (since `<since>`); this comes from a period the gardener has marked to read with care, and its owner has not confirmed it. |
| `lapsed` | Nothing was confirmed either way: the list of keys is out of date, so fetch a newer one and check again. |
| `ledger-refused` | Nothing was checked: the list of keys this check depends on cannot be believed. |
| `ledger-refused`, `not-yet-valid` | Nothing was checked: the list of keys is dated later than this device's clock; check that the clock is right, and try again. |

Part B's:

| When | Text |
|---|---|
| `retired` with `window` true and `revoked-since`; it stands alone, nothing is added to it | retired; the key was revoked later (since `<revoked-since>`). This comes from a period the gardener has marked to read with care, and its owner has since confirmed it. |
| `revoked`, `re-attestation-refused` | refused: the key was revoked (since `<since>`); this comes from a period the gardener has marked to read with care, and the confirmation given for it does not count. |
| `succession-confirmed` | the key has changed, and the garden confirms that the name goes on under the new one. |
| `succession-refused` | Not confirmed: this statement does not show that the name goes on under the new key. |

No page has to show the anchor verdicts. One that does shows nothing for `anchor-names-set`, and for `anchor-refused`: "Nothing was
confirmed: this timestamp record does not fit the record kept at the change."

## The order of checks

The first check that fails gives the verdict.

0. **What is judged.** When neither a certificate nor a ledger is handed over, the verifier uses the ones it holds, for every kind of
   question (S135, T11, N27, C19, A16). A held document that has run out is not passed over (S146). **A ledger handed over without its
   certificate** is `no-certificate`, also when this verifier holds one (S71, S148); in production one of the fixture garden is `fixture-refused` before
   that (ruling R6 goes before ruling R21). **A newer certificate is never ignored** (ruling
   R20): handed over alone, it is judged with the held ledger, and when that ledger was made under another certificate the answer is
   `certificate-mismatch` (S145). The new certificate may exist because the person key was stolen, and the held ledger may be the thief's.
   So a garden publishes the two together.
1. **The fixture garden.** In production mode it is refused by name (P1). What decides is the garden of the certificate and of the
   ledger, of a document that is itself being checked (P2, P4), of a counter-sign or a succession that is being judged (P5, P6), and of an
   anchor's set (K10). A held pair decides only when it stands in for what was not handed over, and then before the shape of a certificate that
   was (ruling R35, P10); the verifier's own pin, and a held pair that
   is only compared with, are not asked (ruling R25). Not asked either are a seal, what stands inside a signed statement (P9), and a re-attestation. Bytes that are not a canonical
   document name no garden: they are `not-canonical` first (P8). A set, a statement or a re-attestation laid
   **beside** another garden's documents is not asked (P3): if it is ever read, the comparison of gardens refuses it. So a stray paper
   cannot turn a good seal's `ok` into a refusal.
2. **The certificate:** its bytes, its shape, the pins (`root-pin-conflict`, `no-root-pin`, `root-not-pinned`), the root's
   signature, `issued` against the clock, `expires`, then `seq` and `previous`. For a certificate shipped with a release the clock is
   the statement's `issued`, but never for the pins. The last two are skipped when a release pins the
   root and the last accepted certificate has another one.
3. **The ledger:** its bytes, its shape, its garden and the certificate it names, the two documents together (one key in both, a successor
   that is not listed), the epoch under a site pin, the root's signature if there is one, completely (S142); then the
   person's (S143, S144); only then whether the first ledger has the root's, `issued` against the clock, `expires`. Under another person key than
   the last accepted ledger's, only whether the root had to sign is asked, and the ledger is done. Otherwise `seq` and `previous`, the epoch,
   whether the root had to sign, and what may not change. That last check holds the ledger against the keys of the last accepted
   ledger and of the last accepted certificate, but not of a certificate that was skipped in step 2, **and is made only when a ledger is
   held** (ruling R34, S150).
4. **The seal or statement itself:** the file's hash or the format line, then its signature. A key in neither document cannot
   be checked, and is `unknown-signer`.
5. **The signer's entry:** `role`, then `holder`, then `status`. An active key ends here: `ok`, or for one
   with `bond: true` what *Waiting for a ruling* says.
6. **The set,** for a key that is not active: whether the entry names one, whether it is to hand, its shape, its garden and
   its hash, its signatures, its `signers`.
7. **The proof:** whether it is to hand, its shape (`index` below `size`, both whole numbers, every field of the leaf in its form: S140, S141, S149), its
   leaf against this seal, its size, its walk. Then the leaf's `window`.

A revoked key's seal that is proved and outside the window is `retired` with `revoked-since` (S18). Inside the window it is
`revoked` until its owner re-attests (S17, R01).

**With no ledger, neither handed over nor held, a seal or statement is outside this format,** and so is a succession, also when there is a
certificate (ruling R17), and a counter-sign when there is one (ruling R22). The program keeps its path of today until the cutover. A
verifier of this format alone stops with a named error, as for a bonded key (E1 to E5, in the vectors' `noVerdict`). An answer needs only
the certificate.

## Ruled by the trust machinist

**25 Dec 2026.** The window flag lives in the leaf. A revoked key's seal, in the set and outside the window, is `retired` with
`revoked-since`. The epoch 1 root co-signs nothing, which is why the pin is required.

**27 Dec 2026.** The root certificate, the person-signed ordinary ledger, and both signatures where the table above asks for
them; this withdraws the two signatures over every ledger. The set is named by the entry, one way. The site's answer key is a
role in the certificate, and overrides the built-in ones only under a release pin. The site may name a root for epoch 2 and no
later. `window: null` when no leaf was proved. `principal`, `recovery` and `bond` as reserved words. `proof-unavailable`. A
shipped ledger keeps an older release's counter-sign. Weak public keys are refused, and the sort order is stated. After a gap the root's signature on a ledger is not asked for (S82). A listed key stays
listed, but for the repair (S90). The first ledger published has `previous` null whatever its number (S97). The repair, the limits on
dates, and the facts of a key that may not change.

**27 Dec 2026, part B.** A certificate under a new root that a release pins is not compared with the last accepted one, and its keys
are not held against the ledger (G11 to G14).

**27 Dec 2026, after the freeze,** on four questions from a lane that builds a verifier:

- **R1.** The garden is compared everywhere: the ledger's (S131), the frozen set's (S132) and the counter-sign's (C16).
- **R2.** A shipped certificate and ledger are judged as of the statement's `issued`, the pins always by the verifier's own clock (C17).
- **R3.** `expires` means the same for a certificate, a ledger and a site pin: at that second it has ended (S40, S48, S133).
- **R4.** Until S55 is answered, a key with `bond: true` gets no verdict while it is active, and confirms nothing, active or
  ended (R16, R17).

**27 Dec 2026, on the blind reading** by a second hand (A1 to A12, B1 to B14). Every difference was a fault of this text, not of the
vectors. Two rulings changed the test's verifier: a certificate with a second signature is `malformed` (B7, D47), and the first row
of the table gives the reason, not the first key (B10, S134). The others are stated where each rule stands.

**27 Dec 2026, on the verifier lanes' questions** and on the Swift verifier read against the test's own. Each is stated where its rule
stands:

- **R5** integers · **R6** the fixture garden in production · **R7** an open seal · **R8** a key's successor · **R9** a set's signers and window.
- **R10** a counter-sign's artifacts · **R11** a site pin's dates · **R12** an anchor's authority · **R13** a proof's shape.
- **R14** the order of a ledger's signatures · **R15**, **R18** and **R19** a site's answer.
- **R16** what a verifier holds is used · **R17** a certificate and no ledger · **R20** a newer certificate alone.

Rulings R6, R14 and R16 changed the test's verifier.

**27 Dec 2026, on the read of 0.14.0** by three verifiers side by side. Each is stated where its rule stands:

- **R19, its second half:** an answer with no canonical form.
- **R21** a ledger without its certificate · **R22** a counter-sign, a certificate and no ledger · **R23** the fixture garden, made exact ·
  **R24** a ledger beside an answer.
- **R25** which documents decide `fixture-refused`. The protection for the rest lies one step earlier: **in production a program does not
  start with a pin of the fixture garden, or load a kept pair of it.** That is an error of the program, not a verdict. What is held is held for
  one garden: a pair of another garden is never given to these rules as `seen`.
- **The ids in the vectors stay as they are.**

R19, R22 and R23 changed the test's verifier.

**27 Dec 2026, late, on the verifiers' reading of answers and dates.** Each is stated where its rule stands:

- **R26** an answer's text is read strictly · **R27** an answer's bytes · **R28** the year 0000 · **R29** an anchor beside a set that cannot be read ·
  **R30** a shipped ledger that is newer than the one in force, an old rule that had no vector.

R26 to R29 changed the test's verifier, and R28 the format's library.

**27 Dec 2026, 22:20, on the read of the Python verifier.** Each is stated where its rule stands:

- **R31** no legal time stops a verifier · **R32** a proof has one spelling.

Neither changed the test's verifier or the format's library.

**27 and 28 Dec 2026, on the read of three verifiers side by side:**

- **R33** a seal's shape is the caller's to check · **R34** a held certificate and no held ledger · **R35** the held ledger of the fixture
  garden, beside a malformed certificate.

R34 changed the test's verifier. No rule of the format's library changed.

**28 Dec 2026, on five questions from a blind verifier.** Each is stated where its rule stands:

- **R36** at most 64 objects and arrays inside one another · **R37** a paper that is read from a file, and a file that holds only `null` ·
  **R38** an answer with neither document · **R39** a statement's format line.
- **R29, made exact:** the set's form is the whole file's, its signature list with it (K18).

R36 changed the format's library, and R36 and R37 the test's verifier.

**28 Dec 2026, on names, digits and an empty counter-sign:**

- **R40** two texts are equal only code point by code point · **R41** the digits of an escape and of a number · **R42** a counter-sign with no
  `signature` field.

R42 changed the test's verifier. No rule of the format's library changed.

## Which vector shows which ruling

Every lane reports against this table. **Agreeing with all the `cases` is not enough:** `canonicalRefused` (J) and `noVerdict` (E) are
lists of their own in the vector file, and a runner that reads only `cases` passes without them.

The vectors named are all that fail when a part of the ruling is taken out of the test's own verifier. The test takes it out and compares
the result with this table (V13). Another program can miss a ruling in a way that none of these shows, so its rules are still read.

| Ruling | In short | Fail without it | What the vectors do not show |
|---|---|---|---|
| R1 | the garden is compared everywhere | S131, S132, C16 |  |
| R2 | a pin is judged now, a shipped document on its own day | C17, C22 | that the shipped **certificate** is judged on its own day too: every certificate here lasts until 2035 |
| R3 | `expires` means the same for all three | S40, S48, S133, A14, A25, C26 |  |
| R4 | a key with `bond: true` | S55, S147, R16, R17 | S55 gives a placeholder. A verifier passes it by stopping with a named error, never with `ok` |
| R5 | integers | J4, J6, J7 | that −(2^53 − 1) itself is read |
| R6 | the fixture garden in production | P1, P2, P3, P4, K10, P10 | that a stray re-attestation is not asked |
| R7 | an open seal | S136 | only the format’s part. The seal tool’s part is its own: `open` under an active key, refused under an ended one, and never counted in what leaves the garden. No vector shows it; the tests of each seal tool do |
| R8 | a key is never its own successor | D74 |  |
| R9 | a set’s signers and window | S137, S138, K12 | that a window may begin and end in the same second |
| R10 | a counter-sign’s artifacts | C20, C21 |  |
| R11 | a site pin’s dates | S139 | that a pin whose two dates are equal is no pin |
| R12 | an anchor’s authority | K11 |  |
| R13 | a proof’s shape | S140, S141 |  |
| R14 | the order of a ledger’s signatures | S142, S143, S144 |  |
| R15 | an answer under a refused or lapsed certificate | A13, A14, A25 |  |
| R16 | what a verifier holds is used | S135, S145, S146, T11, N27, C19, C26, A16, E5, P10 | |
| R17 | a certificate and no ledger | E1, E2, E3, E4, E5 | no cases: they stand in `noVerdict`. A verifier passes them by stopping with a named error; any verdict at all is wrong |
| R18 | an answer never asks the ledger | A16, A17, P7 |  |
| R19 | an answer’s inner keys are sorted, and it has a canonical form | A15, A18, A27 | that the site also **sends** them in that order is tested at the site |
| R20 | a newer certificate is never ignored | S47, S49, S145 |  |
| R21 | a ledger without its certificate | S71, S148 | shown on a seal alone. For a statement, a succession and a counter-sign no vector shows it |
| R22 | a counter-sign, a certificate and no ledger | C23, C26, E4, E5 | E4 and E5 stand in `noVerdict` |
| R23 | the fixture garden, made exact | P5, P6, P8, P9 | that a re-attestation is not asked |
| R24 | a ledger beside an answer | P7, P10 |  |
| R26 | an answer’s text is read strictly | A18, A19, A20, A21, A22, A27 | `1e0`, `-0` and a lone surrogate; and that spaces stay free |
| R27 | an answer’s bytes are strict UTF-8, read after the certificate | A23, A24, A25 | that an answer under a **refused** certificate is not opened either |
| R28 | there is no year 0000 | D75 | shown on a certificate’s `issued`. The other dates have the same form |
| R29 | an anchor beside a malformed set | K12, K13, K14, K15, K18 | a set that is not there at all: `other-set` too |
| R30 | a shipped ledger is no newer than the one in force | C24 |  |
| R31 | no legal time stops a verifier | C25 | shown on a counter-sign’s `issued` |
| R32 | a proof has one spelling | S149 | that a proof’s **file** is read strictly: the vectors show proofs parsed. Each lane tests a file with `2.0` in it by itself |
| R34 | without a held ledger no list of keys is compared | S150 |  |
| R35 | a held ledger that stands in is asked for its garden first | P10 | shown on a seal alone |
| R36 | at most 64 levels | A27, D77, J9 | A26, D76 and J8 stand at the limit itself, for a verifier that counts one too few. That a program does not stop at 20,000: each lane tests it by itself |
| R37 | a paper is read from its file, and a file that holds only `null` is there | S151, S152, S153, S154, S155, C27, C28, C29, D78, D79, K14, K16, N28, N29, R18 | S156, K15, K17 and R19 hold only `null` too, and a program that takes them for no file at all still gives the right word |
| R39 | a format line is a text and begins with the first byte | T12, T13 | `/0`, and a carriage return at its end |
| R40 | texts are equal code point by code point | A28, S158, S159 | S157 has one spelling on both sides, for a verifier that refuses the letter itself. A garden, a role, a format line and a successor's holder |
| R41 | plain digits only | A29, A30, D80 | an underscore, a sign, another script's digits |
| R42 | a counter-sign with no `signature` | C30, C31, C32, C33 | `false` or a number for `signature`: each lane tests it by itself |

**R33 has no vector:** the caller checks a seal's shape before this format is asked, and the vectors begin after that. **R38 has none:** it
leaves both ways open.

**One thing no vector can show, so each lane tests it by itself:** ruling R25.

## Waiting for a ruling

| Case | Question | Whose |
|---|---|---|
| S55 | A companion with no valid bond: refused, or accepted with a note | the gardener's |
| S147 | A seal by a companion's ended key: does it go by its frozen set alone? | with S55 |
| R16, R17 | A companion's key as a re-attester, ended or active: does it ever confirm? | with S55 |

**Until S55 is answered (ruling R4),** a verifier that meets a good seal or statement by an **active** key with `bond: true` stops with a
named error and gives no verdict. Every caller treats that error as a refusal, and it is never shown as `ok`. The vector's
`bond-unproven` is a placeholder. A seal by an **ended** one goes by its frozen set, as any ended key's does (S147); the bond's ruling may
change that.

## Open

- **A public ledger lists every holder's name.** The trust-anchor ruling of 2026-09-24 keeps such lists off the public
  surface. Either that changes for the ledger, or the served form has to.
- **`bond` may go from true to false** on the person key alone. Its rule comes with the bond statement.
- **A key with a small-order part added to a good point** is not refused. One signature does not hold over many messages under it.
- **Retired v1 seals** have no leaf. They are refused from the cutover on.
- **A counter-sign by a person key that has since retired** is `countersign-missing`. A statement leaf could carry it.
- **Still to be written:** the bond, its acceptance and its lapse; how a recovery key is used.
- **A second implementation** by another hand, from the spec, this document and the vectors only.

## Version

- **0.20.0** (2026-12-28) — rulings R40 to R42. New: S157 to S159, A28 to A30, C30 to C33 and D80. The 371 cases of 0.19.0 and E1 to E5 are
  unchanged. Baisai, key rotation repairs.
- **0.19.0** (2026-12-28) — rulings R36 to R39, and R29 made exact. New: A26, A27, C27 to C29, D76 to D79, K14 to K18, N28, N29, R18, R19, S151 to
  S156, T12, T13, J8 and J9, and the table `papersAsBytes`. The 345 cases of 0.18.0 and E1 to E5 are unchanged. Baisai, key rotation repairs.
- **0.18.0** (2026-12-28) — rulings R33 to R35. In step 3 the last check is made only when a ledger is held. New: S150, C26, P10 and E5, and a
  `seen` entry whose ledger is null. The 342 cases of 0.17.1 and E1 to E4 are unchanged. Baisai, key rotation repairs.
- **0.17.1** (2026-12-27) — wording only: the counter-sign's step 2 in two sentences. Baisai, key rotation lane L1.
- **0.17.0** (2026-12-27) — rulings R31 and R32. New: C25 and S149. The 340 cases of 0.16.0 are unchanged. Baisai, key rotation lane L1.
- **0.16.0** (2026-12-27) — rulings R26 to R30, and two half-sentences: a pair of the fixture garden shipped for a counter-sign, and ruling R6 before
  ruling R21. New: A19 to A25, D75, C24, K12 and K13, and `answersAsBytes`. The 329 cases of 0.15.0 are unchanged. Baisai, key rotation
  lane L1.
- **0.15.0** (2026-12-27) — rulings R21 to R25, the second half of R19, the sentence on the vectors' ids, and the parts of the rulings that no
  vector shows. New: S146 to S148, C22, C23, A18, P4 to P9, E4 and J7. The 317 cases of 0.14.0 are unchanged. Baisai, key rotation lane L1.
- **0.14.0** (2026-12-27) — the table of rulings and their vectors, held by the test. New: `noVerdict` (E1 to E3) for ruling R17, A17 for R18,
  T11 and N27 for R16. The 314 cases of 0.13.1 are unchanged. Baisai, key rotation lane L1.
- **0.13.1** (2026-12-27) — ruling R20 and its case S145. The 313 cases of 0.13.0 are unchanged. Baisai, key rotation lane L1.
- **0.13.0** (2026-12-27) — rulings R5 to R19, and 21 cases: S135 to S144, C19 to C21, A13 to A16, D74, K11, P2 and P3; and J6. The 292
  cases of 0.12.1 are unchanged. Baisai, key rotation lane L1.
- **0.12.1** (2026-12-27) — R17, an active companion's key as a re-attester, on the trust machinist's word. No rule changes. Baisai, key
  rotation lane L1.
- **0.12.0** (2026-12-27) — the rulings on the blind reading (A1 to A12, B1 to B14), and five vectors: S134, D38, D39, D47 and C18. The
  280 cases of 0.10.3 are unchanged. Baisai, key rotation lane L1.
- **0.11.0** (2026-12-27) — the trust machinist's four rulings after the freeze (R1 to R4), the sentence on `pin`, and six vectors:
  S131 to S133, C16, C17 and R16. The 280 earlier cases are unchanged. Baisai, key rotation lane L1.
- **0.10.3** (2026-12-27) — the gardener's yes to the root certificate (H13): the status, the table of rulings and the open points
  say so. No rule, no field and no vector changes. Baisai, key rotation lane L1, part B.
- **0.10.2** (2026-12-27) — the row for `retired` with `revoked-since` asks for `window` false, so that a re-attested seal from the
  marked period never takes it and loses its warning (the trust machinist). Baisai, key rotation lane L1, part B.
- **0.10.1** (2026-12-27) — the trust-keeper's words for part B, and for the anchor verdicts. No rule, no field and no vector
  changes. Baisai, key rotation lane L1, part B.
- **0.10.0** (2026-12-27) — the trust machinist's yes to the rule of 0.9.0, now also stated in *Freshness* and *The order of checks*;
  G14, and three sentences on what the rule does not cover. Baisai, key rotation lane L1, part B.
- **0.9.0** (2026-12-27) — proposed: a stolen root key cannot keep the honest new root out of a verifier that accepted the thief's
  certificate. It changes a rule of part A and none of its cases. Baisai, key rotation lane L1, part B.
- **0.8.0** (2026-12-27) — the trust machinist's read of 0.7.0: a marked signature certifies nothing, a key of epoch 1 neither
  certifies nor confirms, and what the anchor check does not read is said, with the checks for the clean machine. New: replacing the
  garden root. Nothing in part A changes. Baisai, key rotation lane L1, part B.
- **0.7.0** (2026-12-27) — part B, first three pieces: the succession statement, the owner's re-attestation, the anchor record.
  Nothing in part A changes. Baisai, key rotation lane L1, part B.
- **0.6.0** (2026-12-27) — the trust machinist's read of 0.5.0: a ledger under another person key than the last accepted one's
  is not compared with it, so a verifier that was off during the repair is not locked out; the root's signature is asked for
  where the verifier can see that it is the new key's first. Baisai, key rotation lane L1, part A.
- **0.5.0** (2026-12-27) — the trust machinist's read of 0.4.0: the repair is held against the key that signed the last accepted
  ledger; the stolen key must be listed as revoked; a site pin has the ledger's limits on dates. The trust-keeper's words for
  `not-yet-valid`. Baisai, key rotation lane L1, part A.
- **0.4.0** (2026-12-27) — the three points of the trust machinist's read of 0.3.0: the repair after a stolen person key; limits
  on how long and how far ahead a document is dated, with `not-yet-valid`; `key-changed`. The trust-keeper's words for a missing
  or unreliable record. Baisai, key rotation lane L1, part A.
- **0.3.0** (2026-12-27) — the trust machinist's rulings of 27 Dec and the eight points of her read of 0.2.0: the root
  certificate and the ordinary ledger; the set named by the entry, with `signers`; `proof-unavailable`; weak public keys refused;
  nothing ended comes back; the sort order; a seal is not a statement; the trust-keeper's words. The verdict gains `note` and
  `pin`. Statement leaves lose `signature` and gain their own prefix. Baisai, key rotation lane L1, part A.
- **0.2.0** (2026-12-27) — the trust machinist's four additions of 25 Dec (the root pin, freshness, one spelling, the window),
  her ruling on S18, the ledger's hash in the counter-sign, the site's answer key, statement leaves, the binding of ledger and
  set, the seven-field verdict and the order of checks. `anchor` leaves the set. Baisai, key rotation lane L1, part A.
- **0.1.0** (2026-12-25) — first draft, for the trust machinist's reading. Baisai, the 1.0 sprint, A2.
