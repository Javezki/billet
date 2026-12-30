"""Pydantic schemas — the contract between API, storage, and the agent.

Mirrors docs/DATA_MODEL.md. Keep this file the single source of truth for
field names and validation.
"""
from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

Kind = Literal["personal", "business", "both"]
Channel = Literal["in_person", "call", "email", "message", "video", "event", "other"]

CLOSENESS_TIERS = ((9, "Inner circle"), (6, "Trusted"), (3, "Friend"), (0, "Acquaintance"))


def closeness_tier(score: int) -> str:
    for threshold, label in CLOSENESS_TIERS:
        if score >= threshold:
            return label
    return "Acquaintance"


def _clean_str_list(values: list[str]) -> list[str]:
    """Trim, drop empties, dedupe case-insensitively (first spelling wins)."""
    seen: set[str] = set()
    out: list[str] = []
    for v in values:
        v = (v or "").strip()
        if v and v.lower() not in seen:
            seen.add(v.lower())
            out.append(v)
    return out


class ContactCreate(BaseModel):
    first_name: str = Field(min_length=1)
    last_name: str | None = None
    preferred_name: str | None = None
    kind: Kind = "personal"
    company: str | None = None
    title: str | None = None
    email: str | None = None
    phone: str | None = None
    location: str | None = None
    timezone: str | None = None
    website: str | None = None
    social: dict[str, str] | None = None
    likes: list[str] = Field(default_factory=list)
    dislikes: list[str] = Field(default_factory=list)
    traits: list[str] = Field(default_factory=list)
    notes: str | None = None
    closeness: int = Field(default=3, ge=0, le=10)
    priority: int = Field(default=3, ge=0, le=10)
    next_checkin_at: datetime | None = None
    tags: list[str] = Field(default_factory=list)

    @field_validator("likes", "dislikes", "traits", "tags", mode="after")
    @classmethod
    def _clean_lists(cls, values: list[str]) -> list[str]:
        return _clean_str_list(values)


class ContactUpdate(BaseModel):
    """All fields optional — PATCH semantics."""

    first_name: str | None = None
    last_name: str | None = None
    preferred_name: str | None = None
    kind: Kind | None = None
    company: str | None = None
    title: str | None = None
    email: str | None = None
    phone: str | None = None
    location: str | None = None
    timezone: str | None = None
    website: str | None = None
    social: dict[str, str] | None = None
    likes: list[str] | None = None
    dislikes: list[str] | None = None
    traits: list[str] | None = None
    notes: str | None = None
    closeness: int | None = Field(default=None, ge=0, le=10)
    priority: int | None = Field(default=None, ge=0, le=10)
    next_checkin_at: datetime | None = None
    tags: list[str] | None = None

    @field_validator("likes", "dislikes", "traits", "tags", mode="after")
    @classmethod
    def _clean_lists(cls, values: list[str] | None) -> list[str] | None:
        return None if values is None else _clean_str_list(values)


class ContactOut(ContactCreate):
    id: str
    display_name: str = ""
    closeness_tier: str = ""
    last_contact_at: datetime | None = None
    created_at: datetime
    updated_at: datetime

    @model_validator(mode="after")
    def _compute_derived(self) -> "ContactOut":
        if not self.display_name:
            self.display_name = self.preferred_name or " ".join(
                p for p in [self.first_name, self.last_name] if p
            ).strip()
        if not self.closeness_tier:
            self.closeness_tier = closeness_tier(self.closeness)
        return self


class InteractionCreate(BaseModel):
    occurred_at: datetime
    channel: Channel = "other"
    summary: str | None = None
    notes: str | None = None


class InteractionOut(InteractionCreate):
    id: str
    contact_id: str
    created_at: datetime


class SuggestionItem(BaseModel):
    title: str = Field(min_length=1)
    detail: str = Field(min_length=1)
    draft: str | None = None
    rationale: str = ""


class SuggestionSet(BaseModel):
    contact_id: str
    generated_at: datetime
    model: str
    suggestions: list[SuggestionItem]
    status: Literal["fresh", "accepted", "dismissed", "done"] = "fresh"
