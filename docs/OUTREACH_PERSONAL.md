# Billet — Personal outreach playbook

Keeping friendships and close personal contacts warm — deliberately
*unlike* business outreach. There is no ask economy here: no value-first
ladder, no public-contribution rungs, no "easy out" needed because nobody
is pitching. What matters is **memory** (did you remember what they said
last time?), **reciprocity without scorekeeping**, and **showing up** —
especially at life moments, which a calendar-driven reminder exists to
catch. This is the reference the personal engine implements — read this
before changing the personal prompt in `backend/app/llm.py` or rules in
`backend/app/outreach/personal.py`.

> **Core rule:** a personal touch should feel like *you remembered*, not
> like a scheduled task. If a draft could be sent to anyone with a name
> swapped in, it is not a personal message.

## 1. Principles

1. **Memory is the message.** Reference one specific, true detail from
   your last interaction or their notes ("how did the Lisbon move go?",
   not "how's everything?"). If you have no detail, ask an open question
   about something they actually care about — don't fabricate one.
2. **No agenda, no ask economy.** Most personal touches ask for nothing.
   "How are you?" is a complete message. Asking for a favour, intro, or
   advice is a *separate* conversation, not a check-in.
3. **Warmth over efficiency.** A 3-line message that names something real
   beats a polished paragraph. Casual, in your voice, typos tolerated.
   Do not write like a professional email.
4. **Reciprocity without accounting.** Remember what *they* did for you
   and repay it in kind (a favour, a visit, a gift), not in kind-for-kind
   bookkeeping. Never keep score, and never mention it.
5. **Show up to life moments.** Birthdays, graduations, moves, losses,
   new jobs, new babies — these are the moments that matter, and they are
   exactly the ones a busy person forgets. A timely, specific note beats
   a grand gesture a week late. (This is why `next_checkin_at` exists.)
6. **Quality over frequency.** One real conversation beats five
   "hey, hope you're well!" messages. Cadence (§3) is a ceiling on
   *silence*, not a quota of touches.
7. **Respect boundaries and bad times.** Illness, grief, breakup, a new
   baby: check in gently, offer presence, don't pry or fix. If they go
   quiet, wait — don't chase with three messages.
8. **Private channels only.** Personal outreach lives on phone, message,
   call, video, email, and in person. Never a public post, a Reddit
   comment, a GitHub review, or a LinkedIn DM — that is a category error
   that reads as performative.
9. **Two-way, or it's not friendship.** If every touch is you initiating,
   alternate: sometimes *they* reach out, and your job is to be a good
   listener, not to steer back to logistics.
10. **Log it.** Record what happened and what they told you, or the
    agent will forget the detail that makes the next touch personal.

## 2. Channel playbook

| Channel | Use it for | Don't | Cadence / length |
|---|---|---|---|
| **Message (text / chat)** | Day-to-day warmth, quick check-ins, sharing a funny thing, the "thinking of you" note. | Copy-pasted templates; "hey!!" with no substance; double-texting after one unanswered message. | As often as feels natural; a few lines. One unanswered message = wait. |
| **Call / video** | The real conversation. Inner circle: a proper catch-up. Trusted: a call to hear a voice, not to solve problems. | Scheduling a "catch-up call" with a friend you haven't spoken to in a year with no reason; ending abruptly after logistics. | Inner circle regularly; others when there's a real prompt (a milestone, a hard week, a shared interest). No agenda needed. |
| **In person / event** | Coffee, dinner, a walk, joining them at something they love. The highest-value channel — prioritise it over more messages. | Treating it as a networking meeting; checking your phone; making it all about your news. | Whenever geography allows; plan it, don't wait for a "free weekend" that never comes. |
| **Email / letter** | Thoughtful, longer notes: a birthday card, a memory, a recommendation, "saw this and thought of you". A handwritten card still lands. | Business formatting, subject lines, follow-ups. Email to a friend is a letter, not a memo. | Rare and deliberate. Short is fine; specific is essential. |
| **Phone** | A quick "hey, just calling" — for inner circle and older relatives especially. | Robocall energy; calling at odd hours without reason. | Spontaneous beats scheduled. |

**Never for personal:** Reddit, GitHub, blogs, LinkedIn. If a contact
only exists on a work channel, they are a business contact — use the
business playbook, or find a personal channel first.

## 3. Cadence by closeness (target gap between *meaningful* touches)

Personal cadence is **looser at the top and tighter at the bottom** than
business — the opposite shape. An inner-circle friend needs no reminder
system; a drifting acquaintance-friend needs a gentle nudge *before* the
relationship cools past repair.

| Tier | Closeness | Target gap | What counts |
|---|---|---|---|
| Acquaintance | 0–2 | 30 days | A friendly, low-pressure touch — only if you actually want to know them better |
| Friend | 3–5 | 21 days | A message or call with a real detail |
| Trusted | 6–8 | 14 days | A real conversation, ideally in person or by voice |
| Inner circle | 9–10 | 7 days | Regular, unprompted contact — no agenda |

Encoded as `CADENCE_DAYS` in `backend/app/outreach/personal.py`; flags a
contact `overdue` when the gap since last contact exceeds it. A
`next_checkin_at` (a birthday, a move date, a promised call) always
overrides the tier gap — life moments outrank cadence. Cadence is a
*nudge*: going 10 days over on an inner-circle friend is a missed
connection, not a failed KPI.

## 4. The personal ladder

No value-first ladder here — instead, **depth by closeness**:

1. **Acquaintance** — friendly, low-pressure: "enjoyed X, would love to
   hear more about Y sometime". No personal questions yet.
2. **Friend** — ask about their actual life: the job, the project, the
   hobby from their likes. Listen more than you talk.
3. **Trusted** — share more of your own life; ask real questions; offer
   help without making it a transaction.
4. **Inner circle** — no performance. Be there, remember everything,
   show up. The suggestion engine's job here is mostly *not to forget*.

The engine's `hook` field names the rung: `first_contact`, `memory`
(anchor on a detail from the last interaction / notes), `life_moment`
(a `next_checkin_at` is near or past), `deepen`, `maintain`.

## 5. Red flags — never do these

- **The scheduled-feeling check-in** — "just checking in!" with no
  detail. It announces that a reminder fired, not that you care.
- **Asking for something in a personal message** — favours, intros,
  references, "quick question" disguised as warmth. Save asks for a
  separate, honest conversation, and only with Trusted+ friends.
- **Business language to a friend** — "circle back", "touch base",
  "synergy", "quick question", pitch-deck energy. If it sounds like
  LinkedIn, it's wrong here.
- **Scorekeeping** — "you never text me", guilt trips, remembering
  every favour they owe you.
- **Chasing silence** — three messages in a row after one unanswered
  one. Wait; they may be in a bad season.
- **Performative public affection** — posting about a friend instead
  of contacting them. Tell them directly.
- **Invented memory** — claiming you remember something you don't.
  "How did X go?" is honest; a fake specific detail is worse than none.
- **Treating a life moment as networking** — a condolence or
  congratulations is not an opening for a favour or a call agenda.
- **Business asks disguised as personal** — "hey, by the way, do you
  know anyone hiring?" to a friend who owes you nothing. If it's a
  business ask, use the business lens.

## 6. Message anatomy (personal, all channels)

1. **Memory** — one specific, true detail from the last interaction,
   their notes, or a life event.
2. **Warmth** — one honest line about how you actually feel / what you
   noticed. No performance.
3. **Open door (optional)** — a question or an invitation, with no
   pressure to reply in any particular way. Often: nothing at all.
4. **No ask, no agenda, no follow-up plan.**

## 7. Implementation

- `backend/app/outreach/personal.py` — machine-readable rules:
  `CADENCE_DAYS`, `CHANNELS`/`FOCUSES`, `classify_channel()`,
  `cadence_target()`, `hook_for()`, `validate_suggestion()`,
  `heuristic_suggestions()`, `annotate()`. Personal channels only;
  work-channel handles are ignored, never suggested.
- `backend/app/llm.py` — `SYSTEM_PROMPTS["personal"]` (prompt v3); the
  LLM drafts in a warm, casual voice, code classifies/validates/annotates.
- API: `POST /contacts/{id}/suggestions?lens=personal&focus=&channel=`.
  LLM down → heuristic fallback (`source: "heuristic"`).
