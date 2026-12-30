# Billet — Features

What a contact is, what the agent does, and what is *not* here yet.
For the underlying schema, see [DATA_MODEL.md](DATA_MODEL.md); for the
agent's request flow, see [ARCHITECTURE.md](ARCHITECTURE.md).

## Contacts

| Field | What it means |
|---|---|
| **Name** | First / last, plus a preferred name for how they want to be addressed. |
| **Kind** | `personal`, `business`, or `both`. Filter and browse each network separately. |
| **Context** | Company, title, email, phone, location, timezone, website, social links. |
| **Likes / Dislikes / Traits** | Free-text chip lists — the raw material the agent reasons over. |
| **Closeness** | 0–10: how close you feel. Derived tiers: 0–2 Acquaintance, 3–5 Friend, 6–8 Trusted, 9–10 Inner circle. |
| **Priority** | 0–10: how much this connection matters to your goals. Separate from closeness — someone can be distant but high-priority. |
| **Notes & tags** | Free-form memory dump; tags are stored now, grouped views are later. |

Contacts are created in seconds. List, search, and sort by kind,
priority, closeness, or last contact.

## Interactions

Log what happened — coffee, call, email, message, video, event — with a
date and a note. Append-only. Logging one updates the contact's
`last_contact_at`, which is what the agent and the "who needs attention"
sorting use.

## The relationship agent

Ask for suggestions on a contact and a local LLM returns **2–4 concrete
next steps**: what to do, a short copy-paste-ready draft message, channel
and timing, and why it fits *that* person. The prompt is built from their
likes, dislikes, traits, notes, and the last 5 interactions — and
explicitly never invents facts about them.

There are **two playbooks** (prompt v3) — business and personal — each
with its own engine, prompt, cadence, and red-flag checks, enforced in
code. `kind: "both"` contacts use either lens, selectable per request.
See [OUTREACH.md](OUTREACH.md), [OUTREACH_BUSINESS.md](OUTREACH_BUSINESS.md),
and [OUTREACH_PERSONAL.md](OUTREACH_PERSONAL.md).

- **Read-only and local only.** The agent talks to an OpenAI-compatible
  endpoint *you* configure (Ollama, LM Studio, llama.cpp, vLLM…), via the
  Settings page. Nothing leaves the machine except to that endpoint.
- **Suggestions, not automation.** Drafts only; you copy and send.
- **Graceful failure.** LLM down → the endpoint falls back to a
  deterministic heuristic playbook suggestion (`source: "heuristic"`),
  so suggestions keep coming; CRUD never depends on the model.

## Not yet (Phase 2+)

Reminders / "check in by" dates and a "who needs love" dashboard, groups
and a network-graph view, CSV / vCard import, and an outcome feedback
loop. See [ROADMAP.md](ROADMAP.md) — nothing here is committed until it
ships.
