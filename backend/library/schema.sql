CREATE TABLE IF NOT EXISTS download_usage (
  day TEXT NOT NULL, account TEXT NOT NULL, downloads INTEGER NOT NULL,
  PRIMARY KEY(day, account)
) WITHOUT ROWID;
