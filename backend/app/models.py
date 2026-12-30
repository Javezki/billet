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
    # Outreach playbook metadata (docs/OUTREACH.md), filled in by the
    # lens's engine (outreach/business.py or outreach/personal.py) —
    # the LLM drafts prose, code decides the rest.
    channel: str | None = None  # business: reddit | blog | github | linkedin | email | event | call | message
    # personal: message | call | video | in_person | email
    timing: str | None = None  # e.g. "Due 2026-12-31 (overdue)"
    hook: str | None = None  # business: public_contribution | earned_ask | ...
    # personal: first_contact | memory | life_moment | deepen | maintain
    source: Literal["llm", "heuristic"] = "llm"
    needs_review: bool = False  # validator dropped/flagged something in the draft


class SuggestionSet(BaseModel):
    contact_id: str
    generated_at: datetime
    model: str
    suggestions: list[SuggestionItem]
    source: Literal["llm", "heuristic"] = "llm"
    # Which playbook produced this set (docs/OUTREACH.md). Defaults to
    # "business" so sets cached before lenses existed still validate.
    playbook: Literal["business", "personal"] = "business"
    status: Literal["fresh", "accepted", "dismissed", "done"] = "fresh"


# --- LLM settings ---------------------------------------------------------
# User-configurable via the Settings UI. Persisted in SQLite (see store.py);
# env vars are only the first-run defaults. The API key is never returned in
# full by GET — only whether one is set.

DEFAULT_LLM_BASE_URL = "http://localhost:8088/v1"
DEFAULT_LLM_TIMEOUT_S = 30.0


class LLMSettings(BaseModel):
    base_url: str = DEFAULT_LLM_BASE_URL
    model: str = ""
    api_key: str = ""
    timeout_s: float = Field(default=DEFAULT_LLM_TIMEOUT_S, gt=0, le=300)
    custom_models: list[str] = Field(default_factory=list)

    @field_validator("base_url", mode="before")
    @classmethod
    def _normalise_base_url(cls, value: str) -> str:
        url = (value or "").strip().rstrip("/")
        if url and not url.endswith("/v1"):
            url += "/v1"
        return url

    @field_validator("model", "api_key", mode="before")
    @classmethod
    def _strip(cls, value: str) -> str:
        return (value or "").strip()

    @field_validator("custom_models", mode="after")
    @classmethod
    def _clean_custom_models(cls, values: list[str]) -> list[str]:
        return _clean_str_list(values)


class LLMSettingsUpdate(BaseModel):
    """PATCH semantics; `model` may be set to any string (discovered or custom)."""

    base_url: str | None = None
    model: str | None = None
    api_key: str | None = None
    timeout_s: float | None = Field(default=None, gt=0, le=300)
    custom_models: list[str] | None = None

    @field_validator("base_url", mode="before")
    @classmethod
    def _normalise_base_url(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return LLMSettings._normalise_base_url(value)

    @field_validator("custom_models", mode="after")
    @classmethod
    def _clean_custom_models(cls, values: list[str] | None) -> list[str] | None:
        return None if values is None else _clean_str_list(values)


class LLMSettingsOut(BaseModel):
    """Safe-to-display view: api_key is masked, only presence is reported."""

    base_url: str
    model: str
    has_api_key: bool
    timeout_s: float
    custom_models: list[str]


class ModelInfo(BaseModel):
    id: str
    source: Literal["server", "custom"]
    selected: bool = False


class LLMTestResult(BaseModel):
    ok: bool
    base_url: str
    model: str
    message: str
    latency_ms: int | None = None

