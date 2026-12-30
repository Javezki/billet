"""Local-LLM client + prompt construction + response parsing.

Talks to any OpenAI-compatible `/v1/chat/completions` endpoint (Ollama,
LM Studio, vLLM). No LLM framework — one endpoint, one JSON schema.
See docs/ARCHITECTURE.md for the contract.
"""
from __future__ import annotations

import json
import os
import re
from datetime import datetime, timezone

import httpx

from .models import ContactOut, InteractionOut, LLMSettings, SuggestionItem
from .outreach import annotate, classify_channel, resolve_lens, validate_suggestion

# Duck-typed alias so from_settings() accepts the persisted LLMSettings model.
LLMSettingsLike = LLMSettings

PROMPT_VERSION = "3"

# Outreach playbooks (docs/OUTREACH.md) — one system prompt per lens.
# The prose prompts mirror the engine modules in backend/app/outreach/;
# channel, timing, cadence and red-flag decisions are made in code, not
# left to the model. Business and personal are different activities, so
# the prompts do not share a "tone" — they share only the JSON shape.
_JSON_SHAPE = """Respond with JSON only, in exactly this shape:
{"suggestions": [{"title": str, "detail": str, "draft": str|null, "rationale": str}]}"""

SYSTEM_PROMPTS: dict[str, str] = {
    "business": f"""You are Billet, a relationship advisor for engineering and
tech contacts. Suggest concrete next steps that follow the business outreach
playbook below. Draft the prose; the channel, timing and hook are decided by
the app, so stay inside the channel and focus given in the request.

Principles:
- Value first, ask second — usually no ask at all. Lead with something
  specific and useful about THEIR work (a post, commit, thread), never
  "love your work" or generic praise.
- One hook, one clear intent. A draft has exactly one reason to exist and
  at most one small, easy-to-decline ask.
- Show work, don't claim it: link the PR, post, or repo. Never invent
  facts, shared history, or attendance you cannot point at.
- Respect the medium: Reddit comments are public substance, not DMs;
  email is the ask channel (subject = the hook, never "quick question");
  LinkedIn is connect-first, message days later; GitHub trust comes from
  reviews and real fixes, not messages.
- Cadence: one substantive touch, then wait. A follow-up only with NEW
  value (their new work, your new work) — never "just bumping this".
  Acquaintances (closeness 0-2): event/work-anchored, public channels
  first. Trusted (6-8): real conversation or work exchange. Inner circle
  (9-10): personal check-in is fine.
- Value-first ladder: lurk -> public contribution -> low-ask note -> ask.
  Never jump to an ask (intro, collaboration, hiring) for an acquaintance
  or friend with no recent interaction.
- Make it easy to say no: end drafts with a costless out.
- Drafts must be short, copy-paste ready, and sound like a real person.
- Suggest 2 to 4 items, ordered best-first.

Forbidden: cold pitches as first contact, mass/template outreach,
"pick your brain" / "just bumping" / hype ("game-changer"), asking for
intros or referrals on first contact, business asks to personal contacts.

{_JSON_SHAPE}""",
    "personal": f"""You are Billet, helping keep personal relationships warm:
friends, family, and close contacts. Suggest concrete next steps that
follow the personal outreach playbook below. Draft the prose; the
channel, timing and hook are decided by the app, so stay inside the
channel and focus given in the request.

This is NOT business outreach. There is no ask economy here: most
touches ask for nothing, and a message that could be sent to anyone
with a name swapped in is not a personal message.

Principles:
- Memory is the message. Reference one specific, true detail from the
  last interaction or their notes ("how did the move go?", not "how's
  everything?"). If you have no detail, ask an open question about
  something they actually care about — never invent a memory.
- No agenda, no asks. "How are you?" is a complete message. Favours,
  intros, and advice are separate conversations, not check-ins.
- Warmth over efficiency. Short, casual, in your voice — not polished
  professional email. A 3-line message that names something real beats
  a paragraph.
- Private channels only: message, call, video, in person, email (a
  letter, not a memo). Never Reddit, GitHub, blogs, or LinkedIn.
- Show up to life moments: birthdays, moves, losses, new babies.
  Timely and specific beats grand and late.
- Quality over frequency. One real conversation beats five "hey, hope
  you're well!" messages. If they don't reply, wait — never chase
  with three messages.
- Respect boundaries and bad times: illness, grief, a new baby — check
  in gently, offer presence, don't pry or fix.
- Respect their dislikes. Match depth to closeness: acquaintances get
  low-pressure touches; inner circle gets real, unprompted contact.
- Drafts must be short, copy-paste ready, and sound like you, not a
  template. Suggest 2 to 4 items, ordered best-first.

Forbidden: "quick question" / "just checking in" / "circle back" /
"touch base" business language, asking for anything in a personal
message, scorekeeping ("you never text me"), invented memories, and
treating a life moment as an opening for a favour.

{_JSON_SHAPE}""",
}
# Backwards-compat alias for the old single-prompt name.
SYSTEM_PROMPT = SYSTEM_PROMPTS["business"]


def build_user_prompt(contact: ContactOut, interactions: list[InteractionOut],
                      channel: str | None = None, focus: str = "maintain", lens: str | None = None) -> str:
    lens = resolve_lens(contact.kind, lens)
    def fmt(items: list[str]) -> str:
        return ", ".join(items) if items else "(none recorded)"

    lines = [
        f"Contact: {contact.display_name} (preferred: {contact.preferred_name or contact.display_name}) — kind: {contact.kind}",
    ]
    if contact.company or contact.title:
        lines.append(f"Company / role: {contact.company or ''} — {contact.title or ''}".strip(" —"))
    if contact.location or contact.timezone:
        lines.append(f"Location: {contact.location or ''} · Timezone: {contact.timezone or ''}".strip(" ·"))
    lines += [
        f"Closeness {contact.closeness}/10 ({contact.closeness_tier}), Priority {contact.priority}/10",
        f"Likes: {fmt(contact.likes)}",
        f"Dislikes: {fmt(contact.dislikes)}",
        f"Traits: {fmt(contact.traits)}",
    ]
    if contact.notes:
        lines.append(f"Notes: {contact.notes}")
    if contact.website:
        lines.append(f"Website: {contact.website}")
    if contact.social:
        lines.append(f"Handles: {', '.join(f'{k}: {v}' for k, v in contact.social.items())}")
    if channel:
        lines.append(f"Channel for this outreach: {channel} (stay in this medium; do not draft a different kind of message)")
    focus_help = {
        "business": "maintain = keep warm, deepen = real exchange, ask = a small ask only if closeness >= 6, public = a public contribution first",
        "personal": "maintain = keep warm, deepen = a real conversation, remember = anchor on a detail from the last interaction or notes",
    }[lens]
    lines.append(f"Playbook lens: {lens} ({'business: engineering/tech outreach' if lens == 'business' else 'personal: friends and family — no agenda, no asks'})")
    lines.append(f"Focus: {focus} ({focus_help})")
    if contact.last_contact_at:
        days = (datetime.now(timezone.utc) - contact.last_contact_at).days
        lines.append(f"Last contact: {contact.last_contact_at.date()} ({days} days ago)")
    else:
        lines.append("Last contact: unknown — no interactions logged yet.")
    lines.append("Recent interactions:")
    if interactions:
        for i in interactions[:5]:
            detail = i.summary or i.notes or ""
            lines.append(f"- {i.occurred_at.date()}, {i.channel}: {detail}".rstrip(": "))
    else:
        lines.append("(none)")
    lines.append(
        "\nSuggest the next steps now. Return JSON only, following the shape in the system prompt."
    )
    return "\n".join(lines)


def parse_suggestions(raw: str) -> list[SuggestionItem]:
    """Extract and validate the JSON payload. Tolerates markdown code fences."""
    text = raw.strip()
    fence = re.search(r"```(?:json)?\s*(.*?)```", text, re.DOTALL)
    if fence:
        text = fence.group(1).strip()
    start, end = text.find("{"), text.rfind("}")
    if start == -1 or end == -1:
        raise ValueError("No JSON object found in LLM response")
    payload = json.loads(text[start : end + 1])
    items = payload.get("suggestions")
    if not isinstance(items, list) or not items:
        raise ValueError("LLM response missing non-empty 'suggestions' list")
    return [SuggestionItem(**item) for item in items[:4]]


class LLMUnavailableError(RuntimeError):
    pass


class LLMClient:
    """Configured from persisted settings (see main.get_llm / Store.get_llm_settings).

    `from_settings()` is the production constructor; the bare constructor
    still accepts explicit values so tests can inject a MockTransport client.
    """

    def __init__(
        self,
        base_url: str | None = None,
        model: str | None = None,
        api_key: str | None = None,
        timeout_s: float | None = None,
        http_client: httpx.Client | None = None,
    ):
        self.base_url = (base_url or os.environ.get("BILLET_LLM_BASE_URL", "http://localhost:8088/v1")).rstrip("/")
        self.model = model if model is not None else os.environ.get("BILLET_LLM_MODEL", "")
        self.api_key = api_key if api_key is not None else os.environ.get("BILLET_LLM_API_KEY", "")
        self.timeout_s = timeout_s if timeout_s is not None else float(os.environ.get("BILLET_LLM_TIMEOUT_S", "30"))
        self._http = http_client or httpx.Client(timeout=self.timeout_s)

    @classmethod
    def from_settings(cls, settings: "LLMSettingsLike", http_client: httpx.Client | None = None) -> "LLMClient":
        return cls(
            base_url=settings.base_url,
            model=settings.model,
            api_key=settings.api_key,
            timeout_s=settings.timeout_s,
            http_client=http_client,
        )

    def _headers(self) -> dict[str, str]:
        return {"Authorization": f"Bearer {self.api_key}"} if self.api_key else {}

    def list_models(self) -> list[str]:
        """GET {base}/models — works with OpenAI-compatible servers (incl. Ollama :8088).

        Returns [] (not an exception) when the server is unreachable, so the
        Settings UI can still show custom models and degrade gracefully.
        """
        try:
            resp = self._http.get(f"{self.base_url}/models", headers=self._headers())
            resp.raise_for_status()
            data = resp.json().get("data", [])
            return sorted({m.get("id", "") for m in data if isinstance(m, dict) and m.get("id")})
        except Exception:
            return []

    def ping(self) -> tuple[bool, str, int | None]:
        """Cheap reachability check: GET /models. Returns (ok, message, latency_ms)."""
        import time

        start = time.monotonic()
        try:
            resp = self._http.get(f"{self.base_url}/models", headers=self._headers())
            resp.raise_for_status()
            count = len(resp.json().get("data", []))
            return True, f"Connected — server reports {count} model(s).", round((time.monotonic() - start) * 1000)
        except httpx.HTTPError as exc:
            return False, f"Could not reach {self.base_url}/models: {exc}", None

    def complete(self, contact: ContactOut, interactions: list[InteractionOut],
                 channel: str | None = None, focus: str = "maintain", lens: str | None = None) -> list[SuggestionItem]:
        # Lens picks the playbook (docs/OUTREACH.md); channel is decided in
        # code (outreach.classify_channel), not by the model; an explicit
        # override wins. The prompt is told which medium to write in, and
        # every draft is validated on the way out.
        lens = resolve_lens(contact.kind, lens)
        channel = channel or classify_channel(contact, interactions, lens=lens)
        headers = self._headers()
        body = {
            "model": self.model,
            "temperature": 0.7,
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPTS[lens]},
                {"role": "user", "content": build_user_prompt(contact, interactions, channel, focus, lens=lens)},
            ],
        }
        try:
            resp = self._http.post(f"{self.base_url}/chat/completions", json=body, headers=headers)
            resp.raise_for_status()
        except httpx.HTTPError as exc:
            raise LLMUnavailableError(f"Local LLM request failed: {exc}") from exc
        try:
            content = resp.json()["choices"][0]["message"]["content"]
            return self._finalise(parse_suggestions(content), contact, channel, focus, lens=lens)
        except Exception:
            # One retry asking for strict JSON — local models occasionally ramble.
            retry = dict(body, messages=body["messages"] + [
                {"role": "user", "content": "Reply again with ONLY the JSON object. No markdown, no commentary."}
            ])
            try:
                resp = self._http.post(f"{self.base_url}/chat/completions", json=retry, headers=headers)
                resp.raise_for_status()
                return self._finalise(parse_suggestions(resp.json()["choices"][0]["message"]["content"]), contact, channel, focus, lens=lens)
            except Exception as exc:
                raise LLMUnavailableError(f"LLM returned unusable output: {exc}") from exc

    @staticmethod
    def _finalise(items: list[SuggestionItem], contact: ContactOut,
                  channel: str, focus: str, lens: str | None = None) -> list[SuggestionItem]:
        lens = resolve_lens(contact.kind, lens)
        cleaned = []
        for item in items:
            item, warnings = validate_suggestion(item, contact, lens=lens)
            cleaned.append(item.model_copy(update={"needs_review": bool(warnings)}))
        return annotate(cleaned, contact, channel, focus, source="llm", lens=lens)
