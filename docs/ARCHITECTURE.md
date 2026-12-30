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

**Two outreach playbooks (prompt v3).** Business and personal contact-
keeping are different activities, so there are two engines and two LLM
system prompts — no shared "tone" knob:
- **Business** (`docs/OUTREACH_BUSINESS.md`, `backend/app/outreach/business.py`):
  engineering/tech outreach. Value first, one hook, one ask. Channels:
  reddit/blog/github/linkedin/email/event/call/message. Cadence gaps:
  Acquaintance 60d / Friend 25d / Trusted 17d / Inner circle 10d.
  `classify_channel()` prefers public handles; `validate_suggestion()`
  drops cold-pitch/hype drafts and business asks to personal contacts.
- **Personal** (`docs/OUTREACH_PERSONAL.md`, `backend/app/outreach/personal.py`):
  friends/family. Memory is the message, no agenda, no asks, private
  channels only (message/call/video/in_person/email — work handles are
  ignored). Cadence is *reversed*: Acquaintance 30d / Friend 21d /
  Trusted 14d / Inner circle 7d, and `next_checkin_at` (life moments)
  always outranks the tier gap. Hooks: `memory` / `life_moment`.
`backend/app/outreach/__init__.py` only dispatches: `resolve_lens(kind,
lens)` picks the engine (explicit `lens` wins; `personal` kinds default
to personal, `business`/`both` default to business). Both engines have
a `heuristic_suggestions()` fallback, so `POST /contacts/{id}/suggestions`
returns `source: "heuristic"`, `model: "playbook-fallback"` instead of
a 503 when the LLM is down. Endpoint params:
`?lens=business|personal&focus=&channel=` — focus/channel are validated
against the *resolved* playbook's own sets (e.g. `ask`/`public` are 422s
for the personal playbook). The response stamps `playbook` on the set.

### Configuration (`.env`, see `backend/.env.example`)

| Var | Default | Meaning |
|---|---|---|
| `BILLET_LLM_BASE_URL` | `http://localhost:8088/v1` | First-run seed only; the Settings UI (persisted) is the source of truth |
| `BILLET_LLM_MODEL` | *(empty)* | Model tag / name as served by your endpoint — pick one in Settings |
| `BILLET_LLM_API_KEY` | *(empty)* | Only if your server requires one (LM Studio / vLLM often don't) |
| `BILLET_LLM_TIMEOUT_S` | `30` | Fail fast so the UI never hangs on a sleeping model |
| `BILLET_DB_PATH` | `$XDG_DATA_HOME/billet/billet.db` (else `~/.local/share/billet/billet.db`) | SQLite file; always resolved to an absolute path so it doesn't depend on the launch directory |

### Request flow

1. `POST /contacts/{id}/suggestions` loads the contact + last 5 interactions,
   resolves the lens, and validates `focus`/`channel` against that playbook.
   `outreach.classify_channel()` picks the medium (unless `?channel=` overrides).
2. `build_user_prompt()` assembles the lens's system prompt
   (`SYSTEM_PROMPTS[lens]`, v3) + a user prompt with the profile, handles, channel, focus and lens
   rendered as plain text (see example below).
3. `LLMClient.complete()` POSTs to `{base}/chat/completions`.
4. `parse_suggestions()` validates against the schema; on failure, one retry
   with a "reply with valid JSON only" nudge; then `_finalise()` runs the
   lens's `validate_suggestion()` + `annotate()` (channel / timing / hook / source).
   On second failure, the endpoint falls back to the lens's `heuristic_suggestions()`
   (`source: "heuristic"`) instead of 503 — only an unknown contact 404s.
5. Result is cached in `suggestions` and returned. UI renders title / detail /
   draft message / rationale plus channel, timing, hook and needs-review tags;
   Accept / Dismiss / Mark done updates `status`.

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
- **Degrade gracefully.** LLM down → CRUD still works; the suggestion
  endpoint falls back to the lens's `heuristic_suggestions()`
  (`source: "heuristic"`) instead of failing, and the UI can still show
  the last cached suggestion.
- **Token hygiene.** Prompt includes only the one contact + its interactions —
  never the whole address book.
- **Determinism-ish.** `temperature: 0.7` for variety, but the JSON schema and
  prompt are versioned (`PROMPT_VERSION`) so behaviour changes are deliberate.

## Backend layout

```
backend/
├── pyproject.toml            # FastAPI, httpx, pydantic; dev: pytest, httpx
├── .env.example
├── app/
│   ├── main.py               # FastAPI app, routes (suggestions endpoint + fallback)
│   ├── models.py             # Pydantic schemas (contact, interaction, suggestion)
│   ├── store.py              # SQLite layer (stdlib sqlite3, no ORM yet)
│   ├── llm.py                # LLMClient + SYSTEM_PROMPTS (business/personal, v3)
│   └── outreach/             # dispatch (__init__) + business.py + personal.py engines
└── tests/
    ├── test_contacts.py      # CRUD, kind filter, validation
    ├── test_llm.py           # prompt construction + JSON parsing (mocked HTTP)
    ├── test_outreach.py      # business + personal engines, lens resolution, fallback
    └── test_settings.py      # LLM settings persistence / discovery
```

Keep `store.py` on stdlib `sqlite3` until queries get complex — fewer moving
parts for a single-user tool. Promote to SQLAlchemy only with a concrete need.

## Frontend — React + Vite

SPA in `frontend/` (React 19 + TypeScript, react-router). In dev, Vite proxies
`/api/*` to the FastAPI backend (`VITE_API_PROXY`, default `:8000`), so no CORS
or baked-in API URL. The Settings page is the single place the LLM base URL,
model, API key, and timeout are configured: `GET` / `PATCH` `/settings/llm`
(persisted in SQLite), `GET /settings/llm/models` (server-discovered merged
with user-added custom models), `POST /settings/llm/test` (reachability
check). The backend rebuilds its `LLMClient` from persisted settings on every
request, so changes apply immediately.

## Storage durability & backups

The database is a single SQLite file (`store.py`), opened with WAL journaling,
`synchronous=FULL`, and a 5s busy timeout. Schema changes go through
`_MIGRATIONS` tracked with `PRAGMA user_version` (pre-versioning databases are
adopted as version 0); startup runs `PRAGMA quick_check` and refuses a corrupt
or too-new database. A corrupt JSON blob in one row is skipped and logged
rather than taking down the whole list.

Backups use the SQLite online backup API (`Store.backup` / `create_backup`) —
safe while the server is running, unlike copying the file, which can miss
un-checkpointed WAL data. Snapshots are written to a temp file and atomically
renamed, and pruned only after the new snapshot is in place.

```bash
# from backend/
python -m scripts.backup [--db PATH] [--keep 10]   # -> <db dir>/backups/billet-<ts>.db
python -m scripts.restore <snapshot.db> [--force]   # safety-snapshots first; stop the server first
```

Schedule the backup (cron example; a systemd timer works the same):

```cron
0 3 * * * cd /path/to/billet/backend && python -m scripts.backup >> ~/.local/share/billet/backup.log 2>&1
```

Local snapshots survive app crashes and accidental deletes, but not disk
failure — copy the `backups/` directory off-machine (e.g. `restic`) if that
matters. Restore is exercised by `tests/test_backup.py`; test it yourself
after any restore-path change.

## Deployment

- **v1:** `uvicorn` on localhost; run via a shell script / systemd user unit.
- **Later:** single Docker image (backend + static UI), optional `docker compose`
  with Ollama if you want the LLM bundled.
