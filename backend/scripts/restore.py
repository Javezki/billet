"""Restore a billet backup over the live database.

    python -m scripts.restore <snapshot.db> [--db PATH] [--force]

The current database is snapshotted first (in `<db dir>/backups/`), so a
restore is itself reversible. The server must be stopped, or at minimum not
writing, while the swap happens — WAL files are removed alongside the
database so a stale -wal/-shm can't shadow the restored copy.
"""
from __future__ import annotations

import argparse
import os
import shutil
import sys
from pathlib import Path

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.store import Store, default_db_path, init_db  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshot", help="backup file to restore from")
    parser.add_argument("--db", default=None, help="target database (default: BILLET_DB_PATH or XDG default)")
    parser.add_argument("--force", action="store_true", help="skip the confirmation prompt")
    args = parser.parse_args()

    snapshot = Path(args.snapshot)
    if not snapshot.is_file():
        parser.error(f"snapshot not found: {snapshot}")

    target = Path(args.db or default_db_path())
    if target.exists():
        pre_restore = Store(str(target)).create_backup()
        print(f"safety snapshot of current database: {pre_restore}")
        if not args.force:
            if input(f"Replace {target} with {snapshot}? [y/N] ").strip().lower() != "y":
                print("aborted; current database untouched")
                return 1

    for suffix in ("", "-wal", "-shm"):
        Path(str(target) + suffix).unlink(missing_ok=True)
    shutil.copyfile(snapshot, target)
    init_db(str(target))  # migrate forward if the snapshot predates the code
    print(f"restored {snapshot} -> {target}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
