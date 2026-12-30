# Billet — Repository Structure

Where everything lives, and the rules for where new code goes.

```
billet/
├── README.md          # Overview — start here
├── LICENSE            # MIT
├── docs/              # This folder: plan, model, architecture, roadmap…
├── backend/           # FastAPI + SQLite API + LLM agent client
└── frontend/          # React 19 + Vite (TypeScript) web UI
```

## `backend/`

| Path | Responsibility |
|---|---|
| `app/main.py` | FastAPI app and all routes (contacts, interactions, suggestions, settings, export). |
| `app/models.py` | Pydantic schemas — the contract between API, storage, and agent. Single source of truth for field names and validation; mirrors [DATA_MODEL.md](DATA_MODEL.md). |
| `app/store.py` | SQLite layer (stdlib `sqlite3`, no ORM). One connection per call; tables store JSON blobs. |
| `app/llm.py` | `LLMClient`, `build_user_prompt`, `parse_suggestions`, system prompt, `PROMPT_VERSION`. |
| `tests/` | `test_contacts.py`, `test_llm.py`, `test_settings.py` — LLM mocked at the HTTP boundary. |

Rules:

- Keep `store.py` on stdlib `sqlite3` until queries get complex. Promote
  to an ORM only with a concrete need.
- `LLMClient` is rebuilt from persisted Settings on every request, so
  settings changes apply immediately — don't cache a client at startup.
- Prompt changes are deliberate: bump `PROMPT_VERSION` in `llm.py`.

## `frontend/`

| Path | Responsibility |
|---|---|
| `src/pages/` | `HomePage` (list/filter), `ContactDetailPage` (detail + agent + interactions), `SettingsPage` (LLM config). |
| `src/components/` | `ContactForm`, `ChipInput`, `LocationInput`, `Meters` (closeness / priority). |
| `src/lib/` | `api.ts` (typed client), `prefs.ts` (local UI prefs), `format.ts`, `cities.ts` (+ tests). |
| `vite.config.ts` | Dev proxy: `/api/*` → backend on `:8000` (override with `VITE_API_PROXY`). No CORS, no baked-in API URL. |

## `docs/`

| Doc | What it answers |
|---|---|
| [PLAN.md](PLAN.md) | Why Billet exists, goals, non-goals, decisions. |
| [FEATURES.md](FEATURES.md) | What a contact is, what the agent does, what is not here yet. |
| [DATA_MODEL.md](DATA_MODEL.md) | Schema, validation, API sketch. |
| [ARCHITECTURE.md](ARCHITECTURE.md) | System shape, agent request flow, guardrails, deployment. |
| [PRINCIPLES.md](PRINCIPLES.md) | The design rules everything else follows. |
| [DEVELOPMENT.md](DEVELOPMENT.md) | Run it, test it, configure the LLM, API surface. |
| [ROADMAP.md](ROADMAP.md) | Phases, backlog, open questions. |
