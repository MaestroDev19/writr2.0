use rusqlite::{OptionalExtension, params};
use serde::{Deserialize, Serialize};

use crate::db::{ChunkSourceType, DbPool, DbPoolError, Note, NoteKind, NoteSource};

/// Input for creating a version-1 current note.
///
/// # Preconditions
/// `id`, `owner_id`, `content`, `timestamp` non-empty after trim.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct NewNoteInput {
    pub id: String,
    pub owner_id: String,
    pub book_id: Option<String>,
    pub chunk_id: Option<String>,
    pub kind: NoteKind,
    pub source: NoteSource,
    pub content: String,
    pub timestamp: String,
}

/// Creates a note. `chunk_id` pins the exact chunk version the note was derived from.
///
/// # Postconditions
/// Row has `version = 1`, `is_current = true`, `superseded_at = None`; `notes_fts_ai` indexes it.
pub fn create_note(pool: &DbPool, input: &NewNoteInput) -> Result<Note, DbPoolError> {
    if input.id.trim().is_empty()
        || input.owner_id.trim().is_empty()
        || input.content.trim().is_empty()
        || input.timestamp.trim().is_empty()
    {
        return Err(DbPoolError::InvalidConfig(
            "note id, owner_id, content, and timestamp must be non-empty",
        ));
    }

    pool.with_tx(|tx| {
        tx.execute(
            "INSERT INTO notes (
                id, owner_id, book_id, chunk_id, kind, source, content,
                version, is_current, valid_from, superseded_at, created_at, updated_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 1, 1, ?8, NULL, ?8, ?8)",
            params![
                input.id,
                input.owner_id,
                input.book_id,
                input.chunk_id,
                input.kind.as_str(),
                input.source.as_str(),
                input.content,
                input.timestamp,
            ],
        )?;
        tx.query_row(
            "SELECT * FROM notes WHERE id = ?1",
            [&input.id],
            Note::from_row,
        )
    })
}

/// Fetches a note by id, `None` when absent.
pub fn get_note(pool: &DbPool, note_id: &str) -> Result<Option<Note>, DbPoolError> {
    pool.with_conn(|conn| {
        conn.query_row("SELECT * FROM notes WHERE id = ?1", [note_id], Note::from_row)
            .optional()
    })
}

/// Marks every current note derived from `chunk_id` as superseded at `timestamp`.
///
/// # Postconditions
/// No row with `chunk_id` remains `is_current = 1`. Returns the number of notes changed.
pub fn mark_notes_stale_for_chunk(
    pool: &DbPool,
    chunk_id: &str,
    timestamp: &str,
) -> Result<usize, DbPoolError> {
    pool.with_conn(|conn| {
        conn.execute(
            "UPDATE notes
             SET is_current = 0, superseded_at = ?2, updated_at = ?2
             WHERE chunk_id = ?1 AND is_current = 1",
            params![chunk_id, timestamp],
        )
    })
}

/// All current notes whose source chunk belongs to `(owner_id, source_type, source_id)`.
pub fn current_notes_for_source(
    pool: &DbPool,
    owner_id: &str,
    source_type: ChunkSourceType,
    source_id: &str,
) -> Result<Vec<Note>, DbPoolError> {
    pool.with_conn(|conn| {
        let mut stmt = conn.prepare_cached(
            "SELECT n.*
             FROM notes n
             JOIN rag_chunks c ON c.id = n.chunk_id
             WHERE n.owner_id = ?1
               AND c.source_type = ?2
               AND c.source_id = ?3
               AND n.is_current = 1
             ORDER BY n.created_at, n.id",
        )?;
        let rows = stmt.query_map(
            params![owner_id, source_type.as_str(), source_id],
            Note::from_row,
        )?;
        rows.collect()
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::DbPoolConfig;
    use crate::retrieval::chunks::insert_chunk_typed;
    use crate::retrieval::test_support::sample_chunk;

    fn note_input(id: &str, chunk_id: &str, content: &str) -> NewNoteInput {
        NewNoteInput {
            id: id.to_owned(),
            owner_id: "u1".to_owned(),
            book_id: None,
            chunk_id: Some(chunk_id.to_owned()),
            kind: NoteKind::CanonFact,
            source: NoteSource::Extracted,
            content: content.to_owned(),
            timestamp: "2026-12-21T01:00:00Z".to_owned(),
        }
    }

    fn pool_with_chunk(name: &str) -> DbPool {
        let pool = DbPool::open_in_memory_shared(name, DbPoolConfig::default()).expect("pool");
        insert_chunk_typed(&pool, &sample_chunk("c1", "src-1", 0, "chapter text"))
            .expect("chunk inserts");
        pool
    }

    #[test]
    fn creating_a_note_links_to_its_source_chunk() {
        let pool = pool_with_chunk("n_link");
        let note = create_note(&pool, &note_input("n1", "c1", "protagonist learns the truth"))
            .expect("note created");
        assert_eq!(note.chunk_id.as_deref(), Some("c1"));
        assert_eq!(note.version, 1);
        assert!(note.is_current);

        let fts_hits: i64 = pool
            .with_conn(|c| {
                c.query_row(
                    "SELECT COUNT(*) FROM notes_fts WHERE notes_fts MATCH 'truth'",
                    [],
                    |r| r.get(0),
                )
            })
            .expect("notes_fts query");
        assert_eq!(fts_hits, 1, "notes_fts_ai must index the new note");
    }

    #[test]
    fn marking_chunk_stale_flags_only_its_notes_with_superseded_at() {
        let pool = pool_with_chunk("n_stale");
        insert_chunk_typed(&pool, &sample_chunk("c2", "src-1", 1, "other text")).expect("c2");
        create_note(&pool, &note_input("n1", "c1", "about c1")).expect("n1");
        create_note(&pool, &note_input("n2", "c2", "about c2")).expect("n2");

        let changed = mark_notes_stale_for_chunk(&pool, "c1", "2026-12-21T02:00:00Z")
            .expect("mark stale");
        assert_eq!(changed, 1);

        let n1 = get_note(&pool, "n1").expect("get").expect("exists");
        assert!(!n1.is_current);
        assert_eq!(n1.superseded_at.as_deref(), Some("2026-12-21T02:00:00Z"));
        let n2 = get_note(&pool, "n2").expect("get").expect("exists");
        assert!(n2.is_current, "notes of other chunks stay current");
    }

    #[test]
    fn current_notes_for_source_excludes_stale_entries() {
        let pool = pool_with_chunk("n_current");
        insert_chunk_typed(&pool, &sample_chunk("c2", "src-1", 1, "fresh text")).expect("c2");
        create_note(&pool, &note_input("n1", "c1", "stale point")).expect("n1");
        mark_notes_stale_for_chunk(&pool, "c1", "2026-12-21T02:00:00Z").expect("stale");
        create_note(&pool, &note_input("n2", "c2", "fresh point")).expect("n2");

        let current =
            current_notes_for_source(&pool, "u1", ChunkSourceType::Draft, "src-1").expect("query");
        assert_eq!(current.len(), 1);
        assert_eq!(current[0].content, "fresh point");
    }

    #[test]
    fn create_note_rejects_blank_content() {
        let pool = pool_with_chunk("n_blank");
        let result = create_note(&pool, &note_input("n1", "c1", "   "));
        assert!(matches!(result, Err(DbPoolError::InvalidConfig(_))));
    }
}
