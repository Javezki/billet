"""API tests — real app, real SQLite (tmp_path), no LLM involved."""
import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

import app.main as main


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("BILLET_DB_PATH", str(tmp_path / "test.db"))
    main._store = None  # LLM settings are re-read from the store on every call
    return TestClient(main.app)


def _make(client, **overrides):
    payload = {"first_name": "Maya", "last_name": "Chen", "kind": "business", "company": "Northwind"}
    payload.update(overrides)
    resp = client.post("/contacts", json=payload)
    assert resp.status_code == 201, resp.text
    return resp.json()


def test_create_and_get_contact(client):
    created = _make(client, closeness=7, priority=8)
    assert created["display_name"] == "Maya Chen"
    assert created["closeness_tier"] == "Trusted"
    assert client.get(f"/contacts/{created['id']}").json()["priority"] == 8


def test_validation_rejects_out_of_range_scores(client):
    assert client.post("/contacts", json={"first_name": "X", "closeness": 11}).status_code == 422
    assert client.post("/contacts", json={"first_name": "X", "priority": -1}).status_code == 422


def test_kind_filter_includes_both(client):
    _make(client, first_name="PersonalPal", kind="personal")
    _make(client, first_name="BizPal", kind="business")
    _make(client, first_name="Hybrid", kind="both")
    personal = client.get("/contacts?kind=personal").json()
    assert {c["first_name"] for c in personal} == {"PersonalPal", "Hybrid"}
    assert len(client.get("/contacts?kind=all").json()) == 3


def test_update_and_delete(client):
    created = _make(client)
    patched = client.patch(f"/contacts/{created['id']}", json={"priority": 9, "likes": ["espresso", " Espresso "]})
    assert patched.status_code == 200
    assert patched.json()["priority"] == 9
    assert patched.json()["likes"] == ["espresso"]  # deduped, case-insensitive
    assert client.delete(f"/contacts/{created['id']}").status_code == 204
    assert client.get(f"/contacts/{created['id']}").status_code == 404


def test_interaction_updates_last_contact(client):
    created = _make(client)
    assert client.post(
        f"/contacts/{created['id']}/interactions",
        json={"occurred_at": "2026-12-20T18:00:00Z", "channel": "in_person", "summary": "coffee"},
    ).status_code == 201
    assert client.get(f"/contacts/{created['id']}").json()["last_contact_at"].startswith("2026-12-20")
    assert client.get("/contacts?sort=last_contact").status_code == 200
