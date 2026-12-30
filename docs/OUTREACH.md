# Billet — Outreach playbooks (index)

There are **two** outreach playbooks, because business and personal
contact-keeping are different activities, not one activity with a tone
knob:

| Lens | Doc | Core rule |
|---|---|---|
| **Business** (engineering / tech) | [`OUTREACH_BUSINESS.md`](OUTREACH_BUSINESS.md) | Value first, ask second. Public work (Reddit, GitHub, blogs, LinkedIn) before private asks; email is the ask channel; cadence tightens with closeness. |
| **Personal** (friends, family, close contacts) | [`OUTREACH_PERSONAL.md`](OUTREACH_PERSONAL.md) | Memory is the message. No agenda, no asks, private channels only; cadence is looser at the top, tighter for drifting friends; life moments outrank cadence. |

`kind: "both"` contacts use either lens — the UI defaults to business and
lets you switch per request; the API takes `?lens=business|personal`.
Each lens has its own engine module (`backend/app/outreach/business.py`,
`backend/app/outreach/personal.py`), its own LLM system prompt
(`SYSTEM_PROMPTS` in `backend/app/llm.py`), its own channel/focus sets,
cadence, red-flag list, validator, and heuristic fallback. The shared
`backend/app/outreach/__init__.py` only dispatches by lens — it contains
no playbook logic of its own.

Shared principles (both lenses, neither overrides them): never invent
facts; respect dislikes; log every touch as an interaction; suggestions
are drafts for a human to send, never auto-sent.
