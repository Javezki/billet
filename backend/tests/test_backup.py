"""Backup/restore round-trips: snapshots must be usable, not just present."""
import sqlite3
from datetime import datetime, timezone

from app.models import ContactCreate, InteractionCreate
from app.store import Store


def _seed(store):
    contact = store.create_contact(ContactCreate(first_name="Maya", last_name="Chen"))
    store.add_interaction(
        contact.id,
        InteractionCreate(occurred_at=datetime(2026, 12, 20, tzinfo=timezone.utc), channel="in_person", summary="coffee"),
    )
    return contact


def test_backup_restore_round_trip(tmp_path):
    store = Store(str(tmp_path / "billet.db"))
    contact = _seed(store)
    snapshot = store.backup(tmp_path / "snap.db")

    # Wipe the live database, then restore from the snapshot.
    with sqlite3.connect(store.path) as conn:
        conn.execute("DELETE FROM contacts")
    assert store.list_contacts() == []

    restored = Store(snapshot)
    assert [c.id for c in restored.list_contacts()] == [contact.id]
    assert len(restored.list_interactions(contact.id)) == 1


def test_create_backup_prunes_to_keep_and_leaves_no_tmp(tmp_path):
    store = Store(str(tmp_path / "billet.db"))
    _seed(store)
    for _ in range(3):
        store.create_backup(keep=2)
    backups = sorted((tmp_path / "backups").glob("*.db"))
    assert len(backups) == 2
    # No leftover temp files or orphaned WAL sidecars from the backup itself.
    assert sorted(p.name for p in (tmp_path / "backups").iterdir()) == sorted(
        p.name for p in backups
    )
    # The surviving snapshots are real, readable databases.
    assert Store(str(backups[-1])).list_contacts()


def test_create_backup_keep_zero_disables_pruning(tmp_path):
    store = Store(str(tmp_path / "billet.db"))
    for _ in range(2):
        store.create_backup(keep=0)
    assert len(list((tmp_path / "backups").glob("*.db"))) == 2


def test_backup_creates_destination_parent_dirs(tmp_path):
    store = Store(str(tmp_path / "billet.db"))
    dest = tmp_path / "elsewhere" / "deep" / "snap.db"
    assert store.backup(dest) == str(dest)
    assert dest.is_file()
