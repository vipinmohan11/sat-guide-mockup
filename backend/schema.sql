CREATE TABLE IF NOT EXISTS links (
 reader TEXT PRIMARY KEY, writer TEXT UNIQUE, code TEXT UNIQUE,
 expires INTEGER NOT NULL, updated INTEGER, progress TEXT
);
CREATE INDEX IF NOT EXISTS links_expiry ON links(expires);
CREATE TABLE IF NOT EXISTS limits (
 bucket TEXT PRIMARY KEY, until INTEGER NOT NULL, attempts INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS limits_expiry ON limits(until);
