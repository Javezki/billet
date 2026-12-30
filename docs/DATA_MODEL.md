# Billet — Data Model

Storage: **SQLite** via stdlib `sqlite3` — no ORM. Each row stores a JSON blob
of the Pydantic schema plus a few indexed columns (`last_contact_at`,
`occurred_at` lives inside the blob). All timestamps UTC ISO-8601. IDs:
UUID v4 hex strings. The schemas in [`../backend/app/models.py`](../backend/app/models.py)
are the single source of truth; this file describes them.

## Entities

### `contacts`

| Field | Type | Notes |
|---|---|---|
| `id` | UUID PK | |
| `first_name` | text, required | |
| `last_name` | text, nullable | |
| `display_name` | text, computed | `first + last` or `preferred_name` |
| `preferred_name` | text, nullable | How they want to be addressed |
| `kind` | enum | **`personal` \| `business` \| `both`** — the personal/business separation. Default `personal`. |
| `company` | text, nullable | Business context; free text, no separate companies table in v1 |
| `role` / `title` | text, nullable | |
| `email`, `phone`, `location`, `timezone` | text, nullable | |
| `website`, `social` | text/JSON, nullable | e.g. `{"linkedin": "..."}` |
| `likes` | JSON list[str] | e.g. `["espresso", "Dune", "trail running"]` |
| `dislikes` | JSON list[str] | e.g. `["small talk about crypto", "group chats"]` |
| `traits` | JSON list[str] | Short descriptors: `["funny", "detail-oriented", "mentor"]` |
| `notes` | text, nullable | Free-form memory dump |
| `closeness` | int 0–10, default 3 | **How close** you feel. Derived tier computed by the API (`closeness_tier`): 9+ Inner circle, 6+ Trusted, 3+ Friend, otherwise Acquaintance. |
| `priority` | int 0–10, default 3 | **Importance to your network** — separate axis from closeness. Drives "who needs attention" sorting. |
| `last_contact_at` | timestamp, nullable | Denormalised from latest interaction (kept in sync by the API) |
| `next_checkin_at` | timestamp, nullable | Reminder target (Phase 2) |
| `tags` | JSON list[str] | Editable in the contact form now; grouped views are Phase 2 |
| `created_at`, `updated_at` | timestamp | |

**Validation rules (API layer):**
- `closeness` and `priority` must be 0–10 integers.
- At least one of `first_name` / `preferred_name` required.
- `likes`/`dislikes`/`traits` are lists of non-empty strings; deduped, case-insensitive.

### `interactions`

| Field | Type | Notes |
|---|---|---|
| `id` | UUID PK | |
| `contact_id` | FK → contacts, cascade delete | |
| `occurred_at` | timestamp, required | |
| `channel` | enum | `in_person \| call \| email \| message \| video \| event \| other` |
| `summary` | text, nullable | One-liner |
| `notes` | text, nullable | Detail |
| `created_at` | timestamp | |

Append-only in v1 (corrections = new entry). The agent reads the last N (default 5)
interactions as context.

### `suggestions` (cache / audit)

| Field | Type | Notes |
|---|---|---|
| `id` | UUID PK | |
| `contact_id` | FK → contacts | |
| `generated_at` | timestamp | |
| `model` | text | Which local model produced it |
| `suggestions` | JSON list | `[{"title", "detail", "draft"?, "rationale", "channel", "timing", "hook", "source", "needs_review"}]` — channel/timing/hook/source are stamped by the lens engine (`app/outreach/business.py` or `app/outreach/personal.py`), not the LLM; the set also carries `playbook: "business" | "personal"` |
| `status` | enum | `fresh \| accepted \| dismissed \| done` |

Lets the UI show the last suggestion without re-calling the LLM, and (Phase 3)
lets the agent learn which suggestions you actually used.

### (Phase 2+) `groups` / `group_members`

Tags cover this in v1; promote to a real table only when groups need membership
metadata (owner, colour, description).

## API (as built)

Interactive docs: `http://localhost:8000/docs` when the backend is running.

```
POST   /contacts                      create
GET    /contacts?kind=personal|business|both|all&search=&sort=priority|closeness|last_contact
GET    /contacts/{id}                 detail
PATCH  /contacts/{id}                 update
DELETE /contacts/{id}
POST   /contacts/{id}/interactions    log interaction
POST   /contacts/{id}/suggestions?lens=business|personal&focus=maintain|deepen|ask|public|remember&channel=…  ask local LLM; focus/channel validated against the resolved playbook; heuristic playbook fallback (`source: "heuristic"`) when the LLM is down
GET    /contacts/{id}/suggestions     latest cached
GET    /health                        {"status": "ok", "llm_configured": bool}
GET    /export                        JSON dump of all contacts + interactions
GET    /settings/llm                  current LLM settings (API key masked)
PATCH  /settings/llm                  update LLM settings (persisted)
GET    /settings/llm/models           server-discovered + custom models
POST   /settings/llm/test             reachability check
```

## Example contact (JSON)

```json
{
  "first_name": "Maya", "last_name": "Chen", "preferred_name": "Maya",
  "kind": "both", "company": "Northwind Robotics", "title": "VP Product",
  "email": "maya@example.com", "timezone": "America/Vancouver",
  "likes": ["espresso", "Dune", "trail running", "jazz"],
  "dislikes": ["cold calls", "crypto talk"],
  "traits": ["funny", "detail-oriented", "great connector"],
  "notes": "Met at Hackathon 2024. Loves helping early-stage founders.",
  "closeness": 7, "priority": 8, "last_contact_at": "2026-12-20T18:00:00Z"
}
```
