"""Business outreach engine (docs/OUTREACH_BUSINESS.md): channel
classification, cadence, validation, heuristic fallback, and prompt
v3 wiring. LLM HTTP is mocked; everything else real."""
import json
from datetime import date, datetime, timezone

import httpx
import pytest
from fastapi.testclient import TestClient

import app.main as main
from app.llm import LLMClient, PROMPT_VERSION, SYSTEM_PROMPT, SYSTEM_PROMPTS, build_user_prompt
from app.models import ContactCreate, ContactOut, InteractionOut, SuggestionItem, closeness_tier
from app.outreach import cadence_target, classify_channel, heuristic_suggestions, resolve_lens, validate_suggestion
from app.outreach import business as biz_engine
from app.outreach import personal as per_engine


def _contact(**overrides) -> ContactOut:
    defaults = dict(first_name="Maya", last_name="Chen", preferred_name="Maya", kind="both",
                    company="Northwind Robotics", title="VP Product",
                    likes=["espresso", "Dune"], dislikes=["cold calls", "crypto talk"],
                    traits=["funny"], notes="Met at Hackathon 2024.", closeness=7, priority=8)
    defaults.update(overrides)
    last_contact_at = defaults.pop("last_contact_at", datetime(2026, 12, 20, tzinfo=timezone.utc))
    data = ContactCreate(**defaults).model_dump()
    return ContactOut(
        **data, id="abc", display_name="Maya Chen", closeness_tier=closeness_tier(data["closeness"]),
        last_contact_at=last_contact_at,
        created_at=datetime.now(timezone.utc), updated_at=datetime.now(timezone.utc),
    )


def _interaction(channel="email", days_ago=10, summary="coffee") -> InteractionOut:
    return InteractionOut(
        id="i1", contact_id="abc", occurred_at=datetime(2026, 12, 20, tzinfo=timezone.utc),
        channel=channel, summary=summary, notes=None, created_at=datetime.now(timezone.utc),
    )


# --- channel classification --------------------------------------------------

def test_business_classify_prefers_public_handles_over_email():
    assert classify_channel(_contact(social={"github": "maya"}, email="m@x")) == "github"
    assert classify_channel(_contact(social={"reddit": "u/maya"}, email="m@x")) == "reddit"
    assert classify_channel(_contact(social={"linkedin": "in/maya"}, email="m@x")) == "linkedin"


def test_business_classify_website_then_history_then_email():
    assert classify_channel(_contact(website="https://maya.dev")) == "blog"
    assert classify_channel(_contact(email="m@x"), [_interaction(channel="video")]) == "call"
    assert classify_channel(_contact(email="m@x")) == "email"
    assert classify_channel(_contact()) == "message"


# --- cadence -----------------------------------------------------------------

def test_business_cadence_overdue_for_trusted_contact():
    # Trusted gap is 17d; last contact 2026-12-20, "today" 2027-01-20.
    due, status = cadence_target(_contact(), today=date(2027, 1, 20))
    assert status == "overdue" and due == date(2027, 1, 6)


def test_business_cadence_never_contacted_is_due_now_and_checkin_overrides():
    assert cadence_target(_contact(last_contact_at=None), today=date(2027, 1, 20))[1] == "due"
    c = _contact(next_checkin_at=datetime(2027, 1, 25, tzinfo=timezone.utc))
    assert cadence_target(c, today=date(2027, 1, 20)) == (date(2027, 1, 25), "on_track")


# --- heuristic fallback ------------------------------------------------------

def test_business_heuristic_github_suggestion_is_playbook_shaped():
    items = heuristic_suggestions(_contact(social={"github": "maya"}), [], today=date(2027, 1, 20))
    assert items[0].channel == "github" and items[0].hook == "public_contribution"
    assert items[0].source == "heuristic" and "overdue" in items[0].timing
    assert all("quick question" not in (i.draft or "").lower() for i in items)


def test_business_heuristic_ask_focus_blocks_cold_ask_for_acquaintance():
    items = heuristic_suggestions(_contact(closeness=2), [], focus="ask", channel="email",
                                  today=date(2027, 1, 20))
    assert any("deposit first" in i.title for i in items)


# --- validation ---------------------------------------------------------------

def test_business_validate_drops_cold_pitch_and_hiring_drafts():
    cold = SuggestionItem(title="t", detail="d", draft="Hi! Just a quick question — I'd love to pick your brain.")
    cleaned, warnings = validate_suggestion(cold, _contact())
    assert cleaned.draft is None and warnings

    hiring = SuggestionItem(title="t", detail="d", draft="Hi, I have a hiring opportunity for you.")
    cleaned, warnings = validate_suggestion(hiring, _contact(kind="personal"))
    assert cleaned.draft is None and warnings
    # Same draft is fine for a business contact.
    cleaned, _ = validate_suggestion(hiring, _contact(kind="business"))
    assert cleaned.draft is not None


# --- prompt v2 + LLM finalisation ---------------------------------------------

def test_prompt_v3_embeds_business_playbook_channel_and_focus():
    assert PROMPT_VERSION == "3"
    assert "Value first" in SYSTEM_PROMPT and "pick your brain" in SYSTEM_PROMPT
    assert SYSTEM_PROMPTS["business"] is SYSTEM_PROMPT
    assert "Value-first ladder" in SYSTEM_PROMPTS["business"]
    assert "Memory is the message" in SYSTEM_PROMPTS["personal"]
    prompt = build_user_prompt(_contact(), [], channel="github", focus="public")
    assert "Channel for this outreach: github" in prompt and "Focus: public" in prompt
    assert "github: maya" in build_user_prompt(_contact(social={"github": "maya"}), [])


def test_business_complete_validates_and_annotates_llm_output():
    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        assert "Channel for this outreach: github" in body["messages"][1]["content"]
        return httpx.Response(200, json={"choices": [{"message": {"content": json.dumps(
            {"suggestions": [{"title": "Cold pitch", "detail": "d",
                              "draft": "Hi! Just a quick question — I'd love to pick your brain.",
                              "rationale": "r"}]})}}]})

    client = LLMClient(base_url="http://llm.test/v1", model="test-model",
                       http_client=httpx.Client(transport=httpx.MockTransport(handler)))
    items = client.complete(_contact(social={"github": "maya"}), [])
    assert items[0].channel == "github" and items[0].source == "llm"
    assert items[0].draft is None and items[0].needs_review is True  # cold pitch stripped


# --- endpoint fallback ---------------------------------------------------------

@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("BILLET_DB_PATH", str(tmp_path / "test.db"))
    monkeypatch.delenv("BILLET_LLM_MODEL", raising=False)
    main._store = None
    return TestClient(main.app)


def test_suggestions_fall_back_to_heuristic_when_llm_down(client):
    # Default endpoint :8088 is not running, so the endpoint must not 503.
    created = client.post("/contacts", json={
        "first_name": "Maya", "kind": "business", "company": "Northwind",
        "social": {"github": "maya"}, "likes": ["Dune"], "closeness": 7, "priority": 8}).json()
    resp = client.post(f"/contacts/{created['id']}/suggestions?focus=public&channel=github")
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["source"] == "heuristic" and body["model"] == "playbook-fallback"
    assert body["playbook"] == "business"
    assert body["suggestions"][0]["channel"] == "github"
    # Cached for the next GET.
    assert client.get(f"/contacts/{created['id']}/suggestions").json()["source"] == "heuristic"


def test_suggestions_reject_bad_focus_and_unknown_contact(client):
    assert client.post("/contacts/nope/suggestions").status_code == 404
    created = client.post("/contacts", json={"first_name": "X"}).json()
    assert client.post(f"/contacts/{created['id']}/suggestions?focus=spam").status_code == 422
    assert client.post(f"/contacts/{created['id']}/suggestions?channel=carrier-pigeon").status_code == 422
    assert client.post(f"/contacts/{created['id']}/suggestions?lens=sideways").status_code == 422


# --- lens resolution ---------------------------------------------------------

def test_resolve_lens_defaults_by_kind_and_explicit_wins():
    assert resolve_lens("personal") == "personal"
    assert resolve_lens("business") == "business"
    assert resolve_lens("both") == "business"          # default for "both"
    assert resolve_lens("both", "personal") == "personal"
    assert resolve_lens("personal", "business") == "business"  # explicit wins
    try:
        resolve_lens("both", "sideways")
        raise AssertionError("expected ValueError")
    except ValueError:
        pass


# --- personal engine -----------------------------------------------------------

def _personal_contact(**overrides) -> ContactOut:
    base = dict(first_name="Sam", last_name="Okafor", preferred_name="Sam", kind="personal",
                phone="555-0100", likes=["sourdough", "trail running"], traits=["dry humor"],
                notes="Moved to Lisbon in March; dog is named Pip.", closeness=8, priority=9)
    base.update(overrides)
    return _contact(**base)


def test_personal_classify_ignores_work_handles():
    # GitHub/Reddit/LinkedIn handles belong to the business lens, even for
    # a personal contact — personal classification uses history/phone only.
    c = _personal_contact(social={"github": "sam", "reddit": "u/sam", "linkedin": "in/sam"}, email="s@x")
    assert per_engine.classify_channel(c) == "message"
    assert per_engine.classify_channel(c, [_interaction(channel="video")]) == "video"
    assert per_engine.classify_channel(_personal_contact(phone=None, email="s@x")) == "email"


def test_personal_cadence_is_looser_at_top_tighter_at_bottom():
    # Inner circle (9-10): 7d personal vs 10d business.
    due, status = per_engine.cadence_target(_personal_contact(closeness=10), today=date(2027, 1, 20))
    assert (due, status) == (date(2026, 12, 27), "overdue")
    # Acquaintance (0-2): 30d personal vs 60d business.
    due, status = per_engine.cadence_target(_personal_contact(closeness=1), today=date(2027, 1, 20))
    assert (due, status) == (date(2027, 1, 19), "overdue")


def test_personal_heuristic_anchors_on_memory_and_has_no_asks():
    items = per_engine.heuristic_suggestions(_personal_contact(), [], today=date(2027, 1, 20))
    assert items[0].channel == "message" and items[0].source == "heuristic"
    assert items[0].hook in ("memory", "maintain", "deepen")
    assert any("sourdough" in (i.title + i.detail) for i in items)
    assert all("pick your brain" not in (i.draft or "").lower() for i in items)
    assert all("quick question" not in (i.draft or "").lower() for i in items)


def test_personal_heuristic_life_moment_outranks_cadence():
    c = _personal_contact(next_checkin_at=datetime(2027, 1, 22, tzinfo=timezone.utc))
    items = per_engine.heuristic_suggestions(c, [], today=date(2027, 1, 20))
    assert items[0].hook == "life_moment" and "life moment" in items[0].title.lower()


def test_personal_validate_drops_business_language():
    bad = SuggestionItem(title="t", detail="d", draft="Hi Sam — just a quick question, do you know anyone hiring?")
    cleaned, warnings = per_engine.validate_suggestion(bad, _personal_contact())
    assert cleaned.draft is None and warnings
    # A clean hiring draft is fine for the business lens (hiring is a
    # business ask), but is dropped for a personal contact by the
    # business engine's own kind guard.
    clean = SuggestionItem(title="t", detail="d", draft="Hi Maya — I have a hiring opportunity that might suit you, want a look?")
    cleaned, _ = biz_engine.validate_suggestion(clean, _contact(kind="business"))
    assert cleaned.draft is not None
    cleaned, _ = biz_engine.validate_suggestion(clean, _contact(kind="personal"))
    assert cleaned.draft is None
    # Generic warmth is a soft warning, not a drop.
    generic = SuggestionItem(title="t", detail="d", draft="Hi Sam, hope you're doing well!")
    cleaned, warnings = per_engine.validate_suggestion(generic, _personal_contact())
    assert cleaned.draft is not None and warnings


def test_personal_complete_uses_personal_prompt_and_validator():
    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        assert "Memory is the message" in body["messages"][0]["content"]
        assert "Playbook lens: personal" in body["messages"][1]["content"]
        assert "Channel for this outreach: message" in body["messages"][1]["content"]
        return httpx.Response(200, json={"choices": [{"message": {"content": json.dumps(
            {"suggestions": [{"title": "Businessy", "detail": "d",
                              "draft": "Hi Sam! Just a quick question — pick your brain?",
                              "rationale": "r"}]})}}]})

    client = LLMClient(base_url="http://llm.test/v1", model="test-model",
                       http_client=httpx.Client(transport=httpx.MockTransport(handler)))
    items = client.complete(_personal_contact(), [])
    assert items[0].channel == "message" and items[0].source == "llm"
    assert items[0].draft is None and items[0].needs_review is True


def test_personal_endpoint_rejects_business_focus_and_channel(client):
    created = client.post("/contacts", json={
        "first_name": "Sam", "kind": "personal", "phone": "555-0100",
        "likes": ["sourdough"], "closeness": 8, "priority": 9}).json()
    # Business-only focuses/channels are 422s for a personal contact...
    assert client.post(f"/contacts/{created['id']}/suggestions?focus=ask").status_code == 422
    assert client.post(f"/contacts/{created['id']}/suggestions?focus=public").status_code == 422
    assert client.post(f"/contacts/{created['id']}/suggestions?channel=github").status_code == 422
    assert client.post(f"/contacts/{created['id']}/suggestions?channel=linkedin").status_code == 422
    # ...but the personal playbook works and falls back to heuristics.
    resp = client.post(f"/contacts/{created['id']}/suggestions?focus=remember")
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["playbook"] == "personal" and body["source"] == "heuristic"
    assert body["suggestions"][0]["channel"] in per_engine.CHANNELS


def test_both_contact_can_use_either_lens(client):
    created = client.post("/contacts", json={
        "first_name": "Maya", "kind": "both", "company": "Northwind",
        "social": {"github": "maya"}, "phone": "555-0100",
        "likes": ["Dune"], "closeness": 7, "priority": 8}).json()
    assert client.post(f"/contacts/{created['id']}/suggestions?lens=personal&focus=remember").json()["playbook"] == "personal"
    assert client.post(f"/contacts/{created['id']}/suggestions?lens=business&focus=public").json()["playbook"] == "business"
    # Default for "both" is business.
    assert client.post(f"/contacts/{created['id']}/suggestions").json()["playbook"] == "business"
