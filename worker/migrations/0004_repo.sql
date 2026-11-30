-- The site's content now lives as files (same paths as the old repository:
-- src/content/sources/local/... and public/...), stored in `files` /
-- `file_chunks`. Every save is a commit. The per-document tables are not used.
DROP TABLE IF EXISTS doc_history;
DROP TABLE IF EXISTS docs;

CREATE TABLE commits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  user_name TEXT,
  message TEXT NOT NULL,
  paths TEXT NOT NULL
);

-- Lock password for player positions: stretched in the browser, SHA-256 kept here.
INSERT OR IGNORE INTO meta (key, value) VALUES ('lock_salt', lower(hex(randomblob(16))));
