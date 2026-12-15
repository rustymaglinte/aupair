# Personal data inventory

What the server stores about people, why, who sees it, how long it is kept and how it is deleted. Written from the code at Backend Phase 4, for the lawyer and for the privacy policy. **It is not legal advice:** where a duty or a period depends on the law, it says so and needs a lawyer's answer.

Keep it current: a new table or column with personal data needs a row here, and the deletion test (`server/test/deletion.test.js`) fails by itself when a table keeps a deleted member's data.

## Tables

| Table | Personal data | Why | Who sees it | Kept | Deleted |
|---|---|---|---|---|---|
| `user` | email, first and last name, role, language, when they confirmed being 18 or older, when they joined; suspension time | the account | the member (account page, export); others see only the public name (first name and last initial, or the family's published name) | while the account exists | account deletion; unconfirmed sign-ups after 7 days |
| `account` | password hash | signing in | nobody (never in a response or the export) | while the account exists | with the account |
| `session` | IP address, browser's user agent, times | staying signed in; shown in the export | the member, in the export | 7 days unused, 30 days at most | expiry (hourly cleanup), sign-out, new password, new email, suspension, account deletion |
| `verification` | the user id, with a hashed reset token | password reset links | nobody | 1 hour | expiry, use, new password, new email, deletion |
| `email_change` | the requested new email, a hashed token | confirming a change of email | the member, in the export | 1 hour | expiry, use, new password, deletion |
| `profile_draft` | everything typed in the profile builder | saving the builder's work | the member | while the account exists | account deletion |
| `au_pair_profile` | age, province, region, languages, experience, skills, education, availability, preferred countries, bio | the public profile | everyone; the member in full | until unpublished | unpublishing, account deletion |
| `family_profile` | family name, country, area, **city**, **children's ages**, languages, offer terms, bio | the public profile | everyone, except city and children's ages: confirmed members only | until unpublished | unpublishing, account deletion |
| `conversation`, `participant` | which members talk to each other, read position | messages | the two members | while either member remains; empty ones 30 days | a member's deletion removes their side; a conversation nobody is left in is deleted; empty ones after 30 days |
| `message` | message text, time, scam flags | messages, scam warnings | the two members | while the conversation exists | the sender's deletion erases the text and flags; the other member keeps "Former member" and the gap (D9) |
| `block` | who blocked whom, when | blocking | the member who blocked | while both accounts exist | unblocking, either account's deletion |
| `report` | reason, details the reporter wrote, and **evidence**: a snapshot of the last 50 messages and every flagged one, both members' public names and ids, the reported member's bio | safety moderation | the owner (`npm run moderation`) | open: until closed; closed: 12 months after closing (D10) | hourly cleanup; deleting an account sets its ids in the row to null but keeps the evidence and details |
| `audit_log` | the user id a moderation or account event concerned, the event's name, time | a record of moderation and deletions | the owner | 12 months (D10) | hourly cleanup, through `purge_audit_log()` (the app itself can't delete from it) |
| `rate_limit` | nothing readable: keys are keyed hashes of the email, IP or user id | limiting abuse | nobody | until the window ends | hourly cleanup |

Contact form messages are **not stored** (D11): they are emailed to the site's address (`CONTACT_EMAIL`) and kept only in that mailbox.

## Kept after an account is deleted

- **Report evidence and details**, until 12 months after the report is closed (D10): a scammer must not be able to erase the evidence by deleting the account, and a victim's own description of what happened stays with the report. The confirmation email and screen say so.
- **The audit log entry** `account.deleted` with the user id, for 12 months.
- **Emails already sent**, in the member's own mailbox and in the email service's records.
- **Backups**, until they expire (Phase 6 sets this; can't confirm the period yet).

A suspended member can't sign in, so can't delete their account here. The owner handles such a request by hand: see [MODERATION.md](MODERATION.md).

## Logs

Logs are written to standard output and kept by the host. They hold no message text, email addresses, names, tokens or IP addresses: one line per request with a request id, method, route pattern and status. One kind of line holds a user id: the daily alert about a member whose messages were flagged in several conversations (Phase 3). Email errors name the kind of email, never the address. How long the host keeps logs: can't confirm yet.

**Cloudflare's own logs** see every request to the app, with the visitor's IP address and the path (ids in paths included), before the Worker passes it on. How long it keeps them depends on the plan: can't confirm.

## Processors

| Who | What it handles | Where |
|---|---|---|
| Railway | the server and the database: everything above | EU West (Amsterdam), as planned in BACKEND_PLAN.md |
| Cloudflare | every request passes through its Worker on rustymaglinte.com, IP addresses included | its global network: can't confirm where requests are processed |
| Resend | account emails (address and language, never what a member typed) and contact form messages (all they contain) | can't confirm the region: check before launch |

Members are mostly in the Philippines and families mostly in Europe, so data moves between the Philippines and the EU in both directions. Which transfer rules apply under the Philippine Data Privacy Act and the GDPR is a question for the lawyer (see the legal checks in BACKEND_PLAN.md).

## Members' rights, as built

| Right | How |
|---|---|
| See their data | `POST /me/export`, with the password: a JSON file (see `server/src/modules/account/export.js` for what is in and out) |
| Correct it | names on the account page; the profile in the builder; email through a confirmed change |
| Delete it | `DELETE /me`, with the password; unpublishing alone with `DELETE /me/profile` |
| Object or ask a question | the contact form |

## Open questions for the lawyer

- Retention of report evidence and the audit log: 12 months is a proposal (D10).
- Whether keeping a deleted member's report details and evidence is allowed, and how to word it.
- Registration with the Philippine National Privacy Commission (NPC Circular 2022-04), as suggestions may count as profiling.
- GDPR duties towards families in Europe, including a representative in the EU, and transfers.
- Whether family profiles may show a city and children's ages to confirmed members (decided by the owner; the lawyer should confirm).
