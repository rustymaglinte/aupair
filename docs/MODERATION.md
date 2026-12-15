# Moderation

Members report conversations from the Messages page. Reports wait in a queue that the owner works through with a command on the server. There is no admin page and no HTTP route to these commands (decision D8).

## Running the command

Locally, from the repository root:

```bash
DATABASE_URL=postgres://aupair_api:aupair@127.0.0.1:54329/aupair npm run moderation -- list
```

In production, run it from a Railway shell for the app service, where `DATABASE_URL` is already set. The restricted app login is enough: the command needs no owner rights.

| Command | Does |
|---|---|
| `list` | Open reports, oldest first: id, age, reason, the flags on the reported member's messages. Never their text |
| `list --all` | Every report, with its status |
| `show <report>` | The evidence: both members' public names and user ids, the details the reporter wrote, the reported member's bio, every flagged message from them and the last 50 messages, with their flags |
| `dismiss <report> "<note>"` | Closes the report and changes nothing else |
| `suspend <report> "<note>"` | Suspends the reported member, ends all their sessions and closes the report |
| `unsuspend <user>` | Lifts a suspension (use the user id from `show`) |

Every change writes the audit log (`audit_log`) in the same transaction: who acted (`moderation-cli`), what, and the report or user id. Nothing in it can be changed or deleted by the app.

Text in `show` is printed safely. Whatever a member wrote is on lines of its own, each starting with `    | ` and short enough not to wrap in your terminal, and is cut at 500 characters. Control, text-direction, invisible, private-use and unassigned characters, marks with no letter under them or stacked more than two, and every space but the plain one, appear as `\u{…}`, and a backslash as `\\`, so a message can't fake output or hide words in your terminal. Piped into a pager or a file, lines are cut to fit your terminal if it is known, else to 60 columns; set `COLUMNS` to change that.

## What the evidence is

A snapshot taken when the report was made. It survives the messages being erased and both accounts being deleted. It holds public names, never emails, addresses, IPs or sessions. The reporter can't see the report afterwards, and the reported member is never told who reported them.

## What a suspension does

- Signs the member out everywhere, at once, and stops them signing in (they get the same answer as a wrong password). Reset links already sent to them stop working.
- Hides their profile from browsing, details, the shortlist and suggestions.
- Stops anyone messaging them, and them messaging anyone. Their conversations stay, marked so nobody can reply.
- Sends them no password-reset email.

It doesn't delete the account or its data. Deleting is the member's own choice (Backend Phase 4), but a suspended member can't sign in to do it. If one asks you to delete their account (through the contact form, say), check the request comes from the account's email address, then delete it by hand in one transaction, as `deleteAccount` in `server/src/modules/account/service.js` does: erase their sent messages, clear them from `conversation` (`member_low`, `member_high`, `created_by`) in one statement, delete their `verification` rows and the user, delete conversations left with no participant, and add `account.deleted` with their id to `audit_log`. Reports about them keep their evidence until retention ends.

## Deciding

- **Suspend** when a member asks for money, fees, documents or account details, pushes to move the chat off the site to ask for those, or impersonates a family or agency. These are the scams this site exists to prevent.
- **Dismiss** a misunderstanding (an au pair asking about a legal pocket-money amount, say) with a note saying why.
- When unsure, read the reported member's other reports: `list --all`, then `show` each one with the same user id.
- The flags (`money`, `documents`, `offPlatform`) come from the keyword check. They are hints, not verdicts: read the messages.

## When someone may be in danger

If a report or a message suggests someone is being trafficked, held, threatened, or is already abroad and in trouble, the site can't help directly. Act on the report the same day, and point the member to the official offices listed on the site's Safety page (`src/data/helpContacts.js`):

- **1343 Actionline against Human Trafficking**: 1343 in Metro Manila, (02) 1343 elsewhere, +63 2 1343 from abroad, 24 hours a day.
- **Department of Migrant Workers (DMW)**: 1348, for illegal recruitment and job scams.
- **The Philippine embassy in the host country**, through the DFA: linked from each country guide.
- **Commission on Filipinos Overseas (CFO)**: (02) 8552-4700, for registration questions and complaints.

These numbers are not verified yet (`docs/VERIFY.md` §3). The site has no way to contact a member except through their account, and must never pass their details to anyone without their consent, except as the law requires.

## Alerts

The server logs `A member's messages were flagged in several conversations today` once a day per sender, when their messages are flagged in 3 conversations. It holds the sender's user id, counts and flag names, never text. Alert on it (Backend Phase 6). There may be no report yet: look the member up by that id in the database, and suspend only on what their messages show.

## Still to decide (owner)

- Who reads reports, and how often. Until someone is named, a report can wait unread, so check `list` at least daily once the site has real members.
- How long reports and the audit log are kept. Built as 12 months after a report is closed, and 12 months for the audit log (D10): confirm with a lawyer. Open reports are never deleted.
