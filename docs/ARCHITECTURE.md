# Billet — Architecture

## Shape

```
┌──────────────┐   HTTP/JSON    ┌─────────────────────┐   OpenAI-compat  ┌──────────────┐
│  Web UI      │ ─────────────► │  FastAPI backend    │ ────────────────► │ Local LLM    │
│  (Phase 1)   │                │  SQLite (contacts)  │   /v1/chat/...   │ Ollama /     │
└──────────────┘                └─────────────────────┘                  │ LM Studio /  │
                                                                         │ vLLM         │
                                                                         └──────────────┘
```

Single process, local-first. No cloud services in the data path. The only
outbound call is to the LLM endpoint **you** configure.

## Local-LLM agent

The agent is deliberately a **thin, prompt-driven service** — no framework
(LangChain etc.) until there's a real reason. One job: turn a contact profile
into good next-step suggestions.

### Configuration (`.env`, see `backend/.env.example`)

| Var | Default | Meaning |
|---|---|---|
| `BILLET_LLM_BASE_URL` | `http://localhost:8088/v1` | First-run seed only; the Settings UI (persisted) is the source of truth |
| `BILLET_LLM_MODEL` | *(empty)* | Model tag / name as served by your endpoint — pick one in Settings |
| `BILLET_LLM_API_KEY` | *(empty)* | Only if your server requires one (LM Studio / vLLM often don't) |
| `BILLET_LLM_TIMEOUT_S` | `30` | Fail fast so the UI never hangs on a sleeping model |
| `BILLET_DB_PATH` | `./billet.db` | SQLite file |

### Request flow

1. `POST /contacts/{id}/suggestions` loads the contact + last 5 interactions.
2. `build_user_prompt()` renders the profile as plain text (see example below);
   the system prompt in `llm.py` carries the role and rules (respect dislikes,
   personal vs business tone, never invent facts).
3. `LLMClient.complete()` POSTs to `{base}/chat/completions` with
   `temperature: 0.7`. No `response_format` is sent — local servers vary in
   support, so `parse_suggestions()` tolerates fenced / padded JSON instead.
4. On a parse failure, one retry asks for "ONLY the JSON object". On a second
   failure (or any HTTP error), the endpoint returns `503 agent unavailable`.
5. The result is saved as a suggestion set and returned. The UI renders title /
   detail / draft / rationale; `GET /contacts/{id}/suggestions` serves the
   latest cached set without calling the model.

### Example prompt (user message, condensed)

```
Contact: Maya Chen (preferred: Maya) — kind: both
Company / role: Northwind Robotics, VP Product · Vancouver
Closeness 7/10 (Trusted), Priority 8/10
Likes: espresso, Dune, trail running, jazz
Dislikes: cold calls, crypto talk
Traits: funny, detail-oriented, great connector
Notes: Met at Hackathon 2024. Loves helping early-stage founders.
Last contact: 2026-12-20 (10 days ago)
Recent interactions:
- 2026-12-20, in_person: coffee, talked about her team relocating
- 2026-11-02, email: sent intro to design lead

Suggest 3 concrete next steps to maintain/strengthen this connection.
Return JSON: {"suggestions":[{"title","detail","draft","rationale"}]}
Rules: respect dislikes; be specific to this person; a draft message should
be short and copy-paste ready; never invent facts about them.
```

### Guardrails

- **No auto-send.** Drafts only; the human copies/sends.
- **Respect dislikes** — prompt rule + a unit test that the dislikes appear in
  the prompt and the "avoid" instruction is present.
- **Degrade gracefully.** LLM down → CRUD still works; suggestion endpoint
  returns a clear `503` and the UI shows the last cached suggestion.
- **Token hygiene.** Prompt includes only the one contact + its interactions —
  never the whole address book.
- **Determinism-ish.** `temperature: 0.7` for variety, but the JSON schema and
  prompt are versioned (`PROMPT_VERSION`) so behaviour changes are deliberate.

## Backend layout

The layout lives in [STRUCTURE.md](STRUCTURE.md). In short: `main.py` (routes),
`models.py` (schemas), `store.py` (stdlib `sqlite3`, no ORM yet — promote only
with a concrete need), `llm.py` (client + prompts + parsing). No separate
`agent.py`: the suggestion flow is `main.py` → `llm.py` → `store.py`.

## Frontend — React + Vite

SPA in `frontend/` (React 19 + TypeScript, react-router). In dev, Vite proxies
`/api/*` to the FastAPI backend (`VITE_API_PROXY`, default `:8000`), so no CORS
or baked-in API URL. The Settings page is the single place the LLM base URL,
model, API key, and timeout are configured: `GET` / `PATCH` `/settings/llm`
(persisted in SQLite), `GET /settings/llm/models` (server-discovered merged
with user-added custom models), `POST /settings/llm/test` (reachability
check). The backend rebuilds its `LLMClient` from persisted settings on every
request, so changes apply immediately.

## Deployment

- **v1:** `uvicorn` on localhost; run via a shell script / systemd user unit.
- **Later:** single Docker image (backend + static UI), optional `docker compose`
  with Ollama if you want the LLM bundled.
