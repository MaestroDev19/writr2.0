pub mod chunker;
pub mod chunks;
pub mod coalesce;
pub mod command;
pub mod replace;
pub mod structured_filter;

pub use chunker::{ChunkerConfig, ChunkerError, DocumentInput, IngestedDocument, ingest_and_chunk};
pub use coalesce::{CoalescingReindexer, ReindexKey, ReindexOutcome};
pub use replace::{ChunkPayload, ReplaceReport, ReplaceRequest, replace_document_chunks};

#[cfg(test)]
pub(crate) mod test_support {
    use crate::db::{ChunkLevel, ChunkSourceType, KnowledgeKind};
    use crate::retrieval::chunks::NewChunkInput;

    /// Draft-source chunk fixture owned by `u1`.
    pub(crate) fn sample_chunk(
        id: &str,
        source_id: &str,
        chunk_index: i64,
        content: &str,
    ) -> NewChunkInput {
        NewChunkInput {
            id: id.to_owned(),
            owner_id: "u1".to_owned(),
            source_type: ChunkSourceType::Draft,
            source_id: source_id.to_owned(),
            book_id: None,
            kind: KnowledgeKind::Canon,
            doc_type: "manuscript".to_owned(),
            chunk_level: ChunkLevel::Detail,
            section_index: 0,
            section_title: None,
            chunk_index,
            content: content.to_owned(),
            content_hash: format!("hash-{id}"),
            token_count: 4,
            timestamp: "2026-12-21T00:00:00Z".to_owned(),
        }
    }
}
