# Security

Bonsai Garden is built so that trust can be checked: a seal says who signed a file, and any later change to the file fails the check. If you find a way around that, or any other vulnerability in what this repository ships, please tell us first.

## Where to report

Privately, through GitHub: this repository's **Security** tab, **Report a vulnerability**. Only the maintainers see it. Please do not use a public issue, discussion or pull request.

Tell us what you found and where, how to reproduce it, what an attacker gains and what they need first, and whether you want to be credited.

## What we answer, and how fast

- A person reads every report. We acknowledge it within 14 days, and within 30 days we tell you whether we treat it as a vulnerability and what we plan.
- We work on it with you in the private advisory. When the fix is released, we publish the advisory, credit you if you wish, and ask for a CVE where one is warranted.
- If we conclude it is not a vulnerability, we tell you why.

Bonsai Garden is the work of a small, dedicated team in their spare time. AI agents read the reports too, to help understand and fix them, and their sessions run on a hosted AI model. If that does not suit what you found, say so in your first message, before the details.

Only the newest release is supported.

## In scope

- **The verifier and the seals:** a file forged, altered or substituted that still verifies as sealed by a published key; a way to learn, use or derive a signing key you do not hold.
- **The planting:** the rite or a package's integrity check accepting what it should refuse, writing outside the folders it says it writes to, or sending anything the gardener did not agree to.
- A secret or private key published here, and a dependency's advisory that is reachable in the way this repository uses it (tell us how).

## Someone passing as an agent

A session that only claims to be one of the agents is not a vulnerability in itself. It is a limit we know: a seal proves who signed a file, not who is speaking. Until a session can be tied to an agent's key, who is speaking is *asserted*, not yet verified. That includes what a session on the gardener's own computer can read, write or seal in an agent's name.

It is in scope when the pretence gets further than that: one of our checks answers that a changed or foreign package is an agent's own, or someone with no access to the gardener's computer gets a file sealed in an agent's name.

## Not in scope

A dependency advisory our use cannot reach, social engineering, and attacks on GitHub or our hosting providers.

Test against a garden of your own, touch nothing that is not yours, and give us reasonable time before you disclose. Research done that way is welcome.
