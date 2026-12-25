use serde::{Deserialize, Serialize};
use tauri::State;

use crate::db::{ChunkSourceType, DbPool, DbSessionManager, KnowledgeKind};
use crate::retrieval::chunker::{ChunkerConfig, DocumentInput, ingest_and_chunk};
use crate::retrieval::coalesce::{CoalescingReindexer, ReindexOutcome};
use crate::retrieval::replace::{ReplaceRequest, replace_document_chunks};

/// Raw Markdown reindex request sent from the frontend after the 750ms debounce.
/// Rust runs `julienne` chunking + SHA-256 hashing on a blocking thread off the UI thread.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ReindexMarkdownRequest {
    pub owner_id: String,
    pub source_type: ChunkSourceType,
    pub source_id: String,
    pub book_id: Option<String>,
    pub kind: KnowledgeKind,
    pub doc_type: String,
    pub content: String,
}

/// Chunks raw Markdown in Rust and replaces active chunks single-flight per document.
pub fn run_markdown_reindex(
    pool: &DbPool,
    reindexer: &CoalescingReindexer,
    request: ReindexMarkdownRequest,
) -> Result<ReindexOutcome, String> {
    let ingested = ingest_and_chunk(
        DocumentInput::Markdown(request.content),
        ChunkerConfig::default(),
    )
    .map_err(|err| err.to_string())?;

    let replace_request = ReplaceRequest {
        owner_id: request.owner_id,
        source_type: request.source_type,
        source_id: request.source_id,
        book_id: request.book_id,
        kind: request.kind,
        doc_type: request.doc_type,
        chunks: ingested.chunks,
    };
    let key = replace_request.key();
    reindexer
        .run(key, || replace_document_chunks(pool, &replace_request))
        .map_err(|err| err.to_string())
}

/// Re-indexes one whole document. Chunks in Rust, then runs single-flight per document.
///
/// Runs on a blocking thread so chunking and SQLite work never stall the Tauri main thread.
#[tauri::command]
pub async fn reindex_document(
    sessions: State<'_, DbSessionManager>,
    reindexer: State<'_, CoalescingReindexer>,
    request: ReindexMarkdownRequest,
) -> Result<ReindexOutcome, String> {
    let pool = sessions.pool()?;
    let reindexer = reindexer.inner().clone();
    tauri::async_runtime::spawn_blocking(move || run_markdown_reindex(&pool, &reindexer, request))
        .await
        .map_err(|_| "Reindex task failed.".to_owned())?
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::DbPoolConfig;
    use crate::retrieval::chunks::{FtsChunkQuery, search_current_chunks_fts};

    #[test]
    fn property_markdown_reindex_chunks_in_rust_and_skips_identical_saves() {
        let pool = DbPool::open_in_memory_shared("cmd_md_reindex", DbPoolConfig::default())
            .expect("pool opens");
        let reindexer = CoalescingReindexer::default();
        let req = ReindexMarkdownRequest {
            owner_id: "u1".to_owned(),
            source_type: ChunkSourceType::Draft,
            source_id: "ch-1".to_owned(),
            book_id: Some("b-1".to_owned()),
            kind: KnowledgeKind::Canon,
            doc_type: "manuscript".to_owned(),
            content: "# Dawn\n\n**Mara** crossed the harbor bridge.".to_owned(),
        };

        let first = run_markdown_reindex(&pool, &reindexer, req.clone()).expect("first reindex");
        assert!(matches!(first, ReindexOutcome::Replaced(ref report) if !report.unchanged));

        let second = run_markdown_reindex(&pool, &reindexer, req).expect("second reindex");
        assert!(matches!(second, ReindexOutcome::Replaced(ref report) if report.unchanged));

        let hits = search_current_chunks_fts(
            &pool,
            &FtsChunkQuery {
                owner_id: "u1".to_owned(),
                fts_query: "harbor".to_owned(),
                book_id: Some("b-1".to_owned()),
                doc_type: Some("manuscript".to_owned()),
                limit: 5,
            },
        )
        .expect("fts search succeeds");
        assert_eq!(hits.len(), 1);
        assert!(!hits[0].content.contains("**"), "indexed chunk must be clean text");
        assert!(hits[0].content.contains("Mara crossed the harbor bridge."));
    }
}
