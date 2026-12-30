"""LLM prompt + parsing tests — HTTP is mocked, everything else is real."""
import json
from datetime import datetime, timezone

import httpx
import pytest

from app.llm import LLMClient, build_user_prompt, parse_suggestions
from app.models import ContactCreate, ContactOut, InteractionOut, closeness_tier


def _contact(**overrides) -> ContactOut:
    data = ContactCreate(
        first_name="Maya", last_name="Chen", preferred_name="Maya", kind="both",
        company="Northwind Robotics", title="VP Product",
        likes=["espresso", "Dune"], dislikes=["cold calls", "crypto talk"],
        traits=["funny", "detail-oriented"], notes="Met at Hackathon 2024.",
        closeness=7, priority=8, **overrides,
    ).model_dump()
    return ContactOut(
        **data, id="abc", display_name="Maya Chen", closeness_tier=closeness_tier(7),
        last_contact_at=datetime(2026, 12, 20, tzinfo=timezone.utc),
        created_at=datetime.now(timezone.utc), updated_at=datetime.now(timezone.utc),
    )


def test_prompt_includes_personal_details_and_dislikes():
    prompt = build_user_prompt(_contact(), [])
    for needle in ["Maya Chen", "espresso", "crypto talk", "Closeness 7/10", "Priority 8/10"]:
        assert needle in prompt


def test_parse_suggestions_plain_and_fenced():
    payload = {"suggestions": [{"title": "Coffee", "detail": "Ask about the move.", "draft": "Hi Maya…", "rationale": "last met over coffee"}]}
    assert parse_suggestions(json.dumps(payload))[0].title == "Coffee"
    assert parse_suggestions("```json\n" + json.dumps(payload) + "\n```")[0].draft == "Hi Maya…"


def test_parse_suggestions_rejects_garbage():
    with pytest.raises(ValueError):
        parse_suggestions("sorry, I can't help with that")
    with pytest.raises(ValueError):
        parse_suggestions('{"suggestions": []}')


def _mock_client(content: str) -> LLMClient:
    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        assert body["model"] == "test-model"
        assert "crypto talk" in body["messages"][1]["content"]
        return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})

    return LLMClient(
        base_url="http://llm.test/v1", model="test-model",
        http_client=httpx.Client(transport=httpx.MockTransport(handler)),
    )


def test_complete_parses_response():
    items = _mock_client(json.dumps({"suggestions": [
        {"title": "Send the Dune book", "detail": "She mentioned it twice.", "draft": None, "rationale": "like"}
    ]})).complete(_contact(), [])
    assert items[0].title == "Send the Dune book"


def test_complete_raises_when_llm_down():
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("refused", request=request)

    client = LLMClient(
        base_url="http://llm.test/v1", model="test-model",
        http_client=httpx.Client(transport=httpx.MockTransport(handler)),
    )
    with pytest.raises(Exception, match="Local LLM request failed"):
        client.complete(_contact(), [])
