"""Personal outreach engine — see docs/OUTREACH_PERSONAL.md.

Deliberately NOT the business engine with a softer tone. Personal
contact-keeping has no value-first ladder, no asks, and no public
channels: memory is the message, private channels only, and cadence is
looser for the inner circle than for drifting friends. The local LLM
drafts prose; the decisions (channel, timing, red flags) are made here.
"""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

from ..models import ContactOut, InteractionOut, SuggestionItem, closeness_tier

# Target gap between *meaningful* touches (OUTREACH_PERSONAL.md §3).
# Looser at the top, tighter for drifting friends — the reverse shape
# of the business cadence.
CADENCE_DAYS: dict[str, int] = {
    "Acquaintance": 30,
    "Friend": 21,
    "Trusted": 14,
    "Inner circle": 7,
}

# Private channels only. Public/work channels (reddit, github, blog,
# linkedin) are a category error for personal outreach (§2) and are
# never suggested, even if the contact has handles for them.
CHANNELS = ("message", "call", "video", "in_person", "email")
FOCUSES = ("maintain", "deepen", "remember")

# Personal hooks: the rung a suggestion sits on (OUTREACH_PERSONAL.md §4).
HOOKS = ("first_contact", "memory", "life_moment", "deepen", "maintain")

# Business / transactional language in a personal draft (§5): a draft
# with one of these is not a personal message, whatever the model's intent.
_BUSINESS_PHRASES = (
    "quick question", "circle back", "touch base", "just checking in",
    "synergy", "pick your brain", "hiring", "opportunity for you",
    "pitch deck", "investor", "follow up on our last", "just bumping",
    "just following up", "value add", "game-changer", "mind-blowing",
    "i'd love to pick", "i would love to pick",
)
_NEGATED = ("not a cold", "no cold", "isn't a cold", "is not a cold")

# Generic warmth with no memory of this person (§1.1) — soft warn only.
_GENERIC_PHRASES = ("hope you're doing well", "hope you are doing well",
                    "hope all is well", "hope things are well", "just wanted to say hi",
                    "long time no see", "been a while")


def classify_channel(contact: ContactOut, interactions: list[InteractionOut] | None = None) -> str:
    """Best personal channel: history first, then contact data.

    Work handles (GitHub/Reddit/LinkedIn/blog) are ignored on purpose —
    they belong to the business lens. Email wins only when there's no
    history and no phone; otherwise a message is the warmest default.
    """
    if interactions:
        last = max(interactions, key=lambda i: i.occurred_at)
        return {"in_person": "in_person", "event": "in_person", "call": "call",
                "video": "video", "email": "email", "message": "message"}.get(last.channel, "message")
    if contact.phone:
        return "message"
    return "email" if contact.email else "message"


def cadence_target(contact: ContactOut, today: date | None = None) -> tuple[date, str]:
    """(next due date, status). A life moment (`next_checkin_at`) always
    outranks the tier gap — a birthday beats a cadence table (§1.5)."""
    today = today or datetime.now(timezone.utc).date()
    if contact.next_checkin_at:
        due = contact.next_checkin_at.date()
        return due, "overdue" if due < today else "due_soon" if due <= today + timedelta(days=3) else "on_track"
    tier = closeness_tier(contact.closeness)
    gap = CADENCE_DAYS[tier]
    if contact.last_contact_at is None:
        return today, "due"  # never logged: a friendly first touch is due now
    due = contact.last_contact_at.date() + timedelta(days=gap)
    if due < today:
        return due, "overdue"
    if due <= today + timedelta(days=3):
        return due, "due_soon"
    return due, "on_track"


def hook_for(contact: ContactOut, channel: str, focus: str = "maintain", today: date | None = None) -> str:
    """Which rung of the personal ladder (§4) this suggestion sits on."""
    today = today or datetime.now(timezone.utc).date()
    if contact.next_checkin_at and contact.next_checkin_at.date() <= today + timedelta(days=3):
        return "life_moment"
    if focus == "remember":
        return "memory"
    if contact.last_contact_at is None or contact.closeness < 3:
        return "first_contact"
    if focus == "deepen":
        return "deepen"
    return "memory" if (contact.likes or contact.notes) else "maintain"


def _memory_anchor(contact: ContactOut, interactions: list[InteractionOut]) -> str | None:
    """One true, specific thing to anchor on: the last interaction's
    summary first, then a like, then the notes. Never invented."""
    if interactions:
        last = max(interactions, key=lambda i: i.occurred_at)
        if last.summary:
            return last.summary
    if contact.likes:
        return f"they like {contact.likes[0]}"
    if contact.notes:
        return "something from your notes about them"
    return None


def heuristic_suggestions(contact: ContactOut, interactions: list[InteractionOut] | None,
                          focus: str = "maintain", channel: str | None = None,
                          today: date | None = None) -> list[SuggestionItem]:
    """Personal playbook fallback when the LLM is unavailable. Warm,
    specific, and agenda-free — every draft is anchored to a real fact
    from the profile, never a template with a name swapped in."""
    interactions = interactions or []
    channel = channel or classify_channel(contact, interactions)
    due, status = cadence_target(contact, today)
    hook = hook_for(contact, channel, focus, today=today)
    name = contact.preferred_name or contact.display_name
    anchor = _memory_anchor(contact, interactions)
    timing = (f"Due {due.isoformat()} ({status.replace('_', ' ')})"
              if status != "on_track" else f"Next touch around {due.isoformat()}")

    suggestions: list[SuggestionItem] = []
    if hook == "life_moment":
        suggestions.append(SuggestionItem(
            title=f"Mark the life moment — {name}'s check-in is {due.isoformat()}",
            detail=("A date is set for them (birthday, move, milestone). Send something "
                    "specific and on time — a card, a message naming the moment, a call. "
                    "Timely and specific beats grand and late."),
            draft=(f"Hi {name} — thinking of you today. Hope it's a good one. "
                   "[One line about the moment, in your voice.]"),
            rationale="Life moments outrank cadence (OUTREACH_PERSONAL.md §1.5)."))
    elif channel == "in_person":
        suggestions.append(SuggestionItem(
            title=f"See {name} in person — plan it, don't wait",
            detail=("In person beats more messages. Pick a concrete plan (coffee, dinner, "
                    "a walk, joining them at something they love) and propose a specific "
                    "time, not 'sometime soon'."),
            draft=(f"Hi {name} — fancy [coffee / a walk / dinner] this week? I can do "
                   "[day/time]. No big plan, just good to catch up."),
            rationale="In person is the highest-value personal channel (§2)."))
    elif channel in ("call", "video"):
        suggestions.append(SuggestionItem(
            title=f"Call {name} — hear a voice, no agenda",
            detail=("A proper catch-up, not logistics. Ask one real question (from the "
                    "anchor below) and actually listen. End when it feels natural, not "
                    "on a schedule."),
            draft=(f"Hi {name} — just calling to say hi. How's {anchor or 'things'} going?"),
            rationale="Calls are for connection, not problem-solving (§2)."))
    elif channel == "email":
        suggestions.append(SuggestionItem(
            title=f"Send {name} a thoughtful note — a letter, not a memo",
            detail=("Email to a friend is a letter. Short is fine; specific is essential. "
                    "Name one real memory or something you noticed, and leave it at that."),
            draft=(f"Hi {name},\n\n[One specific memory or thing you noticed about them.]\n\n"
                   "No need to reply in any particular way — just wanted you to know I was thinking of you.\n\n[Your name]"),
            rationale="Personal email is deliberate and rare (§2)."))
    else:  # message
        suggestions.append(SuggestionItem(
            title=f"Send {name} a short, specific message",
            detail=("A few lines, one real detail, no template. If they don't reply, "
                    "wait — one unanswered message is not a reason to double-text."),
            draft=(f"Hi {name} — been thinking about {anchor}. How did that go?" if anchor else f"Hi {name} — just thinking of you. How are things on your end?"),
            rationale="Warmth over efficiency (§1.3)."))

    if anchor and hook not in ("life_moment",):
        suggestions.append(SuggestionItem(
            title=f"Anchor the next touch on: {anchor}",
            detail=(f"Use this as the opening line instead of generic 'how are you?' "
                    f"— it is what makes the message feel like you remembered."),
            draft=None,
            rationale="Memory is the message (§1.1)."))
    if contact.closeness < 3 and focus == "deepen":
        suggestions.append(SuggestionItem(
            title="Keep it low-pressure — this is still an acquaintance",
            detail=("Don't push for depth yet. One friendly, easy touch that leaves "
                    "the door open is better than a big ask for a real conversation."),
            draft=None,
            rationale="Depth follows closeness (§4), not the other way round."))
    return annotate(suggestions[:4], contact, channel, focus, source="heuristic", today=today)


def validate_suggestion(item: SuggestionItem, contact: ContactOut | None = None) -> tuple[SuggestionItem, list[str]]:
    """Hard guardrails on LLM output. Returns (item, warnings).

    Business/transactional language in a personal draft is stripped
    (draft -> None) and flagged: a personal message with 'quick question'
    or a hiring ask is a category error, not a style choice. Generic
    warmth with no memory is a soft warning, not a drop.
    """
    warnings: list[str] = []
    draft = item.draft
    if draft:
        low = draft.lower()
        if any(neg in low for neg in _NEGATED):
            pass  # explicitly not a cold pitch — leave it
        else:
            bad = [p for p in _BUSINESS_PHRASES if p in low]
            if bad:
                warnings.append(f"draft contained business/transactional phrase(s) {bad}; draft dropped")
                draft = None
    if draft and any(p in draft.lower() for p in _GENERIC_PHRASES):
        warnings.append("draft reads generic (no specific memory of this person); consider rewriting")
    return item.model_copy(update={"draft": draft}), warnings


def annotate(items: list[SuggestionItem], contact: ContactOut, channel: str,
             focus: str, source: str, today: date | None = None) -> list[SuggestionItem]:
    due, status = cadence_target(contact, today)
    timing = (f"Due {due.isoformat()} ({status.replace('_', ' ')})"
              if status in ("overdue", "due", "due_soon") else f"Next touch around {due.isoformat()}")
    return [
        item.model_copy(update={
            "channel": channel, "timing": timing,
            "hook": hook_for(contact, channel, focus, today=today), "source": source,
        })
        for item in items
    ]
