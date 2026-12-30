# Billet — Development

How to run, test, and contribute to the codebase. For the system shape
and agent internals, see [ARCHITECTURE.md](ARCHITECTURE.md); for the
schema, [DATA_MODEL.md](DATA_MODEL.md).

## Run it locally

Two terminals:

```bash
# Terminal 1 — API (http://localhost:8000)
cd backend
pip install -e ".[dev]"
cp .env.example .env        # first-run seed only; change LLM settings in the UI
uvicorn app.main:app --reload --port 8000
# GET http://localhost:8000/health

# Terminal 2 — web UI (http://localhost:5173)
cd frontend
npm install
npm run dev                 # proxies /api/* to the backend
```

Python 3.11+ and Node 20+ are enough. The SQLite file defaults to an
absolute path under `$XDG_DATA_HOME/billet/` (else
`~/.local/share/billet/`); override with `BILLET_DB_PATH`. It is
gitignored, and backups/migrations are handled by the store — see
[ARCHITECTURE.md](ARCHITECTURE.md#storage-durability--backups).

## Test it

```bash
cd backend && pytest          # 48 tests: contacts, outreach engines, LLM, settings, durability/backups
cd frontend && npm test       # 16 tests: formatting, city lookup
```

Both suites must be green before a commit. The LLM is mocked at the HTTP
boundary in backend tests — no local server is needed.

## Configure the local LLM

Endpoint and model are configured in the app's **Settings** page and
persisted server-side (`GET` / `PATCH` `/settings/llm`); the backend
rebuilds its client from persisted settings on every request, so changes
apply immediately. `.env` only seeds the first run.

| Env var | Default | Meaning |
|---|---|---|
| `BILLET_LLM_BASE_URL` | `http://localhost:8088/v1` | OpenAI-compatible endpoint (Ollama `:11434/v1`, LM Studio `:1234/v1`, vLLM, …) |
| `BILLET_LLM_MODEL` | *(empty)* | Model tag as served by your endpoint; pick one in Settings |
| `BILLET_LLM_API_KEY` | *(empty)* | Only if your server requires one |
| `BILLET_LLM_TIMEOUT_S` | `30` | Fail fast so the UI never hangs on a sleeping model |
| `BILLET_DB_PATH` | `$XDG_DATA_HOME/billet/billet.db` (else `~/.local/share/billet/billet.db`) | SQLite file; always absolute, so it doesn't depend on the launch directory |

If the model is empty, `/health` reports `llm_configured: false` and the
suggestion endpoint uses the heuristic playbook fallback instead of
calling the model — no silent cloud fallback.

## API surface

Interactive docs: <http://localhost:8000/docs> (Swagger UI, served by
FastAPI). Highlights:

| Endpoint | Purpose |
|---|---|
| `POST /contacts` · `GET /contacts?kind=&search=&sort=` · `GET/PATCH/DELETE /contacts/{id}` | Contact CRUD, filtered/sorted |
| `POST /contacts/{id}/interactions` · `GET /contacts/{id}/interactions` | Interaction log |
| `POST /contacts/{id}/suggestions?lens=&focus=&channel=` · `GET /contacts/{id}/suggestions` | Ask the agent (lens/focus/channel validated against the resolved playbook) / latest cached set |
| `GET` / `PATCH` `/settings/llm`, `GET /settings/llm/models`, `POST /settings/llm/test` | LLM configuration |
| `GET /health`, `GET /export` | Status; JSON dump of all contacts + interactions |

Full field-by-field detail: [DATA_MODEL.md](DATA_MODEL.md).
