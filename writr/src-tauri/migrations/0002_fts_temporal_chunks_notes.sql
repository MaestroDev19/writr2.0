-- Migration 0002:
-- 1. Rebuild rag_chunks with SCD Type 2 temporal versioning (version, is_current, valid_from, superseded_at)
-- 2. Add three FTS5 external-content sync triggers (AFTER INSERT, AFTER DELETE, AFTER UPDATE with 'delete' + old.content)
-- 3. Add doc_type index and current-slot partial unique index on rag_chunks
-- 4. Add versioned notes table with chunk_id provenance pointer

CREATE TABLE rag_chunks_new (
  rowid         INTEGER PRIMARY KEY,
  id            TEXT NOT NULL UNIQUE,
  owner_id      TEXT NOT NULL,
  source_type   TEXT NOT NULL CHECK (source_type IN ('draft', 'story_doc', 'library')),
  source_id     TEXT NOT NULL,
  book_id       TEXT,
  kind          TEXT NOT NULL CHECK (kind IN ('canon', 'craft')),
  doc_type      TEXT NOT NULL,
  chunk_level   TEXT NOT NULL CHECK (chunk_level IN ('detail', 'summary')),
  section_index INTEGER NOT NULL DEFAULT 0 CHECK (section_index >= 0),
  section_title TEXT,
  chunk_index   INTEGER NOT NULL CHECK (chunk_index >= 0),
  content       TEXT NOT NULL,
  content_hash  TEXT NOT NULL,
  token_count   INTEGER NOT NULL CHECK (token_count >= 0),
  version       INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  is_current    INTEGER NOT NULL DEFAULT 1 CHECK (is_current IN (0, 1)),
  valid_from    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  superseded_at TEXT,
  updated_at    TEXT NOT NULL,
  UNIQUE (owner_id, source_type, source_id, chunk_level, chunk_index, version),
  CHECK ((is_current = 1 AND superseded_at IS NULL) OR (is_current = 0 AND superseded_at IS NOT NULL))
);

INSERT INTO rag_chunks_new (
  rowid,
  id,
  owner_id,
  source_type,
  source_id,
  book_id,
  kind,
  doc_type,
  chunk_level,
  section_index,
  section_title,
  chunk_index,
  content,
  content_hash,
  token_count,
  version,
  is_current,
  valid_from,
  superseded_at,
  updated_at
)
SELECT
  rowid,
  id,
  owner_id,
  source_type,
  source_id,
  book_id,
  kind,
  doc_type,
  chunk_level,
  section_index,
  section_title,
  chunk_index,
  content,
  content_hash,
  token_count,
  1,
  1,
  updated_at,
  NULL,
  updated_at
FROM rag_chunks;

DROP TABLE rag_chunks;
ALTER TABLE rag_chunks_new RENAME TO rag_chunks;

-- Recreate rag_chunks indexes + add doc_type index and current-version slot uniqueness
CREATE INDEX IF NOT EXISTS idx_rag_chunks_owner_source
  ON rag_chunks(owner_id, source_type, source_id, is_current);

CREATE INDEX IF NOT EXISTS idx_rag_chunks_owner_scope
  ON rag_chunks(owner_id, book_id, kind, chunk_level, is_current);

CREATE INDEX IF NOT EXISTS idx_rag_chunks_doc_type
  ON rag_chunks(doc_type, owner_id, is_current);

CREATE UNIQUE INDEX IF NOT EXISTS idx_rag_chunks_current_slot
  ON rag_chunks(owner_id, source_type, source_id, chunk_level, chunk_index)
  WHERE is_current = 1;

-- FTS5 external-content sync triggers on rag_chunks -> rag_chunks_fts
CREATE TRIGGER IF NOT EXISTS rag_chunks_fts_ai
AFTER INSERT ON rag_chunks
BEGIN
  INSERT INTO rag_chunks_fts(rowid, content)
  VALUES (new.rowid, new.content);
END;

CREATE TRIGGER IF NOT EXISTS rag_chunks_fts_ad
AFTER DELETE ON rag_chunks
BEGIN
  INSERT INTO rag_chunks_fts(rag_chunks_fts, rowid, content)
  VALUES ('delete', old.rowid, old.content);
END;

CREATE TRIGGER IF NOT EXISTS rag_chunks_fts_au
AFTER UPDATE ON rag_chunks
BEGIN
  INSERT INTO rag_chunks_fts(rag_chunks_fts, rowid, content)
  VALUES ('delete', old.rowid, old.content);
  INSERT INTO rag_chunks_fts(rowid, content)
  VALUES (new.rowid, new.content);
END;

-- Rebuild FTS5 index so any rows migrated from 0001_init are indexed immediately
INSERT INTO rag_chunks_fts(rag_chunks_fts) VALUES ('rebuild');

-- Canonical versioned notes table with optional rag_chunks provenance pointer
CREATE TABLE IF NOT EXISTS notes (
  id            TEXT PRIMARY KEY,
  owner_id      TEXT NOT NULL,
  book_id       TEXT REFERENCES books(id) ON DELETE CASCADE,
  chunk_id      TEXT REFERENCES rag_chunks(id) ON DELETE SET NULL,
  kind          TEXT NOT NULL DEFAULT 'note' CHECK (kind IN ('style_pref', 'canon_fact', 'project_fact', 'research_fact', 'note')),
  source        TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('user_stated', 'user_confirmed', 'manual', 'extracted')),
  content       TEXT NOT NULL,
  version       INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  is_current    INTEGER NOT NULL DEFAULT 1 CHECK (is_current IN (0, 1)),
  valid_from    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  superseded_at TEXT,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL,
  CHECK ((is_current = 1 AND superseded_at IS NULL) OR (is_current = 0 AND superseded_at IS NOT NULL))
);

-- Indexes covering foreign keys (books, rag_chunks) and common filter/sort paths
CREATE INDEX IF NOT EXISTS idx_notes_owner_current
  ON notes(owner_id, is_current, kind, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_notes_book_id
  ON notes(book_id, is_current);

CREATE INDEX IF NOT EXISTS idx_notes_chunk_id
  ON notes(chunk_id, is_current);
