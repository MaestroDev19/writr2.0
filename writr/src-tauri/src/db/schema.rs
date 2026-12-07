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

/// Ordered list of all schema migrations tracked by `PRAGMA user_version`.
pub const MIGRATIONS: &[Migration] = &[Migration {
    version: 1,
    name: "0001_init",
    sql: INIT_SQL,
}];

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
    use std::sync::Once;

    static REGISTER_VEC: Once = Once::new();

    #[allow(unsafe_code)]
    fn register_sqlite_vec_for_tests() {
        REGISTER_VEC.call_once(|| {
            // SAFETY: `sqlite_vec::sqlite3_vec_init` is the C entry point exported by
            // `sqlite-vec` matching SQLite's auto-extension function pointer signature.
            // `Once` guarantees single registration across all test threads.
            unsafe {
                rusqlite::ffi::sqlite3_auto_extension(Some(std::mem::transmute::<
                    *const (),
                    unsafe extern "C" fn(
                        *mut rusqlite::ffi::sqlite3,
                        *mut *mut std::ffi::c_char,
                        *const rusqlite::ffi::sqlite3_api_routines,
                    ) -> std::ffi::c_int,
                >(
                    sqlite_vec::sqlite3_vec_init as *const (),
                )));
            }
        });
    }

    fn open_test_memory_db() -> Connection {
        register_sqlite_vec_for_tests();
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

    #[test]
    fn applies_migration_idempotently_and_creates_all_tables() {
        let mut conn = open_test_memory_db();
        assert_eq!(current_version(&conn).expect("initial version"), 0);

        let v1 = apply_migrations(&mut conn).expect("first apply succeeds");
        assert_eq!(v1, 1);
        assert_eq!(current_version(&conn).expect("updated version"), 1);

        let v2 = apply_migrations(&mut conn).expect("idempotent re-apply succeeds");
        assert_eq!(v2, 1);

        for table in [
            "meta",
            "books",
            "pages",
            "story_docs",
            "library_entries",
            "agent_settings",
            "rag_chunks",
            "rag_chunks_fts",
            "rag_chunks_vec",
            "rag_centroids",
            "index_jobs",
        ] {
            assert!(
                object_exists(&conn, "table", table),
                "expected table {table} to exist"
            );
        }
    }

    #[test]
    fn creates_all_required_indexes() {
        let mut conn = open_test_memory_db();
        apply_migrations(&mut conn).expect("migrations apply");

        for index in [
            "idx_books_owner_pos",
            "idx_pages_owner_book_pos",
            "idx_story_docs_owner_book_kind",
            "idx_library_owner_book_group",
            "idx_rag_chunks_owner_source",
            "idx_rag_chunks_owner_scope",
            "idx_rag_chunks_owner_cluster",
            "idx_index_jobs_active",
        ] {
            assert!(
                object_exists(&conn, "index", index),
                "expected index {index} to exist"
            );
        }
    }

    #[test]
    fn enforces_foreign_keys_and_cascades() {
        let mut conn = open_test_memory_db();
        apply_migrations(&mut conn).expect("migrations apply");

        conn.execute(
            "INSERT INTO books (id, owner_id, title, created_at, updated_at)
             VALUES ('b1', 'u1', 'Book 1', '2026-12-05T00:00:00Z', '2026-12-05T00:00:00Z')",
            [],
        )
        .expect("book inserts");

        conn.execute(
            "INSERT INTO pages (id, owner_id, book_id, title, created_at, updated_at)
             VALUES ('p1', 'u1', 'b1', 'Ch 1', '2026-12-05T00:00:00Z', '2026-12-05T00:00:00Z')",
            [],
        )
        .expect("page inserts");

        conn.execute(
            "INSERT INTO library_entries (id, owner_id, book_id, title, category, kind, group_name, created_at, updated_at)
             VALUES ('l1', 'u1', 'b1', 'Note', 'lore', 'canon', 'story', '2026-12-05T00:00:00Z', '2026-12-05T00:00:00Z')",
            [],
        )
        .expect("library entry inserts");

        conn.execute("DELETE FROM books WHERE id = 'b1'", [])
            .expect("book deletes");

        let page_count: i64 = conn
            .query_row("SELECT COUNT(*) FROM pages WHERE id = 'p1'", [], |r| r.get(0))
            .expect("count pages");
        assert_eq!(page_count, 0, "deleting book must cascade delete pages");

        let lib_book_id: Option<String> = conn
            .query_row(
                "SELECT book_id FROM library_entries WHERE id = 'l1'",
                [],
                |r| r.get(0),
            )
            .expect("select library book_id");
        assert_eq!(lib_book_id, None, "deleting book must SET NULL on library");
    }

    #[test]
    fn enforces_check_and_unique_constraints() {
        let mut conn = open_test_memory_db();
        apply_migrations(&mut conn).expect("migrations apply");

        let bad_kind = conn.execute(
            "INSERT INTO library_entries (id, owner_id, title, category, kind, group_name, created_at, updated_at)
             VALUES ('l1', 'u1', 'Note', 'lore', 'invalid', 'story', '2026-12-05T00:00:00Z', '2026-12-05T00:00:00Z')",
            [],
        );
        assert!(bad_kind.is_err(), "invalid kind must be rejected");

        let bad_temp = conn.execute(
            "INSERT INTO agent_settings (owner_id, agent, temperature, updated_at)
             VALUES ('u1', 'writer', 5.0, '2026-12-05T00:00:00Z')",
            [],
        );
        assert!(bad_temp.is_err(), "out-of-range temperature must be rejected");

        let bad_source = conn.execute(
            "INSERT INTO index_jobs (id, owner_id, source_type, source_id, content_hash, status, created_at, updated_at)
             VALUES ('j1', 'u1', 'unknown', 'p1', 'abc', 'queued', '2026-12-05T00:00:00Z', '2026-12-05T00:00:00Z')",
            [],
        );
        assert!(bad_source.is_err(), "invalid source_type must be rejected");

        let bad_centroid = conn.execute(
            "INSERT INTO rag_centroids (owner_id, cluster_id, embedding, updated_at)
             VALUES ('u1', 0, X'00', '2026-12-05T00:00:00Z')",
            [],
        );
        assert!(
            bad_centroid.is_err(),
            "cluster_id = 0 must be rejected in rag_centroids"
        );
    }

    #[test]
    fn vec0_partition_key_accepts_insert_and_filtered_match() {
        let mut conn = open_test_memory_db();
        apply_migrations(&mut conn).expect("migrations apply");

        let mut raw_vec = Vec::with_capacity(768 * 4);
        for i in 0..768usize {
            let val: f32 = if i == 0 { 1.0 } else { 0.0 };
            raw_vec.extend_from_slice(&val.to_le_bytes());
        }

        conn.execute(
            "INSERT INTO rag_chunks_vec
             (chunk_rowid, cluster_id, embedding, owner_id, source_type, book_id, kind, doc_type, chunk_level)
             VALUES (1, 0, ?1, 'u1', 'draft', 'b1', 'canon', 'manuscript', 'detail')",
            [raw_vec.as_slice()],
        )
        .expect("vec0 partition insert succeeds");

        let hit: i64 = conn
            .query_row(
                "SELECT chunk_rowid FROM rag_chunks_vec
                 WHERE embedding MATCH ?1 AND cluster_id = 0 AND owner_id = 'u1' AND k = 1",
                [raw_vec.as_slice()],
                |row| row.get(0),
            )
            .expect("vec0 partition match succeeds");
        assert_eq!(hit, 1);
    }
}
