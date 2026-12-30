# Billet — Business outreach playbook (engineering / tech)

Networking for **professional** contacts: engineers, leads, founders,
maintainers, hiring people. Specialised from general outreach guidance
(Reddit, blogs, conferences, GitHub, LinkedIn). This is the reference the
business engine implements — read this before changing the business prompt
in `backend/app/llm.py` or rules in `backend/app/outreach/business.py`.

> **Core rule:** outreach is *value first, ask second* — usually value with
> no ask at all. If the first message contains a request, it is a cold
> pitch and should be treated as one (see §5).

## 1. Principles

1. **Earn the reply.** Lead with something specific and useful: a relevant
   thread, commit, post, or project — never "saw your profile / love your work."
2. **One concrete hook, one clear intent.** Every message has exactly one
   reason to exist and one next step (reply, read, look, 15-min call). Three
   asks = zero asks.
3. **Show work, don't claim it.** Link the PR, gist, post, or repo. "I built
   X" with no link reads as a claim; with a link it is evidence.
4. **Respect the medium.** A comment, a DM, and an email are different
   genres. Do not paste an email into a Reddit comment or a LinkedIn DM.
5. **No spam cadence.** One substantive touch, then wait. A second touch
   only with *new* value (follow-up to their work, not "just bumping this").
   Never three nudges in a row.
6. **No invented facts, no flattery loops.** Don't claim shared history,
   attendance, or expertise you can't point at. Sycophancy ("genius take!")
   trains the other person to ignore you.
7. **Give before you take.** Contribute visibly first (comment, review,
   share, cite). Asks land after deposits, not before.
8. **Make it easy to say no.** End with a low-friction out ("no worries if
   not your thing", "happy to drop it"). A gracious no keeps the door open.
9. **Match cadence to closeness** (§3). Acquaintances are event/work-anchored
   only; inner circle can be personal.
10. **Log it.** Every touch becomes an interaction, or the agent will
    re-suggest the same move tomorrow.

## 2. Channel playbook

| Channel | Use it for | Don't | Cadence / length |
|---|---|---|---|
| **Reddit** (r/programming, r/webdev, r/devops, r/selfhosted, subreddit of their stack) | Public, on-topic comments that add a concrete point, example, or correction. Answer questions in their area; cite sources. | DM strangers out of the blue; self-promote your repo in threads where you don't belong; copy-paste the same comment across subs; argue from authority. | Comment often, DM almost never. A DM only after visible public participation, and only about *their* thread. Keep comments 2–5 sentences, substance first. |
| **Blogs / newsletters** | Comment with a real observation or a "this changed how I X" note. Share with a one-line *why*, not a bare link. Pitch a guest post / interview only after commenting/reading regularly. | Drive-by "great post!!" comments; link-bait; cold-pitching a post you haven't engaged with. | Comment within days of reading. Share once, with context. No follow-up email within a week of a pitch. |
| **GitHub** | Code review, bug report with repro, small PR that fixes something real, thoughtful issue discussion. Star + a comment beats a star alone. | Open a PR with no issue context; mass-star; DM maintainers about feature requests; fork-and-forget. | Review promptly, be specific ("this breaks when X", with a test). One PR at a time per repo until trusted. |
| **LinkedIn** | Connection request with a genuine 1-line context (event, shared project, their post). DM only after a connection, and only about work. | "I'd love to pick your brain" cold DMs; auto-generated connection notes; posting your CV as outreach. | Connection first, message days later. Keep DMs short; move real talk to email/video. |
| **Email** | The ask channel: intros, calls, hiring-adjacent, collaborations. Subject = the hook, not "quick question". | Newsletters-as-asks; attachments without context; following up before 7–10 days with nothing new. | Tue–Thu, mid-morning in *their* timezone. 3–5 short paragraphs, one ask, easy out. One follow-up max, with new value. |
| **Events / conferences** | Real conversation, then a *same-day* follow-up referencing one specific thing said. Book the next concrete step before leaving. | "Great meeting you" with no specifics; collecting cards as a trophy; re-adding on LinkedIn without a follow-up message. | Follow up within 24h. Second touch only if they reply or a real deadline passes. |
| **Call / video** | Only after written rapport exists, or with a Trusted+ contact. Agenda in advance, 15 min, end with a decision/next step. | Cold calls to people you only know online; open-ended "catch up" calls with acquaintances. | Schedule, don't ambush. Confirm 24h ahead. |

## 3. Cadence by closeness (target gap between *substantive* touches)

| Tier | Closeness | Target gap | What counts |
|---|---|---|---|
| Acquaintance | 0–2 | 60 days | Event-anchored, public-channel first |
| Friend | 3–5 | 25 days | Comment / share / useful link |
| Trusted | 6–8 | 17 days | Real conversation or work exchange |
| Inner circle | 9–10 | 10 days | Personal check-in, no agenda needed |

Encoded as `CADENCE_DAYS` in `backend/app/outreach/business.py`; flags a
contact `overdue` when the gap since last contact exceeds it. A
`next_checkin_at` set by you overrides the computed target. Cadence is a
*nudge*, not a quota: a stale acquaintance is better served by a good
public comment than a forced DM.

## 4. The value-first ladder

1. **Lurk & learn** — read their last 3–5 posts/commits/threads. Note one
   specific thing.
2. **Public contribution** — comment, review, answer, share-with-context.
3. **Private, low-ask note** — "saw X, thought of you / found Y useful".
   No ask, or a tiny one ("open to a 15-min look at this?").
4. **Ask** — intro, collaboration, advice. Only after 1–3 deposits, and
   only when the ask is specific and small.

The engine's `hook` field names which rung a suggestion sits on
(`public_contribution`, `earned_ask`, `first_contact`, `deepen`,
`maintain`); the LLM prompt forbids jumping to rung 4 for
Acquaintance/Friend contacts with no recent interaction.

## 5. Red flags — never do these

- **Cold pitch as first contact** ("quick question", "pick your brain",
  hiring / selling / fundraising ask with no prior contact).
- **Mass outreach** — same draft to many people, or a template with a name
  swapped in. Personalisation is the hook, not the greeting.
- **Follow-up without new value** — "just bumping this up" is a nudge, not
  a message. Add something (their new post, your new work, a relevant link).
- **Flattery and hype** — "game-changer", "mind-blowing", emoji storms.
  Engineers smell it instantly.
- **Invented common ground** — fake "we met at X" / "I saw your talk".
  If it's not in the contact's notes/interactions, don't say it.
- **Asking for a referral / intro on first contact.** Intros are earned
  and should be mutual-value, not extraction.
- **Ghosting after a yes** — confirm, show up, recap. Reliability is the
  whole asset.
- **Public shaming / ratio-ing** on Reddit or socials, even when right.
  Correct privately, or with evidence in the thread.
- **Business asks to a personal contact** — wrong lens entirely (see
  `OUTREACH_PERSONAL.md`).

## 6. Message anatomy (business, all channels)

1. **Hook** — one specific, verifiable reference ("your post on X", "the
   PR in Y", "we talked about Z at …").
2. **Substance** — what you noticed, built, or learned. 1–3 sentences.
3. **One ask (or none)** — small, specific, easy to decline.
4. **Easy out** — a sentence that makes "no" costless.

## 7. Implementation

- `backend/app/outreach/business.py` — machine-readable rules:
  `CADENCE_DAYS`, `CHANNELS`/`FOCUSES`, `classify_channel()`,
  `cadence_target()`, `hook_for()`, `validate_suggestion()`,
  `heuristic_suggestions()`, `annotate()`.
- `backend/app/llm.py` — `SYSTEM_PROMPTS["business"]` (prompt v3); the
  LLM drafts, code classifies/validates/annotates.
- API: `POST /contacts/{id}/suggestions?lens=business&focus=&channel=`.
  LLM down → heuristic fallback (`source: "heuristic"`).
