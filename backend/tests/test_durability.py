"""Durability: default path resolution, WAL pragmas, migrations, corrupt rows."""
import os
import sqlite3
from pathlib import Path

import pytest

from app.models import ContactCreate
from app.store import Store, _connect, default_db_path, init_db


def test_default_path_is_absolute_and_xdg_based(monkeypatch, tmp_path):
    monkeypatch.delenv("BILLET_DB_PATH", raising=False)
    monkeypatch.setenv("XDG_DATA_HOME", str(tmp_path))
    assert default_db_path() == str(tmp_path / "billet" / "billet.db")


def test_env_path_wins_and_blank_env_is_unset(monkeypatch, tmp_path):
    monkeypatch.setenv("BILLET_DB_PATH", str(tmp_path / "custom.db"))
    assert default_db_path() == str(tmp_path / "custom.db")
    monkeypatch.setenv("BILLET_DB_PATH", "  ")
    monkeypatch.setenv("XDG_DATA_HOME", str(tmp_path))
    assert default_db_path() == str(tmp_path / "billet" / "billet.db")


def test_store_creates_parent_dirs_and_persists(tmp_path):
    store = Store(str(tmp_path / "nested" / "deep" / "billet.db"))
    assert store.get_contact("missing") is None
    created = store.create_contact(ContactCreate(first_name="Maya"))
    assert Store(store.path).get_contact(created.id).first_name == "Maya"


def test_pragmas_are_durable(tmp_path):
    path = str(tmp_path / "billet.db")
    init_db(path)
    # journal_mode/synchronous/user_version are persisted in the file;
    # foreign_keys is per-connection, so it must be checked via _connect.
    with sqlite3.connect(path) as conn:
        assert conn.execute("PRAGMA journal_mode").fetchone()[0] == "wal"
        assert conn.execute("PRAGMA synchronous").fetchone()[0] == 2  # FULL
        assert conn.execute("PRAGMA user_version").fetchone()[0] == 1
    with _connect(path) as conn:
        assert conn.execute("PRAGMA foreign_keys").fetchone()[0] == 1
        assert conn.execute("PRAGMA busy_timeout").fetchone()[0] == 5000


def test_pre_versioning_database_is_migrated(tmp_path):
    # A database created before user_version existed (version 0) must be
    # adopted, not rejected, and its data must survive.
    path = str(tmp_path / "old.db")
    with sqlite3.connect(path) as conn:
        conn.execute(
            "CREATE TABLE contacts (id TEXT PRIMARY KEY, data TEXT NOT NULL,"
            " last_contact_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)"
        )
        conn.execute(
            "INSERT INTO contacts VALUES ('old1', ?, NULL, '2026-01-01T00:00:00+00:00', '2026-01-01T00:00:00+00:00')",
            (ContactCreate(first_name="Old").model_dump_json(),),
        )
        conn.commit()
        assert conn.execute("PRAGMA user_version").fetchone()[0] == 0

    store = Store(path)  # runs migrations
    assert store.get_contact("old1").first_name == "Old"
    with sqlite3.connect(path) as conn:
        assert conn.execute("PRAGMA user_version").fetchone()[0] == 1
        assert conn.execute("PRAGMA journal_mode").fetchone()[0] == "wal"


def test_newer_schema_version_is_rejected(tmp_path):
    path = str(tmp_path / "future.db")
    init_db(path)
    with sqlite3.connect(path) as conn:
        conn.execute("PRAGMA user_version = 99")
    with pytest.raises(sqlite3.DatabaseError, match="newer"):
        Store(path)


def test_corrupt_contact_blob_does_not_break_list(tmp_path):
    store = Store(str(tmp_path / "billet.db"))
    good = store.create_contact(ContactCreate(first_name="Good"))
    with sqlite3.connect(store.path) as conn:
        conn.execute(
            "INSERT INTO contacts VALUES ('bad', '{not json', NULL,"
            " '2026-01-01T00:00:00+00:00', '2026-01-01T00:00:00+00:00')"
        )
        conn.commit()
    assert [c.id for c in store.list_contacts()] == [good.id]
    assert store.get_contact("bad") is None
