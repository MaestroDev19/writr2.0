use rusqlite::{Connection, Result};

/// A single forward-only SQLite schema migration.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Migration {
    pub version: u32,
    pub name: &'static str,
    pub sql: &'static str,
}

/// Unified initial schema (`books`, `pages`, `story_docs`, `library_entries`, `agent_settings`, `rag_chunks*`, `index_jobs`).
pub const INIT_SQL: &str = include_str!("../../migrations/0001_init.sql");

/// Migration 0002: FTS5 sync triggers, temporal `rag_chunks`, `idx_rag_chunks_doc_type`, and versioned `notes`.
pub const FTS_TEMPORAL_NOTES_SQL: &str =
    include_str!("../../migrations/0002_fts_temporal_chunks_notes.sql");

/// Migration 0003: `notes_fts` external-content index and sync triggers.
pub const NOTES_FTS_SQL: &str = include_str!("../../migrations/0003_notes_fts.sql");

/// Ordered list of all schema migrations tracked by `PRAGMA user_version`.
pub const MIGRATIONS: &[Migration] = &[
    Migration {
        version: 1,
        name: "0001_init",
        sql: INIT_SQL,
    },
    Migration {
        version: 2,
        name: "0002_fts_temporal_chunks_notes",
        sql: FTS_TEMPORAL_NOTES_SQL,
    },
    Migration {
        version: 3,
        name: "0003_notes_fts",
        sql: NOTES_FTS_SQL,
    },
];

/// Returns the current SQLite `PRAGMA user_version`.
pub fn current_version(conn: &Connection) -> Result<u32> {
    conn.query_row("PRAGMA user_version", [], |row| row.get(0))
}

/// Applies all migrations whose version exceeds `PRAGMA user_version`.
///
/// Each migration runs inside its own transaction and updates `PRAGMA user_version`
/// atomically on commit.
pub fn apply_migrations(conn: &mut Connection) -> Result<u32> {
    let mut version = current_version(conn)?;

    for migration in MIGRATIONS {
        if migration.version <= version {
            continue;
        }
        let tx = conn.transaction()?;
        tx.execute_batch(migration.sql)?;
        // `PRAGMA user_version` cannot be parameterized; `migration.version` is a static `u32`.
        tx.execute_batch(&format!("PRAGMA user_version = {};", migration.version))?;
        tx.commit()?;
        version = migration.version;
    }

    Ok(version)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::{
        ChunkLevel, ChunkSourceType, KnowledgeKind, Note, NoteKind, NoteSource, RagChunk,
    };

    fn open_test_memory_db() -> Connection {
        let conn = Connection::open_in_memory().expect("in-memory sqlite opens");
        conn.execute_batch("PRAGMA foreign_keys = ON;")
            .expect("foreign_keys enabled");
        conn
    }

    fn object_exists(conn: &Connection, obj_type: &str, name: &str) -> bool {
        let count: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM sqlite_master WHERE type = ?1 AND name = ?2",
                [obj_type, name],
                |row| row.get(0),
            )
            .expect("sqlite_master query succeeds");
        count == 1
    }

    fn fts_match_count(conn: &Connection, query: &str) -> i64 {
        conn.query_row(
            "SELECT COUNT(*) FROM rag_chunks_fts WHERE rag_chunks_fts MATCH ?1",
            [query],
            |row| row.get(0),
        )
        .expect("fts match query succeeds")
    }

    #[test]
    fn applies_migrations_idempotently_and_creates_all_objects() {
        let mut conn = open_test_memory_db();
        assert_eq!(current_version(&conn).expect("initial version"), 0);

        let v_first = apply_migrations(&mut conn).expect("first apply succeeds");
        assert_eq!(v_first, 3);
        assert_eq!(current_version(&conn).expect("updated version"), 3);

        let v_second = apply_migrations(&mut conn).expect("idempotent re-apply succeeds");
        assert_eq!(v_second, 3);

        for table in [
            "meta",
            "books",
            "pages",
            "story_docs",
            "library_entries",
            "agent_settings",
            "rag_chunks",
            "rag_chunks_fts",
            "index_jobs",
            "notes",
            "notes_fts",
        ] {
            assert!(
                object_exists(&conn, "table", table),
                "expected table {table} to exist"
            );
        }

        for trigger in ["rag_chunks_fts_ai", "rag_chunks_fts_ad", "rag_chunks_fts_au"] {
            assert!(
                object_exists(&conn, "trigger", trigger),
                "expected FTS5 trigger {trigger} to exist"
            );
        }
    }

    #[test]
    fn creates_all_required_indexes_and_uses_doc_type_index() {
        let mut conn = open_test_memory_db();
        apply_migrations(&mut conn).expect("migrations apply");

        for index in [
            "idx_books_owner_pos",
            "idx_pages_owner_book_pos",
            "idx_story_docs_owner_book_kind",
            "idx_library_owner_book_group",
            "idx_rag_chunks_owner_source",
            "idx_rag_chunks_owner_scope",
            "idx_rag_chunks_doc_type",
            "idx_rag_chunks_current_slot",
            "idx_index_jobs_active",
            "idx_notes_owner_current",
            "idx_notes_book_id",
            "idx_notes_chunk_id",
        ] {
            assert!(
                object_exists(&conn, "index", index),
                "expected index {index} to exist"
            );
        }

        let plan: String = conn
            .query_row(
                "EXPLAIN QUERY PLAN
                 SELECT id FROM rag_chunks WHERE doc_type = 'character' AND owner_id = 'u1' AND is_current = 1",
                [],
                |row| row.get(3),
            )
            .expect("explain query plan succeeds");
        assert!(
            plan.contains("idx_rag_chunks_doc_type"),
            "expected planner to use idx_rag_chunks_doc_type, got: {plan}"
        );
    }

    #[test]
    fn fts5_sync_triggers_handle_insert_update_and_delete() {
        let mut conn = open_test_memory_db();
        apply_migrations(&mut conn).expect("migrations apply");

        conn.execute(
            "INSERT INTO rag_chunks (
                id, owner_id, source_type, source_id, book_id, kind, doc_type,
                chunk_level, section_index, chunk_index, content, content_hash,
                token_count, valid_from, updated_at
             ) VALUES (
                'c1', 'u1', 'story_doc', 'sd1', 'b1', 'canon', 'character',
                'detail', 0, 0, 'Mara wears an emerald cloak', 'h1',
                6, '2026-12-20T00:00:00Z', '2026-12-20T00:00:00Z'
             )",
            [],
        )
        .expect("chunk insert succeeds");
        assert_eq!(fts_match_count(&conn, "emerald"), 1);

        conn.execute(
            "UPDATE rag_chunks SET content = 'Mara wears a crimson cloak' WHERE id = 'c1'",
            [],
        )
        .expect("chunk update succeeds");
        assert_eq!(fts_match_count(&conn, "emerald"), 0, "old.content removed");
        assert_eq!(fts_match_count(&conn, "crimson"), 1, "new.content indexed");

        conn.execute(
            "INSERT INTO rag_chunks_fts(rag_chunks_fts) VALUES ('integrity-check')",
            [],
        )
        .expect("fts integrity check passes after update");

        conn.execute("DELETE FROM rag_chunks WHERE id = 'c1'", [])
            .expect("chunk delete succeeds");
        assert_eq!(fts_match_count(&conn, "crimson"), 0, "deleted content removed");

        conn.execute(
            "INSERT INTO rag_chunks_fts(rag_chunks_fts) VALUES ('integrity-check')",
            [],
        )
        .expect("fts integrity check passes after delete");
    }

    #[test]
    fn enforces_temporal_chunk_versioning_and_row_mapping() {
        let mut conn = open_test_memory_db();
        apply_migrations(&mut conn).expect("migrations apply");

        conn.execute(
            "INSERT INTO rag_chunks (id, owner_id, source_type, source_id, book_id, kind, doc_type, chunk_level, chunk_index, content, content_hash, token_count, version, is_current, valid_from, superseded_at, updated_at)
             VALUES ('c_v1', 'u1', 'draft', 'p1', 'b1', 'canon', 'manuscript', 'detail', 0, 'First draft opening', 'h1', 4, 1, 1, '2026-12-20T10:00:00Z', NULL, '2026-12-20T10:00:00Z')",
            [],
        )
        .expect("v1 chunk inserts");

        let dup_current = conn.execute(
            "INSERT INTO rag_chunks (id, owner_id, source_type, source_id, kind, doc_type, chunk_level, chunk_index, content, content_hash, token_count, version, is_current, valid_from, updated_at)
             VALUES ('c_dup', 'u1', 'draft', 'p1', 'canon', 'manuscript', 'detail', 0, 'Duplicate active slot', 'h2', 4, 2, 1, '2026-12-20T11:00:00Z', '2026-12-20T11:00:00Z')",
            [],
        );
        assert!(dup_current.is_err(), "two current chunks in same slot must fail");

        conn.execute(
            "UPDATE rag_chunks SET is_current = 0, superseded_at = '2026-12-20T11:00:00Z', updated_at = '2026-12-20T11:00:00Z' WHERE id = 'c_v1'",
            [],
        )
        .expect("superseding v1 succeeds");

        conn.execute(
            "INSERT INTO rag_chunks (id, owner_id, source_type, source_id, book_id, kind, doc_type, chunk_level, chunk_index, content, content_hash, token_count, version, is_current, valid_from, superseded_at, updated_at)
             VALUES ('c_v2', 'u1', 'draft', 'p1', 'b1', 'canon', 'manuscript', 'detail', 0, 'Revised opening line', 'h3', 4, 2, 1, '2026-12-20T11:00:00Z', NULL, '2026-12-20T11:00:00Z')",
            [],
        )
        .expect("v2 active chunk inserts after v1 superseded");

        let parsed = conn
            .query_row("SELECT * FROM rag_chunks WHERE id = 'c_v2'", [], RagChunk::from_row)
            .expect("RagChunk::from_row parses active v2 chunk");
        assert_eq!(parsed.source_type, ChunkSourceType::Draft);
        assert_eq!(parsed.kind, KnowledgeKind::Canon);
        assert_eq!(parsed.chunk_level, ChunkLevel::Detail);
        assert_eq!(parsed.version, 2);
        assert!(parsed.is_current);
        assert_eq!(parsed.superseded_at, None);
    }

    #[test]
    fn upgrades_populated_v1_database_and_rebuilds_fts() {
        let mut conn = open_test_memory_db();
        conn.execute_batch(INIT_SQL).expect("v1 schema applies");
        conn.execute_batch("PRAGMA user_version = 1;")
            .expect("set user_version = 1");

        conn.execute(
            "INSERT INTO rag_chunks (
                id, owner_id, source_type, source_id, kind, doc_type,
                chunk_level, chunk_index, content, content_hash, token_count, updated_at
             ) VALUES (
                'legacy_c1', 'u1', 'library', 'l1', 'craft', 'style_guide',
                'summary', 0, 'Prefer active verbs over adverbs', 'hl1', 5, '2026-12-01T00:00:00Z'
             )",
            [],
        )
        .expect("v1 row inserts");

        let version = apply_migrations(&mut conn).expect("upgrade 1 -> 3 succeeds");
        assert_eq!(version, 3);
        assert_eq!(fts_match_count(&conn, "adverbs"), 1, "v1 row indexed in FTS5");

        let migrated = conn
            .query_row(
                "SELECT * FROM rag_chunks WHERE id = 'legacy_c1'",
                [],
                RagChunk::from_row,
            )
            .expect("migrated row parses");
        assert_eq!(migrated.version, 1);
        assert!(migrated.is_current);
        assert_eq!(migrated.valid_from, "2026-12-01T00:00:00Z");
        assert_eq!(migrated.superseded_at, None);
    }

    #[test]
    fn enforces_notes_chunk_pointer_versioning_and_foreign_keys() {
        let mut conn = open_test_memory_db();
        apply_migrations(&mut conn).expect("migrations apply");

        conn.execute(
            "INSERT INTO books (id, owner_id, title, created_at, updated_at) VALUES ('b1', 'u1', 'Book 1', '2026-12-20T00:00:00Z', '2026-12-20T00:00:00Z')",
            [],
        )
        .expect("book inserts");

        conn.execute(
            "INSERT INTO rag_chunks (id, owner_id, source_type, source_id, book_id, kind, doc_type, chunk_level, chunk_index, content, content_hash, token_count, updated_at)
             VALUES ('c1', 'u1', 'story_doc', 'sd1', 'b1', 'canon', 'character', 'detail', 0, 'Kael carries an iron compass', 'hc1', 5, '2026-12-20T00:00:00Z')",
            [],
        )
        .expect("chunk inserts");

        conn.execute(
            "INSERT INTO notes (id, owner_id, book_id, chunk_id, kind, source, content, version, is_current, valid_from, created_at, updated_at)
             VALUES ('n1', 'u1', 'b1', 'c1', 'canon_fact', 'user_confirmed', 'Kael never parts with his iron compass.', 1, 1, '2026-12-20T00:00:00Z', '2026-12-20T00:00:00Z', '2026-12-20T00:00:00Z')",
            [],
        )
        .expect("note with chunk_id inserts");

        let note = conn
            .query_row("SELECT * FROM notes WHERE id = 'n1'", [], Note::from_row)
            .expect("Note::from_row parses");
        assert_eq!(note.chunk_id.as_deref(), Some("c1"));
        assert_eq!(note.kind, NoteKind::CanonFact);
        assert_eq!(note.source, NoteSource::UserConfirmed);
        assert_eq!(note.version, 1);
        assert!(note.is_current);

        conn.execute("DELETE FROM rag_chunks WHERE id = 'c1'", [])
            .expect("deleting chunk sets note.chunk_id to NULL");
        let after_chunk_del = conn
            .query_row("SELECT * FROM notes WHERE id = 'n1'", [], Note::from_row)
            .expect("note survives chunk deletion");
        assert_eq!(after_chunk_del.chunk_id, None);

        conn.execute("DELETE FROM books WHERE id = 'b1'", [])
            .expect("deleting book cascades to book-scoped notes");
        let remaining_notes: i64 = conn
            .query_row("SELECT COUNT(*) FROM notes WHERE id = 'n1'", [], |r| r.get(0))
            .expect("count notes");
        assert_eq!(remaining_notes, 0);
    }

    #[test]
    fn enforces_check_and_foreign_key_constraints() {
        let mut conn = open_test_memory_db();
        apply_migrations(&mut conn).expect("migrations apply");

        let bad_temporal = conn.execute(
            "INSERT INTO rag_chunks (
                id, owner_id, source_type, source_id, kind, doc_type,
                chunk_level, chunk_index, content, content_hash, token_count,
                is_current, superseded_at, updated_at
             ) VALUES (
                'bad1', 'u1', 'draft', 'p1', 'canon', 'manuscript',
                'detail', 0, 'Bad temporal state', 'h1', 3,
                1, '2026-12-20T00:00:00Z', '2026-12-20T00:00:00Z'
             )",
            [],
        );
        assert!(bad_temporal.is_err(), "is_current=1 with superseded_at must fail");

        let bad_note_chunk = conn.execute(
            "INSERT INTO notes (id, owner_id, chunk_id, content, created_at, updated_at)
             VALUES ('n_bad', 'u1', 'missing_chunk', 'Orphan pointer', '2026-12-20T00:00:00Z', '2026-12-20T00:00:00Z')",
            [],
        );
        assert!(bad_note_chunk.is_err(), "dangling chunk_id FK must fail");

        let bad_note_version = conn.execute(
            "INSERT INTO notes (id, owner_id, content, version, created_at, updated_at)
             VALUES ('n_v0', 'u1', 'Zero version', 0, '2026-12-20T00:00:00Z', '2026-12-20T00:00:00Z')",
            [],
        );
        assert!(bad_note_version.is_err(), "version < 1 must fail");
    }
}
