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

from .models import ContactOut, InteractionOut, SuggestionItem

PROMPT_VERSION = "1"

SYSTEM_PROMPT = """You are Billet, a relationship advisor. Your job: suggest
concrete, personalised next steps to maintain or strengthen a connection.

Rules:
- Be specific to THIS person. Use their likes, traits, notes, and recent
  interactions. Generic advice ("send a birthday card") is a failure unless
  tied to something real about them.
- Respect their dislikes. Never suggest something they dislike, and say so
  when a suggestion avoids a dislike.
- Match the tone to the relationship: personal connections can be warm and
  casual; business connections should be professional but human; "both" is a
  blend.
- Never invent facts about the person (no fake shared history, no made-up
  events). If you don't know, keep it general.
- Draft messages must be short, copy-paste ready, and sound like a real
  person — not a template.
- Suggest 2 to 4 items, ordered best-first.

Respond with JSON only, in exactly this shape:
{"suggestions": [{"title": str, "detail": str, "draft": str|null, "rationale": str}]}
"""


def build_user_prompt(contact: ContactOut, interactions: list[InteractionOut]) -> str:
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
    def __init__(
        self,
        base_url: str | None = None,
        model: str | None = None,
        api_key: str | None = None,
        timeout_s: float | None = None,
        http_client: httpx.Client | None = None,
    ):
        self.base_url = (base_url or os.environ.get("BILLET_LLM_BASE_URL", "http://localhost:11434/v1")).rstrip("/")
        self.model = model or os.environ.get("BILLET_LLM_MODEL", "llama3.1:8b")
        self.api_key = api_key if api_key is not None else os.environ.get("BILLET_LLM_API_KEY", "")
        self.timeout_s = timeout_s if timeout_s is not None else float(os.environ.get("BILLET_LLM_TIMEOUT_S", "30"))
        self._http = http_client or httpx.Client(timeout=self.timeout_s)

    def complete(self, contact: ContactOut, interactions: list[InteractionOut]) -> list[SuggestionItem]:
        headers = {"Authorization": f"Bearer {self.api_key}"} if self.api_key else {}
        body = {
            "model": self.model,
            "temperature": 0.7,
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": build_user_prompt(contact, interactions)},
            ],
        }
        try:
            resp = self._http.post(f"{self.base_url}/chat/completions", json=body, headers=headers)
            resp.raise_for_status()
        except httpx.HTTPError as exc:
            raise LLMUnavailableError(f"Local LLM request failed: {exc}") from exc
        try:
            content = resp.json()["choices"][0]["message"]["content"]
            return parse_suggestions(content)
        except Exception:
            # One retry asking for strict JSON — local models occasionally ramble.
            retry = dict(body, messages=body["messages"] + [
                {"role": "user", "content": "Reply again with ONLY the JSON object. No markdown, no commentary."}
            ])
            try:
                resp = self._http.post(f"{self.base_url}/chat/completions", json=retry, headers=headers)
                resp.raise_for_status()
                return parse_suggestions(resp.json()["choices"][0]["message"]["content"])
            except Exception as exc:
                raise LLMUnavailableError(f"LLM returned unusable output: {exc}") from exc
