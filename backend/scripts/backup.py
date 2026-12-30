"""Take a consistent snapshot of the billet database.

Run from the backend directory, e.g.:

    python -m scripts.backup [--db PATH] [--keep N]

Writes `<db dir>/backups/billet-<timestamp>.db` via the SQLite online
backup API (safe while the server is running) and keeps the newest N
snapshots. Schedule it with cron or a systemd timer — see docs/ARCHITECTURE.md.
"""
from __future__ import annotations

import argparse
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.store import Store, default_db_path  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", default=None, help="source database (default: BILLET_DB_PATH or XDG default)")
    parser.add_argument("--keep", type=int, default=10, help="snapshots to retain (default: 10; <=0 keeps all)")
    args = parser.parse_args()

    store = Store(args.db or default_db_path())
    print(f"backed up {store.path} -> {store.create_backup(keep=args.keep)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
