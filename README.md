# Billet

> A personal + business network manager. Capture who your people are, how close
> you are, and what matters — then let a local-LLM agent suggest the next right
> move to maintain and strengthen each connection.

**Status:** Planning / initial scaffold. See [`docs/PLAN.md`](docs/PLAN.md) for the
full product plan, [`docs/DATA_MODEL.md`](docs/DATA_MODEL.md) for the schema, and
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the local-LLM agent design.

## What it is (in one screen)

| Feature | What it means |
|---|---|
| **Contacts** | First/last name, company, role, email, phone, location, timezone — created in seconds. |
| **Personal vs. business** | Every contact belongs to a `kind`: `personal`, `business`, or `both`. Filter, view, and score each network separately. |
| **Likes / Dislikes / Traits** | Free-text lists per contact, plus optional structured tags. The raw material the agent reasons over. |
| **Closeness** | How close you feel (0–10 or tiers: `acquaintance → trusted → inner circle`). |
| **Priority / importance** | How much this connection matters to your network goals (0–10 / `low → high`). Distinct from closeness — someone can be distant but high-priority. |
| **Relationship agent** | Talks to your **local LLM** (OpenAI-compatible endpoint, e.g. Ollama / LM Studio / vLLM) and returns 2–4 concrete, personalised suggestions: what to say, when, and why it fits *that* person. Two playbooks ([`docs/OUTREACH.md`](docs/OUTREACH.md)): **business** (engineering/tech: value first, public channels, asks) and **personal** (friends/family: memory-led, no agenda, private channels) — each with its own engine, prompt, cadence and red flags, selectable per contact. Channel, cadence and red-flag checks are enforced in code; if the model is down, a deterministic heuristic fallback keeps suggestions coming. |
| **Extensible by design** | Interactions log, reminders, groups, import/export, and a plugin-style agent-tool layer are planned as later phases. |

## Quick start (scaffold only — backend stub)

```bash
cd backend
pip install -e ".[dev]"
cp .env.example .env        # point BILLET_LLM_BASE_URL at your local LLM
pytest
uvicorn app.main:app --reload --port 8000
# GET  http://localhost:8000/health
```

Frontend: React + Vite (TypeScript), in `frontend/`. In dev it proxies
`/api/*` to the backend:

```bash
cd frontend && npm install && npm run dev   # http://localhost:5173
```

LLM endpoint and model are configured in the app's **Settings** page (persisted
server-side, default `http://localhost:8088/v1`), not hardcoded.

## License

MIT — see [LICENSE](LICENSE).

## Design principles

1. **Local-first, private by default.** Contacts are personal data. Store locally,
   call only *your* local LLM, no cloud analytics. Cloud sync is an explicit opt-in.
2. **Capture fast, think later.** Creating a contact should be <10 seconds; the
   agent does the remembering and the nudging.
3. **Closeness ≠ priority.** Keep the two axes separate in the model and in the UI.
4. **Suggestions, not automation.** The agent proposes; you decide and send. No
   auto-messaging in v1.
5. **Data you own.** JSON / SQLite storage, import/export from day one.

## Repository layout

```
billet/
├── docs/            # PLAN.md, DATA_MODEL.md, ARCHITECTURE.md, ROADMAP.md
├── backend/         # FastAPI + SQLite API + LLM agent client
└── frontend/        # Web UI (to be scaffolded)
```

## Licence

TBD — decide before first release. (MIT is the likely default for a personal tool.)
