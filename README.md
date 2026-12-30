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

**Status:** Phase 1 built, plus outreach playbooks (prompt v3). See [ROADMAP.md](docs/ROADMAP.md).

## How it works

```mermaid
flowchart LR
    UI["Web UI<br/>React + Vite"] -->|HTTP/JSON| API["FastAPI backend<br/>SQLite"]
    API -->|"OpenAI-compatible<br/>/v1/chat/completions"| LLM["Your local LLM<br/>Ollama · LM Studio · vLLM"]
```

No cloud services in the data path. The only outbound call is to the
LLM endpoint **you** configure.

## In 30 seconds

- 📇 **Contacts, in seconds** — name, kind (`personal` / `business` / `both`),
  company, likes, dislikes, traits, notes, plus two separate 0–10 meters:
  **closeness** and **priority**.
- 💬 **Interaction log** — coffee, call, email… append-only, and it keeps
  `last_contact_at` honest.
- 🤖 **Relationship agent, two playbooks** — business (value first, public
  channels, asks) or personal (memory-led, no agenda, private channels).
  2–4 concrete next steps with a copy-paste draft, channel, timing, and a
  rationale. If the model is down, a deterministic heuristic fallback
  keeps suggestions coming. See [OUTREACH.md](docs/OUTREACH.md).
- 🔒 **Local-first** — SQLite on your machine; suggestions, not automation.
  The agent drafts. You decide and send.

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
| The two outreach playbooks | [OUTREACH.md](docs/OUTREACH.md) |
| The plan & non-goals | [PLAN.md](docs/PLAN.md) |
| What's next | [ROADMAP.md](docs/ROADMAP.md) |

## License

MIT — see [LICENSE](LICENSE).
