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
| `BILLET_LLM_BASE_URL` | `http://localhost:11434/v1` | OpenAI-compatible base URL (Ollama's is `:11434/v1`) |
| `BILLET_LLM_MODEL` | `llama3.1:8b` | Model tag / name as served by your endpoint |
| `BILLET_LLM_API_KEY` | *(empty)* | Only if your server requires one (LM Studio / vLLM often don't) |
| `BILLET_LLM_TIMEOUT_S` | `30` | Fail fast so the UI never hangs on a sleeping model |
| `BILLET_DB_PATH` | `./billet.db` | SQLite file |

### Request flow

1. `POST /contacts/{id}/suggestions` loads the contact + last 5 interactions.
2. `build_prompt()` assembles a system prompt (role, rules: respect dislikes,
   personal vs business tone, never invent facts) + a user prompt with the
   profile rendered as plain text (see example below).
3. `LLMClient.complete()` POSTs to `{base}/chat/completions` with
   `response_format: {"type": "json_object"}` (fall back to plain JSON parsing
   if the server rejects it).
4. `parse_suggestions()` validates against the schema; on failure, one retry
   with a "reply with valid JSON only" nudge; on second failure, return
   `503 agent_unavailable` with the raw error logged.
5. Result is cached in `suggestions` and returned. UI renders title / detail /
   draft message / rationale; Accept / Dismiss / Mark done updates `status`.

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

## Backend layout (Phase 1)

```
backend/
├── pyproject.toml            # FastAPI, httpx, pydantic; dev: pytest, httpx
├── .env.example
├── app/
│   ├── main.py               # FastAPI app, routes
│   ├── models.py             # Pydantic schemas (contact, interaction, suggestion)
│   ├── store.py              # SQLite layer (stdlib sqlite3, no ORM yet)
│   ├── llm.py                # LLMClient + build_prompt + parse_suggestions
│   └── agent.py              # suggestion service tying store + llm together
└── tests/
    ├── test_contacts.py      # CRUD, kind filter, validation
    ├── test_llm.py           # prompt construction + JSON parsing (mocked HTTP)
    └── test_suggestions.py   # endpoint with mocked LLMClient
```

Keep `store.py` on stdlib `sqlite3` until queries get complex — fewer moving
parts for a single-user tool. Promote to SQLAlchemy only with a concrete need.

## Frontend (decision pending — PLAN.md D2)

- **Option A — htmx + Tailwind via CDN, server-rendered templates:** fastest to
  a working UI, zero build step, easy to extend.
- **Option B — React + Vite SPA against the API:** more work upfront, better
  for the network graph (Phase 2) and richer interactions.

Recommendation: start with A for Phase 1, revisit before the graph view.

## Deployment

- **v1:** `uvicorn` on localhost; run via a shell script / systemd user unit.
- **Later:** single Docker image (backend + static UI), optional `docker compose`
  with Ollama if you want the LLM bundled.
