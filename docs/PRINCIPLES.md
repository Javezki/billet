# Billet — Design Principles

The rules Billet is built by. The README states the promise; this file is
*why*, and what to push back on when a feature request conflicts with it.

1. **Local-first, private by default.** Contacts are personal data. Store
   locally, call only *your* local LLM, no cloud analytics. Cloud sync is an
   explicit opt-in, never the default.
2. **Capture fast, think later.** Creating a contact should take <10 seconds;
   the agent does the remembering and the nudging. If a field slows capture
   down, it waits.
3. **Closeness ≠ priority.** Keep the two axes separate in the model and in
   the UI — someone can be distant but high-priority. Never collapse them
   into one "importance" score.
4. **Suggestions, not automation.** The agent proposes; you decide and send.
   No auto-messaging, ever, in v1.
5. **Data you own.** JSON / SQLite storage, exportable at any time
   ([`GET /export`](../backend/app/main.py)). No lock-in, no hostage data.

## Consequences

- The only outbound call from the backend is to the LLM endpoint *you*
  configure. No telemetry, no third-party API in the data path.
- If the LLM is down, CRUD still works — the suggestion endpoint falls
  back to a deterministic heuristic playbook suggestion (see
  [ARCHITECTURE.md](ARCHITECTURE.md)).
- The agent prompt includes only the one contact plus its recent
  interactions — never the whole address book. Token hygiene is a privacy
  property, not just a cost one.
- Business and personal outreach are different activities, not one
  activity with a tone knob. Each lens has its own prompt, cadence, and
  red-flag checks (see [OUTREACH.md](OUTREACH.md)).
- Design the data model so multi-user is *possible*, but don't build it.
  Single-user first (see [PLAN.md](PLAN.md) §4).
