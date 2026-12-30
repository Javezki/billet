"""Business (engineering / tech) outreach engine — see docs/OUTREACH_BUSINESS.md.

The local LLM drafts the prose, but *decisions* — which channel, how soon,
whether a draft violates a red flag — are made here, in code, so a small
local model can't quietly turn outreach into a cold pitch. When the LLM
is down, `heuristic_suggestions()` still produces playbook-shaped advice
instead of a 503.
"""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

from ..models import ContactOut, InteractionOut, SuggestionItem, closeness_tier

# Target gap between *substantive* touches, by closeness tier (OUTREACH_BUSINESS.md §3).
CADENCE_DAYS: dict[str, int] = {
    "Acquaintance": 60,
    "Friend": 25,
    "Trusted": 17,
    "Inner circle": 10,
}

CHANNELS = ("reddit", "blog", "github", "linkedin", "email", "event", "call", "message")
FOCUSES = ("maintain", "deepen", "ask", "public")

# Social keys in ContactOut.social that point at a public engineering channel.
_SOCIAL_CHANNEL: dict[str, str] = {
    "reddit": "reddit", "github": "github", "linkedin": "linkedin",
    "blog": "blog", "website": "blog", "x": "blog", "twitter": "blog",
    "dev.to": "blog", "devto": "blog", "hashnode": "blog", "substack": "blog",
}

# First-contact / cold-pitch phrases (OUTREACH_BUSINESS.md §5). Case-insensitive substring
# match — deliberately blunt: a draft containing one is a pitch, whatever the
# model's intent was. A "no" variant (e.g. "not a cold call") is exempted by
# checking the negated form first.
_COLD_PITCH_PHRASES = (
    "pick your brain", "quick question", "just bumping", "just following up",
    "bump this up", "just touching base", "touching base", "circle back",
    "synergy", "leverage your expertise", "game-changer", "mind-blowing",
    "i'd love to pick", "i would love to pick",
)
_NEGATED = ("not a cold", "no cold", "isn't a cold", "is not a cold")

# Generic fluff that signals the draft is not tied to this person (§1.1).
_GENERIC_PHRASES = ("love your work", "great work", "keep up the good work",
                    "inspired by your work", "your work is amazing")


def classify_channel(contact: ContactOut, interactions: list[InteractionOut] | None = None) -> str:
    """Best channel for the next touch, from handles first, then history.

    A public handle (GitHub/Reddit/blog) beats a private one: value-first
    outreach starts in public (§4). Email is the ask channel, so it only
    wins when nothing public exists or the last touch was email.
    """
    social = {k.lower(): v for k, v in (contact.social or {}).items() if v and v.strip()}
    for key, channel in _SOCIAL_CHANNEL.items():
        if key in social:
            return channel
    if contact.website:
        return "blog"
    if interactions:
        last = max(interactions, key=lambda i: i.occurred_at)
        return {"email": "email", "video": "call", "call": "call",
                "in_person": "event", "event": "event"}.get(last.channel, "message")
    return "email" if contact.email else "message"


def cadence_target(contact: ContactOut, today: date | None = None) -> tuple[date, str]:
    """(next due date, status) — `next_checkin_at` overrides the tier gap."""
    today = today or datetime.now(timezone.utc).date()
    if contact.next_checkin_at:
        due = contact.next_checkin_at.date()
        return due, "overdue" if due < today else "due_soon" if due <= today + timedelta(days=3) else "on_track"
    tier = closeness_tier(contact.closeness)
    gap = CADENCE_DAYS[tier]
    if contact.last_contact_at is None:
        return today, "due"  # never logged: outreach is due now
    due = contact.last_contact_at.date() + timedelta(days=gap)
    if due < today:
        return due, "overdue"
    if due <= today + timedelta(days=3):
        return due, "due_soon"
    return due, "on_track"


def hook_for(contact: ContactOut, channel: str, focus: str = "maintain") -> str:
    """Which rung of the value-first ladder (§4) this suggestion sits on."""
    if focus == "public" or channel in ("reddit", "blog", "github"):
        return "public_contribution"
    if focus == "ask" and contact.closeness >= 6:
        return "earned_ask"
    if contact.last_contact_at is None or contact.closeness < 3:
        return "first_contact"
    if focus == "deepen":
        return "deepen"
    return "maintain"


def _first_like(contact: ContactOut) -> str | None:
    return contact.likes[0] if contact.likes else None


def heuristic_suggestions(contact: ContactOut, interactions: list[InteractionOut] | None,
                          focus: str = "maintain", channel: str | None = None,
                          today: date | None = None) -> list[SuggestionItem]:
    """Playbook-shaped fallback when the LLM is unavailable — no prose tricks,
    every draft is a template anchored to a real fact from the profile."""
    interactions = interactions or []
    channel = channel or classify_channel(contact, interactions)
    due, status = cadence_target(contact, today)
    hook = hook_for(contact, channel, focus)
    name = contact.preferred_name or contact.display_name
    like = _first_like(contact)
    last = max(interactions, key=lambda i: i.occurred_at) if interactions else None
    timing = f"Due {due.isoformat()} ({status.replace('_', ' ')})" if status != "on_track" else f"Next touch around {due.isoformat()}"

    suggestions: list[SuggestionItem] = []
    if channel == "reddit":
        topic = like or (contact.title or "their stack")
        suggestions.append(SuggestionItem(
            title=f"Add a substantive comment in r/{'webdev' if not contact.title else 'programming'}",
            detail=(f"Find a live thread about {topic} and add a concrete point, example, or "
                    f"correction — substance first, no link-dropping. If {name} comments there, "
                    f"reply to their take with a real follow-up, not praise."),
            draft=None,
            rationale=f"Reddit outreach is public contribution ({hook}); DM only after visible participation."))
    elif channel == "github":
        suggestions.append(SuggestionItem(
            title="Review or fix something real in their repo",
            detail=("Pick one open issue: reproduce it, then either open a focused PR with a test "
                    "or leave a review that names a concrete failure case. One PR at a time."),
            draft=None,
            rationale=f"GitHub earns trust through code, not messages ({hook})."))
    elif channel == "blog":
        suggestions.append(SuggestionItem(
            title=f"Comment on {name}'s latest post — with a real observation",
            detail=(f"Reference one specific claim or example from the post and add what it "
                    f"changed for you or where you'd push back. A bare 'great post' is a failure."),
            draft=None,
            rationale=f"Blog outreach is engagement before any pitch ({hook})."))
    elif channel == "linkedin":
        suggestions.append(SuggestionItem(
            title=f"Connect with a one-line context, then wait",
            detail=(f"Request a connection citing one real context (shared project, event, their "
                    f"post). Message only days later, and only about work — never a cold 'pick "
                    f"your brain' DM."),
            draft=f"Hi {name} — [one real context: e.g. saw your post on X / met at Y]. I'd value staying in touch.",
            rationale=f"LinkedIn is a connection-first channel ({hook})."))
    elif channel == "email":
        anchor = (f"following up on our last touch ({last.occurred_at.date()})" if last
                  else f"reaching out because {like} came up for me" if like
                  else f"reaching out — {contact.title or 'your work'} is on my mind")
        suggestions.append(SuggestionItem(
            title="Send one short, value-first email",
            detail=(f"Subject = the hook, not 'quick question'. {anchor.capitalize()}; lead with "
                    f"one specific thing, make one small ask (or none), and end with an easy out. "
                    f"One follow-up at most, after 7–10 days, with something new."),
            draft=f"Hi {name},\n\n[Specific hook: one thing from their work or our last conversation.]\n\n[One small ask — or none.]\n\nNo worries at all if now's not right — happy to drop it.\n\n[Your name]",
            rationale=f"Email is the ask channel; keep it small and declineable ({hook})."))
    else:  # event / call / message
        suggestions.append(SuggestionItem(
            title="Book a short, agenda-led touch",
            detail=("15 minutes, agenda in advance, end with a next step. Confirm 24h ahead; "
                    "recap in writing afterwards. No open-ended 'catch up' calls with acquaintances."),
            draft=f"Hi {name} — could we do 15 minutes this week? Agenda: [one item]. I'll send a calendar invite with the details.",
            rationale=f"Calls/events work after written rapport ({hook})."))

    if like and channel not in ("reddit", "github", "blog"):
        suggestions.append(SuggestionItem(
            title=f"Anchor the next touch on {like}",
            detail=(f"Use {like} as the hook instead of generic small talk — reference it in the "
                    f"opening line, not as a forced 'so I heard you like …'."),
            draft=None,
            rationale=f"Specificity to {name} is what separates outreach from a template ({hook})."))
    if focus == "ask" and contact.closeness < 6:
        suggestions.append(SuggestionItem(
            title="Do not make the ask yet — deposit first",
            detail=("Closeness is below Trusted, so an ask now reads as a cold pitch. Do one "
                    "public contribution or a low-ask note first, then revisit."),
            draft=None,
            rationale="Value-first ladder (§4): asks land after deposits."))
    return annotate(suggestions[:4], contact, channel, focus, source="heuristic", today=today)


def validate_suggestion(item: SuggestionItem, contact: ContactOut | None = None) -> tuple[SuggestionItem, list[str]]:
    """Hard guardrails on LLM output. Returns (item, warnings).

    Cold-pitch / hype phrases in a draft are stripped (draft -> None) and
    flagged, rather than trusting the model to have followed the prompt.
    Personal contacts never get business-ask drafts and vice versa.
    """
    warnings: list[str] = []
    draft = item.draft
    if draft:
        low = draft.lower()
        if any(neg in low for neg in _NEGATED):
            pass  # explicitly not a cold pitch — leave it
        else:
            bad = [p for p in _COLD_PITCH_PHRASES if p in low]
            if bad:
                warnings.append(f"draft contained cold-pitch phrase(s) {bad}; draft dropped")
                draft = None
            elif contact and contact.kind == "personal" and any(
                    p in low for p in ("hire", "hiring", "opportunity", "pitch deck", "investor")):
                warnings.append("business ask sent to a personal contact; draft dropped")
                draft = None
    if draft and any(p in draft.lower() for p in _GENERIC_PHRASES):
        warnings.append("draft reads generic (no specific hook); consider rewriting")
    return item.model_copy(update={"draft": draft}), warnings


def annotate(items: list[SuggestionItem], contact: ContactOut, channel: str,
             focus: str, source: str, today: date | None = None) -> list[SuggestionItem]:
    # `playbook` is stamped on the SuggestionSet by the endpoint, but keep
    # per-item metadata lens-agnostic: callers use `lens` only where needed.
    due, status = cadence_target(contact, today)
    timing = f"Due {due.isoformat()} ({status.replace('_', ' ')})" if status in ("overdue", "due", "due_soon") else f"Next touch around {due.isoformat()}"
    return [
        item.model_copy(update={
            "channel": channel, "timing": timing,
            "hook": hook_for(contact, channel, focus), "source": source,
        })
        for item in items
    ]
