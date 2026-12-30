# Billet — Project Plan

*Created: 2026-12-30 · Status: planning · Owner: Javezki*

## 1. Vision

A single home for "who I know and how I relate to them" — personal friends and
professional contacts alike — with an AI advisor that keeps relationships warm
without turning networking into a spreadsheet chore.

**One-liner for the README:** *Know your people. Keep them close.*

## 2. Problem

- Phone contacts store *who* (name, number) but not *why it matters* or *how close* you are.
- CRM tools (HubSpot, Salesforce) are built for companies selling to customers,
  not for one person tending a personal + professional network.
- Memory fails: you meet someone great, forget their likes, and never follow up.
- Generic AI assistants don't know your network, so their "reach out" advice is generic.

## 3. Goals & non-goals

### Goals (v1 / MVP)
1. Create and edit contacts in <10 seconds.
2. Separate **personal** vs **business** networks (filter, view, stats).
3. Record **likes, dislikes, traits**, **closeness**, and **priority/importance**.
4. **Agent suggestion:** given a contact (and recent interactions), ask your local
   LLM for 2–4 concrete next steps, with a draft message you can copy.
5. Local-first storage; works offline except when calling the local LLM.
6. Import/export (JSON + CSV) so data is never hostage to the app.

### Non-goals (explicitly out of v1)
- Auto-sending emails/messages. The agent *suggests*; the human sends.
- Multi-user / shared workspaces, auth, billing.
- Syncing with Google Contacts / LinkedIn / Gmail (phase 2+).
- Mobile apps (web first; PWA later if wanted).

## 4. Users & key flows

**Primary user:** you (single-user, personal tool first; design the data model so
multi-user is *possible*, not *built*).

| Flow | Steps |
|---|---|
| Add a contact | Form → name, kind (personal/business), company/role (if business), closeness, priority, likes/dislikes, notes → saved |
| Browse a network | Toggle Personal / Business / All → sort by closeness, priority, last contact |
| Get a suggestion | Open contact → "Suggest next step" → agent reads profile + interactions → 2–4 suggestions with draft + rationale → accept / dismiss / log as done |
| Log an interaction | "Had coffee / sent intro / call" → date, channel, note → updates last-contact & closeness (optional nudge) |

## 5. MVP scope (Phase 0–1)

**Phase 0 — Scaffold (this commit):** repo, docs, Python backend stub, data model
locked, LLM client interface.

**Phase 1 — Core CRUD + agent (first usable release):**
- `contacts` CRUD API + list/filter/sort (kind, closeness, priority, search).
- `interactions` log (append-only, per contact).
- Local-LLM client (OpenAI-compatible `/v1/chat/completions`) + prompt builder
  + `POST /contacts/{id}/suggestions` returning structured suggestions.
- Minimal web UI: list, detail, create/edit form, suggestion panel.
- Tests for CRUD, filtering, and the prompt/suggestion parsing (LLM mocked at the
  HTTP boundary only).

**Phase 2 — Depth:**
- Reminders / "check in by" dates, overdue surfacing, dashboard "who needs love".
- Groups/tags (e.g. "gaming", "alumni", "investors"), network graph view.
- Closeness decay / staleness heuristics feeding the agent.
- Bulk import (CSV from phone/CRM), deduplication hints.

**Phase 3 — Intelligence & integrations (future):**
- Agent memory of past suggestions & outcomes ("did it work?") → better prompts.
- Gmail/Calendar/LinkedIn import (read-only first), draft-in-Gmail.
- Multi-user + self-hosted cloud sync (opt-in, E2E considerations).
- Mobile PWA, notifications.

## 6. Decisions needed before Phase 1 build

| # | Question | Recommendation | Status |
|---|---|---|---|
| D1 | Local LLM server? (Ollama, LM Studio, vLLM…) | Any **OpenAI-compatible** endpoint; default `http://localhost:8088/v1` (user's deploy). Endpoint + model are user-configurable in the Settings UI, persisted server-side — never hardcoded | Decided |
| D2 | Frontend stack? | **React + Vite** (TypeScript) SPA against the API, `/api` proxied in dev | Decided |
| D3 | Backend language? | **Python + FastAPI + SQLite** (agent/LLM ecosystem, quick to iterate) | Proposed |
| D4 | Closeness scale? | 0–10 integer + derived tier label (Acquaintance / Friend / Trusted / Inner circle) | Proposed |
| D5 | Privacy posture? | Local-only by default; export anytime | Proposed |

## 7. Success criteria (MVP)

- You can add 20 contacts from memory in <5 minutes.
- Suggestions reference the contact's actual likes/traits (spot-check 5).
- No contact data leaves the machine except to your local LLM endpoint.
- `pytest` green; `uvicorn` boots; UI loads with zero build errors.

## 8. Risks

- **Generic-sounding suggestions** → mitigate with rich prompt context (likes,
  dislikes, traits, last interactions, time since contact) and a strict
  JSON response schema; evaluate by hand before trusting.
- **LLM unavailable / slow** → UI must degrade gracefully: show "agent offline"
  and still allow full CRUD; cache last suggestions per contact.
- **Scope creep** → Phase 1 is CRUD + one agent endpoint. Everything else waits.
