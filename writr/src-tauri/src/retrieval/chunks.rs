use rusqlite::params;
use serde::{Deserialize, Serialize};

use crate::db::{
    ChunkLevel, ChunkSourceType, DbPool, DbPoolError, KnowledgeKind, RagChunk,
};

/// Input payload for inserting a single typed chunk into `rag_chunks`.
///
/// # Preconditions
/// - `id`, `owner_id`, `source_id`, `doc_type`, `content_hash`, and `timestamp` are non-empty.
/// - `section_index >= 0`, `chunk_index >= 0`, `token_count >= 0`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewChunkInput {
    pub id: String,
    pub owner_id: String,
    pub source_type: ChunkSourceType,
    pub source_id: String,
    pub book_id: Option<String>,
    pub kind: KnowledgeKind,
    pub doc_type: String,
    pub chunk_level: ChunkLevel,
    pub section_index: i64,
    pub section_title: Option<String>,
    pub chunk_index: i64,
    pub content: String,
    pub content_hash: String,
    pub token_count: i64,
    pub timestamp: String,
}

/// Parameters for lexical FTS5 search over active (`is_current = 1`) chunks.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FtsChunkQuery {
    pub owner_id: String,
    pub fts_query: String,
    pub book_id: Option<String>,
    pub doc_type: Option<String>,
    pub limit: usize,
}

fn validate_chunk_input(input: &NewChunkInput) -> Result<(), DbPoolError> {
    if input.id.trim().is_empty()
        || input.owner_id.trim().is_empty()
        || input.source_id.trim().is_empty()
        || input.doc_type.trim().is_empty()
        || input.content_hash.trim().is_empty()
        || input.timestamp.trim().is_empty()
    {
        return Err(DbPoolError::InvalidConfig(
            "chunk id, owner_id, source_id, doc_type, content_hash, and timestamp must be non-empty",
        ));
    }
    if input.section_index < 0 || input.chunk_index < 0 || input.token_count < 0 {
        return Err(DbPoolError::InvalidConfig(
            "section_index, chunk_index, and token_count must be non-negative",
        ));
    }
    Ok(())
}

/// Inserts a version-1 active (`is_current = 1`) chunk with an explicit `doc_type`.
///
/// # Postconditions
/// - Persists row in `rag_chunks` with `version = 1`, `is_current = true`, `superseded_at = None`.
/// - `rag_chunks_fts_ai` trigger indexes `content` in `rag_chunks_fts` under matching `rowid`.
pub fn insert_chunk_typed(pool: &DbPool, input: &NewChunkInput) -> Result<RagChunk, DbPoolError> {
    validate_chunk_input(input)?;

    pool.with_tx(|tx| {
        {
            let mut stmt = tx.prepare_cached(
                "INSERT INTO rag_chunks (
                    id, owner_id, source_type, source_id, book_id, kind, doc_type,
                    chunk_level, section_index, section_title, chunk_index, content,
                    content_hash, token_count, version, is_current, valid_from, superseded_at, updated_at
                 ) VALUES (
                    ?1, ?2, ?3, ?4, ?5, ?6, ?7,
                    ?8, ?9, ?10, ?11, ?12,
                    ?13, ?14, 1, 1, ?15, NULL, ?15
                 )",
            )?;
            stmt.execute(params![
                input.id,
                input.owner_id,
                input.source_type.as_str(),
                input.source_id,
                input.book_id,
                input.kind.as_str(),
                input.doc_type,
                input.chunk_level.as_str(),
                input.section_index,
                input.section_title,
                input.chunk_index,
                input.content,
                input.content_hash,
                input.token_count,
                input.timestamp,
            ])?;
        }

        let mut fetch = tx.prepare_cached("SELECT * FROM rag_chunks WHERE id = ?1")?;
        fetch.query_row([&input.id], RagChunk::from_row)
    })
}

/// Lexical BM25 search restricted strictly to `is_current = 1` chunks for `query.owner_id`.
///
/// # Postconditions
/// - Every returned chunk satisfies `owner_id == query.owner_id && is_current == true`.
/// - Superseded (`is_current = 0`) chunks are never returned even if their text matches `fts_query`.
pub fn search_current_chunks_fts(
    pool: &DbPool,
    query: &FtsChunkQuery,
) -> Result<Vec<RagChunk>, DbPoolError> {
    if query.owner_id.trim().is_empty() || query.fts_query.trim().is_empty() || query.limit == 0 {
        return Ok(Vec::new());
    }
    let capped_limit = i64::try_from(query.limit.min(50)).unwrap_or(50);

    pool.with_conn(|conn| {
        let mut stmt = conn.prepare_cached(
            "SELECT rc.*
             FROM rag_chunks_fts
             JOIN rag_chunks rc ON rc.rowid = rag_chunks_fts.rowid
             WHERE rag_chunks_fts MATCH ?1
               AND rc.owner_id = ?2
               AND rc.is_current = 1
               AND (?3 IS NULL OR rc.book_id = ?3)
               AND (?4 IS NULL OR rc.doc_type = ?4)
             ORDER BY bm25(rag_chunks_fts), rc.id
             LIMIT ?5",
        )?;

        let rows = stmt.query_map(
            params![
                query.fts_query,
                query.owner_id,
                query.book_id,
                query.doc_type,
                capped_limit,
            ],
            RagChunk::from_row,
        )?;
        rows.collect()
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::DbPoolConfig;

    fn sample_input(id: &str, doc_type: &str, chunk_index: i64, content: &str) -> NewChunkInput {
        NewChunkInput {
            id: id.to_owned(),
            owner_id: "u1".to_owned(),
            source_type: ChunkSourceType::StoryDoc,
            source_id: "sd-1".to_owned(),
            book_id: Some("b-1".to_owned()),
            kind: KnowledgeKind::Canon,
            doc_type: doc_type.to_owned(),
            chunk_level: ChunkLevel::Detail,
            section_index: 0,
            section_title: Some("Profile".to_owned()),
            chunk_index,
            content: content.to_owned(),
            content_hash: format!("hash-{id}"),
            token_count: 8,
            timestamp: "2026-12-21T00:00:00Z".to_owned(),
        }
    }

    #[test]
    fn property_insert_chunk_typed_persists_doc_type_and_current_fts_entry() {
        let pool = DbPool::open_in_memory_shared("t1_typed_insert", DbPoolConfig::default())
            .expect("pool opens");

        let ch = insert_chunk_typed(
            &pool,
            &sample_input("c-1", "story_bible", 0, "Elena wields a silver astrolabe"),
        )
        .expect("typed insert succeeds");

        assert_eq!(ch.doc_type, "story_bible");
        assert_eq!(ch.version, 1);
        assert!(ch.is_current);
        assert_eq!(ch.superseded_at, None);

        let hits = search_current_chunks_fts(
            &pool,
            &FtsChunkQuery {
                owner_id: "u1".to_owned(),
                fts_query: "astrolabe".to_owned(),
                book_id: None,
                doc_type: None,
                limit: 8,
            },
        )
        .expect("fts search succeeds");
        assert_eq!(hits.len(), 1);
        assert_eq!(hits[0].id, "c-1");

        let filtered = search_current_chunks_fts(
            &pool,
            &FtsChunkQuery {
                owner_id: "u1".to_owned(),
                fts_query: "astrolabe".to_owned(),
                book_id: None,
                doc_type: Some("manuscript".to_owned()),
                limit: 8,
            },
        )
        .expect("filtered fts search succeeds");
        assert!(filtered.is_empty(), "doc_type filter must exclude story_bible");
    }
}
