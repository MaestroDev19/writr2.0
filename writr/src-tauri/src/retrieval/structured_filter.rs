use rusqlite::params;
use serde::{Deserialize, Serialize};

use crate::db::{DbPool, DbPoolError, RagChunk};

/// Query parameters for deterministic Story Bible / `doc_type` SQL retrieval (bypasses FTS5 ranking).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StructuredFilterQuery {
    pub owner_id: String,
    pub doc_type: String,
    pub book_id: Option<String>,
    pub entity_match: Option<String>,
}

/// Escapes `%`, `_`, and `\` so user-supplied entity strings match literally under `LIKE ... ESCAPE '\'`.
#[must_use]
pub fn escape_like_pattern(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    for ch in raw.chars() {
        if matches!(ch, '\\' | '%' | '_') {
            out.push('\\');
        }
        out.push(ch);
    }
    out
}

/// Retrieves all active (`is_current = 1`) chunks matching `doc_type` (and optional book/entity filter)
/// in deterministic document order `(source_id, section_index, chunk_index)`.
///
/// # Preconditions
/// - `query.owner_id` and `query.doc_type` are non-empty.
///
/// # Postconditions
/// - Uses `idx_rag_chunks_doc_type (doc_type, owner_id, is_current)` equality seek.
/// - Every returned chunk satisfies `owner_id == query.owner_id && doc_type == query.doc_type && is_current`.
/// - Output is strictly ordered by `(source_id ASC, section_index ASC, chunk_index ASC)`.
pub fn get_by_doc_type(
    pool: &DbPool,
    query: &StructuredFilterQuery,
) -> Result<Vec<RagChunk>, DbPoolError> {
    if query.owner_id.trim().is_empty() || query.doc_type.trim().is_empty() {
        return Err(DbPoolError::InvalidConfig(
            "owner_id and doc_type must be non-empty for structured filtering",
        ));
    }

    let like_pattern = query
        .entity_match
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|term| format!("%{}%", escape_like_pattern(&term.to_lowercase())));

    pool.with_conn(|conn| {
        let mut stmt = conn.prepare_cached(
            "SELECT *
             FROM rag_chunks
             WHERE doc_type = ?1
               AND owner_id = ?2
               AND is_current = 1
               AND (?3 IS NULL OR book_id = ?3)
               AND (
                    ?4 IS NULL
                    OR LOWER(COALESCE(section_title, '')) LIKE ?4 ESCAPE '\\'
                    OR LOWER(content) LIKE ?4 ESCAPE '\\'
               )
             ORDER BY source_id ASC, section_index ASC, chunk_index ASC",
        )?;

        let rows = stmt.query_map(
            params![
                query.doc_type,
                query.owner_id,
                query.book_id,
                like_pattern,
            ],
            RagChunk::from_row,
        )?;
        rows.collect()
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::{ChunkLevel, ChunkSourceType, DbPoolConfig, KnowledgeKind};
    use crate::retrieval::chunks::{insert_chunk_typed, NewChunkInput};

    fn insert_doc_chunk(
        pool: &DbPool,
        id: &str,
        doc_type: &str,
        chunk_index: i64,
        text: (Option<&str>, &str),
    ) {
        let (title, content) = text;
        insert_chunk_typed(
            pool,
            &NewChunkInput {
                id: id.to_owned(),
                owner_id: "u1".to_owned(),
                source_type: ChunkSourceType::StoryDoc,
                source_id: format!("src-{doc_type}"),
                book_id: Some("b-1".to_owned()),
                kind: KnowledgeKind::Canon,
                doc_type: doc_type.to_owned(),
                chunk_level: ChunkLevel::Detail,
                section_index: 0,
                section_title: title.map(str::to_owned),
                chunk_index,
                content: content.to_owned(),
                content_hash: format!("h-{id}"),
                token_count: 6,
                timestamp: "2026-12-21T00:00:00Z".to_owned(),
            },
        )
        .expect("seed chunk inserts");
    }

    #[test]
    fn property_get_by_doc_type_returns_all_active_matching_chunks_in_order() {
        let pool = DbPool::open_in_memory_shared("t2_struct_filter", DbPoolConfig::default())
            .expect("pool opens");

        insert_doc_chunk(&pool, "sb-2", "story_bible", 2, (Some("Mara"), "Mara fears deep water."));
        insert_doc_chunk(&pool, "ch-0", "manuscript", 0, (None, "Mara crossed the bridge."));
        insert_doc_chunk(&pool, "sb-0", "story_bible", 0, (Some("Mara"), "Mara eyes: amber."));
        insert_doc_chunk(&pool, "sb-1", "story_bible", 1, (Some("Kael"), "Kael carries a compass."));

        let all_bible = get_by_doc_type(
            &pool,
            &StructuredFilterQuery {
                owner_id: "u1".to_owned(),
                doc_type: "story_bible".to_owned(),
                book_id: Some("b-1".to_owned()),
                entity_match: None,
            },
        )
        .expect("get_by_doc_type succeeds");

        let ids: Vec<&str> = all_bible.iter().map(|c| c.id.as_str()).collect();
        assert_eq!(ids, vec!["sb-0", "sb-1", "sb-2"], "deterministic order required");
        assert!(all_bible.iter().all(|c| c.doc_type == "story_bible" && c.is_current));
    }

    #[test]
    fn property_get_by_doc_type_filters_entity_and_escapes_like_wildcards() {
        let pool = DbPool::open_in_memory_shared("t2_entity_like", DbPoolConfig::default())
            .expect("pool opens");

        insert_doc_chunk(&pool, "c-mara", "character", 0, (Some("Mara Voss"), "100% loyal captain"));
        insert_doc_chunk(&pool, "c-kael", "character", 1, (Some("Kael"), "Navigator of Westmark"));

        let mara_only = get_by_doc_type(
            &pool,
            &StructuredFilterQuery {
                owner_id: "u1".to_owned(),
                doc_type: "character".to_owned(),
                book_id: None,
                entity_match: Some("mara".to_owned()),
            },
        )
        .expect("entity filter succeeds");
        assert_eq!(mara_only.len(), 1);
        assert_eq!(mara_only[0].id, "c-mara");

        let literal_pct = get_by_doc_type(
            &pool,
            &StructuredFilterQuery {
                owner_id: "u1".to_owned(),
                doc_type: "character".to_owned(),
                book_id: None,
                entity_match: Some("100%".to_owned()),
            },
        )
        .expect("wildcard-escaped entity filter succeeds");
        assert_eq!(literal_pct.len(), 1);
        assert_eq!(literal_pct[0].id, "c-mara");
    }
}
