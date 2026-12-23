CREATE TABLE IF NOT EXISTS backup_runs (
  backup_date TEXT PRIMARY KEY,
  captured_at INTEGER NOT NULL,
  snapshots TEXT NOT NULL
);
