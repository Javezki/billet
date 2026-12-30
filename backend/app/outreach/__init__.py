"""Outreach dispatch layer.

Two playbooks, no shared logic (docs/OUTREACH.md):
  - `business`  -> docs/OUTREACH_BUSINESS.md  (engineering / tech contacts)
  - `personal`  -> docs/OUTREACH_PERSONAL.md  (friends / family / close)

Each lens has its own engine module with its own channels, focuses,
cadence, hooks, validator, and heuristic fallback. This package only
resolves which lens applies and forwards — it contains no playbook
rules of its own, so the two lenses cannot drift into one another.
"""
from __future__ import annotations

from . import business, personal

LENSES = ("business", "personal")

_MODULES = {"business": business, "personal": personal}


def resolve_lens(contact_kind: str, lens: str | None = None) -> str:
    """Pick the playbook for a contact.

    An explicit `lens` wins (that's how `kind="both"` contacts get
    either treatment). Otherwise `personal` kinds get the personal
    playbook; everything else — business and both — defaults to
    business, the lens with the most structure to lean on.
    """
    if lens is not None:
        if lens not in _MODULES:
            raise ValueError(f"unknown lens: {lens!r} (expected one of {LENSES})")
        return lens
    return "personal" if contact_kind == "personal" else "business"


def playbook(kind: str, lens: str | None = None):
    """The engine module for this contact (and optional lens override)."""
    return _MODULES[resolve_lens(kind, lens)]


def classify_channel(contact, interactions=None, lens=None):
    return playbook(contact.kind, lens).classify_channel(contact, interactions)


def cadence_target(contact, today=None, lens=None):
    return playbook(contact.kind, lens).cadence_target(contact, today)


def hook_for(contact, channel, focus="maintain", lens=None):
    return playbook(contact.kind, lens).hook_for(contact, channel, focus)


def validate_suggestion(item, contact=None, lens=None):
    return playbook(contact.kind if contact else "business", lens).validate_suggestion(item, contact)


def annotate(items, contact, channel, focus, source, today=None, lens=None):
    return playbook(contact.kind, lens).annotate(items, contact, channel, focus, source, today)


def heuristic_suggestions(contact, interactions=None, focus="maintain", channel=None, today=None, lens=None):
    return playbook(contact.kind, lens).heuristic_suggestions(
        contact, interactions, focus=focus, channel=channel, today=today)


def channels_for(kind: str, lens: str | None = None) -> tuple[str, ...]:
    return playbook(kind, lens).CHANNELS


def focuses_for(kind: str, lens: str | None = None) -> tuple[str, ...]:
    return playbook(kind, lens).FOCUSES
