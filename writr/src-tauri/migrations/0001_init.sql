-- Canonical user tables
CREATE TABLE IF NOT EXISTS meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS books (
  id         TEXT PRIMARY KEY,
  owner_id   TEXT NOT NULL,
  title      TEXT NOT NULL,
  position   INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pages (
  id                   TEXT PRIMARY KEY,
  owner_id             TEXT NOT NULL,
  book_id              TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  title                TEXT NOT NULL,
  content              TEXT NOT NULL DEFAULT '',
  is_draft             INTEGER NOT NULL DEFAULT 1 CHECK (is_draft IN (0, 1)),
  summary              TEXT NOT NULL DEFAULT '',
  flow_bullets         TEXT NOT NULL DEFAULT '',
  flow_updated_at_word INTEGER NOT NULL DEFAULT 0 CHECK (flow_updated_at_word >= 0),
  position             INTEGER NOT NULL DEFAULT 0,
  created_at           TEXT NOT NULL,
  updated_at           TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS story_docs (
  id           TEXT PRIMARY KEY,
  owner_id     TEXT NOT NULL,
  book_id      TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  doc_type     TEXT NOT NULL,
  kind         TEXT NOT NULL CHECK (kind IN ('canon', 'craft')),
  title        TEXT NOT NULL,
  aliases_json TEXT NOT NULL DEFAULT '[]',
  card         TEXT NOT NULL DEFAULT '',
  content      TEXT NOT NULL DEFAULT '',
  position     INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS library_entries (
  id               TEXT PRIMARY KEY,
  owner_id         TEXT NOT NULL,
  book_id          TEXT REFERENCES books(id) ON DELETE SET NULL,
  title            TEXT NOT NULL,
  category         TEXT NOT NULL,
  kind             TEXT NOT NULL CHECK (kind IN ('canon', 'craft')),
  group_name       TEXT NOT NULL CHECK (group_name IN ('story', 'research', 'critiques', 'tips')),
  excerpt          TEXT NOT NULL DEFAULT '',
  content          TEXT NOT NULL DEFAULT '',
  tags_json        TEXT NOT NULL DEFAULT '[]',
  metadata_json    TEXT NOT NULL DEFAULT '{}',
  assistant_status TEXT NOT NULL DEFAULT 'reading' CHECK (assistant_status IN ('ready', 'reading', 'error')),
  chunk_count      INTEGER NOT NULL DEFAULT 0 CHECK (chunk_count >= 0),
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS agent_settings (
  owner_id       TEXT NOT NULL,
  agent          TEXT NOT NULL,
  model_override TEXT,
  system_prompt  TEXT NOT NULL DEFAULT '',
  temperature    REAL NOT NULL DEFAULT 0.7 CHECK (temperature >= 0.0 AND temperature <= 2.0),
  top_p          REAL NOT NULL DEFAULT 1.0 CHECK (top_p > 0.0 AND top_p <= 1.0),
  max_tokens     INTEGER NOT NULL DEFAULT 1024 CHECK (max_tokens > 0),
  context_chunks INTEGER NOT NULL DEFAULT 4 CHECK (context_chunks >= 0),
  extra_json     TEXT NOT NULL DEFAULT '{}',
  updated_at     TEXT NOT NULL,
  PRIMARY KEY (owner_id, agent)
) WITHOUT ROWID;

-- Derived RAG index tables (rebuildable, never backed up)
CREATE TABLE IF NOT EXISTS rag_chunks (
  rowid         INTEGER PRIMARY KEY,
  id            TEXT NOT NULL UNIQUE,
  owner_id      TEXT NOT NULL,
  source_type   TEXT NOT NULL CHECK (source_type IN ('draft', 'story_doc', 'library')),
  source_id     TEXT NOT NULL,
  book_id       TEXT,
  kind          TEXT NOT NULL CHECK (kind IN ('canon', 'craft')),
  doc_type      TEXT NOT NULL,
  chunk_level   TEXT NOT NULL CHECK (chunk_level IN ('detail', 'summary')),
  cluster_id    INTEGER NOT NULL DEFAULT 0 CHECK (cluster_id >= 0),
  section_index INTEGER NOT NULL DEFAULT 0 CHECK (section_index >= 0),
  section_title TEXT,
  chunk_index   INTEGER NOT NULL CHECK (chunk_index >= 0),
  content       TEXT NOT NULL,
  content_hash  TEXT NOT NULL,
  token_count   INTEGER NOT NULL CHECK (token_count >= 0),
  updated_at    TEXT NOT NULL,
  UNIQUE (owner_id, source_type, source_id, chunk_level, chunk_index)
);

CREATE VIRTUAL TABLE IF NOT EXISTS rag_chunks_fts USING fts5(
  content,
  content='rag_chunks',
  content_rowid='rowid'
);

-- sqlite-vec 0.1.9: cluster_id PARTITION KEY shards vectors per e-means IVF cluster
-- (cluster_id = 0 for exact Gear 1 scan below 10k chunks; 1..K for Gear 2 e-means IVF).
CREATE VIRTUAL TABLE IF NOT EXISTS rag_chunks_vec USING vec0(
  chunk_rowid INTEGER PRIMARY KEY,
  cluster_id  INTEGER PARTITION KEY,
  embedding   FLOAT[768] distance_metric=cosine,
  owner_id    TEXT,
  source_type TEXT,
  book_id     TEXT,
  kind        TEXT,
  doc_type    TEXT,
  chunk_level TEXT
);

CREATE TABLE IF NOT EXISTS rag_centroids (
  owner_id    TEXT NOT NULL,
  cluster_id  INTEGER NOT NULL CHECK (cluster_id > 0),
  embedding   BLOB NOT NULL,
  chunk_count INTEGER NOT NULL DEFAULT 0 CHECK (chunk_count >= 0),
  updated_at  TEXT NOT NULL,
  PRIMARY KEY (owner_id, cluster_id)
);

CREATE TABLE IF NOT EXISTS index_jobs (
  id           TEXT PRIMARY KEY,
  owner_id     TEXT NOT NULL,
  source_type  TEXT NOT NULL CHECK (source_type IN ('draft', 'story_doc', 'library')),
  source_id    TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  status       TEXT NOT NULL CHECK (status IN ('queued', 'running', 'done', 'failed')),
  attempts     INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  last_error   TEXT,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_books_owner_pos            ON books(owner_id, position);
CREATE INDEX IF NOT EXISTS idx_pages_owner_book_pos       ON pages(owner_id, book_id, position);
CREATE INDEX IF NOT EXISTS idx_story_docs_owner_book_kind ON story_docs(owner_id, book_id, kind, doc_type);
CREATE INDEX IF NOT EXISTS idx_library_owner_book_group   ON library_entries(owner_id, book_id, group_name, kind);
CREATE INDEX IF NOT EXISTS idx_rag_chunks_owner_source    ON rag_chunks(owner_id, source_type, source_id);
CREATE INDEX IF NOT EXISTS idx_rag_chunks_owner_scope     ON rag_chunks(owner_id, book_id, kind, chunk_level);
CREATE INDEX IF NOT EXISTS idx_rag_chunks_owner_cluster   ON rag_chunks(owner_id, cluster_id);
CREATE INDEX IF NOT EXISTS idx_index_jobs_active
  ON index_jobs(owner_id, status, created_at)
  WHERE status IN ('queued', 'running');
