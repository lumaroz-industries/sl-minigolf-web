-- Core schema: accounts, sessions, audit log, content documents, files, analytics.

-- Admin accounts. Passwords are stretched in the browser (PBKDF2-SHA256, 600k
-- iterations, per-user salt); the server stores SHA-256 of that result, so a
-- leaked table still needs the slow hash brute-forced.
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'editor')),
  salt TEXT NOT NULL,
  verifier TEXT NOT NULL,
  disabled INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  last_login_at INTEGER
);

-- Login sessions: only the SHA-256 of the cookie token is stored.
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  ip TEXT,
  user_agent TEXT
);
CREATE INDEX sessions_user ON sessions(user_id);

-- Failed login attempts per key (ip or email), for throttling.
CREATE TABLE login_attempts (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  window_start INTEGER NOT NULL
);

-- Who did what, and when.
CREATE TABLE audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  user_id TEXT,
  user_name TEXT,
  action TEXT NOT NULL,
  target TEXT,
  detail TEXT
);
CREATE INDEX audit_at ON audit_log(at);

-- Site content: one JSON document per item (a player, the officials list,
-- the home page...). `version` gives safe concurrent editing: a save must
-- name the version it started from.
CREATE TABLE docs (
  collection TEXT NOT NULL,
  id TEXT NOT NULL,
  data TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL,
  updated_by TEXT,
  PRIMARY KEY (collection, id)
);

-- Every earlier version of a document, for undo.
CREATE TABLE doc_history (
  collection TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL,
  data TEXT,
  saved_at INTEGER NOT NULL,
  saved_by TEXT,
  PRIMARY KEY (collection, id, version)
);

-- Uploaded files (photos, cut-outs). Stored in chunks below D1's row limit and
-- copied into the static site on every build, so visitors never hit the database.
CREATE TABLE files (
  path TEXT PRIMARY KEY,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  chunks INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  created_by TEXT
);
CREATE TABLE file_chunks (
  path TEXT NOT NULL REFERENCES files(path) ON DELETE CASCADE,
  idx INTEGER NOT NULL,
  data BLOB NOT NULL,
  PRIMARY KEY (path, idx)
);

-- Analytics (replaces Upstash). Visitor ids are random per-browser ids.
CREATE TABLE visits (
  day TEXT NOT NULL,          -- YYYY-MM-DD (IST)
  vid TEXT NOT NULL,
  app INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, vid)
);
CREATE TABLE page_views (
  day TEXT NOT NULL,
  path TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, path)
);
CREATE TABLE live (
  vid TEXT PRIMARY KEY,
  seen_at INTEGER NOT NULL,
  app INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE downloads (
  day TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0
);
