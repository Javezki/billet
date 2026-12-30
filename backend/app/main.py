"""Billet API — contacts, interactions, and local-LLM relationship suggestions.

Run:  uvicorn app.main:app --reload --port 8000
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Literal

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query

from .llm import LLMClient, LLMUnavailableError
from .outreach import playbook as playbook_for, resolve_lens
from .models import (
    ContactCreate,
    ContactOut,
    ContactUpdate,
    InteractionCreate,
    InteractionOut,
    LLMSettingsOut,
    LLMSettingsUpdate,
    LLMTestResult,
    ModelInfo,
    SuggestionSet,
)
from .store import Store

load_dotenv()

app = FastAPI(title="Billet", version="0.1.0")
_store: Store | None = None


def get_store() -> Store:
    global _store
    if _store is None:
        _store = Store()
    return _store


def get_llm() -> LLMClient:
    """Rebuilt from persisted settings on every call, so Settings changes
    (base URL / model / timeout) take effect immediately — no restart needed."""
    return LLMClient.from_settings(get_store().get_llm_settings())


@app.get("/health")
def health() -> dict:
    settings = get_store().get_llm_settings()
    return {
        "status": "ok",
        "llm_configured": bool(settings.model),
        "llm_base_url": settings.base_url,
        "llm_model": settings.model,
    }


# --- LLM settings ---------------------------------------------------------
# User-configurable in the Settings UI. GET never exposes the API key.
@app.get("/settings/llm", response_model=LLMSettingsOut)
def get_llm_settings() -> LLMSettingsOut:
    return Store.llm_settings_out(get_store().get_llm_settings())


@app.patch("/settings/llm", response_model=LLMSettingsOut)
def update_llm_settings(patch: LLMSettingsUpdate) -> LLMSettingsOut:
    return Store.llm_settings_out(get_store().update_llm_settings(patch))


@app.get("/settings/llm/models", response_model=list[ModelInfo])
def list_models() -> list[ModelInfo]:
    """Server-discovered models (GET {base}/models) merged with user-added
    custom models. `selected` marks the currently active model. The server
    list is best-effort: if the LLM is down, custom models still come back."""
    settings = get_store().get_llm_settings()
    discovered = LLMClient.from_settings(settings).list_models()
    seen: set[str] = set()
    out: list[ModelInfo] = []
    for model_id in discovered:
        if model_id not in seen:
            seen.add(model_id)
            out.append(ModelInfo(id=model_id, source="server", selected=model_id == settings.model))
    for model_id in settings.custom_models:
        if model_id not in seen:
            seen.add(model_id)
            out.append(ModelInfo(id=model_id, source="custom", selected=model_id == settings.model))
    return out


@app.post("/settings/llm/test", response_model=LLMTestResult)
def test_llm() -> LLMTestResult:
    client = get_llm()
    ok, message, latency_ms = client.ping()
    return LLMTestResult(
        ok=ok, base_url=client.base_url, model=client.model, message=message, latency_ms=latency_ms
    )



@app.post("/contacts", response_model=ContactOut, status_code=201)
def create_contact(payload: ContactCreate) -> ContactOut:
    return get_store().create_contact(payload)


@app.get("/contacts", response_model=list[ContactOut])
def list_contacts(
    kind: Literal["personal", "business", "both", "all"] = "all",
    search: str = Query(default=""),
    sort: Literal["priority", "closeness", "last_contact"] = "priority",
) -> list[ContactOut]:
    return get_store().list_contacts(kind=kind, search=search, sort=sort)


@app.get("/contacts/{contact_id}", response_model=ContactOut)
def get_contact(contact_id: str) -> ContactOut:
    contact = get_store().get_contact(contact_id)
    if contact is None:
        raise HTTPException(404, "contact not found")
    return contact


@app.patch("/contacts/{contact_id}", response_model=ContactOut)
def update_contact(contact_id: str, patch: ContactUpdate) -> ContactOut:
    contact = get_store().update_contact(contact_id, patch)
    if contact is None:
        raise HTTPException(404, "contact not found")
    return contact


@app.delete("/contacts/{contact_id}", status_code=204)
def delete_contact(contact_id: str) -> None:
    if not get_store().delete_contact(contact_id):
        raise HTTPException(404, "contact not found")


@app.post("/contacts/{contact_id}/interactions", response_model=InteractionOut, status_code=201)
def add_interaction(contact_id: str, payload: InteractionCreate) -> InteractionOut:
    interaction = get_store().add_interaction(contact_id, payload)
    if interaction is None:
        raise HTTPException(404, "contact not found")
    return interaction


@app.get("/contacts/{contact_id}/interactions", response_model=list[InteractionOut])
def list_interactions(contact_id: str, limit: int = Query(default=10, ge=1, le=50)) -> list[InteractionOut]:
    if get_store().get_contact(contact_id) is None:
        raise HTTPException(404, "contact not found")
    return get_store().list_interactions(contact_id, limit=limit)


@app.post("/contacts/{contact_id}/suggestions", response_model=SuggestionSet)
def generate_suggestions(
    contact_id: str,
    lens: Literal["business", "personal"] | None = None,
    focus: str = "maintain",
    channel: str | None = None,
) -> SuggestionSet:
    # focus/channel are validated against the *resolved* playbook's own
    # sets — e.g. `ask`/`public` do not exist in the personal playbook.
    store = get_store()
    contact = store.get_contact(contact_id)
    if contact is None:
        raise HTTPException(404, "contact not found")
    lens = resolve_lens(contact.kind, lens)
    engine = playbook_for(contact.kind, lens)
    if focus not in engine.FOCUSES:
        raise HTTPException(422, f"focus {focus!r} not valid for the {lens} playbook (expected one of {engine.FOCUSES})")
    if channel is not None and channel not in engine.CHANNELS:
        raise HTTPException(422, f"channel {channel!r} not valid for the {lens} playbook (expected one of {engine.CHANNELS})")
    interactions = store.list_interactions(contact_id, limit=5)
    try:
        items = get_llm().complete(contact, interactions, channel=channel, focus=focus, lens=lens)
        result = SuggestionSet(
            contact_id=contact_id,
            generated_at=datetime.now(timezone.utc),
            model=get_llm().model,
            suggestions=items,
            source="llm",
            playbook=lens,
        )
    except LLMUnavailableError:
        # Degrade gracefully: playbook-shaped heuristic suggestions instead
        # of a 503, so the panel stays useful when the local model is down.
        # heuristic_suggestions() already annotates channel/timing/hook.
        result = SuggestionSet(
            contact_id=contact_id,
            generated_at=datetime.now(timezone.utc),
            model="playbook-fallback",
            suggestions=engine.heuristic_suggestions(contact, interactions, focus=focus, channel=channel),
            source="heuristic",
            playbook=lens,
        )
    store.save_suggestion_set(result.model_dump(mode="json"))
    return result


@app.get("/contacts/{contact_id}/suggestions", response_model=SuggestionSet)
def latest_suggestions(contact_id: str) -> SuggestionSet:
    cached = get_store().latest_suggestion_set(contact_id)
    if cached is None:
        raise HTTPException(404, "no suggestions generated yet for this contact")
    return SuggestionSet(**cached)


@app.get("/export")
def export_all() -> dict:
    store = get_store()
    return {
        "contacts": [c.model_dump(mode="json") for c in store.list_contacts()],
        "interactions": {
            c.id: [i.model_dump(mode="json") for i in store.list_interactions(c.id, limit=100)]
            for c in store.list_contacts()
        },
    }
