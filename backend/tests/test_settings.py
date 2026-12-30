"""LLM settings: defaults, persistence, model discovery merge, key masking."""
import pytest
from fastapi.testclient import TestClient

import app.main as main
from app.llm import LLMClient
from app.models import LLMSettings


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("BILLET_DB_PATH", str(tmp_path / "test.db"))
    monkeypatch.delenv("BILLET_LLM_BASE_URL", raising=False)
    monkeypatch.delenv("BILLET_LLM_MODEL", raising=False)
    monkeypatch.delenv("BILLET_LLM_API_KEY", raising=False)
    main._store = None
    return TestClient(main.app)


def test_defaults_point_at_localhost_8088(client):
    body = client.get("/settings/llm").json()
    assert body["base_url"] == "http://localhost:8088/v1"
    assert body["model"] == ""
    assert body["has_api_key"] is False
    assert body["custom_models"] == []


def test_patch_persists_and_normalises_base_url(client):
    resp = client.patch("/settings/llm", json={"base_url": "http://localhost:8088", "model": "qwen2.5:14b"})
    assert resp.status_code == 200
    assert resp.json()["base_url"] == "http://localhost:8088/v1"  # /v1 appended
    # Persisted: a fresh read sees the same values.
    assert client.get("/settings/llm").json()["model"] == "qwen2.5:14b"
    # Health reflects the configured model.
    assert client.get("/health").json()["llm_model"] == "qwen2.5:14b"


def test_api_key_is_masked_but_recorded(client):
    client.patch("/settings/llm", json={"api_key": "sk-secret-123"})
    body = client.get("/settings/llm").json()
    assert body["has_api_key"] is True
    assert "sk-secret-123" not in str(body)


def test_custom_models_round_trip_and_dedupe(client):
    resp = client.patch(
        "/settings/llm", json={"custom_models": ["my-finetune", "My-Finetune", "  ", "llama3.1:8b"]}
    )
    assert resp.json()["custom_models"] == ["my-finetune", "llama3.1:8b"]


def test_models_endpoint_falls_back_to_custom_when_server_down(client):
    # Default endpoint :8088 is not running in CI, so list_models() returns [].
    client.patch("/settings/llm", json={"custom_models": ["local-only"], "model": "local-only"})
    body = client.get("/settings/llm/models").json()
    assert {"id": "local-only", "source": "custom", "selected": True} in body


def test_list_models_parses_openai_payload():
    import httpx

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path.endswith("/v1/models")
        return httpx.Response(200, json={"object": "list", "data": [
            {"id": "qwen2.5:14b"}, {"id": "llama3.1:8b"}, {"id": "qwen2.5:14b"},
        ]})

    client = LLMClient(
        base_url="http://localhost:8088/v1", model="x",
        http_client=httpx.Client(transport=httpx.MockTransport(handler)),
    )
    assert client.list_models() == ["llama3.1:8b", "qwen2.5:14b"]


def test_from_settings_uses_persisted_values():
    client = LLMClient.from_settings(LLMSettings(base_url="http://localhost:8088/v1", model="m1", api_key="k"))
    assert (client.base_url, client.model, client.api_key) == ("http://localhost:8088/v1", "m1", "k")
