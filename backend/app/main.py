"""Billet API — contacts, interactions, and local-LLM relationship suggestions.

Run:  uvicorn app.main:app --reload --port 8000
"""
from __future__ import annotations

import os
from datetime import datetime, timezone
from typing import Literal

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query

from .llm import LLMClient, LLMUnavailableError
from .models import (
    ContactCreate,
    ContactOut,
    ContactUpdate,
    InteractionCreate,
    InteractionOut,
    SuggestionSet,
)
from .store import Store

load_dotenv()

app = FastAPI(title="Billet", version="0.1.0")
_store: Store | None = None
_llm: LLMClient | None = None


def get_store() -> Store:
    global _store
    if _store is None:
        _store = Store()
    return _store


def get_llm() -> LLMClient:
    global _llm
    if _llm is None:
        _llm = LLMClient()
    return _llm


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "llm_configured": bool(os.environ.get("BILLET_LLM_BASE_URL"))}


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
def generate_suggestions(contact_id: str) -> SuggestionSet:
    store = get_store()
    contact = store.get_contact(contact_id)
    if contact is None:
        raise HTTPException(404, "contact not found")
    try:
        items = get_llm().complete(contact, store.list_interactions(contact_id, limit=5))
    except LLMUnavailableError as exc:
        raise HTTPException(503, f"agent unavailable: {exc}") from exc
    result = SuggestionSet(
        contact_id=contact_id,
        generated_at=datetime.now(timezone.utc),
        model=get_llm().model,
        suggestions=items,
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
