# Billet

> **Know your people. Keep them close.**
>
> A personal + business network manager with a local-LLM relationship agent.
> Capture who your people are, how close you are, and what matters — then ask
> your own local model for the next right move.

![Python 3.11+](https://img.shields.io/badge/python-3.11%2B-blue)
![FastAPI](https://img.shields.io/badge/backend-FastAPI%20%2B%20SQLite-009688)
![React 19](https://img.shields.io/badge/frontend-React%2019%20%2B%20TypeScript-61DAFB)
![Local LLM](https://img.shields.io/badge/LLM-local%20only-brightgreen)
![License: MIT](https://img.shields.io/badge/license-MIT-lightgrey)

**Status:** Phase 1 — usable: contacts, interactions, suggestions, settings. See [ROADMAP.md](docs/ROADMAP.md).

## How it works

```mermaid
flowchart LR
    UI["Web UI<br/>React + Vite"] -->|HTTP/JSON| API["FastAPI backend<br/>SQLite"]
    API -->|"OpenAI-compatible<br/>/v1/chat/completions"| LLM["Your local LLM<br/>Ollama · LM Studio · vLLM"]
```

No cloud services in the data path. The only outbound call is to the
LLM endpoint **you** configure.

## In 30 seconds

| Feature | What it means |
|---|---|
| **Contacts** | First/last name, company, role, email, phone, location, timezone — created in seconds. |
| **Personal vs. business** | Every contact belongs to a `kind`: `personal`, `business`, or `both`. Filter, view, and score each network separately. |
| **Likes / Dislikes / Traits** | Free-text lists per contact, plus optional structured tags. The raw material the agent reasons over. |
| **Closeness** | How close you feel (0–10 or tiers: `acquaintance → trusted → inner circle`). |
| **Priority / importance** | How much this connection matters to your network goals (0–10 / `low → high`). Distinct from closeness — someone can be distant but high-priority. |
| **Relationship agent** | Talks to your **local LLM** (OpenAI-compatible endpoint, e.g. Ollama / LM Studio / vLLM) and returns 2–4 concrete, personalised suggestions: what to say, when, and why it fits *that* person. Two playbooks ([`docs/OUTREACH.md`](docs/OUTREACH.md)): **business** (engineering/tech: value first, public channels, asks) and **personal** (friends/family: memory-led, no agenda, private channels) — each with its own engine, prompt, cadence and red flags, selectable per contact. Channel, cadence and red-flag checks are enforced in code; if the model is down, a deterministic heuristic fallback keeps suggestions coming. |
| **Extensible by design** | Interactions log, reminders, groups, import/export, and a plugin-style agent-tool layer are planned as later phases. |

Full detail: [FEATURES.md](docs/FEATURES.md) · Why it's built this way: [PRINCIPLES.md](docs/PRINCIPLES.md)

## Quick start

```bash
cd backend && pip install -e ".[dev]" && cp .env.example .env
uvicorn app.main:app --reload --port 8000     # API → http://localhost:8000

cd frontend && npm install && npm run dev     # UI  → http://localhost:5173
```

Then open the UI, add a contact, and set your LLM endpoint in **Settings**
(persisted server-side, default `http://localhost:8088/v1`). Tests: `pytest`
in `backend/`, `npm test` in `frontend/`. More: [DEVELOPMENT.md](docs/DEVELOPMENT.md)

## Docs

| Want to know… | Go to |
|---|---|
| What it does, field by field | [FEATURES.md](docs/FEATURES.md) |
| How to run, test & configure it | [DEVELOPMENT.md](docs/DEVELOPMENT.md) |
| How it's structured | [STRUCTURE.md](docs/STRUCTURE.md) |
| Why it's built this way | [PRINCIPLES.md](docs/PRINCIPLES.md) |
| The schema & API | [DATA_MODEL.md](docs/DATA_MODEL.md) |
| Agent internals & guardrails | [ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| The plan & non-goals | [PLAN.md](docs/PLAN.md) |
| What's next | [ROADMAP.md](docs/ROADMAP.md) |

## License

MIT — see [LICENSE](LICENSE).
