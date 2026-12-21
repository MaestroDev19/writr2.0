use std::collections::HashSet;

use rusqlite::{Transaction, params};
use serde::{Deserialize, Serialize};

use crate::db::{ChunkSourceType, DbPool, DbPoolError, KnowledgeKind};

const MAX_CHUNKS_PER_DOCUMENT: usize = 10_000;

/// One re-chunked slice of a document, produced by the frontend chunker.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ChunkPayload {
    pub section_index: i64,
    pub section_title: Option<String>,
    pub chunk_index: i64,
    pub content: String,
    pub content_hash: String,
    pub token_count: i64,
}

/// Whole-document replacement request. Treated as hostile IPC input.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ReplaceRequest {
    pub owner_id: String,
    pub source_type: ChunkSourceType,
    pub source_id: String,
    pub book_id: Option<String>,
    pub kind: KnowledgeKind,
    pub doc_type: String,
    pub chunks: Vec<ChunkPayload>,
}

impl ReplaceRequest {
    /// Single-flight key: one in-flight reindex per document.
    #[must_use]
    pub fn key(&self) -> (String, String, String) {
        (
            self.owner_id.clone(),
            self.source_type.as_str().to_owned(),
            self.source_id.clone(),
        )
    }
}

/// Result of a replacement. `stale_note_ids` lets the caller re-distill notes directly.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReplaceReport {
    pub version: i64,
    pub inserted: usize,
    pub superseded: usize,
    pub stale_note_ids: Vec<String>,
    pub unchanged: bool,
}

struct DocKey<'a> {
    owner_id: &'a str,
    source_type: &'a str,
    source_id: &'a str,
}

fn validate_request(request: &ReplaceRequest) -> Result<(), DbPoolError> {
    if request.owner_id.trim().is_empty()
        || request.source_id.trim().is_empty()
        || request.doc_type.trim().is_empty()
    {
        return Err(DbPoolError::InvalidConfig(
            "owner_id, source_id, and doc_type must be non-empty",
        ));
    }
    if request.chunks.len() > MAX_CHUNKS_PER_DOCUMENT {
        return Err(DbPoolError::InvalidConfig("too many chunks for one document"));
    }
    let mut seen = HashSet::with_capacity(request.chunks.len());
    for chunk in &request.chunks {
        let valid = chunk.chunk_index >= 0
            && chunk.section_index >= 0
            && chunk.token_count >= 0
            && !chunk.content.trim().is_empty()
            && !chunk.content_hash.trim().is_empty();
        if !valid || !seen.insert(chunk.chunk_index) {
            return Err(DbPoolError::InvalidConfig(
                "chunks need unique non-negative indexes, content, and content_hash",
            ));
        }
    }
    Ok(())
}

fn current_signature(
    tx: &Transaction<'_>,
    key: &DocKey<'_>,
) -> rusqlite::Result<Vec<(i64, String)>> {
    let mut stmt = tx.prepare_cached(
        "SELECT chunk_index, content_hash FROM rag_chunks
         WHERE owner_id = ?1 AND source_type = ?2 AND source_id = ?3
           AND chunk_level = 'detail' AND is_current = 1
         ORDER BY chunk_index",
    )?;
    let rows = stmt.query_map(params![key.owner_id, key.source_type, key.source_id], |r| {
        Ok((r.get(0)?, r.get(1)?))
    })?;
    rows.collect()
}

fn stale_note_ids(tx: &Transaction<'_>, key: &DocKey<'_>) -> rusqlite::Result<Vec<String>> {
    let mut stmt = tx.prepare_cached(
        "SELECT n.id FROM notes n JOIN rag_chunks c ON c.id = n.chunk_id
         WHERE c.owner_id = ?1 AND c.source_type = ?2 AND c.source_id = ?3
           AND c.is_current = 1 AND n.is_current = 1
         ORDER BY n.id",
    )?;
    let rows = stmt.query_map(params![key.owner_id, key.source_type, key.source_id], |r| {
        r.get(0)
    })?;
    rows.collect()
}

/// Supersedes current notes then current chunks of the document. Returns chunks superseded.
fn supersede_current(tx: &Transaction<'_>, key: &DocKey<'_>, ts: &str) -> rusqlite::Result<usize> {
    tx.execute(
        "UPDATE notes SET is_current = 0, superseded_at = ?4, updated_at = ?4
         WHERE is_current = 1 AND chunk_id IN (
             SELECT id FROM rag_chunks
             WHERE owner_id = ?1 AND source_type = ?2 AND source_id = ?3 AND is_current = 1)",
        params![key.owner_id, key.source_type, key.source_id, ts],
    )?;
    tx.execute(
        "UPDATE rag_chunks SET is_current = 0, superseded_at = ?4, updated_at = ?4
         WHERE owner_id = ?1 AND source_type = ?2 AND source_id = ?3 AND is_current = 1",
        params![key.owner_id, key.source_type, key.source_id, ts],
    )
}

fn insert_version(
    tx: &Transaction<'_>,
    request: &ReplaceRequest,
    version: i64,
    ts: &str,
) -> rusqlite::Result<()> {
    let mut stmt = tx.prepare_cached(
        "INSERT INTO rag_chunks (
            id, owner_id, source_type, source_id, book_id, kind, doc_type, chunk_level,
            section_index, section_title, chunk_index, content, content_hash, token_count,
            version, is_current, valid_from, superseded_at, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'detail', ?8, ?9, ?10, ?11, ?12, ?13, ?14, 1, ?15, NULL, ?15)",
    )?;
    for chunk in &request.chunks {
        let id = format!(
            "{}:{}:v{}:{}",
            request.source_type.as_str(),
            request.source_id,
            version,
            chunk.chunk_index
        );
        stmt.execute(params![
            id,
            request.owner_id,
            request.source_type.as_str(),
            request.source_id,
            request.book_id,
            request.kind.as_str(),
            request.doc_type,
            chunk.section_index,
            chunk.section_title,
            chunk.chunk_index,
            chunk.content,
            chunk.content_hash,
            chunk.token_count,
            version,
            ts,
        ])?;
    }
    Ok(())
}

fn apply_replacement(tx: &Transaction<'_>, request: &ReplaceRequest) -> rusqlite::Result<ReplaceReport> {
    let key = DocKey {
        owner_id: &request.owner_id,
        source_type: request.source_type.as_str(),
        source_id: &request.source_id,
    };
    let version_before: i64 = tx.query_row(
        "SELECT COALESCE(MAX(version), 0) FROM rag_chunks
         WHERE owner_id = ?1 AND source_type = ?2 AND source_id = ?3",
        params![key.owner_id, key.source_type, key.source_id],
        |r| r.get(0),
    )?;

    let mut incoming: Vec<(i64, String)> = request
        .chunks
        .iter()
        .map(|c| (c.chunk_index, c.content_hash.clone()))
        .collect();
    incoming.sort();
    if version_before > 0 && incoming == current_signature(tx, &key)? {
        return Ok(ReplaceReport {
            version: version_before,
            unchanged: true,
            ..ReplaceReport::default()
        });
    }

    let ts: String = tx.query_row("SELECT strftime('%Y-%m-%dT%H:%M:%fZ', 'now')", [], |r| r.get(0))?;
    let stale = stale_note_ids(tx, &key)?;
    let superseded = supersede_current(tx, &key, &ts)?;
    let version = version_before + 1;
    insert_version(tx, request, version, &ts)?;
    Ok(ReplaceReport {
        version,
        inserted: request.chunks.len(),
        superseded,
        stale_note_ids: stale,
        unchanged: false,
    })
}

/// Replaces a whole document's chunks in one transaction (SCD-2 supersede, never upsert).
///
/// # Postconditions
/// - Active chunks for the document equal `request.chunks`, all at `version = prev_max + 1`.
/// - Every prior active chunk and its notes get `is_current = 0` with a `superseded_at`.
/// - At most one active chunk per `(document, chunk_level, chunk_index)`.
/// - Identical chunk hashes leave the database untouched (`unchanged = true`).
/// - Any failure rolls the whole transaction back.
pub fn replace_document_chunks(
    pool: &DbPool,
    request: &ReplaceRequest,
) -> Result<ReplaceReport, DbPoolError> {
    validate_request(request)?;
    pool.with_tx(|tx| apply_replacement(tx, request))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::DbPoolConfig;
    use crate::notes::{NewNoteInput, create_note, current_notes_for_source, get_note};
    use crate::db::{NoteKind, NoteSource};
    use crate::retrieval::chunks::{FtsChunkQuery, search_current_chunks_fts};

    fn payload(index: i64, content: &str) -> ChunkPayload {
        ChunkPayload {
            section_index: 0,
            section_title: None,
            chunk_index: index,
            content: content.to_owned(),
            content_hash: format!("h-{content}"),
            token_count: 3,
        }
    }

    fn request(chunks: Vec<ChunkPayload>) -> ReplaceRequest {
        ReplaceRequest {
            owner_id: "u1".to_owned(),
            source_type: ChunkSourceType::Draft,
            source_id: "page-1".to_owned(),
            book_id: Some("b1".to_owned()),
            kind: KnowledgeKind::Canon,
            doc_type: "manuscript".to_owned(),
            chunks,
        }
    }

    fn search(pool: &DbPool, term: &str) -> usize {
        search_current_chunks_fts(
            pool,
            &FtsChunkQuery {
                owner_id: "u1".to_owned(),
                fts_query: term.to_owned(),
                book_id: None,
                doc_type: None,
                limit: 20,
            },
        )
        .expect("search")
        .len()
    }

    fn count(pool: &DbPool, sql: &str) -> i64 {
        pool.with_conn(|c| c.query_row(sql, [], |r| r.get(0))).expect("count")
    }

    #[test]
    fn replace_supersedes_old_versions_and_hides_them_from_search() {
        let pool = DbPool::open_in_memory_shared("r_supersede", DbPoolConfig::default()).expect("pool");
        replace_document_chunks(&pool, &request(vec![payload(0, "alpha"), payload(1, "bravo"), payload(2, "charlie")]))
            .expect("v1");
        assert_eq!(search(&pool, "bravo"), 1);

        let report = replace_document_chunks(&pool, &request(vec![payload(0, "delta"), payload(1, "echo")]))
            .expect("v2");
        assert_eq!((report.version, report.inserted, report.superseded), (2, 2, 3));
        assert_eq!(search(&pool, "bravo"), 0, "old text not retrievable");
        assert_eq!(search(&pool, "echo"), 1);
        assert_eq!(count(&pool, "SELECT COUNT(*) FROM rag_chunks WHERE is_current = 1"), 2);
        assert_eq!(
            count(&pool, "SELECT COUNT(*) FROM rag_chunks WHERE is_current = 0 AND superseded_at IS NOT NULL"),
            3
        );
        assert_eq!(
            count(&pool, "SELECT COUNT(*) FROM (SELECT 1 FROM rag_chunks WHERE is_current = 1 GROUP BY source_id, chunk_level, chunk_index HAVING COUNT(*) > 1)"),
            0,
            "at most one active chunk per slot"
        );
        pool.with_conn(|c| c.execute("INSERT INTO rag_chunks_fts(rag_chunks_fts) VALUES ('integrity-check')", []))
            .expect("fts integrity holds");
    }

    #[test]
    fn replace_marks_notes_stale_and_reports_their_ids() {
        let pool = DbPool::open_in_memory_shared("r_notes", DbPoolConfig::default()).expect("pool");
        replace_document_chunks(&pool, &request(vec![payload(0, "alpha")])).expect("v1");
        create_note(&pool, &NewNoteInput {
            id: "n1".to_owned(),
            owner_id: "u1".to_owned(),
            book_id: None,
            chunk_id: Some("draft:page-1:v1:0".to_owned()),
            kind: NoteKind::CanonFact,
            source: NoteSource::Extracted,
            content: "alpha summary".to_owned(),
            timestamp: "2026-12-21T01:00:00Z".to_owned(),
        })
        .expect("note");

        let report = replace_document_chunks(&pool, &request(vec![payload(0, "bravo")])).expect("v2");
        assert_eq!(report.stale_note_ids, vec!["n1".to_owned()]);
        let note = get_note(&pool, "n1").expect("get").expect("exists");
        assert!(!note.is_current && note.superseded_at.is_some());
        let current = current_notes_for_source(&pool, "u1", ChunkSourceType::Draft, "page-1").expect("current");
        assert!(current.is_empty(), "no current note may point at a superseded chunk");
    }

    #[test]
    fn identical_replace_is_a_noop_that_keeps_notes_current() {
        let pool = DbPool::open_in_memory_shared("r_noop", DbPoolConfig::default()).expect("pool");
        let req = request(vec![payload(0, "alpha"), payload(1, "bravo")]);
        replace_document_chunks(&pool, &req).expect("v1");
        let again = replace_document_chunks(&pool, &req).expect("v1 again");
        assert!(again.unchanged);
        assert_eq!(again.version, 1);
        assert_eq!(count(&pool, "SELECT COUNT(*) FROM rag_chunks"), 2, "no new rows");
    }

    #[test]
    fn invalid_request_changes_nothing() {
        let pool = DbPool::open_in_memory_shared("r_invalid", DbPoolConfig::default()).expect("pool");
        replace_document_chunks(&pool, &request(vec![payload(0, "alpha")])).expect("v1");

        let duplicate = replace_document_chunks(&pool, &request(vec![payload(0, "x"), payload(0, "y")]));
        assert!(matches!(duplicate, Err(DbPoolError::InvalidConfig(_))));
        let blank = replace_document_chunks(&pool, &request(vec![payload(0, "  ")]));
        assert!(matches!(blank, Err(DbPoolError::InvalidConfig(_))));
        assert_eq!(search(&pool, "alpha"), 1, "v1 still active");
        assert_eq!(count(&pool, "SELECT MAX(version) FROM rag_chunks"), 1);
    }

    #[test]
    fn empty_replacement_supersedes_everything() {
        let pool = DbPool::open_in_memory_shared("r_empty", DbPoolConfig::default()).expect("pool");
        replace_document_chunks(&pool, &request(vec![payload(0, "alpha")])).expect("v1");
        let report = replace_document_chunks(&pool, &request(Vec::new())).expect("emptied");
        assert_eq!((report.superseded, report.inserted), (1, 0));
        assert_eq!(search(&pool, "alpha"), 0);
    }
}
