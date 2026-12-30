"""SQLite storage (stdlib only — no ORM yet; see docs/ARCHITECTURE.md).

One connection per call keeps the code simple for a single-user local tool.
"""
from __future__ import annotations

import json
import logging
import os
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)

from .models import (
    DEFAULT_LLM_BASE_URL,
    DEFAULT_LLM_TIMEOUT_S,
    ContactCreate,
    ContactOut,
    ContactUpdate,
    InteractionCreate,
    InteractionOut,
    LLMSettings,
    LLMSettingsOut,
    LLMSettingsUpdate,
    closeness_tier,
)

LIST_FIELDS = ("likes", "dislikes", "traits", "tags")

_SCHEMA = """
CREATE TABLE IF NOT EXISTS contacts (
    id TEXT PRIMARY KEY,
    data TEXT NOT NULL,            -- JSON blob of the ContactCreate fields
    last_contact_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS interactions (
    id TEXT PRIMARY KEY,
    contact_id TEXT NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
    data TEXT NOT NULL,            -- JSON blob of the InteractionCreate fields
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS suggestions (
    id TEXT PRIMARY KEY,
    contact_id TEXT NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
    data TEXT NOT NULL,            -- JSON blob of the SuggestionSet fields
    generated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_contacts_created ON contacts(created_at DESC);
-- occurred_at lives inside the JSON `data` blob, so only index the FK column.
CREATE INDEX IF NOT EXISTS idx_interactions_contact ON interactions(contact_id);
CREATE INDEX IF NOT EXISTS idx_suggestions_contact ON suggestions(contact_id, generated_at DESC);
CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    data TEXT NOT NULL            -- JSON blob (LLMSettings fields)
);
"""


def _now() -> datetime:
    return datetime.now(timezone.utc)


def default_db_path() -> str:
    """Absolute default under the user data dir (XDG), so the DB never depends
    on the working directory the server was launched from. `BILLET_DB_PATH`
    always wins; an empty value counts as unset."""
    env = os.environ.get("BILLET_DB_PATH", "").strip()
    if env:
        return env
    base = os.environ.get("XDG_DATA_HOME") or str(Path.home() / ".local" / "share")
    return str(Path(base) / "billet" / "billet.db")


# Applied in order; index + 1 becomes the new `user_version`. A version-0
# database (created before versioning) is brought to the base schema by
# migration 1, which is idempotent (CREATE TABLE IF NOT EXISTS).
_MIGRATIONS: list[str] = [_SCHEMA]


def _connect(path: str) -> sqlite3.Connection:
    conn = sqlite3.connect(path, timeout=5.0)
    # WAL: readers don't block writers. FULL: committed data survives power
    # loss. busy_timeout: wait out a competing connection instead of erroring.
    conn.execute("PRAGMA journal_mode = WAL")
    conn.execute("PRAGMA synchronous = FULL")
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA busy_timeout = 5000")
    return conn


@contextmanager
def _connection(path: str):
    """Like `with _connect(...)`, but actually closes the connection.

    `sqlite3.Connection.__exit__` only commits — it does not close. Leaking
    connections leaves -wal/-shm files behind (and breaks backups, whose
    destination must be checkpointed and closed before the file is renamed).
    """
    conn = _connect(path)
    try:
        with conn:
            yield conn
    finally:
        conn.close()


def init_db(path: str | None = None) -> None:
    path = path or default_db_path()
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    with _connect(path) as conn:
        result = conn.execute("PRAGMA quick_check").fetchone()
        if not result or result[0] != "ok":
            raise sqlite3.DatabaseError(f"integrity check failed for {path}: {result}")
        version = conn.execute("PRAGMA user_version").fetchone()[0]
        if version > len(_MIGRATIONS):
            raise sqlite3.DatabaseError(
                f"database schema version {version} is newer than this code supports "
                f"({len(_MIGRATIONS)}); refusing to open it"
            )
        for i, script in enumerate(_MIGRATIONS[version:], start=version + 1):
            conn.executescript(script)
            conn.execute(f"PRAGMA user_version = {i}")
            conn.commit()


def _contact_out(row: sqlite3.Row) -> ContactOut | None:
    """Parse a contact row; return None (and log) instead of raising, so one
    corrupt blob can't take down the whole list."""
    try:
        data = json.loads(row["data"])
        data["id"] = row["id"]
        data["last_contact_at"] = row["last_contact_at"]
        data["created_at"] = row["created_at"]
        data["updated_at"] = row["updated_at"]
        return ContactOut(**data)  # display_name / closeness_tier computed by the model
    except Exception:
        logger.exception("corrupt contact row %s — skipping", row["id"])
        return None


def _interaction_out(row: sqlite3.Row) -> InteractionOut | None:
    try:
        data = json.loads(row["data"])
        data.update(id=row["id"], contact_id=row["contact_id"], created_at=row["created_at"])
        return InteractionOut(**data)
    except Exception:
        logger.exception("corrupt interaction row %s — skipping", row["id"])
        return None


class Store:
    def __init__(self, path: str | None = None):
        self.path = path or default_db_path()
        init_db(self.path)
        logger.info("billet database: %s", self.path)

    # --- contacts -------------------------------------------------------
    def create_contact(self, payload: ContactCreate) -> ContactOut:
        now = _now().isoformat()
        cid = uuid.uuid4().hex
        with _connect(self.path) as conn:
            conn.execute(
                "INSERT INTO contacts (id, data, last_contact_at, created_at, updated_at)"
                " VALUES (?, ?, NULL, ?, ?)",
                (cid, payload.model_dump_json(), now, now),
            )
        return self.get_contact(cid)  # type: ignore[return-value]

    def get_contact(self, contact_id: str) -> ContactOut | None:
        with _connect(self.path) as conn:
            conn.row_factory = sqlite3.Row
            row = conn.execute(
                "SELECT * FROM contacts WHERE id = ?", (contact_id,)
            ).fetchone()
        return _contact_out(row) if row else None

    def list_contacts(
        self, kind: str = "all", search: str = "", sort: str = "priority"
    ) -> list[ContactOut]:
        with _connect(self.path) as conn:
            conn.row_factory = sqlite3.Row
            rows = conn.execute("SELECT * FROM contacts").fetchall()
        contacts = [c for c in (_contact_out(r) for r in rows) if c is not None]
        if kind in ("personal", "business"):
            contacts = [c for c in contacts if c.kind in (kind, "both")]
        if search:
            needle = search.lower()
            contacts = [
                c
                for c in contacts
                if needle in (c.display_name + " " + (c.company or "")).lower()
            ]
        if sort == "closeness":
            contacts.sort(key=lambda c: (-c.closeness, -c.priority))
        elif sort == "last_contact":
            contacts.sort(key=lambda c: (c.last_contact_at is None, c.last_contact_at or ""))
        else:  # priority (default)
            contacts.sort(key=lambda c: (-c.priority, -c.closeness))
        return contacts

    def update_contact(self, contact_id: str, patch: ContactUpdate) -> ContactOut | None:
        current = self.get_contact(contact_id)
        if current is None:
            return None
        merged = ContactCreate(
            **{
                **current.model_dump(exclude={"id", "display_name", "closeness_tier", "last_contact_at", "created_at", "updated_at"}),
                **patch.model_dump(exclude_unset=True),
            }
        )
        with _connect(self.path) as conn:
            conn.execute(
                "UPDATE contacts SET data = ?, updated_at = ? WHERE id = ?",
                (merged.model_dump_json(), _now().isoformat(), contact_id),
            )
        return self.get_contact(contact_id)

    def delete_contact(self, contact_id: str) -> bool:
        with _connect(self.path) as conn:
            cur = conn.execute("DELETE FROM contacts WHERE id = ?", (contact_id,))
        return cur.rowcount > 0

    # --- interactions ---------------------------------------------------
    def add_interaction(self, contact_id: str, payload: InteractionCreate) -> InteractionOut | None:
        if self.get_contact(contact_id) is None:
            return None
        iid = uuid.uuid4().hex
        now = _now().isoformat()
        with _connect(self.path) as conn:
            conn.execute(
                "INSERT INTO interactions (id, contact_id, data, created_at) VALUES (?, ?, ?, ?)",
                (iid, contact_id, payload.model_dump_json(), now),
            )
            # Keep the denormalised last_contact_at current (max occurred_at,
            # which lives inside the JSON blob, so compute it in Python).
            latest = max(
                (
                    json.loads(r[0])["occurred_at"]
                    for r in conn.execute(
                        "SELECT data FROM interactions WHERE contact_id = ?", (contact_id,)
                    ).fetchall()
                ),
                default=None,
            )
            conn.execute(
                "UPDATE contacts SET last_contact_at = ? WHERE id = ?",
                (latest, contact_id),
            )
        with _connect(self.path) as conn:
            conn.row_factory = sqlite3.Row
            row = conn.execute("SELECT * FROM interactions WHERE id = ?", (iid,)).fetchone()
        # Just written by us; a parse failure here is a real bug, not bad data.
        return _interaction_out(row)  # type: ignore[return-value]

    def list_interactions(self, contact_id: str, limit: int = 10) -> list[InteractionOut]:
        with _connect(self.path) as conn:
            conn.row_factory = sqlite3.Row
            rows = conn.execute(
                "SELECT * FROM interactions WHERE contact_id = ?", (contact_id,)
            ).fetchall()
        # occurred_at lives in the JSON blob — sort in Python, most recent first.
        out = sorted(
            (i for i in (_interaction_out(r) for r in rows) if i is not None),
            key=lambda i: i.occurred_at, reverse=True,
        )
        return out[:limit]

    # --- suggestions ----------------------------------------------------
    def save_suggestion_set(self, data: dict[str, Any]) -> None:
        with _connect(self.path) as conn:
            conn.execute(
                "INSERT INTO suggestions (id, contact_id, data, generated_at) VALUES (?, ?, ?, ?)",
                (uuid.uuid4().hex, data["contact_id"], json.dumps(data), data["generated_at"]),
            )

    def latest_suggestion_set(self, contact_id: str) -> dict[str, Any] | None:
        with _connect(self.path) as conn:
            conn.row_factory = sqlite3.Row
            row = conn.execute(
                "SELECT data FROM suggestions WHERE contact_id = ? ORDER BY generated_at DESC LIMIT 1",
                (contact_id,),
            ).fetchone()
        return json.loads(row["data"]) if row else None

    # --- LLM settings ----------------------------------------------------
    # Persisted so the Settings UI survives restarts. Env vars seed the very
    # first run only; afterwards the DB wins. Single row, key = "llm".
    def get_llm_settings(self) -> LLMSettings:
        with _connect(self.path) as conn:
            row = conn.execute(
                "SELECT data FROM settings WHERE key = 'llm'"
            ).fetchone()
        if row:
            try:
                return LLMSettings(**json.loads(row[0]))
            except Exception:
                pass  # corrupt row -> fall through to defaults
        return LLMSettings(
            base_url=os.environ.get("BILLET_LLM_BASE_URL", DEFAULT_LLM_BASE_URL),
            model=os.environ.get("BILLET_LLM_MODEL", ""),
            api_key=os.environ.get("BILLET_LLM_API_KEY", ""),
            timeout_s=float(os.environ.get("BILLET_LLM_TIMEOUT_S", DEFAULT_LLM_TIMEOUT_S)),
        )

    def update_llm_settings(self, patch: LLMSettingsUpdate) -> LLMSettings:
        current = self.get_llm_settings()
        merged = LLMSettings(
            **{**current.model_dump(), **patch.model_dump(exclude_unset=True)}
        )
        with _connect(self.path) as conn:
            conn.execute(
                "INSERT INTO settings (key, data) VALUES ('llm', ?) "
                "ON CONFLICT(key) DO UPDATE SET data = excluded.data",
                (merged.model_dump_json(),),
            )
        return merged

    # --- backups ----------------------------------------------------------
    # Online backup API, not `cp`: with WAL enabled a plain copy can miss
    # un-checkpointed data. Writes go to a .tmp file and are atomically
    # renamed, so a killed backup never leaves a half-written snapshot.
    def backup(self, dest: str | Path) -> str:
        dest = Path(dest)
        dest.parent.mkdir(parents=True, exist_ok=True)
        tmp = dest.with_name(dest.name + ".tmp")
        # Destination opens plain (not via _connect): the backup API needs a
        # bare file, and WAL is enabled on it afterwards. Both connections are
        # explicitly closed before the rename — `with sqlite3.connect(...)`
        # only commits, it does not close — so no un-checkpointed -wal/-shm
        # is orphaned next to the snapshot.
        try:
            with _connection(self.path) as src:
                dst = sqlite3.connect(tmp)
                try:
                    src.backup(dst)
                    dst.execute("PRAGMA journal_mode = WAL")
                    dst.execute("PRAGMA synchronous = FULL")
                    dst.commit()
                finally:
                    dst.close()
            os.replace(tmp, dest)
        except Exception:
            for suffix in ("", "-wal", "-shm"):
                Path(str(tmp) + suffix).unlink(missing_ok=True)
            raise
        return str(dest)

    def create_backup(self, keep: int = 10) -> str:
        """Timestamped snapshot in `<db dir>/backups/`, keeping the newest
        `keep` snapshots. Old ones are pruned only after the new backup is
        safely in place. `keep <= 0` disables pruning."""
        backup_dir = Path(self.path).parent / "backups"
        dest = backup_dir / f"billet-{_now().strftime('%Y%m%dT%H%M%S%f')}.db"
        self.backup(dest)
        if keep > 0:
            snapshots = sorted(backup_dir.glob("billet-*.db"))
            for old in snapshots[:-keep]:
                old.unlink()
        return str(dest)

    @staticmethod
    def llm_settings_out(settings: LLMSettings) -> LLMSettingsOut:
        return LLMSettingsOut(
            base_url=settings.base_url,
            model=settings.model,
            has_api_key=bool(settings.api_key),
            timeout_s=settings.timeout_s,
            custom_models=settings.custom_models,
        )
